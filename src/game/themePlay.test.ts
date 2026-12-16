import { describe, it, expect, vi, beforeEach } from "vitest";
import type { Game, State } from "./mood.test";
import type { Ticket } from "./state";
import { THEMES } from "./season";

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

const guest = (id: number, table: number): State["guests"][number] => ({
  id,
  table,
  isCritic: false,
  kind: "walkin",
  tellClock: 999,
  tells: 0,
  mercy: 1,
  tellAt: -1,
  tellKind: null,
});

const doneTicket = (id: number, over: Partial<Ticket> = {}): Ticket =>
  ({
    id,
    dish: "Pommes purée",
    table: 12,
    station: 1,
    age: 10,
    state: "done",
    plateAt: 0,
    plateDur: 0,
    byChef: false,
    quality: 70,
    verdict: "serve",
    sear: null,
    sauce: null,
    beat: true,
    ...over,
  }) as Ticket;

const exam = (over: Partial<NonNullable<State["themePlay"]>> = {}) =>
  ({
    cuisine: "french",
    beat: "reduction",
    state: "open",
    at: 60,
    until: 100,
    ids: [],
    tables: [],
    served: [],
    ...over,
  }) as NonNullable<State["themePlay"]>;

const night = (n: number) => ({
  career: { ...useGame.getState().career, night: n },
});

beforeEach(async () => {
  storage.clear();
  useGame = await freshGame();
  useGame.getState().resetCareer();
  useGame.setState({
    cooks: useGame.getState().cooks.map((c) => ({ ...c, morale: 90 })),
  });
});

describe("Laurent's reduction", () => {
  it("is saved only by walking to the sauce station and tending it", () => {
    useGame.setState({
      phase: "service",
      paused: false,
      glossary: false,
      openingStep: null,
      correction: null,
      serviceTime: 75,
      stance: "sauce",
      tickets: [],
      nextTicketIn: 999,
      themePlay: exam(),
      ...night(4),
    });
    const ego0 = useGame.getState().ego;
    useGame.getState().tendSauce();
    const s = useGame.getState();
    expect(s.themePlay?.state).toBe("kept");
    expect(s.ego).toBe(ego0 + 5);
  });

  it("refuses a chef who never left the pass", () => {
    useGame.setState({
      phase: "service",
      paused: false,
      glossary: false,
      openingStep: null,
      correction: null,
      serviceTime: 75,
      stance: "pass",
      tickets: [],
      nextTicketIn: 999,
      themePlay: exam(),
      ...night(4),
    });
    useGame.getState().tendSauce();
    const s = useGame.getState();
    expect(s.themePlay?.state).toBe("open");
    expect(s.feed.at(-1)?.text).toMatch(/sauce station/);
  });

  it("dies on the clock if nobody tends it", () => {
    useGame.setState({
      phase: "service",
      paused: false,
      glossary: false,
      openingStep: null,
      correction: null,
      serviceTime: 91.95,
      stance: "pass",
      tickets: [],
      nextTicketIn: 999,
      themePlay: exam({ until: 92 }),
      ...night(4),
    });
    useGame.getState().tick(0.1);
    expect(useGame.getState().themePlay?.state).toBe("lost");
  });
});

describe("the exam's dockets", () => {
  it("spawns a Spanish round across three different tables", () => {
    useGame.setState({
      phase: "service",
      paused: false,
      glossary: false,
      openingStep: null,
      correction: null,
      serviceTime: 61.9,
      nextTicketIn: 999,
      tickets: [],
      guests: [guest(1, 10), guest(2, 11), guest(3, 12), guest(4, 13), guest(5, 14)],
      themePlay: exam({
        cuisine: "spanish",
        beat: "wave",
        state: "armed",
        at: -1,
        until: -1,
      }),
      ...night(3),
    });
    useGame.getState().tick(0.2);
    const s = useGame.getState();
    expect(s.themePlay?.state).toBe("open");
    const beat = s.tickets.filter((t) => t.beat);
    expect(beat).toHaveLength(3);
    expect(new Set(beat.map((t) => t.table)).size).toBe(3);
    expect(new Set(beat.map((t) => t.dish))).toEqual(
      new Set(THEMES.spanish.signature),
    );
  });

  it("numbers the omakase courses in order", () => {
    useGame.setState({
      phase: "service",
      paused: false,
      glossary: false,
      openingStep: null,
      correction: null,
      serviceTime: 65.9,
      nextTicketIn: 999,
      tickets: [],
      guests: [guest(1, 12)],
      themePlay: exam({
        cuisine: "japanese",
        beat: "course",
        state: "armed",
        at: -1,
        until: -1,
      }),
      ...night(8),
    });
    useGame.getState().tick(0.2);
    const beat = useGame.getState().tickets.filter((t) => t.beat);
    expect(beat.map((t) => t.course).sort()).toEqual([1, 2, 3]);
    expect(new Set(beat.map((t) => t.table)).size).toBe(1);
  });

  it("keeps the long table only when the plates land together", () => {
    const run = (times: number[]) => {
      useGame.setState({
        phase: "service",
        paused: false,
        glossary: false,
        openingStep: null,
        correction: null,
        serviceTime: 70,
        nextTicketIn: 999,
        guests: [],
        themePlay: exam({
          cuisine: "west-african",
          beat: "table",
          ids: [1, 2, 3],
          tables: [12],
          served: times.map((at, i) => ({ id: i + 1, at })),
        }),
        tickets: [],
        ...night(6),
      });
      useGame.getState().tick(0.1);
      return useGame.getState().themePlay?.state;
    };
    expect(run([50, 58, 64])).toBe("kept");
    expect(run([50, 58, 80])).toBe("lost");
  });

  it("keeps an omakase only when the courses went out in order", () => {
    const run = (times: number[]) => {
      useGame.setState({
        phase: "service",
        paused: false,
        glossary: false,
        openingStep: null,
        correction: null,
        serviceTime: 70,
        nextTicketIn: 999,
        guests: [],
        themePlay: exam({
          cuisine: "japanese",
          beat: "course",
          ids: [1, 2, 3],
          tables: [12],
          served: times.map((at, i) => ({ id: i + 1, at, course: i + 1 })),
        }),
        tickets: [],
        ...night(8),
      });
      useGame.getState().tick(0.1);
      return useGame.getState().themePlay?.state;
    };
    expect(run([50, 54, 60])).toBe("kept");
    // the course numbered 3 went out first: the sequence broke
    expect(run([50, 60, 48])).toBe("lost");
  });

  it("loses the exam when one of its dockets dies on the rail", () => {
    useGame.setState({
      phase: "service",
      paused: false,
      glossary: false,
      openingStep: null,
      correction: null,
      serviceTime: 70,
      nextTicketIn: 999,
      guests: [],
      themePlay: exam({
        cuisine: "spanish",
        beat: "wave",
        ids: [1, 2, 3],
        tables: [10, 11, 12],
        served: [
          { id: 1, at: 50 },
          { id: 2, at: 52 },
        ],
      }),
      tickets: [],
      ...night(3),
    });
    useGame.getState().tick(0.1);
    expect(useGame.getState().themePlay?.state).toBe("lost");
  });
});

describe("the omakase at the pass", () => {
  const omakaseTickets = (): Ticket[] => [
    doneTicket(1, {
      state: "rail",
      verdict: null,
      beat: true,
      course: 1,
    }),
    doneTicket(2, {
      state: "pass",
      verdict: null,
      quality: 80,
      beat: true,
      course: 2,
    }),
    doneTicket(3, {
      state: "rail",
      verdict: null,
      beat: true,
      course: 3,
    }),
  ];

  it("fails the exam on the spot when a later course is served first", () => {
    useGame.setState({
      phase: "service",
      paused: false,
      glossary: false,
      openingStep: null,
      correction: null,
      serviceTime: 40,
      stance: "pass",
      nextTicketIn: 999,
      guests: [],
      themePlay: exam({
        cuisine: "japanese",
        beat: "course",
        ids: [1, 2, 3],
        tables: [12],
      }),
      tickets: omakaseTickets(),
      ...night(8),
    });
    useGame.getState().judge("serve");
    const s = useGame.getState();
    expect(s.themePlay?.state).toBe("lost");
    // base 65 service minus 10 for the disorder — the room heard it
    expect(s.hospitalitySum).toBe(55);
    expect(s.themePlay?.served).toEqual([]);
  });

  it("writes a serve receipt as each course goes out in order", () => {
    useGame.setState({
      phase: "service",
      paused: false,
      glossary: false,
      openingStep: null,
      correction: null,
      serviceTime: 40,
      stance: "pass",
      nextTicketIn: 999,
      guests: [],
      themePlay: exam({
        cuisine: "japanese",
        beat: "course",
        ids: [1, 2, 3],
        tables: [12],
      }),
      tickets: [
        doneTicket(1, {
          state: "pass",
          verdict: null,
          quality: 80,
          beat: true,
          course: 1,
        }),
        doneTicket(2, { state: "rail", verdict: null, beat: true, course: 2 }),
        doneTicket(3, { state: "rail", verdict: null, beat: true, course: 3 }),
      ],
      ...night(8),
    });
    useGame.getState().judge("serve");
    const s = useGame.getState();
    expect(s.themePlay?.state).toBe("open");
    expect(s.themePlay?.served).toEqual([{ id: 1, at: 40, course: 1 }]);
  });
});

describe("the room remembers", () => {
  it("installs the night's decor at the review and keeps it in the career", () => {
    useGame.setState({
      phase: "service",
      paused: false,
      glossary: false,
      openingStep: null,
      correction: null,
      serviceTime: 149.9,
      stance: "pass",
      tickets: [],
      nextTicketIn: 999,
      themePlay: exam({
        cuisine: "spanish",
        beat: "wave",
        state: "kept",
        ids: [901],
        served: [{ id: 901, at: 80 }],
      }),
      ...night(3),
    });
    useGame.getState().tick(0.2);
    const s = useGame.getState();
    expect(s.phase).toBe("review");
    expect(s.career.decor).toEqual(["spanish"]);
  });

  it("does not duplicate an upgrade the room already has", () => {
    useGame.setState({
      phase: "service",
      paused: false,
      glossary: false,
      openingStep: null,
      correction: null,
      serviceTime: 149.9,
      stance: "pass",
      tickets: [],
      nextTicketIn: 999,
      themePlay: exam({
        cuisine: "spanish",
        beat: "wave",
        state: "kept",
        ids: [901],
        served: [{ id: 901, at: 80 }],
      }),
      career: { ...useGame.getState().career, night: 3, decor: ["spanish"] },
    });
    useGame.getState().tick(0.2);
    expect(useGame.getState().career.decor).toEqual(["spanish"]);
  });
});
