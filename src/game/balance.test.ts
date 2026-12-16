import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("./sound", () => ({
  sfx: vi.fn(),
  unlockAudio: vi.fn(),
  setMasterMuted: vi.fn(),
  duckAmbience: vi.fn(),
  playCookCell: vi.fn(),
}));
vi.mock("./voice", () => ({
  speakChorus: vi.fn(),
  speakLine: vi.fn(),
  speakTaste: vi.fn(),
  speakTakeover: vi.fn(),
  speakReview: vi.fn(),
  speakChef: vi.fn(),
  speakChefThen: vi.fn((_v: string, _p: string, _t: string, after: () => void) => after()),
  speakBaked: vi.fn(),
  speakChatter: vi.fn(),
  speakChatterAnswer: vi.fn(),
  playBakedFile: vi.fn(),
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
  get length() { return storage.size; },
});
vi.stubGlobal("performance", { now: () => Date.now() });

async function freshGame() {
  vi.resetModules();
  const mod = await import("./state");
  return mod.useGame;
}
type Game = Awaited<ReturnType<typeof freshGame>>;
type State = ReturnType<Game["getState"]>;

const guest = (id: number, table: number, tellClock: number): State["guests"][number] => ({
  id, table, isCritic: false, kind: "walkin", tellClock, tells: 0, mercy: 1, tellAt: -1, tellKind: null,
});
const ticket = (over: Partial<State["tickets"][number]>): State["tickets"][number] => ({
  id: 1, dish: "Beef Wellington", table: 11, station: 0, age: 10,
  state: "rail", plateAt: 0, plateDur: 0, byChef: false,
  quality: -1, verdict: null, sear: null, sauce: null, ...over,
});

describe("service verbs feed the service score", () => {
  let useGame: Game;
  beforeEach(async () => {
    storage.clear();
    useGame = await freshGame();
    useGame.getState().resetCareer();
    useGame.setState({
      phase: "service", paused: false, glossary: false, openingStep: null,
      correction: null, serviceTime: 40, lookedAfter: {}, breadAt: -999,
      guests: [guest(1, 11, 30), guest(2, 12, 90)],
      career: { ...useGame.getState().career, night: 3 },
    } satisfies Partial<State>);
  });

  it("bread sent to a table lifts the plate that follows it", () => {
    // table 11 is the hungriest, so the commis walks the basket there
    useGame.setState({ guests: [guest(1, 11, 10), guest(2, 12, 90)] } satisfies Partial<State>);
    useGame.getState().sendBread();
    expect(useGame.getState().lookedAfter[11]).toBe(5);

    useGame.setState({
      tickets: [ticket({ id: 7, state: "pass", table: 11, quality: 88, inspected: true })],
    } satisfies Partial<State>);
    useGame.getState().judge("serve");
    // 65 base + 5 looked after, with no coursing or request in play
    expect(useGame.getState().hospitalitySum).toBe(70);
    expect(useGame.getState().hospitalityCount).toBe(1);
  });

  it("a plate at an untouched table stays at the bare base", () => {
    useGame.setState({
      tickets: [ticket({ id: 7, state: "pass", table: 12, quality: 88, inspected: true })],
    } satisfies Partial<State>);
    useGame.getState().judge("serve");
    expect(useGame.getState().hospitalitySum).toBe(65);
  });

  it("champagne is a service verb too, and caps with the bread", () => {
    useGame.setState({
      guests: [guest(1, 11, 90), guest(2, 12, 90)],
      tickets: [
        ticket({ id: 5, state: "rail", table: 11 }),
        ticket({ id: 6, state: "rail", table: 11 }),
      ],
    } satisfies Partial<State>);
    useGame.getState().compTable();
    expect(useGame.getState().lookedAfter[11]).toBe(8);
    useGame.setState({ breadAt: -999, guests: [guest(1, 11, 10), guest(2, 12, 90)] } satisfies Partial<State>);
    useGame.getState().sendBread();
    // the gesture stack is capped so a rich service can't buy a free star
    expect(useGame.getState().lookedAfter[11]).toBe(10);
  });
});

describe("the printer reads the room", () => {
  let useGame: Game;
  beforeEach(async () => {
    storage.clear();
    useGame = await freshGame();
    useGame.getState().resetCareer();
    useGame.setState({
      phase: "service", paused: false, glossary: false, openingStep: null,
      correction: null, serviceTime: 60, misses: 0, drownTil: -999,
      career: { ...useGame.getState().career, night: 5 },
    } satisfies Partial<State>);
  });

  it("a walkout buys slack from the printer instead of inviting the next one", () => {
    useGame.setState({
      tickets: [ticket({ id: 7, state: "plating", age: 54, plateAt: 70, plateDur: 12 })],
    } satisfies Partial<State>);
    useGame.getState().tick(2); // age 56 > 55s TTL — the plate dies
    const s = useGame.getState();
    expect(s.misses).toBe(1);
    expect(s.drownTil).toBeGreaterThan(60);
  });

  it("a calm service leaves the throttle alone", () => {
    useGame.setState({
      tickets: [ticket({ id: 7, state: "rail", age: 40, dish: "Pommes purée" })],
    } satisfies Partial<State>);
    useGame.getState().tick(0.1);
    expect(useGame.getState().drownTil).toBe(-999);
  });
});

describe("better pans earn their eighty quid", () => {
  const fire = async (gear: number) => {
    const useGame = await freshGame();
    useGame.getState().resetCareer();
    useGame.setState({
      phase: "service", paused: false, glossary: false, openingStep: null,
      correction: null, serviceTime: 20, rng: () => 0.5,
      career: { ...useGame.getState().career, night: 3, gear },
      tickets: [ticket({ id: 7, dish: "Pommes purée", state: "plating", plateAt: 22, plateDur: 10 })],
    } satisfies Partial<State>);
    useGame.getState().firePlate(7);
    return useGame.getState().tickets.find((t) => t.id === 7)!.quality;
  };

  it("lifts the plate that comes off the station", async () => {
    const plain = await fire(0);
    const panned = await fire(3);
    expect(panned).toBeGreaterThan(plain);
  });
});

describe("a save that lost its brigade", () => {
  it("heals at the doors instead of ending the night at the review card", async () => {
    const useGame = await freshGame();
    useGame.getState().resetCareer();
    useGame.setState({
      phase: "briefing",
      cooks: [],
      career: { ...useGame.getState().career, night: 3 },
    } satisfies Partial<State>);
    useGame.getState().startService();
    const s = useGame.getState();
    expect(s.cooks.length).toBe(3);
    expect(s.phase).toBe("service");
    s.tick(0.2);
    // a brigade is a night that ends; an empty roster is not
    expect(useGame.getState().phase).toBe("service");
    expect(useGame.getState().serviceTime).toBeGreaterThan(0);
  });
});
