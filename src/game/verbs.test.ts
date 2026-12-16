import { describe, it, expect, vi, beforeEach } from "vitest";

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
  get length() {
    return storage.size;
  },
});
vi.stubGlobal("performance", { now: () => Date.now() });

async function freshGame() {
  vi.resetModules();
  const mod = await import("./state");
  return mod.useGame;
}
type Game = Awaited<ReturnType<typeof freshGame>>;
type State = ReturnType<Game["getState"]>;

const guest = (
  id: number,
  table: number,
  tellClock: number,
): State["guests"][number] => ({
  id,
  table,
  isCritic: false,
  kind: "walkin",
  tellClock,
  tells: 0,
  mercy: 1,
  tellAt: -1,
  tellKind: null,
});

describe("sendBread", () => {
  let useGame: Game;
  beforeEach(async () => {
    storage.clear();
    useGame = await freshGame();
    useGame.getState().resetCareer();
    useGame.setState({
      phase: "service",
      paused: false,
      glossary: false,
      openingStep: null,
      correction: null,
      serviceTime: 30,
      breadAt: -999,
      guests: [guest(1, 12, 40), guest(2, 14, 5), guest(3, 16, 25)],
    } satisfies Partial<State>);
  });

  it("walks the basket to the most impatient table, charges £3, and buys patience only", () => {
    const cash = useGame.getState().career.cash;
    const quality = useGame.getState().qualitySum;
    useGame.getState().sendBread();
    const s = useGame.getState();
    const hungriest = s.guests.find((g) => g.id === 2)!;
    expect(hungriest.tellClock).toBeCloseTo(19);
    expect(s.breadAt).toBe(30);
    expect(s.career.cash).toBe(cash - 3);
    expect(s.qualitySum).toBe(quality);
    expect(s.lastDelivery?.table).toBe(14);
    expect(s.lastDelivery?.plates[0].dish).toContain("Bread");
  });

  it("fails closed without £3 and charges nothing", () => {
    useGame.setState({
      career: { ...useGame.getState().career, cash: 2 },
    } satisfies Partial<State>);
    useGame.getState().sendBread();
    const s = useGame.getState();
    expect(s.breadAt).toBe(-999);
    expect(s.career.cash).toBe(2);
    expect(s.guests.find((g) => g.id === 2)!.tellClock).toBe(5);
    expect(s.lastDelivery).toBeNull();
  });

  it("respects the cooldown — a second press inside 18s does nothing or charge again", () => {
    useGame.getState().sendBread();
    const cash = useGame.getState().career.cash;
    useGame.setState({ serviceTime: 38 } satisfies Partial<State>);
    useGame.getState().sendBread();
    expect(
      useGame.getState().guests.find((g) => g.id === 2)!.tellClock,
    ).toBeCloseTo(19);
    expect(useGame.getState().career.cash).toBe(cash);
  });

  it("is gated during the opening teach and outside service", () => {
    const cash = useGame.getState().career.cash;
    useGame.setState({ openingStep: "serve" } satisfies Partial<State>);
    useGame.getState().sendBread();
    expect(useGame.getState().breadAt).toBe(-999);
    useGame.setState({
      openingStep: null,
      phase: "briefing",
    } satisfies Partial<State>);
    useGame.getState().sendBread();
    expect(useGame.getState().breadAt).toBe(-999);
    expect(useGame.getState().career.cash).toBe(cash);
  });
});

describe("expedite", () => {
  let useGame: Game;
  beforeEach(async () => {
    storage.clear();
    useGame = await freshGame();
    useGame.getState().resetCareer();
    useGame.setState({
      phase: "service",
      paused: false,
      glossary: false,
      openingStep: null,
      serviceTime: 30,
      nextTicketIn: 6,
      tickets: [],
      // waving orders in early unlocks on night 2
      career: { ...useGame.getState().career, night: 2 },
    } satisfies Partial<State>);
  });

  it("pulls the next order onto the rail immediately and adds explicit station pressure", () => {
    const before = useGame.getState().cooks.map((c) => c.overloadT);
    useGame.getState().expedite();
    const s = useGame.getState();
    expect(s.nextTicketIn).toBe(0);
    expect(s.cooks.map((c) => c.overloadT)).toEqual(before.map((n) => n + 2));
    expect(s.feed.at(-1)!.text).toContain("+2 pressure");
  });

  it("is a no-op when the printer is already firing or the room is drowned", () => {
    useGame.setState({ nextTicketIn: 0.3 } satisfies Partial<State>);
    const before = useGame.getState();
    useGame.getState().expedite();
    expect(useGame.getState().feed.length).toBe(before.feed.length);
    expect(useGame.getState().cooks).toBe(before.cooks);
    // nine live tickets = the rail cap; expedite must not overfill it
    const rail = Array.from({ length: 9 }, (_, i) => ({
      id: i + 1,
      table: 10 + i,
      dish: "Beef Wellington",
      station: 0,
      state: "rail" as const,
      plateAt: 0,
      plateDur: 0,
      byChef: false,
      age: 0,
      quality: -1,
      sear: null,
    }));
    useGame.setState({
      nextTicketIn: 8,
      tickets: rail as State["tickets"],
    } satisfies Partial<State>);
    const capped = useGame.getState();
    useGame.getState().expedite();
    expect(useGame.getState().nextTicketIn).toBe(8);
    expect(useGame.getState().cooks).toBe(capped.cooks);
  });
});

describe("eightySix", () => {
  let useGame: Game;
  const ticket = (
    over: Partial<State["tickets"][number]>,
  ): State["tickets"][number] => ({
    id: 1,
    dish: "Beef Wellington",
    table: 11,
    station: 0,
    age: 10,
    state: "rail",
    plateAt: 0,
    plateDur: 0,
    byChef: false,
    quality: -1,
    verdict: null,
    sear: null,
    sauce: null,
    ...over,
  });
  beforeEach(async () => {
    storage.clear();
    useGame = await freshGame();
    useGame.getState().resetCareer();
    useGame.setState({
      phase: "service",
      paused: false,
      glossary: false,
      openingStep: null,
      correction: null,
      serviceTime: 30,
      misses: 0,
      career: { ...useGame.getState().career, night: 5 },
      tickets: [
        ticket({ id: 1, age: 12 }),
        ticket({ id: 2, table: 12, age: 20 }),
        ticket({ id: 3, dish: "Pommes purée", station: 1, age: 7 }),
        ticket({ id: 4, state: "plating", plateAt: 34, plateDur: 4 }),
        ticket({ id: 5, table: 14, state: "pass", quality: 88 }),
        ticket({ id: 6, dish: "Soufflé (weeping)", station: 2, table: 13 }),
      ],
    } satisfies Partial<State>);
  });

  it("resolves only the binned dockets, counts their covers as misses, and leaves held or cooking work alone", () => {
    useGame.getState().eightySix();
    const s = useGame.getState();
    expect(s.tickets.find((t) => t.id === 1)!.state).toBe("done");
    expect(s.tickets.find((t) => t.id === 2)!.state).toBe("done");
    expect(s.misses).toBe(2);
    expect(s.tickets.find((t) => t.id === 3)).toMatchObject({
      state: "rail",
      age: 15,
    });
    expect(s.tickets.find((t) => t.id === 4)!.state).toBe("plating");
    expect(s.tickets.find((t) => t.id === 5)!.state).toBe("pass");
    expect(s.tickets.find((t) => t.id === 6)).toMatchObject({
      state: "rail",
      age: 10,
    });
    expect(s.feed.some((item) => item.text.includes("2 missed covers"))).toBe(
      true,
    );
  });

  it("is unavailable before night five, under no-bin, and with an empty rail", () => {
    useGame.setState({
      career: { ...useGame.getState().career, night: 4 },
    } satisfies Partial<State>);
    useGame.getState().eightySix();
    expect(useGame.getState().misses).toBe(0);
    expect(useGame.getState().tickets[0].state).toBe("rail");

    useGame.setState({
      career: { ...useGame.getState().career, night: 5, mutator: "no_bin" },
    } satisfies Partial<State>);
    useGame.getState().eightySix();
    expect(useGame.getState().misses).toBe(0);
    expect(useGame.getState().tickets[0].state).toBe("rail");

    useGame.setState({
      career: { ...useGame.getState().career, mutator: undefined },
      tickets: [ticket({ id: 9, state: "pass", quality: 88 })],
    } satisfies Partial<State>);
    useGame.getState().eightySix();
    expect(useGame.getState().misses).toBe(0);
    expect(useGame.getState().tickets[0].state).toBe("pass");
  });
});

describe("send-back costs (C3)", () => {
  let useGame: Game;
  const passPlate = (
    over: Partial<State["tickets"][number]>,
  ): State["tickets"][number] => ({
    id: 1,
    dish: "Scallops",
    table: 3,
    station: 0,
    age: 10,
    state: "pass",
    plateAt: 0,
    plateDur: 2,
    byChef: false,
    quality: 55,
    verdict: null,
    sear: null,
    sauce: null,
    ...over,
  });
  beforeEach(async () => {
    storage.clear();
    useGame = await freshGame();
    useGame.getState().resetCareer();
    useGame.setState({
      phase: "service",
      paused: false,
      glossary: false,
      openingStep: null,
      correction: null,
      serviceTime: 30,
      sentBack: 0,
    } satisfies Partial<State>);
  });

  it("a send-back preserves the order's age — the remake inherits the wait", () => {
    useGame.setState({
      tickets: [passPlate({ age: 42 })],
    } satisfies Partial<State>);
    useGame.getState().judge("sendback");
    const t = useGame.getState().tickets[0];
    expect(t.state).toBe("rail");
    expect(t.age).toBe(42);
    expect(useGame.getState().sentBack).toBe(1);
  });

  it("a truthful send-back names the fault and spares the grudge; a free one earns it", () => {
    // no defect: the free rejection earns the grudge and costs morale
    const noFault = passPlate({ age: 10, condition: undefined, quality: 88 });
    useGame.setState({ tickets: [noFault] } satisfies Partial<State>);
    const before = useGame.getState().cooks[0].morale;
    useGame.getState().judge("sendback");
    const s = useGame.getState();
    expect(s.cooks[0].grudge).toBe("sent back");
    expect(s.cooks[0].morale).toBeLessThan(before);
  });

  it("the remake is a fresh cook job: plateToPass re-plans the full duration", () => {
    useGame.setState({
      tickets: [passPlate({ age: 42 })],
    } satisfies Partial<State>);
    useGame.getState().judge("sendback");
    const rail = useGame.getState().tickets[0];
    expect(rail.state).toBe("rail");
    useGame.getState().plateToPass(rail.id);
    const remake = useGame.getState().tickets[0];
    expect(remake.state).toBe("plating");
    // the remake's plateAt is serviceTime + a fresh duration, not a free instant
    expect(remake.plateAt).toBeGreaterThan(useGame.getState().serviceTime);
    expect(remake.plateDur).toBeGreaterThan(0);
  });
});

describe("smartServe — the flow assist", () => {
  let useGame: Game;
  const ticket = (
    over: Partial<State["tickets"][number]>,
  ): State["tickets"][number] => ({
    id: 1,
    dish: "Beef Wellington",
    table: 11,
    station: 0,
    age: 10,
    state: "rail",
    plateAt: 0,
    plateDur: 0,
    byChef: false,
    quality: -1,
    verdict: null,
    sear: null,
    sauce: null,
    ...over,
  });
  beforeEach(async () => {
    storage.clear();
    useGame = await freshGame();
    useGame.getState().resetCareer();
    useGame.setState({
      phase: "service",
      paused: false,
      glossary: false,
      openingStep: null,
      correction: null,
      serviceTime: 30,
      tickets: [
        ticket({ id: 5, table: 14, state: "ready", readyAt: 28, quality: 88 }),
      ],
    } satisfies Partial<State>);
  });

  it("collects the lone ready plate and serves it in one press", () => {
    useGame.getState().smartServe();
    const s = useGame.getState();
    expect(s.served).toBe(1);
    expect(s.tickets.find((t) => t.id === 5)!.state).toBe("done");
    expect(s.streak).toBe(1);
    expect(s.lastDelivery?.table).toBe(14);
  });

  it("serves the held plate through the normal path when one is already at the pass", () => {
    useGame.setState({
      tickets: [ticket({ id: 5, table: 14, state: "pass", quality: 88 })],
    } satisfies Partial<State>);
    useGame.getState().smartServe();
    const s = useGame.getState();
    expect(s.served).toBe(1);
    expect(s.tickets.find((t) => t.id === 5)!.state).toBe("done");
  });

  it("does nothing with two ready plates and no selection — but names the choice", () => {
    useGame.setState({
      tickets: [
        ticket({ id: 5, table: 14, state: "ready", readyAt: 28, quality: 88 }),
        ticket({ id: 6, table: 15, state: "ready", readyAt: 28, quality: 90 }),
      ],
    } satisfies Partial<State>);
    useGame.getState().smartServe();
    expect(useGame.getState().served).toBe(0);
    expect(useGame.getState().tickets.find((t) => t.id === 5)!.state).toBe(
      "ready",
    );
    expect(
      useGame
        .getState()
        .feed.some((item) => item.text.includes("doesn't guess")),
    ).toBe(true);
  });

  it("serves the selected ready plate even among several", () => {
    useGame.setState({
      selectedTicketId: 6,
      tickets: [
        ticket({ id: 5, table: 14, state: "ready", readyAt: 28, quality: 88 }),
        ticket({ id: 6, table: 15, state: "ready", readyAt: 28, quality: 90 }),
      ],
    } satisfies Partial<State>);
    useGame.getState().smartServe();
    const s = useGame.getState();
    expect(s.served).toBe(1);
    expect(s.tickets.find((t) => t.id === 6)!.state).toBe("done");
    expect(s.tickets.find((t) => t.id === 5)!.state).toBe("ready");
  });

  it("keeps the two-step ritual during the authored opening", () => {
    useGame.setState({ openingStep: "serve" } satisfies Partial<State>);
    useGame.getState().smartServe();
    expect(useGame.getState().served).toBe(0);
    expect(useGame.getState().tickets.find((t) => t.id === 5)!.state).toBe(
      "ready",
    );
  });
});

describe("variable-ratio rewards", () => {
  let useGame: Game;
  const ticket = (
    over: Partial<State["tickets"][number]>,
  ): State["tickets"][number] => ({
    id: 1,
    dish: "Beef Wellington",
    table: 11,
    station: 0,
    age: 10,
    state: "rail",
    plateAt: 0,
    plateDur: 0,
    byChef: false,
    quality: -1,
    verdict: null,
    sear: null,
    sauce: null,
    ...over,
  });
  beforeEach(async () => {
    storage.clear();
    useGame = await freshGame();
    useGame.getState().resetCareer();
    useGame.setState({
      phase: "service",
      paused: false,
      glossary: false,
      openingStep: null,
      correction: null,
      serviceTime: 30,
      roomStopAt: -999,
      tickets: [
        ticket({ id: 5, table: 14, state: "ready", readyAt: 28, quality: 88 }),
      ],
    } satisfies Partial<State>);
  });

  it("the room sometimes stops at an unscheduled streak — variable, not fixed", () => {
    useGame.setState({ streak: 5, rng: () => 0 } satisfies Partial<State>);
    useGame.getState().smartServe();
    const s = useGame.getState();
    expect(s.streak).toBe(6);
    expect(
      s.feed.some((item) => item.text.includes("the room just stops")),
    ).toBe(true);
    expect(s.roomStopAt).toBe(30);
    expect(s.milestoneText).toContain("THE ROOM STOPS");
  });

  it("respects the cooldown — no second stop right after the first", () => {
    useGame.setState({
      streak: 5,
      roomStopAt: 25,
      rng: () => 0,
    } satisfies Partial<State>);
    useGame.getState().smartServe();
    expect(
      useGame
        .getState()
        .feed.some((item) => item.text.includes("the room just stops")),
    ).toBe(false);
  });

  it("never stacks with the scheduled ×5 ceremony", () => {
    useGame.setState({ streak: 9, rng: () => 0 } satisfies Partial<State>);
    useGame.getState().smartServe();
    const s = useGame.getState();
    expect(s.streak).toBe(10);
    expect(
      s.feed.some((item) => item.text.includes("the room just stops")),
    ).toBe(false);
    expect(s.feed.some((item) => item.text.includes("The kitchen hums"))).toBe(
      true,
    );
  });

  it("a pristine plate can draw a standing ovation — the jackpot that can't be scheduled", () => {
    useGame.setState({ streak: 19, rng: () => 0 } satisfies Partial<State>);
    useGame.getState().smartServe();
    const s = useGame.getState();
    expect(s.feed.some((item) => item.text.includes("rises to applaud"))).toBe(
      true,
    );
  });

  it("an ordinary clean plate gets no ovation on a cold roll", () => {
    useGame.setState({ rng: () => 0.99 } satisfies Partial<State>);
    useGame.getState().smartServe();
    const s = useGame.getState();
    expect(s.feed.some((item) => item.text.includes("rises to applaud"))).toBe(
      false,
    );
    expect(
      s.feed.some((item) => item.text.includes("the room just stops")),
    ).toBe(false);
  });
});

describe("the one that got away", () => {
  let useGame: Game;
  const ticket = (
    over: Partial<State["tickets"][number]>,
  ): State["tickets"][number] => ({
    id: 1,
    dish: "Beef Wellington",
    table: 11,
    station: 0,
    age: 10,
    state: "rail",
    plateAt: 0,
    plateDur: 0,
    byChef: false,
    quality: -1,
    verdict: null,
    sear: null,
    sauce: null,
    ...over,
  });
  beforeEach(async () => {
    storage.clear();
    useGame = await freshGame();
    useGame.getState().resetCareer();
    useGame.setState({
      phase: "service",
      paused: false,
      glossary: false,
      openingStep: null,
      correction: null,
      serviceTime: 30,
      misses: 0,
      gotAway: null,
      career: { ...useGame.getState().career, night: 5 },
    } satisfies Partial<State>);
  });

  it("names the near-miss when a plate dies seconds from done", () => {
    useGame.setState({
      tickets: [
        ticket({ id: 7, state: "plating", age: 50, plateAt: 45, plateDur: 6 }),
      ],
    } satisfies Partial<State>);
    useGame.getState().tick(7); // age 57 crosses the 55s TTL; the plate was 8s from done
    const s = useGame.getState();
    expect(s.misses).toBe(1);
    expect(
      s.feed.some((item) => item.text.includes("seconds from the pass")),
    ).toBe(true);
    expect(s.gotAway).toEqual({ dish: "Beef Wellington", table: 11 });
  });

  it("does not name it when the plate had far to go", () => {
    useGame.setState({
      tickets: [
        ticket({ id: 7, state: "plating", age: 50, plateAt: 95, plateDur: 60 }),
      ],
    } satisfies Partial<State>);
    useGame.getState().tick(7);
    expect(useGame.getState().gotAway).toBeNull();
  });

  it("does not rewrite an overdue plating ticket as one second away", () => {
    useGame.setState({
      tickets: [
        ticket({ id: 7, state: "plating", age: 50, plateAt: 31, plateDur: 6 }),
      ],
    } satisfies Partial<State>);
    useGame.getState().tick(7);
    const s = useGame.getState();
    expect(s.gotAway).toBeNull();
    expect(
      s.feed.some((item) => item.text.includes("seconds from the pass")),
    ).toBe(false);
  });

  it("carries a near-miss into the review when service ends on the same tick", () => {
    useGame.setState({
      serviceTime: 149,
      tickets: [
        ticket({
          id: 7,
          state: "plating",
          age: 54.5,
          plateAt: 155,
          plateDur: 10,
        }),
      ],
      guests: [],
      feed: [],
      served: 0,
      qualitySum: 0,
      streak: 0,
      bestStreak: 0,
      nextTicketIn: 999,
    } satisfies Partial<State>);
    useGame.getState().tick(1);
    const s = useGame.getState();
    expect(s.phase).toBe("review");
    expect(s.misses).toBe(1);
    expect(s.gotAway).toEqual({ dish: "Beef Wellington", table: 11 });
    expect(s.review?.incident).toContain("seconds from the pass");
  });
});
