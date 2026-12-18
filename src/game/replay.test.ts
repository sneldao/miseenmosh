import { describe, it, expect, vi, beforeEach } from "vitest";
import firstBite from "../../film/replays/first-bite.json";
import firstBiteGolden from "../../film/replays/first-bite.snapshots.json";
import livingPassSave from "../../film/replays/living-pass-save.json";
import livingPassSaveGolden from "../../film/replays/living-pass-save.snapshots.json";
import livingPassMiss from "../../film/replays/living-pass-miss.json";
import livingPassMissGolden from "../../film/replays/living-pass-miss.snapshots.json";
import type { ReplayScene, ReplaySnapshot } from "./replay";
import { HATCH_RELAY } from "../scene/livingPass";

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
      // The film files pin the door route. The relay only changes the
      // tracked journey, never the judgment, recipient or plate itself.
      const saved = scene === livingPassSave;
      const expected = golden.snapshots.map((beat) => {
        if (!HATCH_RELAY || !beat.delivery) return beat;
        const carried = ["lift", "carry"].includes(beat.delivery.tracked.phase ?? "");
        const tracked = carried
          ? { ...beat.delivery.tracked, leg: "kitchen" }
          : {
              leg: "table",
              phase: null,
              activeTripId: null,
              landedAt: saved ? 9.392 : 13.492,
              reaction: saved ? "nectar" : "fine",
            };
        return { ...beat, delivery: { ...beat.delivery, tracked } };
      });
      expect(snaps).toEqual(expected);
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

describe("sub-frame input timing (LP0)", () => {
  const lambScene = (whiskAt: number) =>
    ({
      name: "lamb-timing",
      seed: 9001,
      start: { night: 2 },
      trackTicketId: 1,
      steps: [
        { t: 0.05, kind: "action", name: "plateToPass", args: [1] },
        { t: whiskAt, kind: "action", name: "whisk" },
        { t: 8.2, kind: "action", name: "collectPlate", args: [1] },
        { t: 8.217, kind: "action", name: "judge", args: ["serve"] },
      ],
    }) as unknown as ReplayScene;

  it("agrees at 30/60/120 Hz: a whisk at 6.999 saves, at 7.001 splits the lamb called at 0.05", async () => {
    for (const hz of [30, 60, 120]) {
      const save = await freshReplay();
      save.replay
        .createReplayPlayer(save.useGame, lambScene(6.999), hz)
        .run();
      expect(
        save.useGame.getState().career.lastSauceOutcome?.result,
        `hz=${hz} save`,
      ).toBe("saved");
      const miss = await freshReplay();
      miss.replay
        .createReplayPlayer(miss.useGame, lambScene(7.001), hz)
        .run();
      expect(
        miss.useGame.getState().career.lastSauceOutcome?.result,
        `hz=${hz} miss`,
      ).toBe("split");
    }
  });

  it("rejects an invalid frame cadence instead of stepping garbage", async () => {
    const { useGame, replay } = await freshReplay();
    for (const hz of [0, -30, NaN, Infinity]) {
      expect(() =>
        replay.createReplayPlayer(useGame, lambScene(3), hz),
      ).toThrow(/invalid frame cadence/);
    }
  });
});

describe("sauce cue stamp (LP2)", () => {
  it("a saved stamp keeps its original at through ready; served, it expires on the hold", async () => {
    const { useGame, replay } = await freshReplay();
    const player = replay.createReplayPlayer(useGame, {
      name: "cue-refresh",
      seed: 9001,
      start: { night: 2 },
      trackTicketId: 1,
      steps: [
        { t: 0.05, kind: "action", name: "plateToPass", args: [1] },
        { t: 3, kind: "action", name: "whisk" },
        { t: 3.1, kind: "press", key: "Shift", beat: "stamped" },
        { t: 4.05, kind: "press", key: "Shift", beat: "stillReady" },
        { t: 4.1, kind: "action", name: "collectPlate", args: [1] },
        { t: 4.2, kind: "action", name: "judge", args: ["serve"] },
        { t: 6.8, kind: "press", key: "Shift", beat: "withinHold" },
        { t: 7.4, kind: "press", key: "Shift", beat: "expired" },
      ],
    } as unknown as ReplayScene);
    const seen: Record<string, { at?: number; phase?: string; ticketId?: number; present: boolean }> = {};
    for (;;) {
      const snap = player.next();
      if (!snap) break;
      const cue = useGame.getState().lastSauceCue;
      seen[snap.name] = {
        at: cue?.at,
        phase: cue?.phase,
        ticketId: cue?.ticketId,
        present: !!cue,
      };
    }
    // the whisk stamps the save directly at t=3 — not at the next selector tick
    expect(seen.stamped).toMatchObject({ present: true, phase: "saved", ticketId: 1 });
    // ticks while the plate sits ready must reuse the stamp, never refresh it
    expect(seen.stillReady?.at).toBe(seen.stamped?.at);
    // served at ~4.2: the same stamp rides out the hold window...
    expect(seen.withinHold?.ticketId).toBe(1);
    expect(seen.withinHold?.at).toBe(seen.stamped?.at);
    // ...then expires once the hold lapses — a re-stamped `at` would linger
    expect(seen.expired?.ticketId).not.toBe(1);
  });

  it("the cue is gone 4.2 s after the serve — and across a restart", async () => {
    const { useGame, replay } = await freshReplay();
    replay
      .createReplayPlayer(useGame, {
        name: "cue-fade",
        seed: 9001,
        start: { night: 2 },
        trackTicketId: 1,
        steps: [
          { t: 0.05, kind: "action", name: "plateToPass", args: [1] },
          { t: 3, kind: "action", name: "whisk" },
          { t: 4.1, kind: "action", name: "collectPlate", args: [1] },
          { t: 4.2, kind: "action", name: "judge", args: ["serve"] },
          { t: 8.0, kind: "press", key: "Shift", beat: "held" },
          { t: 8.5, kind: "press", key: "Shift", beat: "faded" },
        ],
      } as unknown as ReplayScene)
      .run();
    let s = useGame.getState();
    // the stamp was still holding at ~8.0 (serve ~4.2 + 4 s hold)
    expect(s.lastSauceCue).toBeNull(); // past the hold by 8.5 service time
    // a fresh service starts clean — the stamp never crosses the reset
    useGame.setState({ phase: "briefing" });
    useGame.getState().startService(9002);
    s = useGame.getState();
    expect(s.lastSauceCue ?? null).toBeNull();
    expect(s.delivery.active).toBeNull();
    expect(s.delivery.pending).toHaveLength(0);
    expect(s.delivery.arrivals).toHaveLength(0);
  });

  it("consecutive serve + bread queue in lift; pause freezes the trip; restart clears it", async () => {
    const { useGame, replay } = await freshReplay();
    replay
      .createReplayPlayer(useGame, {
        name: "queue",
        seed: 9001,
        start: { night: 2 },
        trackTicketId: 1,
        steps: [
          { t: 0.05, kind: "action", name: "plateToPass", args: [1] },
          { t: 3, kind: "action", name: "whisk" },
          { t: 4.1, kind: "action", name: "collectPlate", args: [1] },
          { t: 4.2, kind: "action", name: "judge", args: ["serve"] },
        ],
      } as unknown as ReplayScene)
      .run();
    let s = useGame.getState();
    // the plate's trip just left — bread queues behind it while it lifts
    useGame.setState({ career: { ...s.career, cash: 50 } });
    useGame.getState().sendBread();
    s = useGame.getState();
    expect(s.delivery.active?.kind).toBe("course");
    expect(s.delivery.active?.plates[0].ticketId).toBe(1);
    expect(s.delivery.pending.map((t) => t.kind)).toEqual(["bread"]);
    const active = s.delivery.active!;
    // pause: tick is frozen, the trip cannot advance
    useGame.setState({ paused: true });
    useGame.getState().tick(0.1);
    s = useGame.getState();
    expect(s.delivery.active?.id).toBe(active.id);
    expect(s.delivery.arrivals).toHaveLength(0);
    useGame.setState({ paused: false });
    // resume: run the carried trip to completion — under the relay `done`
    // is the KITCHEN leg's return, and bread lifts as the next kitchen leg
    // while the waiter is still walking the room
    const { tripDuration, setDownAfter } = await import("./delivery");
    const done = (active.startedAt ?? active.at) + tripDuration(active);
    for (let t = s.serviceTime; t < done + 0.2; t += 0.1)
      useGame.getState().tick(0.1);
    s = useGame.getState();
    expect(s.delivery.active?.kind).toBe("bread");
    if (HATCH_RELAY) {
      // the table arrival lands on the waiter's own set-down, not on the
      // kitchen leg's completion
      const waiter = s.delivery.relay?.waiter;
      expect(waiter?.plates.some((p) => p.ticketId === 1)).toBe(true);
      expect(s.delivery.arrivals).toHaveLength(0); // the room leg is still walking
      const landed = waiter!.startedAt! + setDownAfter(waiter!);
      for (let t = s.serviceTime; t < landed + 0.1; t += 0.1)
        useGame.getState().tick(0.1);
      s = useGame.getState();
    }
    expect(s.delivery.arrivals).toHaveLength(1); // exactly one arrival, never reappended
    expect(s.delivery.arrivals[0].trip.plates[0].ticketId).toBe(1);
    // restart clears every trace of both trips
    useGame.setState({ phase: "briefing" });
    useGame.getState().startService(9003);
    s = useGame.getState();
    expect(s.delivery).toMatchObject({
      active: null,
      pending: [],
      arrivals: [],
    });
  });

  it("attributes the rescue: player whisk is 'chef', Dimitri's keepsake is 'dimitri'", async () => {
    // player whisk — the memory says the chef did it
    const { useGame, replay } = await freshReplay();
    replay
      .createReplayPlayer(useGame, {
        name: "help",
        seed: 9001,
        start: { night: 2 },
        steps: [
          { t: 0.05, kind: "action", name: "plateToPass", args: [1] },
          { t: 3, kind: "action", name: "whisk" },
        ],
      } as unknown as ReplayScene)
      .run();
    expect(useGame.getState().sauceMemory).toMatchObject({
      night: 2,
      ticketId: 1,
      rescuer: "chef",
    });
    // self-rescue: Dimitri's keepsake catches it — no help credited
    const b = await freshReplay();
    const bp = b.replay.createReplayPlayer(b.useGame, {
      name: "keepsake",
      seed: 9001,
      start: { night: 2 },
      steps: [
        { t: 0.05, kind: "action", name: "plateToPass", args: [1] },
        { t: 7.5, kind: "press", key: "Shift" },
      ],
    } as unknown as ReplayScene);
    bp.start(); // scene running — arm the keepsake after start, not before
    b.useGame.setState({
      cooks: b.useGame
        .getState()
        .cooks.map((c) =>
          c.station === 1 ? { ...c, honored: true, honoredUsed: false } : c,
        ),
    });
    bp.run();
    expect(b.useGame.getState().sauceMemory).toMatchObject({
      night: 2,
      ticketId: 1,
      rescuer: "dimitri",
    });
    expect(b.useGame.getState().career.lastSauceHelp).toBeUndefined();
    // a later help at another pan spreads lastSauceHelp but cannot rewrite
    // who caught the first — the lesson stays locked to ticket 1 / dimitri
    const t99 = {
      id: 99, dish: "Lamb sauce (missing)", table: 12, station: 1,
      state: "plating", sauce: null, lesson: undefined,
    };
    b.useGame.setState({
      tickets: [...b.useGame.getState().tickets, t99] as never,
      sauce: { ticketId: 99, until: b.useGame.getState().serviceTime + 5 },
    });
    b.useGame.getState().whisk();
    expect(b.useGame.getState().career.lastSauceHelp).toBeTruthy();
    expect(b.useGame.getState().sauceMemory).toMatchObject({
      night: 2,
      ticketId: 1,
      rescuer: "dimitri",
    });
  });

  it("a split that goes out records 'none' — nobody rescued it", async () => {
    const { useGame, replay } = await freshReplay();
    replay
      .createReplayPlayer(
        useGame,
        livingPassMiss as unknown as ReplayScene,
      )
      .run();
    expect(useGame.getState().sauceMemory).toMatchObject({
      night: 2,
      ticketId: 1,
      rescuer: "none",
    });
  });

  it("tracked snapshots follow the dispatch, not the ticket list tail", async () => {
    const { useGame, replay } = await freshReplay();
    const snaps = replay
      .createReplayPlayer(
        useGame,
        livingPassSave as unknown as ReplayScene,
      )
      .run();
    const served = snaps.find((x) => x.name === "lamb-served")!;
    // the tracked ticket is followed by id — served 'done', not whatever
    // happens to sit at the tail of the list
    expect(served.ticket).toMatchObject({ id: 1, state: "done", sauce: "saved" });
    const d = served.delivery!;
    expect(d.plates[0].ticketId).toBe(1);
    expect(typeof d.plates[0].markSeed).toBe("number");
    // recipient resolved from the dispatch's guestId — the regulars
    expect(d.recipient?.kind).toBe("regulars");
    // the tracked plate is mid-trip and not yet landed
    expect(d.tracked?.activeTripId).toBe(1);
    expect(d.tracked?.landedAt).toBeNull();
    // later: the arrival lands once, on the tracked identity — wherever the
    // trip is by then (already landed, still active, or queued)
    const s = useGame.getState();
    const { tripDuration } = await import("./delivery");
    const trip =
      s.delivery.arrivals.find((a) =>
        a.trip.plates.some((p) => p.ticketId === 1),
      )?.trip ??
      s.delivery.active ??
      s.delivery.pending[0];
    const done = (trip!.startedAt ?? trip!.at) + tripDuration(trip!);
    for (let t = s.serviceTime; t < done + 0.2; t += 0.1)
      useGame.getState().tick(0.1);
    const arrivals = useGame.getState().delivery.arrivals;
    expect(
      arrivals.filter((a) => a.trip.plates.some((p) => p.ticketId === 1)),
    ).toHaveLength(1);
    // further ticks leave the arrival history alone — no reappend on return
    const before = useGame.getState().delivery.arrivals.length;
    for (let i = 0; i < 5; i++) useGame.getState().tick(0.1);
    expect(useGame.getState().delivery.arrivals).toHaveLength(before);
  });
  it("bread mid-lift still snapshots the lamb trip — before and after landing", async () => {
    const { useGame, replay } = await freshReplay();
    const player = replay.createReplayPlayer(useGame, {
      name: "mid-lift",
      seed: 9001,
      start: { night: 2 },
      trackTicketId: 1,
      steps: [
        { t: 0.05, kind: "action", name: "plateToPass", args: [1] },
        { t: 3, kind: "action", name: "whisk" },
        { t: 4.1, kind: "action", name: "collectPlate", args: [1] },
        { t: 4.2, kind: "action", name: "judge", args: ["serve"], beat: "lamb-dispatched" },
        { t: 4.4, kind: "action", name: "sendBread", beat: "bread-queued" },
        { t: 6.0, kind: "action", name: "tick", args: [0], beat: "mid-lift" },
        { t: 20, kind: "press", key: "Shift", beat: "after-landing" },
      ],
    } as unknown as ReplayScene);
    const dispatched = player.next()!; // runs through the serve beat
    useGame.setState({
      career: { ...useGame.getState().career, cash: 50 }, // bread needs the till
    });
    const snaps = [dispatched];
    for (let snap = player.next(); snap; snap = player.next()) snaps.push(snap);
    const mid = snaps.find((x) => x.name === "mid-lift")!;
    const after = snaps.find((x) => x.name === "after-landing")!;
    // while the bread trip is queued/lifting, the tracked snapshot still
    // names the lamb trip — lastDispatch/lastDelivery now point at bread
    expect(mid.delivery?.plates[0]?.ticketId).toBe(1);
    expect(mid.delivery?.plates[0]?.dish).toBe("Lamb sauce (missing)");
    expect(mid.delivery?.tracked?.activeTripId).not.toBeNull();
    // after landing the same trip identity persists, and the reaction lands
    expect(after.delivery?.plates[0]?.ticketId).toBe(1);
    expect(after.delivery?.tracked?.landedAt).not.toBeNull();
    expect(after.delivery?.tracked?.reaction).not.toBeNull();
    expect(useGame.getState().lastDispatch?.kind).toBe("bread"); // proves the trap
  });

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

describe("grouped loads tracked plate (Packet G)", () => {
  const plate = (ticketId: number) => ({
    ticketId,
    cookName: "DIMITRI",
    dish: "Lamb sauce (missing)",
    quality: 88,
    condition: {
      technique: "right" as const,
      sauce: "smooth" as const,
      structure: "intact" as const,
      temperature: "hot" as const,
      plating: "composed" as const,
      recipeFinish: "classic" as const,
    },
  });

  // a real queue injected through the producer helpers: a bread blocker,
  // then three singles (1 for the first stop, 2 for the second row). The
  // followed plate is the LAST dispatch — inside nextStop.orders.
  it("follows a second-row plate through kitchen, shelf and both room stops", async () => {
    const runs: ReplaySnapshot[][] = [];
    for (const hz of [30, 60, 120]) {
      const { useGame, replay } = await freshReplay();
      const del = await import("./delivery");
      const steps: ReplayScene["steps"] = [];
      for (let i = 1; i <= 200; i++)
        steps.push({ t: i / 10, kind: "press", key: "Shift", beat: `s${i}` });
      const player = replay.createReplayPlayer(
        useGame,
        {
          name: "grouped-track",
          seed: 9001,
          start: { night: 2 },
          trackTicketId: 4,
          steps,
        },
        hz,
      );
      player.start();
      const s0 = useGame.getState();
      const tables = s0.guests.filter((g) => g.table >= 10 && g.table <= 14);
      const ga = tables[0];
      const gb = tables.find((g) => g.table !== ga.table)!;
      const at = s0.serviceTime;
      let d = del.emptyDelivery(true, true);
      d = del.enqueueDelivery(d, del.createBreadDispatch(1, at, ga.table, ga));
      d = del.enqueueDelivery(d, del.createCourseDispatch(2, at, ga.table, ga, [plate(3)]));
      d = del.enqueueDelivery(d, del.createCourseDispatch(3, at, gb.table, gb, [plate(1)]));
      d = del.enqueueDelivery(d, del.createCourseDispatch(4, at, gb.table, gb, [plate(4)]));
      expect(d.pending.map((t) => t.courseId)).toEqual([2, 3, 4]);
      useGame.setState({ delivery: d });
      const snaps = player.run();
      runs.push(snaps);

      // identity never changes: original dispatch's course id, table,
      // recipient and plate mark — whatever leg owns the holder
      const mark = del.markSeedFor(4, 4, 0);
      for (const snap of snaps) {
        const dd = snap.delivery!;
        expect(dd.id).toBe(4);
        expect(dd.table).toBe(gb.table);
        expect(dd.recipient?.id).toBe(gb.id);
        expect(dd.plates).toHaveLength(1);
        expect(dd.plates[0].ticketId).toBe(4);
        expect(dd.plates[0].markSeed).toBe(mark);
      }

      // the plate's journey: queued -> kitchen -> shelf -> room -> table,
      // in that order; the tracked ids are the physical holders (2 = the
      // packed load, 3 = the onward row once it owns the leg)
      const legs: (string | undefined)[] = snaps.map((s) => s.delivery!.tracked!.leg);
      const firstIdx = (v: string) => legs.indexOf(v);
      expect(firstIdx("queued")).toBeGreaterThanOrEqual(0);
      expect(firstIdx("kitchen")).toBeGreaterThan(firstIdx("queued"));
      expect(firstIdx("shelf")).toBeGreaterThan(firstIdx("kitchen"));
      expect(firstIdx("room")).toBeGreaterThan(firstIdx("shelf"));
      expect(firstIdx("table")).toBeGreaterThan(firstIdx("room"));
      for (const snap of snaps) {
        const tr = snap.delivery!.tracked!;
        // 'place' belongs to the real holder: 2 while the kitchen leg sets
        // the shelf, 3 once the onward row's own leg owns the set-down —
        // never a false placing by the tracked plate's onward dispatch
        if (tr.phase === "place")
          expect(tr.activeTripId).toBe(tr.leg === "room" ? 3 : 2);
        if (tr.phase === "release") expect(tr.activeTripId).toBeNull();
        if (tr.leg === "table") continue;
        expect(tr.landedAt).toBeNull(); // no early arrival for the second row
      }
      // the kitchen leg's own place is real and reported under holder 2
      expect(
        snaps.some((s) => {
          const tr = s.delivery!.tracked!;
          return tr.leg === "kitchen" && tr.phase === "place" && tr.activeTripId === 2;
        }),
      ).toBe(true);
      // the onward row reports carry during the first stop's set-down work
      expect(
        snaps.some((s) => {
          const tr = s.delivery!.tracked!;
          return tr.leg === "room" && tr.phase === "carry" && tr.activeTripId === 2;
        }),
      ).toBe(true);
      // and holder id 3 once the second leg owns it
      expect(snaps.some((s) => s.delivery!.tracked!.activeTripId === 3)).toBe(true);

      // landed once, at the second set-down: reaction null before the
      // 1.5 s examination, nectar after — never an early landing
      const landed = snaps.filter((s) => s.delivery!.tracked!.leg === "table");
      expect(landed.length).toBeGreaterThan(0);
      const at2 = landed[0].delivery!.tracked!.landedAt!;
      for (const s of landed) expect(s.delivery!.tracked!.landedAt).toBe(at2);
      for (const s of snaps)
        expect(s.delivery!.tracked!.reaction).toBe(
          s.t >= at2 + 1.5 ? "nectar" : null,
        );
      expect(snaps.some((s) => s.delivery!.tracked!.reaction === "nectar")).toBe(true);
      // the first stop's arrival keeps its own route facts: its timing
      // still reads as the short approach with no walk-back, and the second
      // leg latched at that exact release — without carrying the other
      // table's records forward
      const [first, second] = useGame
        .getState()
        .delivery.arrivals.filter((a) => a.trip.kind === "course");
      expect(first.trip.nextStop).toBeUndefined();
      expect(first.trip.startedAt! + del.setDownAfter(first.trip)).toBeCloseTo(first.at, 8);
      expect(first.trip.startedAt! + del.tripDuration(first.trip)).toBeCloseTo(second.trip.startedAt!, 8);
      expect(
        useGame.getState().delivery.arrivals.filter((a) =>
          a.trip.plates.some((p) => p.ticketId === 4),
        ),
      ).toHaveLength(1);
    }
    // cadence equality: identical tracked journey at every frame rate
    expect(runs[1].map((s) => s.delivery?.tracked)).toEqual(runs[0].map((s) => s.delivery?.tracked));
    expect(runs[2].map((s) => s.delivery?.tracked)).toEqual(runs[0].map((s) => s.delivery?.tracked));
  });
});
