#!/usr/bin/env node
/**
 * Write a build receipt for dist/: commit, entry script, and sha256 + bytes of
 * every shipped file. Then re-open the receipt from disk and re-hash every
 * entry (round-trip assert) and zlib gunzip-round-trip each JS bundle.
 *
 * The receipt is local-only, never shipped: it is written into dist/ for
 * check-dist.mjs and the live parity script; copy it out and delete
 * dist/RECEIPT.json before deploying.
 *
 * Usage: node scripts/build-receipt.mjs [distDir] [outFile]
 */
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { gunzipSync, gzipSync } from "node:zlib";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const DIST = resolve(ROOT, process.argv[2] ?? "dist");
const OUT = resolve(ROOT, process.argv[3] ?? join(DIST, "RECEIPT.json"));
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

const fail = (msg) => {
  console.error(`receipt: ${msg}`);
  process.exit(1);
};

if (!existsSync(DIST)) fail(`no dist directory at ${DIST}`);
const files = listFiles(DIST).filter((f) => f !== RECEIPT_NAME);
if (!files.length) fail("dist is empty");

// sandbox builds have no .git: pass the commit/dirty state in the environment
let commit = process.env.BUILD_COMMIT ?? "no-git";
let dirty = process.env.BUILD_DIRTY === "1";
if (!process.env.BUILD_COMMIT) {
  try {
    commit = execFileSync("git", ["rev-parse", "--short", "HEAD"], {
      cwd: ROOT,
      encoding: "utf8",
    }).trim();
    dirty =
      execFileSync("git", ["status", "--porcelain", "--untracked-files=no"], {
        cwd: ROOT,
        encoding: "utf8",
      }).trim().length > 0;
  } catch {
    /* not a git checkout */
  }
}

const indexHtml = existsSync(join(DIST, "index.html"))
  ? readFileSync(join(DIST, "index.html"), "utf8")
  : "";
const entryMatch = indexHtml.match(/<script[^>]+type="module"[^>]+src="([^"]+)"/);
const entry = entryMatch ? entryMatch[1].replace(/^\.\//, "") : null;
if (!entry || !files.includes(entry)) fail(`index entry script not found: ${entry}`);

const entries = {};
let total = 0;
for (const rel of files) {
  const buf = readFileSync(join(DIST, rel));
  total += buf.length;
  entries[rel] = { sha256: sha(buf), bytes: buf.length };
}
const digest = sha(
  Object.entries(entries)
    .map(([k, v]) => `${k}:${v.sha256}`)
    .join("\n"),
);
const buildId = `${commit}${dirty ? "+dirty" : ""}-${digest.slice(0, 12)}`;

const receipt = {
  buildId,
  commit,
  dirty,
  builtAt: new Date().toISOString(),
  entry,
  totalBytes: total,
  fileCount: files.length,
  files: entries,
};
writeFileSync(OUT, JSON.stringify(receipt, null, 2) + "\n");

// --- round trip: re-open from disk and re-hash every entry ---------------
const reopened = JSON.parse(readFileSync(OUT, "utf8"));
const onDisk = listFiles(DIST).filter((f) => f !== RECEIPT_NAME);
if (onDisk.length !== Object.keys(reopened.files).length)
  fail(
    `round-trip file count ${onDisk.length} != receipt ${Object.keys(reopened.files).length}`,
  );
for (const rel of onDisk) {
  const e = reopened.files[rel];
  if (!e) fail(`round-trip: unlisted file ${rel}`);
  const buf = readFileSync(join(DIST, rel));
  if (e.bytes !== buf.length || e.sha256 !== sha(buf))
    fail(`round-trip: hash changed on re-read: ${rel}`);
  if (rel.endsWith(".js")) {
    // every JS bundle survives a gzip → gunzip cycle byte for byte
    const round = gunzipSync(gzipSync(buf)).toString("base64");
    if (round !== buf.toString("base64"))
      fail(`zlib round-trip mismatch: ${rel}`);
  }
}
console.log(
  `receipt: ${buildId} · ${files.length} files · ${(total / 1048576).toFixed(2)} MB · entry ${entry}`,
);
console.log(`receipt: written ${relative(ROOT, OUT)} (local-only — remove dist/RECEIPT.json before deploy)`);
