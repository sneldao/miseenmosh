import { describe, expect, it } from "vitest";
import {
  advanceDelivery,
  createBreadDispatch,
  createCourseDispatch,
  emptyDelivery,
  enqueueDelivery,
  crossingSlotAt,
  MAX_PLATES_PER_TRIP,
  markSeedFor,
  resolveRecipient,
  sampleTrip,
  seatForTable,
  setDownAfter,
  toLastDelivery,
  tripDuration,
  carrySpeed,
  TRIP_CARRY_SPEED,
  type DeliveryState,
  type DispatchGuest,
  type JudgedPlate,
  type Trip,
} from "./delivery";
import type { DishCondition } from "./culinary";
import {
  CARRY_ENVELOPE_M,
  CLEARANCE_MARGIN_M,
  PICKUP_Z,
  RELAY_BENCH_SCALE,
  RELAY_PICKUP,
  RELAY_WAITER,
  ROOM_SHIFT,
  SEAT_ANCHORS,
  SERVICE_ROOM_SHIFT,
} from "../scene/restaurantLayout";
import { LIVING_PASS } from "../scene/livingPass";

const CONDITION: DishCondition = {
  technique: "right",
  sauce: "smooth",
  structure: "intact",
  temperature: "hot",
  plating: "composed",
  recipeFinish: "classic",
};

const GUESTS: DispatchGuest[] = [
  { id: 0, table: 10, isCritic: false, kind: "couple" },
  { id: 3, table: 13, isCritic: false, kind: "regulars" },
  { id: 4, table: 14, isCritic: true, kind: "critic" },
];

function plate(ticketId: number, over: Partial<JudgedPlate> = {}): JudgedPlate {
  return {
    ticketId,
    cookName: "DIMITRI",
    dish: "Lamb sauce (missing)",
    quality: 88,
    condition: { ...CONDITION },
    ...over,
  };
}

describe("delivery contract", () => {
  it("resolves the recipient from guests at dispatch — a wrong table fails", () => {
    expect(resolveRecipient(GUESTS, 13)?.id).toBe(3);
    expect(resolveRecipient(GUESTS, 11)).toBeNull(); // no guest at 11
    expect(resolveRecipient([], 13)).toBeNull();
  });

  it("a guest with a real id but the wrong table is invalid — no guessed guest", () => {
    const wrong: DispatchGuest = { id: 9, table: 11, isCritic: false, kind: "walkin" };
    expect(resolveRecipient([wrong], 13)).toBeNull();
    // passed directly to the producers: the table mismatch invalidates him
    const d = createCourseDispatch(7, 30, 13, wrong, [plate(1)]);
    expect(d.guestId).toBe(-1); // unclaimed, not borrowed from another table
    expect(createBreadDispatch(8, 31, 13, wrong).guestId).toBe(-1);
    // the right table keeps him
    expect(createCourseDispatch(9, 32, 13, { ...wrong, table: 13 }, [plate(1)]).guestId).toBe(9);
  });

  it("derives the plate mark from IDs, deterministically, never from RNG", () => {
    expect(markSeedFor(1, 7, 0)).toBe(markSeedFor(1, 7, 0));
    expect(markSeedFor(1, 7, 0)).not.toBe(markSeedFor(2, 7, 0));
    expect(markSeedFor(1, 7, 0)).not.toBe(markSeedFor(1, 8, 0));
    expect(markSeedFor(1, 7, 0)).not.toBe(markSeedFor(1, 7, 1));
  });

  it("makes a fresh value copy at dispatch — later ticket mutation cannot leak", () => {
    const src = plate(1);
    const d = createCourseDispatch(7, 30, 13, GUESTS[1], [src]);
    src.condition.sauce = "split";
    src.quality = 10;
    const p = d.kind === "course" ? d.plates[0] : null;
    expect(p?.condition.sauce).toBe("smooth");
    expect(p?.quality).toBe(88);
    expect(p?.markSeed).toBe(markSeedFor(1, 7, 0));
    expect(p?.ticketId).toBe(1);
  });

  it("projects the legacy lastDelivery shape for existing consumers", () => {
    const d = createCourseDispatch(7, 30, 13, GUESTS[1], [plate(1), plate(2)]);
    const legacy = toLastDelivery(d);
    expect(legacy).toMatchObject({ id: 7, at: 30, table: 13 });
    expect(legacy.plates).toHaveLength(2);
    expect(legacy.plates[0]).toMatchObject({ dish: "Lamb sauce (missing)", quality: 88 });
    expect(legacy.plates[0].condition?.sauce).toBe("smooth");
    // no ticketId/markSeed leak into the legacy shape
    expect("ticketId" in legacy.plates[0]).toBe(false);
    // bread rides the same producer but is never a scored course plate
    const bread = toLastDelivery(createBreadDispatch(8, 31, 10, GUESTS[0]));
    expect(bread.plates).toEqual([{ dish: "Bread & butter", quality: 100 }]);
  });

  it("splits loads above four into linked trips sharing one course id, no data loss", () => {
    const plates = Array.from({ length: 9 }, (_, i) => plate(10 + i));
    const d = createCourseDispatch(7, 30, 13, GUESTS[1], plates);
    const st = enqueueDelivery(emptyDelivery(), d);
    const trips = [st.active!, ...st.pending];
    expect(trips.length).toBe(Math.ceil(9 / MAX_PLATES_PER_TRIP));
    expect(trips.every((t) => t.courseId === 7)).toBe(true);
    expect(trips.every((t) => t.plates.length <= MAX_PLATES_PER_TRIP)).toBe(true);
    expect(trips.flatMap((t) => t.plates.map((p) => p.ticketId))).toEqual(
      plates.map((p) => p.ticketId),
    );
  });

  it("is immutable: enqueue returns a new state, pending excludes active", () => {
    const s0 = emptyDelivery();
    const s1 = enqueueDelivery(s0, createCourseDispatch(7, 30, 13, GUESTS[1], [plate(1)]));
    const s2 = enqueueDelivery(s1, createBreadDispatch(8, 31, 10, GUESTS[0]));
    expect(s0.active).toBeNull();
    expect(s0.pending).toHaveLength(0);
    expect(s1.active?.courseId).toBe(7);
    expect(s1.pending).toHaveLength(0); // the active trip is not pending
    expect(s2.active?.courseId).toBe(7); // latched — the bread waits
    expect(s2.pending.map((t) => t.courseId)).toEqual([8]);
    expect(s1.pending).toHaveLength(0); // earlier state untouched
  });
});

describe("sampleTrip", () => {
  const d7 = createCourseDispatch(7, 30, 13, GUESTS[1], [plate(1)]);
  const trip: Trip = {
    id: 1,
    courseId: 7,
    at: 30,
    table: 13,
    guestId: 3,
    kind: "course",
    plates: d7.kind === "course" ? d7.plates : [],
  };

  it("walks pickup -> lift -> carry -> door -> place -> release -> return", () => {
    const at = trip.at;
    const pickupZ = PICKUP_Z; // one route now — the door path in both modes
    expect(sampleTrip(trip, at).phase).toBe("lift");
    expect(sampleTrip(trip, at + 0.3).phase).toBe("lift");
    // the door/hatch beat exists on both routes: sweep the outbound leg —
    // carry first, then exactly the measured crossing
    let sawDoor = false;
    let carryBefore = false;
    for (let i = 0; i < 400 && !sawDoor; i += 1) {
      const s = sampleTrip(trip, at + 0.61 + i * 0.02);
      if (s.phase === "carry") carryBefore = true;
      if (s.phase === "door") sawDoor = true;
    }
    expect(carryBefore).toBe(true);
    expect(sawDoor).toBe(true);
    // far future: place/release, then return ends back at the pickup
    const far = sampleTrip(trip, at + 600);
    expect(far.phase).toBe("return");
    expect(far.progress).toBe(1);
    expect(far.pos[0]).toBeCloseTo(1.0, 1);
    expect(far.pos[2]).toBeCloseTo(pickupZ, 1);
    // mid-run somewhere between the crossing and the table
    const mid = sampleTrip(trip, at + 0.6 + 3 / carrySpeed);
    expect(["carry", "door"]).toContain(mid.phase);
    expect(mid.destination).toMatchObject({ table: 13, guestId: 3 });
    expect(mid.destination.seat).toEqual(seatForTable(13));
    expect(mid.missingSocket).toBe(false);
  });

  it("a missing socket (table with no seat anchor) fails loudly, no teleport", () => {
    const bad: Trip = { ...trip, table: 101 };
    const s = sampleTrip(bad, trip.at + 5);
    expect(s.missingSocket).toBe(true);
    expect(s.pos).toEqual([1.0, 0, PICKUP_Z]); // stays at pickup
  });

  it("seat anchors cover tables 10..14 and refuse anything else", () => {
    // the route always reads the simulated (shifted) room — the rendered
    // anchors only match it when the flag is on
    for (let t = 10; t <= 14; t++) {
      const [ax, az] = SEAT_ANCHORS[t - 10];
      expect(seatForTable(t)).toEqual([ax, az - ROOM_SHIFT + SERVICE_ROOM_SHIFT]);
    }
    expect(seatForTable(9)).toBeNull();
    expect(seatForTable(15)).toBeNull();
    expect(seatForTable(101)).toBeNull();
  });

  it("reserves distinct hatch crossing slots for queued trips", () => {
    let st = emptyDelivery();
    st = enqueueDelivery(st, createCourseDispatch(7, 30, 13, GUESTS[1], [plate(1)]));
    st = enqueueDelivery(st, createCourseDispatch(8, 30, 10, GUESTS[0], [plate(2)]));
    const sa = crossingSlotAt(st.active!, 0);
    const sb = crossingSlotAt(st.pending[0], 1);
    expect(sb - sa).toBeGreaterThanOrEqual(1.2 - 1e-9);
  });

  it("late activation: a queued trip waits honestly, startedAt latches on activation", () => {
    let st = emptyDelivery();
    st = enqueueDelivery(st, createCourseDispatch(7, 30, 13, GUESTS[1], [plate(1)]));
    st = enqueueDelivery(st, createBreadDispatch(8, 31, 10, GUESTS[0]));
    const second = st.pending[0];
    const first = st.active!;
    expect(second.startedAt).toBeUndefined(); // queued: no false start
    const firstDone = (first.startedAt ?? 30) + tripDuration(first);
    st = advanceDelivery(st, firstDone + 0.5);
    expect(st.active?.id).toBe(second.id);
    expect(st.active?.startedAt).toBe(firstDone + 0.5); // latched on activation
    // the trip's walk starts from activation, not from dispatch time
    const sm = sampleTrip(st.active!, firstDone + 0.5 + 0.3);
    expect(sm.phase).toBe("lift");
    expect(st.arrivals).toHaveLength(1);
    expect(st.arrivals[0].trip.id).toBe(1);
    expect(st.arrivals[0].at).toBeCloseTo(30 + setDownAfter(first));
  });

  it("the arrival lands at setdown — while the runner is still walking home", () => {
    let st = enqueueDelivery(
      emptyDelivery(),
      createCourseDispatch(7, 30, 13, GUESTS[1], [plate(1)]),
    );
    const trip = st.active!;
    const setdown = 30 + setDownAfter(trip);
    const done = 30 + tripDuration(trip);
    expect(setdown).toBeLessThan(done); // plates land before the walk back
    st = advanceDelivery(st, setdown);
    expect(st.arrivals).toHaveLength(1);
    expect(st.arrivals[0].at).toBeCloseTo(setdown);
    expect(st.active?.id).toBe(trip.id); // still walking home
    // through the return: exactly one arrival, never reappended
    st = advanceDelivery(st, done + 1);
    expect(st.arrivals).toHaveLength(1);
    expect(st.active).toBeNull();
  });

  it("a linked five-plate course rides two trips under one course id", () => {
    const plates = Array.from({ length: 5 }, (_, i) => plate(10 + i));
    let st = enqueueDelivery(
      emptyDelivery(),
      createCourseDispatch(7, 30, 13, GUESTS[1], plates),
    );
    expect(st.active?.courseId).toBe(7);
    expect(st.pending.map((t) => t.courseId)).toEqual([7]);
    expect(st.active!.plates).toHaveLength(4);
    expect(st.pending[0].plates).toHaveLength(1);
    st = advanceDelivery(st, 30 + tripDuration(st.active!) + 0.01);
    st = advanceDelivery(st, 30 + tripDuration(st.active!) + 100);
    expect(st.arrivals.flatMap((a) => a.trip.plates.map((p) => p.ticketId))).toEqual(
      plates.map((p) => p.ticketId),
    );
    expect(st.active).toBeNull();
  });

  it("a mismatched recipient or missing socket drops without a false arrival, no deadlock", () => {
    let st = emptyDelivery();
    st = enqueueDelivery(st, createCourseDispatch(7, 30, 101, { id: -1, table: 101, isCritic: false, kind: "walkin" }, [plate(1)]));
    st = enqueueDelivery(st, createCourseDispatch(8, 31, 13, GUESTS[1], [plate(2)]));
    // the bad trip sits active first — advance must skip it, not stall behind it
    st = advanceDelivery(st, 31);
    expect(st.active?.courseId).toBe(8);
    expect(st.arrivals).toHaveLength(0); // no fake arrival for the skipped trip
    st = advanceDelivery(st, 31 + tripDuration(st.active!) + 1);
    expect(st.arrivals).toHaveLength(1);
    expect(st.arrivals[0].trip.plates[0].ticketId).toBe(2);
    expect(st.active).toBeNull();
  });

  it("drains linked trips in order", () => {
    let st = emptyDelivery();
    const dispatches = [10, 13, 14, 10, 13].map((table, i) =>
      createCourseDispatch(100 + i, 30 + i, table, GUESTS.find((g) => g.table === table)!, [
        plate(100 + i),
        plate(200 + i),
        plate(300 + i),
        plate(400 + i),
        plate(500 + i),
      ]),
    );
    for (const d of dispatches) st = enqueueDelivery(st, d);
    // walk service time forward in 0.1 s ticks — the real cadence, not a
    // far-future jump that would hide a queue that cannot keep up
    const seen = new Set<number>();
    let arrivalsCount = 0;
    for (let now = 30; now < 400 && (st.active || st.pending.length); now += 0.1) {
      st = advanceDelivery(st, now);
      if (st.arrivals.length > arrivalsCount) {
        for (const a of st.arrivals.slice(arrivalsCount))
          for (const p of a.trip.plates) {
            expect(seen.has(p.markSeed)).toBe(false); // no duplicate arrival
            seen.add(p.markSeed);
          }
        arrivalsCount = st.arrivals.length;
      }
    }
    expect(seen.size).toBe(25); // 5 dispatches x 5 plates, none lost
    expect(st.active).toBeNull();
    expect(st.pending).toHaveLength(0);
    expect(st.arrivals).toHaveLength(10); // 5 dispatches -> 2 linked trips each
  });
});

describe("hatch relay (VITE_HATCH_RELAY)", () => {
  const relay = () => emptyDelivery(true);

  it("initial: the course activates as a kitchen leg while bread queues behind it", () => {
    let st = relay();
    st = enqueueDelivery(st, createCourseDispatch(7, 30, 13, GUESTS[1], [plate(1)]));
    expect(st.active?.leg).toBe("kitchen");
    expect(st.active?.startedAt).toBe(30);
    st = enqueueDelivery(st, createBreadDispatch(8, 31, 10, GUESTS[0]));
    expect(st.active?.kind).toBe("course"); // still carrying — bread waits
    expect(st.pending.map((t) => t.kind)).toEqual(["bread"]);
    expect(st.pending[0].leg).toBeUndefined(); // no leg until activation
  });

  it("shelf dwell: the handoff waits 0.4 s, no arrival on the kitchen leg, quiet ticks are stable", () => {
    let st = relay();
    st = enqueueDelivery(st, createCourseDispatch(7, 30, 13, GUESTS[1], [plate(1)]));
    const k = st.active!;
    const hand = 30 + setDownAfter(k);
    // at the exact deposit the tray is on the shelf
    st = advanceDelivery(st, hand);
    expect(st.active?.handedAt).toBe(hand);
    expect(st.relay?.shelf?.id).toBe(k.id);
    expect(st.arrivals).toHaveLength(0); // kitchen legs never arrive
    // mid-dwell: still shelved, no waiter yet
    st = advanceDelivery(st, hand + 0.2);
    expect(st.relay?.shelf?.id).toBe(k.id);
    expect(st.relay?.waiter).toBeNull();
    expect(st.arrivals).toHaveLength(0);
    // a repeated quiet tick returns the same state reference
    expect(advanceDelivery(st, hand + 0.2)).toBe(st);
  });

  it("the handoff latches the waiter's start; the room leg keeps trip identity", () => {
    let st = relay();
    st = enqueueDelivery(st, createCourseDispatch(7, 30, 13, GUESTS[1], [plate(1)]));
    const k = st.active!;
    const hand = 30 + setDownAfter(k);
    st = advanceDelivery(st, hand + 0.41); // dwell over
    const w = st.relay!.waiter!;
    expect(st.relay!.shelf).toBeNull();
    expect(w.leg).toBe("room");
    expect(w.id).toBe(k.id); // same trip, second leg — not a new trip
    expect(w.at).toBe(k.at);
    expect(w.plates).toBe(k.plates); // same reference, no copy churn
    expect(w.startedAt).toBe(hand + 0.41); // latched at lift, not dispatch
  });

  it("concurrency: the bread's kitchen leg runs while the waiter is still in the room", () => {
    let st = relay();
    st = enqueueDelivery(st, createCourseDispatch(7, 30, 13, GUESTS[1], [plate(1)]));
    st = enqueueDelivery(st, createBreadDispatch(8, 31, 10, GUESTS[0]));
    const k = st.active!;
    const kDone = 30 + tripDuration(k);
    // land the kitchen leg on the shelf and hand it to the waiter
    st = advanceDelivery(st, 30 + setDownAfter(k) + 0.41);
    expect(st.relay!.waiter?.leg).toBe("room");
    // the kitchen runner finishes his return while the waiter walks the
    // room — and bread lifts as the next kitchen leg on the same tick
    st = advanceDelivery(st, kDone + 0.01);
    expect(st.active?.kind).toBe("bread");
    expect(st.active?.leg).toBe("kitchen");
    expect(st.active?.startedAt).toBe(kDone + 0.01);
    expect(st.relay!.waiter).not.toBeNull(); // waiter still on his leg
    expect(st.relay!.waiter?.plates[0]?.ticketId).toBe(1);
    expect(st.arrivals).toHaveLength(0); // the room leg hasn't landed yet
  });

  it("the waiter sets down exactly once — never reappended while he walks back", () => {
    let st = relay();
    st = enqueueDelivery(st, createCourseDispatch(7, 30, 13, GUESTS[1], [plate(1)]));
    st = advanceDelivery(st, 30 + setDownAfter(st.active!) + 0.41);
    const w = st.relay!.waiter!;
    const landed = w.startedAt! + setDownAfter(w);
    st = advanceDelivery(st, landed);
    expect(st.arrivals).toHaveLength(1);
    expect(st.arrivals[0].trip.id).toBe(w.id);
    expect(st.arrivals[0].at).toBeCloseTo(landed);
    // through the return walk and beyond: still exactly one arrival
    for (let now = landed; now <= w.startedAt! + tripDuration(w) + 1; now += 0.1) {
      st = advanceDelivery(st, now);
      expect(st.arrivals).toHaveLength(1);
    }
    expect(st.relay!.waiter).toBeNull();
  });

  it("the single shelf slot is exclusive — queued dispatches cannot displace it", () => {
    let st = relay();
    // far-left first so the sweep-order matters visibly
    const t10 = { id: 20, table: 10, isCritic: false, kind: "walkin" };
    st = enqueueDelivery(st, createCourseDispatch(7, 30, 10, t10, [plate(1)]));
    st = enqueueDelivery(st, createCourseDispatch(8, 30, 13, GUESTS[1], [plate(2)]));
    st = enqueueDelivery(st, createCourseDispatch(9, 30, 14, GUESTS[2], [plate(3)]));
    st = enqueueDelivery(st, createCourseDispatch(10, 30, 11, { id: 21, table: 11, isCritic: false, kind: "walkin" }, [plate(4)]));
    const first = st.active!;
    const hand = 30 + setDownAfter(first);
    // mid-dwell: shelf holds the table-10 tray, all three wait behind it
    st = advanceDelivery(st, hand + 0.2);
    expect(st.relay!.shelf?.id).toBe(first.id);
    expect(st.pending.map((t) => t.courseId)).toEqual([8, 9, 10]);
    // while the shelf is occupied the kitchen runner is never re-armed
    expect(st.active?.id).toBe(first.id); // still on his return walk
    // drain: shelf empties to the waiter, then the next kitchen lift starts
    let blocked = false;
    for (
      let now = hand + 0.2;
      now < 120 && (st.pending.length || st.active || st.relay!.shelf || st.relay!.waiter);
      now += 0.1
    ) {
      st = advanceDelivery(st, now);
      // real backpressure: the kitchen leg is done, course 8 sits on the
      // shelf, and the queue still cannot lift while the waiter walks
      if (!st.active && st.relay!.shelf?.courseId === 8 && st.pending.length) {
        expect(st.relay!.waiter?.table).toBe(10); // the room leg still owns table 10
        expect(st.relay!.shelf.table).toBe(13); // course 8 waits on the shelf
        blocked = true;
      }
    }
    expect(blocked).toBe(true); // the shelf actually backpressured the queue
    expect(st.pending).toHaveLength(0);
    expect(st.arrivals.map((a) => a.trip.table)).toEqual([10, 13, 14, 11]); // FIFO
  });

  it("drains FIFO with .1 s ticks — linked five-plate course, bread, invalid recipient skipped", () => {
    let st = relay();
    const plates = Array.from({ length: 5 }, (_, i) => plate(10 + i));
    st = enqueueDelivery(st, createCourseDispatch(7, 30, 13, GUESTS[1], plates));
    st = enqueueDelivery(st, createBreadDispatch(8, 30, 10, GUESTS[0]));
    st = enqueueDelivery(st, createCourseDispatch(9, 30, 101, { id: -1, table: 101, isCritic: false, kind: "walkin" }, [plate(99)]));
    st = enqueueDelivery(st, createCourseDispatch(10, 30, 10, GUESTS[0], [plate(20)]));
    const seen = new Set<number>();
    const arrived: number[] = [];
    let n = 0;
    for (let now = 30; now < 300 && (st.active || st.pending.length || st.relay!.shelf || st.relay!.waiter); now += 0.1) {
      st = advanceDelivery(st, now);
      while (n < st.arrivals.length) {
        const a = st.arrivals[n++];
        arrived.push(a.trip.id);
        for (const p of a.trip.plates) {
          expect(seen.has(p.markSeed)).toBe(false); // no duplicate arrival
          seen.add(p.markSeed);
        }
      }
    }
    // linked course (2 trips) + bread + table-10 course; the bad guest's
    // trip was skipped and never arrived
    expect(arrived).toEqual([1, 2, 3, 5]);
    expect(arrived).not.toContain(4);
    expect(seen.size).toBe(6); // 5 linked plates + the last course plate
    expect(st.active).toBeNull();
    expect(st.relay!.shelf).toBeNull();
    expect(st.relay!.waiter).toBeNull();
  });

  it("sweeps both legs over all five seats — no door beat, full clearances, both finish at their own start", () => {
    const edgeLo = 1.66 * RELAY_BENCH_SCALE; // scaled counter edge, left
    const edgeHi = 3.6 - edgeLo;             // mirrored right edge
    const clearance = CARRY_ENVELOPE_M + CLEARANCE_MARGIN_M; // tray envelope + air
    for (let table = 10; table <= 14; table++) {
      const guest = { id: table, table, isCritic: false, kind: "couple" };
      let st = enqueueDelivery(
        relay(),
        createCourseDispatch(7, 30, table, guest, [plate(1)]),
      );
      const kitchen = st.active!;
      let waiter: Trip | null = null;
      for (let now = 30; now < 200; now += 0.05) {
        st = advanceDelivery(st, now);
        waiter = st.relay!.waiter ?? waiter;
        for (const leg of [st.active, st.relay!.waiter]) {
          if (!leg) continue;
          const s = sampleTrip(leg, now);
          expect(s.phase).not.toBe("door"); // relay legs never cross the door
          expect(s.missingSocket).toBe(false);
          if (leg.leg === "kitchen" && (s.phase === "carry" || s.phase === "return")) {
            // inside the scaled-counter gap: full envelope + margin to both edges
            expect(s.pos[0]).toBeGreaterThanOrEqual(edgeLo + clearance);
            expect(s.pos[0]).toBeLessThanOrEqual(edgeHi - clearance);
          }
          if (leg.leg === "room") {
            // every waiter sample — carries AND the walk back — keeps the
            // envelope off every seat and every table centre in the row
            for (let id = 10; id <= 14; id++) {
              const [x, z] = seatForTable(id)!;
              expect(Math.hypot(s.pos[0] - x, s.pos[2] - z)).toBeGreaterThanOrEqual(1.17 - 1e-9);
              expect(Math.hypot(s.pos[0] - x, s.pos[2] - z - 0.62)).toBeGreaterThanOrEqual(1.07 - 1e-9);
            }
          }
        }
        if (
          st.arrivals.length === 1 &&
          !st.active &&
          !st.relay!.waiter &&
          !st.relay!.shelf &&
          !st.pending.length
        )
          break;
      }
      expect(st.arrivals).toHaveLength(1);
      expect(st.arrivals[0].trip.id).toBe(kitchen.id);
      expect(waiter).not.toBeNull();
      // the kitchen leg ends back at the pass pickup; the waiter ends at
      // his aisle stand — each leg returns to its own start
      const kFin = sampleTrip(kitchen, kitchen.startedAt! + tripDuration(kitchen) + 0.01);
      expect(kFin.phase).toBe("return");
      expect(kFin.pos[0]).toBeCloseTo(RELAY_PICKUP[0], 5);
      expect(kFin.pos[2]).toBeCloseTo(RELAY_PICKUP[2], 5);
      const wFin = sampleTrip(waiter!, waiter!.startedAt! + tripDuration(waiter!) + 0.01);
      expect(wFin.phase).toBe("return");
      expect(wFin.pos[0]).toBeCloseTo(RELAY_WAITER[0], 5);
      expect(wFin.pos[2]).toBeCloseTo(RELAY_WAITER[2], 5);
    }
  });
});
