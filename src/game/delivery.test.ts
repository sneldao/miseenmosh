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
import { PICKUP_Z, ROOM_SHIFT, SEAT_ANCHORS, SERVICE_ROOM_SHIFT } from "../scene/restaurantLayout";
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
