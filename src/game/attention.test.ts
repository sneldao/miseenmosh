import { describe, it, expect } from "vitest";
import { TELL_EYES_UNTIL, TELL_FUSE, TELL_TURN_UNTIL, inView, tellShowing, tellStage } from "./attention";

describe("inspector tell staging", () => {
  it("walks eyes → turn → body → gone", () => {
    expect(tellStage(-1)).toBe("quiet");
    expect(tellStage(0)).toBe("eyes");
    expect(tellStage(TELL_EYES_UNTIL - 0.01)).toBe("eyes");
    expect(tellStage(TELL_EYES_UNTIL)).toBe("turn");
    expect(tellStage(TELL_TURN_UNTIL - 0.01)).toBe("turn");
    expect(tellStage(TELL_TURN_UNTIL)).toBe("body");
    expect(tellStage(TELL_FUSE - 0.01)).toBe("body");
    expect(tellStage(TELL_FUSE)).toBe("gone");
  });

  it("shows the tell clip only from the turn on", () => {
    expect(tellShowing(0.4)).toBe(false);
    expect(tellShowing(1.0)).toBe(true);
    expect(tellShowing(2.5)).toBe(true);
    expect(tellShowing(4)).toBe(false);
  });

  it("sees targets in front within range", () => {
    const cam = { x: 0, z: 0, yaw: 0 };
    expect(inView(cam, { x: 0, z: -5 })).toBe(true);
    expect(inView(cam, { x: 0, z: 5 })).toBe(false);
    expect(inView(cam, { x: 5, z: 0 })).toBe(false);
    expect(inView(cam, { x: 0, z: -30 })).toBe(false);
    expect(inView({ x: 0, z: 0, yaw: Math.PI / 2 }, { x: -5, z: 0 })).toBe(true);
  });
});
