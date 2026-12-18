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
import { HATCH_RELAY, LIVING_PASS } from "./livingPass";

export type Vec3 = [number, number, number];

/* ------------------------------------------------------------------ */
/* The line (back of house)                                            */
/* ------------------------------------------------------------------ */

/** World z of the cooks: built at local z -3.62 inside the `line` group. */
export const COOK_Z = -3.62 + LINE_SHIFT; // -2.02
/** World z of plates waiting on the line (local z -3.0 inside `line`). */
export const LINE_PLATE_Z = -3.0 + LINE_SHIFT; // -1.40

/** Dimitri's working sauce pan — line-local z resolves to world once. */
/** LP station-1 plate staging (line-local): the working job sits beside the
 *  pan, the ready plate rests forward — never the same footprint. */
export const SAUCE_STAGE: { plating: Vec3; ready: Vec3 } = {
  plating: [STATION_X[1] - 0.7, 0.953, -3.55],
  ready: [STATION_X[1] - 0.54, 0.953, -3.01],
};

export const SAUCE_PAN = {
  x: -0.19,
  z: -3.56 + LINE_SHIFT,
  y: 1.08,
  radius: 0.192,
};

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
  sauce: LIVING_PASS
    ? {
        // kitchen side of the pass rail — eyes over the working pan
        pos: [-0.76, 1.89, 0.05],
        look: [0, 1.26, COOK_Z],
        fov: 41,
        body: [-0.76, -2.95],
      }
    : {
        pos: [-1.5, 2.2, 2.3],
        look: [STATION_X[1], 1.25, COOK_Z],
        fov: 42,
        body: [-0.5, -1.6],
      },
  sinks: {
    pos: [-3.6, 2.2, -0.6],
    look: [-6.0, 1.0, -4.0],
    fov: 42,
    body: [-4.6, LIVING_PASS ? -4.25 : -4.4],
  },
  room: LIVING_PASS
    ? {
        // under the relay the waiter's stand is on the aisle line — the
        // room camera steps forward so it is not standing in his lane
        pos: [HATCH_RELAY ? 2.55 : 2.28, 1.75, HATCH_RELAY ? -5.34 : -6.02],
        look: [2.5, 1.01, -8.7],
        fov: 38,
        body: [HATCH_RELAY ? 2.55 : 2.28, HATCH_RELAY ? -8.34 : -9.02],
      }
    : {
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

/** The dining room the delivery route serves: the simulation routes through
 *  the shifted room (the door path or the relay's two legs, one timing table
 *  each, both build modes) — only the renderers differ. SERVICE_ROOM_SHIFT
 *  is the sim's room shift; ROOM_SHIFT is what this build actually draws. */
export const SERVICE_ROOM_SHIFT = -2.08;
export const ROOM_SHIFT = LIVING_PASS ? SERVICE_ROOM_SHIFT : 0;

/** Far wall / window line of the dining room. */
export const DINING_FAR_WALL_Z = -9.6 + ROOM_SHIFT;
/** Dado rail on the far wall fronts here; the waiter lane must stay clear. */
export const DINING_DADO_Z = -9.39 + ROOM_SHIFT;
/** Aisle behind the seated row — measured with the posed bounds() probe:
 *  stride reaches ~0.55 m behind the walker's centre, so the body's rear
 *  edge hits WAITER_LANE_Z - 0.55 and must keep air to DINING_DADO_Z. */
export const WAITER_LANE_Z = -8.7 + ROOM_SHIFT;
/** Seat anchors (x, z) — the actual placed tables/guests in DiningRoom. */
export const SEAT_ANCHORS: [number, number][] = [
  [-4.25, -6.5 + ROOM_SHIFT],
  [-1.7, -7.05 + ROOM_SHIFT],
  [0.45, -6.05 + ROOM_SHIFT],
  [2.65, -7.0 + ROOM_SHIFT],
  [4.35, -6.6 + ROOM_SHIFT],
];
/** Deepest lean of a pinned diner's seat back / drifting clip toward the lane. */
export const GUEST_REACH_Z = -8.03 + ROOM_SHIFT;

/** Per-seat height trim (the dining chairs step down in height toward the
 *  right wall) and the resolved world top of each table. */
export const TABLE_Y = [0, -0.3, 0.06, -0.34, -0.12];
export function tableTop(id: number): Vec3 {
  const [x, z] = SEAT_ANCHORS[id];
  return [x, 0.26 + TABLE_Y[id] + 0.825, z + 0.62];
}

/** The runner's Living Pass route: pass pickup, the kitchen door, the
 *  front aisle in front of the seated row. */
export const SERVICE_DOOR_X = 6.25;
export const SERVICE_DOOR_Z = -5.0;
export const FRONT_AISLE_Z = -5.94;
/** Grouped trays' transfer line inside the seated row: the centre tabletop
 *  is at z −7.51, so −6.32 keeps 1.19 m of air to its centreline —
 *  shared boards cross table-to-table here, not through a right-angle
 *  detour back to the door-route aisle. */
export const TRANSFER_AISLE_Z = -6.32;
/** Living Pass planter cylinders (radius .38) between the table columns —
 *  the shared route sweep clears these centres with the carry envelope.
 *  DiningDressing places the same pots, so the route and the art agree. */
export const ROOM_DIVIDERS = [
  { x: -2.95, z: -7.93 },
  { x: 1.55, z: -7.65 },
];
export const PICKUP_Z = -0.15;
/** Packet F hatch relay: the kitchen leg drops at a scaled bench under the
 *  hatch; the room leg runs from the waiter's aisle stand to the seat. */
export const RELAY_X = 1.8;
export const RELAY_PICKUP: Vec3 = [RELAY_X, 0, PICKUP_Z];
export const RELAY_DROP: Vec3 = [RELAY_X, 0, -4.14];
export const RELAY_SHELF: Vec3 = [RELAY_X, 1.14, -4.95];
export const RELAY_WAITER: Vec3 = [RELAY_X, 0.26, FRONT_AISLE_Z];
export const RELAY_BENCH_SCALE = 0.7;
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
