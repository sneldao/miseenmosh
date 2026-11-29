#!/usr/bin/env node
/** Bake kitchen SFX via ElevenLabs sound-generation → normalized mp3s.
 *
 *  Same doctrine as assets/voice/bake.mjs: generation happens HERE at
 *  asset time; the game ships the files and never calls a network at
 *  runtime. Raw takes land in assets/sfx/stems/, loudness-normalized
 *  finals in assets/sfx/final/. Nothing is copied into public/ until the
 *  game integration wires it.
 *
 *  Key: ~/.config/elevenlabs/key (Creator-account scoped key minted 29 Nov).
 *  The ~/.zshrc ELEVENLABS_API_KEY is the OLD maxed pro account — do not use.
 *  Cost: 30 credits per generation on the existing subscription, no marginal
 *  cash; every generation is logged to docs/devlog/audio-production-ledger.json.
 *
 *  Usage: node assets/sfx/bake.mjs [key ...]   (default: everything missing)
 *         node assets/sfx/bake.mjs --normalize-only */

import { mkdirSync, readFileSync, writeFileSync, existsSync, copyFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { createHash } from "node:crypto";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "../..");
const STEMS = join(ROOT, "assets/sfx/stems");
const FINAL = join(ROOT, "assets/sfx/final");
const PILOT = join(ROOT, "assets/sfx/pilot");
const LEDGER = join(ROOT, "docs/devlog/audio-production-ledger.json");
for (const d of [STEMS, FINAL]) mkdirSync(d, { recursive: true });

const KEY_PATH = `${process.env.HOME}/.config/elevenlabs/key`;
const KEY = process.env.ELEVENLABS_BAKE_KEY
  || (existsSync(KEY_PATH) ? readFileSync(KEY_PATH, "utf8").trim() : null);
if (!KEY) { console.error("no key at ~/.config/elevenlabs/key"); process.exit(1); }

const API = "https://api.elevenlabs.io/v1/sound-generation";

/** Every prompt names the acoustic space — one working professional kitchen —
 *  so the batch shares a room tone. Keys match src/game/sound.ts `Sfx`.
 *  Musical motifs (pass/sting/review) and the hush duck are NOT here: they
 *  belong to the music bake and the mixer respectively. */
const CATALOG = {
  // -- the pilot five (approved by ear, 29 Nov) --
  shatter: { text: "A ceramic plate smashed hard onto a tiled restaurant kitchen floor, sharp shattering crash, pieces scattering and settling, no reverb tail, close mic", duration: 2.5 },
  sear: { text: "Meat hitting a hot steel pan in a professional kitchen, immediate aggressive sizzle and crackle, continuous frying, close mic, no voices", duration: 4.0 },
  print: { text: "Restaurant order ticket printer printing, dot matrix mechanical chatter, then the paper tear-off rip, close mic in a kitchen pass", duration: 3.0 },
  bell: { text: "A single sharp strike of a stainless steel service bell on a restaurant kitchen pass, bright metallic ding with short natural decay", duration: 1.5 },
  chop: { text: "Rhythmic knife chopping vegetables on a wooden cutting board, three clean confident chops, professional kitchen, close mic", duration: 2.5 },
  // -- the batch --
  slam: { text: "A heavy ceramic plate slammed down hard onto a stainless steel restaurant pass, deep thunk with a short ceramic rattle, close mic", duration: 1.5 },
  rip: { text: "A single sheet of paper being ripped in half sharply, crisp tear, close mic, dry", duration: 1.0 },
  gasp: { text: "A small group of restaurant diners gasping softly in surprise, sharp intake of breath, no words, a few metres away in a small dining room", duration: 1.5 },
  flash: { text: "A phone camera shutter click, bright electronic blip and mechanical shutter tick, close mic, dry", duration: 1.0 },
  applause: { text: "A handful of people clapping appreciatively in a small restaurant dining room, sparse polite applause, six or seven claps, warm room", duration: 3.0 },
  hiss: { text: "Steam escaping under pressure in a kitchen, sharp sustained hiss fading out, close mic, no voices", duration: 2.0 },
  whisk: { text: "A wire whisk beating rapidly inside a stainless steel mixing bowl, fast rhythmic metallic stirring, three quick bursts, close mic", duration: 2.0 },
  rattle: { text: "A ceramic plate wobbling and rattling on a steel countertop, low ceramic chatter twice, close mic", duration: 1.5 },
  step: { text: "A single soft shoe step on restaurant kitchen tile, quiet leather sole scuff, close mic, dry", duration: 0.8 },
  clatter: { text: "Crockery grabbed in a hurry, two plates knocking together with a faint ceramic ring, close mic in a kitchen", duration: 1.2 },
  splash: { text: "Dirty plates plunged into a deep sink of water at a restaurant wash-up, heavy splash and water slosh, close mic", duration: 2.0 },
  knife: { text: "A single bright ting of a chef knife blade striking a wooden board, sharp metallic ring with a soft cut tick, close mic", duration: 1.0 },
  boardTap: { text: "A single wooden tap knuckles on a butcher block, soft wooden knock, quiet mise en place punctuation, close mic", duration: 0.8 },
};

function sha256(buf) {
  return createHash("sha256").update(buf).digest("hex");
}

function readLedger() {
  if (!existsSync(LEDGER)) {
    return {
      scope: "Audio production — ElevenLabs direct (SFX, music, voice fragments)",
      approval: "Owner: 'use elevenlabs directly for elevenlabs related work … i am on the creator plan, logged in' (29 Nov). Pilot approved by ear ('they sound good, go ahead'), batch authorized same message.",
      providers: {
        elevenlabs: {
          account: "Creator plan workspace, scoped key miseenmosh-bakes in ~/.config/elevenlabs/key",
          cost_basis: "subscription credits, no marginal cash",
        },
      },
      jobs: [],
    };
  }
  return JSON.parse(readFileSync(LEDGER, "utf8"));
}

async function generate(spec) {
  const res = await fetch(API, {
    method: "POST",
    headers: { "xi-api-key": KEY, "Content-Type": "application/json" },
    body: JSON.stringify({
      text: spec.text,
      duration_seconds: spec.duration,
      prompt_influence: 0.4,
    }),
  });
  if (!res.ok) throw new Error(`elevenlabs ${res.status}: ${await res.text()}`);
  return Buffer.from(await res.arrayBuffer());
}

/** Normalize one stem into final/: loudnorm to -16 LUFS, true peak ceiling
 *  -1.5 dB, silence trimmed from the tail. One pass, mono-mix preserved. */
function normalize(key) {
  const src = join(STEMS, `${key}.mp3`);
  const out = join(FINAL, `${key}.mp3`);
  if (!existsSync(src)) return null;
  execFileSync("ffmpeg", [
    "-y", "-v", "error", "-i", src,
    "-af", "loudnorm=I=-16:TP=-1.5:LRA=11,atrim=start=0,silenceremove=start_periods=1:start_threshold=-50dB,areverse,silenceremove=start_periods=1:start_threshold=-45dB,areverse",
    "-codec:a", "libmp3lame", "-q:a", "4",
    out,
  ]);
  return out;
}

const args = process.argv.slice(2);
if (args[0] === "--normalize-only") {
  for (const key of Object.keys(CATALOG)) {
    const out = normalize(key);
    if (out) console.log(`normalized ${key}`);
  }
  process.exit(0);
}

const keys = args.length ? args : Object.keys(CATALOG);
const ledger = readLedger();
let baked = 0;

// adopt the approved pilot takes as stems instead of re-buying them
for (const key of ["shatter", "sear", "print", "bell", "chop"]) {
  const pilotFile = join(PILOT, `${key}.mp3`);
  const stem = join(STEMS, `${key}.mp3`);
  if (existsSync(pilotFile) && !existsSync(stem)) {
    copyFileSync(pilotFile, stem);
    console.log(`adopted pilot take as stem: ${key}`);
  }
}

for (const key of keys) {
  const spec = CATALOG[key];
  if (!spec) { console.error(`unknown sfx key: ${key}`); continue; }
  const stem = join(STEMS, `${key}.mp3`);
  if (!existsSync(stem)) {
    console.log(`baking ${key} (${spec.duration}s)`);
    const t0 = Date.now();
    const buf = await generate(spec);
    writeFileSync(stem, buf);
    ledger.jobs.push({
      id: `sfx-${key}-01`,
      provider: "elevenlabs",
      model: "sound-generation (SFX v2)",
      method: "POST /v1/sound-generation",
      prompt: spec.text,
      duration_seconds: spec.duration,
      game_key: key,
      status: "baked_requires_listening_review",
      output: `assets/sfx/stems/${key}.mp3`,
      bytes: buf.length,
      sha256: sha256(buf),
      elapsed_ms: Date.now() - t0,
      cost_credits: 30,
      generated_at: new Date().toISOString(),
      licence: "ElevenLabs output, commercial use permitted on paid plan — retain terms snapshot",
    });
    baked++;
    console.log(`  stem → ${(buf.length / 1024).toFixed(1)} KB`);
  }
  const out = normalize(key);
  if (out) console.log(`  final → assets/sfx/final/${key}.mp3`);
}

writeFileSync(LEDGER, JSON.stringify(ledger, null, 2) + "\n");
console.log(`done: ${baked} new generations, ledger ${ledger.jobs.length} jobs`);
