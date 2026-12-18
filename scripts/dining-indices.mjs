// Regenerate only the secondary index streams. Keep the original vertex IDs,
// weights, UV seams, materials and animation data in the existing GLBs.
import assert from "node:assert/strict";
import { mkdirSync, writeFileSync } from "node:fs";
import { NodeIO } from "@gltf-transform/core";
import { ALL_EXTENSIONS } from "@gltf-transform/extensions";
import { MeshoptDecoder, MeshoptEncoder, MeshoptSimplifier } from "meshoptimizer";

await Promise.all([MeshoptDecoder.ready, MeshoptEncoder.ready, MeshoptSimplifier.ready]);
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({ "meshopt.decoder": MeshoptDecoder });
const out = new URL("../assets/dining/", import.meta.url);
mkdirSync(out, { recursive: true });

for (const id of ["guest-b", "guest-c", "guest-d", "guest-e"]) {
  const root = (await io.read(`public/models/characters/${id}.glb`)).getRoot();
  const primitives = root.listMeshes().flatMap(mesh => mesh.listPrimitives());
  assert.equal(primitives.length, 1);
  const primitive = primitives[0];
  const positions = Float32Array.from(primitive.getAttribute("POSITION").getArray());
  const index = Uint32Array.from(primitive.getIndices().getArray());
  const target = Math.floor(index.length / 3 * 0.34) * 3;
  const [small, error] = MeshoptSimplifier.simplify(index, positions, 3, target, 0.003, ["RegularizeLight"]);
  assert.ok(small.length > 0 && small.length < index.length && error <= 0.003);
  const packed = MeshoptEncoder.encodeGltfBuffer(new Uint8Array(small.buffer, small.byteOffset, small.byteLength),
    small.length, 4, "TRIANGLES", 0);
  const decoded = new Uint32Array(small.length);
  MeshoptDecoder.decodeIndexBuffer(new Uint8Array(decoded.buffer), small.length, 4, packed);
  // Triangle mode may rotate the starting vertex, but must preserve winding.
  for (let i = 0; i < decoded.length; i += 3) {
    const offset = small[i] === decoded[i] ? 0 : small[i + 1] === decoded[i] ? 1 : 2;
    for (let j = 0; j < 3; j++) assert.equal(decoded[i + j], small[i + (j + offset) % 3]);
  }
  const header = new Uint32Array([positions.length / 3, index.length, small.length]);
  writeFileSync(new URL(`${id}.bin`, out), Buffer.concat([new Uint8Array(header.buffer), packed]));
  console.log(id, index.length / 3, small.length / 3, error, packed.length + header.byteLength);
}
