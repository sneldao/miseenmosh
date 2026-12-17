import { describe, expect, it } from "vitest";
import { resolveSauceAction, stationAction, type GuardInput, type GuardTicket } from "./actionGuard";

const plating: GuardTicket = {
  id: 1, station: 1, state: "plating",
  condition: { sauce: "none" },
};
const heldSplit: GuardTicket = {
  id: 2, station: 1, state: "pass",
  condition: { sauce: "split" },
};

function input(
  over: Partial<GuardInput & { burning: boolean }> = {},
): GuardInput & { burning: boolean } {
  return {
    held: null,
    sauce: { ticketId: 1, until: 12 },
    tickets: [plating],
    correction: null,
    serviceTime: 5,
    burning: false,
    ...over,
  };
}

describe("resolveSauceAction", () => {
  it("whisks the live interrupt's plating ticket (the last valid tick still saves)", () => {
    expect(resolveSauceAction(input({ serviceTime: 11.9 }))).toEqual({ verb: "whisk", ticketId: 1 });
  });

  it("returns null once the window has expired — expiry is not a rescue", () => {
    expect(resolveSauceAction(input({ serviceTime: 12 }))).toBeNull();
    expect(resolveSauceAction(input({ sauce: null }))).toBeNull();
  });

  it("returns null when the interrupt's ticket is no longer plating (early fire / plated)", () => {
    expect(resolveSauceAction(input({ tickets: [{ ...plating, state: "ready" }] }))).toBeNull();
    expect(resolveSauceAction(input({ tickets: [] }))).toBeNull();
  });

  it("a held split owns the key: correctPlate wins over a live interrupt elsewhere", () => {
    const other: GuardTicket = { ...plating, id: 9, station: 0 };
    const r = resolveSauceAction(input({ held: heldSplit, tickets: [plating, other], sauce: { ticketId: 9, until: 12 } }));
    expect(r).toEqual({ verb: "correctPlate", ticketId: 2 });
  });

  it("a running correction owns the hands — nothing is advertised", () => {
    expect(resolveSauceAction(input({ correction: { ticketId: 2 } }))).toBeNull();
    expect(resolveSauceAction(input({ held: heldSplit, correction: { ticketId: 2 } }))).toBeNull();
  });

  it("a held plate that is not split does not block the whisk", () => {
    const heldOk: GuardTicket = { ...heldSplit, condition: { ...heldSplit.condition!, sauce: "smooth" } };
    expect(resolveSauceAction(input({ held: heldOk }))).toEqual({ verb: "whisk", ticketId: 1 });
  });
});

describe("stationAction", () => {
  it("a click on the splitting station's pan whisks instead of firing", () => {
    expect(stationAction(1, input({ burning: false }))).toBe("whisk");
  });
  it("a click on the wrong station does not whisk — the interrupt stays attributed to its own pan", () => {
    // station 0 has nothing live: the click is inert, not a rescue
    expect(stationAction(0, input({ burning: false }))).toBe("station");
    // station 2's own ready plate still collects — the whisk elsewhere
    // doesn't cancel an honest click
    const ready: GuardTicket = { ...plating, id: 7, station: 2, state: "ready" };
    expect(stationAction(2, input({ tickets: [plating, ready], burning: false }))).toBe("ready");
    expect(stationAction(2, input({ sauce: null, tickets: [ready], burning: false }))).toBe("ready");
  });
  it("smother beats everything — a real fire answers first", () => {
    expect(stationAction(1, input({ burning: true }))).toBe("fire");
  });
  it("while the correction runs, the pan advertises nothing", () => {
    expect(stationAction(1, input({ correction: { ticketId: 2 }, burning: false }))).toBe("station");
  });
  it("a held split owns its own station; another live pan fires nothing while held", () => {
    const r = stationAction(1, input({ held: heldSplit, tickets: [plating], burning: false }));
    expect(r).toBe("correct");
    // clicking a different station's live pan while the split is held: the
    // verb is the correction, not a fire on that pan
    expect(stationAction(0, input({ held: heldSplit, tickets: [plating], burning: false }))).toBe("station");
  });
  it("ordinary collect and fire when nothing is splitting", () => {
    const ready: GuardTicket = { ...plating, id: 7, station: 2, state: "ready" };
    expect(stationAction(2, input({ sauce: null, tickets: [ready], burning: false }))).toBe("ready");
    expect(stationAction(1, input({ sauce: null, burning: false }))).toBe("cooking");
    expect(stationAction(0, input({ sauce: null, tickets: [], burning: false }))).toBe("station");
  });
  it("never whisks after the deadline", () => {
    expect(stationAction(1, input({ serviceTime: 12, burning: false }))).toBe("cooking");
  });
});
