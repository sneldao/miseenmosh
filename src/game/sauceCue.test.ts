import { describe, expect, it } from "vitest";
import {
  SAUCE_CUE_HOLD_SECONDS,
  cueAtStation,
  selectSauceCue,
  type SauceCueInput,
  type SauceCueTicket,
} from "./sauceCue";

const LAMB: SauceCueTicket = {
  id: 1,
  dish: "Lamb sauce (missing)",
  table: 13,
  station: 1,
  state: "plating",
  sauce: null,
  lesson: "first-sauce",
};

function input(over: Partial<SauceCueInput> = {}): SauceCueInput {
  return {
    sauce: null,
    tickets: [LAMB],
    serviceTime: 5,
    night: 2,
    regularsTable: 13,
    lastCue: null,
    ...over,
  };
}

describe("selectSauceCue", () => {
  it("prefers the live interrupt's plating ticket as a warn cue", () => {
    const cue = selectSauceCue(input({ sauce: { ticketId: 1, until: 12 }, serviceTime: 5 }));
    expect(cue).toMatchObject({
      ticketId: 1, station: 1, phase: "warn", until: 12, hero: true,
    });
  });

  it("binds the hero treatment only to Night 2's lesson ticket at the regulars' actual table", () => {
    // wrong table (not the regulars') — same dish, same lesson, no hero
    const wrongTable = selectSauceCue(
      input({ sauce: { ticketId: 1, until: 12 }, tickets: [{ ...LAMB, table: 10 }] }),
    );
    expect(wrongTable?.hero).toBe(false);
    // right table but another night
    const otherNight = selectSauceCue(
      input({ sauce: { ticketId: 1, until: 12 }, night: 3 }),
    );
    expect(otherNight?.hero).toBe(false);
    // right night and table, but a different lesson ticket
    const otherLesson = selectSauceCue(
      input({
        sauce: { ticketId: 1, until: 12 },
        tickets: [{ ...LAMB, lesson: undefined }],
      }),
    );
    expect(otherLesson?.hero).toBe(false);
  });

  it("marks the cue split once the warn window has expired", () => {
    const cue = selectSauceCue(input({ sauce: { ticketId: 1, until: 7 }, serviceTime: 7.2 }));
    expect(cue?.phase).toBe("split");
  });

  it("ignores a stale interrupt whose ticket is gone, then falls to the retained stamp", () => {
    const stamp = {
      ticketId: 1, station: 1, dish: LAMB.dish, table: 13, lesson: "first-sauce",
      phase: "split" as const, at: 8,
    };
    const cue = selectSauceCue(input({
      sauce: { ticketId: 1, until: 7 }, tickets: [], serviceTime: 8.5, lastCue: stamp,
    }));
    expect(cue).toMatchObject({ ticketId: 1, phase: "split", hero: true });
  });

  it("expires the retained stamp after the hold, across ticket removal", () => {
    const stamp = {
      ticketId: 1, station: 1, dish: LAMB.dish, table: 13, phase: "split" as const, at: 8,
    };
    expect(selectSauceCue(input({ tickets: [], serviceTime: 8 + SAUCE_CUE_HOLD_SECONDS, lastCue: stamp }))).toBeTruthy();
    expect(selectSauceCue(input({ tickets: [], serviceTime: 8 + SAUCE_CUE_HOLD_SECONDS + 0.1, lastCue: stamp }))).toBeNull();
  });

  it("reads a resolved outcome off a live ready/held ticket (split before saved)", () => {
    const split = selectSauceCue(input({ tickets: [{ ...LAMB, state: "ready", sauce: "split" }] }));
    expect(split?.phase).toBe("split");
    const saved = selectSauceCue(input({ tickets: [{ ...LAMB, state: "pass", sauce: "saved" }] }));
    expect(saved?.phase).toBe("saved");
  });

  it("keys by station: a split at another station is not Dimitri's pot", () => {
    const other = selectSauceCue(input({
      tickets: [{ ...LAMB, id: 9, station: 0, state: "ready", sauce: "split", lesson: undefined }],
    }));
    expect(other?.station).toBe(0);
    expect(cueAtStation(other, 1)).toBe(false);
    expect(cueAtStation(other, 0)).toBe(true);
  });

  it("the judged condition beats the legacy flag: split is real, smooth resolves", () => {
    // condition.split without the legacy flag still animates
    const byCondition = selectSauceCue(input({
      tickets: [{ ...LAMB, state: "ready", sauce: null, condition: { sauce: "split" } }],
    }));
    expect(byCondition?.phase).toBe("split");
    // a legacy split resolved to smooth by the correction reads saved
    const resolved = selectSauceCue(input({
      tickets: [{ ...LAMB, state: "pass", sauce: "split", condition: { sauce: "smooth" } }],
    }));
    expect(resolved?.phase).toBe("saved");
  });

  it("ignores done and rail tickets, prefers plating then ready then pass", () => {
    const gone: SauceCueTicket = { ...LAMB, state: "done", sauce: "split" };
    const railed: SauceCueTicket = { ...LAMB, id: 5, state: "rail", sauce: "split" };
    expect(selectSauceCue(input({ tickets: [gone, railed] }))).toBeNull();
    const heldSaved: SauceCueTicket = { ...LAMB, id: 6, state: "pass", sauce: "saved" };
    const readySplit: SauceCueTicket = { ...LAMB, id: 7, state: "ready", sauce: "split" };
    const cue = selectSauceCue(input({ tickets: [heldSaved, readySplit] }));
    expect(cue).toMatchObject({ ticketId: 7, phase: "split" });
  });

  it("station scope: another job's old stamp never overlays a fresh plating job", () => {
    const stamp = {
      ticketId: 1, station: 1, dish: LAMB.dish, table: 13, phase: "split" as const, at: 8,
    };
    const fresh: SauceCueTicket = { ...LAMB, id: 9, state: "plating", sauce: null };
    // unscoped, the stamp still reads; scoped to station 1, the fresh job owns the pot
    expect(selectSauceCue(input({ tickets: [fresh], serviceTime: 8.5, lastCue: stamp }))).toBeTruthy();
    expect(
      selectSauceCue(input({ tickets: [fresh], serviceTime: 8.5, lastCue: stamp, station: 1 })),
    ).toBeNull();
  });

  it("station scope: a live interrupt at another station does not cue this pot", () => {
    const other: SauceCueTicket = { ...LAMB, id: 9, station: 0, state: "plating", lesson: undefined };
    // unscoped the warn reads; scoped to Dimitri's pot it does not exist
    expect(
      selectSauceCue(input({ sauce: { ticketId: 9, until: 12 }, tickets: [other] }))?.phase,
    ).toBe("warn");
    expect(
      selectSauceCue(input({ sauce: { ticketId: 9, until: 12 }, tickets: [other], station: 1 })),
    ).toBeNull();
  });

  it("station scope: a stale held split never outranks the current plating job", () => {
    const heldSplit: SauceCueTicket = { ...LAMB, id: 8, state: "pass", sauce: "split" };
    const freshJob: SauceCueTicket = { ...LAMB, id: 9, state: "plating", sauce: null };
    // the fresh plating job owns the pot — the old split cannot shout over it
    expect(
      selectSauceCue(input({ tickets: [heldSplit, freshJob], station: 1 })),
    ).toBeNull();
    // and when the current job is saved, the save wins over the older split
    const savedJob: SauceCueTicket = { ...freshJob, sauce: "saved" };
    expect(
      selectSauceCue(input({ tickets: [heldSplit, savedJob], station: 1 })),
    ).toMatchObject({ ticketId: 9, phase: "saved" });
    // the retained stamp at another station is also out of scope
    const stamp = {
      ticketId: 8, station: 0, dish: LAMB.dish, table: 13,
      phase: "split" as const, at: 8,
    };
    expect(
      selectSauceCue(input({ tickets: [], serviceTime: 8.5, lastCue: stamp, station: 1 })),
    ).toBeNull();
  });

  it("the live cue carries the interrupt's own startedAt and deadline", () => {
    const cue = selectSauceCue(input({
      sauce: { ticketId: 1, until: 12, startedAt: 5 },
      serviceTime: 5,
    }));
    expect(cue).toMatchObject({ phase: "warn", until: 12, startedAt: 5 });
  });

  it("returns null when nothing is in trouble — no invented hazards", () => {
    expect(selectSauceCue(input({ tickets: [{ ...LAMB, sauce: null }] }))).toBeNull();
    expect(selectSauceCue(input({ tickets: [] }))).toBeNull();
  });

  it("does not treat an unrelated plating dish as broken without a sauce outcome", () => {
    const risotto: SauceCueTicket = {
      id: 2, dish: "Risotto (stood up)", table: 10, station: 1, state: "plating", sauce: null,
    };
    expect(selectSauceCue(input({ tickets: [risotto] }))).toBeNull();
  });
});

describe("splitLevel", () => {
  it("ramps with the closing warn window, is 1 when split, 0 when saved or absent", async () => {
    const { splitLevel } = await import("./sauceCue");
    const warn = (until: number, startedAt?: number) =>
      selectSauceCue(input({ sauce: { ticketId: 1, until, startedAt }, serviceTime: 5 }));
    expect(splitLevel(null, 5)).toBe(0);
    expect(splitLevel(warn(12), 5)).toBeCloseTo((1 - 7 / 7) * 0.85); // full window left -> 0
    expect(splitLevel(warn(6), 5)).toBeCloseTo((1 - 1 / 7) * 0.85); // 1s left -> near full
    // a stamped startedAt makes the window exact: a 4 s gentle ramp is
    // nearly done with 1 s left, not 6/7 of the way like a 7 s window
    expect(splitLevel(warn(9, 5), 8)).toBeCloseTo((1 - 1 / 4) * 0.85);
    // an extended deadline still measures from the original start
    expect(splitLevel(warn(16, 5), 5)).toBeCloseTo((1 - 11 / 11) * 0.85);
    const split = selectSauceCue(input({ sauce: { ticketId: 1, until: 7 }, serviceTime: 7.2 }));
    expect(splitLevel(split, 7.2)).toBe(1);
    const saved = selectSauceCue(input({ tickets: [{ ...LAMB, state: "pass", sauce: "saved" }] }));
    expect(splitLevel(saved, 9)).toBe(0);
  });
});
