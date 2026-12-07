#!/usr/bin/env node
/**
 * Bake the kitchen's service chatter — the room talking to itself.
 *
 * Uses ElevenLabs' v3 text-to-dialogue: a call and its answer are one take
 * with natural kitchen timing, not two clips glued with an adelay. The game
 * ships the mp3s; nothing calls the API at runtime.
 *
 *   anwar   Will   (bIHbv24MWmeRgasZH58o) — bright, young, calls the walk
 *   dimitri Brian  (nPczCjzI2devNBz1zQrb) — deep, dry, answers without looking up
 *
 * Key resolution: ELEVENLABS_API_KEY → .env.local → ~/.config/elevenlabs/key.
 * (The ~/.config key was revoked in Dec; .env.local's restricted key still
 * has text_to_speech. It lacks user_read — subscription checks will 401,
 * generation will not.)
 *
 * Usage: node scripts/elevenlabs-chatter.mjs
 */

import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const STEMS = join(ROOT, "assets/voice/stems-chatter");
const OUT = join(ROOT, "public/voice");
mkdirSync(STEMS, { recursive: true });
mkdirSync(OUT, { recursive: true });

function findKey() {
  if (process.env.ELEVENLABS_API_KEY) return process.env.ELEVENLABS_API_KEY;
  try {
    const env = readFileSync(join(ROOT, ".env.local"), "utf8");
    const m = env.match(/^ELEVENLABS_API_KEY=(.+)$/m);
    if (m) return m[1].trim().replace(/^"|"$/g, "");
  } catch {}
  const fallback = `${process.env.HOME}/.config/elevenlabs/key`;
  if (existsSync(fallback)) return readFileSync(fallback, "utf8").trim();
  return null;
}
const KEY = findKey();
if (!KEY) {
  console.error("no ElevenLabs key (ELEVENLABS_API_KEY / .env.local / ~/.config)");
  process.exit(1);
}

const MODEL = "eleven_v3";
const ANWAR = "bIHbv24MWmeRgasZH58o";
const DIMITRI = "nPczCjzI2devNBz1zQrb";

// Exchanges: the call and its answer live in one dialogue take, so the reply
// lands on the model's own beat. Text is the score, not a transcript — v3
// keeps the overlap of a working pass.
const EXCHANGES = [
  { key: "chatter-order-up", lines: [
    { who: ANWAR, text: "Order up! Table four walking!" },
    { who: DIMITRI, text: "Heard, chef." },
  ] },
  { key: "chatter-fire-two", lines: [
    { who: DIMITRI, text: "Fire two, chef. Both at once." },
    { who: ANWAR, text: "On it!" },
  ] },
  { key: "chatter-behind", lines: [
    { who: DIMITRI, text: "Behind — hot pan! Hot pan!" },
    { who: ANWAR, text: "Sharp, sharp." },
  ] },
  { key: "chatter-two-minutes", lines: [
    { who: ANWAR, text: "Two minutes on the fish, chef!" },
    { who: DIMITRI, text: "Yes, chef." },
  ] },
];

// Solo takes: the mutter between courses, and the quiet praise a good fire
// earns. Dry, low, half under the extractor fan.
const SOLOS = [
  { key: "chatter-souffle", who: DIMITRI, text: "Every night with the soufflé. Every single night." },
  { key: "chatter-six-covers", who: DIMITRI, text: "Six covers, one pan. Again." },
  { key: "chatter-tickets", who: ANWAR, text: "These tickets are having a laugh." },
  { key: "chatter-peach", who: ANWAR, text: "That plate's a peach, chef." },
  { key: "chatter-clean-fire", who: DIMITRI, text: "Clean fire. Clean pass. Don't jinx it." },
  { key: "chatter-flying", who: ANWAR, text: "We're flying tonight, chef. We're actually flying." },
];

async function dialogue(lines) {
  const res = await fetch("https://api.elevenlabs.io/v1/text-to-dialogue", {
    method: "POST",
    headers: { "xi-api-key": KEY, "Content-Type": "application/json" },
    body: JSON.stringify({
      inputs: lines.map((l) => ({ text: l.text, voice_id: l.who })),
      model_id: MODEL,
    }),
  });
  if (!res.ok) throw new Error(`elevenlabs dialogue ${res.status}: ${await res.text()}`);
  return Buffer.from(await res.arrayBuffer());
}

async function tts(text, who) {
  const res = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${who}`, {
    method: "POST",
    headers: { "xi-api-key": KEY, "Content-Type": "application/json" },
    body: JSON.stringify({ text, model_id: MODEL }),
  });
  if (!res.ok) throw new Error(`elevenlabs tts ${res.status}: ${await res.text()}`);
  return Buffer.from(await res.arrayBuffer());
}

const manifest = {};

for (const ex of EXCHANGES) {
  const path = join(STEMS, `${ex.key}.mp3`);
  if (!existsSync(path)) {
    console.log(`gen ${ex.key}: ${ex.lines.map((l) => `"${l.text}"`).join(" / ")}`);
    writeFileSync(path, await dialogue(ex.lines));
  }
  execFileSync("ffmpeg", ["-y", "-i", path, "-af", "loudnorm=I=-19:TP=-1.5:LRA=11", "-c:a", "libmp3lame", "-q:a", "4", join(OUT, `${ex.key}.mp3`)], { stdio: "pipe" });
  manifest[ex.lines[0].text] = `${ex.key}.mp3`;
  console.log(`  → public/voice/${ex.key}.mp3`);
}

for (const s of SOLOS) {
  const path = join(STEMS, `${s.key}.mp3`);
  if (!existsSync(path)) {
    console.log(`gen ${s.key}: "${s.text}"`);
    writeFileSync(path, await tts(s.text, s.who));
  }
  execFileSync("ffmpeg", ["-y", "-i", path, "-af", "loudnorm=I=-19:TP=-1.5:LRA=11", "-c:a", "libmp3lame", "-q:a", "4", join(OUT, `${s.key}.mp3`)], { stdio: "pipe" });
  manifest[s.text] = `${s.key}.mp3`;
  console.log(`  → public/voice/${s.key}.mp3`);
}

writeFileSync(join(OUT, "chatter-manifest.json"), JSON.stringify({
  takes: manifest,
  baked_by: "scripts/elevenlabs-chatter.mjs (ElevenLabs eleven_v3 text-to-dialogue)",
}, null, 2) + "\n");
console.log("done → public/voice/chatter-manifest.json");
