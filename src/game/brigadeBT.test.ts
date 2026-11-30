import { describe, it, expect } from "vitest";
import { stageOfCook, walkoutTree, type CookBlackboard } from "./brigadeBT";

const calm: CookBlackboard = {
  morale: 85,
  overloadT: 0,
  grudge: null,
  burning: false,
  trauma: 0,
  walkedOut: false,
  working: false,
  spikes: { anger: 0, panic: 0, strain: 0, relief: 0 },
};

describe("brigade behavior tree", () => {
  it("reads steady -> strained -> at-risk -> walked", () => {
    expect(stageOfCook(calm).stage).toBe("STEADY");
    expect(stageOfCook({ ...calm, morale: 60 }).stage).toBe("STRAINED");
    expect(stageOfCook({ ...calm, morale: 60, overloadT: 3 }).reason).toBe(
      "drowning tickets",
    );
    expect(stageOfCook({ ...calm, morale: 20 }).stage).toBe("AT_RISK");
    expect(stageOfCook({ ...calm, walkedOut: true }).stage).toBe("WALKED");
  });

  it("names the spike that caused it", () => {
    expect(
      stageOfCook({
        ...calm,
        spikes: { anger: 0.8, panic: 0, strain: 0, relief: 0 },
      }).reason,
    ).toBe("smashed plate");
    expect(
      stageOfCook({
        ...calm,
        spikes: { anger: 0, panic: 0, strain: 0.5, relief: 0 },
      }).stage,
    ).toBe("STRAINED");
  });

  it("burning always reads AT_RISK, even at full morale", () => {
    expect(stageOfCook({ ...calm, burning: true }).stage).toBe("AT_RISK");
    expect(walkoutTree.tick({ ...calm, burning: true })).toBe("success");
  });

  it("grudges keep a cook AT_RISK until the family meal", () => {
    expect(stageOfCook({ ...calm, grudge: "screamed at" }).reason).toContain(
      "grudge",
    );
  });
});
