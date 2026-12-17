/** Check the rendered plate against its replay owner, not just the FIFO.
 * Start Vite with both Living Pass and hatch relay enabled before running. */
import assert from "node:assert/strict";
import { mkdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || "playwright");
const root = fileURLToPath(new URL("../film/", import.meta.url));
const shots = join(root, "working-service", "relay");
mkdirSync(shots, { recursive: true });
const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH,
  args: ["--enable-unsafe-swiftshader", "--disable-dev-shm-usage"],
});
try {
  const page = await browser.newPage({ viewport: { width: 960, height: 540 } });
  const errors = [];
  page.on("pageerror", (err) => errors.push(String(err)));
  page.on("console", (msg) => { if (msg.type() === "error") errors.push(msg.text()); });
  page.on("response", (r) => { if (r.status() >= 400) errors.push(`${r.status()} ${r.url()}`); });
  await page.goto(`http://127.0.0.1:${Number(process.env.REPLAY_PORT || 5192)}/?capture=1`);
  await page.waitForFunction(() => window.__booted && window.__replay && window.__miseReadOnly?.anchor,
    null, { timeout: 90000 });
  const settle = (frames) => page.evaluate(async (n) => {
    for (let i = 0; i < n; i++) await new Promise(requestAnimationFrame);
  }, frames);
  const hatch = { pos: [0.17, 2.19, -3.36], look: [1.8, 1.3, -4.95], fov: 45 };
  const aisle = { pos: [4.84, 2.15, -5.36], look: [2.7, 1.24, -6.83], fov: 52 };
  const beats = [
    [5.6, "commis", "kitchen", { pos: [3.04, 2.13, -4.24], look: [1.8, 1.1, -2.79], fov: 51 }],
    [6.9, "handoff", "shelf", hatch],
    [7.2, "lift", "room", hatch],
    [7.9, "waiter", "room", aisle],
    [9.3, "place", "room", { pos: [1.09, 1.97, -6.1], look: [2.8, 1.12, -8.18], fov: 47 }],
    [9.5, "landed", "table", aisle],
    [11.3, "bite", "table", null],
  ];
  for (const outcome of ["save", "miss"]) {
    const reduced = outcome === "miss";
    await page.emulateMedia({ reducedMotion: reduced ? "reduce" : "no-preference" });
    const scene = JSON.parse(readFileSync(join(root, "replays", `living-pass-${outcome}.json`), "utf8"));
    const offset = reduced ? 4.1 : 0;
    const checks = beats.filter(([, name]) => !reduced || ["handoff", "waiter", "bite"].includes(name));
    scene.steps = [
      ...scene.steps.filter((s) => s.t < 5 + offset).map(({ beat, ...step }) => step),
      ...checks.map(([t, beat]) => ({ t: t + offset, kind: "press", key: "Shift", beat })),
    ];
    await page.evaluate((data) => window.__replay.load(data), scene);
    if (!reduced) {
      await page.waitForFunction(() => window.__miseReadOnly.anchor("TraySocket") &&
        window.__miseReadOnly.anchor("RelayWaiter"), null, { timeout: 90000 });
    }
    for (const [, name, leg, camera] of checks) {
      const snap = await page.evaluate((cam) => {
        const result = window.__replay.next();
        if (cam) window.__filmCam = cam;
        else {
          delete window.__filmCam;
          window.__game.getState().setStance("room");
        }
        return result;
      }, camera);
      assert.equal(snap.name, name);
      const { tracked, plates, table, recipient } = snap.delivery;
      assert.equal(tracked.leg, leg);
      assert.deepEqual([table, recipient.id, plates[0].ticketId, plates[0].markSeed], [13, 3, 1, 3545091765]);
      await settle(!camera && !reduced ? 40 : 9);
      const { plate, shelf, board, socket, top, bad } = await page.evaluate(() => {
        const { anchor, bad } = window.__miseReadOnly;
        return {
          plate: anchor("ServedPlate-1"), shelf: anchor("StagedTray"),
          board: anchor("WaiterTray"), socket: anchor("TraySocket"), top: anchor("Table-13"), bad: bad(),
        };
      });
      console.log(outcome, name, tracked, { plate, shelf, board, top });
      await page.screenshot({ path: join(shots, `${outcome}-${name}.png`) });
      assert.deepEqual(bad, []);
      assert.equal(!!shelf, leg === "shelf");
      assert.equal(!!board, !reduced);
      if (reduced && leg === "room") assert.equal(plate, null);
      else {
        assert.ok(plate?.every(Number.isFinite));
        const base = { shelf: [1.8, 1.14, -4.95], room: board, table: top, kitchen: socket }[leg];
        assert.ok(base);
        const height = leg === "table" ? 0.026 : 0.014;
        assert.ok(Math.hypot(plate[0] - base[0], plate[1] - base[1] - height, plate[2] - base[2]) < 0.005);
      }
      if (name === "bite") assert.equal(tracked.reaction, reduced ? "fine" : "nectar");
      else assert.equal(tracked.reaction, null);
    }
  }
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
