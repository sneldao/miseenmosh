import { describe, expect, it } from "vitest";
import {
  MAX_STATED_REQUIREMENTS,
  commitGoal,
  creditGoal,
  goalFor,
  harmlessMismatch,
  statedRequirements,
  type GoalPin,
} from "./docketGoals";
import { dishProfile } from "./culinary";
import { sideOrderFor } from "./serviceScore";

describe("docketGoals", () => {
  it("states the house standard first and never more than three chips", () => {
    const reqs = statedRequirements({
      dish: "Beef Wellington",
      table: 101,
      requestMod: "FAST",
      night: 3,
      vow: "house",
    });
    expect(reqs.length).toBeLessThanOrEqual(MAX_STATED_REQUIREMENTS);
    expect(reqs[0]).toEqual({
      id: "standard",
      text: dishProfile("Beef Wellington").standard,
    });
    expect(reqs.map((r) => r.id)).toEqual(["standard", "request", "goal"]);
  });

  it("names the active request on the docket", () => {
    const fast = statedRequirements({
      dish: "Scallop, one",
      table: 4,
      requestMod: "FAST",
      night: 1,
    });
    expect(fast.find((r) => r.id === "request")?.text).toContain("FAST");
    expect(fast.find((r) => r.id === "request")?.text).toContain("30");
    const extra = statedRequirements({
      dish: "Scallop, one",
      table: 4,
      requestMod: "EXTRA CHAR",
      night: 1,
    });
    expect(extra.find((r) => r.id === "request")?.text).toContain("golden");
  });

  it("pulls only goals that touch this docket", () => {
    expect(goalFor({ dish: "Beef Wellington", table: 2, night: 3 })).toEqual({
      id: "side:n3_golden",
      label: sideOrderFor(3)!.text,
    });
    expect(goalFor({ dish: "Scallop, one", table: 2, night: 3 })).toBeNull();

    expect(
      goalFor({ dish: "Scallop, one", table: 2, requestMod: "FAST", night: 4 }),
    ).toEqual({ id: "side:n4_fast", label: sideOrderFor(4)!.text });

    expect(goalFor({ dish: "Scallop, one", table: 101, night: 7 })).toEqual({
      id: "side:n7_101",
      label: sideOrderFor(7)!.text,
    });
    expect(goalFor({ dish: "Scallop, one", table: 8, night: 7 })).toBeNull();

    // the house vow is about table 101 only
    expect(goalFor({ dish: "Scallop, one", table: 8, night: 9, vow: "house" })).toBeNull();
    expect(goalFor({ dish: "Scallop, one", table: 101, night: 9, vow: "house" })).toEqual({
      id: "vow:house",
      label: expect.stringContaining("101"),
    });
    // star and brigade vows touch every table
    expect(goalFor({ dish: "Scallop, one", table: 8, night: 9, vow: "star" })).toEqual({
      id: "vow:star",
      label: expect.stringContaining("inspector"),
    });
    expect(goalFor({ dish: "Scallop, one", table: 8, night: 9, vow: "brigade" })).toEqual({
      id: "vow:brigade",
      label: expect.stringContaining("walks out"),
    });
  });

  it("a side order on this docket outranks the vow in the chip", () => {
    const reqs = statedRequirements({
      dish: "Beef Wellington",
      table: 2,
      night: 3,
      vow: "star",
    });
    expect(reqs.find((r) => r.id === "goal")?.text).toBe(sideOrderFor(3)!.text);
  });

  it("commits once: a later action cannot re-pin the goal", () => {
    const first: GoalPin = {
      goalId: "side:n3_golden",
      label: sideOrderFor(3)!.text,
      ticketId: 12,
      table: 2,
      at: 40,
    };
    const pin = commitGoal(null, {
      kind: "serve",
      goal: { id: "side:n3_golden", label: sideOrderFor(3)!.text },
      ticketId: 12,
      table: 2,
      at: 40,
    });
    expect(pin).toEqual(first);
    const later = commitGoal(pin, {
      kind: "batch",
      goal: { id: "vow:star", label: "Vow: no walkouts, inspector clocked" },
      ticketId: 13,
      table: 5,
      at: 90,
    });
    expect(later).toBe(pin);
  });

  it("a plate with no goal leaves the pin alone; move101 can pin the house vow", () => {
    expect(
      commitGoal(null, {
        kind: "serve",
        goal: null,
        ticketId: 1,
        table: 3,
        at: 10,
      }),
    ).toBeNull();
    const moved = commitGoal(null, {
      kind: "move101",
      goal: { id: "vow:house", label: "Vow: table 101 turns twice" },
      table: 101,
      at: 55,
    });
    expect(moved).toEqual({
      goalId: "vow:house",
      label: "Vow: table 101 turns twice",
      table: 101,
      at: 55,
    });
    expect(commitGoal(moved, { kind: "refuse", goal: null, at: 60 })).toBe(moved);
  });

  it("credits a goal at most once, even through a batch", () => {
    const a = creditGoal([], "side:n3_golden");
    expect(a).toEqual({ credited: ["side:n3_golden"], newly: true });
    const b = creditGoal(a.credited, "side:n3_golden");
    expect(b.newly).toBe(false);
    expect(b.credited).toEqual(["side:n3_golden"]);
    const c = creditGoal(b.credited, "vow:brigade");
    expect(c.newly).toBe(true);
    expect(c.credited).toEqual(["side:n3_golden", "vow:brigade"]);
  });

  it("a mismatched plate adds one harmless named beat, never a penalty", () => {
    expect(
      harmlessMismatch(9, "side:n4_fast", "vow:star"),
    ).toBe("Table 9's plate answers the side order, not the vow.");
    expect(
      harmlessMismatch(9, "vow:star", "side:n4_fast"),
    ).toBe("Table 9's plate answers the vow, not the side order.");
    expect(harmlessMismatch(9, "vow:star", "vow:star")).toBeNull();
    expect(harmlessMismatch(9, null, "vow:star")).toBeNull();
    expect(harmlessMismatch(9, "vow:star", null)).toBeNull();
  });
});
