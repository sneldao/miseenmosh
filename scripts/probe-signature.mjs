/** Packet J: use a real mouse to rescue the first order; leave the same
 * order untouched in a second service. Only the optional preview's wall
 * clock is stepped for photos. No camera overrides or fabricated arrivals. */
import assert from "node:assert/strict";
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || "playwright");
const shots = fileURLToPath(new URL("../film/working-service/signature/", import.meta.url));
mkdirSync(shots, { recursive: true });
const browser = await chromium.launch({
  args: ["--enable-unsafe-swiftshader", "--disable-dev-shm-usage"],
  executablePath: process.env.CHROME_PATH,
});
const errors = [];
const frames = {};
const kitchenOnly = process.argv.includes("--kitchen");
const page = await browser.newPage({ viewport: { width: 1152, height: 648 } });
page.on("pageerror", e => errors.push(String(e)));
page.on("console", m => {
  if (m.type() === "error" || /context lost|Keeping original diner/.test(m.text())) errors.push(m.text());
});
page.on("response", r => {
  if (r.status() >= 400) errors.push(`${r.status()} ${new URL(r.url()).pathname}`);
});
const settle = (count = 6) => page.evaluate(async n => {
  while (n--) await new Promise(requestAnimationFrame);
}, count);
const key = k => page.keyboard.press(k);
const next = async beat => assert.equal(await page.evaluate(() => window.__replay.next()?.name), beat);
const frozen = () => page.evaluate(() => {
  const s = window.__game.getState();
  return JSON.stringify([s.serviceTime, s.served, s.delivery, s.tickets, s.cooks, s.stance, s.firstPerson, s.career]);
});

async function capture(name) {
  const frame = await page.evaluate(() => {
    const d = window.__miseReadOnly;
    const { render, memory, propErrors } = d.snapshot();
    const s = window.__game.getState();
    const nodes = ["ServiceFace-petra", "DimitriFace", "ServiceFace-anwar", "WorkingSauce",
      "SignatureWhiskTip", "PreviewPlate-1", "ServedPlate-1", "Table-13"];
    return {
      at: s.serviceTime, served: s.served, stance: s.stance, inspecting: s.inspecting,
      sauce: s.tickets.find(t => t.id === 1)?.sauce, band: s.taste?.band,
      camera: d.eye(), render, memory, propErrors, bad: d.bad(),
      anchors: Object.fromEntries(nodes.map(n => [n, d.anchor(n)])),
    };
  });
  frames[name] = frame;
  await page.screenshot({ path: join(shots, `${name}.png`) });
  console.log(name, frame.at, frame.render.calls, frame.render.triangles, frame.band ?? frame.sauce);
  assert.equal(await page.locator("vite-error-overlay").count(), 0);
  assert.deepEqual([...errors, ...frame.bad, ...frame.propErrors], []);
  return frame;
}

async function service(save) {
  const tag = save ? "save" : "miss";
  // Walking to sauce during the warning extends the residency window by 4s.
  const end = save ? 4.25 : 12.3;
  await page.evaluate(({ save, end }) => {
    const beat = (t, name) => ({ t, kind: "press", key: "Shift", beat: name });
    window.__replay.load({ name: "signature", seed: 9001, start: { night: 2 }, trackTicketId: 1,
      steps: [beat(0, "opening"), { t: 0.05, kind: "action", name: "plateToPass", args: [1] },
        beat(2.6, "warning"), beat(save ? 3.1 : 11.3, "outcome"), beat(end, "ready"),
        beat(end + 0.4, "service"), beat(end + 8, "landed")] });
  }, { save, end });
  await next("opening");
  await page.waitForFunction(() => ["ServiceFace-petra", "DimitriFace", "ServiceFace-anwar", "WorkingSauce"]
    .every(n => window.__miseReadOnly.anchor(n)));
  await settle(23);
  if (save) await capture("brigade");
  await next("warning");
  await key("q");
  await settle(24);
  const pan = await capture(`${tag}-pan`);
  assert.equal(pan.stance, "sauce");
  if (save) {
    const [x, y] = [576, 360];
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + 86, y);
    for (let i = 1; i <= 24; i++) {
      const a = i * Math.PI / 12;
      await page.mouse.move(x + 86 * Math.cos(a), y + 86 * Math.sin(a));
      if (i === 9) {
        await settle(3);
        const work = await capture("stir");
        assert.ok(!work.sauce, "The partial turn must not resolve the ticket");
        const [px, py, pz] = work.anchors.WorkingSauce;
        const [tx, ty, tz] = work.anchors.SignatureWhiskTip;
        assert.ok(Math.hypot(tx - px, tz - pz) < 0.15 && Math.abs(ty - py) < 0.03);
      }
    }
    // Check before mouseup so a station click cannot masquerade as a stir.
    const saved = await page.evaluate(() => window.__game.getState().tickets.find(t => t.id === 1)?.sauce);
    await page.mouse.up();
    assert.equal(saved, "saved");
  }
  await next("outcome");
  await settle(8);
  const result = await capture(`${tag}-outcome`);
  assert.equal(result.sauce, save ? "saved" : "split");
  await key("0");
  await next("ready");
  await page.evaluate(() => window.__game.getState().collectPlate(1));
  await page.waitForSelector(".pass-panel");
  await key("i");
  await settle(28);
  assert.equal((await capture(`${tag}-inspection`)).inspecting, true);
  await page.evaluate(() => window.__game.getState().setInspecting(false));
  await key("s");
  await next("service");
  await settle(20);
  const before = await frozen();
  if (kitchenOnly) return;
  await page.waitForSelector(".taste-invite");
  await page.evaluate(() => { window.shotMs = 0; });
  await key("l");
  await page.waitForSelector(".taste.signature-bite");
  for (const [ms, beat] of [[350, "plate"], [1880, "fork"], [2900, "verdict"], [4660, "cook"]]) {
    const duration = await page.evaluate(() => window.__game.getState().taste.duration);
    if (ms > duration * 1000) continue;
    await page.evaluate(t => { window.shotMs = t; }, ms);
    await settle(6);
    const f = await capture(`${tag}-${beat}`);
    assert.equal(f.served, 1);
    assert.equal(f.band, save ? "nectar" : "fine");
    assert.equal(await frozen(), before, "The preview advanced or mutated service");
    const p = f.anchors["PreviewPlate-1"], top = f.anchors["Table-13"];
    assert.ok(p && Math.hypot(p[0] - top[0], p[2] - top[2]) < 0.005);
    assert.ok(p[1] > top[1] && p[1] - top[1] < 0.05);
    if (beat === "fork" && save) {
      await page.setViewportSize({ width: 740, height: 390 });
      await settle();
      await capture("compact-fork");
      await page.setViewportSize({ width: 1152, height: 648 });
    }
  }
  await key("Escape");
  await page.evaluate(() => { delete window.shotMs; });
  await settle();
  assert.equal(await frozen(), before);
  assert.equal((await capture(`${tag}-return`)).anchors["PreviewPlate-1"], null);
  await next("landed");
  const arrivals = await page.evaluate(() => window.__game.getState().delivery.arrivals
    .flatMap(({ trip }) => trip.plates.map(p => [p.ticketId, trip.guestId, trip.table])));
  assert.deepEqual(arrivals, [[1, 3, 13]]);
}

try {
  // The simulation is stepped by the repo's seeded replay. Keep the real RAF
  // running while holding the separate taste wall clock at the chosen instant.
  await page.addInitScript(() => {
    const realNow = performance.now.bind(performance);
    const raf = window.requestAnimationFrame.bind(window);
    const clock = () => {
      const start = window.shotMs != null && window.__game?.getState().taste?.startedAt;
      return start ? start + window.shotMs : null;
    };
    performance.now = () => clock() ?? realNow();
    window.requestAnimationFrame = cb => raf(t => cb(clock() ?? t));
  });
  await page.goto(`http://127.0.0.1:${Number(process.env.REPLAY_PORT || 5193)}/?capture=1`);
  await page.waitForFunction(() => window.__booted && window.__replay && window.__miseReadOnly?.anchor,
    null, { timeout: 90000 });
  for (const save of [true, false]) await service(save);
  assert.deepEqual(errors, []);
} catch (err) {
  console.error(errors);
  await page.screenshot({ path: join(shots, "failure.png") }).catch(() => {});
  throw err;
} finally {
  writeFileSync(join(shots, "report.json"), JSON.stringify({ frames, errors }, null, 2));
  await browser.close();
}
