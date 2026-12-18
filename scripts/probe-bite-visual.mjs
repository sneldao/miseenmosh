/** Packet J visual composition probe: reach the deterministic saved-lamb
 * first bite through the real replay/store path, then hold only the preview
 * wall clock for composition captures. No delivery state is fabricated. */
import assert from "node:assert/strict";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || "playwright");
const reduced = process.argv.includes("--reduced");
const compact = process.argv.includes("--compact");
const variant = [reduced && "reduced", compact && "compact"].filter(Boolean).join("-");
const out = fileURLToPath(new URL(`../film/working-service/bite-visual${variant ? `-${variant}` : ""}/`, import.meta.url));
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({
  args: ["--enable-unsafe-swiftshader", "--disable-dev-shm-usage"],
  executablePath: process.env.CHROME_PATH,
});
const errors = [];
const page = await browser.newPage({ viewport: compact ? { width: 740, height: 390 } : { width: 1152, height: 648 } });
if (reduced) await page.emulateMedia({ reducedMotion: "reduce" });
page.on("pageerror", e => errors.push(String(e)));
page.on("console", m => {
  if (m.type() === "error" || /context lost/i.test(m.text())) errors.push(m.text());
});
page.on("response", r => {
  if (r.status() >= 400) errors.push(`${r.status()} ${new URL(r.url()).pathname}`);
});
const settle = (count = 5) => page.evaluate(async n => {
  while (n--) await new Promise(requestAnimationFrame);
}, count);
const frames = {};

async function capture(name) {
  const frame = await page.evaluate(() => {
    const d = window.__miseReadOnly;
    const s = window.__game.getState();
    const nodes = ["PreviewPlate-1", "Table-13", "DinerFork-3", "DimitriFace"];
    return {
      at: s.serviceTime,
      paused: s.paused,
      band: s.taste?.band,
      camera: d.eye(),
      render: d.snapshot().render,
      bad: d.bad(),
      anchors: Object.fromEntries(nodes.map(n => [n, d.anchor(n)])),
      hudHidden: [...document.querySelectorAll(".hud > *")]
        .filter(el => !el.classList.contains("taste") && getComputedStyle(el).display !== "none")
        .length === 0,
    };
  });
  frames[name] = frame;
  await page.screenshot({ path: join(out, `${name}.png`) });
  console.log(name, frame.render.calls, frame.render.triangles, frame.band, frame.camera);
  assert.equal(await page.locator("vite-error-overlay").count(), 0);
  assert.deepEqual([...errors, ...frame.bad], []);
  return frame;
}

try {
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
  const base = JSON.parse(readFileSync(new URL("../film/replays/living-pass-save.json", import.meta.url), "utf8"));
  const scene = { ...base, name: "bite-visual", steps: base.steps.filter(s => s.t <= 4.133) };
  await page.evaluate(sc => window.__replay.load(sc), scene);
  for (const beat of ["lamb-fired", "split-called", "whisked", "lamb-served"]) {
    assert.equal(await page.evaluate(() => window.__replay.next()?.name), beat);
    await settle(2);
  }
  await page.evaluate(() => { window.shotMs = 0; });
  assert.equal(await page.evaluate(() => window.__replay.next()?.name), "taste-lamb");
  await page.waitForSelector(".taste.signature-bite");
  await page.waitForFunction(() => window.__miseReadOnly.anchor("PreviewPlate-1"));
  for (const [ms, beat] of [[350, "plate"], [1880, "fork"], [2900, "verdict"], [4900, "cook"]]) {
    await page.evaluate(t => { window.shotMs = t; }, ms);
    await settle(7);
    const f = await capture(beat);
    assert.equal(f.paused, true);
    assert.equal(f.band, "nectar");
    assert.equal(f.hudHidden, true);
    assert.ok(f.anchors["PreviewPlate-1"], `${beat}: preview plate missing`);
  }
  const fork = frames.fork.anchors["DinerFork-3"];
  assert.ok(fork, "the tasting fork did not pose for the preview");
  assert.equal(errors.length, 0);
} catch (err) {
  console.error(errors);
  await page.screenshot({ path: join(out, "failure.png") }).catch(() => {});
  throw err;
} finally {
  writeFileSync(join(out, "report.json"), JSON.stringify({ frames, errors }, null, 2));
  await browser.close();
}
