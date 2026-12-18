import { Box3, Matrix4, Sphere, Vector3, type SkinnedMesh } from "three";

// Every skinned point is a convex blend of bone contributions. Bound each
// bone's contributors in bind space once, then transform boxes, not vertices.
export function poseBounds(mesh: SkinnedMesh) {
  const { geometry, skeleton } = mesh;
  const { position, skinWeight, skinIndex } = geometry.attributes;
  if (!position || !skinWeight || !skinIndex || geometry.morphAttributes.position?.length) return null;
  const boxes = skeleton.bones.map(() => new Box3());
  const p = new Vector3();
  let minSum = 1,
    maxSum = 1;
  for (let i = 0; i < position.count; i++) {
    p.fromBufferAttribute(position, i).applyMatrix4(mesh.bindMatrix);
    let sum = 0;
    for (let j = 0; j < 4; j++) {
      const w = skinWeight.getComponent(i, j);
      if (w === 0) continue;
      const b = boxes[skinIndex.getComponent(i, j)];
      if (!b || !(w > 0)) return null;
      sum += w;
      b.expandByPoint(p);
    }
    if (!Number.isFinite(sum) || sum <= 0) return null;
    minSum = Math.min(minSum, sum);
    maxSum = Math.max(maxSum, sum);
  }
  const used = boxes.flatMap((box, i) => (box.isEmpty() ? [] : [{ box, bone: skeleton.bones[i], inverse: skeleton.boneInverses[i] }]));
  if (!used.length) return null;
  const scratch = new Box3(),
    mat = new Matrix4(),
    sphere = new Sphere(),
    box = new Box3();
  return () => {
    box.makeEmpty();
    for (const joint of used) {
      mat.multiplyMatrices(mesh.bindMatrixInverse, joint.bone.matrixWorld).multiply(joint.inverse);
      box.union(scratch.copy(joint.box).applyMatrix4(mat));
    }
    // GLTFLoader renormalises then writes back to the quantised accessor.
    // Enclose both rounded extremes instead of assuming an exact unit sum.
    if (minSum !== 1 || maxSum !== 1) {
      scratch.copy(box);
      box.min.multiplyScalar(minSum);
      box.max.multiplyScalar(minSum);
      scratch.min.multiplyScalar(maxSum);
      scratch.max.multiplyScalar(maxSum);
      box.union(scratch);
    }
    box.expandByScalar(0.01);
    mesh.boundingBox = box;
    mesh.boundingSphere = box.getBoundingSphere(sphere);
    mesh.frustumCulled = true;
  };
}
