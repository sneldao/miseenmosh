#!/usr/bin/env node
/** Dish mesh pilot: fal nano-banana reference image → Trellis 2 image-to-3D.
 *
 *  fal-exclusive primitives, cash spend — pilot-first under the owner's $30
 *  cap (29 Nov: "what fal cash cap" answered by 'go ahead' on the $30
 *  suggestion). Every step ledgered to docs/devlog/fal-production-ledger.json.
 *
 *  Key read from ~/.config/fal/key. Never runs at game runtime.
 *
 *  Usage: node assets/dishes/bake.mjs [dish]   (default: wellington) */

import { mkdirSync, readFileSync, writeFileSync, existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { createHash } from "node:crypto";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "../..");
const OUT = join(ROOT, "assets/dishes");
const LEDGER = join(ROOT, "docs/devlog/fal-production-ledger.json");
mkdirSync(OUT, { recursive: true });

/** The key comes from the environment first so a thread can supply it without
 *  touching the filesystem; the local key file stays the fallback for folks
 *  who already have one set up. */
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
const MESH_MODEL = "fal-ai/trellis-2";

/** Reference images must be single objects on clean backgrounds — Trellis
 *  reconstructs what it sees, so no plate, no garnish, no table. The game
 *  already owns the plate; the mesh is the food that sits on it. */
const DISHES = {
  wellington: {
    prompt: "A single portion of beef wellington, golden-brown puff pastry wrapped around beef with a visible medium-rare pink centre at one cut face, isolated on a plain white background, studio product photography, soft even lighting, three-quarter view, no plate, no garnish, no sauce, no shadow underneath",
    note: "the hero dish — Wellington Trilogy achievement",
  },
};

function sha256(buf) {
  return createHash("sha256").update(buf).digest("hex");
}

function readLedger() {
  if (!existsSync(LEDGER)) {
    return {
      scope: "fal production — dish reference images and 3D meshes",
      approval: "Owner approved fal cash work with pilot-first discipline (29 Nov), suggested cap $30.",
      providers: {
        fal: { account: "key in ~/.config/fal/key", cost_basis: "cash, metered per call" },
      },
      spend_usd: 0,
      jobs: [],
    };
  }
  return JSON.parse(readFileSync(LEDGER, "utf8"));
}

async function falFetch(url, options = {}) {
  const res = await fetch(url, {
    ...options,
    headers: { Authorization: `Key ${FAL_KEY}`, "Content-Type": "application/json", ...(options.headers || {}) },
  });
  if (!res.ok) throw new Error(`fal ${res.status}: ${await res.text()}`);
  return res.json();
}

async function generateImage(prompt) {
  // nano-banana is synchronous-ish but rides the queue at this endpoint
  const submit = await falFetch(`https://queue.fal.run/${IMAGE_MODEL}`, {
    method: "POST",
    body: JSON.stringify({ prompt, num_images: 1, aspect_ratio: "1:1", output_format: "png" }),
  });
  return poll(submit, IMAGE_MODEL);
}

async function poll(submit, model, timeoutMs = 480000) {
  const t0 = Date.now();
  for (;;) {
    await new Promise((r) => setTimeout(r, 3000));
    const status = await falFetch(submit.status_url);
    if (status.status === "COMPLETED") {
      return falFetch(submit.response_url);
    }
    if (status.status !== "IN_QUEUE" && status.status !== "IN_PROGRESS") {
      throw new Error(`job ended in state ${status.status}: ${JSON.stringify(status).slice(0, 300)}`);
    }
    if (Date.now() - t0 > timeoutMs) throw new Error("poll timeout");
    process.stderr.write(".");
  }
}

async function meshFromImage(imageUrl, dishKey) {
  const submit = await falFetch(`https://queue.fal.run/${MESH_MODEL}`, {
    method: "POST",
    body: JSON.stringify({ image_url: imageUrl }),
  });
  // log the request id BEFORE waiting — a completed response must never be
  // orphaned by a crash in result handling (cost us one mesh on 29 Nov)
  const ledger0 = readLedger();
  ledger0.jobs.push({
    id: `dish-${dishKey}-mesh-request`,
    provider: "fal",
    model: MESH_MODEL,
    request_id: submit.request_id,
    response_url: submit.response_url,
    status: "submitted",
    submitted_at: new Date().toISOString(),
  });
  writeFileSync(LEDGER, JSON.stringify(ledger0, null, 2) + "\n");
  return poll(submit, MESH_MODEL);
}

const dishKey = process.argv[2] || "wellington";
const dish = DISHES[dishKey];
if (!dish) { console.error(`unknown dish: ${dishKey}`); process.exit(1); }
const ledger = readLedger();

// -- step 1: reference image ------------------------------------------------
const imagePath = join(OUT, `${dishKey}-ref.png`);
let imageUrl = null;
const priorImage = ledger.jobs.find((j) => j.id === `dish-${dishKey}-refimage-01` && j.image_url);
if (priorImage) {
  imageUrl = priorImage.image_url;
  console.log(`reusing ledgered reference image: ${imageUrl.slice(0, 70)}…`);
} else {
  console.log(`generating reference image for ${dishKey}…`);
  const img = await generateImage(dish.prompt);
  imageUrl = img.images?.[0]?.url;
  if (!imageUrl) throw new Error(`no image url in response: ${JSON.stringify(img).slice(0, 300)}`);
  const buf = Buffer.from(await (await fetch(imageUrl)).arrayBuffer());
  writeFileSync(imagePath, buf);
  ledger.jobs.push({
    id: `dish-${dishKey}-refimage-01`,
    provider: "fal",
    model: IMAGE_MODEL,
    prompt: dish.prompt,
    status: "generated_requires_visual_review",
    output: `assets/dishes/${dishKey}-ref.png`,
    image_url: imageUrl,
    bytes: buf.length,
    sha256: sha256(buf),
    est_cost_usd: 0.04,
    generated_at: new Date().toISOString(),
  });
  ledger.spend_usd = +(ledger.spend_usd + 0.04).toFixed(2);
  console.log(`  ref image saved (${(buf.length / 1024).toFixed(0)} KB) — INSPECT BEFORE MESHING`);
  writeFileSync(LEDGER, JSON.stringify(ledger, null, 2) + "\n");
  console.log("stopping here: review the reference image, then re-run with --mesh to buy the mesh");
  process.exit(0);
}

// -- step 2: mesh (only with --mesh after the image passed review) ----------
if (process.argv.includes("--mesh")) {
  console.log(`meshing ${dishKey} via Trellis 2…`);
  const result = await meshFromImage(imageUrl, dishKey);
  const glbUrl = result.model_glb?.url || result.model_mesh?.url || result.mesh?.url || result.model?.url;
  if (!glbUrl) throw new Error(`no mesh url in response keys: ${Object.keys(result).join(",")}`);
  const buf = Buffer.from(await (await fetch(glbUrl)).arrayBuffer());
  const glbPath = join(OUT, `${dishKey}.glb`);
  writeFileSync(glbPath, buf);
  ledger.jobs.push({
    id: `dish-${dishKey}-mesh-01`,
    provider: "fal",
    model: MESH_MODEL,
    input_image: imageUrl,
    status: "generated_requires_mesh_review",
    output: `assets/dishes/${dishKey}.glb`,
    bytes: buf.length,
    sha256: sha256(buf),
    est_cost_usd: 0.3,
    response_keys: Object.keys(result),
    generated_at: new Date().toISOString(),
  });
  ledger.spend_usd = +(ledger.spend_usd + 0.3).toFixed(2);
  console.log(`  mesh saved (${(buf.length / 1024).toFixed(0)} KB) — inspect before accepting`);
}

writeFileSync(LEDGER, JSON.stringify(ledger, null, 2) + "\n");
console.log(`ledger spend so far: $${ledger.spend_usd}`);
