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
