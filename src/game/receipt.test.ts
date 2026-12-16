import { describe, it, expect } from "vitest";
import type { Review } from "./state";
import { namedMoments, receiptText, shareLine, PLAY_URL } from "./receipt";

const review = (over: Partial<Review> = {}): Review => ({
  stars: 4,
  quote: "",
  covers: 12,
  avgQuality: 82,
  avgHospitality: 78,
  foodStars: 2,
  hospitalityStars: 1,
  brigadeStars: 1,
  penalties: 0,
  complaints: 0,
  misses: 0,
  walkouts: 0,
  smashed: 0,
  spotted: true,
  ego: 40,
  bestStreak: 9,
  criticVerdict: "",
  silent: true,
  incident: "",
  consequence: "",
  sentBack: 0,
  screams: 0,
  ...over,
});

describe("named moments", () => {
  it("names the rare beats, rarest first", () => {
    const m = namedMoments(review());
    expect(m[0]).toBe("CLOCKED THE INSPECTOR");
    expect(m).toContain("SILENT SERVICE");
    expect(m).toContain("STREAK ×9");
  });

  it("caps at four so the receipt stays a receipt", () => {
    expect(namedMoments(review())).toHaveLength(4);
  });

  it("says nothing when the night was plain", () => {
    const m = namedMoments(
      review({
        stars: 3,
        spotted: false,
        silent: false,
        bestStreak: 2,
        covers: 5,
        walkouts: 1,
        sentBack: 2,
        smashed: 1,
      }),
    );
    expect(m).toHaveLength(0);
  });

  it("only claims a clean line over a real service", () => {
    const short = namedMoments(
      review({
        spotted: false,
        silent: false,
        bestStreak: 1,
        stars: 3,
        covers: 3,
      }),
    );
    expect(short).not.toContain("BRIGADE INTACT");
    const long = namedMoments(
      review({
        spotted: false,
        silent: false,
        bestStreak: 1,
        stars: 3,
        covers: 8,
      }),
    );
    expect(long).toContain("BRIGADE INTACT");
    expect(long).toContain("NOTHING SENT BACK");
    expect(long).toContain("NOTHING SMASHED");
  });
});

describe("receipt text", () => {
  const ctx = {
    arcade: true,
    dailyKey: "2026-12-11",
    night: 2,
    venue: "STALL 86",
    narration: "A service that held.",
    signature: "Beef Wellington",
  };

  it("stamps the daily key and the moments", () => {
    const text = receiptText(review(), ctx);
    expect(text).toContain("TODAY'S SERVICE 2026-12-11");
    expect(text).toContain("★★★★☆");
    expect(text).toContain("MOMENTS — CLOCKED THE INSPECTOR");
    expect(text).toContain("HOUSE SIGNATURE — Beef Wellington");
    expect(text).toContain(PLAY_URL);
  });

  it("carries the inspector result and the stats", () => {
    const text = receiptText(review(), ctx);
    expect(text).toContain("inspector CLOCKED");
    expect(text).toContain("12 covers");
    expect(text).toContain("streak ×9");
  });

  it("falls back to the night header away from the daily", () => {
    const text = receiptText(
      review(),
      { ...ctx, arcade: false, dailyKey: null, night: 5 },
      new Date(Date.UTC(2026, 11, 11)),
    );
    expect(text).toContain("night 5 review");
    expect(text).not.toContain("TODAY'S SERVICE");
  });
});

describe("share line", () => {
  const ctx = {
    arcade: true,
    dailyKey: "2026-12-14",
    night: 2,
    venue: "STALL 86",
    narration: "The waiter dropped the ramekins and Anwar laughed.",
    signature: "Beef Wellington",
    dayStreak: 4,
  };
  const now = new Date(2026, 11, 14, 12);

  it("is one line anyone can paste: result, date, streaks, link", () => {
    const line = shareLine(review(), ctx, now);
    expect(line.startsWith("SHARE — ")).toBe(true);
    expect(line).toContain("★★★★☆");
    expect(line).toContain("14 Dec");
    expect(line).toContain("streak ×9");
    expect(line).toContain("day 4");
    expect(line).toContain(PLAY_URL);
  });

  it("spoils nothing: no plate, no person, no narration", () => {
    const line = shareLine(review(), ctx, now);
    expect(line).not.toContain("Wellington");
    expect(line).not.toContain("Anwar");
    expect(line).not.toContain("ramekins");
  });

  it("drops the day count when there is no streak to claim", () => {
    const line = shareLine(review(), { ...ctx, dayStreak: 0 }, now);
    expect(line).not.toContain("day ");
  });

  it("leads the receipt", () => {
    const text = receiptText(review(), ctx, now);
    expect(text.split("\n")[0]).toBe(shareLine(review(), ctx, now));
  });
});
