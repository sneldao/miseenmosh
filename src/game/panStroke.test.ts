import { describe, expect, it } from "vitest";
import { STIR_ARC, stirStep, type Stir } from "./panStroke";

const circle = (steps: number, dir: 1 | -1, r = 0.08, cx = 0, cz = 0) => {
  let s: Stir = { x: cx + r, z: cz, arc: 0 };
  let prev = { x: s.x, z: s.z };
  for (let i = 0; i < steps; i++) {
    const a = ((i + 1) / steps) * Math.PI * 2 * dir;
    const next = { x: cx + r * Math.cos(a), z: cz + r * Math.sin(a) };
    s = stirStep(s, next.x - prev.x, next.z - prev.z);
    prev = next;
  }
  return s;
};

describe("stirStep", () => {
  it("a full clockwise sweep crosses the arc threshold once", () => {
    const s = circle(48, 1);
    expect(Math.abs(s.arc)).toBeGreaterThanOrEqual(STIR_ARC);
    expect(s.arc).toBeGreaterThan(0);
  });

  it("a full counter-clockwise sweep crosses it the other way", () => {
    const s = circle(48, -1);
    expect(s.arc).toBeLessThanOrEqual(-STIR_ARC);
  });

  it("jitter and reversal do not accumulate enough arc", () => {
    let s: Stir = { x: 0.08, z: 0, arc: 0 };
    for (let i = 0; i < 60; i++) {
      const d = (i % 2 ? -1 : 1) * 0.008;
      s = stirStep(s, d, 0.004 * Math.sin(i));
    }
    expect(Math.abs(s.arc)).toBeLessThan(STIR_ARC);
  });

  it("a straight line through the centre never saves", () => {
    let s: Stir = { x: -0.1, z: 0, arc: 0 };
    for (let i = 0; i < 40; i++) s = stirStep(s, 0.005, 0);
    for (let i = 0; i < 40; i++) s = stirStep(s, -0.005, 0);
    expect(Math.abs(s.arc)).toBeLessThan(0.5);
  });

  it("clamps the cursor to the rim instead of wandering off", () => {
    let s: Stir = { x: 0, z: 0, arc: 0 };
    for (let i = 0; i < 10; i++) s = stirStep(s, 0.05, 0);
    expect(Math.hypot(s.x, s.z)).toBeLessThanOrEqual(0.122 + 1e-9);
  });

  it("ignores sub-scale jitter near the centre but still tracks a real sweep", () => {
    let s: Stir = { x: 0.004, z: 0, arc: 0 };
    for (let i = 0; i < 20; i++) s = stirStep(s, 0.003, 0.002 * (i % 2 ? 1 : -1));
    expect(Math.abs(s.arc)).toBeLessThan(0.4);
  });
});
