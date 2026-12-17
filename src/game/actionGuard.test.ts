import { describe, expect, it } from "vitest";
import { panClickStation, resolveSauceAction, type GuardInput, type GuardTicket } from "./actionGuard";

const plating: GuardTicket = {
  id: 1, station: 1, state: "plating",
  condition: { sauce: "none" },
};
const heldSplit: GuardTicket = {
  id: 2, station: 1, state: "pass",
  condition: { sauce: "split" },
};

function input(over: Partial<GuardInput> = {}): GuardInput {
  return {
    held: null,
    sauce: { ticketId: 1, until: 12 },
    tickets: [plating],
    correction: null,
    serviceTime: 5,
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

describe("panClickStation", () => {
  it("a click on the splitting station's pan whisks instead of firing", () => {
    expect(panClickStation(1, input())).toEqual({ station: 1, whisk: true });
  });
  it("a click elsewhere does not whisk — the action is attributed to the interrupt's station, not the clicked one", () => {
    // clicking station 0 while station 1 splits: the whisk belongs to
    // station 1, so the caller's station check refuses it
    expect(panClickStation(0, input())).toEqual({ station: 1, whisk: true });
    expect(panClickStation(2, input({ sauce: null }))).toEqual({ station: 2, whisk: false });
  });
  it("while the correction runs, the pan click advertises nothing", () => {
    expect(panClickStation(1, input({ correction: { ticketId: 2 } }))).toEqual({ station: 1, whisk: false });
  });
});
