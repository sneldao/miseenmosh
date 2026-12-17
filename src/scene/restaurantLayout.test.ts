import { describe, expect, it } from "vitest";
import {
  CARRY_ENVELOPE_M,
  CLEARANCE_MARGIN_M,
  COMMIS_RUN,
  FRONT_AISLE_Z,
  PICKUP_Z,
  SERVICE_DOOR_X,
  SERVICE_DOOR_Z,
  COOK_Z,
  DINING_DADO_Z,
  GUEST_REACH_Z,
  HATCH_Z,
  LINE_PLATE_Z,
  PASS_COUNTER_Z,
  PORTER_RUN,
  SEAT_ANCHORS,
  SEAT_ENVELOPE_M,
  STANCE_VIEWS,
  STATION_ANCHORS,
  WAITER_LANE_Z,
  WALKER_FRONT_M,
  WALKER_HALF_DEPTH_M,
} from "./restaurantLayout";
import { LIVING_PASS } from "./livingPass";
import {
  createCourseDispatch,
  seatForTable,
  enqueueDelivery,
  emptyDelivery,
  sampleTrip,
  tripDuration,
  carrySpeed,
} from "../game/delivery";
import { LINE_SHIFT, PASS_Z, STATION_X } from "./artDirection";

describe("restaurantLayout", () => {
  it("resolves the line's parent transform exactly once", () => {
    expect(COOK_Z).toBeCloseTo(-3.62 + LINE_SHIFT);
    expect(LINE_PLATE_Z).toBeCloseTo(-3.0 + LINE_SHIFT);
    expect(PASS_COUNTER_Z).toBe(PASS_Z);
    // station anchors sit on STATION_X at the resolved cook z
    STATION_ANCHORS.forEach((a, i) => {
      expect(a[0]).toBe(STATION_X[i]);
      expect(a[2]).toBeCloseTo(COOK_Z);
    });
    // stations are 3.6 m apart, centre cook at x 0
    expect(STATION_ANCHORS[1][0]).toBe(0);
    expect(STATION_ANCHORS[2][0] - STATION_ANCHORS[0][0]).toBeCloseTo(7.2);
  });

  it("the sauce stance frames the centre cook, not the left station", () => {
    const sauce = STANCE_VIEWS.sauce;
    // look target is the centre station's pan, not the left station
    expect(sauce.look[0]).toBeCloseTo(STATION_X[1]);
    expect(sauce.look[0]).not.toBeCloseTo(STATION_X[0]);
    expect(sauce.look[2]).toBeCloseTo(COOK_Z);
    // and the first-person body stands off the pass toward the centre
    const eyeX = 0 + sauce.body[0];
    expect(Math.abs(eyeX - STATION_X[1])).toBeLessThan(Math.abs(eyeX - STATION_X[0]));
  });

  it("waiter lane keeps documented air on both sides of the walk", () => {
    // wall side: rear edge of the stride vs the dado rail
    const wallAir = Math.abs(WAITER_LANE_Z - WALKER_HALF_DEPTH_M - DINING_DADO_Z);
    // guest side: front of the walker vs the deepest leaning diner
    const guestAir = Math.abs(WAITER_LANE_Z + WALKER_FRONT_M - GUEST_REACH_Z);
    expect(wallAir).toBeGreaterThanOrEqual(CLEARANCE_MARGIN_M);
    expect(guestAir).toBeGreaterThanOrEqual(CLEARANCE_MARGIN_M);
  });

  it("sweeps the carry envelope past every seat in both travel directions", () => {
    // the waiter serves at each seat x, walking the lane in both directions
    for (const [sx, sz] of SEAT_ANCHORS) {
      for (const dir of [1, -1]) {
        // nearest approach of the lane line (z = WAITER_LANE_Z) to the seat,
        // at the serve dwell the walker steps toward the table: model the
        // step as the walker front reaching WAITER_LANE_Z + WALKER_FRONT_M
        const dz = Math.abs(WAITER_LANE_Z + WALKER_FRONT_M * dir - sz);
        // full envelope arithmetic: the walker's .45 radius against the
        // seated .62, with the .10 m air margin required on top
        const clearance = dz - SEAT_ENVELOPE_M - CARRY_ENVELOPE_M;
        expect(clearance).toBeGreaterThanOrEqual(CLEARANCE_MARGIN_M);
        expect(sx).toBeGreaterThanOrEqual(SEAT_ANCHORS[0][0]);
      }
    }
  });

  it(
    "the door route sweeps every seat, clears bodies and counters, crosses twice",
    () => {
      const guest = { id: 1, table: 10, isCritic: false, kind: "walkin" as const };
      // station counter boxes (world): STATION_X±1.65, z -2.2..-1.0
      const counters = [-3.6, 0, 3.6].map((cx) => ({
        x0: cx - 1.65,
        x1: cx + 1.65,
        z0: -2.2,
        z1: -1.0,
      }));
      for (let seat = 0; seat < SEAT_ANCHORS.length; seat += 1) {
        const table = 10 + seat;
        const dispatch = createCourseDispatch(
          1, 100, table, { ...guest, table },
          [
            {
              ticketId: table * 10 + 1,
              cookName: "DIMITRI",
              dish: "Lamb sauce (missing)",
              quality: 88,
              condition: {
                technique: "right",
                structure: "intact",
                temperature: "hot",
                plating: "composed",
                recipeFinish: "classic",
                sauce: "smooth",
              },
            },
          ],
        );
        const st = enqueueDelivery(emptyDelivery(), dispatch);
        const trip = st.active!;
        const end = tripDuration(trip);
        const phases = new Set<string>();
        let doorOut = 0;
        let doorBack = 0;
        let closest = Infinity;
        // distance to the actual simulated table centre: the seat anchor
        // plus the .62 m table offset — not the rendered world top
        const [tx, sz] = seatForTable(table)!;
        const tz = sz + 0.62;
        for (let t = 0; t <= end + 0.05; t += 0.05) {
          const s = sampleTrip(trip, trip.at + t);
          phases.add(s.phase);
          const [x, y, z] = s.pos;
          expect(Number.isFinite(x)).toBe(true);
          expect(y).toBeGreaterThanOrEqual(-0.01);
          expect(z).toBeLessThanOrEqual(-PICKUP_Z + 0.02); // never behind the pass
          // counter edges: the runner body (r .45) never enters a station box
          for (const c of counters) {
            const inside =
              x > c.x0 - CARRY_ENVELOPE_M &&
              x < c.x1 + CARRY_ENVELOPE_M &&
              z > c.z0 - CARRY_ENVELOPE_M &&
              z < c.z1 + CARRY_ENVELOPE_M;
            expect(inside).toBe(false);
          }
          // seated diners: .45 carry envelope vs BOTH the .62 diner body at
          // the seat anchor AND the .52 table centre .62 m in front of it,
          // plus .10 air — the approach point itself must keep it (the
          // runner stops short of the cloth, not beside it)
          for (let t2 = 10; t2 <= 14; t2++) {
            const seat2 = seatForTable(t2);
            if (!seat2) continue;
            expect(Math.hypot(x - seat2[0], z - seat2[1])).toBeGreaterThanOrEqual(
              CARRY_ENVELOPE_M + 0.62 + CLEARANCE_MARGIN_M - 1e-9,
            );
            expect(Math.hypot(x - seat2[0], z - seat2[1] - 0.62)).toBeGreaterThanOrEqual(
              CARRY_ENVELOPE_M + 0.52 + CLEARANCE_MARGIN_M - 1e-9,
            );
          }
          // the open door line at SERVICE_DOOR_Z: every sample crossing it
          // must sit inside the jamb's open span with body + air to spare
          if (Math.abs(z - SERVICE_DOOR_Z) < 0.2) {
            expect(Math.abs(x - SERVICE_DOOR_X) + CARRY_ENVELOPE_M + CLEARANCE_MARGIN_M).toBeLessThanOrEqual(0.8);
            if (s.phase === "return") doorBack += 1;
            else doorOut += 1;
          }
          closest = Math.min(closest, Math.hypot(x - tx, z - tz));
        }
        // every phase does real time — the whole journey, nothing skipped
        for (const ph of ["lift", "carry", "door", "place", "release", "return"])
          expect(phases.has(ph)).toBe(true);
        expect(doorOut).toBeGreaterThan(0); // outbound crossing
        expect(doorBack).toBeGreaterThan(0); // the return leg crosses again
        // ends beside the table, at arm's length
        expect(closest).toBeLessThan(1.7);
        expect(closest).toBeGreaterThan(CARRY_ENVELOPE_M);
        // brisk service: the carry is a genuinely quick leg
        expect(end).toBeLessThan(30 + SEAT_ANCHORS.length / carrySpeed);
      }
    },
  );

  it("runner lanes: standby behind the line, lift at the pass, out through the hatch", () => {
    for (const run of [COMMIS_RUN, PORTER_RUN]) {
      // standby/idle is behind the cooks, in the back-of-house strip
      expect(run.lane.idle).toBeLessThan(COOK_Z);
      expect(run.lane.toPickup).toBeLessThan(COOK_Z);
      expect(run.lane.back).toBeLessThan(COOK_Z);
      // the through leg crosses the hatch: between the line and the pass,
      // on the way out to the dining room (all depths are world z)
      expect(run.lane.through).toBeCloseTo(HATCH_Z);
      expect(HATCH_Z).toBeGreaterThan(COOK_Z);
      expect(HATCH_Z).toBeLessThan(PASS_COUNTER_Z);
      expect(HATCH_Z).toBeGreaterThan(WAITER_LANE_Z);
      // lift steps forward to the pass, between hatch and counter
      expect(run.lane.lift).toBeGreaterThan(HATCH_Z);
      expect(run.lane.lift).toBeLessThan(PASS_COUNTER_Z);
      // the kitchen aisle between line and pass fits two carry envelopes
      // (out and back) plus the documented margin
      const aisle = PASS_COUNTER_Z - COOK_Z;
      expect(2 * CARRY_ENVELOPE_M + CLEARANCE_MARGIN_M).toBeLessThanOrEqual(aisle);
    }
    // the two runners never share a lane side: commis right, porter left
    expect(COMMIS_RUN.pickupX).toBeGreaterThan(0);
    expect(PORTER_RUN.pickupX).toBeLessThan(0);
    expect(COMMIS_RUN.exitX).toBeGreaterThan(0);
    expect(PORTER_RUN.exitX).toBeLessThan(0);
  });
});
