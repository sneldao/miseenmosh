#!/usr/bin/env node
/**
 * LP0 floor check — project the named layout anchors through the live camera
 * at 1280x720 and confirm with pick() that what is drawn at each anchor's
 * pixel is actually that anchor. Check the intended subjects of each shot,
 * not whether the entire restaurant fits inside a close-up.
 *
 * Usage (from a directory where `playwright` resolves, e.g. the sandbox /root/pw):
 *   node scripts/probe-layout.mjs
 *
 * Requires the dev server (diagnostics are dev-build only). Exits 1 if any
 * anchor is covered (outside the frustum) or the top pick at its pixel is
 * not the expected object.
 */
import { spawn } from "node:child_process";
import { existsSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT =
  process.env.REPLAY_ROOT || join(dirname(fileURLToPath(import.meta.url)), "..");
const PORT = Number(process.env.REPLAY_PORT || 5184);
const VIEWPORT = { width: Number(process.env.PROBE_W || 1280), height: Number(process.env.PROBE_H || 720) };

const shots = join(ROOT, "film", "working-service");
const subjects = {
  pass: ["DimitriFace", "WorkingSauce"],
  sauce: ["DimitriFace", "WorkingSauce", "SpoonTip"],
  sinks: ["WashUpSign"],
  room: ["Table-13"],
};

function startVite() {
  const viteBin = join(ROOT, "node_modules/vite/bin/vite.js");
  if (!existsSync(viteBin)) throw new Error(`vite not found at ${viteBin}`);
  const child = spawn(
    process.execPath,
    [viteBin, "--port", String(PORT), "--strictPort", "--host", "127.0.0.1"],
    { cwd: ROOT, env: { ...process.env, VITE_LIVING_PASS: "1" }, stdio: ["ignore", "pipe", "pipe"] },
  );
  child.stdout.on("data", () => {});
  child.stderr.on("data", () => {});
  return child;
}

async function waitForServer(url, timeoutMs = 90000) {
  const started = Date.now();
  while (Date.now() - started < timeoutMs) {
    try {
      const res = await fetch(url, { headers: { "cache-control": "no-store" } });
      if (res.ok) return true;
    } catch { /* not up yet */ }
    await new Promise((r) => setTimeout(r, 350));
  }
  return false;
}

const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || "playwright");
const vite = startVite();
let exitCode = 0;
let browser = null;
try {
  const base = `http://127.0.0.1:${PORT}`;
  if (!(await waitForServer(`${base}/?capture=1`))) {
    throw new Error("vite dev server did not come up");
  }
  browser = await chromium.launch({
    headless: true,
    executablePath: process.env.CHROME_PATH,
    args: ["--enable-unsafe-swiftshader"],
  });
  const page = await browser.newPage({ viewport: VIEWPORT, deviceScaleFactor: 1 });
  const pageErrors = [];
  page.on("pageerror", (e) => pageErrors.push(String(e)));
  page.on("console", (m) => { if (m.type() === "error") pageErrors.push(m.text()); });
  page.on("response", r => { if (r.status() >= 400) pageErrors.push(`${r.status()} ${new URL(r.url()).pathname}`); });
  await page.goto(`${base}/?capture=1`, { waitUntil: "load", timeout: 90000 });
  await page.waitForFunction(
    () => !!window.__game && !!window.__replay && window.__booted === true,
    null,
    { timeout: 90000 },
  );
  await page.evaluate(
    () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => r(null)))),
  );

  mkdirSync(shots, { recursive: true });
  await page.evaluate(() => {
    window.__replay.load({ name: "probe", seed: 9001, start: { night: 2 }, steps: [
      { t: 0.05, kind: "action", name: "plateToPass", args: [1] },
      { t: 2.6, kind: "press", key: "Shift", beat: "warn" },
    ] });
    window.__replay.next();
    const s = window.__game.getState();
    if (s.phase !== "service" || s.sauce?.ticketId !== 1 || s.openingStep) throw Error("Night 2 warning not active");
  });
  for (const fp of [true, false]) {
    const eyes = new Map();
    for (const stance of ["pass", "sauce", "sinks", "room", "pass"]) {
      const label = `${fp ? "fp" : "wide"}-${stance}${eyes.has(stance) ? "-return" : ""}`;
      await page.evaluate(({ fp, stance }) => {
        const game = window.__game;
        if (game.getState().firstPerson !== fp) game.getState().toggleFirstPerson();
        game.getState().setStance(stance);
        if (game.getState().stance !== stance || game.getState().firstPerson !== fp) throw Error(`Rejected ${stance}`);
      }, { fp, stance });
      await page.waitForFunction((names) => names.every(n => window.__miseReadOnly?.anchor?.(n)), subjects[stance], { timeout: 20000 });
      if (stance === "sauce") {
        // A stopped clip may not rewrite unchanged tracks. Check the whole
        // hold, not just the frame the camera happens to settle on.
        await page.evaluate(async () => {
          const d = window.__miseReadOnly;
          for (let frame = 0; frame < 180; frame++) {
            await new Promise(resolve => requestAnimationFrame(resolve));
            const face = d.anchor("DimitriFace");
            const pan = d.anchor("WorkingSauce");
            if (!face || !pan || !(face[1] > pan[1] + 0.1)) {
              throw Error(`Warning collapsed at frame ${frame}: face ${face}, pan ${pan}`);
            }
          }
        });
      }
      // Dolly damping uses capped render delta, not the replay's stopped clock.
      await page.evaluate(() => new Promise(resolve => {
        const start = performance.now();
        let frames = 0;
        function frame() {
          if (++frames >= 36 && performance.now() - start > 1800) resolve();
          else requestAnimationFrame(frame);
        }
        requestAnimationFrame(frame);
      }));
      const { eye, rows, bad } = await page.evaluate(names => {
        const d = window.__miseReadOnly;
        const rows = names.map(name => {
          const point = d.anchor(name);
          const [p] = d.probe([point]);
          // A spoon can cross the centre of the pan. Demand an actual first
          // hit within a small patch, never accept a hit behind another mesh.
          const radius = Math.max(2, Math.round(innerHeight / 120));
          const hits = [[0,0],[-1,0],[1,0],[0,-1],[0,1]].map(([u,v]) =>
            d.pick(p.x + u * radius, p.y + v * radius)[0]?.at ?? "");
          const seen = hits.some(path => path.split("/").includes(name));
          // A submerged spoon should be hidden by the liquid, not by the
          // stove or the worktop. Require physical contact in that case.
          const [x,y,z] = d.anchor("WorkingSauce");
          const immersed = name === "SpoonTip" && point[1] <= y && point[1] >= y - .132 &&
            Math.hypot(point[0]-x,point[2]-z) <= .192 && hits.some(path=>path.split("/").includes("WorkingSauce"));
          return { name, ...p, hits, immersed, ok: !p.covered && (seen || immersed) };
        });
        return { eye: d.eye(), rows, bad: d.bad() };
      }, subjects[stance]);
      await page.screenshot({ path: join(shots, `${label}-${VIEWPORT.width}.png`) });
      const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
      const moved = eyes.has(stance) ? distance(eye, eyes.get(stance)) < 0.15 :
        [...eyes.values()].every(other => distance(eye, other) > 0.3);
      eyes.set(stance, eye);
      console.log(label, eye, rows.map(r => `${r.name}: ${r.immersed ? "immersed" : r.ok ? "visible" : r.hits.join(" | ")}`));
      if (!moved || bad.length || !rows.length || !rows.every(r => r.ok)) {
        console.error("Invalid view", { label, moved, bad, rows: rows.filter(r => !r.ok) });
        exitCode = 1;
      }
    }
  }

  if (pageErrors.length) {
    console.error(`probe-layout: page errors (${pageErrors.length}):`);
    pageErrors.slice(0, 5).forEach((e) => console.error("  " + e));
    exitCode = 1;
  }
} catch (err) {
  console.error("probe-layout:", err instanceof Error ? err.message : err);
  exitCode = 1;
} finally {
  try { if (browser) await browser.close(); } catch { /* gone */ }
  try { vite.kill("SIGTERM"); } catch { /* gone */ }
}
process.exit(exitCode);
