import { describe, it, expect } from "vitest";
import { impulseAmp } from "./cameraImpulse";

describe("camera impulse", () => {
  it("rings then settles", () => {
    expect(impulseAmp(1000, 900, null)).toBeGreaterThan(0);
    expect(impulseAmp(2000, 900, null)).toBe(0);
    expect(impulseAmp(1000, null, null)).toBe(0);
  });

  it("scream hits harder than smash and they sum", () => {
    const s = impulseAmp(1000, 950, null);
    const m = impulseAmp(1000, null, 950);
    expect(s).toBeGreaterThan(m);
    expect(impulseAmp(1000, 950, 950)).toBeCloseTo(s + m);
  });
});
