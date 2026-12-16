import { describe, expect, it } from "vitest";
import { createGovernor } from "./frameQuality";

const feed = (g: ReturnType<typeof createGovernor>, fps: number, frames: number) => {
  const out: Array<"down" | "up" | null> = [];
  for (let i = 0; i < frames; i++) out.push(g.push(1 / fps));
  return out;
};

describe("frameQuality governor", () => {
  it("drops below 30 fps: 13, 22 and 33 fps each step down on a full window", () => {
    for (const fps of [13, 22, 33]) {
      const g = createGovernor();
      const out = feed(g, fps, 80);
      expect(out.filter(Boolean)).toEqual(["down"]);
      expect(g.applied).toBe(0.85);
      expect(g.level).toBe(1);
    }
  });

  it("sits still in the hysteresis band at 43 fps", () => {
    const g = createGovernor();
    const out = feed(g, 43, 80 * 6);
    expect(out.filter(Boolean)).toEqual([]);
    expect(g.applied).toBe(1);
  });

  it("stays at full resolution at 60 and 120 fps", () => {
    for (const fps of [60, 120]) {
      const g = createGovernor();
      const out = feed(g, fps, 80 * 5);
      expect(out.filter(Boolean)).toEqual([]);
      expect(g.applied).toBe(1);
    }
  });

  it("climbs back only after three clean windows", () => {
    const g = createGovernor();
    expect(feed(g, 22, 80).filter(Boolean)).toEqual(["down"]);
    // two clean windows: still down
    expect(feed(g, 60, 160).filter(Boolean)).toEqual([]);
    expect(g.applied).toBe(0.85);
    // the third clean window lifts it
    expect(feed(g, 60, 80).filter(Boolean)).toEqual(["up"]);
    expect(g.applied).toBe(1);
    expect(g.level).toBe(0);
  });

  it("a single slow window between clean ones resets the climb", () => {
    const g = createGovernor();
    feed(g, 22, 80);
    feed(g, 60, 160);
    feed(g, 33, 80); // not clean: resets the counter
    expect(g.applied).toBe(0.85);
    feed(g, 60, 160);
    expect(g.applied).toBe(0.85);
    feed(g, 60, 80);
    expect(g.applied).toBe(1);
  });

  it("ignores a 200 ms hitch — it never enters the window", () => {
    const g = createGovernor();
    const out: Array<"down" | "up" | null> = [];
    for (let i = 0; i < 79; i++) out.push(g.push(1 / 60));
    expect(g.push(0.2)).toBeNull();
    expect(out.filter(Boolean)).toEqual([]);
    // the window is still one sample short; one more healthy frame fills it
    expect(g.push(1 / 60)).toBeNull();
    expect(g.applied).toBe(1);
    // and it never drops later just because of the spike
    expect(feed(g, 60, 80 * 3).filter(Boolean)).toEqual([]);
  });

  it("never drops below the floor and resets cleanly", () => {
    const g = createGovernor();
    feed(g, 13, 80);
    expect(feed(g, 13, 80 * 2).filter(Boolean)).toEqual([]);
    expect(g.applied).toBe(0.85);
    g.reset();
    expect(g.applied).toBe(1);
    expect(g.level).toBe(0);
  });
});
