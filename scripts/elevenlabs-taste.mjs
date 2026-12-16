#!/usr/bin/env node
/**
 * Bake the table's side of a taste card — eight takes, two per band.
 *
 * The room answers the plate the chef just tasted: a guest's voice, panned
 * right of the cook cell by the runtime (voice.ts:speakTaste). The fine band
 * is never voiced on the card, but its takes are baked so the family is whole.
 *
 * Key resolution: ELEVENLABS_API_KEY → .env.local → ~/.config/elevenlabs/key.
 * Generation happens HERE, at asset time; the game ships the mp3s.
 *
 * Usage: node scripts/elevenlabs-taste.mjs
 */

import { execFileSync, spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const STEMS = join(ROOT, "assets/voice/stems-taste");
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

const VOICES = {
  // Parisian commis voice doubling as the young diner; the table sounds like
  // the room it sits in.
  diner: {
    id: "GPAQQPp9dazaB2bl4zg9",
    settings: { stability: 0.5, similarity_boost: 0.75, style: 0.3 },
  },
  // The horror band is a different diner — a heavier, colder table.
  dinerLow: {
    id: "aLFUti4k8YKvtQGXv0UO",
    settings: { stability: 0.62, similarity_boost: 0.72, style: 0.25 },
  },
};

async function tts(text, who) {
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
  return Buffer.from(await res.arrayBuffer());
}

// two-pass loudnorm: short takes (two or three words) undershoot a single
// pass and fall outside the shipped ±0.8 LU window
function normalize(input, output, compress = false) {
  if (compress) {
    // a heavier, flatter voice lands two LU low once the peak ceiling holds;
    // a gentle compressor buys the headroom back before the loudness pass
    execFileSync(
      "ffmpeg",
      [
        "-y", "-i", input,
        "-af",
        "acompressor=threshold=-18dB:ratio=4:attack=4:release=70:makeup=5,loudnorm=I=-19:TP=-1.5:LRA=11",
        "-c:a", "libmp3lame", "-q:a", "4", output,
      ],
      { stdio: "pipe" },
    );
    return;
  }
  const res = spawnSync(
    "ffmpeg",
    ["-hide_banner", "-i", input, "-af", "loudnorm=I=-19:TP=-1.5:LRA=11:print_format=json", "-f", "null", "-"],
    { encoding: "utf8" },
  );
  const m = res.stderr.match(/\{[\s\S]*"input_i"[\s\S]*\}/);
  if (!m) throw new Error(`loudnorm measure failed for ${input}`);
  const j = JSON.parse(m[0]);
  execFileSync(
    "ffmpeg",
    [
      "-y", "-i", input,
      "-af",
      `loudnorm=I=-19:TP=-1.5:LRA=11:measured_I=${j.input_i}:measured_TP=${j.input_tp}:measured_LRA=${j.input_lra}:measured_thresh=${j.input_thresh}:offset=${j.target_offset}:linear=true`,
      "-c:a", "libmp3lame", "-q:a", "4", output,
    ],
    { stdio: "pipe" },
  );
}

const TAKES = [
  { key: "taste-nectar-0", text: "Oh. Oh, that is the dish.", who: "diner" },
  { key: "taste-nectar-1", text: "More. Please.", who: "diner" },
  { key: "taste-delight-0", text: "That is a proper plate.", who: "diner" },
  { key: "taste-delight-1", text: "Chef. That one sings.", who: "diner" },
  { key: "taste-fine-0", text: "That will do, chef.", who: "diner" },
  { key: "taste-fine-1", text: "Clean plate. Fair enough.", who: "diner" },
  { key: "taste-horror-0", text: "What happened here?", who: "dinerLow", compress: true },
  { key: "taste-horror-1", text: "I cannot eat this.", who: "dinerLow", compress: true },
];

const manifest = {};
for (const take of TAKES) {
  const stem = join(STEMS, `${take.key}.mp3`);
  if (!existsSync(stem)) {
    console.log(`gen ${take.key}: "${take.text}" (${take.who})`);
    writeFileSync(stem, await tts(take.text, take.who));
  }
  normalize(stem, join(OUT, `${take.key}.mp3`), take.compress);
  manifest[take.key] = { text: take.text, file: `${take.key}.mp3` };
  console.log(`  → public/voice/${take.key}.mp3`);
}

writeFileSync(
  join(OUT, "taste-manifest.json"),
  JSON.stringify(
    {
      takes: manifest,
      baked_by:
        "scripts/elevenlabs-taste.mjs (ElevenLabs eleven_turbo_v2_5; the table's guests)",
    },
    null,
    2,
  ) + "\n",
);
console.log("done → public/voice/taste-manifest.json");
