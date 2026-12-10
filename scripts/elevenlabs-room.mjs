#!/usr/bin/env node
/**
 * Bake the room's accents — the kitchen stops sounding like one room.
 *
 * The brigade's chatter and chorus takes are re-cut with native voices, and
 * the cooks get short takes in their mother tongue (voice-only texture on the
 * same channel as the chatter; never feed text):
 *
 *   Petra   Alice (Xb7hH8MSUJpSbSDYk0k2) — the pass stays the pass; her
 *           Italian is the same woman, so a "Cazzo!" never sounds possessed
 *   Dimitri Fatsis (cuab90umcstNgL8U7orz) — Athenian, warm and crisp; his
 *           English arrives with the accent still on it
 *   Anwar   Paulo  (aLFUti4k8YKvtQGXv0UO) — European Portuguese, diplomatic
 *           and friendly; Vamos, vamos! is the default setting
 *   commis  Victor (GPAQQPp9dazaB2bl4zg9) — Parisian; the classical "Oui,
 *           chef!" the trade still answers to, from the walk-in
 *
 * Chorus takes are overwritten in place (chorus-0..4.mp3) so the runtime
 * needs no new wiring; chatter takes keep their exact-text keys too.
 *
 * Key resolution: ELEVENLABS_API_KEY → .env.local → ~/.config/elevenlabs/key.
 * Generation happens HERE, at asset time; the game ships the mp3s.
 *
 * Usage: node scripts/elevenlabs-room.mjs
 */

import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const STEMS = join(ROOT, "assets/voice/stems-room");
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

const TTS_MODEL = "eleven_turbo_v2_5";
const DIALOGUE_MODEL = "eleven_v3";

const VOICES = {
  petra: {
    id: "Xb7hH8MSUJpSbSDYk0k2",
    settings: { stability: 0.55, similarity_boost: 0.8, style: 0.25 },
  },
  dimitri: {
    id: "cuab90umcstNgL8U7orz",
    settings: { stability: 0.6, similarity_boost: 0.75, style: 0.2 },
  },
  anwar: {
    id: "aLFUti4k8YKvtQGXv0UO",
    settings: { stability: 0.55, similarity_boost: 0.78, style: 0.2 },
  },
  commis: {
    id: "GPAQQPp9dazaB2bl4zg9",
    settings: { stability: 0.5, similarity_boost: 0.75, style: 0.25 },
  },
};

async function tts(text, who, rate = 1.0) {
  const v = VOICES[who];
  const res = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${v.id}`, {
    method: "POST",
    headers: { "xi-api-key": KEY, "Content-Type": "application/json" },
    body: JSON.stringify({
      text,
      model_id: TTS_MODEL,
      voice_settings: { ...v.settings, use_speaker_boost: true },
    }),
  });
  if (!res.ok) throw new Error(`elevenlabs tts ${res.status}: ${await res.text()}`);
  const buf = Buffer.from(await res.arrayBuffer());
  void rate; // the model reads punctuation; kept for parity with the chorus script
  return buf;
}

async function dialogue(lines) {
  const res = await fetch("https://api.elevenlabs.io/v1/text-to-dialogue", {
    method: "POST",
    headers: { "xi-api-key": KEY, "Content-Type": "application/json" },
    body: JSON.stringify({
      inputs: lines.map((l) => ({ text: l.text, voice_id: VOICES[l.who].id })),
      model_id: DIALOGUE_MODEL,
    }),
  });
  if (!res.ok) throw new Error(`elevenlabs dialogue ${res.status}: ${await res.text()}`);
  return Buffer.from(await res.arrayBuffer());
}

const normalize = (input, output) =>
  execFileSync(
    "ffmpeg",
    ["-y", "-i", input, "-af", "loudnorm=I=-19:TP=-1.5:LRA=11", "-c:a", "libmp3lame", "-q:a", "4", output],
    { stdio: "pipe" },
  );

// --- the existing chatter, re-cut with the room's real voices -------------
// Same text, same exact-text keys — voice.ts needs no change for these.
const EXCHANGES = [
  { key: "chatter-order-up", lines: [
    { who: "anwar", text: "Order up! Table four walking!" },
    { who: "dimitri", text: "Heard, chef." },
  ] },
  { key: "chatter-fire-two", lines: [
    { who: "dimitri", text: "Fire two, chef. Both at once." },
    { who: "anwar", text: "On it!" },
  ] },
  { key: "chatter-behind", lines: [
    { who: "dimitri", text: "Behind — hot pan! Hot pan!" },
    { who: "anwar", text: "Sharp, sharp." },
  ] },
  { key: "chatter-two-minutes", lines: [
    { who: "anwar", text: "Two minutes on the fish, chef!" },
    { who: "dimitri", text: "Yes, chef." },
  ] },
];

const SOLOS = [
  { key: "chatter-souffle", who: "dimitri", text: "Every night with the soufflé. Every single night." },
  { key: "chatter-six-covers", who: "dimitri", text: "Six covers, one pan. Again." },
  { key: "chatter-tickets", who: "anwar", text: "These tickets are having a laugh." },
  { key: "chatter-peach", who: "anwar", text: "That plate's a peach, chef." },
  { key: "chatter-clean-fire", who: "dimitri", text: "Clean fire. Clean pass. Don't jinx it." },
  { key: "chatter-flying", who: "anwar", text: "We're flying tonight, chef. We're actually flying." },
];

// --- the brigade answering the pass, in three accents ---------------------
// Overwrites public/voice/chorus-<idx>.mp3 in place; voice.ts finds them by
// index and speakChatterAnswer also plays these after a fire call.
const CHORUS = [
  { idx: 0, text: "Yes, chef!", ensemble: true },
  { idx: 1, text: "Yes, chef.", ensemble: false, voice: "dimitri", rate: 0.92 },
  { idx: 2, text: "Heard, chef.", ensemble: true },
  { idx: 3, text: "On it, chef.", ensemble: true },
  { idx: 4, text: "Yes, chef!", ensemble: false, voice: "anwar", rate: 0.88, gain: 0.7 },
];

// --- the mother tongue: one line each, voice-only ------------------------
// Petra's Italian is Alice's voice — the pass code-switches, she does not
// become somebody else. The brigade go home when they swear.
const NATIVE = [
  { key: "room-it-andiamo", who: "petra", text: "Andiamo!" },
  { key: "room-it-dai", who: "petra", text: "Dai, dai, dai!" },
  { key: "room-it-cazzo", who: "petra", text: "Cazzo!" },
  { key: "room-it-madonna", who: "petra", text: "Madonna mia…" },
  { key: "room-it-brava", who: "petra", text: "Brava. Brava." },
  { key: "room-el-opa", who: "dimitri", text: "Opa!" },
  { key: "room-el-ela", who: "dimitri", text: "Éla re!" },
  { key: "room-el-kala", who: "dimitri", text: "Kalá, kalá." },
  { key: "room-el-siga", who: "dimitri", text: "Sigá, sigá." },
  { key: "room-el-yamas", who: "dimitri", text: "Yamas!" },
  { key: "room-pt-vamos", who: "anwar", text: "Vamos, vamos!" },
  { key: "room-pt-boa", who: "anwar", text: "Boa!" },
  { key: "room-pt-jaesta", who: "anwar", text: "Já está, chef." },
  { key: "room-pt-calma", who: "anwar", text: "Calma, calma." },
  { key: "room-fr-oui", who: "commis", text: "Oui, chef!" },
  { key: "room-fr-magnifique", who: "commis", text: "Magnifique!" },
];

const chatterManifest = {};

for (const ex of EXCHANGES) {
  const stem = join(STEMS, `${ex.key}-v2.mp3`);
  if (!existsSync(stem)) {
    console.log(`gen ${ex.key}: ${ex.lines.map((l) => `"${l.text}" (${l.who})`).join(" / ")}`);
    writeFileSync(stem, await dialogue(ex.lines));
  }
  normalize(stem, join(OUT, `${ex.key}.mp3`));
  chatterManifest[ex.lines[0].text] = `${ex.key}.mp3`;
  console.log(`  → public/voice/${ex.key}.mp3`);
}

for (const s of SOLOS) {
  const stem = join(STEMS, `${s.key}-v2.mp3`);
  if (!existsSync(stem)) {
    console.log(`gen ${s.key}: "${s.text}" (${s.who})`);
    writeFileSync(stem, await tts(s.text, s.who));
  }
  normalize(stem, join(OUT, `${s.key}.mp3`));
  chatterManifest[s.text] = `${s.key}.mp3`;
  console.log(`  → public/voice/${s.key}.mp3`);
}

for (const line of CHORUS) {
  const name = `chorus-${line.idx}`;
  const speakers = line.ensemble ? ["petra", "dimitri", "anwar"] : [line.voice];
  const files = [];
  for (const who of speakers) {
    const path = join(STEMS, `${name}-${who}.mp3`);
    if (!existsSync(path)) {
      console.log(`gen ${name} ${who}: "${line.text}"`);
      writeFileSync(path, await tts(line.text, who, line.rate ?? 1.0));
    }
    files.push(path);
  }
  if (files.length === 1) {
    normalize(files[0], join(OUT, `${name}.mp3`));
  } else {
    const inputs = files.flatMap((f) => ["-i", f]);
    const filters = files.map(
      (_, i) => `[${i}:a]adelay=${i * 90}|${i * 90},volume=${line.gain ?? 1}[a${i}]`,
    );
    filters.push(
      `${files.map((_, i) => `[a${i}]`).join("")}amix=inputs=${files.length}:normalize=0,loudnorm=I=-19:TP=-1.5:LRA=11`,
    );
    execFileSync(
      "ffmpeg",
      ["-y", ...inputs, "-filter_complex", filters.join(";"), "-c:a", "libmp3lame", "-q:a", "4", join(OUT, `${name}.mp3`)],
      { stdio: "pipe" },
    );
  }
  console.log(`  → public/voice/${name}.mp3 (${speakers.join("+")})`);
}

const roomManifest = {};
for (const line of NATIVE) {
  const stem = join(STEMS, `${line.key}.mp3`);
  if (!existsSync(stem)) {
    console.log(`gen ${line.key}: "${line.text}" (${line.who})`);
    writeFileSync(stem, await tts(line.text, line.who));
  }
  normalize(stem, join(OUT, `${line.key}.mp3`));
  roomManifest[line.text] = `${line.key}.mp3`;
  console.log(`  → public/voice/${line.key}.mp3 (${line.who})`);
}

// the celebration: the whole brigade at once, mid-service, no shame
{
  const stem = join(STEMS, "chatter-bravo-v2.mp3");
  if (!existsSync(stem)) {
    console.log(`gen chatter-bravo: "Bravo! Bravo!" (petra+dimitri+anwar, dialogue)`);
    writeFileSync(
      stem,
      await dialogue([
        { who: "petra", text: "Bravo! Bravo!" },
        { who: "dimitri", text: "Bravo!" },
        { who: "anwar", text: "Bravissimo!" },
      ]),
    );
  }
  normalize(stem, join(OUT, "chatter-bravo.mp3"));
  roomManifest["Bravo! Bravo!"] = "chatter-bravo.mp3";
  console.log("  → public/voice/chatter-bravo.mp3");
}

writeFileSync(
  join(OUT, "chatter-manifest.json"),
  JSON.stringify(
    {
      takes: chatterManifest,
      baked_by:
        "scripts/elevenlabs-room.mjs (ElevenLabs eleven_v3 dialogue + eleven_turbo_v2_5; Athenian Dimitri, European-Portuguese Anwar)",
    },
    null,
    2,
  ) + "\n",
);
writeFileSync(
  join(OUT, "room-manifest.json"),
  JSON.stringify(
    {
      takes: roomManifest,
      baked_by:
        "scripts/elevenlabs-room.mjs (Italian pass, Greek and Portuguese brigade, Parisian commis)",
    },
    null,
    2,
  ) + "\n",
);
console.log("done → public/voice/chatter-manifest.json, room-manifest.json");
