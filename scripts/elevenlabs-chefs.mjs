#!/usr/bin/env node
/**
 * Bake the visiting chefs' voices — the Order Book speaks.
 *
 * Each visiting chef has six lines in season.ts: a briefing demand, the exam
 * call, the kept and lost verdicts, and the review's nod / miss. We bake them
 * once here (native language, native-sounding voices) so the runtime plays an
 * mp3 through the voice bus; the synth's reading of the same native text is
 * the fallback when a file is missing (voice.ts speakChef).
 *
 * Cast — pre-made voices, chosen so each chef sounds like one person:
 *   Doña Carmen  Domi   (AZnzlk1XvdvUeBnXmlld) — bright Andalusian-adjacent
 *   Chef Laurent George (JBFqnCBsd6RMkjVDRZzb) — measured, clipped French
 *   Aunty Adaeze Serena (pMsXgVXv3BLzUgSXRplE) — warm, unhurried
 *   Chef Sato    Adam   (pNInz6obpgDQGcFmaJgB) — flat and quiet, as demanded
 *
 * Model: eleven_multilingual_v2 (native text passes as written; the model
 * detects the language per line). Loudness matched to the room bakes
 * (loudnorm I=-19) so the chefs sit in the same mix as Petra.
 *
 * Key resolution: ELEVENLABS_API_KEY → .env.local → ~/.config/elevenlabs/key.
 * Generation happens HERE, at asset time; the game ships the mp3s.
 *
 * Usage: node scripts/elevenlabs-chefs.mjs [carmen|laurent|adaeze|kenji ...]
 */

import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const STEMS = join(ROOT, "assets/voice/stems-chef");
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

const TTS_MODEL = "eleven_multilingual_v2";

const VOICES = {
  carmen: {
    id: "AZnzlk1XvdvUeBnXmlld",
    settings: { stability: 0.45, similarity_boost: 0.78, style: 0.35 },
  },
  laurent: {
    id: "JBFqnCBsd6RMkjVDRZzb",
    settings: { stability: 0.68, similarity_boost: 0.8, style: 0.12 },
  },
  adaeze: {
    id: "pMsXgVXv3BLzUgSXRplE",
    settings: { stability: 0.6, similarity_boost: 0.78, style: 0.2 },
  },
  kenji: {
    id: "pNInz6obpgDQGcFmaJgB",
    settings: { stability: 0.72, similarity_boost: 0.8, style: 0.1 },
  },
};

// exact strings from src/game/season.ts — voice.ts keys the takes by
// chef + phase, but a changed script line here means re-baking, so keep
// them side by side with the data.
const LINES = {
  carmen: {
    demand: "Doce platos, calientes, toda la noche.",
    call: "¡Una ronda para toda la sala!",
    kept: "¡Así! La sala entera, caliente.",
    lost: "La ronda se enfrió.",
    nod: "Doce calientes, nada devuelto. Así se cocina.",
    miss: "La sala comió frío. En Sevilla eso no se sirve.",
  },
  laurent: {
    demand: "La sauce d'abord. Toujours.",
    call: "La réduction. Elle a besoin d'une main.",
    kept: "Bien. La sauce est sauvée.",
    lost: "La réduction est morte.",
    nod: "Voilà. La sauce a parlé.",
    miss: "On ne bouscule pas une sauce.",
  },
  adaeze: {
    demand: "Make una chop together — one table, one pot.",
    call: "One table, one pot. Make una chop together.",
    kept: "Correct. Everybody chop, nobody wait.",
    lost: "The table scatter. Nobody chop together.",
    nod: "Correct. Everybody chop. Nobody leave hungry.",
    miss: "The table scatter. That is not how we eat.",
  },
  kenji: {
    demand: "冷めた皿は出しません。",
    call: "コースは順に。一から三まで。",
    kept: "順番通り。静かでした。",
    lost: "順番が崩れました。",
    nod: "静かでした。いい仕事です。",
    miss: "音が多すぎます。",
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

const normalize = (input, output) =>
  execFileSync(
    "ffmpeg",
    ["-y", "-i", input, "-af", "loudnorm=I=-19:TP=-1.5:LRA=11", "-c:a", "libmp3lame", "-q:a", "4", output],
    { stdio: "pipe" },
  );

const wanted = process.argv.slice(2);
const chefs = Object.keys(LINES).filter((c) => !wanted.length || wanted.includes(c));
if (!chefs.length) {
  console.error(`unknown chef(s) ${wanted.join(", ")} — pick from ${Object.keys(LINES).join(", ")}`);
  process.exit(1);
}

const manifest = {};
for (const chef of chefs) {
  manifest[chef] = {};
  for (const [phase, text] of Object.entries(LINES[chef])) {
    const raw = join(STEMS, `${chef}-${phase}.mp3`);
    writeFileSync(raw, await tts(text, chef));
    const out = join(OUT, `chef-${chef}-${phase}.mp3`);
    normalize(raw, out);
    manifest[chef][phase] = { text, voice: VOICES[chef].id, model: TTS_MODEL, file: `voice/chef-${chef}-${phase}.mp3` };
    console.log(`${chef}/${phase} → ${out}`);
  }
}

const manifestPath = join(OUT, "chef-manifest.json");
let existing = {};
try {
  existing = JSON.parse(readFileSync(manifestPath, "utf8"));
} catch {}
writeFileSync(manifestPath, JSON.stringify({ ...existing, ...manifest }, null, 2) + "\n");
console.log(`manifest → ${manifestPath}`);
