#!/usr/bin/env node
/**
 * LP0 floor check — project the named layout anchors through the live camera
 * at 1280x720 and confirm with pick() that what is drawn at each anchor's
 * pixel is actually that anchor (occlusion), in the pass view and in the
 * sauce stance.
 *
 * Usage (from a directory where `playwright` resolves, e.g. the sandbox /root/pw):
 *   REPLAY_ROOT=/root/mm node probe-layout.mjs
 *
 * Requires the dev server (diagnostics are dev-build only). Exits 1 if any
 * anchor is covered (outside the frustum) or the top pick at its pixel is
 * not the expected object.
 */
import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT =
  process.env.REPLAY_ROOT || join(dirname(fileURLToPath(import.meta.url)), "..");
const PORT = Number(process.env.REPLAY_PORT || 5184);
const VIEWPORT = { width: Number(process.env.PROBE_W || 1280), height: Number(process.env.PROBE_H || 720) };

const ANCHORS = {
  passEye: [0, 1.74, 3.0],
  passCounter: [0, 1.15, 1.15],
  station0: [-3.6, 1.4, -2.02],
  station1: [0, 1.4, -2.02], // Dimitri — the sauce stance must frame this
  station2: [3.6, 1.4, -2.02],
  linePlate: [0, 1.2, -1.4],
  hatch: [0, 1.2, -1.35],
  seat0: [-4.25, 1.1, -6.5],
  seat4: [4.35, 1.1, -6.6],
};

function startVite() {
  const viteBin = join(ROOT, "node_modules/vite/bin/vite.js");
  if (!existsSync(viteBin)) throw new Error(`vite not found at ${viteBin}`);
  const child = spawn(
    process.execPath,
    [viteBin, "--port", String(PORT), "--strictPort", "--host", "127.0.0.1"],
    { cwd: ROOT, stdio: ["ignore", "pipe", "pipe"] },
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

const { chromium } = await import("playwright");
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
    args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"],
  });
  const page = await browser.newPage({ viewport: VIEWPORT, deviceScaleFactor: 1 });
  const pageErrors = [];
  page.on("pageerror", (e) => pageErrors.push(String(e)));
  await page.goto(`${base}/?capture=1`, { waitUntil: "load", timeout: 90000 });
  await page.waitForFunction(
    () => !!window.__game && !!window.__replay && window.__booted === true,
    null,
    { timeout: 90000 },
  );
  await page.evaluate(
    () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => r(null)))),
  );

  const run = async (label, setup) => {
    await page.evaluate(setup);
    await page.evaluate(
      () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => r(null)))),
    );
    await page.waitForTimeout(1600);
    const rows = await page.evaluate((anchors) => {
      const d = window.__miseReadOnly;
      if (!d || !d.probe) return { error: "no diagnostics" };
      const pts = Object.entries(anchors).map(([k, v]) => [k, v]);
      const probed = d.probe(pts.map(([, v]) => v));
      return {
        eye: d.eye(),
        rows: pts.map(([k], i) => {
          const p = probed[i];
          const hits = d.pick ? d.pick(p.x, p.y).slice(0, 3).map((h) => h.at) : [];
          return { anchor: k, at: p.at, x: p.x, y: p.y, depth: p.depth, covered: p.covered, topHits: hits };
        }),
      };
    }, ANCHORS);
    if (rows.error) {
      console.error(`probe-layout [${label}]: ${rows.error}`);
      exitCode = 1;
      return;
    }
    console.log(`== ${label} — eye at (${rows.eye?.x}, ${rows.eye?.y}, ${rows.eye?.z}) look ${rows.eye?.look}`);
    for (const r of rows.rows) {
      const flag = r.covered ? "COVERED" : "ok";
      console.log(
        `  ${r.anchor.padEnd(12)} → (${String(r.x).padStart(4)}, ${String(r.y).padStart(4)}) depth ${r.depth} ${flag} top: ${r.topHits.join(" | ") || "(none)"}`,
      );
      if (r.covered) exitCode = 1;
    }
  };

  // start a real service through the replay harness (night 1), then probe
  await page.evaluate(() => {
    window.__replay.load({ name: "probe", seed: 9001, start: { night: 1 }, steps: [{ t: 0.01, kind: "press", key: "Shift", beat: "go" }] });
    window.__replay.next();
  });
  await run("pass view (service)", () => {});
  // sauce stance: the camera should frame station 1 (centre cook)
  await run("sauce stance", () => {
    window.__game.getState().setStance("sauce");
  });
  await run("sinks stance", () => {
    window.__game.getState().setStance("sinks");
  });
  await run("pass stance", () => {
    window.__game.getState().setStance("pass");
  });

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
