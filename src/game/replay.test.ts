import { describe, it, expect, vi, beforeEach } from "vitest";
import firstBite from "../../film/replays/first-bite.json";
import firstBiteGolden from "../../film/replays/first-bite.snapshots.json";
import livingPassSave from "../../film/replays/living-pass-save.json";
import livingPassSaveGolden from "../../film/replays/living-pass-save.snapshots.json";
import livingPassMiss from "../../film/replays/living-pass-miss.json";
import livingPassMissGolden from "../../film/replays/living-pass-miss.snapshots.json";
import type { ReplayScene } from "./replay";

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

async function freshReplay() {
  vi.resetModules();
  const { useGame } = await import("./state");
  const replay = await import("./replay");
  return { useGame, replay };
}

beforeEach(() => {
  storage.clear();
});

describe("deterministic replay stepper", () => {
  it("replays the first-bite scene beat by beat against the real store", async () => {
    const { useGame, replay } = await freshReplay();
    const player = replay.createReplayPlayer(useGame, firstBite as unknown as ReplayScene);
    const beats: { name: string; served: number; lastQuality: number | null; tasteBand: string | null; paused: boolean; takeover: string | null }[] = [];
    const offered: boolean[] = [];
    for (;;) {
      const snap = player.next();
      if (!snap) break;
      beats.push({
        name: snap.name,
        served: snap.served,
        lastQuality: snap.lastQuality,
        tasteBand: snap.tasteBand,
        paused: snap.paused,
        takeover: snap.takeover,
      });
      const s = useGame.getState();
      if (snap.name === "second-served") offered.push(!!s.tasteOffer);
      if (snap.name === "offer-expired") offered.push(!!s.tasteOffer);
    }
    expect(beats.map((b) => b.name)).toEqual([
      "open",
      "lamb-called",
      "whisked",
      "delight-served",
      "taste-delight",
      "resume",
      "second-called",
      "second-served",
      "offer-expired",
      "horror-called",
      "horror-waiting",
      "horror-collected",
      "horror-served",
      "taste-horror",
      "end",
    ]);
    const by = (name: string) => beats.find((b) => b.name === name)!;
    // arcade opens straight into service with the lamb ticket on the rail
    expect(by("open")).toMatchObject({ served: 0, lastQuality: null, tasteBand: null, paused: false });
    // the whisked lamb goes out hot and whole: nectar
    expect(by("delight-served")).toMatchObject({ served: 1, lastQuality: 88, tasteBand: null, paused: false });
    expect(by("taste-delight")).toMatchObject({ served: 1, lastQuality: 88, tasteBand: "nectar", paused: true });
    expect(by("resume")).toMatchObject({ served: 1, tasteBand: "nectar", paused: false });
    // the second plate is fine, and its offer is let expire untouched
    expect(by("second-served")).toMatchObject({ served: 2, lastQuality: 58, paused: false });
    expect(by("offer-expired")).toMatchObject({ served: 2, lastQuality: 58, paused: false });
    expect(offered).toEqual([true, false]);
    // the waited purée cools all the way out of the pass: horror
    expect(by("horror-called")).toMatchObject({ served: 2, lastQuality: 58 });
    expect(by("horror-waiting")).toMatchObject({ served: 2, lastQuality: 58 });
    expect(by("horror-served")).toMatchObject({ served: 3, lastQuality: 34, tasteBand: "nectar" });
    expect(by("taste-horror")).toMatchObject({ served: 3, lastQuality: 34, tasteBand: "horror", paused: true });
    expect(by("end")).toMatchObject({ served: 3, lastQuality: 34, tasteBand: "horror", paused: false });
    expect(beats.every((b) => b.takeover === null)).toBe(true);

    const s = useGame.getState();
    expect(s.phase).toBe("service");
    expect(s.served).toBe(3);
    expect(s.taste).toBeNull();
    expect(s.tasteOffer).toBeNull();
    expect(s.paused).toBe(false);
    expect(s.tastedDishes).toEqual(["Lamb sauce (missing)", "Beef Wellington"]);
    expect(s.tasteTally).toMatchObject({ offered: 3, taken: 2, nectar: 1, delight: 0, fine: 0, horror: 1 });
    expect(s.serviceTime).toBeGreaterThan(70);
    expect(s.serviceTime).toBeLessThan(72);
  });

  it("produces identical snapshots on a second fresh run", async () => {
    const a = await freshReplay();
    const first = a.replay
      .createReplayPlayer(a.useGame, firstBite as unknown as ReplayScene)
      .run();
    const b = await freshReplay();
    const second = b.replay
      .createReplayPlayer(b.useGame, firstBite as unknown as ReplayScene)
      .run();
    expect(second).toEqual(first);
    expect(first).toHaveLength(15);
  });

  it("matches the golden snapshots written by the film script", async () => {
    const { useGame, replay } = await freshReplay();
    const snaps = replay
      .createReplayPlayer(useGame, firstBite as unknown as ReplayScene)
      .run();
    expect(snaps).toEqual(firstBiteGolden.snapshots);
  });

  it("matches the living-pass goldens written by the film script", async () => {
    for (const [scene, golden] of [
      [livingPassSave, livingPassSaveGolden],
      [livingPassMiss, livingPassMissGolden],
    ] as const) {
      const { useGame, replay } = await freshReplay();
      const snaps = replay
        .createReplayPlayer(useGame, scene as unknown as ReplayScene)
        .run();
      expect(snaps).toEqual(golden.snapshots);
    }
  });

  it("living-pass-save and living-pass-miss diverge on the sauce outcome", async () => {
    const runScene = async (scene: unknown) => {
      const { useGame, replay } = await freshReplay();
      return replay.createReplayPlayer(useGame, scene as ReplayScene).run() as {
        name: string;
        served: number;
        sauceOutcome: { result: string } | null;
        delivery: { plates: { sauce: string | null }[] } | null;
      }[];
    };
    const save = await runScene(livingPassSave);
    const miss = await runScene(livingPassMiss);
    // both scenes fire the Night 2 lamb and serve it exactly once
    expect(save.find((s) => s.name === "lamb-served")?.served).toBe(1);
    expect(miss.find((s) => s.name === "lamb-served-broken")?.served).toBe(1);
    // the whisk at t=3 lands inside the 7 s window: outcome saved
    expect(save.find((s) => s.name === "whisked")?.sauceOutcome?.result).toBe("saved");
    expect(save.find((s) => s.name === "lamb-served")?.delivery?.plates[0]?.sauce).toBe("smooth");
    // no rescue: the split expires and the plate goes out split
    expect(miss.find((s) => s.name === "lamb-served-broken")?.sauceOutcome?.result).toBe("split");
    expect(miss.find((s) => s.name === "lamb-served-broken")?.delivery?.plates[0]?.sauce).toBe("split");
  });

  it("LP2 pass comparison: identical inputs, save vs neglected — only the sauce branch differs", async () => {
    const runScene = async (scene: unknown) => {
      const { useGame, replay } = await freshReplay();
      replay.createReplayPlayer(useGame, scene as ReplayScene).run();
      return useGame.getState();
    };
    const save = await runScene(livingPassSave);
    const miss = await runScene(livingPassMiss);
    // identical inputs -> identical service shape up to the whisk at t=3
    expect(save.served).toBe(miss.served);
    expect(save.career.cash).toBe(miss.career.cash);
    // the save logs the player's whisk intervention; the miss logs none
    const whiskEvents = (s: typeof save) =>
      s.events.filter((e) => e.kind === "intervention" && e.action === "whisk");
    expect(whiskEvents(save)).toHaveLength(1);
    expect(whiskEvents(miss)).toHaveLength(0);
    // and the served plate pays for it: 88/smooth saved vs 70/split neglected
    expect(save.lastDelivery?.plates[0]?.quality).toBe(88);
    expect(miss.lastDelivery?.plates[0]?.quality).toBe(70);
    expect(save.lastDelivery?.plates[0]?.condition?.sauce).toBe("smooth");
    expect(miss.lastDelivery?.plates[0]?.condition?.sauce).toBe("split");
    // the lesson outcome is recorded distinctly from the player help
    expect(save.career.lastSauceOutcome?.result).toBe("saved");
    expect(save.career.lastSauceHelp?.cookName).toBe("DIMITRI");
    expect(miss.career.lastSauceOutcome?.result).toBe("split");
    expect(miss.career.lastSauceHelp).toBeUndefined();
  });

  it("produces identical snapshots at 30, 60 and 120 Hz frame cadence", async () => {
    const runs: Record<string, unknown[]> = {};
    for (const hz of [30, 60, 120]) {
      const { useGame, replay } = await freshReplay();
      runs[hz] = replay
        .createReplayPlayer(useGame, firstBite as unknown as ReplayScene, hz)
        .run();
    }
    // the sim always steps at SIM_STEP, so frame cadence changes only when
    // inputs land relative to tick boundaries — same times, same outcomes
    expect(runs[30]).toEqual(runs[60]);
    expect(runs[120]).toEqual(runs[60]);
  });

  it("throws on an unknown action instead of silently skipping it", async () => {
    const { useGame, replay } = await freshReplay();
    const player = replay.createReplayPlayer(useGame, {
      name: "bad",
      seed: 1,
      start: "arcade",
      steps: [{ t: 0.1, kind: "action", name: "notAnAction" }],
    });
    expect(() => player.run()).toThrow(/unknown action "notAnAction"/);
  });

  it("key and pointer steps are safe without a DOM and beatless steps record nothing", async () => {
    const { useGame, replay } = await freshReplay();
    const player = replay.createReplayPlayer(useGame, {
      name: "noop",
      seed: 1,
      start: "arcade",
      steps: [
        { t: 0.05, kind: "press", key: "Shift" },
        { t: 0.1, kind: "pointer", x: 320, y: 180 },
        { t: 0.15, kind: "action", name: "closeTaste", beat: "after" },
      ],
    });
    const snaps = player.run();
    expect(snaps).toHaveLength(1);
    expect(snaps[0]).toMatchObject({ name: "after", t: 0.15, phase: "service", served: 0, paused: false, takeover: null });
    expect(player.finished).toBe(true);
    expect(player.next()).toBeNull();
    expect(player.snapshots()).toEqual(snaps);
  });

  it("starts a fixed night scene from the campaign path", async () => {
    const { useGame, replay } = await freshReplay();
    const player = replay.createReplayPlayer(useGame, {
      name: "night-three",
      seed: 7,
      start: { night: 3 },
      steps: [{ t: 0.05, kind: "press", key: "Shift", beat: "start" }],
    });
    const [snap] = player.run();
    expect(snap).toMatchObject({ name: "start", phase: "service", served: 0, paused: false });
    const s = useGame.getState();
    expect(s.arcade).toBe(false);
    expect(s.career.night).toBe(3);
  });
});

describe("sauce cue stamp (LP2)", () => {
  it("whisk intervention carries ticketId and the saved stamp is retained after serve", async () => {
    const { useGame, replay } = await freshReplay();
    replay
      .createReplayPlayer(useGame, {
        name: "cue-save",
        seed: 9001,
        start: { night: 2 },
        steps: [
          { t: 0.05, kind: "action", name: "plateToPass", args: [1] },
          { t: 3, kind: "action", name: "whisk" },
          { t: 4.1, kind: "action", name: "collectPlate", args: [1] },
          { t: 4.2, kind: "action", name: "judge", args: ["serve"] },
        ],
      } as unknown as ReplayScene)
      .run();
    const s = useGame.getState();
    const ev = s.events.find((e) => e.kind === "intervention" && e.action === "whisk");
    expect(ev && "ticketId" in ev ? ev.ticketId : null).toBe(1);
    // the resolved cue stamp survives the ticket being served
    expect(s.lastSauceCue).toMatchObject({ ticketId: 1, station: 1, phase: "saved" });
  });

  it("serves carry a dispatch record with recipient and plate marks (LP3)", async () => {
    const { useGame, replay } = await freshReplay();
    const { markSeedFor } = await import("./delivery");
    replay
      .createReplayPlayer(useGame, livingPassSave as unknown as ReplayScene)
      .run();
    const s = useGame.getState();
    const d = s.lastDispatch;
    expect(d?.kind).toBe("course");
    expect(d?.table).toBe(13);
    if (d?.kind === "course") {
      expect(d.guestId).toBe(3); // the regulars, resolved from guests
      expect(d.plates).toHaveLength(1);
      expect(d.plates[0].ticketId).toBe(1);
      expect(d.plates[0].markSeed).toBe(markSeedFor(1, d.id, 0));
      expect(d.plates[0].condition.sauce).toBe("smooth");
    }
    // the legacy projection still matches what old consumers read
    expect(s.lastDelivery?.table).toBe(13);
    expect(s.lastDelivery?.plates[0]?.dish).toBe("Lamb sauce (missing)");
    expect("ticketId" in (s.lastDelivery?.plates[0] ?? {})).toBe(false);
  });

  it("expiry stamps split and the cue is retained after the ticket is gone", async () => {
    const { useGame, replay } = await freshReplay();
    replay
      .createReplayPlayer(useGame, {
        name: "cue-miss",
        seed: 9001,
        start: { night: 2 },
        steps: [
          { t: 0.05, kind: "action", name: "plateToPass", args: [1] },
          { t: 7.2, kind: "press", key: "Shift" }, // window expired at ~7.1
          { t: 8.2, kind: "action", name: "collectPlate", args: [1] },
          { t: 8.3, kind: "action", name: "judge", args: ["serve"] },
        ],
      } as unknown as ReplayScene)
      .run();
    const s = useGame.getState();
    expect(s.lastSauceCue).toMatchObject({ ticketId: 1, station: 1, phase: "split" });
    const ticket = s.tickets.find((t) => t.id === 1);
    expect(ticket?.sauce ?? s.lastSauceCue?.phase).toBe("split");
  });
});
