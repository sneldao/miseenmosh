/** The restaurant as one named set of world transforms — metres, Y up.
 *
 *  LP0's "working floor": every consumer (camera director, first-person rig,
 *  station takeovers, runners, dining room, telemetry probes) reads its
 *  anchors from here instead of re-deriving them. Raw staging constants
 *  (STATION_X / LINE_SHIFT / PASS_Z) stay in artDirection.ts; this module
 *  resolves the parent transforms ONCE — the `line` group in KitchenScene
 *  rides LINE_SHIFT, so anything built inside it at local z gets +LINE_SHIFT
 *  in world space — and exports the world-space names.
 *
 *  Plan source: docs/living-pass-plan.md, LP0 "Build a working floor".
 */
import { LINE_SHIFT, PASS_Z, STATION_X } from "./artDirection";

export type Vec3 = [number, number, number];

/* ------------------------------------------------------------------ */
/* The line (back of house)                                            */
/* ------------------------------------------------------------------ */

/** World z of the cooks: built at local z -3.62 inside the `line` group. */
export const COOK_Z = -3.62 + LINE_SHIFT; // -2.02
/** World z of plates waiting on the line (local z -3.0 inside `line`). */
export const LINE_PLATE_Z = -3.0 + LINE_SHIFT; // -1.40

/** World-space station anchors, one per cook (0 Petra, 1 Dimitri, 2 Anwar). */
export const STATION_ANCHORS: Vec3[] = STATION_X.map((x) => [x, 0, COOK_Z]);

export function stationAnchor(station: number): Vec3 {
  return STATION_ANCHORS[Math.max(0, Math.min(2, station))] ?? [0, 0, COOK_Z];
}

/** World-space working point in front of a station's pans (on the line). */
export function stationWorkPoint(station: number): Vec3 {
  const [x, , z] = stationAnchor(station);
  return [x, 1.2, LINE_PLATE_Z];
}

/* ------------------------------------------------------------------ */
/* The pass (chef's side)                                              */
/* ------------------------------------------------------------------ */

/** The pass counter's world z. */
export const PASS_COUNTER_Z = PASS_Z; // 1.15
/** The rail hangs over the pass, so it rides the pass. */
export const RAIL_Z = PASS_Z;
/** Ticket printer sits forward of the plate lanes, on the same top. */
export const PRINTER_Z = PASS_Z + 0.16;

/** The player's first-person eye at the pass (FirstPerson EYE / STAND_Z). */
export const PASS_EYE: Vec3 = [0, 1.74, 3.0];
/** Default diorama camera ("pass" shot): high behind the pass, down the line. */
export const PASS_CAM = {
  pos: [0, 3.6, 7.3] as Vec3,
  look: [0, 1.35, -1.4] as Vec3,
  fov: 40,
};
/** Over-the-shoulder inspection framing of the held plate. */
export const INSPECT_CAM = {
  pos: [0.55, 2.05, 4.55] as Vec3,
  look: [0, 1.28, 2.2] as Vec3,
  fov: 40,
};
/** Night-1 opening focus, resolved into world space (was local ±LINE_SHIFT
 *  in two places that disagreed). */
export const OPENING_FOCUS = {
  pos: [-3.15, 2.1, -1.8 + LINE_SHIFT] as Vec3,
  look: [-3.42, 1.5, -3.64 + LINE_SHIFT] as Vec3,
  fov: 50,
};

/* ------------------------------------------------------------------ */
/* Player stances — world-space camera + first-person body offset     */
/* ------------------------------------------------------------------ */

export interface StanceView {
  /** diorama camera position */
  pos: Vec3;
  /** diorama look target */
  look: Vec3;
  fov: number;
  /** first-person eye offset from PASS_EYE (x, z), added while in stance */
  body: [number, number];
}

/** The sauce stance frames the CENTRE cook (Dimitri, station 1) — not the
 *  left station. The whisk takeover camera (stationCameras.ts) aims at the
 *  same point. */
export const STANCE_VIEWS: Record<"sauce" | "sinks" | "room" | "pass", StanceView> = {
  sauce: {
    pos: [-1.5, 2.2, 2.3],
    look: [STATION_X[1], 1.25, COOK_Z],
    fov: 42,
    body: [-0.5, -1.6],
  },
  sinks: {
    pos: [-3.6, 2.2, -0.6],
    look: [-6.0, 1.0, -4.0],
    fov: 42,
    body: [-4.6, -4.4],
  },
  room: {
    pos: [1.2, 1.9, -3.2],
    look: [0.6, 1.2, -6.8],
    fov: 42,
    body: [1.6, -5.6],
  },
  pass: {
    pos: PASS_CAM.pos,
    look: PASS_CAM.look,
    fov: PASS_CAM.fov,
    body: [0, 0],
  },
};

/* ------------------------------------------------------------------ */
/* The dining room (beyond the hatch, negative z)                      */
/* ------------------------------------------------------------------ */

/** Far wall / window line of the dining room. */
export const DINING_FAR_WALL_Z = -9.6;
/** Dado rail on the far wall fronts here; the waiter lane must stay clear. */
export const DINING_DADO_Z = -9.39;
/** Aisle behind the seated row — measured with the posed bounds() probe:
 *  stride reaches ~0.55 m behind the walker's centre, so the body's rear
 *  edge hits WAITER_LANE_Z - 0.55 and must keep air to DINING_DADO_Z. */
export const WAITER_LANE_Z = -8.7;
/** Seat anchors (x, z) — the actual placed tables/guests in DiningRoom. */
export const SEAT_ANCHORS: [number, number][] = [
  [-4.25, -6.5],
  [-1.7, -7.05],
  [0.45, -6.05],
  [2.65, -7.0],
  [4.35, -6.6],
];
/** Deepest lean of a pinned diner's seat back / drifting clip toward the lane. */
export const GUEST_REACH_Z = -8.03;
/** The hatch the runners cross to reach the room (the "through" lane depth). */
export const HATCH_Z = -1.35;

/* ------------------------------------------------------------------ */
/* Runners                                                             */
/* ------------------------------------------------------------------ */

export interface RunnerLane {
  pickupX: number;
  standbyX: number;
  exitX: number;
  /** z per leg of the run — behind the line, forward to the pass to lift,
   *  then out through the hatch toward the room edge. */
  lane: Record<"idle" | "toPickup" | "lift" | "out" | "through" | "back", number>;
}

/** Commis: pickup at the pass' right end, standby inside frame right,
 *  exit toward the dining room's right edge. */
export const COMMIS_RUN: RunnerLane = {
  pickupX: 1.0,
  standbyX: 3.3,
  exitX: 9.6,
  lane: { idle: -3.3, toPickup: -3.3, lift: -0.55, out: -1.35, through: -1.35, back: -3.3 },
};
/** Porter: mirrored — pass' left end, exit left toward wash-up. */
export const PORTER_RUN: RunnerLane = {
  pickupX: -1.0,
  standbyX: -3.3,
  exitX: -9.6,
  lane: { idle: -3.3, toPickup: -3.3, lift: -0.55, out: -1.35, through: -1.35, back: -3.3 },
};

/* ------------------------------------------------------------------ */
/* Clearance envelopes — LP0 "block clearances before modelling"      */
/* ------------------------------------------------------------------ */

/** Documented minimum air between a moving envelope and anything fixed. */
export const CLEARANCE_MARGIN_M = 0.1;
/** Tray plus elbows in the carry pose, radius around the carrier's centre. */
export const CARRY_ENVELOPE_M = 0.45;
/** Chair plus guest in the deepest lean, radius around the seat anchor. */
export const SEAT_ENVELOPE_M = 0.62;
/** Walker half-depth: stride reach behind the lane centre (bounds() probe). */
export const WALKER_HALF_DEPTH_M = 0.55;
/** Walker half-width toward the guests while walking. */
export const WALKER_FRONT_M = 0.3;
