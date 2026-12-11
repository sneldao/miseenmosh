import { describe, it, expect } from "vitest";
import { mulberry32, daySeed, utcDayKey, dayKeySeed } from "./seed";

describe("daily seed", () => {
  it("keys the UTC date, not the local one", () => {
    expect(utcDayKey(new Date(Date.UTC(2026, 11, 11, 23, 30)))).toBe(
      "2026-12-11",
    );
    expect(utcDayKey(new Date(Date.UTC(2026, 0, 1, 0, 5)))).toBe("2026-01-01");
  });

  it("changes at UTC midnight", () => {
    const before = daySeed(new Date(Date.UTC(2026, 11, 11, 23, 59)));
    const after = daySeed(new Date(Date.UTC(2026, 11, 12, 0, 1)));
    expect(before).not.toBe(after);
    expect(utcDayKey(new Date(Date.UTC(2026, 11, 12, 0, 1)))).toBe(
      "2026-12-12",
    );
  });

  it("replays the same sequence for the same day key", () => {
    const a = mulberry32(dayKeySeed("2026-12-11"));
    const b = mulberry32(dayKeySeed("2026-12-11"));
    const seqA = [a(), a(), a(), a()];
    expect([b(), b(), b(), b()]).toEqual(seqA);

    const nextDay = mulberry32(dayKeySeed("2026-12-12"));
    expect(nextDay()).not.toBe(seqA[0]);
  });

  it("stays inside [0,1)", () => {
    const r = mulberry32(dayKeySeed("2026-12-11"));
    for (let i = 0; i < 200; i++) {
      const v = r();
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThan(1);
    }
  });
});
