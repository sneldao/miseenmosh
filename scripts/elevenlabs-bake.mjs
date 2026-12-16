#!/usr/bin/env node
/**
 * Bake brigade voice via the ElevenLabs API → the same files the game ships.
 *
 * The fal/Kokoro bake (assets/voice/bake.mjs) made the first chorus; this
 * re-cuts it with ElevenLabs premades and adds Petra's hinge lines — the
 * opening verdicts and the house-rule lines — as named mp3s the runtime
 * picks up through voice.ts's NAMED map. Generation happens HERE, at asset
 * time; the game ships the files and never calls ElevenLabs at runtime.
 *
 *   Petra   Alice (Xb7hH8MSUJpSbSDYk0k2) — clear, cut-glass, commands a pass
 *   Dimitri Brian (nPczCjzI2devNBz1zQrb) — deep, resonant, seen things
 *   Anwar   Will  (bIHbv24MWmeRgasZH58o) — lighter, younger energy
 *
 * Usage: ELEVENLABS_API_KEY=... node scripts/elevenlabs-bake.mjs
 * Cost: ~700 chars of TTS across 17 takes — a rounding error on a Creator plan.
 */

import { execFileSync, spawnSync } from "node:child_process";
import { mkdirSync, writeFileSync, existsSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const STEMS = join(ROOT, "assets/voice/stems-elevenlabs");
const OUT = join(ROOT, "public/voice");
mkdirSync(STEMS, { recursive: true });
mkdirSync(OUT, { recursive: true });

// TTS-scoped project key (`.env.local`, ELEVENLABS_API_KEY) or
// ELEVENLABS_BAKE_KEY. The old ~/.config/elevenlabs/key (29 Nov Creator mint)
// was revoked as of 16 Dec; the ~/.zshrc ELEVENLABS_API_KEY is the OLD maxed
// pro account — do not use it.
import { readFileSync } from "node:fs";
const ENV_PATH = join(ROOT, ".env.local");
const ENV_KEY = existsSync(ENV_PATH)
  ? (readFileSync(ENV_PATH, "utf8").match(/^\s*ELEVENLABS_API_KEY\s*=\s*["']?([^"'\n]+)/m)?.[1]?.trim() ?? null)
  : null;
const KEY = process.env.ELEVENLABS_BAKE_KEY || ENV_KEY;
if (!KEY) { console.error("no key in .env.local (ELEVENLABS_API_KEY) or ELEVENLABS_BAKE_KEY"); process.exit(1); }

const MODEL = "eleven_turbo_v2_5";
const VOICES = {
  petra: { id: "Xb7hH8MSUJpSbSDYk0k2", settings: { stability: 0.55, similarity_boost: 0.8, style: 0.25 } },
  dimitri: { id: "nPczCjzI2devNBz1zQrb", settings: { stability: 0.6, similarity_boost: 0.75, style: 0.15 } },
  anwar: { id: "bIHbv24MWmeRgasZH58o", settings: { stability: 0.5, similarity_boost: 0.75, style: 0.2 } },
};

// index = position in BRIGADE_RESPONSES (src/game/barks.ts) — keep in sync.
// ensemble: all three answer; solo: the muttered aside the line describes.
const CHORUS = [
  { idx: 0, text: "Yes, chef!", ensemble: true },
  { idx: 1, text: "Yes, chef.", ensemble: false, voice: "dimitri", rate: 0.92 },
  { idx: 2, text: "Heard, chef.", ensemble: true },
  { idx: 3, text: "On it, chef.", ensemble: true },
  { idx: 4, text: "Yes, chef!", ensemble: false, voice: "anwar", rate: 0.88, gain: 0.7 },
];

// Petra's hinge moments, named for voice.ts's NAMED map. These are the lines
// a judge hears at the two decisions that define a residency.
const LINES = [
  { key: "petra-opening-serve", text: "You saw it. You sent it anyway. I heard you." },
  { key: "petra-opening-sendback", text: "Dark pastry. Grey centre. You saw it. Back to me." },
  { key: "petra-opening-smash", text: "You saw it. Then you chose the tiles. So did I." },
  { key: "petra-rule-double", text: "Double shift. Bring a broom." },
  { key: "petra-rule-nobin", text: "No bin. Cook everything." },
  { key: "petra-rule-shortfuse", text: "Short fuse. Move." },
  { key: "petra-rule-none", text: "Play it straight. Good." },
  // The service chyrons (src/game/introCopy.ts) — already spoken through
  // speakLine, so exact-text matches pick these up the moment they land.
  { key: "petra-chyron-first", text: "Service, chef. First plate is honest." },
  { key: "petra-chyron-second", text: "Second one — turn it. Then judge." },
  // Petra's coaching notes (src/game/serviceReview.ts petraCoachingNote) —
  // silent text until now; the note is the one fixed line a failing night
  // earns, and it is written in her voice. Slow, tired, precise.
  { key: "petra-note-walkouts", text: "Call tickets in ones. A station drowns at three, and a drowning station burns — and then it leaves." },
  { key: "petra-note-misses", text: "The rail is not a shelf. Oldest docket first: call it, fire it, judge it. Then the next one." },
  { key: "petra-note-smashed", text: "The tiles cost twelve pounds a plate. Send it back instead — it comes out golden the second time." },
  { key: "petra-note-served", text: "Inspect before you judge. The plate tells you everything; you only have to look." },
];


// The pass calls the room (src/game/state.ts shoutLine): the fire call on
// every ticket and SERVICE on every clean plate. Keys are the exact strings
// shoutLine builds — the spoken take drops the menu's parenthetical poetry
// into natural kitchen short-hand. All Petra: the pass is her voice.
const PASS_CALLS = [
  { key: "petra-fire-scallop",   match: "Firing Scallop, one!",           text: "Firing scallop, one!" },
  { key: "petra-fire-wellington",match: "Firing Beef Wellington!",        text: "Firing Wellington!" },
  { key: "petra-fire-mullet",    match: "Firing Red mullet, crying!",     text: "Firing mullet — crying!" },
  { key: "petra-fire-risotto",   match: "Firing Risotto (stood up)!",     text: "Firing risotto — stood up!" },
  { key: "petra-fire-lambsauce", match: "Firing Lamb sauce (missing)!",   text: "Firing lamb sauce — missing!" },
  { key: "petra-fire-pommes",    match: "Firing Pommes purée!",           text: "Firing pommes purée!" },
  { key: "petra-fire-foie",      match: "Firing Foie torchon!",           text: "Firing foie torchon!" },
  { key: "petra-fire-souffle",   match: "Firing Soufflé (weeping)!",      text: "Firing soufflé — weeping!" },
  { key: "petra-fire-tart",      match: "Firing Tart of the day!",        text: "Firing tart of the day!" },
  { key: "petra-service-call",   match: "Service!",                       text: "Service!" },
];

// Petra's untargeted rage (CHEF_BARKS in src/game/barks.ts) — the fixed
// strings, index-keyed like the chorus so voice.ts wiring stays mechanical.
// The templated station/grudge barks carry cook names and stay text-only.
const CHEF_BARK_LINES = [
  "IT'S STILL RAW.",
  "WHERE'S THE LAMB SAUCE?",
  "Perfection is a thousand small things. Do one of them.",
  "It's not the pan. It's you.",
  "My grandmother plates faster. She's dead.",
  "The pass does not forgive.",
  "Season it like you mean it.",
  "This is a kitchen, not a group therapy session.",
  "You're so raw you're still swimming.",
  "This wouldn't pass at a food fight.",
  "It needs… everything.",
  "The garnish gave up. Like you.",
  "I have seen better technique in a food blender.",
  "One day you'll make me proud. It is not today.",
];

async function tts(text, who, rate = 1.0) {
  const v = VOICES[who];
  const res = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${v.id}`, {
    method: "POST",
    headers: { "xi-api-key": KEY, "Content-Type": "application/json" },
    body: JSON.stringify({
      text,
      model_id: MODEL,
      voice_settings: { ...v.settings, use_speaker_boost: true },
    }),
  });
  if (!res.ok) throw new Error(`elevenlabs ${res.status}: ${await res.text()}`);
  return Buffer.from(await res.arrayBuffer());
}

const stem = (name, who) => join(STEMS, `${name}-${who}.mp3`);

for (const line of CHORUS) {
  const name = `chorus-${line.idx}`;
  const speakers = line.ensemble ? Object.keys(VOICES) : [line.voice];
  const files = [];
  for (const who of speakers) {
    const path = stem(name, who);
    if (!existsSync(path)) {
      console.log(`gen ${name} ${who}: "${line.text}"`);
      writeFileSync(path, await tts(line.text, who, line.rate ?? 1.0));
    }
    files.push({ who, path });
  }
  const out = join(OUT, `${name}.mp3`);
  const inputs = files.flatMap((f) => ["-i", f.path]);
  const filters = files.map((f, i) => `[${i}:a]adelay=${i * 90}|${i * 90},volume=${line.gain ?? 1}[a${i}]`);
  filters.push(`${files.map((_, i) => `[a${i}]`).join("")}amix=inputs=${files.length}:normalize=0,loudnorm=I=-19:TP=-1.5:LRA=11`);
  execFileSync("ffmpeg", ["-y", ...inputs, "-filter_complex", filters.join(";"), "-c:a", "libmp3lame", "-q:a", "4", out], { stdio: "pipe" });
  console.log(`  → public/voice/${name}.mp3 (${files.map((f) => f.who).join("+")})`);
}

const named = {};
for (const line of LINES) {
  const path = stem(line.key, "petra");
  if (!existsSync(path)) {
    console.log(`gen ${line.key}: "${line.text}"`);
    writeFileSync(path, await tts(line.text, "petra"));
  }
  execFileSync("ffmpeg", ["-y", "-i", path, "-af", "loudnorm=I=-19:TP=-1.5:LRA=11", "-c:a", "libmp3lame", "-q:a", "4", join(OUT, `${line.key}.mp3`)], { stdio: "pipe" });
  named[line.key] = `${line.key}.mp3`;
  console.log(`  → public/voice/${line.key}.mp3 (petra)`);
}


for (const line of PASS_CALLS) {
  const path = stem(line.key, "petra");
  if (!existsSync(path)) {
    console.log(`gen ${line.key}: "${line.text}"`);
    writeFileSync(path, await tts(line.text, "petra"));
  }
  execFileSync("ffmpeg", ["-y", "-i", path, "-af", "loudnorm=I=-19:TP=-1.5:LRA=11", "-c:a", "libmp3lame", "-q:a", "4", join(OUT, `${line.key}.mp3`)], { stdio: "pipe" });
  named[line.key] = `${line.key}.mp3`;
  console.log(`  → public/voice/${line.key}.mp3 (petra)`);
}

// Z1 station takeovers (D7, v45): each cook in their own baked voice, one
// line. Keys are the stems the runtime maps in src/game/takeover.ts.
const TAKEOVERS = [
  { key: "takeover-petra", who: "petra", text: "Caught it." },
  { key: "takeover-dimitri", who: "dimitri", text: "I saw it split." },
  { key: "takeover-anwar", who: "anwar", text: "I'm staying." },
];

// The takeover lines are one-second clips: single-pass loudnorm undershoots
// them (anwar landed -21.5 LUFS, outside the -19 ±0.8 mix gate). Measure with
// ebur128, apply gain into a limiter, and re-measure until it lands.
function measureLufs(path) {
  const res = spawnSync("ffmpeg", ["-hide_banner", "-i", path, "-af", "ebur128=peak=true", "-f", "null", "-"], { encoding: "utf8" });
  const tail = (res.stderr ?? "").slice(Math.max(0, (res.stderr ?? "").lastIndexOf("Summary:")));
  const lufs = Number(tail.match(/I:\s*(-?[\d.]+) LUFS/)?.[1]);
  const tp = Number(tail.match(/Peak:\s*(-?[\d.]+) dBFS/)?.[1]);
  return { lufs, tp };
}
function normalizeClip(src, out) {
  let gain = -19 - measureLufs(src).lufs;
  for (let i = 0; i < 4; i++) {
    const af = `volume=${gain.toFixed(2)}dB,alimiter=limit=0.84:attack=5:release=60:level=false`;
    execFileSync("ffmpeg", ["-y", "-i", src, "-af", af, "-c:a", "libmp3lame", "-q:a", "4", out], { stdio: "pipe" });
    const { lufs, tp } = measureLufs(out);
    if (Math.abs(lufs + 19) <= 0.15 && tp <= -1.1) break;
    gain += -19 - lufs;
  }
}

for (const line of TAKEOVERS) {
  const path = stem(line.key, line.who);
  if (!existsSync(path)) {
    console.log(`gen ${line.key} (${line.who}): "${line.text}"`);
    writeFileSync(path, await tts(line.text, line.who));
  }
  normalizeClip(path, join(OUT, `${line.key}.mp3`));
  named[line.key] = `${line.key}.mp3`;
  console.log(`  → public/voice/${line.key}.mp3 (${line.who})`);
}

for (let i = 0; i < CHEF_BARK_LINES.length; i++) {
  const key = `petra-bark-${i}`;
  const path = stem(key, "petra");
  if (!existsSync(path)) {
    console.log(`gen ${key}: "${CHEF_BARK_LINES[i]}"`);
    writeFileSync(path, await tts(CHEF_BARK_LINES[i], "petra"));
  }
  execFileSync("ffmpeg", ["-y", "-i", path, "-af", "loudnorm=I=-19:TP=-1.5:LRA=11", "-c:a", "libmp3lame", "-q:a", "4", join(OUT, `${key}.mp3`)], { stdio: "pipe" });
  named[key] = `${key}.mp3`;
  console.log(`  → public/voice/${key}.mp3 (petra)`);
}

writeFileSync(join(OUT, "manifest.json"), JSON.stringify({
  chorus: CHORUS.map((l) => `chorus-${l.idx}.mp3`),
  lines: named,
  baked_by: "scripts/elevenlabs-bake.mjs (ElevenLabs eleven_turbo_v2_5)",
}, null, 2) + "\n");
console.log("done → public/voice/manifest.json");
