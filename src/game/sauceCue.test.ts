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
    const warn = (until: number) =>
      selectSauceCue(input({ sauce: { ticketId: 1, until }, serviceTime: 5 }));
    expect(splitLevel(null, 5)).toBe(0);
    expect(splitLevel(warn(12), 5)).toBeCloseTo((1 - 7 / 7) * 0.85); // full window left -> 0
    expect(splitLevel(warn(6), 5)).toBeCloseTo((1 - 1 / 7) * 0.85); // 1s left -> near full
    const split = selectSauceCue(input({ sauce: { ticketId: 1, until: 7 }, serviceTime: 7.2 }));
    expect(splitLevel(split, 7.2)).toBe(1);
    const saved = selectSauceCue(input({ tickets: [{ ...LAMB, state: "pass", sauce: "saved" }] }));
    expect(splitLevel(saved, 9)).toBe(0);
  });
});
