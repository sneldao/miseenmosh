# Frame budget note (2026-11-30)

Symptom reported from a real playtest: **37–43 fps, alternating ~16.7 ms and
~33.4 ms frames.** That pattern means frames just miss the vsync window — the
GPU or submission pass lands a shade over 16.7 ms, so every other frame waits.

## What was counted, not guessed

`?stats=1` in a diagnostics build prints the live scene graph. First reading, on the
service scene at the title/early-service camera:

```
objects 1091 · meshes 545 · visible 308 · skinned 6 · instanced 0
materials 469 (textured 45) · geometries 169 unique
shadowCasters 79 · mergedMeshes 53 · lights 6
```

Three suspects this ruled out:

- **Point lights are not shadow casters.** Three point lights exist
  (`[0,4.2,-8.2]`, `[0,2.4,-6.2]`, and the flash `[0,3.2,0]`), none with
  `castShadow`. There is no cube-map shadow pass. Only the one directional key
  light casts, so 79 casters × 1 extra draw ≈ 21% of the 372 measured draws.
- **`StaticMerge` is already at its ceiling.** It buckets by material
  signature (colour, roughness, metalness, opacity, map), and the art direction
  deliberately varies colour per prop — so most buckets hold one member and are
  correctly skipped. 53 merged meshes is what the current palette allows.
  Broadening the buckets would merge visibly different props, which is worse
  than the draw call.
- **Nothing allocates geometry per frame.** A scan for `setAttribute`,
  `needsUpdate`, `new BufferGeometry` inside `useFrame` came back empty. The
  only per-frame allocations were six objects per cook in the gaze maths.

## What changed

| change | what it buys |
| --- | --- |
| shadow map 2048 → 1024, camera fitted to the room (24×20 m → 17×14.5 m) | 4× less shadow fill and fewer casters inside the frustum; texel density drops from about 85 px/m to 60 px/m, so this is a visible quality tradeoff to inspect, not a free win |
| fixed 0.1 s simulation steps driven by an accumulator | correctness first: 30Hz and 60Hz machines advance the same service time; long frames are capped rather than spiralling |
| `PerformanceMonitor` wired directly to `setDpr`, DPR floor 0.85 | fill is the wall, not draw calls: 4.4 M pixels at DPR 1.5 under six lights. `AdaptiveDpr` alone does not read the monitor in this drei version, so the adaptation is explicit rather than decorative |
| identity-preserving tick commits, with authoritative values left continuous | the simulation commits at 10Hz instead of every display frame, without rounding morale, overload, ticket age or the service clock back into itself |
| gaze quaternions hoisted to module scratch | 6 fewer allocations per cook per frame |

## What was NOT reproducible here

The sandbox browser throttles offscreen to ~500 ms intervals, and the bench's
own `unstable` guard flags every run it produces here — so no fps figure from
this environment is evidence. What the bench *did* show before the change is
the shape of the problem: submission CPU median 5 ms with **p95 13.5 ms**, a
p95 that crosses the 16.7 ms budget exactly as the reported 16.7/33.4 ms
alternation implies.

To confirm on hardware that renders honestly, measure the production artifact,
not only dev mode:

```
VITE_DIAGNOSTICS=1 npm run build
npm run preview
# then open http://localhost:4173/?bench=1     (3 windows × 120 frames)
# or http://localhost:4173/?stats=1            (scene graph counts)
```

For capture validation, pin resolution instead of letting adaptation resize the
canvas mid-shot:

```
http://localhost:4173/?capture=1&bench=1
```

`capture` accepts an optional DPR value (`?capture=1.25`); bare `capture` means
1.0, clamped between 0.85 and the art-direction maximum. Ordinary gameplay
omits `capture` and uses the adaptive resolution path. `bench` prints one
`[bench]` line with per-window intervals, submission CPU, draw calls and an
`unstable` flag. Treat any run where `unstable: true` as a rumour.

## The next real win, if the budget is still tight

Instanced meshes (`instanced: 0` today). The repeated props — bottle rows,
plate stacks, pan rails — are separate draws with separate materials. Grouping
them per identical geometry+material is the change that removes draws rather
than shaving their cost. Do it with `?stats=1` open, one cluster at a time, and
re-read the number after each; the clusters the instrument prints are already
sorted by where they sit.

## 2 Dec additions — what they cost, and what is still unmeasured

The playtest response added a `PassPrinter` prop (6 small meshes, no lights, no
shadow casters beyond its body) and widened the rail from 6 to 9 docket cards at
peak. Both are draws, not passes: +6 and +3 against a measured 372 at the time
of the note above, so re-read `?stats=1` rather than assuming.

Two CPU costs named in the same pass landed exactly when the room was
busiest. Both are now closed, and the first is measured.

## Closed 2 Dec — the rail stopped paying per ticket

- **The rail no longer subscribes to `serviceTime`.** The torn stub gates
  itself from `stubFrame(age)` inside its own `useFrame` and hides its group
  when the clock passes `STUB_LIFE` (`src/scene/docketPaper.ts`,
  `RailDockets.tsx`). Two regression tests pin the window: visible for the
  whole 25 s, gone at 25.0 s, never visible before the theft lands.
- **The paper is painted once and blitted; the canvases are recycled.**
  `paintDocketPaper` runs on one shared plate at first use; `docketTexture`
  copies it and draws only the ink per ticket, and `releaseDocketTexture`
  returns the card to a free list (double release is a no-op) instead of
  throwing a 240×330 canvas away. `src/scene/docketPaper.test.ts` holds the
  invariant: two cards, one paper paint, one blit each, and the third
  acquisition reuses a released canvas.

Measured in headless Chrome 158 (ANGLE/Metal, no vsync throttling), the
shipping painter transpiled with esbuild, 5 alternating rounds × 100 bursts of
nine cards:

| path | ms of main-thread work per 9-card burst |
| --- | --- |
| paper + ink per card, fresh canvas (before) | 1.509 |
| shared paper, blit, recycled canvas (after) | 0.114 |

**13.2× less, 92.4% saved.** Attribution, per nine cards on a reused canvas:
paper paint 0.388 ms, ink 0.073 ms, canvas allocation and context 0.033 ms — so
the paper, not the allocation, was the largest single cost. Round values ranged
1.32–3.47 ms before and 0.09–0.61 ms after (one noisy round each); treat the
ratio as the finding, not the absolute milliseconds.

## Judder measured on hardware that renders honestly — 2 Dec

The earlier note said this box could not run the scene. It can serve it: the
built `dist/` played in Chrome 158 on an Apple M3 through ANGLE/Metal, at
1280×633 CSS px and DPR 1, arcade slice, frame intervals sampled with rAF.

| moment | fps | median | p95 | p99 | max | frames > 33 ms |
| --- | --- | --- | --- | --- | --- | --- |
| first 5 s of service | 60.2 | 16.7 | 16.7 | — | 16.8 | 0 |
| mid-service (rail filling, press card up) | 53.4 | 16.7 | 16.7 | 49.9 | 449.9 | 3 |

So the reported 37–43 fps is not reproduced here, and the failure mode has
changed shape: the median and p95 sit on the vsync window and a handful of
frames stall for 50–450 ms. **Judder is now a hitch class, not sustained
overload.** The hitch is unprofiled: candidates in the code are the per-spawn
texture upload that pooling does not remove, the 10 Hz re-render of `Plates`
(`KitchenScene.tsx` subscribes to `serviceTime` for the sear ring and the
correction), and a first-time cost on whatever starts at that second (pass
printer bark, voice decode). Profile the long frame before changing either.

Both rows come from this machine at one viewport: a laptop at 1080p and DPR 1.5
rasterises about 5× the pixels, so re-measure there with `?bench=1` in a
`VITE_DIAGNOSTICS=1` build before claiming the budget is met.

## 5 Dec — "juddering and vibrating as the game progresses"

Four costs, three of which grow with the night (which is the shape the reports
have) plus one bug in the adaptive resolution. Two of them were found on a
base that predates the 2 Dec rail pass, so this branch started by re-fixing
work the rail pass had already done; the duplicated torn-stub gate was dropped
in the rebase and what remains is written against the pooled dockets.

1. **The scream meter re-rendered the whole HUD at 60 Hz.** `useScreamCharge`
   lived in the root `HUD` and `setCharge`s on every rAF while the key is
   held, so holding Space re-rendered the entire `.hud` overlay every frame —
   at the exact moment the player is making everything else expensive. Fixed:
   `<ScreamMeter />` is a leaf that owns the hook. It is mounted for the whole
   service phase and only its visible half is gated, so a scream still charges
   during the opening step.
2. **A serve still re-inked every docket.** The 2 Dec pass made the paper
   cheap (paint once, blit, pool the canvas), but keys are positional: serving
   the front docket changes every remaining card's digit, and the digit was
   part of the ink. So a serve still re-blitted and re-uploaded the whole rail
   — cheap enough to miss at three dockets, a catch at nine. Fixed: the digit
   is its own 48×48 plane in front of the paper (`docketLayout.ts`), painted
   once per number and cached for the life of the page, so a serve allocates
   and uploads nothing. `docketLayout.test.ts` pins the placement: the digit
   is a sibling of the card mesh and must include the card's own offset — the
   first cut of this change forgot it and floated the digits above the rail.
3. **The stolen-ticket stub.** Already fixed on 2 Dec (the stub gates itself
   from the service clock inside its own frame loop, so the rail never
   re-renders to expire it). This branch's first cut re-fixed it with a
   boolean store selector; that duplicate gate is gone. Note for the note: a
   re-render does not re-subscribe a `useFrame` loop — the cost is body
   reconciliation and material updates, not re-registration.
4. **Adaptive resolution limit-cycled.** With bounds `[50, 57]` and drei's
   default threshold, a machine hovering at the band downshifted on a slow
   stretch, ran faster at the lower resolution, upshifted back into the load
   that made it slow, and dropped again. Each flip resizes the backbuffer — a
   hitch and a visible pop that players read as vibration. Fixed by making
   resolution a one-way ratchet within a night (`adaptiveDpr.ts`): the monitor
   may only lower the DPR, `threshold` is 0.85 (drei's test is `>`, so 0.85 is
   9 of 10 windows and 0.9 would have been 10 of 10 — a single fast window
   would cancel the downshift), and one sustained drop steps straight to the
   floor (`step={0.25}`) instead of walking there in five resizes. The monitor
   is keyed by night, so each service starts from full resolution with fresh
   samples.

drei's `flipflops`/`onFallback` was tried and removed: `flipped` increments on
every incline, including the no-op incline at factor 1, so a machine holding
60 fps trips `flipflops={4}` within ~12 s of boot and is locked at the floor
for the session. A ratchet gets the same "stop the cycle" result without
punishing healthy machines. Two consequences worth stating: a machine sitting
in 50–59 fps never downshifts (it never sees 9 of 10 windows under 50) and
stays at full DPR; and a machine that drops does not regain resolution until
the next night. Both are deliberate — a resize is a visible event, so the
resolution change should be rare.

`tsc --noEmit` clean, 308/308 tests pass, including new pins for the digit
placement, the once-per-number digit textures, the paper/ink split, and the
ratchet's no-upshift and floor rules. These were *implemented* claims until the
pass below; the numbers there are the observed ones. One long played night on
the deployed build by the person who reported the vibration is still the
acceptance.

## 5 Dec, measured on hardware — the pass that was missing

Run on the built artifact: `VITE_DIAGNOSTICS=1 npm run build`, served as
static files to headless Chrome 158 on an Apple M3 through ANGLE/Metal
(`--use-angle=metal --enable-gpu`), 1280×633 CSS px at DPR 1
(`?capture=1`, so the adaptive path is off), one tab. A CDP script clicked
through the night-1 opening lessons, then sampled three times at
3 windows × 90 frames:

| service time | window means (ms) | p95 (ms) | worst frame | submit CPU median/p95 | draws | long tasks |
| --- | --- | --- | --- | --- | --- | --- |
| 21.9 s | 16.83 / 16.83 / 16.64 | 18.1–19.5 | 35.5 | 5.2 / 9.9 | 377 | 0 |
| 67.5 s | 16.43 / 16.66 / 17.23 | 17.5–23.8 | 39.6 | 4.9 / 11.2 | 366 | 0 |
| 113.1 s | 16.62 / 17.42 / 16.85 | 17.6–22.4 | 34.4 | 6.7 / 11.8 | 366–375 | 0 |

Every sample is `unstable: false` with a spread of 0.8 ms or less, and the
medians sit on the 16.7 ms vsync window from opening to last orders. Scene
counts are flat across the night — 1608 objects at 22 s, 1583 at both 67 s and
113 s; 614–630 meshes, 55–57 merged, 0 instanced, 6 lights — so there is no
per-night growth left to explain. The "worse as the game progresses" shape is
not present in this build at this resolution.

What that does and does not prove: it proves the pooled rail, the leaf scream
meter and the resolution ratchet run at vsync on an honest GPU path through a
whole service. DPR 1 at 1280×633 is about 810 k pixels; a 1080p laptop at
DPR 1.5 rasterises roughly 5× that, so the same night was run again at the
heaviest legal fill (below).

### Second pass — the adaptive path at DPR 1.5

1920×993 CSS at device scale 1.5 (canvas 2880×1490, ≈4.3 M pixels), no
`?capture`, so `AdaptiveResolution` is live. Same opening drive and sampling:

| service time | window means (ms) | p95 (ms) | submit CPU median/p95 | draws | long tasks |
| --- | --- | --- | --- | --- | --- |
| 22.2 s | 16.37 / 16.67 / 16.66 | 17.1 | 2.7 / 3.4 | 374 | 0 |
| 67.4 s | 16.66 / 16.66 / 16.79 | 17.6 | 3.1 / 4.5 | 363 | 0 |
| 112.8 s | 16.58 / 17.41 / 17.03 | 17.8 | 3.3 / 5.0 | 362–368 | 1 |

A recorder polling the canvas every 300 ms logged a single scale entry for the
whole night — `k = 1.5` at boot — so the ratchet was never asked to step: no
downshift, no pop at maximum fill. On this GPU the frame is not fill-bound at
4.3 M pixels. What remains unproven by this run is a *slower* GPU at that
fill; there the ratchet's one-way behaviour is covered by tests, and the
reason it is a ratchet instead of a loop is the cycling the live URL could
show and a capture could not.

Method note worth keeping: the same night measured with five stale game tabs
left open in the same browser instance read 19–22 ms window means,
`unstable: true` and 3–5 long tasks, while scene counts and draw calls were
identical. Five WebGL contexts sharing one GPU is a contention test, not a
game test — and the `spreadMs > 1` guard flagged it exactly as designed. Close
stray tabs before trusting a number.

Visually confirmed in the same run (rail crops at early/mid/late): hotkey
digits 1–4 sit top-right inside each card's paper edge and track the slot
order as the rail fills — the placement the regression test pins, seen on the
real draw path.

Capture note: `?capture=<dpr>` already disables the monitor (`App.tsx` skips
`AdaptiveResolution` entirely), and the bench recipe uses `?capture=1&bench=1`,
so a capture taken that way never contained the cycling. Only a recording of
the live URL without the parameter ran on the adaptive path; if video-01 was
shot that way, shoot again after this lands.

## What is still open after this

- **The DPR floor cannot fix a GPU budget.** On a machine that sits at
  37–43 fps, the ratchet reaches 0.85 and stays; the 16.7/33.4 alternation is
  the scene, not the resolution.
- **The HUD root still re-renders on every 10 Hz commit — by its own
  subscriptions, not only the hints.** It reads `serviceTime` for the
  `CLOSES IN` countdown and `amped`, and `tickets` for the hint logic
  (`HUD.tsx`). Pushing hints into `ServiceTools` alone would leave the 10 Hz
  render in place; the countdown also needs to stop being a 10 Hz value. That
  is the next structural pass, and the leaf-meter change is the pattern.
- **Instanced meshes** remain the biggest GPU-side win: 373 draw calls and
  1,987,427 triangles per frame, read from the renderer on 2 Dec.

## 24 Dec, the Anna review pass — "frequent clipping and stuttering"

The 22 Dec review rejection named "frequent clipping and stuttering". Three
things were found, only the first was a stall in the strict sense.

### 1. The reticle raycast tested the whole room, 12.5 times a second

`FirstPerson.tsx` recomputes what the reticle is on every 80 ms:
`ray.intersectObjects(scene.children, true)`. That includes the skinned GLB
brigade (three's `SkinnedMesh.raycast` walks the geometry vertex by vertex
through bone transforms) and the merged static shell (triangle by triangle).
A CPU profile of the arcade service on headless Chrome through ANGLE/Metal
(Apple M3, 1280×800 CSS at DPR 1, opened through real clicks, passive at the
pass) had 72% busy JS with `getVertexPosition`, `applyBoneTransform` and
`intersectTriangle` at the top, and a frame bench saw **12 long tasks in 6 s
of profile — 94–106 ms each, every 133 ms** — starting a few seconds into
service and lasting about 7–11 s.

Neither geometry that stalled carries an `interact` tag, and hits on untagged
geometry were always skipped by the caller anyway. `src/scene/interactPick.ts`
(`interactRoots`) collects the tagged subtrees (outermost tags only) and both
`fireAtCentre` and the aim tick raycast those instead — same pick, no
triangle tests on the room.

Same bench after the fix, 15.3 s of service:

| | before | after |
| --- | --- | --- |
| long tasks | 13 (94–106 ms, 133 ms cadence) | 2 (93, 70 ms) |
| frames >100 ms | 2 (max 233) | 2 (max 150) |
| p99 frame gap | 83.4 ms | 50 ms |
| first 5 s window means | 18.5–19 ms | 16.7 ms flat |
| whole sample | 52.0 fps | 51.4 fps |

After the fix the first ~5 s run at vsync and then frames alternate
16.7/33.4 ms (window means 25.9 / 24.4 / 20.7 ms) with no JS long tasks in
the 8–14 s profile — the remaining alternation is GPU fill, not CPU. The
ratchet never stepped: canvas stayed 1280×800 at DPR 1 because the average
sat at ~51 fps, just inside the 50–59 band. Conditions differ from the 5 Dec
table (1280×633, night-1 opening, `?bench=1`), so only the before/after pair
above is comparable like for like.

Regression check on the scoped pick (sandbox, SwiftShader, lite path): after
calling two dockets the reticle names a ready station (`aimtag` class
`ready`, "COLLECT"); no console errors.

### 2. Pointer-lock warp slammed the view to the ceiling

The first `mousemove` after pointer lock carries the cursor warp as its delta
(measured: −640, −420 at 1280×800), which pegged pitch at its upper limit the
moment a player clicked to take the pass. `FirstPerson.tsx` now drops the
first event after `pointerlockchange` (`skipMove`).

### 3. Smaller presentation clip

`.lockhint` sat top-centre where in-world speech sheets land and printed over
them; moved to `top: 66%` (above the pass counter, below the rail). The
speech sheet itself is world-anchored and can still slide off the frame edge
when looking hard left — that is intended, and clicks through it still work
because `fireAtCentre` walks every hit.

### Resolution and software renderers

- Ratchet floor 0.85 → **0.5** (a machine that stalls at 0.85 had one rung
  left to fall).
- Software rasterisers (SwiftShader, llvmpipe, Microsoft Basic Render) are
  detected at boot (`src/scene/renderProbe.ts`) and start on a **lite pass**:
  shadows off, no MSAA, DPR 0.4–0.6, no mid-service toggle. `?lite=1` forces,
  `?lite=0` takes back; `?capture=<dpr>` pins DPR and disables the monitor
  (listing screenshots use `?lite=0&capture=1` so shadows stay in frame).
- Honest-GPU evidence for the lite path does not exist: the sandbox is
  SwiftShader and its fps is not evidence. What was checked there visually is
  that the lite frame reads correctly (no shadows, soft edges, same layout).
