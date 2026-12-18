import { describe, it, expect, vi, beforeEach } from "vitest";
import type { Game, State } from "./mood.test";
import type { TakeoverOffer } from "./takeover";

type Cook = State["cooks"][number];

vi.mock("./sound", () => ({
  sfx: vi.fn(),
  unlockAudio: vi.fn(),
  setMasterMuted: vi.fn(),
  duckAmbience: vi.fn(),
  playCookCell: vi.fn(),
}));
vi.mock("./voice", () => ({
  speakBaked: vi.fn(),
  speakChorus: vi.fn(),
  speakChatter: vi.fn(),
  speakChatterAnswer: vi.fn(),
  speakLine: vi.fn(),
  speakTaste: vi.fn(),
  speakTakeover: vi.fn(),
  speakReview: vi.fn(),
  speakChef: vi.fn(),
  speakChefThen: vi.fn((_v: string, _p: string, _t: string, after: () => void) => after()),
}));
vi.mock("./og", () => ({
  initOg: vi.fn(),
  submitBoard: vi.fn(),
  unlockAch: vi.fn(),
  trackEvent: vi.fn(),
}));

const storage = new Map<string, string>();
vi.stubGlobal("localStorage", {
  getItem: (k: string) => storage.get(k) ?? null,
  setItem: (k: string, v: string) => void storage.set(k, v),
  removeItem: (k: string) => void storage.delete(k),
  clear: () => storage.clear(),
  key: () => null,
  length: 0,
});
vi.stubGlobal("performance", { now: () => Date.now() });

async function freshGame() {
  vi.resetModules();
  const mod = await import("./state");
  return mod.useGame;
}

let useGame: Game;
const toService = (over: Partial<State> = {}) =>
  useGame.setState({
    phase: "service",
    paused: false,
    glossary: false,
    openingStep: null,
    stance: "pass",
    serviceTime: 30,
    guests: [],
    events: [],
    nextTicketIn: 999,
    tickets: [],
    ...over,
  } satisfies Partial<State>);

const offerAt = (at = 30, over: Partial<TakeoverOffer> = {}): TakeoverOffer => ({
  cookId: 2,
  cookName: "ANWAR",
  kind: "stay",
  dish: "",
  at,
  ...over,
});

beforeEach(async () => {
  useGame = await freshGame();
  useGame.getState().resetCareer();
  useGame.setState({
    cooks: useGame.getState().cooks.map((c: Cook) => ({ ...c, morale: 90, walkedOut: false })),
  });
});

describe("takeover helpers", () => {
  it("reads the ?takeover=0 take-back flag", async () => {
    const { takeoverDisabled, cookDisplayName, TAKEOVER_LINE, TAKEOVER_VOICE_FILE } =
      await import("./takeover");
    expect(takeoverDisabled("?takeover=0")).toBe(true);
    expect(takeoverDisabled("?takeover=1")).toBe(false);
    expect(takeoverDisabled("")).toBe(false);
    expect(cookDisplayName("PETRA")).toBe("Petra");
    expect(cookDisplayName("DIMITRI")).toBe("Dimitri");
    expect(cookDisplayName("ANWAR")).toBe("Anwar");
    expect(TAKEOVER_LINE.catch).toBe("Caught it.");
    expect(TAKEOVER_LINE.whisk).toBe("I saw it split.");
    expect(TAKEOVER_LINE.stay).toBe("I'm staying.");
    expect(TAKEOVER_VOICE_FILE.catch).toBe("voice/takeover-petra.mp3");
    expect(TAKEOVER_VOICE_FILE.whisk).toBe("voice/takeover-dimitri.mp3");
    expect(TAKEOVER_VOICE_FILE.stay).toBe("voice/takeover-anwar.mp3");
  });
});

describe("takeover store lifecycle", () => {
  it("anwar's keepsake still resolves once and raises a stay offer", () => {
    toService({
      nextTicketIn: 999,
      cooks: useGame.getState().cooks.map((c: Cook) =>
        c.station === 2
          ? { ...c, name: "ANWAR", honored: true, honoredUsed: false, morale: 5, walkedOut: false }
          : c,
      ),
    });
    useGame.getState().tick(0.05);
    const s = useGame.getState();
    const anwar = s.cooks.find((c) => c.station === 2)!;
    expect(anwar.walkedOut).toBe(false);
    expect(anwar.honoredUsed).toBe(true);
    expect(s.events.some((e) => e.kind === "rescue" && e.action === "stay")).toBe(true);
    expect(s.takeoverOffer).toMatchObject({
      cookId: anwar.id,
      cookName: "ANWAR",
      kind: "stay",
      at: s.serviceTime,
    });
    // the keepsake resolves once — a second tick raises no second offer
    useGame.setState({ takeoverOffer: null });
    useGame.getState().tick(0.05);
    const s2 = useGame.getState();
    expect(s2.events.filter((e) => e.kind === "rescue" && e.action === "stay")).toHaveLength(1);
    expect(s2.takeoverOffer).toBeNull();
  });

  it("?takeover=0 keeps the rescue but never offers the beat", () => {
    vi.stubGlobal("location", { search: "?takeover=0" });
    try {
      toService({
        nextTicketIn: 999,
        cooks: useGame.getState().cooks.map((c: Cook) =>
          c.station === 2
            ? { ...c, name: "ANWAR", honored: true, honoredUsed: false, morale: 5, walkedOut: false }
            : c,
        ),
      });
      useGame.getState().tick(0.05);
      const s = useGame.getState();
      expect(s.cooks.find((c) => c.station === 2)!.walkedOut).toBe(false);
      expect(s.events.some((e) => e.kind === "rescue" && e.action === "stay")).toBe(true);
      expect(s.takeoverOffer).toBeNull();
    } finally {
      vi.stubGlobal("location", { search: "" });
    }
  });

  it("the offer expires after 2.5 s of service time", () => {
    toService({ takeoverOffer: offerAt(30) });
    for (let i = 0; i < 24; i++) useGame.getState().tick(0.1);
    expect(useGame.getState().takeoverOffer).toBeTruthy();
    for (let i = 0; i < 2; i++) useGame.getState().tick(0.1);
    expect(useGame.getState().takeoverOffer).toBeNull();
  });

  it("openTakeover pauses, freezes tick, and closeTakeover restores the pause state", async () => {
    const voice = await import("./voice");
    toService({ takeoverOffer: offerAt(30, { kind: "catch", cookName: "PETRA", dish: "Beef Wellington" }) });
    useGame.getState().openTakeover();
    const s = useGame.getState();
    expect(s.takeover).toMatchObject({ kind: "catch", cookName: "PETRA", dish: "Beef Wellington" });
    expect(s.takeoverOffer).toBeNull();
    expect(s.paused).toBe(true);
    expect(vi.mocked(voice.speakTakeover)).toHaveBeenCalledWith("catch");
    const before = s.serviceTime;
    const beforeTickets = s.tickets;
    useGame.getState().tick(1);
    expect(useGame.getState().serviceTime).toBe(before);
    expect(useGame.getState().tickets).toBe(beforeTickets);
    // pause and glossary refuse while the beat is open
    useGame.getState().togglePause();
    expect(useGame.getState().paused).toBe(true);
    useGame.getState().toggleGlossary();
    expect(useGame.getState().glossary).toBe(false);
    useGame.getState().closeTakeover();
    expect(useGame.getState().takeover).toBeNull();
    expect(useGame.getState().paused).toBe(false);
  });

  it("restores a pre-existing pause instead of resuming the night", () => {
    toService({ takeoverOffer: offerAt(30), paused: true });
    useGame.getState().openTakeover();
    expect(useGame.getState().paused).toBe(true);
    useGame.getState().closeTakeover();
    expect(useGame.getState().paused).toBe(true);
  });

  it("never stacks with the taste card — takeover wins the offer slot", () => {
    const tasteOffer = {
      ticketId: 1,
      dish: "Beef Wellington",
      table: 12,
      guestId: 2,
      at: 30,
      critic: false,
      cookName: "PETRA",
      quality: 88,
      condition: {
        technique: "right",
        sauce: "smooth",
        structure: "intact",
        temperature: "hot",
        plating: "composed",
        recipeFinish: "classic",
      },
      signatureNoticed: true,
      chips: [],
    } as State["tasteOffer"];
    toService({ takeoverOffer: offerAt(30), tasteOffer });
    // the taste card refuses while a takeover offer is live
    useGame.getState().openTaste();
    expect(useGame.getState().taste).toBeNull();
    // opening the takeover clears its offer and still refuses taste
    useGame.getState().openTakeover();
    useGame.getState().openTaste();
    expect(useGame.getState().taste).toBeNull();
    expect(useGame.getState().takeoverOffer).toBeNull();
    useGame.getState().closeTakeover();
    // now the taste offer can be taken
    useGame.getState().openTaste();
    expect(useGame.getState().taste).toBeTruthy();
    // and a takeover offer raised while the taste card is open cannot open
    useGame.setState({ takeoverOffer: offerAt(30) });
    useGame.getState().openTakeover();
    expect(useGame.getState().takeover).toBeNull();
    useGame.getState().closeTaste();
  });

  it("openTakeover without an offer is a no-op", () => {
    toService();
    useGame.getState().openTakeover();
    expect(useGame.getState().takeover).toBeNull();
    expect(useGame.getState().paused).toBe(false);
  });
});
