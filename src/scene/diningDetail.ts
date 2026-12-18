import { BufferAttribute, BufferGeometry, Vector3, type Camera, type SkinnedMesh } from "three";
import { MeshoptDecoder } from "three-stdlib";
import b from "../../assets/dining/guest-b.bin?url";
import c from "../../assets/dining/guest-c.bin?url";
import d from "../../assets/dining/guest-d.bin?url";
import e from "../../assets/dining/guest-e.bin?url";

const urls: Record<string, string> = { "guest-b": b, "guest-c": c, "guest-d": d, "guest-e": e };
const decoder = MeshoptDecoder();

/** Meshopt-simplified secondary index streams sharing the original GLB
 *  attributes — swapped in only for peripheral or distant diners, under
 *  hysteresis so threshold drift never flickers the triangulation. */
export async function diningDetail(mesh: SkinnedMesh, key: string) {
  const data = urls[key];
  if (!data || !("ready" in decoder)) return;
  await decoder.ready;
  const response = await fetch(data);
  if (!response.ok) throw new Error("Missing dining indices: " + key);
  const bytes = new Uint8Array(await response.arrayBuffer());
  const [vertices, sourceCount, count] = new Uint32Array(bytes.buffer, 0, 3);
  const full = mesh.geometry;
  if (vertices !== full.attributes.position.count || sourceCount !== full.index?.count || !count || count >= sourceCount || count % 3)
    throw new Error("Rebuild dining indices: " + key);
  const index = new Uint32Array(count);
  decoder.decodeIndexBuffer(new Uint8Array(index.buffer), count, 4, bytes.subarray(12));
  if (index.some((i) => i >= vertices)) throw new Error("Invalid dining index: " + key);
  const low = new BufferGeometry();
  for (const [name, attr] of Object.entries(full.attributes)) low.setAttribute(name, attr);
  low.setIndex(new BufferAttribute(index, 1));
  const v = new Vector3();
  return {
    update(camera: Camera) {
      // Hysteresis keeps triangulation stable when the player drifts along a
      // threshold.
      v.setFromMatrixPosition(mesh.matrixWorld).applyMatrix4(camera.matrixWorldInverse);
      const depth = -v.z,
        outer = Math.abs(v.applyMatrix4(camera.projectionMatrix).x);
      const coarse = mesh.geometry === low;
      const far = depth > (coarse ? 5.7 : 6.3);
      const peripheral = depth > (coarse ? 1.75 : 2) && outer > (coarse ? 0.57 : 0.68);
      mesh.geometry = far || peripheral ? low : full;
    },
    dispose() {
      if (mesh.geometry === low) mesh.geometry = full;
      for (const name of Object.keys(low.attributes)) low.deleteAttribute(name);
      low.dispose();
    },
  };
}
