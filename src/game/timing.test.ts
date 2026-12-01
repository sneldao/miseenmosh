import { describe, expect, it } from "vitest";
import { advanceSimulation, SIM_STEP } from "./timing";

function runFrames(frameDelta: number, frames: number) {
  let accumulated = 0;
  let simulated = 0;
  let steps = 0;
  for (let i = 0; i < frames; i++) {
    accumulated = advanceSimulation(accumulated, frameDelta, (dt) => {
      expect(dt).toBe(SIM_STEP);
      simulated += dt;
      steps += 1;
    });
  }
  return { accumulated, simulated, steps };
}

describe("fixed-step simulation timing", () => {
  it("accumulates 60Hz frames into real elapsed time", () => {
    const run = runFrames(1 / 60, 60);
    expect(run.steps).toBe(10);
    expect(run.simulated).toBeCloseTo(1, 5);
  });

  it("accumulates 30Hz frames into real elapsed time", () => {
    const run = runFrames(1 / 30, 30);
    expect(run.steps).toBe(10);
    expect(run.simulated).toBeCloseTo(1, 5);
  });

  it("caps a long frame instead of spiralling through catch-up work", () => {
    const run = runFrames(1, 1);
    expect(run.steps).toBe(4);
    expect(run.simulated).toBeCloseTo(0.4, 5);
    expect(run.accumulated).toBeCloseTo(0, 5);
  });
});
