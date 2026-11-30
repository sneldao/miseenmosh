#!/usr/bin/env node
/** LOD1 for the 7 heavy characters — validated, never in-place.
 * Usage: node scripts/lod-characters.mjs [ratio=0.7]
 * LOD_TEXTURES=ktx2 selects GPU textures (needs ktx on PATH: tools/bin).
 * Default webp stays the shippable format until the runtime KTX2-loader
 * story is solved (offline review can't fetch a CDN basis transcoder).
 * Reads public/models/characters/*.glb, writes public/models-opt/characters/*.glb
 * (gitignored —measure locally, swap deliberately). Validates skins + anims.
 */
import { execSync } from "node:child_process";
import { mkdirSync, existsSync } from "node:fs";
import { basename } from "node:path";

const ratio = process.argv[2] ?? "0.7";
const texCompress = process.env.LOD_TEXTURES ?? "webp";
const src = "public/models/characters";
const out = "public/models-opt/characters";
mkdirSync("/tmp/models-opt", { recursive: true });
if (!existsSync(out)) mkdirSync(out, { recursive: true });

const files = execSync(`ls ${src}/*.glb`).toString().trim().split("\n");
for (const f of files) {
  const base = basename(f);
  const tmp = `/tmp/models-opt/${base.replace(".glb", "-simp.glb")}`;
  const dst = `${out}/${base.replace(".glb", "-lod1.glb")}`;
  console.log(`--- ${base} ---`);
  execSync(`npx @gltf-transform/cli simplify "${f}" "${tmp}" --ratio ${ratio} --error 0.01`, { stdio: "inherit" });
  execSync(`npx @gltf-transform/cli optimize "${tmp}" "${dst}" --compress meshopt --texture-compress ${texCompress}`, { stdio: "inherit" });
  execSync(`node scripts/validate-compression.mjs "${f}" "${dst}"`, { stdio: "inherit" });
  execSync(`ls -lh "${f}" "${dst}"`, { stdio: "inherit" });
}
