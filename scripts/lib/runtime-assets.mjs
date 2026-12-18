import { readdirSync, readFileSync, statSync, existsSync } from "node:fs";
import { join, relative } from "node:path";
import { createHash } from "node:crypto";

/** Every asset the built game ships or inlines: public/** plus anything
 *  imported from assets/** by src/**. */
export function discoverRuntimeAssets(root) {
  const out = new Set();
  const walk = (dir) => {
    if (!existsSync(dir)) return;
    for (const name of readdirSync(dir)) {
      if (name.startsWith(".") || name === "._*") continue;
      const p = join(dir, name);
      const st = statSync(p);
      if (st.isDirectory()) walk(p);
      else out.add(relative(root, p).split("\\").join("/"));
    }
  };
  walk(join(root, "public"));

  const srcWalk = (dir) => {
    if (!existsSync(dir)) return;
    for (const name of readdirSync(dir)) {
      const p = join(dir, name);
      const st = statSync(p);
      if (st.isDirectory()) srcWalk(p);
      else if (
        /\.(ts|tsx|css)$/.test(name) &&
        !name.includes(".test.")
      ) {
        const text = readFileSync(p, "utf8");
        const re = /["'](?:\.\.\/)+assets\/([^"']+)["']/g;
        let m;
        while ((m = re.exec(text))) out.add(`assets/${m[1].split("?")[0]}`);
        const cre = /url\(["']?(?:\.\.\/)+assets\/([^)"']+)["']?\)/g;
        while ((m = cre.exec(text))) out.add(`assets/${m[1].split("?")[0]}`);
      }
    }
  };
  srcWalk(join(root, "src"));
  return [...out].sort();
}

/** Attribution rules for the asset families. The first matching rule wins.
 *  Authored by hand from the production ledger; hashes are never hand-edited. */
export const ATTRIBUTION_RULES = [
  {
    match: (p) => p.startsWith("assets/dining/"),
    license: "Rodin (Hyper3D) generated model — jam sponsor track entitlement",
    source:
      "Alternate triangle indices from public/models/characters via scripts/dining-indices.mjs; original rigs and materials unchanged",
  },
  {
    match: (p) => p.startsWith("public/voice/takeover-"),
    license: "ElevenLabs generated audio — jam sponsor track entitlement",
    source:
      "ElevenLabs eleven_turbo_v2_5 · scripts/elevenlabs-bake.mjs (Petra/Dimitri/Anwar) · 2026-12-16",
  },
  {
    match: (p) => p.startsWith("public/voice/taste-"),
    license: "ElevenLabs generated audio — jam sponsor track entitlement",
    source:
      "ElevenLabs eleven_turbo_v2_5 · scripts/elevenlabs-taste.mjs · 2026-12-16",
  },
  {
    match: (p) => p.startsWith("public/voice/chef-"),
    license: "ElevenLabs generated audio — jam sponsor track entitlement",
    source:
      "ElevenLabs eleven_multilingual_v2 · scripts/elevenlabs-chefs.mjs (voices in chef-manifest.json)",
  },
  {
    match: (p) =>
      p.startsWith("public/voice/room-") ||
      p.startsWith("public/voice/chatter-") ||
      p.startsWith("public/voice/chorus-"),
    license: "ElevenLabs generated audio — jam sponsor track entitlement",
    source:
      "ElevenLabs eleven_v3 dialogue + eleven_turbo_v2_5 · scripts/elevenlabs-room.mjs",
  },
  {
    match: (p) => p.startsWith("public/voice/"),
    license: "ElevenLabs generated audio — jam sponsor track entitlement",
    source:
      "ElevenLabs eleven_turbo_v2_5 · scripts/elevenlabs-bake.mjs (fal/Kokoro fallback: assets/voice/bake.mjs)",
  },
  {
    match: (p) => p.startsWith("public/audio/sfx/"),
    license: "ElevenLabs generated audio — jam sponsor track entitlement",
    source:
      "ElevenLabs sound-generation · assets/sfx/bake.mjs (ledger: docs/devlog/audio-production-ledger.json)",
  },
  {
    match: (p) => p.startsWith("public/audio/"),
    license: "ElevenLabs generated audio — jam sponsor track entitlement",
    source:
      "ElevenLabs music generation · assets/music/bake.mjs (ledger: docs/devlog/audio-production-ledger.json)",
  },
  {
    match: (p) =>
      p.startsWith("public/models/characters/") ||
      p.startsWith("public/models-opt/characters/"),
    license: "Rodin (Hyper3D) generated model — jam sponsor track entitlement",
    source:
      "Rodin Gen-2.5-Low · scripts/rodin/batch-ux-cast.mjs; LOD/compress copies scripts/lod-characters.mjs",
  },
  {
    match: (p) =>
      p.startsWith("public/models/venue/") ||
      p === "public/models/bustub.glb" ||
      p === "public/models/tablesetting.glb",
    license: "Rodin (Hyper3D) generated model — jam sponsor track entitlement",
    source:
      "Rodin Gen-2.5-Low · scripts/rodin/batch-props.mjs · ledger 2026-12-01 / Nov 2026",
  },
  {
    match: (p) => p === "public/models/dishes/wellington-baked.glb",
    license: "fal generated model — jam sponsor track entitlement",
    source:
      "fal nano-banana reference → Trellis 2 mesh → gltf-transform optimize · assets/dishes/bake.mjs",
  },
  {
    match: (p) => p.startsWith("public/models/"),
    license: "Meshy generated model — jam sponsor track entitlement",
    source:
      "Meshy meshy-t2.5 / meshy-7.1 / meshy-n1 · docs/meshy-pipeline.md",
  },
  {
    match: (p) => p === "assets/fal/artifacts/receipt-slice.webp",
    license: "fal generated image — jam sponsor track entitlement",
    source: "fal nano-banana · assets/fal/artifacts/bake.mjs",
  },
  {
    match: (p) => p.startsWith("assets/fal/"),
    license: "fal generated image — jam sponsor track entitlement",
    source: "fal nano-banana · assets/fal/artifacts/bake.mjs",
  },
  {
    match: (p) => p.startsWith("assets/meshy/"),
    license: "Meshy generated model — jam sponsor track entitlement",
    source:
      "Meshy meshy-t2.5 + meshy-n1 + Motion Prime · assets/meshy/prepare-brigade.mjs / bake-prep-clip.mjs",
  },
  {
    match: (p) => p.startsWith("assets/props/"),
    license: "CC0 1.0 Universal (public domain dedication) — Innerscene",
    source:
      "Innerscene original model · assets/props/prepare.py (see assets/props/README.md)",
  },
  {
    match: (p) => p.startsWith("assets/recraft/"),
    license: "Recraft generated art — owner account entitlement",
    source:
      "Recraft recraftv4_1_pro_raster / custom style band-biopic grain · assets/recraft/manifest.json · 2026-11-18",
  },
];

export function attributionFor(assetPath) {
  const rule = ATTRIBUTION_RULES.find((r) => r.match(assetPath));
  return rule ? { license: rule.license, source: rule.source } : null;
}

export function sha256File(root, rel) {
  const buf = readFileSync(join(root, rel));
  return {
    sha256: createHash("sha256").update(buf).digest("hex"),
    bytes: buf.length,
  };
}
