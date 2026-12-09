# Meshy prop pipeline — prompt → GLB → pass

How Mise en Mosh turns a one-line joke into a working in-scene prop.
Written up for the Z-Axis Awards ("best use of Meshy") and future batches.

**Entry status (9 Dec 2026):** submitted to the Z-Axis Awards (Gaming,
`IN REVIEW`), Best Use of Meshy declared as 3D model · texture · rig ·
animation. Strengthening pass: three screenshot pairs (Petra mesh → in-game;
Meshy motion library → walkout; cloche task wireframe → cloche on the pass),
gallery images 8 → 15, and a numbers-first workflow text. The 100 s 16:9
captioned making-of (`film/zaxis-video-01/v5/out/land-16x9-demo.mp4`, fal
music bed, WIP cards) is uploaded **unlisted**
(https://youtu.be/FP4H-pvA_FI) and attached as the entry's second video; the
entry was resubmitted 9 Dec and sits off the Gallery until re-approved.
Backlog: [z-axis-next-steps.md](z-axis-next-steps.md).

## The route

1. **Prompt** — `meshy_text_to_3d`, `model_type: "smart-topology"`,
   `ai_model: "meshy-t2.5"`, `target_polycount` 2.5–3.5k,
   `target_formats: ["glb"]` only (fastest, lightest). ~5 credits, 2–3 min.
   Smart topology gives clean part-separated triangle meshes that sit well
   next to the hand-built primitive geometry — we do our own materials, so
   we skip the texture pass entirely.
2. **Download** — `meshy_download_model` → `public/models/<name>.glb`.
   Typical size 60–90 KB. Checked into git, served statically, works offline.
3. **Load** — `useGLTF` from drei; `Cloche.tsx`/`MeshyProp.tsx` is the
   reference component:
   - clone the scene, `Box3`-normalize to a target height, feet at y=0
   - re-material: untextured previews get a hand-tinted
     `MeshStandardMaterial` (tarnished silver, copper, ceramic…) so every
     prop matches the kitchen's grade
   - animate via `useFrame` against game state — the cloche hops and spins
     when a plate lands for judging; props are *alive*, not set dressing
4. **Boot** — props mount only after the title commits (`phase !==
   "title"`, preloaded on the BEGIN click via `preloadKitchenModels()`),
   each behind `PropBoundary` + `Suspense`. URLs go through
   `modelUrl()` (base-relative) so the hosted sub-path resolves. One
   failed GLB skips its prop instead of black-screening the kitchen;
   `?debug=props` lists skips.

## Why previews only

Untextured smart-topology previews are 5 credits vs 20+ for textured hero
runs, load faster, and — critically — re-materialling them ourselves keeps
the whole kitchen on one grade. Generated textures would fight the
linocut/Gilliam 2D art direction.

## Batch 1 (19 Nov)

| Prop | Poly | Cost | Home |
|---|---|---|---|
| cloche | ~3k | 5 | the pass — hops on new plates (in game since Nov) |
| sea bass | 3k | 5 | market-day display / pass garnish |
| pan stack | 3.5k | 5 | shelf beside stations — falling-pans set piece |
| plate stack | 3k | 5 | the pass — wobble during scream pulse |
| protein shaker | 2.5k | 5 | BEEFCAKES' spot at the pass window |
| leg of lamb | 3k | 5 | hangs near grill — the lamb sauce joke, embodied |

Total: ~30 credits. All tasks run in parallel via the Meshy MCP.

## Batch 2 — characters and motion (23 Nov)

The props are the cheap half. The half an entry should lead with is that the
**brigade is generated, rigged and animated from sentences**, and the motion
fires from game state.

| Stage | Route | Cost |
|---|---|---|
| body | `meshy_text_to_3d` t2.5 smart-topology → `meshy_rig` | 10 cr each |
| motion | Meshy text-to-motion, `prime` mode, SMPLH skeleton, FBX | 10 cr per clip |
| retarget | `assets/meshy/retarget-motion.mjs` SMPLH → `mixamorig`, 30 fps bake | — |
| bake | `assets/meshy/bake-prep-clip.mjs` appends the clip into the runtime GLB | — |

Five characters ship this way — **Petra** (`petra-pilot/runtime-hold.glb`),
**Dimitri** (`dimitri-pilot/runtime-dimitri.glb`), **Anwar**
(`anwar-pilot/runtime-anwar.glb`), the **commis** and the **porter** — imported
directly by `PetraKitchen`, `BrigadeKitchen`, `CommisRunner` and
`PorterRunner`. Five motion tasks, 50 credits (`motion/provenance.json`):

| Clip | Prompt (verbatim) | Use in game |
|---|---|---|
| PetraPrep | "a cook vigorously scrubs a hot grill grate with a wire brush in both hands, then leans forward to inspect a piece of meat closely" | third idle variant at the grill |
| DimitriPrep | "a chef dips a ladle into a simmering pot, raises it to his lips, blows on it gently and tastes it thoughtfully" | third idle variant at sauté |
| AnwarPrep | "a cook taps small metal ramekins down onto a counter one after another, then rolls out dough with a rolling pin" | third idle variant at pastry |
| Walkout | "dramatic kitchen walkout: cook rips off apron, throws it down and storms off" | `LoopOnce` on a morale break; 2.3 s hold for the apron rip, then the running clip takes the exit |
| Flinch | "sudden full-body recoil/flinch, hands coming up defensively, then settling" | `LoopOnce` when `spikes.strainAt` stamps during idle; the idle loop resumes underneath |

Two details that make it hold up rather than jitter: the retarget transfers
world rotation deltas between two rigs that share a T-pose bind (verified in
`rest-audit.mjs`), and hip translation is scaled by the standing-hip ratio and
delta-referenced to clip frame 0, because the FBX bind pelvis offset is broken.
Prep clips enter as idle windows closed by `wrapBlend` in `idleLoops.ts` —
9/9 windows loop without a pop, prep seams 0.8–0.9% of the max in-loop step.

Credits to date: 30 (props) + 50 (motion), balance 1065.

## Judge-bait (what the pipeline actually demonstrates)

- AI-generated meshes coexisting with primitive/scene geometry under one
  material grade — the AI prop is indistinguishable in finish from authored
  set dressing.
- State-driven animation on generated geometry — props react to the
  simulation (plates landing, screams, overloads).
- **A sentence became a body, and another sentence became its motion**, with
the motion triggered by simulation state rather than a timeline.
- Static, offline-capable, ~0.4 MB of GLB for the prop set; the characters
are 1–3 MB each including their baked clips.

## How to say it in fifteen seconds

The version that fits a video: *"every cook in this kitchen is AI-generated —
body and animation — and that apron rip is a clip Meshy made from the sentence
'dramatic kitchen walkout'."* Then show the walkout fire because morale broke.
That is the whole Best Use argument in one beat, and it is true as of the
shipped build rather than the roadmap.

## Batch 2 — state-driven reactions (2026-12-09)

Five 3 s Motion Swift (kimodo) takes, retargeted from BVH onto the Mixamo
runtime rigs and baked into the same GLBs: **Smug** (a send-back lands on the
cook's own plate), **Smash** (the player smashes it), **Relief** (a relief
spike — a saved sauce, a keepsake rescue, a walkout aftermath), **Panic** (a
panic spike — the station catches fire), and **Critic** (a greeting bow that
rids the porter's standby when the inspector is clocked).

Retarget is `retarget-bvh.mjs`: BVH world rotations → mixamorig worlds (both
rigs are neutral T-poses), local = inverse(parentWorld) × target world, with
the rest pose read from the GLB's authored node TRS — not `skeleton.pose()`,
whose inverse-bind is stale on the meshopt runtime variants. Hips are the rest
local offset plus the world delta scaled by the standing-hip ratio.

All five are `LoopOnce` and fired from simulation state, never a timeline.
Smug and Relief queue for the next stable idle window (≥0.4 s) because a
send-back re-fires the ticket in the same tick; Smash and Panic land when the
station is already idle. Playtested live on the remote build: Smash reads
(arms up, the ANGRY banner over her station), Smug's shrug lands after the
re-fire, no console errors; full test suite green.

Cost: 5 × 3 = 15 credits. Batch 1 was Motion Prime (hy-motion), which carries
an on-screen EU/UK/South Korea restriction — regenerate those five on Swift
before the next judged upload (15 credits, not the earlier 50 estimate).

## Batch 1 regeneration — restricted takes replaced (2026-12-09)

The five batch-1 clips (PetraPrep, DimitriPrep, AnwarPrep, Walkout, Flinch)
were generated on Motion Prime (hy-motion), which cannot be used or displayed
in the UK/EU — the entry is UK-based, so they were regenerated on Motion Swift
(kimodo, no regional restriction) and rebaked into the same runtime GLBs under
the same clip names, so no firing code changed.

Durations were matched to the originals: grill scrub 6 s, sauté taste 6 s,
pastry/ramekins 6 s, apron walkout 4.5 s, flinch 2 s. One 4 s prep-grill take
was lost to a slider mis-set (Swift's slider step is 0.5 s, so the helper's
four ArrowRight presses landed on 4 not 6) and is unused; total cost 18 credits
(6 × 3).

`bake-prep-clip.mjs` now replaces an existing animation block in place instead
of throwing, which leaves the old clip's accessor bytes orphaned in the BIN
chunk (~75–200 KB per rebake — acceptable, the GLBs stay under 1.4 MB).

Verified on the remote build (Daytona, ego-driven): the build is green
(`tsc -b`, `vite build`, 316 tests), bind excursions are gesture-scale (max
hand displacement 0.68–0.83 m on the prep/walkout gestures, flinch 0.48–0.62),
the flinch fires on a held scream in night-2 service — all three cooks recoil
hands-up and settle inside the 2 s clip with STRAINED banners at each station —
and Walkout played live when two cooks walked out after morale collapse.
