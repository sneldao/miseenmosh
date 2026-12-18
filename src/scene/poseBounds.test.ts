import { describe, expect, it } from "vitest";
import {
  Bone,
  BufferGeometry,
  Float32BufferAttribute,
  Frustum,
  Matrix4,
  PerspectiveCamera,
  Skeleton,
  SkinnedMesh,
  Uint8BufferAttribute,
  Uint16BufferAttribute,
  Vector3,
} from "three";
import { poseBounds } from "./poseBounds";

function makeMesh() {
  const geometry = new BufferGeometry();
  // endpoints bound exclusively to one joint, midpoint split .5/.5
  geometry.setAttribute("position", new Float32BufferAttribute([0, 0, 0, 1, 0, 0, 2, 0, 0], 3));
  geometry.setAttribute("skinIndex", new Uint16BufferAttribute([0, 0, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0], 4));
  geometry.setAttribute("skinWeight", new Float32BufferAttribute([1, 0, 0, 0, 0.5, 0.5, 0, 0, 0, 1, 0, 0], 4));
  geometry.setIndex([0, 1, 2]);

  const root = new Bone();
  const elbow = new Bone();
  elbow.position.set(1, 0, 0);
  root.add(elbow);
  root.position.set(0, 0.5, 0);
  root.rotation.z = 0.4;
  root.updateMatrixWorld(true);

  const mesh = new SkinnedMesh(geometry);
  mesh.add(root);
  mesh.bind(new Skeleton([root, elbow]));
  return { mesh, root, elbow };
}

describe("poseBounds", () => {
  it("bounds every vertex through 20 successive elbow poses", () => {
    const { mesh, root, elbow } = makeMesh();
    const update = poseBounds(mesh);
    expect(update).not.toBeNull();
    const point = new Vector3();
    for (let i = 0; i < 20; i++) {
      elbow.rotation.y = i * 0.15;
      root.rotation.x = i * 0.03;
      root.position.y = 0.5 + i * 0.02;
      root.updateMatrixWorld(true);
      update!();
      for (let j = 0; j < 3; j++) {
        mesh.getVertexPosition(j, point);
        expect(mesh.boundingBox!.containsPoint(point)).toBe(true);
        expect(mesh.boundingSphere!.containsPoint(point)).toBe(true);
      }
    }
  });

  it("enables frustum culling and intersects only when in view", () => {
    const { mesh, root } = makeMesh();
    const update = poseBounds(mesh)!;
    root.updateMatrixWorld(true);
    update();
    expect(mesh.frustumCulled).toBe(true);

    const camera = new PerspectiveCamera(60, 1, 0.1, 100);
    camera.lookAt(new Vector3(0, 0, -1));
    camera.updateMatrixWorld(true);
    const frustum = new Frustum().setFromProjectionMatrix(
      new Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse),
    );

    const parent = new Bone();
    parent.add(root);
    mesh.updateMatrixWorld(true);

    parent.position.z = -6;
    parent.updateMatrixWorld(true);
    update();
    expect(frustum.intersectsObject(mesh)).toBe(true);

    parent.position.z = 6;
    parent.updateMatrixWorld(true);
    update();
    expect(frustum.intersectsObject(mesh)).toBe(false);

    parent.position.z = -6;
    parent.updateMatrixWorld(true);
    update();
    expect(frustum.intersectsObject(mesh)).toBe(true);
  });

  it("accepts normalised uint8 weights whose sums no longer equal 1", () => {
    const { mesh } = makeMesh();
    mesh.geometry.setAttribute(
      "skinWeight",
      new Uint8BufferAttribute([255, 0, 0, 0, 128, 128, 0, 0, 0, 254, 0, 0], 4, true),
    );
    const update = poseBounds(mesh);
    expect(update).not.toBeNull();
    mesh.updateMatrixWorld(true);
    update!();
    expect(mesh.frustumCulled).toBe(true);
    expect(mesh.boundingBox!.containsPoint(mesh.getVertexPosition(1, new Vector3()))).toBe(true);
  });

  it("returns null for missing skin data or morphs", () => {
    const geometry = new BufferGeometry();
    geometry.setAttribute("position", new Float32BufferAttribute([0, 0, 0], 3));
    const bare = new SkinnedMesh(geometry);
    expect(poseBounds(bare)).toBeNull();

    const { mesh } = makeMesh();
    mesh.geometry.morphAttributes.position = [new Float32BufferAttribute([0, 0, 0, 0, 0, 0, 0, 0, 0], 3)];
    expect(poseBounds(mesh)).toBeNull();
  });
});
