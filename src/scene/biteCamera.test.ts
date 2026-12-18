import { describe, expect, it } from "vitest";
import { signatureBiteShot } from "./biteCamera";
import { SEAT_ANCHORS, tableTop } from "./restaurantLayout";

describe("signatureBiteShot", () => {
  it("opens on the exact table's plate, then moves to the diner", () => {
    const table = 13;
    const idx = table - 10;
    const top = tableTop(idx);
    const plate = signatureBiteShot(table, "DIMITRI", 0.2, 5.4)!;
    const bite = signatureBiteShot(table, "DIMITRI", 1.8, 5.4)!;
    expect(plate.key).toBe("plate");
    expect(plate.look[0]).toBeCloseTo(SEAT_ANCHORS[idx][0]);
    expect(plate.look[1]).toBeCloseTo(top[1] + 0.03);
    expect(plate.look[2]).toBeCloseTo(top[2]);
    expect(bite.key).toBe("bite");
    expect(bite.pos[0]).toBeGreaterThan(plate.pos[0]);
  });

  it("keeps the table verdict in a short fine tasting before cutting to Dimitri", () => {
    expect(signatureBiteShot(13, "DIMITRI", 2.7, 3.6)?.key).toBe("verdict");
    expect(signatureBiteShot(13, "DIMITRI", 3.2, 3.6)?.key).toBe("cook");
  });

  it("does not invent a kitchen reaction for another cook's plate", () => {
    expect(signatureBiteShot(13, "PETRA", 5.1, 5.4)?.key).toBe("verdict");
    expect(signatureBiteShot(4, "DIMITRI", 1, 5.4)).toBeNull();
  });
});
