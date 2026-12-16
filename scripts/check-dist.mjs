#!/usr/bin/env node
/**
 * Re-verify a built dist/ against its receipt: missing file, extra file,
 * byte-length or sha256 mismatch fails the run and names the file.
 *
 * Usage: node scripts/check-dist.mjs [distDir] [receiptFile]
 */
import { createHash } from "node:crypto";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const DIST = resolve(ROOT, process.argv[2] ?? "dist");
const RECEIPT = resolve(
  ROOT,
  process.argv[3] ?? join(DIST, "RECEIPT.json"),
);
const RECEIPT_NAME = "RECEIPT.json";
const sha = (buf) => createHash("sha256").update(buf).digest("hex");

function listFiles(dir, base = dir, acc = []) {
  for (const name of readdirSync(dir).sort()) {
    if (name.startsWith("._")) continue;
    const p = join(dir, name);
    const st = statSync(p);
    if (st.isDirectory()) listFiles(p, base, acc);
    else acc.push(relative(base, p).split("\\").join("/"));
  }
  return acc;
}

if (!existsSync(RECEIPT)) {
  console.error(`dist: receipt missing at ${RECEIPT}`);
  process.exit(1);
}
const receipt = JSON.parse(readFileSync(RECEIPT, "utf8"));
const expected = receipt.files ?? {};
const onDisk = listFiles(DIST).filter((f) => f !== RECEIPT_NAME);
const failures = [];

for (const [rel, e] of Object.entries(expected)) {
  if (!onDisk.includes(rel)) {
    failures.push(`missing from dist: ${rel}`);
    continue;
  }
  const buf = readFileSync(join(DIST, rel));
  if (buf.length !== e.bytes) failures.push(`size mismatch: ${rel}`);
  if (sha(buf) !== e.sha256) failures.push(`hash mismatch: ${rel}`);
}
for (const rel of onDisk) {
  if (!expected[rel]) failures.push(`unexpected file in dist: ${rel}`);
}

if (failures.length) {
  console.error(`dist: ${failures.length} failure(s) against ${receipt.buildId}`);
  for (const f of failures) console.error(`  ${f}`);
  process.exit(1);
}
console.log(
  `dist: ${onDisk.length} files match receipt ${receipt.buildId} (${receipt.commit}${receipt.dirty ? " +dirty" : ""})`,
);
