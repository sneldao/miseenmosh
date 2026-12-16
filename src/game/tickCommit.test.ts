import { describe, it, expect, vi, beforeEach } from "vitest";
import type { Game, State } from "./mood.test";
import type { Ticket } from "./state";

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
    openingStep: null,
    serviceTime: 30,
    guests: [],
    events: [],
    ...over,
  } satisfies Partial<State>);

beforeEach(async () => {
  useGame = await freshGame();
  useGame.getState().resetCareer();
  useGame.setState({
    cooks: useGame.getState().cooks.map((c: Cook) => ({ ...c, morale: 90 })),
  });
});

const platingTicket = (over: Partial<Ticket> = {}): Ticket => ({
  id: 1,
  table: 11,
  dish: "Beef Wellington",
  station: 0,
  state: "plating",
  age: 2,
  plateAt: 20.05,
  plateDur: 4,
  byChef: false,
  quality: -1,
  verdict: null,
  sear: null,
  sauce: null,
  ...over,
} as Ticket);

describe("tick commit identity", () => {
  it("a tick that only advances the clocks re-renders nothing downstream", () => {
    toService({ tickets: [platingTicket({ plateAt: 45, age: 0.5 })] });
    // warm-up: the first tick fills derived fields (mood) the fixtures omit
    useGame.getState().tick(0.016);
    const s0 = useGame.getState();
    useGame.getState().tick(0.1);
    const s1 = useGame.getState();
    expect(s1.guests).toBe(s0.guests);
    expect(s1.feed).toBe(s0.feed);
    // the service clock stepped exactly one grid unit
    expect(s1.serviceTime - s0.serviceTime).toBeCloseTo(0.1, 5);
    // ticket age steps on the same grid — the rails re-render 10x a second,
    // not 60, and nothing else in the ticket changed
    const t0 = s0.tickets[0];
    const t1 = s1.tickets[0];
    expect(t1.age - t0.age).toBeCloseTo(0.1, 5);
    expect(t1.state).toBe(t0.state);
    expect(t1.quality).toBe(t0.quality);
  });

  it("a tick that finishes a plate commits a new tickets array", () => {
    toService({ tickets: [platingTicket()] });
    const before = useGame.getState().tickets;
    useGame.getState().tick(0.1);
    const after = useGame.getState().tickets;
    expect(after).not.toBe(before);
    expect(after.find((t: Ticket) => t.id === 1)?.state).toBe("ready");
  });

  it("small frame deltas accumulate instead of rounding back to zero", () => {
    toService({ tickets: [platingTicket({ plateAt: 45 })] });
    const before = useGame.getState().serviceTime;
    for (let i = 0; i < 60; i++) useGame.getState().tick(1 / 60);
    const after = useGame.getState().serviceTime;
    expect(after - before).toBeCloseTo(1, 5);
  });

  it("overload integrates small per-step time instead of snapping to zero", () => {
    toService({
      nextTicketIn: 999,
      tickets: [1, 2, 3].map((id) =>
        platingTicket({ id, table: 10 + id, plateAt: 45, age: 0 }),
      ),
    });
    useGame.getState().tick(0.1);
    const cook = useGame.getState().cooks.find((c) => c.station === 0)!;
    expect(cook.overloadT).toBeCloseTo(0.1, 5);
  });
});
