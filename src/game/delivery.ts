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
  ROOM_SHIFT,
  SERVICE_ROOM_SHIFT,
  FRONT_AISLE_Z,
  PICKUP_Z,
  RELAY_DROP,
  RELAY_PICKUP,
  RELAY_WAITER,
  SEAT_ANCHORS,
  SERVICE_DOOR_X,
  SERVICE_DOOR_Z,
  TRANSFER_AISLE_Z,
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
    // a guest who isn't actually AT this table is nobody — id -1, no guess
    guestId: guest.table === table ? guest.id : -1,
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
  return { id, at, table, guestId: guest.table === table ? guest.id : -1, kind: "bread" };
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
  /** serviceTime the dispatch was committed — never moves */
  at: number;
  /** serviceTime the trip actually left the pass — latched on activation
   *  only; a queued trip keeps at so its wait is honest, not invisible */
  startedAt?: number;
  /** hatch relay: which runner carries this trip — the kitchen leg ends on
   *  the shelf, the room leg ends at the table. Plain trips leave it unset. */
  leg?: "kitchen" | "room";
  /** serviceTime the kitchen leg shelved the tray — latches the handoff */
  handedAt?: number;
  /** grouped loads: an explicit over-tray batch's chunks are marked so the
   *  packer never folds them into ad-hoc singles */
  linked?: boolean;
  /** grouped loads: the original independent dispatch records packed into
   *  this stop — `plates` stays this stop's own, so a stop never carries
   *  another table's food */
  orders?: readonly Trip[];
  /** grouped loads: the onward stop after this table's set-down — packed at
   *  activation, never nested further */
  nextStop?: Trip;
  /** Completed first stops keep the short approach and no return, without
   *  retaining the other recipient's food. */
  continued?: true;
  /** grouped loads, second leg only: the table this leg departed from —
   *  routes the room leg table-to-table instead of from the aisle stand */
  fromTable?: number;
  table: number;
  guestId: number;
  kind: "course" | "bread";
  plates: readonly ServedPlate[];
}

/* ------------------------------------------------------------------ */
/* DeliveryState — the service-local immutable FIFO                    */
/* ------------------------------------------------------------------ */

/** one recorded set-down: the trip that landed and the serviceTime it did */
export interface Arrival {
  trip: Trip;
  at: number;
}

/** transient, service-only — reset on service start/reset/exit/reload,
 *  never persisted and never cleared on pause or a component remount */
export interface DeliveryState {
  /** the latched payload — held until its return completes */
  active: Trip | null;
  /** queued trips in order, NOT including active */
  pending: readonly Trip[];
  /** set-downs so far this service — the delivery history */
  arrivals: readonly Arrival[];
  /** hatch relay: the single shelf slot under the hatch and the room
   *  waiter's current leg — only present when the relay flag is on */
  relay?: { shelf: Trip | null; waiter: Trip | null };
  /** grouped loads: queued singles pack onto one tray at lift — only
   *  meaningful with the relay on */
  grouped?: boolean;
  nextId: number;
}

export function emptyDelivery(relay = false, grouped = false): DeliveryState {
  return {
    active: null,
    pending: [],
    arrivals: [],
    ...(relay ? { relay: { shelf: null, waiter: null } } : {}),
    ...(relay && grouped ? { grouped: true } : {}),
    nextId: 1,
  };
}

/** a trip that cannot land honestly — no seat anchor, or no resolved
 *  recipient — is skipped without a false arrival, and never deadlocks */
function tripDeliverable(trip: Trip): boolean {
  return trip.guestId >= 0 && seatForTable(trip.table) !== null;
}

/** Seconds from activation until the plates are set down — the moment an
 *  arrival is recorded, well before the runner walks back. Under the relay
 *  the deposit differs per leg: the kitchen leg lands on the hatch shelf
 *  (no arrival), the room leg lands on the table (the arrival). */
export function setDownAfter(trip: Trip): number {
  const b = beats(trip);
  return b.lift + tripPath(trip).length / carrySpeed + b.place;
}

/** total leg time from activation to the return walk finishing at its
 *  start — the pass pickup for single/kitchen legs, the aisle stand for
 *  the room leg. A paired room leg's first stop has no walk-back: the
 *  second stop takes over the moment the first release ends. */
export function tripDuration(trip: Trip): number {
  const path = tripPath(trip);
  if (path.dense.length === 0) return 0;
  const b = beats(trip);
  const backLen = continues(trip) ? 0 : tripPath(trip, true).length;
  return (
    b.lift +
    path.length / carrySpeed +
    b.place +
    b.release +
    backLen / walkSpeed
  );
}

/** enqueue a dispatch, splitting loads above MAX_PLATES_PER_TRIP into
 *  linked trips (one course id, no slice() data loss). Activates the first
 *  trip immediately when nothing is running. */
export function enqueueDelivery(state: DeliveryState, dispatch: Dispatch): DeliveryState {
  let nextId = state.nextId;
  const created: Trip[] = [];
  if (dispatch.kind === "bread") {
    created.push({
      id: nextId++, courseId: dispatch.id, at: dispatch.at, table: dispatch.table,
      guestId: dispatch.guestId, kind: "bread", plates: [],
    });
  } else {
    const plates = dispatch.plates;
    for (let i = 0; i < plates.length; i += MAX_PLATES_PER_TRIP) {
      created.push({
        id: nextId++, courseId: dispatch.id, at: dispatch.at, table: dispatch.table,
        guestId: dispatch.guestId, kind: "course", plates: plates.slice(i, i + MAX_PLATES_PER_TRIP),
        // an explicit batch's chunks are linked: the packer leaves them be
        ...(state.grouped && plates.length > MAX_PLATES_PER_TRIP
          ? { linked: true }
          : {}),
      });
    }
  }
  if (created.length === 0) return { ...state, nextId };
  // hatch relay: park every created trip in the FIFO — advanceRelay reserves
  // the single shelf slot before it lifts anything off the pass
  if (state.relay)
    return advanceDelivery(
      { ...state, nextId, pending: [...state.pending, ...created] },
      dispatch.at,
    );
  if (!state.active) {
    const [first, ...rest] = created;
    return {
      ...state,
      active: { ...first, startedAt: dispatch.at },
      pending: [...state.pending, ...rest],
      nextId,
    };
  }
  return { ...state, pending: [...state.pending, ...created], nextId };
}

/** advance the FIFO to service time `now`: the active trip holds through its
 *  return until progress >= 1, records exactly one arrival, then the next
 *  pending trip activates with startedAt = now. Pure — same state back when
 *  nothing changed, so a quiet tick keeps references stable. */
export function advanceDelivery(state: DeliveryState, now: number): DeliveryState {
  if (state.relay) return advanceRelay(state, now);
  let { active, pending, arrivals } = state;
  let changed = false;
  for (;;) {
    if (!active) {
      const next = pending[0];
      if (!next) break;
      active = { ...next, startedAt: now };
      pending = pending.slice(1);
      changed = true;
    }
    if (!tripDeliverable(active)) {
      // missing socket or recipient mismatch: drop it — no false arrival,
      // and the queue keeps moving instead of deadlocking behind it
      active = null;
      changed = true;
      continue;
    }
    const start = active.startedAt ?? active.at;
    // the arrival lands at setdown — the plates are on the table while the
    // runner is still walking home. One record per trip, never reappended.
    if (now >= start + setDownAfter(active) && arrivals.at(-1)?.trip.id !== active.id) {
      arrivals = [...arrivals, { trip: active, at: start + setDownAfter(active) }];
      changed = true;
    }
    if (now - start < tripDuration(active)) break;
    active = null;
    changed = true;
  }
  return changed ? { ...state, active, pending, arrivals } : state;
}

/** the dwell between the kitchen leg shelving a tray and the room waiter
 *  lifting it — a beat of stillness, not an instant teleport */
export const SHELF_DWELL = 0.4;

/** grouped loads: a single-plate course dispatch that can share a tray —
 *  linked batch chunks and bread always ride alone; invalid trips are
 *  skipped by the same tripDeliverable gate every other trip passes */
function single(t: Trip): boolean {
  return t.kind === "course" && !t.linked && t.plates.length === 1 && tripDeliverable(t);
}

/** Pack the queue head's stop: consecutive singles to the same table and
 *  guest, up to `limit`. The packed record keeps the first dispatch's
 *  identity and gains `orders` (the original records) plus merged plates. */
function packStop(queue: readonly Trip[], limit: number): Trip {
  const first = queue[0];
  let count = 1;
  while (count < limit && count < queue.length) {
    const t = queue[count];
    if (!single(t) || t.table !== first.table || t.guestId !== first.guestId) break;
    count++;
  }
  if (count === 1) return first;
  const orders = queue.slice(0, count);
  return { ...first, orders, plates: orders.flatMap((t) => t.plates) };
}

/** Pack the whole load: one stop of up to four, plus a second stop of up
 *  to two for a different table when the first stop is half-full or less.
 *  The second row rides past the first stop — never nested further. */
function packLoad(queue: readonly Trip[]): Trip {
  if (!single(queue[0])) return queue[0];
  const first = packStop(queue, MAX_PLATES_PER_TRIP);
  const tail = queue.slice(first.plates.length);
  if (
    first.plates.length > 2 ||
    !tail.length ||
    !single(tail[0]) ||
    tail[0].table === first.table ||
    tail[0].guestId === first.guestId
  )
    return first;
  return { ...first, nextStop: packStop(tail, 2) };
}

/** Two-leg relay: `active` is the kitchen runner (pass -> shelf under the
 *  hatch); `relay.waiter` is the room leg (aisle stand -> table). The shelf
 *  holds exactly one tray; a kitchen lift is only taken when the shelf is
 *  free, so a waiting dish is never overwritten. Arrivals only record on
 *  the room leg's set-down — the kitchen leg never lands at a table. */
function advanceRelay(state: DeliveryState, now: number): DeliveryState {
  let { active, pending, arrivals } = state;
  const relay = state.relay!;
  let { waiter, shelf } = relay;
  while (waiter) {
    const start = waiter.startedAt!;
    const landed = start + setDownAfter(waiter);
    if (now >= landed && arrivals.at(-1)?.trip.id !== waiter.id) {
      // a paired load's first set-down must never name the onward stop's
      // dispatches — the second row is still on the board
      const { nextStop, ...stop } = waiter;
      arrivals = [
        ...arrivals,
        { trip: nextStop ? { ...stop, continued: true } : waiter, at: landed },
      ];
    }
    const done = start + tripDuration(waiter);
    if (now < done) break;
    // second stop hands off internally the moment the first release ends:
    // same at/id/course as its own first dispatch, routed from this table
    waiter = waiter.nextStop
      ? {
          ...waiter.nextStop,
          leg: "room",
          startedAt: done,
          handedAt: waiter.handedAt,
          fromTable: waiter.table,
        }
      : null;
  }
  if (active) {
    const start = active.startedAt!;
    const handedAt = start + setDownAfter(active);
    if (active.handedAt == null && now >= handedAt) {
      active = { ...active, handedAt };
      shelf = active;
    }
    if (now >= start + tripDuration(active)) active = null;
  }
  if (!waiter && shelf && now >= shelf.handedAt! + SHELF_DWELL) {
    waiter = { ...shelf, leg: "room", startedAt: now };
    shelf = null;
  }
  // Reserve the only shelf slot before a kitchen lift, never overwrite a waiting dish.
  while (!active && !shelf && pending.length) {
    const next = state.grouped ? packLoad(pending) : pending[0];
    const count =
      (next.orders?.length ?? 1) +
      (next.nextStop ? (next.nextStop.orders?.length ?? 1) : 0);
    pending = pending.slice(count);
    if (tripDeliverable(next)) active = { ...next, leg: "kitchen", startedAt: now };
  }
  if (
    active === state.active &&
    pending === state.pending &&
    arrivals === state.arrivals &&
    shelf === relay.shelf &&
    waiter === relay.waiter
  )
    return state;
  return {
    ...state,
    active,
    pending,
    arrivals,
    relay:
      shelf === relay.shelf && waiter === relay.waiter ? relay : { shelf, waiter },
  };
}

/** The trip the camera should look at next: the waiter in the room first,
 *  then a shelved tray, then a kitchen leg still carrying (not yet shelved),
 *  then the queue head. */
export function nextDelivery(s: DeliveryState): Trip | null {
  const w = s.relay?.waiter;
  // after the first stop lands, the camera follows the onward row
  const waiter =
    w && w.nextStop && s.arrivals.at(-1)?.trip.id === w.id ? w.nextStop : w;
  return (
    waiter ??
    s.relay?.shelf ??
    (s.active?.handedAt == null ? s.active : null) ??
    s.pending[0] ??
    null
  );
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
  /** heading on the floor, from the path tangent (radians, +z forward) */
  yaw: number;
  destination: { table: number; guestId: number; seat: [number, number] };
  /** true when the destination table has no seat anchor — a mismatched
   *  arrival must fail loudly, not teleport */
  missingSocket: boolean;
}

/** gait speeds, matched to the runners' clips (CommisRunner) */
export const TRIP_WALK_SPEED = 2.6;
export const TRIP_CARRY_SPEED = 2.2;

// gait speeds are shared across every route — single-runner door path and
// both relay legs alike; the renderers only differ, never the simulation
export const carrySpeed = TRIP_CARRY_SPEED;
export const walkSpeed = TRIP_WALK_SPEED;
/** phase beats per leg: the authored single runner keeps the original
 *  timing; the relay's kitchen and room legs are snappier — two runners
 *  hand a tray across the hatch instead of one walking the full route. */
const SINGLE = { lift: 0.6, place: 0.8, release: 0.4 };
const KITCHEN = { lift: 0.35, place: 0.4, release: 0.15 };
const ROOM = { lift: 0.35, place: 0.6, release: 0.2 };
// a paired room leg's second stop walks on from the first table — it was
// already holding the board, so there is no lift beat
const CONTINUE = { ...ROOM, lift: 0 };
function beats(trip: Trip) {
  if (trip.leg === "kitchen") return KITCHEN;
  if (trip.leg === "room") return trip.fromTable != null ? CONTINUE : ROOM;
  return SINGLE;
}

/** authored waypoints for one trip leg. Plain trips run pass pickup ->
 *  hatch -> waiter aisle behind the seat row -> the table edge; relay legs
 *  run pass -> drop shelf (kitchen) and shelf stand -> table edge (room).
 *  Turn arcs: corners are cut with a quadratic blend over CORNER_RADIUS. */
const CORNER_RADIUS = 0.3;

/** table number -> seat anchor, from the room's actual layout. Tables 10..14
 *  run left to right over the five anchors; anything else has no honest
 *  landing yet and reports a missing socket rather than guessing. */
export function seatForTable(table: number): [number, number] | null {
  if (table < 10 || table > 10 + SEAT_ANCHORS.length - 1) return null;
  const [x, z] = SEAT_ANCHORS[table - 10];
  // the route reads the simulated (always shifted) room — SEAT_ANCHORS holds
  // the rendered positions, which only differ when the art flag is off
  return [x, z - ROOM_SHIFT + SERVICE_ROOM_SHIFT];
}

/** where the waiter actually stands at a table's edge — the same point the
 *  room route ends on, reused as the paired leg's origin */
function roomStand(seat: [number, number]): Vec3 {
  return [seat[0] + 0.55, 0, seat[1] + 1.57];
}

/** a room leg that hands off to an onward stop at its release — the live
 *  paired load, or the first stop's arrival record once the nextStop data
 *  has been stripped for the table's books */
function continues(trip: Trip) {
  return trip.leg === "room" && !!(trip.nextStop || trip.continued);
}

function tripWaypoints(
  table: number,
  pickupX: number,
  leg?: Trip["leg"],
  fromTable?: number,
  shared = false,
): { pts: Vec3[]; seat: [number, number]; missingSocket: boolean } {
  const seat = seatForTable(table);
  if (!seat) return { pts: [], seat: [0, 0], missingSocket: true };
  // hatch relay legs: the kitchen runner only reaches the drop bench under
  // the hatch; the room waiter lifts from the aisle stand to the table edge
  if (leg === "kitchen")
    return { pts: [RELAY_PICKUP, RELAY_DROP], seat, missingSocket: false };
  if (leg === "room") {
    const b = roomStand(seat);
    if (fromTable != null) {
      // paired leg: table edge -> transfer aisle -> next table edge,
      // through clear floor — never back through the stand
      const from = seatForTable(fromTable);
      if (!from) return { pts: [], seat, missingSocket: true };
      const a = roomStand(from);
      // Leave each table on a diagonal into the clear central aisle. Cap
      // both cuts short of the midpoint so even neighbouring stops never
      // double back.
      const dx = b[0] - a[0];
      const cut = (point: Vec3) =>
        Math.sign(dx) *
        Math.min(Math.abs(dx) * 0.45, (TRANSFER_AISLE_Z - point[2]) * 0.85);
      return {
        pts: [
          a,
          [a[0] + cut(a), 0, TRANSFER_AISLE_Z],
          [b[0] - cut(b), 0, TRANSFER_AISLE_Z],
          b,
        ],
        seat,
        missingSocket: false,
      };
    }
    if (shared) {
      // a shared board takes the diagonal, not the aisle dogleg — the
      // centre table screens the western pair, so clear its near corner
      // before turning in. The eastern approaches are unobstructed.
      const westGate: Vec3 = [0.05, 0, TRANSFER_AISLE_Z];
      return {
        pts: b[0] < 0 ? [RELAY_WAITER, westGate, b] : [RELAY_WAITER, b],
        seat,
        missingSocket: false,
      };
    }
    return {
      pts: [
        RELAY_WAITER,
        [seat[0] + 0.65, 0, FRONT_AISLE_Z],
        roomStand(seat),
      ],
      seat,
      missingSocket: false,
    };
  }
  // the authored single-runner route — the only path a plain trip knows:
  // along the pass, out the service door, down the front aisle, up to the
  // table on the aisle side. Flag-off renderers reproject this progress onto
  // the old lane; the geometry below is the truth for both.
  const pts: Vec3[] = [
    [pickupX, 0, PICKUP_Z],
    [SERVICE_DOOR_X, 0, PICKUP_Z],
    [SERVICE_DOOR_X, 0, FRONT_AISLE_Z],
    [seat[0] + 0.65, 0, FRONT_AISLE_Z],
    [seat[0] + 0.55, 0, seat[1] + 1.52 + 0.05],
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
    if (inLen < 1e-9 || outLen < 1e-9) {
      // degenerate leg (relay waypoints can coincide): no arc to cut
      pushLineTo(b);
      continue;
    }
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

/** pos at distance d along the dense arc path, with heading yaw and the
 *  actual floor height underfoot (the dining room sits at +0.26). */
function pointAtDistanceYaw(
  dense: Vec3[],
  d: number,
): { pos: Vec3; yaw: number } {
  let remaining = d;
  for (let i = 0; i < dense.length - 1; i++) {
    const a = dense[i];
    const b = dense[i + 1];
    const len = Math.hypot(b[0] - a[0], b[2] - a[2]);
    if (remaining <= len) {
      const t = len === 0 ? 0 : remaining / len;
      const z = a[2] + (b[2] - a[2]) * t;
      return {
        pos: [a[0] + (b[0] - a[0]) * t, floorY(z), z],
        yaw: len === 0 ? 0 : Math.atan2(b[0] - a[0], b[2] - a[2]),
      };
    }
    remaining -= len;
  }
  const last = dense[dense.length - 1];
  const prev = dense[dense.length - 2] ?? last;
  return {
    pos: [last[0], floorY(last[2]), last[2]],
    yaw: Math.atan2(last[0] - prev[0], last[2] - prev[2]),
  };
}

/** Dining-room floor height along z: the threshold ramps up over
 *  z -4.3..-5.55, the room itself sits at +0.26. */
function floorY(z: number): number {
  if (z >= -4.3) return 0;
  if (z <= -5.55) return 0.26;
  return (0.26 * (-4.3 - z)) / (-4.3 + 5.55);
}

const pathCache = new Map<
  string,
  { dense: Vec3[]; length: number; pts: Vec3[]; doorDist: number }
>();
/** the leg's own route: `home` reads it for the walk back to that leg's
 *  start (a second stop returns to the aisle stand, never retraces to the
 *  first table). `shared` boards — packed stops, paired loads — take the
 *  diagonals; lone serves, bread and explicit batches keep the authored
 *  path exactly. */
function tripPath(trip: Trip, home = false) {
  const { table, leg } = trip;
  const fromTable = home ? undefined : trip.fromTable;
  const shared =
    leg === "room" &&
    !!(trip.orders || trip.nextStop || trip.continued || trip.fromTable != null);
  const key = [table, leg, fromTable, shared].join(":");
  let hit = pathCache.get(key);
  if (!hit) {
    const { pts, missingSocket } = tripWaypoints(
      table,
      COMMIS_RUN.pickupX,
      leg,
      fromTable,
      shared,
    );
    if (missingSocket) {
      hit = { dense: [], length: 0, pts, doorDist: 0 };
    } else {
      const path = arcPath(pts);
      // arc distance at the first crossing of the door line (z = SERVICE_DOOR_Z)
      let doorDist = path.length;
      let acc = 0;
      for (let i = 1; i < path.dense.length; i += 1) {
        const a = path.dense[i - 1];
        const b = path.dense[i];
        const seg = Math.hypot(b[0] - a[0], b[2] - a[2]);
        if (a[2] > SERVICE_DOOR_Z && b[2] <= SERVICE_DOOR_Z) {
          doorDist =
            acc + seg * ((SERVICE_DOOR_Z - a[2]) / (b[2] - a[2] || -1e-9));
          break;
        }
        acc += seg;
      }
      hit = { ...path, pts, doorDist };
    }
    pathCache.set(key, hit);
  }
  return hit;
}

/** Sample a trip at a service time. Phases: pickup, lift, carry, door, place,
 *  release, return — distance-matched gait, one visible owner at a time. */
export function sampleTrip(trip: Trip, serviceTime: number): TripSample {
  const pickupX = COMMIS_RUN.pickupX;
  const path = tripPath(trip);
  const seat = seatForTable(trip.table) ?? [0, 0];
  const base: Omit<TripSample, "phase" | "progress" | "pos" | "tray" | "yaw"> = {
    destination: { table: trip.table, guestId: trip.guestId, seat },
    missingSocket: path.dense.length === 0,
  };
  const pickupZ = PICKUP_Z;
  // a relay leg lifts where that leg starts: the drop-bench pickup for the
  // kitchen leg, the waiter's aisle stand for the room leg
  const pickupPos: Vec3 =
    trip.leg && path.dense.length
      ? [path.dense[0][0], floorY(path.dense[0][2]), path.dense[0][2]]
      : [pickupX, 0, pickupZ];
  // pickup/lift face the pass (+z); place faces the table — except the
  // kitchen leg, which sets the tray down on the shelf facing the hatch
  const faceTableYaw =
    trip.leg === "kitchen"
      ? Math.PI
      : Math.atan2(
          seat[0] - path.dense[path.dense.length - 1]?.[0] || 0,
          seat[1] - path.dense[path.dense.length - 1]?.[2] || -1,
        );
  if (base.missingSocket) {
    return {
      ...base,
      phase: "pickup",
      progress: 0,
      pos: pickupPos,
      tray: { y: 0, tilt: 0 },
      yaw: 0,
    };
  }
  const b = beats(trip);
  const elapsed = Math.max(0, serviceTime - (trip.startedAt ?? trip.at));
  // lift is a pure vertical beat at the pickup point
  if (elapsed < b.lift) {
    return {
      ...base,
      phase: "lift",
      progress: elapsed / b.lift,
      pos: pickupPos,
      tray: { y: (elapsed / b.lift) * 1.18, tilt: 0 },
      yaw: 0,
    };
  }
  const carried = elapsed - b.lift;
  const outDist = carried * carrySpeed;
  const outLen = path.length;
  // the door/hatch crossing: measured from the dense path, not geometry
  // guesses — relay legs never cross the door, so the beat is suppressed
  const doorStart = trip.leg ? outLen : path.doorDist - CORNER_RADIUS;
  const doorEnd = trip.leg ? outLen : path.doorDist + CORNER_RADIUS;
  if (outDist < doorStart) {
    const s = pointAtDistanceYaw(path.dense, outDist);
    return {
      ...base,
      phase: "carry",
      progress: outDist / Math.max(1e-6, outLen),
      pos: s.pos,
      tray: { y: 1.18, tilt: 0.05 },
      yaw: s.yaw,
    };
  }
  if (outDist < doorEnd) {
    const s = pointAtDistanceYaw(path.dense, outDist);
    return {
      ...base,
      phase: "door",
      // the same outbound timeline as carry, so the control-lane projection
      // never snaps the runner backwards mid-stride
      progress: outDist / outLen,
      pos: s.pos,
      tray: { y: 1.18, tilt: 0.12 },
      yaw: s.yaw,
    };
  }
  if (outDist < outLen) {
    const s = pointAtDistanceYaw(path.dense, outDist);
    return {
      ...base,
      phase: "carry",
      progress: outDist / outLen,
      pos: s.pos,
      tray: { y: 1.18, tilt: 0 },
      yaw: s.yaw,
    };
  }
  const atTable = elapsed - b.lift - outLen / carrySpeed;
  const endS = pointAtDistanceYaw(path.dense, outLen);
  if (atTable < b.place) {
    return {
      ...base,
      phase: "place",
      progress: atTable / b.place,
      pos: endS.pos,
      tray: { y: 1.18 - (atTable / b.place) * 0.38, tilt: -0.4 * (atTable / b.place) },
      yaw: faceTableYaw,
    };
  }
  if (atTable < b.place + b.release) {
    return {
      ...base,
      phase: "release",
      progress: (atTable - b.place) / b.release,
      pos: endS.pos,
      tray: { y: 0.8, tilt: 0 },
      yaw: faceTableYaw,
    };
  }
  // return: walk back empty at walk speed — the leg's own forward path
  // read backwards (identical geometry, no reversed copy); a second stop's
  // home leg goes to the aisle stand, never retraced to the first table.
  // A paired first stop never walks back: clamp at the released pose —
  // the second leg takes over the waiter record at this exact moment.
  if (continues(trip)) {
    return {
      ...base,
      phase: "release",
      progress: 1,
      pos: endS.pos,
      tray: { y: 0.8, tilt: 0 },
      yaw: faceTableYaw,
    };
  }
  const backDist = (atTable - b.place - b.release) * walkSpeed;
  const ret = tripPath(trip, true);
  const retLen = ret.length;
  if (backDist < retLen) {
    const s = pointAtDistanceYaw(ret.dense, retLen - backDist);
    return {
      ...base,
      phase: "return",
      progress: backDist / retLen,
      pos: s.pos,
      tray: { y: 0, tilt: 0 },
      yaw: s.yaw + Math.PI,
    };
  }
  return {
    ...base,
    phase: "return",
    progress: 1,
    pos: [ret.dense[0][0], floorY(ret.dense[0][2]), ret.dense[0][2]],
    tray: { y: 0, tilt: 0 },
    yaw: pointAtDistanceYaw(ret.dense, retLen).yaw + Math.PI,
  };
}

/** Reserved hatch crossing slots: trips cross the hatch (z = HATCH_Z) at
 *  distinct times, spaced by at least CROSSING_GAP seconds, so two runners
 *  never share the swing at once. */
export const CROSSING_GAP_SECONDS = 1.2;

export function crossingSlotAt(trip: Trip, index: number): number {
  // the real door crossing: measured path distance to the door line, on the
  // trip's own activation — not a dispatch-time guess
  const path = tripPath(trip);
  return (trip.startedAt ?? trip.at) + beats(trip).lift + path.doorDist / carrySpeed + index * CROSSING_GAP_SECONDS;
}

