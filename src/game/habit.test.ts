import { describe, it, expect } from "vitest";
import {
  dayKeyFor,
  liveStreak,
  loadDayRecord,
  recordDayPlayed,
  type DayRecord,
} from "./habit";

const rec = (over: Partial<DayRecord> = {}): DayRecord => ({
  last: "2026-12-10",
  streak: 3,
  best: 5,
  plaque: false,
  ...over,
});

describe("day key", () => {
  it("turns the day at 3am, not midnight", () => {
    expect(dayKeyFor(Date.parse("2026-12-14T02:30:00Z"))).toBe("2026-12-13");
    expect(dayKeyFor(Date.parse("2026-12-14T03:00:00Z"))).toBe("2026-12-14");
    expect(dayKeyFor(new Date(Date.parse("2026-12-14T23:59:00Z")))).toBe(
      "2026-12-14",
    );
  });
});

describe("recordDayPlayed", () => {
  it("starts at one", () => {
    expect(recordDayPlayed(null, "2026-12-14").streak).toBe(1);
  });

  it("is a no-op twice in a day", () => {
    expect(recordDayPlayed(rec({ last: "2026-12-14" }), "2026-12-14")).toEqual(
      rec({ last: "2026-12-14" }),
    );
  });

  it("adds one on the next day", () => {
    const d = recordDayPlayed(rec(), "2026-12-11");
    expect(d.streak).toBe(4);
    expect(d.last).toBe("2026-12-11");
  });

  it("freezes through one missed day", () => {
    const d = recordDayPlayed(rec(), "2026-12-12");
    expect(d.streak).toBe(3);
    expect(d.last).toBe("2026-12-12");
  });

  it("resets after two missed days", () => {
    expect(recordDayPlayed(rec(), "2026-12-13").streak).toBe(1);
    expect(recordDayPlayed(rec(), "2026-12-20").streak).toBe(1);
  });

  it("does not punish a clock that moved backwards", () => {
    expect(recordDayPlayed(rec(), "2026-12-09")).toEqual(rec());
  });

  it("raises the plaque at seven and keeps it", () => {
    const d = recordDayPlayed(rec({ streak: 6 }), "2026-12-11");
    expect(d.streak).toBe(7);
    expect(d.plaque).toBe(true);
    const after = recordDayPlayed(d, "2026-12-20");
    expect(after.streak).toBe(1);
    expect(after.plaque).toBe(true);
  });
});

describe("liveStreak", () => {
  it("is dead after two missed days", () => {
    expect(liveStreak(rec(), "2026-12-10")).toBe(3);
    expect(liveStreak(rec(), "2026-12-11")).toBe(3);
    expect(liveStreak(rec(), "2026-12-12")).toBe(3);
    expect(liveStreak(rec(), "2026-12-13")).toBe(0);
    expect(liveStreak(null, "2026-12-13")).toBe(0);
  });
});

describe("storage", () => {
  it("reads nothing rather than throwing without a store", () => {
    expect(loadDayRecord()).toBeNull();
  });
});
