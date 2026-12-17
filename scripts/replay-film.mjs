#!/usr/bin/env node
/**
 * E1 — run a declarative replay scene against the dev server and record it.
 *
 * Loads `film/replays/<name>.json`, starts Vite in dev mode (the replay
 * stepper is stripped from production), drives `window.__replay` beat by beat
 * in Playwright, and writes:
 *   film/replays/<name>.snapshots.json   golden regression (state per beat)
 *   film/replays/<name>-<NN>-<beat>.png  one still per beat
 *   optional frame grabs (`grab: true` on a step) via `__miseReadOnly.capture`
 *
 * Usage (from a directory where `playwright` resolves, e.g. the sandbox /root/pw):
 *   REPLAY_ROOT=/root/mm node replay-film.mjs first-bite [--update]
 *
 * `--mp4` (ffmpeg assembly + audio mux) is the stretch and is not built here.
 */

import { spawn } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT =
  process.env.REPLAY_ROOT || join(dirname(fileURLToPath(import.meta.url)), "..");
const args = process.argv.slice(2);
const flags = new Set(args.filter((a) => a.startsWith("--")));
const positional = args.filter((a) => !a.startsWith("--"));
const name = positional[0] || "first-bite";
const update = flags.has("--update");
const PORT = Number(process.env.REPLAY_PORT || 5183);
const VIEWPORT = { width: 1280, height: 720 };

const REPLAYS = join(ROOT, "film/replays");
const scenePath = join(REPLAYS, `${name}.json`);
if (!existsSync(scenePath)) {
  console.error(`replay-film: missing scene ${scenePath}`);
  process.exit(1);
}
const scene = JSON.parse(readFileSync(scenePath, "utf8"));
if (!Array.isArray(scene.steps)) {
  console.error("replay-film: scene has no steps[]");
  process.exit(1);
}
if (flags.has("--mp4")) {
  console.error("replay-film: --mp4 is the stretch item and is not implemented; stills + snapshots only");
  process.exit(2);
}

const grabBeats = new Set(
  scene.steps.filter((s) => s && s.beat && s.grab).map((s) => s.beat),
);

function startVite() {
  const viteBin = join(ROOT, "node_modules/vite/bin/vite.js");
  if (!existsSync(viteBin)) {
    throw new Error(`vite not found at ${viteBin} — run npm install in ${ROOT}`);
  }
  const child = spawn(
    process.execPath,
    [viteBin, "--port", String(PORT), "--strictPort", "--host", "127.0.0.1"],
    { cwd: ROOT, stdio: ["ignore", "pipe", "pipe"],
      env: name.startsWith("living-pass-") ? { ...process.env, VITE_LIVING_PASS: "1" } : process.env },
  );
  let log = "";
  child.stdout.on("data", (d) => (log += String(d)));
  child.stderr.on("data", (d) => (log += String(d)));
  return { child, log: () => log };
}

async function waitForServer(url, timeoutMs = 90000) {
  const started = Date.now();
  while (Date.now() - started < timeoutMs) {
    try {
      const res = await fetch(url, { headers: { "cache-control": "no-store" } });
      if (res.ok) return true;
    } catch {
      /* not up yet */
    }
    await new Promise((r) => setTimeout(r, 350));
  }
  return false;
}

const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || "playwright");
const vite = startVite();
let browser = null;
let exitCode = 0;
try {
  const base = `http://127.0.0.1:${PORT}`;
  if (!(await waitForServer(`${base}/?capture=1`))) {
    throw new Error(`vite dev server did not come up on ${base}\n${vite.log().slice(-800)}`);
  }
  browser = await chromium.launch({
    headless: true,
    executablePath: process.env.CHROME_PATH,
    args: ["--enable-unsafe-swiftshader"],
  });
  const page = await browser.newPage({ viewport: VIEWPORT, deviceScaleFactor: 1 });
  const pageErrors = [];
  page.on("pageerror", (e) => pageErrors.push(String(e)));
  page.on("response", r => { if (r.status() >= 400) pageErrors.push(`${r.status()} ${new URL(r.url()).pathname}`); });
  page.on("console", (msg) => {
    if (msg.type() === "error") pageErrors.push(msg.text());
  });
  await page.goto(`${base}/?capture=1`, { waitUntil: "load", timeout: 90000 });
  await page.waitForFunction(
    () => !!window.__game && !!window.__replay && window.__booted === true,
    null,
    { timeout: 90000 },
  );
  // one live frame so the pass has drawn before the replay takes the clock
  await page.evaluate(
    () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => r(null)))),
  );

  const info = await page.evaluate((sc) => window.__replay.load(sc), scene);
  console.log(`replay-film: loaded "${info.name}" (${info.steps} steps) on ${base}`);

  const snapshots = [];
  const grabs = {};
  let shotIndex = 0;
  for (;;) {
    const beat = await page.evaluate(() => window.__replay.next());
    if (!beat) break;
    // let React + three commit the stepped state before evidence is taken
    await page.evaluate(
      () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => r(null)))),
    );
    if (name.startsWith("living-pass-")) {
      await page.waitForFunction(() => window.__miseReadOnly?.anchor?.("WorkingSauce") &&
        window.__miseReadOnly.anchor("DimitriFace"), null, { timeout: 60000 });
    }
    const move = beat.name === "set-down" || beat.name === "look-back";
    const room = beat.name === "set-down" || beat.name === "examine" || beat.name === "first-mouthful";
    if (room || beat.name === "look-back") {
      const stance = await page.evaluate(() => window.__game.getState().stance);
      if (stance !== (room ? "room" : "pass")) throw Error(`Wrong stance ${stance} at ${beat.name}`);
    }
    await page.waitForTimeout(move ? 1400 : 100);
    snapshots.push(beat);
    shotIndex += 1;
    const file = `${name}-${String(shotIndex).padStart(2, "0")}-${beat.name}.png`;
    await page.screenshot({ path: join(REPLAYS, file), type: "png" });
    if (grabBeats.has(beat.name)) {
      const cap = await page.evaluate(() => window.__replay.grab(12));
      const frames = cap && Array.isArray(cap.frames) ? cap.frames : [];
      if (cap?.reason !== "frame-target" || frames.length !== 12) {
        throw new Error(`Incomplete grab for ${beat.name}: ${cap?.reason}, ${frames.length}/12 frames`);
      }
      const last = frames[frames.length - 1];
      grabs[beat.name] = last
        ? {
            calls: last.calls,
            triangles: last.triangles,
            submitCpuMs: Number(last.submitCpuMs.toFixed(2)),
            intervalMs: Number(last.intervalMs.toFixed(2)),
          }
        : { reason: cap ? cap.reason : "no-capture" };
    }
    console.log(
      `  beat ${beat.name.padEnd(22)} t=${String(beat.t).padEnd(6)} phase=${beat.phase} served=${beat.served} q=${beat.lastQuality} band=${beat.tasteBand} paused=${beat.paused} → ${file}`,
    );
  }
  await page.evaluate(() => window.__replay.release());

  const expected = scene.steps.filter(s => s.beat).map(s => s.beat);
  if (!expected.length || JSON.stringify(expected) !== JSON.stringify(snapshots.map(s => s.name))) {
    throw new Error("No beats or incomplete replay");
  }
  if (pageErrors.length) throw new Error(pageErrors.slice(0, 8).join("\n"));
  if (name === "living-pass-save" || name === "living-pass-miss") {
    const saved = name.endsWith("save");
    const final = snapshots.at(-1);
    const plate = final.delivery?.plates[0];
    const tracked = final.delivery?.tracked;
    const serve = snapshots.find(s=>s.name.startsWith("lamb-served"));
    const at = name => snapshots.find(s => s.name === name)?.delivery?.tracked;
    const examine = at("examine");
    if (!tracked || final.served !== 1 || final.delivery?.table !== 13 ||
        final.delivery.recipient?.kind !== "regulars" || final.delivery.recipient.id !== 3 ||
        plate?.ticketId !== 1 || plate.quality !== (saved ? 88 : 70) ||
        plate.sauce !== (saved ? "smooth" : "split") || plate.markSeed !== 3545091765 ||
        serve?.delivery?.plates[0]?.markSeed !== plate.markSeed ||
        !serve.delivery.tracked.activeTripId || !(tracked.landedAt > serve.t) ||
        at("commis-carry")?.phase !== "carry" || at("set-down")?.phase !== "place" ||
        examine?.landedAt !== tracked.landedAt || examine.reaction !== null ||
        examine.activeTripId !== null || at("first-mouthful")?.reaction !== tracked.reaction ||
        snapshots.some(s => (s.ticket && s.ticket.id !== 1) || (s.delivery &&
          (s.delivery.plates[0]?.markSeed !== plate.markSeed || s.delivery.recipient?.id !== 3))) ||
        tracked.reaction !== (saved ? "nectar" : "fine")) {
      throw new Error(`Unexpected lamb journey: ${JSON.stringify({ serve, final })}`);
    }
  }
  const outPath = join(REPLAYS, `${name}.snapshots.json`);
  const record = {
    scene: scene.name,
    seed: scene.seed,
    start: scene.start,
    snapshots,
    ...(Object.keys(grabs).length ? { grabs } : {}),
  };
  let goldenOk = true;
  if (update) {
    writeFileSync(outPath, JSON.stringify(record, null, 2) + "\n");
    console.log(`replay-film: wrote ${outPath}`);
  } else {
    const prev = JSON.parse(readFileSync(outPath, "utf8"));
    const a = JSON.stringify(prev.snapshots);
    const b = JSON.stringify(snapshots);
    if (a !== b) {
      goldenOk = false;
      const n = Math.max(prev.snapshots?.length ?? 0, snapshots.length);
      for (let i = 0; i < n; i++) {
        const pa = JSON.stringify(prev.snapshots?.[i]);
        const pb = JSON.stringify(snapshots[i]);
        if (pa !== pb) {
          console.error(`replay-film: SNAPSHOT MISMATCH at beat ${i}`);
          console.error(`  golden: ${pa}`);
          console.error(`  now:    ${pb}`);
          break;
        }
      }
      writeFileSync(
        join(REPLAYS, `${name}.snapshots.new.json`),
        JSON.stringify(record, null, 2) + "\n",
      );
      exitCode = 1;
    } else {
      console.log(`replay-film: snapshots match golden ${outPath} (${snapshots.length} beats)`);
    }
  }
  if (!goldenOk) console.error("replay-film: golden regression failed (use --update to accept)");
} catch (err) {
  console.error("replay-film:", err instanceof Error ? err.stack || err.message : err);
  exitCode = 1;
} finally {
  try {
    if (browser) await browser.close();
  } catch {
    /* already gone */
  }
  try {
    vite.child.kill("SIGTERM");
  } catch {
    /* already gone */
  }
}
process.exit(exitCode);
