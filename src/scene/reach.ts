import { Quaternion, Vector3, type Object3D } from "three";

/** Two-bone reach on top of a sampled clip. Preserve the elbow's bend plane
 * and the clip's twist; unreachable targets stop just short of full extension.
 * Restore before the next mixer update, including on clips without arm tracks.
 */
export function createReach(upper: Object3D, fore: Object3D, end: Object3D) {
  const shoulder = new Vector3();
  const elbow = new Vector3();
  const wrist = new Vector3();
  const axis = new Vector3();
  const bend = new Vector3();
  const goal = new Vector3();
  const from = new Vector3();
  const to = new Vector3();
  const delta = new Quaternion();
  const parent = new Quaternion();
  const upperPose = new Quaternion();
  const forePose = new Quaternion();
  let applied = false;

  function align(bone: Object3D, pivot: Vector3, child: Vector3, target: Vector3) {
    from.subVectors(child, pivot).normalize();
    to.subVectors(target, pivot).normalize();
    delta.setFromUnitVectors(from, to);
    if (bone.parent) {
      bone.parent.getWorldQuaternion(parent);
      delta.multiply(parent).premultiply(parent.invert());
    }
    bone.quaternion.premultiply(delta).normalize();
  }

  function restore() {
    if (!applied) return;
    upper.quaternion.copy(upperPose);
    fore.quaternion.copy(forePose);
    applied = false;
  }

  function aim(targetWorld: Vector3, weight: number, pole?: Vector3) {
    restore();
    if (weight <= 0) return;
    upper.getWorldPosition(shoulder);
    fore.getWorldPosition(elbow);
    end.getWorldPosition(wrist);
    const a = shoulder.distanceTo(elbow);
    const b = elbow.distanceTo(wrist);
    axis.copy(wrist).lerp(targetWorld, Math.min(1, weight)).sub(shoulder);
    const distance = axis.length();
    if (Math.min(distance, a, b) < 1e-5) return;
    axis.divideScalar(distance);
    const d = Math.max(Math.abs(a - b) + 1e-6, Math.min(a + b - 1e-6, distance));
    goal.copy(shoulder).addScaledVector(axis, d);
    bend.subVectors(elbow, shoulder);
    if (pole) bend.normalize().lerp(pole, Math.min(1, weight));
    bend.addScaledVector(axis, -bend.dot(axis));
    if (bend.lengthSq() < 1e-10) {
      // A straight clip has no preferred bend. Choose a nonparallel pole.
      if (Math.abs(axis.y) < 0.95) bend.set(0, -1, 0);
      else bend.set(0, 0, -1);
      bend.addScaledVector(axis, -bend.dot(axis));
    }
    const along = (a * a + d * d - b * b) / (2 * d);
    const height = Math.sqrt(Math.max(0, a * a - along * along));
    bend.setLength(height).add(shoulder).addScaledVector(axis, along);
    upperPose.copy(upper.quaternion);
    forePose.copy(fore.quaternion);
    applied = true;
    align(upper, shoulder, elbow, bend);
    fore.getWorldPosition(elbow);
    end.getWorldPosition(wrist);
    align(fore, elbow, wrist, goal);
  }

  return { aim, restore };
}
