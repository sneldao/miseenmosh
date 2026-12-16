#!/usr/bin/env node
/**
 * Verify sources.json against the tree: a missing entry, an orphan entry, or a
 * hash/byte mismatch fails the run and names the file.
 *
 * Usage: node scripts/check-sources.mjs
 */
import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { discoverRuntimeAssets, sha256File } from "./lib/runtime-assets.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const FILE = join(ROOT, "sources.json");
if (!existsSync(FILE)) {
  console.error("sources: sources.json missing — run scripts/build-sources.mjs");
  process.exit(1);
}
const { entries = {} } = JSON.parse(readFileSync(FILE, "utf8"));
const assets = new Set(discoverRuntimeAssets(ROOT));
const failures = [];

for (const rel of assets) {
  const e = entries[rel];
  if (!e) {
    failures.push(`missing entry: ${rel}`);
    continue;
  }
  if (!e.license || !e.source) failures.push(`no licence/source: ${rel}`);
  if (!existsSync(join(ROOT, rel))) {
    failures.push(`listed asset does not exist: ${rel}`);
    continue;
  }
  const { sha256, bytes } = sha256File(ROOT, rel);
  if (e.sha256 !== sha256 || e.bytes !== bytes) {
    failures.push(`hash mismatch: ${rel}`);
  }
}
for (const rel of Object.keys(entries)) {
  if (!assets.has(rel)) failures.push(`orphan entry: ${rel}`);
}

if (failures.length) {
  console.error(`sources: ${failures.length} failure(s)`);
  for (const f of failures) console.error(`  ${f}`);
  process.exit(1);
}
console.log(`sources: ${assets.size} shipped runtime assets match sources.json`);
