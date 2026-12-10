import { describe, it, expect } from "vitest";
import {
  CUISINES,
  SEASON,
  THEMES,
  earnsNod,
  isCuisine,
  themeForNight,
} from "./season";

describe("the Order Book", () => {
  it("is a nine-night season, one entry per night, in order", () => {
    expect(SEASON).toHaveLength(9);
    expect(SEASON.map((b) => b.night)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9]);
  });

  it("books a different guest chef on nights 3, 4, 6 and 8", () => {
    expect(SEASON.filter((b) => b.theme).map((b) => b.night)).toEqual([
      3, 4, 6, 8,
    ]);
    expect(themeForNight(3)?.id).toBe("spanish");
    expect(themeForNight(4)?.id).toBe("french");
    expect(themeForNight(6)?.id).toBe("west-african");
    expect(themeForNight(8)?.id).toBe("japanese");
  });

  it("leaves the authored arc nights unthemed", () => {
    for (const night of [1, 2, 5, 7, 9, 0, 10]) {
      expect(themeForNight(night)).toBeNull();
    }
  });

  it("gives every cuisine a complete theme with a chef, a demand and a dish list", () => {
    for (const id of CUISINES) {
      const t = THEMES[id];
      expect(t.id).toBe(id);
      expect(t.label.length).toBeGreaterThan(2);
      expect(t.chef.name.length).toBeGreaterThan(3);
      expect(t.chef.demandNative.length).toBeGreaterThan(5);
      expect(t.chef.demandSub.length).toBeGreaterThan(5);
      expect(t.chef.nodNative.length).toBeGreaterThan(3);
      expect(t.chef.missNative.length).toBeGreaterThan(3);
      expect(t.signature).toHaveLength(3);
    }
  });

  it("keeps every pass modifier inside the range the engine can carry", () => {
    for (const id of CUISINES) {
      const p = THEMES[id].pass;
      expect(p.spawnMul).toBeGreaterThanOrEqual(0.75);
      expect(p.spawnMul).toBeLessThanOrEqual(1.3);
      expect(p.ttlMul).toBeGreaterThanOrEqual(0.8);
      expect(p.ttlMul).toBeLessThanOrEqual(1.25);
      expect(Math.abs(p.liveCapDelta)).toBeLessThanOrEqual(1);
      expect(p.qualityBonus).toBeGreaterThanOrEqual(0);
      expect(p.qualityBonus).toBeLessThanOrEqual(8);
    }
  });

  it("recognises only declared cuisines", () => {
    expect(isCuisine("spanish")).toBe(true);
    expect(isCuisine("west-african")).toBe(true);
    expect(isCuisine("martian")).toBe(false);
    expect(isCuisine(null)).toBe(false);
  });
});

describe("the chef's exam", () => {
  it("calls one beat per theme, inside the service and with a real window", () => {
    for (const id of CUISINES) {
      const b = THEMES[id].beat;
      expect(b.at).toBeGreaterThan(30);
      expect(b.at + b.window).toBeLessThanOrEqual(120);
      expect(b.window).toBeGreaterThanOrEqual(15);
      for (const line of [
        b.callNative,
        b.callSub,
        b.keptNative,
        b.keptSub,
        b.lostNative,
        b.lostSub,
      ])
        expect(line.length).toBeGreaterThan(3);
    }
  });

  it("gives each chef a different exam", () => {
    const kinds = CUISINES.map((id) => THEMES[id].beat.kind);
    expect(new Set(kinds).size).toBe(kinds.length);
  });
});

describe("the chef's nod", () => {
  const facts = {
    stars: 4,
    served: 12,
    misses: 0,
    complaints: 0,
    walkouts: 0,
    sentBack: 2,
    avgQuality: 82,
    beatKept: true,
  };

  it("is never given on a night the exam was missed", () => {
    for (const id of CUISINES) {
      expect(earnsNod(THEMES[id], { ...facts, beatKept: false })).toBe(false);
    }
  });

  it("Spain wants twelve warm plates and no one left waiting", () => {
    const t = THEMES.spanish;
    expect(earnsNod(t, facts)).toBe(true);
    expect(earnsNod(t, { ...facts, served: 11 })).toBe(false);
    expect(earnsNod(t, { ...facts, misses: 1 })).toBe(false);
    expect(earnsNod(t, { ...facts, stars: 3 })).toBe(false);
  });

  it("France wants four stars over an eighty-floor", () => {
    const t = THEMES.french;
    expect(earnsNod(t, facts)).toBe(true);
    expect(earnsNod(t, { ...facts, avgQuality: 77.9 })).toBe(false);
    expect(earnsNod(t, { ...facts, stars: 3 })).toBe(false);
  });

  it("West Africa wants the table kept together", () => {
    const t = THEMES["west-african"];
    expect(earnsNod(t, { ...facts, stars: 3 })).toBe(true);
    expect(earnsNod(t, { ...facts, walkouts: 1 })).toBe(false);
    expect(earnsNod(t, { ...facts, complaints: 1 })).toBe(false);
    expect(earnsNod(t, { ...facts, stars: 2 })).toBe(false);
  });

  it("Japan wants precision: no misses, no complaints, enough covers", () => {
    const t = THEMES.japanese;
    expect(earnsNod(t, facts)).toBe(true);
    expect(earnsNod(t, { ...facts, served: 7 })).toBe(false);
    expect(earnsNod(t, { ...facts, misses: 1 })).toBe(false);
    expect(earnsNod(t, { ...facts, complaints: 1 })).toBe(false);
  });
});
