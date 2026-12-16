import { describe, it, expect, vi, beforeEach } from "vitest";
import type { Game, State } from "./mood.test";
import { advanceSimulation } from "./timing";

vi.mock("./sound", () => ({ sfx: vi.fn(), unlockAudio: vi.fn(), setMasterMuted: vi.fn(), duckAmbience: vi.fn(), playCookCell: vi.fn() }));
vi.mock("./voice", () => ({ speakBaked: vi.fn(), speakChatter: vi.fn(), speakChatterAnswer: vi.fn(), speakChorus: vi.fn(), speakLine: vi.fn(),
  speakTaste: vi.fn(), speakTakeover: vi.fn(), speakReview: vi.fn(), speakChef: vi.fn(), speakChefThen: vi.fn((_v: string, _p: string, _t: string, after: () => void) => after()) }));
vi.mock("./og", () => ({ initOg: vi.fn(), submitBoard: vi.fn(), unlockAch: vi.fn(), trackEvent: vi.fn() }));

const storage = new Map<string, string>();
vi.stubGlobal("localStorage", {
  getItem: (k: string) => storage.get(k) ?? null,
  setItem: (k: string, v: string) => void storage.set(k, v),
  removeItem: (k: string) => void storage.delete(k),
  clear: () => storage.clear(), key: () => null, length: 0,
});
vi.stubGlobal("performance", { now: () => Date.now() });

async function freshGame() { vi.resetModules(); return (await import("./state")).useGame; }
let useGame: Game;

beforeEach(async () => {
  useGame = await freshGame();
  useGame.getState().resetCareer();
});

function runService(fps: number) {
  useGame.setState({ phase: "service", paused: false, openingStep: null, serviceTime: 0 } satisfies Partial<State>);
  let acc = 0;
  const frames = fps * 200;
  for (let i = 0; i < frames; i++) {
    acc = advanceSimulation(acc, 1 / fps, (dt) => useGame.getState().tick(dt));
    if (useGame.getState().phase !== "service") break;
  }
  return useGame.getState();
}

describe("the service clock integrates real time at every frame rate", () => {
  for (const fps of [144, 60, 30, 10]) {
    it(`${fps}fps: the night actually ends`, () => {
      const s = runService(fps);
      // SERVICE_LEN is 150s; either the clock got there or the night closed early
      expect(s.phase === "review" || s.serviceTime >= 149.9).toBe(true);
    });
  }
});
