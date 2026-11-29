#!/usr/bin/env node
/** Bake game music via ElevenLabs music generation → mp3s.
 *
 *  Asset-time only; the game ships files, never calls a network at runtime.
 *  Stems in assets/music/stems/, normalized finals in assets/music/final/.
 *  Ledgered to docs/devlog/audio-production-ledger.json.
 *
 *  Cost: music is the priciest ElevenLabs primitive — metered per generation.
 *  Pilot-first: one track, owner listens, then batch.
 *
 *  Usage: node assets/music/bake.mjs [key ...] */

import { mkdirSync, readFileSync, writeFileSync, existsSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { createHash } from "node:crypto";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "../..");
const STEMS = join(ROOT, "assets/music/stems");
const FINAL = join(ROOT, "assets/music/final");
const LEDGER = join(ROOT, "docs/devlog/audio-production-ledger.json");
for (const d of [STEMS, FINAL]) mkdirSync(d, { recursive: true });

const KEY_PATH = `${process.env.HOME}/.config/elevenlabs/key`;
const KEY = process.env.ELEVENLABS_BAKE_KEY
  || (existsSync(KEY_PATH) ? readFileSync(KEY_PATH, "utf8").trim() : null);
if (!KEY) { console.error("no key at ~/.config/elevenlabs/key"); process.exit(1); }

const API = "https://api.elevenlabs.io/v1/music";

/** The game's musical identity comes from its synth walking-bass swing at
 *  132 bpm — the bake must read as the same band, grown up. Late-night
 *  service jazz: felt more than heard, tension under the sway. */
const CATALOG = {
  "title-loop": {
    prompt: "Late-night restaurant jazz trio, upright walking bass, brushed drums, sparse smoky piano comping, minor key with quiet tension underneath, the room after service when the tickets start flying, no vocals, no horns, understated, loopable, medium tempo swing",
    length_ms: 60000,
    note: "title/menu bed — replaces or underlays the synth band",
  },
};

function sha256(buf) {
  return createHash("sha256").update(buf).digest("hex");
}

function readLedger() {
  return JSON.parse(readFileSync(LEDGER, "utf8"));
}

const keys = process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(CATALOG);
const ledger = readLedger();

for (const key of keys) {
  const spec = CATALOG[key];
  if (!spec) { console.error(`unknown music key: ${key}`); continue; }
  const stem = join(STEMS, `${key}.mp3`);
  if (existsSync(stem)) { console.log(`skip ${key} — stem exists`); continue; }
  console.log(`composing ${key} (${spec.length_ms / 1000}s) — ${spec.note}`);
  const t0 = Date.now();
  const res = await fetch(API, {
    method: "POST",
    headers: { "xi-api-key": KEY, "Content-Type": "application/json" },
    body: JSON.stringify({ prompt: spec.prompt, music_length_ms: spec.length_ms }),
  });
  if (!res.ok) { console.error(`elevenlabs ${res.status}: ${await res.text()}`); process.exit(1); }
  const buf = Buffer.from(await res.arrayBuffer());
  writeFileSync(stem, buf);
  ledger.jobs.push({
    id: `music-${key}-01`,
    provider: "elevenlabs",
    model: "music generation",
    method: "POST /v1/music",
    prompt: spec.prompt,
    length_ms: spec.length_ms,
    status: "pilot_requires_listening_review",
    output: `assets/music/stems/${key}.mp3`,
    bytes: buf.length,
    sha256: sha256(buf),
    elapsed_ms: Date.now() - t0,
    cost_credits: "unknown — read from usage dashboard",
    generated_at: new Date().toISOString(),
    licence: "ElevenLabs output, commercial use permitted on paid plan — retain terms snapshot",
  });
  // normalize music gently: musical dynamics preserved, just a ceiling + trim
  const out = join(FINAL, `${key}.mp3`);
  execFileSync("ffmpeg", [
    "-y", "-v", "error", "-i", stem,
    "-af", "loudnorm=I=-20:TP=-1.5:LRA=14",
    "-codec:a", "libmp3lame", "-q:a", "3",
    out,
  ]);
  console.log(`  → stem ${(buf.length / 1024).toFixed(0)} KB, final normalized`);
}

writeFileSync(LEDGER, JSON.stringify(ledger, null, 2) + "\n");
console.log(`ledger: ${ledger.jobs.length} jobs`);
