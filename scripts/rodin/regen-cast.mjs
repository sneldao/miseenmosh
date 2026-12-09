#!/usr/bin/env node
/**
 * Regenerate a Rodin cast body from a clean prompt, in gated phases.
 *
 * The shipped waiter v2 mesh was a bust with a giant swept cloth welded to
 * the waist (the "sail" players see) — sculpted into the geometry, not a
 * skinning fault (inverse-bind matrices verified clean). The original prompt
 * asked for a towel + raised tray + mid-stride, which produced the blob.
 * guest-c v2 came from "seated ... leaning toward companion" and is a heap
 * with the head buried in the shoulder mass.
 *
 *   --name waiter|guest-c   which case below
 *   --gen       prompt -> /rodin (Gen-2.5-Low) -> assets/rodin/<name>-v3-raw.glb
 *   --rig       <name>-v3-raw.glb -> /rigging (same clips as shipped) -> -rigged
 *   --install   optimize -> public/models/characters/<name>.glb
 *
 * Requires RODIN_API_KEY (run with `node --env-file=.env.local`).
 */
import { readFile, writeFile } from "node:fs/promises";

const API = "https://api.hyper3d.com/api/v2";
const key = process.env.RODIN_API_KEY;
if (!key) { console.error("RODIN_API_KEY missing"); process.exit(1); }

const CASES = {
  waiter: {
    prompt:
      "full body standing male waiter, complete figure with two legs and black " +
      "shoes flat on the ground, dark tailored waistcoat over a crisp white " +
      "shirt, black bow tie, black trousers, hands empty and relaxed at his " +
      "sides, relaxed A-pose, stylized painterly, muted warm tones",
    // Walk/serve set WaiterBody in DiningRoom.tsx expects.
    clips: ["human_000089", "human_000088", "human_000090", "human_000025"],
  },
  "guest-b": {
    prompt:
      "older woman seated upright, high-collared deep teal evening dress " +
      "with a brooch at the collar, pearl-grey hair in a bun, hands folded " +
      "in her lap, upright relaxed seated pose, stylized painterly, " +
      "candlelit warm palette, relaxed A-pose, full body",
    // Base/tell set GuestGLB id 1 expects.
    clips: ["human_000085", "human_000080"],
  },
  "guest-c": {
    prompt:
      "young woman seated upright, mustard-yellow evening dress, dark bobbed " +
      "hair, hands folded in her lap, upright relaxed seated pose, stylized " +
      "painterly, warm palette, relaxed A-pose, full body",
    // Base/tell/fight/makeup set GuestGLB id 2 expects.
    clips: ["human_000085", "human_000080", "human_000050", "human_000025"],
  },
};

const argv = process.argv.slice(2);
const name = argv.includes("--name") ? argv[argv.indexOf("--name") + 1] : null;
const c = name && CASES[name];
if (!c) { console.error(`usage: --name ${Object.keys(CASES).join("|")} --gen|--rig|--install`); process.exit(1); }
const rawPath = `assets/rodin/${name}-v3-raw.glb`;
const riggedPath = `assets/rodin/${name}-v3-rigged.glb`;

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function poll(subKey) {
  for (;;) {
    await sleep(6000);
    const res = await fetch(`${API}/status`, {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({ subscription_key: subKey }),
    });
    const s = await res.json();
    const list = s.jobs ?? [];
    const done = list.filter((j) => j.status === "Done").length;
    const failed = list.find((j) => /fail/i.test(j.status));
    console.log(`  ${done}/${list.length} done`);
    if (failed) throw new Error("job failed: " + JSON.stringify(failed));
    if (list.length && done === list.length) return;
  }
}

async function download(uuid, outPath) {
  const res = await fetch(`${API}/download`, {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify({ task_uuid: uuid }),
  });
  const files = await res.json();
  const list = files.list ?? files.result ?? [];
  const glb = list.find((f) => f.name?.endsWith(".glb")) ?? list[0];
  if (!glb?.url) throw new Error("no GLB: " + JSON.stringify(files).slice(0, 200));
  const bin = Buffer.from(await (await fetch(glb.url)).arrayBuffer());
  await writeFile(outPath, bin);
  console.log(`  saved ${outPath} (${(bin.length / 1e6).toFixed(1)} MB)`);
  return bin.length;
}

if (argv.includes("--gen")) {
  console.log(`=== gen ${name} ===`);
  const form = new FormData();
  form.append("prompt", c.prompt);
  form.append("tier", "Gen-2.5-Low");
  const res = await fetch(`${API}/rodin`, {
    method: "POST", headers: { Authorization: `Bearer ${key}` }, body: form,
  });
  const gen = await res.json();
  if (gen.error) throw new Error("gen: " + gen.error);
  console.log("  submitted", gen.uuid);
  await poll(gen.jobs.subscription_key);
  await download(gen.uuid, rawPath);
}

if (argv.includes("--rig")) {
  console.log(`=== rig ${name} ===`);
  const form = new FormData();
  form.append("model", new Blob([await readFile(rawPath)]), `${name}-v3.glb`);
  form.append("bone_template", "human");
  form.append("skinning_method", "core");
  form.append("material", "PBR");
  form.append("geometry_file_format", "glb");
  for (const clip of c.clips) form.append("animation_preset", clip);
  const res = await fetch(`${API}/rigging`, {
    method: "POST", headers: { Authorization: `Bearer ${key}` }, body: form,
  });
  const body = await res.json();
  if (body.error) throw new Error("rig: " + body.error);
  console.log("  submitted", body.uuid);
  await poll(body.jobs.subscription_key);
  await download(body.uuid, riggedPath);
  const buf = await readFile(riggedPath);
  const jsonLen = buf.readUInt32LE(12);
  const anims = (JSON.parse(buf.slice(20, 20 + jsonLen).toString()).animations ?? []).map((a) => a.name);
  console.log(`  clips: ${anims.join(",") || "NONE"}`);
  if (!anims.length) throw new Error("no animations in output");
}

if (argv.includes("--install")) {
  const { execFileSync } = await import("node:child_process");
  console.log(`=== install ${name} ===`);
  execFileSync("npx", ["@gltf-transform/cli", "optimize",
    riggedPath, `assets/rodin/${name}-v3-web.glb`,
    "--texture-compress", "webp", "--texture-size", "512", "--simplify-ratio", "0.01"],
    { stdio: "inherit" });
  const web = await readFile(`assets/rodin/${name}-v3-web.glb`);
  await writeFile(`public/models/characters/${name}.glb`, web);
  console.log(`  installed public/models/characters/${name}.glb (${(web.length / 1e6).toFixed(2)} MB)`);
}
