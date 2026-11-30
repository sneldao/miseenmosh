import { describe, it, expect } from "vitest";
import { selectShot, shouldCut, type DirectorSnapshot } from "./cameraDirector";

const base: DirectorSnapshot = {
  phase: "service",
  firstPerson: false,
  paused: false,
  openingStep: null,
  inspecting: false,
  stance: "pass",
  criticTell: false,
  criticTable: null,
  brigadeEdge: false,
};

describe("cameraDirector priority stack", () => {
  it("defaults to the pass diorama", () => {
    expect(selectShot(base).name).toBe("pass");
  });

  it("never directs the first-person eye, pause, or non-service", () => {
    expect(selectShot({ ...base, firstPerson: true }).name).toBe("pass");
    expect(selectShot({ ...base, paused: true }).name).toBe("pass");
    expect(selectShot({ ...base, phase: "review" }).name).toBe("pass");
  });

  it("orders opening < inspect < brigade < critic", () => {
    expect(selectShot({ ...base, openingStep: "judge" }).name).toBe("opening");
    expect(
      selectShot({ ...base, openingStep: "judge", inspecting: true }).name,
    ).toBe("inspect");
    expect(
      selectShot({
        ...base,
        inspecting: true,
        brigadeEdge: true,
      }).name,
    ).toBe("brigade");
    expect(
      selectShot({
        ...base,
        inspecting: true,
        brigadeEdge: true,
        criticTell: true,
      }).name,
    ).toBe("critic");
  });

  it("frames the critic table left-to-right", () => {
    const left = selectShot({ ...base, criticTell: true, criticTable: 10 });
    const right = selectShot({ ...base, criticTell: true, criticTable: 14 });
    expect(left.look[0]).toBeLessThan(right.look[0]);
    expect(left.fov).toBe(38);
  });

  it("keeps player stance until a higher beat arrives", () => {
    expect(selectShot({ ...base, stance: "sauce" }).name).toBe("stance");
    expect(
      selectShot({ ...base, stance: "sauce", brigadeEdge: true }).name,
    ).toBe("brigade");
  });

  it("frames bounds, not the average", () => {
    const wide = selectShot({
      ...base,
      brigadeEdge: true,
      edgeStations: [0, 2],
    });
    const single = selectShot({
      ...base,
      brigadeEdge: true,
      edgeStations: [0],
    });
    expect(wide.look[0]).toBeCloseTo(0);
    expect(wide.fov).toBe(50);
    expect(wide.pos[2]).toBeGreaterThan(single.pos[2]);
  });

  it("tween split: fire cuts fast, critic glides slow", () => {
    const brigade = selectShot({ ...base, brigadeEdge: true });
    const critic = selectShot({ ...base, criticTell: true });
    const inspect = selectShot({ ...base, inspecting: true });
    expect(brigade.tween).toBeGreaterThan(critic.tween);
    expect(inspect.tween).toBeGreaterThan(critic.tween);
    expect(critic.tween).toBeCloseTo(1.6);
  });

  it("holds small steps to stop flicker, but big beats cut", () => {
    const pass = selectShot(base);
    const brigade = selectShot({ ...base, brigadeEdge: true });
    // fire/EDGE is urgent: +40 cuts immediately
    expect(shouldCut(pass, brigade, 0.5)).toBe(true);
    const inspect = selectShot({ ...base, inspecting: true });
    // critic over brigade is +10: holds for HOLD_SECONDS, then cuts
    const critic = selectShot({ ...base, criticTell: true });
    expect(shouldCut(brigade, critic, 0.1)).toBe(false);
    expect(shouldCut(brigade, critic, 2.5)).toBe(true);
    // same shot never re-cuts
    expect(shouldCut(inspect, inspect, 5)).toBe(false);
  });
});
