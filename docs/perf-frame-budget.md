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
ratchet's no-upshift and floor rules. None of this is bench-verified for the
same reason as above — this box cannot run the scene — so these are
*implemented* claims, not observed ones; the `?bench=1` pass on hardware is
still the proof, and one long played night (the MSR the branding calls "as the
game progresses") is the acceptance.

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
