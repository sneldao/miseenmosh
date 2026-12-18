import { Bone, Group, Vector3 } from "three";
import { expect, it } from "vitest";
import { createReach } from "./reach";

function arm() {
  const mount = new Group();
  mount.position.set(2, 1, -6);
  mount.rotation.set(0.2, -0.5, 0.1);
  mount.scale.setScalar(0.9);
  const shoulder = new Bone();
  const elbow = new Bone();
  const hand = new Bone();
  mount.add(shoulder);
  shoulder.add(elbow);
  elbow.add(hand);
  elbow.position.y = -0.32;
  hand.position.y = -0.28;
  return { mount, shoulder, elbow, hand, reach: createReach(shoulder, elbow, hand) };
}

it("reaches a world-space mouth socket without accumulating or baking over the clip", () => {
  const { mount, shoulder, elbow, hand, reach } = arm();
  shoulder.rotation.z = 0.1;
  elbow.rotation.x = -0.8;
  const before = hand.getWorldPosition(new Vector3());
  const target = mount.localToWorld(new Vector3(0.25, 0.12, 0.23));
  for (let i = 0; i < 10; i++) reach.aim(target, 0.5);
  expect(hand.getWorldPosition(new Vector3()).distanceTo(before.clone().lerp(target, 0.5))).toBeLessThan(1e-6);
  reach.aim(target, 1);
  expect(hand.getWorldPosition(new Vector3()).distanceTo(target)).toBeLessThan(1e-6);
  reach.restore();
  expect(hand.getWorldPosition(new Vector3()).distanceTo(before)).toBeLessThan(1e-6);
  elbow.rotation.x = -0.3;
  reach.restore();
  expect(elbow.rotation.x).toBeCloseTo(-0.3);
});

it("limits an unreachable target without stretching a straight elbow or producing NaNs", () => {
  const { mount, shoulder, hand, reach } = arm();
  reach.aim(mount.localToWorld(new Vector3(0, -3, 0)), 1);
  const distance = hand.getWorldPosition(new Vector3()).distanceTo(shoulder.getWorldPosition(new Vector3()));
  expect(distance).toBeCloseTo(0.54, 4);
  expect(distance).toBeLessThan(0.54);
});

it("bends an arm away from the face at an attainable fork grip", () => {
  const { shoulder, elbow, hand, reach } = arm();
  const base = shoulder.getWorldPosition(new Vector3());
  const goal = base.clone().add(new Vector3(0, 0, 0.3));
  reach.aim(goal, 1, new Vector3(-1, -0.2, 0));
  expect(elbow.getWorldPosition(new Vector3()).x).toBeLessThan(base.x - 0.1);
  expect(hand.getWorldPosition(new Vector3()).distanceTo(goal)).toBeLessThan(1e-6);
});
