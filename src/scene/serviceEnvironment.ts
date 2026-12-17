import {
  BackSide,
  BoxGeometry,
  Mesh,
  MeshLambertMaterial,
  Scene,
  type BufferGeometry,
  type Material,
} from "three";

/**
 * Packet D2's tiny reflection room — not a capture of the playable scene and
 * never updated after boot. PMREM turns these few emissive cards into the
 * indirect reflection vocabulary the kitchen metals should speak: warm work
 * light overhead, cool rain-glass rectangles on the dining side, and a low
 * neutral floor bounce. Everything else stays intentionally dim so copper and
 * steel stop reading as if they were photographed in a white studio.
 */
export function buildServiceEnvironment(): Scene {
  const env = new Scene();
  env.name = "living-pass-service-environment";

  const box = new BoxGeometry(1, 1, 1);
  const shellMat = new MeshLambertMaterial({
    color: 0x000000,
    emissive: "#756049",
    emissiveIntensity: 1.15,
    side: BackSide,
  });
  const shell = new Mesh(box, shellMat);
  shell.scale.set(14, 10, 14);
  shell.position.y = 2.2;
  env.add(shell);

  const panel = (
    color: string,
    intensity: number,
    position: [number, number, number],
    scale: [number, number, number],
  ) => {
    const mat = new MeshLambertMaterial({
      color: 0x000000,
      emissive: color,
      emissiveIntensity: intensity,
    });
    const mesh = new Mesh(box, mat);
    mesh.position.set(...position);
    mesh.scale.set(...scale);
    env.add(mesh);
  };

  // the kitchen's warm ceiling/work strip, biased toward the pass side
  panel("#ffad62", 32, [0, 5.9, 1.2], [4.8, 0.08, 1.25]);
  // lower warm practical at the pass, the reflection a pan rim should find
  panel("#ffc27c", 16, [-0.8, 2.5, 3.8], [3.6, 1.6, 0.08]);
  // three cool rain windows on the dining side — separated so curved metal
  // picks up cool vertical edges rather than one flat blue wash
  for (const x of [-2.2, 0, 2.2]) {
    panel("#6688b8", 12, [x, 2.5, -4.8], [0.72, 2.1, 0.08]);
  }
  // muted floor bounce: enough to keep lower steel from falling to black
  panel("#6b5a45", 5, [0, -1.8, 0.6], [7.5, 0.08, 7.0]);
  // one very quiet cool side fill, keeping shaded rims petrol rather than mud
  panel("#405c68", 4, [4.8, 2.8, -0.5], [0.08, 2.4, 3.6]);

  return env;
}

/** Dispose every mesh geometry/material in a generated environment scene.
 *  Also suitable for RoomEnvironment, whose own disposal is the same walk. */
export function disposeEnvironmentScene(env: Scene) {
  const resources = new Set<BufferGeometry | Material>();
  env.traverse((object) => {
    const mesh = object as Mesh;
    if (!mesh.isMesh) return;
    resources.add(mesh.geometry);
    if (Array.isArray(mesh.material)) for (const m of mesh.material) resources.add(m);
    else resources.add(mesh.material);
  });
  for (const resource of resources) resource.dispose();
}
