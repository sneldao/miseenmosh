/** E1 — host-stepped deterministic replay (dev only).
 *
 * A scene is a declarative timeline: fixed 1/60 s steps of the real store,
 * started from a seeded `startService(seed)` so the same kitchen comes back
 * every run. Action steps call the same store actions the hotkeys call; key
 * and pointer steps go through the real DOM listeners. Named beats record a
 * small snapshot (`{ t, phase, served, lastQuality, tasteBand, paused }`)
 * which doubles as a golden-file regression when written by
 * `scripts/replay-film.mjs`.
 *
 * Stripped from production: App only imports this behind `import.meta.env.DEV`
 * and sets `window.__replayHold` so KitchenScene's live tick loop yields.
 */

import type { useGame } from "./state";
import { advanceSimulation, SIM_STEP } from "./timing";
import { mulberry32 } from "./seed";
import { sampleTrip, type Trip } from "./delivery";
import { bandOf } from "./taste";

/** replay frame cadence: inputs are sampled at 60 Hz, but the sim still
 *  advances in SIM_STEP ticks through the same accumulator the live loop
 *  uses, so a replay and a live run agree on tick boundaries. */
/** default replay frame cadence (60 Hz input sampling) */
export const REPLAY_STEP = 1 / 60;

export interface ReplayBeat {
  beat?: string;
  /** ask the capture script for a telemetry frame grab at this beat */
  grab?: boolean;
}

export interface ReplayActionStep extends ReplayBeat {
  t: number;
  kind: "action";
  name: string;
  args?: unknown[];
}

export interface ReplayKeyStep extends ReplayBeat {
  t: number;
  kind: "press" | "down" | "up";
  key: string;
}

export interface ReplayPointerStep extends ReplayBeat {
  t: number;
  kind: "pointer";
  x: number;
  y: number;
  button?: number;
}

export type ReplayStep = ReplayActionStep | ReplayKeyStep | ReplayPointerStep;

export interface ReplayScene {
  name: string;
  seed: number;
  start: "arcade" | { night: number };
  /** pin the ticket snapshot to this id instead of the list tail — the
   *  "same ticket" check follows one order across serve/removal */
  trackTicketId?: number;
  steps: ReplayStep[];
}

export interface ReplaySnapshot {
  name: string;
  t: number;
  phase: string;
  served: number;
  lastQuality: number | null;
  tasteBand: string | null;
  paused: boolean;
  takeover: string | null;
  /** the first-sauce lesson outcome (saved / split / remade), not just score */
  sauceOutcome?: {
    night: number;
    cookName: string;
    dish: string;
    result: string;
    lesson?: string;
  } | null;
  /** live state of the most recent ticket — the plan's "same ticket" check */
  ticket?: {
    id: number;
    dish: string;
    state: string;
    quality: number;
    sauce: string | null;
    sauceState: string | null;
  } | null;
  /** the last table run: identity, recipient and condition, not just score */
  delivery?: {
    id: number;
    table: number;
    recipient: { id: number; kind: string; isCritic: boolean } | null;
    plates: {
      dish: string;
      quality: number;
      sauce: string | null;
      ticketId?: number;
      markSeed?: number;
    }[];
    /** tracked scenes: where the followed plate is in the delivery FIFO —
     *  the trip's phase while it is carried, the active trip id, the
     *  serviceTime it landed, and the guest's reaction once it lands */
    tracked?: {
      phase: string | null;
      activeTripId: number | null;
      landedAt: number | null;
      reaction: string | null;
      /** hatch relay only: which leg currently owns the tracked plate */
      leg?: "table" | "shelf" | "kitchen" | "room" | "queued";
    };
  } | null;
}

export type ReplayStore = Pick<typeof useGame, "getState" | "setState">;

type GameState = ReturnType<ReplayStore["getState"]>;

function snapshotOf(
  name: string,
  t: number,
  s: GameState,
  trackTicketId?: number,
): ReplaySnapshot {
  const plates = s.lastDelivery?.plates ?? [];
  const last = plates[plates.length - 1];
  let tasteBand: string | null = s.taste?.band ?? null;
  if (!tasteBand) {
    for (let i = s.events.length - 1; i >= 0; i--) {
      const ev = s.events[i];
      if (ev.kind === "taste") {
        tasteBand = ev.band;
        break;
      }
    }
  }
  const live =
    trackTicketId !== undefined
      ? (s.tickets.find((x) => x.id === trackTicketId) ?? null)
      : (s.tickets[s.tickets.length - 1] ?? null);
  const so = s.career.lastSauceOutcome;
  // tracked scenes follow the plate through the delivery FIFO itself — a
  // newer bread dispatch must never rename an older course still in flight
  const landed =
    trackTicketId !== undefined
      ? s.delivery.arrivals.find((a) =>
          a.trip.plates.some((p) => p.ticketId === trackTicketId),
        )
      : undefined;
  // grouped loads: the physical holder can be a packed load — the tracked
  // plate's own dispatch record lives inside `orders` (this stop) or
  // `nextStop.orders` (the onward row). Identity stays with the original
  // dispatch; the holder id is what moves through the room.
  const holds = (t: Trip | null | undefined) =>
    t?.plates.some((p) => p.ticketId === trackTicketId);
  const contains = (t: Trip | null | undefined) => holds(t) || holds(t?.nextStop);
  const load =
    trackTicketId !== undefined
      ? (landed?.trip ??
        [
          s.delivery.relay?.waiter,
          s.delivery.relay?.shelf,
          s.delivery.active,
          ...s.delivery.pending,
        ].find(contains) ??
        null)
      : null;
  const stop = load && holds(load) ? load : load?.nextStop;
  const trackedTrip = stop?.orders?.find(holds) ?? stop ?? null;
  // a shelved kitchen leg is no longer carried — only the waiter, or an
  // active trip that hasn't handed off yet, counts as in-flight
  const carrying =
    [s.delivery.relay?.waiter, s.delivery.active].find(
      (t) =>
        t &&
        (t.leg !== "kitchen" || t.handedAt == null) &&
        contains(t),
    ) ?? null;
  const onShelf =
    load != null && s.delivery.relay?.shelf?.id === load.id;
  // a plate riding the onward row keeps reporting carry while the holder
  // places/releases at the first stop — it is not being set down itself.
  // Room legs only: during the kitchen leg's own place both rows really
  // are set on the shelf together
  const ridingOnward =
    carrying?.leg === "room" && !holds(carrying) && holds(carrying.nextStop);
  const carryingSample = carrying ? sampleTrip(carrying, s.serviceTime) : null;
  const carryingPhase = onShelf
    ? "shelf"
    : carryingSample
      ? ridingOnward &&
        (carryingSample.phase === "place" || carryingSample.phase === "release")
        ? "carry"
        : carryingSample.phase
      : null;
  const trackedPlate = trackedTrip?.plates.find(
    (p) => p.ticketId === trackTicketId,
  );
  // tracked scenes name the recipient by the trip's guestId — never a
  // guessed table index; untracked scenes keep the table projection
  const recipient =
    trackTicketId !== undefined
      ? trackedTrip
        ? (s.guests.find((g) => g.id === trackedTrip.guestId) ?? null)
        : null
      : s.lastDelivery
        ? (s.guests.find((g) => g.table === s.lastDelivery!.table) ?? null)
        : null;
  return {
    name,
    t: Math.round(t * 1000) / 1000,
    phase: s.phase,
    served: s.served,
    lastQuality: last ? Math.round(last.quality) : null,
    tasteBand,
    paused: !!s.paused,
    takeover: s.takeover?.kind ?? null,
    sauceOutcome: so
      ? {
          night: so.night,
          cookName: so.cookName,
          dish: so.dish,
          result: so.result,
          lesson: so.lesson,
        }
      : null,
    ticket: live
      ? {
          id: live.id,
          dish: live.dish,
          state: live.state,
          quality: Math.round(live.quality),
          sauce: live.sauce ?? null,
          sauceState: live.condition?.sauce ?? null,
        }
      : null,
    delivery:
      trackTicketId !== undefined
        ? trackedTrip
          ? {
              id: trackedTrip.courseId,
              table: trackedTrip.table,
              recipient: recipient
                ? { id: recipient.id, kind: recipient.kind, isCritic: recipient.isCritic }
                : null,
              plates: trackedTrip.plates.map((p) => ({
                dish: p.dish,
                quality: Math.round(p.quality),
                sauce: p.condition?.sauce ?? null,
                ticketId: p.ticketId,
                markSeed: p.markSeed,
              })),
              tracked: {
                phase: carryingPhase,
                activeTripId:
                  carrying &&
                  carryingPhase !== "return" &&
                  carryingPhase !== "release"
                    ? carrying.id
                    : null,
                landedAt: landed ? Math.round(landed.at * 1000) / 1000 : null,
                reaction:
                  landed && trackedPlate && s.serviceTime >= landed.at + 1.5
                    ? bandOf(trackedPlate.quality)
                    : null,
                ...(s.delivery.relay
                  ? {
                      leg: landed
                        ? ("table" as const)
                        : onShelf
                          ? ("shelf" as const)
                          : (carrying?.leg ?? ("queued" as const)),
                    }
                  : {}),
              },
            }
          : null
        : s.lastDelivery
          ? {
              id: s.lastDelivery.id,
              table: s.lastDelivery.table,
              recipient: recipient
                ? { id: recipient.id, kind: recipient.kind, isCritic: recipient.isCritic }
                : null,
              plates: s.lastDelivery.plates.map((p) => ({
                dish: p.dish,
                quality: Math.round(p.quality),
                sauce: p.condition?.sauce ?? null,
              })),
            }
          : null,
  };
}

function dispatchKey(type: "keydown" | "keyup", key: string) {
  if (typeof window === "undefined" || typeof KeyboardEvent === "undefined") return;
  window.dispatchEvent(new KeyboardEvent(type, { key, bubbles: true, cancelable: true }));
}

function dispatchPointer(step: ReplayPointerStep) {
  if (typeof window === "undefined") return;
  const canvas = typeof document !== "undefined" ? document.querySelector("canvas") : null;
  const target: EventTarget = canvas ?? window;
  const init = {
    clientX: step.x,
    clientY: step.y,
    button: step.button ?? 0,
    bubbles: true,
    cancelable: true,
  };
  const Ctor =
    typeof PointerEvent !== "undefined"
      ? PointerEvent
      : typeof MouseEvent !== "undefined"
        ? MouseEvent
        : null;
  if (!Ctor) return;
  target.dispatchEvent(new Ctor("pointerdown", init));
  target.dispatchEvent(new Ctor("pointerup", init));
}

/** Start the store at the scene's opening state. */
export function startScene(store: ReplayStore, scene: ReplayScene): void {
  const s0 = store.getState();
  if (scene.start === "arcade") {
    if (s0.phase !== "title" && s0.phase !== "ending") store.setState({ phase: "title" });
    store.getState().enterResidency({ arcade: true });
  } else if (typeof scene.start === "object" && scene.start && "night" in scene.start) {
    store.getState().resetCareer();
    const night = Math.max(1, Math.floor(scene.start.night));
    if (night !== store.getState().career.night) {
      store.setState({
        career: {
          ...store.getState().career,
          night,
          mealNight: night,
        },
      });
    }
    // resetCareer leaves Math.random() in place; a scene must be reproducible
    store.setState({ rng: mulberry32(scene.seed) });
  }
  // film scenes are authored against a clock that is already running — no first-plate hold
  store.getState().startService(scene.seed, { guide: false });
}

export interface ReplayPlayer {
  /** reset the store and begin the scene */
  start(): void;
  /** advance to and execute the next named beat; null when the scene is done */
  next(): ReplaySnapshot | null;
  /** drain every remaining step and return all snapshots */
  run(): ReplaySnapshot[];
  snapshots(): ReplaySnapshot[];
  readonly frame: number;
  readonly finished: boolean;
}

export function createReplayPlayer(
  store: ReplayStore,
  scene: ReplayScene,
  /** frame cadence in Hz: inputs are sampled at this rate, the sim still
   *  advances in SIM_STEP ticks, so 30/60/120 Hz agree on tick boundaries */
  hz = 60,
): ReplayPlayer {
  if (!Number.isFinite(hz) || hz <= 0)
    throw new Error(`replay: invalid frame cadence ${hz}`);
  // stable sort by time so authoring order is preserved at equal t
  const steps = scene.steps
    .map((step, index) => ({ step, index }))
    .sort((a, b) => a.step.t - b.step.t || a.index - b.index)
    .map((x) => x.step);
  const recorded: ReplaySnapshot[] = [];
  let cursor = 0;
  let frame = 0;
  let elapsed = 0;
  let accum = 0;
  let started = false;

  const frameStep = 1 / hz;
  function advanceTo(t: number) {
    // inputs land at their exact timestamp: whole frame deltas, then the
    // sub-frame remainder, all through the same SIM_STEP accumulator the
    // live loop uses — no rounding across tick boundaries
    while (elapsed < t - 1e-9) {
      const next = (Math.floor(elapsed / frameStep + 1e-9) + 1) * frameStep;
      const dt = Math.min(next, t) - elapsed;
      if (dt <= 0) break;
      accum = advanceSimulation(accum, dt, (x) =>
        store.getState().tick(x),
      );
      elapsed += dt;
      frame = Math.floor(elapsed / frameStep + 1e-9);
    }
  }

  function apply(step: ReplayStep) {
    if (step.kind === "action") {
      const state = store.getState() as unknown as Record<string, unknown>;
      const fn = state[step.name];
      if (typeof fn !== "function") {
        throw new Error(`replay: unknown action "${step.name}" at t=${step.t}`);
      }
      (fn as (...args: unknown[]) => void).apply(store.getState(), step.args ?? []);
    } else if (step.kind === "press") {
      dispatchKey("keydown", step.key);
      dispatchKey("keyup", step.key);
    } else if (step.kind === "down") {
      dispatchKey("keydown", step.key);
    } else if (step.kind === "up") {
      dispatchKey("keyup", step.key);
    } else if (step.kind === "pointer") {
      dispatchPointer(step);
    }
  }

  function start() {
    recorded.length = 0;
    cursor = 0;
    frame = 0;
    elapsed = 0;
    accum = 0;
    started = true;
    startScene(store, scene);
  }

  function next(): ReplaySnapshot | null {
    if (!started) start();
    while (cursor < steps.length) {
      const step = steps[cursor++];
      advanceTo(step.t);
      apply(step);
      if (step.beat) {
        const snap = snapshotOf(step.beat, step.t, store.getState(), scene.trackTicketId);
        recorded.push(snap);
        return snap;
      }
    }
    return null;
  }

  function run(): ReplaySnapshot[] {
    while (next()) {
      /* drain */
    }
    return [...recorded];
  }

  return {
    start,
    next,
    run,
    snapshots: () => [...recorded],
    get frame() {
      return frame;
    },
    get finished() {
      return cursor >= steps.length;
    },
  };
}

interface ReplayWindow {
  __replay?: {
    load: (scene: ReplayScene) => { name: string; steps: number };
    next: () => ReplaySnapshot | null;
    runToEnd: () => ReplaySnapshot[];
    snapshots: () => ReplaySnapshot[];
    grab: (frames?: number) => Promise<unknown>;
    release: () => void;
  };
  __replayHold?: boolean;
  __miseReadOnly?: { capture?: (frames?: number) => Promise<unknown> };
}

/** Install the dev-only `window.__replay` controller. Returns an uninstaller. */
export function installReplay(store: ReplayStore): () => void {
  if (typeof window === "undefined") return () => {};
  const w = window as unknown as ReplayWindow;
  let player: ReplayPlayer | null = null;
  const api: NonNullable<ReplayWindow["__replay"]> = {
    load(scene) {
      w.__replayHold = true;
      player = createReplayPlayer(store, scene);
      player.start();
      return { name: scene.name, steps: scene.steps.length };
    },
    next() {
      return player ? player.next() : null;
    },
    runToEnd() {
      return player ? player.run() : [];
    },
    snapshots() {
      return player ? player.snapshots() : [];
    },
    async grab(frames = 12) {
      const ro = w.__miseReadOnly;
      if (!ro?.capture) return null;
      return ro.capture(frames);
    },
    release() {
      w.__replayHold = false;
    },
  };
  w.__replay = api;
  return () => {
    if (w.__replay === api) delete w.__replay;
    delete w.__replayHold;
  };
}
