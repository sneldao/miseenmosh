import { describe, it, expect } from "vitest";
import { cookDuration, stationBarkBank } from "./stationTask";

describe("stationTask subtree", () => {
  it("at-risk cooks work 10% slower with identical rng", () => {
    const mkRng = () => {
      let n = 0.5;
      return () => n;
    };
    const base = {
      skill: 0.7,
      walkedOut: false,
      coverMultiplier: 1,
      adrenaline: false,
      recipeExtra: 0,
    };
    const steady = cookDuration({ ...base, rng: mkRng(), atRisk: false });
    const risk = cookDuration({ ...base, rng: mkRng(), atRisk: true });
    expect(risk).toBeCloseTo(steady * 1.1);
  });

  it("banks stay station-indexed", () => {
    expect(stationBarkBank("grudge", 0).length).toBeGreaterThan(0);
    expect(stationBarkBank("station", 9)).toEqual(
      stationBarkBank("station", 2),
    );
  });
});
