import { describe, expect, it } from "vitest";
import {
  CARRY_ENVELOPE_M,
  CLEARANCE_MARGIN_M,
  COMMIS_RUN,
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
        const clearance = dz - SEAT_ENVELOPE_M - CARRY_ENVELOPE_M * 0.5;
        expect(clearance).toBeGreaterThanOrEqual(CLEARANCE_MARGIN_M);
        expect(sx).toBeGreaterThanOrEqual(SEAT_ANCHORS[0][0]);
      }
    }
  });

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
