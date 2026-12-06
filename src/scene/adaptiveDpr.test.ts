import { describe, expect, it } from "vitest";
import { initialRatchet, nextDpr } from "./adaptiveDpr";

const FLOOR = 0.85;

describe("adaptive DPR ratchet", () => {
  it("leaves a healthy machine at full resolution", () => {
    const state = initialRatchet(2);
    // drei pins factor at 1 whenever the machine is comfortably over the band
    expect(nextDpr(state, 1, 2, FLOOR)).toBe(state);
    expect(nextDpr(state, 1.2, 2, FLOOR)).toBe(state);
  });

  it("never climbs back into the load that caused the drop", () => {
    const dropped = nextDpr(initialRatchet(2), 0.75, 2, FLOOR);
    expect(dropped.applied).toBeCloseTo(1.5, 6);
    // the monitor now sees 60 fps at the lighter resolution — that is not
    // permission to go back; this is the limit cycle the old wiring created
    expect(nextDpr(dropped, 1, 2, FLOOR)).toBe(dropped);
    expect(nextDpr(dropped, 1.2, 2, FLOOR)).toBe(dropped);
  });

  it("reaches the floor in one sustained drop and latches there", () => {
    let state = nextDpr(initialRatchet(2), 0.75, 2, FLOOR);
    state = nextDpr(state, 0.5, 2, FLOOR);
    state = nextDpr(state, 0.25, 2, FLOOR);
    expect(state.applied).toBeCloseTo(FLOOR, 6);
    expect(state.locked).toBe(true);
    const again = nextDpr(state, 0.25, 2, FLOOR);
    expect(again).toBe(state);
  });

  it("is silent when the monitor repeats a factor", () => {
    const dropped = nextDpr(initialRatchet(2), 0.75, 2, FLOOR);
    // same value back means no setDpr call, so no backbuffer resize
    expect(nextDpr(dropped, 0.75, 2, FLOOR)).toBe(dropped);
  });

  it("never upscales a device whose DPR is already under the floor", () => {
    const state = initialRatchet(0.5);
    expect(nextDpr(state, 0.5, 0.5, FLOOR)).toBe(state);
  });
});
