/** LP3 — the delivery contract. Pure: no store, no three.js, fully testable.
 *
 *  `state.ts` remains the only authority for judgment, service time, guest
 *  assignment and career. This module owns the transient PRESENTATION records:
 *  what actually went out, to which seat, with which identifying mark — so
 *  the runner, the tray, the table and the camera all read one payload instead
 *  of re-deriving it (or replacing it) from `lastDelivery`.
 *
 *  - a fresh value copy is made at successful judgment, with the same resolved
 *    condition used for display
 *  - the plate-local mark derives from existing IDs, never gameplay RNG
 *  - `lastDelivery` stays as a compatibility projection for existing consumers
 *  - one producer for single serve, runTable(true) and the bread basket
 *  - only successfully served peers join a batch; bread is never a tasting
 *  - the destination resolves from `guests` at dispatch, never a guessed index
 *  - service-local FIFO with the active payload latched until set-down;
 *    loads above four split into linked tray trips sharing one course id
 *  - clear on service reset / exit / reload, never on pause or remount
 */
import type { DishCondition, RecipeFinish } from "./culinary";
import {
  COMMIS_RUN,
  HATCH_Z,
  SEAT_ANCHORS,
  WAITER_LANE_Z,
  type Vec3,
} from "../scene/restaurantLayout";

/* ------------------------------------------------------------------ */
/* Records                                                             */
/* ------------------------------------------------------------------ */

export type ServedPlate = Readonly<{
  ticketId: number;
  cookName: string;
  dish: string;
  quality: number;
  condition: Readonly<DishCondition>;
  recipeFinish?: RecipeFinish;
  /** plate-local identifying mark, derived from IDs — never gameplay RNG */
  markSeed: number;
}>;

export type Dispatch = Readonly<{
  id: number;
  at: number;
  table: number;
  guestId: number;
}> & (
  | { kind: "course"; plates: readonly ServedPlate[] }
  | { kind: "bread" }
);

/** what a plate was when it was judged — the producer's input */
export interface JudgedPlate {
  ticketId: number;
  cookName: string;
  dish: string;
  quality: number;
  condition: DishCondition;
  recipeFinish?: RecipeFinish;
}

export interface DispatchGuest {
  id: number;
  table: number;
  isCritic: boolean;
  kind: string;
}

/** Resolve the destination from guests at dispatch — never a fixed index. */
export function resolveRecipient(
  guests: readonly DispatchGuest[],
  table: number,
): DispatchGuest | null {
  return guests.find((g) => g.table === table) ?? null;
}

/** Deterministic plate mark from existing IDs (FNV-1a mix). No RNG. */
export function markSeedFor(ticketId: number, dispatchId: number, index: number): number {
  let h = 2166136261 >>> 0;
  for (const n of [ticketId, dispatchId, index]) {
    h ^= n & 0xffff;
    h = Math.imul(h, 16777619);
    h ^= (n >>> 16) & 0xffff;
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function servedPlate(p: JudgedPlate, dispatchId: number, index: number): ServedPlate {
  // fresh value copy — later mutation of the source ticket cannot leak in
  return {
    ticketId: p.ticketId,
    cookName: p.cookName,
    dish: p.dish,
    quality: p.quality,
    condition: { ...p.condition },
    recipeFinish: p.recipeFinish,
    markSeed: markSeedFor(p.ticketId, dispatchId, index),
  };
}

/** The one producer for a course dispatch (single serve or a batch). */
export function createCourseDispatch(
  id: number,
  at: number,
  table: number,
  guest: DispatchGuest,
  plates: readonly JudgedPlate[],
): Dispatch {
  return {
    id,
    at,
    table,
    guestId: guest.id,
    kind: "course",
    plates: plates.map((p, i) => servedPlate(p, id, i)),
  };
}

/** The bread basket: same producer, but never a scored dish or a tasting. */
export function createBreadDispatch(
  id: number,
  at: number,
  table: number,
  guest: DispatchGuest,
): Dispatch {
  return { id, at, table, guestId: guest.id, kind: "bread" };
}

/** Compatibility projection for existing `lastDelivery` consumers. */
export function toLastDelivery(d: Dispatch): {
  id: number;
  at: number;
  table: number;
  plates: { dish: string; quality: number; condition?: DishCondition; recipeFinish?: RecipeFinish }[];
} {
  return {
    id: d.id,
    at: d.at,
    table: d.table,
    plates:
      d.kind === "bread"
        ? [{ dish: "Bread & butter", quality: 100 }]
        : d.plates.map((p) => ({
            dish: p.dish,
            quality: p.quality,
            condition: { ...p.condition },
            recipeFinish: p.recipeFinish,
          })),
  };
}

/* ------------------------------------------------------------------ */
/* Service-local FIFO of tray trips                                    */
/* ------------------------------------------------------------------ */

/** max plates per tray trip — larger loads split into linked trips */
export const MAX_PLATES_PER_TRIP = 4;

export interface Trip {
  id: number;
  /** linked trips share the course id; bread trips are their own course */
  courseId: number;
  at: number;
  table: number;
  guestId: number;
  kind: "course" | "bread";
  plates: readonly ServedPlate[];
}

export interface DeliveryQueue {
  /** enqueue a dispatch, splitting loads above MAX_PLATES_PER_TRIP into
   *  linked trips (one course id, no slice() data loss); returns the trips */
  enqueue(dispatch: Dispatch): Trip[];
  /** the latched active payload — held until setDown, never replaced mid-trip */
  readonly active: Trip | null;
  readonly pending: readonly Trip[];
  /** set-down: release the latch and pop the next trip */
  setDown(tripId: number): Trip | null;
  /** service reset / exit / reload — NOT pause or a component remount */
  clear(): void;
}

export function createDeliveryQueue(): DeliveryQueue {
  let queue: Trip[] = [];
  let active: Trip | null = null;
  let nextTripId = 1;
  return {
    enqueue(dispatch: Dispatch): Trip[] {
      const created: Trip[] = [];
      if (dispatch.kind === "bread") {
        created.push({
          id: nextTripId++, courseId: dispatch.id, at: dispatch.at, table: dispatch.table,
          guestId: dispatch.guestId, kind: "bread", plates: [],
        });
      } else {
        const plates = dispatch.plates;
        for (let i = 0; i < plates.length; i += MAX_PLATES_PER_TRIP) {
          created.push({
            id: nextTripId++, courseId: dispatch.id, at: dispatch.at, table: dispatch.table,
            guestId: dispatch.guestId, kind: "course", plates: plates.slice(i, i + MAX_PLATES_PER_TRIP),
          });
        }
      }
      queue = [...queue, ...created];
      if (!active && queue.length) active = queue[0];
      return created;
    },
    get active() {
      return active;
    },
    get pending() {
      return queue;
    },
    setDown(tripId: number): Trip | null {
      if (!active || active.id !== tripId) return null;
      queue = queue.slice(1);
      active = queue[0] ?? null;
      return active;
    },
    clear() {
      queue = [];
      active = null;
    },
  };
}

/* ------------------------------------------------------------------ */
/* sampleTrip — phase, pose, tray, destination from service time      */
/* ------------------------------------------------------------------ */

export type TripPhase = "pickup" | "lift" | "carry" | "door" | "place" | "release" | "return";

export interface TripSample {
  phase: TripPhase;
  /** 0..1 within the phase */
  progress: number;
  pos: Vec3;
  /** tray height/tilt in the carry pose */
  tray: { y: number; tilt: number };
  destination: { table: number; guestId: number; seat: [number, number] };
  /** true when the destination table has no seat anchor — a mismatched
   *  arrival must fail loudly, not teleport */
  missingSocket: boolean;
}

/** gait speeds, matched to the runners' clips (CommisRunner) */
export const TRIP_WALK_SPEED = 1.7;
export const TRIP_CARRY_SPEED = 1.25;
const LIFT_SECONDS = 0.6;
const PLACE_SECONDS = 0.8;
const RELEASE_SECONDS = 0.4;

/** authored waypoints for one trip: pass pickup -> hatch -> waiter aisle
 *  behind the seat row -> the table edge. Turn arcs: corners are cut with a
 *  quadratic blend over CORNER_RADIUS. */
const CORNER_RADIUS = 0.3;

/** table number -> seat anchor, from the room's actual layout. Tables 10..14
 *  run left to right over the five anchors; anything else has no honest
 *  landing yet and reports a missing socket rather than guessing. */
export function seatForTable(table: number): [number, number] | null {
  if (table < 10 || table > 10 + SEAT_ANCHORS.length - 1) return null;
  return SEAT_ANCHORS[table - 10];
}

function tripWaypoints(table: number, pickupX: number): { pts: Vec3[]; seat: [number, number]; missingSocket: boolean } {
  const seat = seatForTable(table);
  if (!seat) return { pts: [], seat: [0, 0], missingSocket: true };
  const pts: Vec3[] = [
    [pickupX, 0, COMMIS_RUN.lane.lift], // pickup at the pass
    [pickupX, 0, HATCH_Z], // to the hatch
    [0, 0, HATCH_Z], // through the hatch, centred
    [seat[0], 0, WAITER_LANE_Z], // along the aisle behind the row
    [seat[0], 0, seat[1] + 0.9], // the table edge on the aisle side
  ];
  return { pts, seat, missingSocket: false };
}

/** Densify the waypoint polyline with quadratic turn arcs: each interior
 *  corner is replaced by a bezier from a point CORNER_RADIUS back along the
 *  incoming leg (p0), through the corner (b), to CORNER_RADIUS ahead on the
 *  outgoing leg (p2). */
function arcPath(pts: Vec3[]): { dense: Vec3[]; length: number } {
  const dist = (a: Vec3, b: Vec3) => Math.hypot(b[0] - a[0], b[2] - a[2]);
  const lerp = (a: Vec3, b: Vec3, t: number): Vec3 => [
    a[0] + (b[0] - a[0]) * t,
    0,
    a[2] + (b[2] - a[2]) * t,
  ];
  const dense: Vec3[] = [pts[0]];
  const pushLineTo = (target: Vec3) => {
    const from = dense[dense.length - 1];
    const len = dist(from, target);
    const steps = Math.max(1, Math.ceil(len / 0.1));
    for (let s = 1; s <= steps; s++) dense.push(lerp(from, target, s / steps));
  };
  for (let i = 1; i < pts.length - 1; i++) {
    const a = pts[i - 1];
    const b = pts[i];
    const c = pts[i + 1];
    const inLen = dist(a, b);
    const outLen = dist(b, c);
    const r = Math.min(CORNER_RADIUS, inLen / 2, outLen / 2);
    const p0 = lerp(b, a, r / inLen); // r before the corner, on the incoming leg
    const p2 = lerp(b, c, r / outLen); // r past the corner, on the outgoing leg
    pushLineTo(p0);
    const arcSteps = 12;
    for (let s = 1; s <= arcSteps; s++) {
      const t = s / arcSteps;
      const q0 = lerp(p0, b, t);
      const q1 = lerp(b, p2, t);
      dense.push(lerp(q0, q1, t));
    }
  }
  pushLineTo(pts[pts.length - 1]);
  let length = 0;
  for (let i = 0; i < dense.length - 1; i++) length += dist(dense[i], dense[i + 1]);
  return { dense, length };
}

/** pos at distance d along the dense arc path */
function pointAtDistance(dense: Vec3[], d: number): Vec3 {
  let remaining = d;
  for (let i = 0; i < dense.length - 1; i++) {
    const a = dense[i];
    const b = dense[i + 1];
    const len = Math.hypot(b[0] - a[0], b[2] - a[2]);
    if (remaining <= len) {
      const t = len === 0 ? 0 : remaining / len;
      return [a[0] + (b[0] - a[0]) * t, 0, a[2] + (b[2] - a[2]) * t];
    }
    remaining -= len;
  }
  return dense[dense.length - 1];
}

const pathCache = new Map<string, { dense: Vec3[]; length: number; pts: Vec3[] }>();
function tripPath(table: number, pickupX: number) {
  const key = `${table}:${pickupX}`;
  let hit = pathCache.get(key);
  if (!hit) {
    const { pts, missingSocket } = tripWaypoints(table, pickupX);
    hit = missingSocket ? { dense: [], length: 0, pts } : { ...arcPath(pts), pts };
    pathCache.set(key, hit);
  }
  return hit;
}

/** Sample a trip at a service time. Phases: pickup, lift, carry, door, place,
 *  release, return — distance-matched gait, one visible owner at a time. */
export function sampleTrip(trip: Trip, serviceTime: number): TripSample {
  const pickupX = COMMIS_RUN.pickupX;
  const path = tripPath(trip.table, pickupX);
  const seat = seatForTable(trip.table) ?? [0, 0];
  const base: Omit<TripSample, "phase" | "progress" | "pos" | "tray"> = {
    destination: { table: trip.table, guestId: trip.guestId, seat },
    missingSocket: path.dense.length === 0,
  };
  const pickupPos: Vec3 = [pickupX, 0, COMMIS_RUN.lane.lift];
  if (base.missingSocket) {
    return { ...base, phase: "pickup", progress: 0, pos: pickupPos, tray: { y: 0, tilt: 0 } };
  }
  const elapsed = Math.max(0, serviceTime - trip.at);
  // lift is a pure vertical beat at the pickup point
  if (elapsed < LIFT_SECONDS) {
    return { ...base, phase: "lift", progress: elapsed / LIFT_SECONDS, pos: pickupPos, tray: { y: (elapsed / LIFT_SECONDS) * 1.18, tilt: 0 } };
  }
  const carried = elapsed - LIFT_SECONDS;
  const outDist = carried * TRIP_CARRY_SPEED;
  const outLen = path.length;
  // the hatch crossing is the segment up to the centred hatch waypoint
  const toHatch = Math.hypot(0 - pickupX, HATCH_Z - COMMIS_RUN.lane.lift);
  if (outDist < toHatch) {
    return { ...base, phase: "carry", progress: outDist / Math.max(1e-6, outLen), pos: pointAtDistance(path.dense, outDist), tray: { y: 1.18, tilt: 0.05 } };
  }
  if (outDist < toHatch + CORNER_RADIUS) {
    return { ...base, phase: "door", progress: (outDist - toHatch) / CORNER_RADIUS, pos: pointAtDistance(path.dense, outDist), tray: { y: 1.18, tilt: 0.12 } };
  }
  if (outDist < outLen) {
    return { ...base, phase: "carry", progress: outDist / outLen, pos: pointAtDistance(path.dense, outDist), tray: { y: 1.18, tilt: 0 } };
  }
  const atTable = elapsed - LIFT_SECONDS - outLen / TRIP_CARRY_SPEED;
  const endPos = path.dense[path.dense.length - 1];
  if (atTable < PLACE_SECONDS) {
    return { ...base, phase: "place", progress: atTable / PLACE_SECONDS, pos: endPos, tray: { y: 1.18 - (atTable / PLACE_SECONDS) * 0.38, tilt: -0.4 * (atTable / PLACE_SECONDS) } };
  }
  if (atTable < PLACE_SECONDS + RELEASE_SECONDS) {
    return { ...base, phase: "release", progress: (atTable - PLACE_SECONDS) / RELEASE_SECONDS, pos: endPos, tray: { y: 0.8, tilt: 0 } };
  }
  // return: walk back empty at walk speed
  const backDist = (atTable - PLACE_SECONDS - RELEASE_SECONDS) * TRIP_WALK_SPEED;
  const returnDense = [...path.dense].reverse();
  if (backDist < outLen) {
    return { ...base, phase: "return", progress: backDist / outLen, pos: pointAtDistance(returnDense, backDist), tray: { y: 0, tilt: 0 } };
  }
  return { ...base, phase: "return", progress: 1, pos: returnDense[returnDense.length - 1], tray: { y: 0, tilt: 0 } };
}

/** Reserved hatch crossing slots: trips cross the hatch (z = HATCH_Z) at
 *  distinct times, spaced by at least CROSSING_GAP seconds, so two runners
 *  never share the swing at once. */
export const CROSSING_GAP_SECONDS = 1.2;

export function crossingSlotAt(trip: Trip, index: number): number {
  const toHatch = Math.hypot(0 - COMMIS_RUN.pickupX, HATCH_Z - COMMIS_RUN.lane.lift);
  return trip.at + LIFT_SECONDS + toHatch / TRIP_CARRY_SPEED + index * CROSSING_GAP_SECONDS;
}

