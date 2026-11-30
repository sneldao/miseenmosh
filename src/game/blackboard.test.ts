import { describe, it, expect } from "vitest";
import { buildBoard, nextWalkoutState, debugNodeFor } from "./blackboard";

describe("blackboard", () => {
  it("counts tickets per station and names the critic fact", () => {
    const b = buildBoard({
      tickets: [
        { station: 0, state: "rail" },
        { station: 0, state: "plating" },
        { station: 1, state: "done" },
      ],
      sauce: null,
      runner: null,
      guests: [{ isCritic: true, table: 12, tellKind: "notebook" }],
      serviceTime: 42,
    });
    expect(b.ticketsByStation).toEqual([2, 0, 0]);
    expect(b.criticTell).toBe(true);
    expect(b.criticTable).toBe(12);
  });

  it("walks steady -> strained -> at-risk -> walked, praise pulls back", () => {
    expect(nextWalkoutState("steady", "scream")).toBe("strained");
    expect(nextWalkoutState("strained", "scream")).toBe("at-risk");
    expect(nextWalkoutState("at-risk", "praise")).toBe("strained");
    expect(nextWalkoutState("strained", "praise")).toBe("steady");
    expect(nextWalkoutState("at-risk", "fire")).toBe("walked");
    expect(nextWalkoutState("walked", "praise")).toBe("walked");
  });

  it("names the live BT branch", () => {
    expect(
      debugNodeFor({
        walkedOut: false,
        burning: true,
        morale: 90,
        overloadT: 0,
        grudge: null,
        spikes: { anger: 0, panic: 0, strain: 0 },
      }),
    ).toContain("burning");
  });
});
