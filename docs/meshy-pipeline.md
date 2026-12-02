# Meshy prop pipeline — prompt → GLB → pass

How Mise en Mosh turns a one-line joke into a working in-scene prop.
Written up for the Z-Axis Awards ("best use of Meshy") and future batches.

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
