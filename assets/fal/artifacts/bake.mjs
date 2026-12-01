#!/usr/bin/env node
/** Cast-and-artifact bake: fal nano-banana for the two inspector personas the
 *  game names but never shows, plus the receipt the review card is printed on.
 *
 *  Everything is baked at asset time and shipped in the bundle — the jam
 *  requires the review to run offline, so the game never calls fal at runtime
 *  (see docs/research/sponsors.md).
 *
 *  Key from the environment (FAL_KEY), falling back to ~/.config/fal/key.
 *  Every job is ledgered to docs/devlog/fal-production-ledger.json with
 *  status "generated_requires_visual_review": this pipeline cannot judge a
 *  face, so a human signs off before the art goes live.
 *
 *  Usage: node assets/fal/artifacts/bake.mjs [key ...]   (default: all)
 */

import { mkdirSync, readFileSync, writeFileSync, existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { createHash } from "node:crypto";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "../../..");
const OUT = join(ROOT, "assets/fal/artifacts");
const LEDGER = join(ROOT, "docs/devlog/fal-production-ledger.json");
mkdirSync(OUT, { recursive: true });

function falKey() {
  const fromEnv = process.env.FAL_KEY?.trim();
  if (fromEnv) return fromEnv;
  try {
    return readFileSync(`${process.env.HOME}/.config/fal/key`, "utf8").trim();
  } catch {
    console.error("No fal key: set FAL_KEY or write ~/.config/fal/key");
    process.exit(1);
  }
}
const FAL_KEY = falKey();
const IMAGE_MODEL = "fal-ai/nano-banana";

/** The locked art direction, said in words rather than handed over as a
 *  reference: two linocut/risograph plates, a warm amber pass against a cold
 *  teal dining room, heavy paper grain, flat inked shapes, no gradients and
 *  no photography. The cast cards are portrait 896x1216 with a 512 variant. */
const STYLE =
  "linocut and risograph print, two-ink separation in warm amber and cold teal, " +
  "heavy paper grain, flat inked blocks, visible misregistration, no gradients, " +
  "no photography, no text, no lettering, no watermark";

const PORTRAIT = "3:4";

const JOBS = {
  /** Madame V — the guide inspector: immaculate, terrifying, writes in the
   *  margins. Persona key "madameV" in src/game/state.ts. */
  "critic-madamev": {
    aspect: PORTRAIT,
    out: "critic-madamev.png",
    prompt:
      `A portrait cast card of MADAME V, a restaurant critic in her sixties, ` +
      `sharp silver bob, severe black collar, a pencil held like a scalpel over ` +
      `a small open notebook, reading glasses on a chain, one faintly amused ` +
      `eyebrow, lit warm amber from the pass side and cold teal from the room. ` +
      `Head and shoulders, facing the viewer, plain background. ${STYLE}`,
    note: "the guide inspector — criticPersona 'madameV'; the face the tell system is for",
  },
  /** The Kid — the social critic: phone-first, performs for a camera. */
  "critic-kid": {
    aspect: PORTRAIT,
    out: "critic-kid.png",
    prompt:
      `A portrait cast card of THE KID, a young food critic in their early ` +
      `twenties, shaved head, oversized vintage jacket, phone raised at the edge ` +
      `of frame taking a photograph, ring light glinting in one lens, chewing ` +
      `gum, insolent half-smile, warm amber from the pass and cold teal from the ` +
      `room. Head and shoulders, facing the viewer, plain background. ${STYLE}`,
    note: "the social inspector — criticPersona 'kid'; the camera tell",
  },
  /** The receipt the review is printed on: blank, so the live numbers stay
   *  real text rendered over it instead of baked into a picture. */
  "receipt-paper": {
    aspect: "2:3",
    out: "receipt-paper.png",
    prompt:
      `A single blank till receipt on torn thermal paper, slight curl, faint ` +
      `crease down the middle, completely empty of print, straight on, centred, ` +
      `on a plain dark backdrop, warm amber light from one side. ${STYLE}`,
    note: "paper for the review card — numbers are drawn as live text, never baked in",
  },
};

function sha256(buf) {
  return createHash("sha256").update(buf).digest("hex");
}

function readLedger() {
  if (!existsSync(LEDGER)) {
    return {
      scope: "fal production — reference art and 3D meshes",
      providers: { fal: { cost_basis: "cash, metered per call" } },
      spend_usd: 0,
      jobs: [],
    };
  }
  return JSON.parse(readFileSync(LEDGER, "utf8"));
}

function writeLedger(l) {
  const seen = new Set();
  l.jobs = l.jobs.filter((j) => {
    const k = j.id;
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });
  writeFileSync(LEDGER, JSON.stringify(l, null, 1));
}

async function falFetch(url, options = {}) {
  const res = await fetch(url, {
    ...options,
    headers: {
      Authorization: `Key ${FAL_KEY}`,
      "Content-Type": "application/json",
      ...(options.headers || {}),
    },
  });
  if (!res.ok) throw new Error(`fal ${res.status}: ${await res.text()}`);
  return res.json();
}

async function poll(submit, timeoutMs = 480000) {
  const t0 = Date.now();
  for (;;) {
    await new Promise((r) => setTimeout(r, 3000));
    const status = await falFetch(submit.status_url);
    if (status.status === "COMPLETED") return falFetch(submit.response_url);
    if (status.status !== "IN_QUEUE" && status.status !== "IN_PROGRESS")
      throw new Error(`job ${status.status}: ${JSON.stringify(status).slice(0, 300)}`);
    if (Date.now() - t0 > timeoutMs) throw new Error("poll timeout");
    process.stderr.write(".");
  }
}

async function run(key) {
  const job = JOBS[key];
  if (!job) throw new Error(`unknown job ${key}`);
  const id = `artifact-${key}-01`;
  const ledger = readLedger();
  const prior = ledger.jobs.find((j) => j.id === id && j.status === "generated_requires_visual_review");
  if (prior && !process.env.FORCE) {
    console.log(`${key}: already generated (${prior.sha256?.slice(0, 12)}), skipping — set FORCE=1 to redo`);
    return;
  }

  const submit = await falFetch(`https://queue.fal.run/${IMAGE_MODEL}`, {
    method: "POST",
    body: JSON.stringify({
      prompt: job.prompt,
      num_images: 1,
      aspect_ratio: job.aspect,
      output_format: "png",
    }),
  });
  const ledger0 = readLedger();
  ledger0.jobs.push({
    id,
    provider: "fal",
    model: IMAGE_MODEL,
    prompt: job.prompt,
    status: "submitted",
    note: job.note,
    request_id: submit.request_id,
    submitted_at: new Date().toISOString(),
  });
  writeLedger(ledger0);

  const result = await poll(submit);
  const img = result.images?.[0];
  if (!img?.url) throw new Error(`no image in ${JSON.stringify(result).slice(0, 300)}`);

  const buf = Buffer.from(await (await fetch(img.url)).arrayBuffer());
  const path = join(OUT, job.out);
  writeFileSync(path, buf);

  const ledger1 = readLedger();
  const entry = ledger1.jobs.find((j) => j.id === id);
  Object.assign(entry, {
    status: "generated_requires_visual_review",
    output: `assets/fal/artifacts/${job.out}`,
    image_url: img.url,
    bytes: buf.length,
    width: img.width,
    height: img.height,
    sha256: sha256(buf),
    est_cost_usd: 0.04,
    generated_at: new Date().toISOString(),
  });
  ledger1.spend_usd = Math.round((ledger1.spend_usd + 0.04) * 100) / 100;
  writeLedger(ledger1);
  console.log(`\n${key}: ${path} (${buf.length} bytes, ${img.width}x${img.height})`);
}

const wanted = process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(JOBS);
for (const key of wanted) await run(key);
console.log("\nDone. Review the images before wiring them in — the ledger marks them 'generated_requires_visual_review' for a reason.");
