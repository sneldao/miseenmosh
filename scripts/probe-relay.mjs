/** Check the rendered plate against its replay owner, not just the FIFO.
 * Start Vite with both Living Pass and hatch relay enabled before running.
 * With VITE_GROUPED_LOADS=1, pass --grouped for the two-stop run instead.
 * --art captures the commis and the regulars, including the compact room.
 * --profile also attributes complete frames on the Vite development server. */
import assert from "node:assert/strict";
import { mkdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { profileFrame } from "./profile-frame.mjs";

const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || "playwright");
const root = fileURLToPath(new URL("../film/", import.meta.url));
const profile = process.argv.includes("--profile");
const art = profile || process.argv.includes("--art");
const shots = join(root, "working-service", profile ? "render-reach" : art ? "dining-art" : "relay");
mkdirSync(shots, { recursive: true });
const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH,
  args: ["--enable-unsafe-swiftshader", "--disable-dev-shm-usage"],
});
try {
  const page = await browser.newPage({ viewport: { width: 960, height: 540 } });
  const errors = [];
  page.on("pageerror", (err) => errors.push(String(err)));
  page.on("console", (msg) => {
    if (msg.type() === "error" || msg.text().includes("Keeping original diner geometry")) errors.push(msg.text());
  });
  page.on("response", (r) => { if (r.status() >= 400) errors.push(`${r.status()} ${r.url()}`); });
  if (profile) {
    // Only the isolated probe page sees the renderer. Never expose it in the app.
    await page.route("**/src/scene/Telemetry.tsx*", async (route) => {
      const response = await route.fetch();
      const source = await response.text();
      const body = source.replace("const originalRender = gl.render;",
        "window.__probeFrame = {gl,live}; const originalRender = gl.render;");
      await route.fulfill({ response, body });
    });
  }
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
    ...(profile ? [[10.9, "pickup", "table", null], [11.1, "upswing", "table", null]] : []),
    [11.3, "bite", "table", null],
  ];
  const grouped = process.argv.includes("--grouped");
  for (const outcome of grouped ? [] : art ? ["save"] : ["save", "miss"]) {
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
      assert.equal(await page.locator("vite-error-overlay").count(), 0, `Vite overlay during ${name}`);
      if (profile && ["commis", "pickup", "bite"].includes(name)) {
        await profileFrame(page, name, shots);
      }
      await page.screenshot({ path: join(shots, `${outcome}-${name}.png`) });
      if (art && ["commis", "bite"].includes(name)) {
        const stats = await page.evaluate(() => {
          const { render, memory, propErrors } = window.__miseReadOnly.snapshot();
          const { profile, anchor } = window.__miseReadOnly;
          const { pixelRatio, shadows } = profile();
          return {
            render, memory, propErrors, pixelRatio, shadows,
            commis: anchor("ServiceFace-commis"), neck: anchor("ServiceFace-regular"),
            collar: anchor("RegularCollar"),
          };
        });
        assert.deepEqual(stats.propErrors, []);
        if (name === "commis") assert.ok(stats.commis && stats.commis[1] > plate[1]);
        if (name === "bite") {
          assert.ok(stats.neck && stats.collar && stats.neck[1] > top[1]);
          const gap = Math.hypot(...stats.neck.map((v, i) => v - stats.collar[i]));
          assert.ok(gap < 0.055, `Regular's collar is ${gap}m from the neck`);
        }
        console.log("Render", name, JSON.stringify(stats));
      }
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
      if (["pickup", "upswing", "bite"].includes(name)) assert.equal(tracked.reaction, reduced ? "fine" : "nectar");
      else assert.equal(tracked.reaction, null);
    }
    if (art) {
      await page.setViewportSize({ width: 740, height: 390 });
      await settle(8);
      await page.screenshot({ path: join(shots, "compact-bite.png") });
      await page.setViewportSize({ width: 1280, height: 720 });
      await page.evaluate(() => {
        window.__filmCam = { pos: [3.4, 1.52, -7.0], look: [2.36, 1.06, -8.85], fov: 41 };
      });
      await settle(9);
      await page.screenshot({ path: join(shots, "regulars.png") });
      await page.evaluate(() => {
        window.__filmCam = { pos: [-0.65, 2.09, -5.18], look: [0.2, 1.05, -8.7], fov: 66 };
      });
      await settle(9);
      await page.screenshot({ path: join(shots, "room-wide.png") });
    }
  }
  if (grouped) {
    for (const reduced of [false, true]) {
      await page.emulateMedia({ reducedMotion: reduced ? "reduce" : "no-preference" });
      await probeGrouped(page, settle, hatch, reduced);
    }
  }
  assert.equal(await page.locator("vite-error-overlay").count(), 0);
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}

async function probeGrouped(page, settle, hatch, reduced) {
  // Use real service actions until the first two-stop pickup. No injection
  // of tickets, trips, arrival times or camera-dependent simulation steps.
  const stops = await page.evaluate(async () => {
    const { advanceSimulation, SIM_STEP } = await import("/src/game/timing.ts");
    window.__replay.load({ name: "grouped", seed: 9001, start: { night: 2 }, steps: [] });
    const read = window.__game.getState;
    if (!read().delivery.grouped) throw Error("Start Vite with VITE_GROUPED_LOADS=1 and both relay flags");
    const step = () => advanceSimulation(0, SIM_STEP, read().tick);
    for (let i = 0; i < 1500; i++) {
      const s = read();
      if (i % 5 === 0) {
        const held = s.tickets.find(t => t.state === "pass");
        const ready = s.tickets.find(t => t.state === "ready");
        const next = s.tickets.find(t => t.state === "rail" &&
          !s.tickets.some(p => p.station === t.station && p.state === "plating"));
        if (s.sauce) s.whisk();
        else if (held) s.judge("serve");
        else if (ready) s.collectPlate(ready.id);
        else if (next) s.plateToPass(next.id);
      }
      step();
      const load = read().delivery.active;
      if (load?.nextStop) {
        read().setStance("room");
        return [load, load.nextStop].map(t => ({
          id: t.id, table: t.table, guestId: t.guestId, tickets: t.plates.map(p => p.ticketId),
        }));
      }
    }
    throw Error("No two-stop load lifted");
  });
  assert.notEqual(stops[0].table, stops[1].table);
  if (!reduced) {
    await page.waitForFunction(() => window.__miseReadOnly.anchor("TraySocket") &&
      window.__miseReadOnly.anchor("RelayWaiter"), null, { timeout: 90000 });
  }
  console.log("Grouped stops", stops);
  const kitchen = { pos: [3.04, 2.13, -4.24], look: [1.8, 1.1, -2.79], fov: 51 };
  for (const [name, owner, landed] of [
    ["kitchen", "TraySocket", 0], ["shelf", "StagedTray", 0], ["outbound", "WaiterTray", 0],
    ["between", "WaiterTray", 1], ["served", null, 2],
  ]) {
    if (reduced && ["kitchen", "outbound"].includes(name)) continue;
    const arrivals = await page.evaluate(async ({ name, stops, kitchen, hatch }) => {
      const { sampleTrip } = await import("/src/game/delivery.ts");
      const { advanceSimulation, SIM_STEP } = await import("/src/game/timing.ts");
      const read = window.__game.getState;
      for (let i = 0; i < 200; i++) {
        const { delivery: d, serviceTime } = read();
        const leg = name === "kitchen" ? d.active : d.relay.waiter;
        const sm = leg && sampleTrip(leg, serviceTime);
        const reached = name === "shelf" ? d.relay.shelf?.id === stops[0].id
          : name === "served" ? d.arrivals.some(a => a.trip.id === stops[1].id)
          : leg?.id === stops[Number(name === "between")].id && sm.phase === "carry" && sm.progress >= 0.42;
        if (reached) {
          const [x,,z] = sm?.pos ?? [0, 0, 0];
          const side = name === "outbound" ? 1 : -1;
          window.__filmCam = name === "shelf" ? hatch : name === "kitchen" ? kitchen
            : { pos: [x + side * 1.55, 2.45, z + 1.2], look: [x, 1.35, z - 0.35], fov: 55 };
          return d.arrivals.filter(a => stops.some(stop => stop.id === a.trip.id))
            .map(({ trip: t }) => ({ id: t.id, table: t.table, guestId: t.guestId, tickets: t.plates.map(p => p.ticketId) }));
        }
        advanceSimulation(0, SIM_STEP, read().tick);
      }
      throw Error(`Missed ${name} checkpoint`);
    }, { name, stops, kitchen, hatch });
    assert.deepEqual(arrivals, stops.slice(0, landed));
    await settle(9);
    const readPositions = (pause = false) => page.evaluate(({ owner, stops, pause }) => {
      // Pause in the same browser task as the reference measurement. A
      // screenshot can take several frames of yaw interpolation to finish.
      if (pause) {
        const s = window.__game.getState();
        s.togglePause();
        s.tick(0.1);
        if (!window.__game.getState().paused || window.__game.getState().serviceTime !== s.serviceTime) {
          throw Error("Service advanced during pause");
        }
      }
      const { anchor, bad } = window.__miseReadOnly;
      return {
        bad: bad(), board: owner && anchor(owner),
        tables: stops.map(s => anchor(`Table-${s.table}`)),
        rows: stops.map(s => s.tickets.map(id => anchor(`ServedPlate-${id}`))),
      };
    }, { owner, stops, pause });
    const positions = await readPositions();
    await page.screenshot({ path: join(shots, `grouped-${reduced ? "reduced-" : ""}${name}.png`) });
    assert.deepEqual(positions.bad, []);
    positions.rows.forEach((row, i) => {
      const onTable = i < landed;
      if (reduced && owner === "WaiterTray" && !onTable) {
        assert.equal(positions.board, null);
        assert.ok(row.every(p => p === null));
        return;
      }
      const [x, y, z] = onTable ? positions.tables[i] : positions.board;
      row.forEach(([px, py, pz], j) => {
        const dx = row.length === 1 ? 0 : (j - 0.5) * 0.3;
        const dz = onTable ? 0 : (i - 0.5) * 0.3;
        assert.ok(Math.hypot(px - x - dx, py - y - (onTable ? 0.026 : 0.014), pz - z - dz) < 0.005,
          `${name}: wrong socket for ticket ${stops[i].tickets[j]}`);
      });
    });
    if (name === "between") {
      const paused = await readPositions(true);
      await settle(3);
      assert.deepEqual(await readPositions(), paused);
      await page.evaluate(() => window.__game.getState().togglePause());
    }
    console.log(name, JSON.stringify(positions.rows));
  }
}
