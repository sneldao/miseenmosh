import { describe, expect, it } from "vitest";
import {
  createBreadDispatch,
  createCourseDispatch,
  createDeliveryQueue,
  crossingSlotAt,
  MAX_PLATES_PER_TRIP,
  markSeedFor,
  resolveRecipient,
  sampleTrip,
  seatForTable,
  toLastDelivery,
  TRIP_CARRY_SPEED,
  type DispatchGuest,
  type JudgedPlate,
  type Trip,
} from "./delivery";
import type { DishCondition } from "./culinary";
import { HATCH_Z, SEAT_ANCHORS } from "../scene/restaurantLayout";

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
    const q = createDeliveryQueue();
    const plates = Array.from({ length: 9 }, (_, i) => plate(10 + i));
    const d = createCourseDispatch(7, 30, 13, GUESTS[1], plates);
    const trips = q.enqueue(d);
    expect(trips.length).toBe(Math.ceil(9 / MAX_PLATES_PER_TRIP));
    expect(trips.every((t) => t.courseId === 7)).toBe(true);
    expect(trips.every((t) => t.plates.length <= MAX_PLATES_PER_TRIP)).toBe(true);
    expect(trips.flatMap((t) => t.plates.map((p) => p.ticketId))).toEqual(
      plates.map((p) => p.ticketId),
    );
  });

  it("latches the active payload until set-down and serves FIFO", () => {
    const q = createDeliveryQueue();
    q.enqueue(createCourseDispatch(7, 30, 13, GUESTS[1], [plate(1)]));
    q.enqueue(createBreadDispatch(8, 31, 10, GUESTS[0]));
    expect(q.active?.courseId).toBe(7);
    // set-down of a stale trip id is refused
    expect(q.setDown(999)).toBeNull();
    expect(q.active?.courseId).toBe(7);
    expect(q.setDown(q.active!.id)?.courseId).toBe(8); // pops the bread trip
    expect(q.setDown(q.active!.id)).toBeNull(); // queue drained
    expect(q.active).toBeNull();
    // clear is for service reset / exit / reload only
    q.enqueue(createCourseDispatch(9, 40, 14, GUESTS[2], [plate(3)]));
    q.clear();
    expect(q.pending).toHaveLength(0);
    expect(q.active).toBeNull();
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
    expect(sampleTrip(trip, at).phase).toBe("lift");
    expect(sampleTrip(trip, at + 0.3).phase).toBe("lift");
    const toHatch = Math.hypot(0 - 1.0, HATCH_Z - -0.55);
    expect(sampleTrip(trip, at + 0.6 + toHatch / TRIP_CARRY_SPEED - 0.1).phase).toBe("carry");
    expect(sampleTrip(trip, at + 0.6 + toHatch / TRIP_CARRY_SPEED + 0.01).phase).toBe("door");
    // far future: place/release, then return ends back at the pickup
    const far = sampleTrip(trip, at + 600);
    expect(far.phase).toBe("return");
    expect(far.progress).toBe(1);
    expect(far.pos[0]).toBeCloseTo(1.0, 1);
    expect(far.pos[2]).toBeCloseTo(-0.55, 1);
    // mid-run somewhere between hatch and table
    const mid = sampleTrip(trip, at + 0.6 + 3 / TRIP_CARRY_SPEED);
    expect(["carry", "door"]).toContain(mid.phase);
    expect(mid.destination).toMatchObject({ table: 13, guestId: 3 });
    expect(mid.destination.seat).toEqual(seatForTable(13));
    expect(mid.missingSocket).toBe(false);
  });

  it("a missing socket (table with no seat anchor) fails loudly, no teleport", () => {
    const bad: Trip = { ...trip, table: 101 };
    const s = sampleTrip(bad, trip.at + 5);
    expect(s.missingSocket).toBe(true);
    expect(s.pos).toEqual([1.0, 0, -0.55]); // stays at pickup
  });

  it("seat anchors cover tables 10..14 and refuse anything else", () => {
    for (let t = 10; t <= 14; t++) expect(seatForTable(t)).toEqual(SEAT_ANCHORS[t - 10]);
    expect(seatForTable(9)).toBeNull();
    expect(seatForTable(15)).toBeNull();
    expect(seatForTable(101)).toBeNull();
  });

  it("reserves distinct hatch crossing slots for queued trips", () => {
    const q = createDeliveryQueue();
    const a = q.enqueue(createCourseDispatch(7, 30, 13, GUESTS[1], [plate(1)]))[0];
    const b = q.enqueue(createCourseDispatch(8, 30, 10, GUESTS[0], [plate(2)]))[0];
    const sa = crossingSlotAt(a, 0);
    const sb = crossingSlotAt(b, 1);
    expect(sb - sa).toBeGreaterThanOrEqual(1.2 - 1e-9);
  });

  it("throughput: a busy seeded service drains with every plate delivered exactly once", () => {
    const q = createDeliveryQueue();
    const dispatches = [10, 11, 12, 13, 14].map((table, i) =>
      createCourseDispatch(100 + i, 30 + i, table, GUESTS.find((g) => g.table === table) ?? GUESTS[0], [
        plate(100 + i),
        plate(200 + i),
        plate(300 + i),
        plate(400 + i),
        plate(500 + i),
      ]),
    );
    for (const d of dispatches) q.enqueue(d);
    const seen = new Set<number>();
    let guard = 0;
    while (q.active && guard++ < 100) {
      const t = q.active;
      for (const p of t.plates) {
        expect(seen.has(p.markSeed)).toBe(false); // no duplicate arrival
        seen.add(p.markSeed);
      }
      // sample the trip at its set-down moment: must have reached the table
      const s = sampleTrip(t, t.at + 0.6 + 1e9); // far future -> return complete
      expect(s.phase).toBe("return");
      q.setDown(t.id);
    }
    expect(seen.size).toBe(25); // 5 dispatches x 5 plates, none lost
    expect(q.pending).toHaveLength(0);
  });
});
