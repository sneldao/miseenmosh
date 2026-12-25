import { Group, PerspectiveCamera, Vector3 } from "three";
import { expect, it } from "vitest";
import {
  BUBBLE_H,
  BUBBLE_SAFE_BOTTOM,
  BUBBLE_SAFE_TOP,
  BUBBLE_SAFE_X,
  BUBBLE_TAIL,
  BUBBLE_W,
  clampBubbleToScreen,
} from "./bubbleClamp";

const EYE = new Vector3(0, 1.6, 3.5);
const CARD_Y = 2.66;
const CARD_Z = 1.02;

function view(yawDeg = 0, pitchDeg = 0) {
  const cam = new PerspectiveCamera(66, 1.6, 0.1, 60);
  cam.position.copy(EYE);
  cam.rotation.order = "YXZ";
  cam.rotation.set((pitchDeg * Math.PI) / 180, (yawDeg * Math.PI) / 180, 0);
  cam.updateMatrixWorld();
  cam.updateProjectionMatrix();
  return cam;
}

/** the hook's per-frame order: hang, face the eye, clamp, face the eye again */
function settle(cam: PerspectiveCamera, scale: number) {
  const g = new Group();
  g.position.set(0.02, CARD_Y, CARD_Z);
  g.lookAt(cam.position.x, CARD_Y, cam.position.z);
  const moved = clampBubbleToScreen(g, cam, scale);
  g.lookAt(cam.position.x, g.position.y, cam.position.z);
  g.updateMatrixWorld(true);
  cam.updateMatrixWorld();
  return { g, moved };
}

function corners(g: Group, cam: PerspectiveCamera, scale: number) {
  const right = new Vector3().setFromMatrixColumn(g.matrixWorld, 0).normalize();
  const up = new Vector3().setFromMatrixColumn(g.matrixWorld, 1).normalize();
  const c = new Vector3().setFromMatrixPosition(g.matrixWorld);
  const out: Vector3[] = [];
  for (const sx of [-1, 1]) {
    for (const sy of [-1, 1]) {
      out.push(
        c
          .clone()
          .addScaledVector(right, (sx * BUBBLE_W * scale) / 2)
          .addScaledVector(up, (sy * BUBBLE_H * scale) / 2)
          .project(cam),
      );
    }
  }
  out.push(
    c
      .clone()
      .addScaledVector(up, -((BUBBLE_H / 2 + BUBBLE_TAIL) * scale))
      .project(cam),
  );
  return out;
}

function expectInside(pts: Vector3[], tol = 1e-3) {
  for (const p of pts) {
    expect(p.z).toBeLessThan(1);
    expect(p.z).toBeGreaterThan(-1);
    expect(Math.abs(p.x)).toBeLessThanOrEqual(BUBBLE_SAFE_X + tol);
    expect(p.y).toBeLessThanOrEqual(BUBBLE_SAFE_TOP + tol);
    expect(p.y).toBeGreaterThanOrEqual(-BUBBLE_SAFE_BOTTOM - tol);
  }
}

it("leaves a centred sheet where it hangs, already inside the safe rect", () => {
  for (const scale of [0.72, 1]) {
    const cam = view();
    const { g, moved } = settle(cam, scale);
    expect(moved).toBe(false);
    expect(g.position.toArray()).toEqual([0.02, CARD_Y, CARD_Z]);
    expectInside(corners(g, cam, scale));
  }
});

it("pins the sheet inside the frame when the eye turns away", () => {
  for (const yaw of [-80, -70, -45, 45, 70, 80]) {
    for (const scale of [0.72, 1]) {
      const cam = view(yaw);
      const { g, moved } = settle(cam, scale);
      expect(moved).toBe(true);
      expectInside(corners(g, cam, scale));
      expect(g.position.distanceTo(cam.position)).toBeCloseTo(
        new Vector3(0.02, CARD_Y, CARD_Z).distanceTo(EYE),
        4,
      );
    }
  }
});

it("pins the sheet inside the frame when the eye looks down or up", () => {
  for (const pitch of [-45, -25, 30, 45]) {
    const cam = view(0, pitch);
    const { g, moved } = settle(cam, 1);
    expect(moved).toBe(true);
    expectInside(corners(g, cam, 1), 0.02);
  }
});

it("leaves a sheet at or behind the eye alone", () => {
  const cam = view(180);
  const { g, moved } = settle(cam, 1);
  expect(moved).toBe(false);
  expect(g.position.toArray()).toEqual([0.02, CARD_Y, CARD_Z]);
});
