import { describe, it, expect, vi, beforeEach } from "vitest";
import type { Game, State } from "./mood.test";
import type { Ticket } from "./state";
import type { DishCondition } from "./culinary";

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
    ...over,
  } satisfies Partial<State>);

const ideal = (over: Partial<DishCondition> = {}): DishCondition => ({
  technique: "right",
  sauce: "smooth",
  structure: "intact",
  temperature: "hot",
  plating: "composed",
  recipeFinish: "classic",
  ...over,
});

const passTicket = (over: Partial<Ticket> = {}): Ticket =>
  ({
    id: 1,
    table: 4,
    dish: "Beef Wellington",
    station: 0,
    state: "pass",
    age: 0,
    plateAt: 0,
    plateDur: 1,
    byChef: false,
    quality: 88,
    verdict: null,
    sear: null,
    sauce: null,
    condition: ideal(),
    inspected: true,
    ...over,
  }) as Ticket;

beforeEach(async () => {
  useGame = await freshGame();
  useGame.getState().resetCareer();
  useGame.setState({
    cooks: useGame.getState().cooks.map((c: State["cooks"][number]) => ({ ...c, morale: 90, walkedOut: false })),
  });
});

describe("the first bite — store wiring", () => {
  it("offers a freshly served plate with chips from the same serve", () => {
    toService({ tickets: [passTicket({ recipeFinish: "herb" })] });
    useGame.getState().judge("serve");
    const s = useGame.getState();
    expect(s.tasteOffer).toBeTruthy();
    expect(s.tasteOffer!.dish).toBe("Beef Wellington");
    expect(s.tasteOffer!.table).toBe(4);
    expect(s.tasteOffer!.quality).toBe(88);
    expect(s.tasteOffer!.chips).toContain("CLEAN PLATE CLUB");
    expect(s.tasteOffer!.signatureNoticed).toBe(true);
    expect(s.tasteTally.offered).toBe(1);
    expect(s.tasteCount).toBe(1);
    expect(s.taste).toBeNull();
  });

  it("pins the offer to the dispatch recipient and an immutable plate copy", () => {
    const condition = ideal();
    toService({
      guests: [
        {
          id: 2,
          table: 4,
          isCritic: false,
          kind: "regulars",
          tellClock: 0,
          tells: 0,
          mercy: 1,
          tellAt: -99,
          tellKind: null,
        },
      ],
      tickets: [passTicket({ condition })],
    });
    useGame.getState().judge("serve");
    const s = useGame.getState();
    expect(s.tasteOffer!.guestId).toBe(2);
    expect(s.lastDispatch?.guestId).toBe(2);
    condition.sauce = "split";
    expect(s.tasteOffer!.condition.sauce).toBe("smooth");
  });

  it("openTaste freezes service and records the tally and event", () => {
    toService({ tickets: [passTicket({ recipeFinish: "herb" })] });
    useGame.getState().judge("serve");
    useGame.getState().openTaste();
    const s = useGame.getState();
    expect(s.taste).toBeTruthy();
    expect(s.taste!.band).toBe("nectar");
    expect(s.taste!.duration).toBeGreaterThan(4);
    expect(s.paused).toBe(true);
    expect(s.tasteOffer).toBeNull();
    expect(s.tastedDishes).toEqual(["Beef Wellington"]);
    expect(s.tasteTally.taken).toBe(1);
    expect(s.tasteTally.nectar).toBe(1);
    expect(s.tasteTally.signature).toBe(1);
    expect(s.events.some((e) => e.kind === "taste")).toBe(true);
    // tick is frozen behind the card
    const before = useGame.getState().serviceTime;
    const beforeTickets = useGame.getState().tickets;
    useGame.getState().tick(1);
    expect(useGame.getState().serviceTime).toBe(before);
    expect(useGame.getState().tickets).toBe(beforeTickets);
    // closing restores the pre-card pause state
    useGame.getState().closeTaste();
    expect(useGame.getState().taste).toBeNull();
    expect(useGame.getState().paused).toBe(false);
  });

  it("expires the invitation after four seconds of service", () => {
    toService({ tickets: [passTicket()] });
    useGame.getState().judge("serve");
    expect(useGame.getState().tasteOffer).toBeTruthy();
    useGame.getState().tick(4.2);
    expect(useGame.getState().tasteOffer).toBeNull();
  });

  it("does not offer the same dish twice in a service", () => {
    toService({ tickets: [passTicket({ id: 1 })] });
    useGame.getState().judge("serve");
    useGame.getState().openTaste();
    useGame.getState().closeTaste();
    // clear the standing offer; serve a second plate of the same dish
    useGame.setState({ tasteOffer: null });
    toService({ tickets: [passTicket({ id: 2, table: 7 })] });
    useGame.getState().judge("serve");
    expect(useGame.getState().tasteOffer).toBeNull();
    expect(useGame.getState().tasteCount).toBe(1);
  });

  it("never offers a batch run or an opening plate", () => {
    toService({ tickets: [passTicket()] });
    useGame.getState().judge("serve", { batch: true });
    expect(useGame.getState().tasteOffer).toBeNull();
    toService({ openingStep: "serve", tickets: [passTicket({ id: 3 })] });
    useGame.getState().judge("serve");
    expect(useGame.getState().tasteOffer).toBeNull();
  });

  it("a fine plate gets the short card; a horror plate still offers", () => {
    toService({ tickets: [passTicket({ quality: 60, condition: ideal({ plating: "hurried" }) })] });
    useGame.getState().judge("serve");
    expect(useGame.getState().tasteOffer!.quality).toBeLessThan(72);
    useGame.getState().openTaste();
    expect(useGame.getState().taste!.band).toBe("fine");
    expect(useGame.getState().taste!.duration).toBeLessThan(4);
    useGame.getState().closeTaste();

    toService({
      tickets: [passTicket({ id: 5, dish: "Scallop, one", quality: 36, condition: ideal({ structure: "collapsed", temperature: "cold" }) })],
    });
    useGame.getState().judge("serve");
    expect(useGame.getState().tasteOffer).toBeTruthy();
  });

  it("starting a new service clears the taste state", () => {
    toService({ tickets: [passTicket()] });
    useGame.getState().judge("serve");
    useGame.setState({ phase: "briefing" });
    useGame.getState().startService();
    const s = useGame.getState();
    expect(s.taste).toBeNull();
    expect(s.tasteOffer).toBeNull();
    expect(s.tastedDishes).toEqual([]);
    expect(s.tasteCount).toBe(0);
    expect(s.tasteTally.offered).toBe(0);
  });
});
