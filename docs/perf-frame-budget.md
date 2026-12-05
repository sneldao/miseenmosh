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

Two CPU costs named in the same pass are **not** fixed, and both land exactly
when the room is busiest:

- `RailDockets` subscribes to `serviceTime` only to expire one torn stub, so the
  whole rail (and every docket's `useFrame` registration) re-renders on each
  10 Hz commit. Read the clock inside a frame loop instead.
- `docketTexture` rasterises a 240×330 canvas with 220 speckle rects per ticket
  **at spawn**, on the main thread, plus a texture upload. Pre-render the paper
  once at boot and blit, or pool by dish/table and stamp the `#id` separately.

Neither has a measurement behind it on this machine — the scene cannot be run
here — so both are structural claims until someone benches them.

## 5 Dec — the reports said "juddering and vibrating as the game progresses"

Three code paths grow more expensive **as the night fills**, which matches the
reports' shape (worse later, not at boot), plus one photographer's bug in the
adaptive resolution.

1. **The scream meter re-rendered the whole HUD at 60 Hz.** `useScreamCharge`
   lives in the root `HUD` component and `setCharge`s on every rAF while the
   key is held — so holding Space re-rendered the entire `.hud` overlay every
   frame, at the exact moment the player is making everything else
   expensive. Fixed: `<ScreamMeter />` is now a leaf that owns its own state.
2. **A serve re-rasterised every docket on the rail.** Keys are positional, so
   when the front docket left, every remaining card's `hotkey` shifted — and
   the digit was baked into each 240×330 canvas texture, so the whole rail
   re-rastered (gradient + 220 speckle rects + upload each) in a single
   frame. The burst grows with rail depth: invisible at three dockets, a
   visible catch at nine. Fixed: the digit is its own 48×48 texture; the
   paper is made once per docket and never again.
3. **The rail subscribed `serviceTime` for one torn stub.** The whole rail —
   every docket's `useFrame` registration and materials — re-rendered on
   each 10 Hz commit. Fixed: the gate is a boolean selector, changing twice
   per steal (appear, expire) instead of ten times a second. (This was the
   named-not-fixed item above; it now is.)
4. **Adaptive resolution limit-cycled.** `bounds [50, 57]` with the default
   threshold flip on overlapping windows: a night whose fps straddles the
   band downshifts on a slow stretch, the lighter scene climbs over 57, it
   upshifts into heaviness again — each flip resizes the backbuffer (a
   hitch) and pops the frame. Players read that cycle as vibration that
   grows with the room. Fixed: upshift now needs 9 of 10 sample windows at
   or over a raised upper bound (59), `flipflops` falls back after four
   flips, and the fallback locks the resolution at the 0.85 floor instead
   of resuming the cycle.

`tsc --noEmit` clean, 292/292 tests pass. None of this is bench-verified for
the same reason as above — this box cannot run the scene — so the structural
claims are now *implemented* claims; the `?bench=1` pass on hardware is still
the proof, and one long played night is the acceptance: the MSR (morale-stress
ramp) the branding calls "as the game progresses" is the exact repro a tester
should hold.

## What is still open after this

- **`PerformanceMonitor` cannot fix what it measures, only react.** On a
  machine that sits at 37–43 fps (the original report), factor bottoms at the
  floor and stays — the 16.7/33.4 alternation is the GPU budget, not the DPR.
- **The HUD root still re-renders on every 10 Hz commit** (it subscribes
  `tickets` for hint logic). At 60 fps that is one heavier frame in six,
  ~1–3 ms of reconciliation today, growing with overlay size. The meter fix
  removes the 60 Hz case; the 10 Hz case needs the root's subscriptions
  pushed down into `ServiceTools`/hints — a structural pass, not a hotfix.
- **Instanced meshes** remain the biggest GPU-side win (see above).
