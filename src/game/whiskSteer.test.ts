import { describe, expect, it } from "vitest";
import { nudgeWhiskSteer, POOL_RADIUS, setWhiskSteer, whiskSteer } from "./whiskSteer";

describe("whiskSteer (LP2.4)", () => {
  it("accumulates pointer deltas in food space, clamped to the rim", () => {
    setWhiskSteer(null);
    expect(whiskSteer()).toBeNull();
    nudgeWhiskSteer(0.01, 0);
    nudgeWhiskSteer(0.01, 0.02);
    const s = whiskSteer()!;
    expect(s[0]).toBeCloseTo(0.02);
    expect(s[1]).toBeCloseTo(0.02);
    // a huge delta clamps to the pool radius, direction preserved
    nudgeWhiskSteer(10, 0);
    const c = whiskSteer()!;
    expect(Math.hypot(c[0], c[1])).toBeCloseTo(POOL_RADIUS);
  });

  it("release / lost capture returns control to the authored stroke", () => {
    nudgeWhiskSteer(0.01, 0.01);
    setWhiskSteer(null);
    expect(whiskSteer()).toBeNull();
  });
});
