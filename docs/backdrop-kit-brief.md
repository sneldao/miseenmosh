# Backdrop kit — the room through the pass (production brief)

Status: v1, 7 December 2026. Owner: Dev 2 (per
[living-kitchen-plan.md](living-kitchen-plan.md) open item 2, "dining-row
furniture"). This brief is the production spec for that item plus the far wall
and the back-of-house back bar. Generation starts on the owner's go.

## The finding — measured, not eyeballed

Source: the v3 vertical capture of 7 Dec. The widest surface in the frame is
**not** the line — it is the dining room seen through the pass-through window:

- **Far wall.** 17 × 5 m plane (`#4a3548`, `VENUE_DRESS` in
  `src/scene/DiningRoom.tsx:357`) at z −9.6. Dressing today: 4 framed prints
  (0.62 × 0.8 m) and 2 sconces across 17 m. From the pass at ~10 m this reads
  as a flat plum field — the single largest bare area in the vertical crop.
- **Guest row.** 5 rigged Rodin guests (`guest-a..e`) seated at z −6.0..−7.5.
  The window sill (8.4 m wide at y ≈ 1.0, `KitchenScene.tsx:501`) hides their
  tables and settings, so the row reads as *busts floating over a long white
  bar*. Only ~2 guests are readable at the wide pose; the waiter crosses once
  per ~45 s (`DiningRoom.tsx:437`).
- **Back bar (BOH, right).** One shelf, one stock worker (`BackgroundCrew.tsx:106`).
  Bottles on it are hand-built primitives; the area reads sparse at 6 m.
- **Light.** Two point washes + two sconces; the far wall catches no pool, so it
  has no tonal break-up — one flat value end to end.

Probe (before): `docs/backdrop-kit/probe/before-wide.png`,
`before-pass.png`. Both shot at the film's own poses and viewport (1080×1920,
HUD hidden) via `node harness.mjs still <pose> <out.png>`.

Conclusion: colour is not the problem — **density, furniture silhouette and
light** are. The wall is plum because nothing in front of it breaks the view.

## Principle — a depth stack, not a hero mesh

One generated photoreal "restaurant room" would (a) fight the linocut/Gilliam
art direction (`docs/design.md`), (b) blow a frame budget that is already
counted (373 draws, ~2 M tris; `docs/perf-frame-budget.md`), and (c) read as a
diorama. Instead, four layers:

1. **Shell (code).** Architecture, sill, rails, relief mounting — stays in code
   on the palette. No generated wall.
2. **Joinery + relief (Rodin + code).** Back-bar shelving and a generated relief
   on the far wall fix the *plane*; a booth divider and planters add near-field
   layering between sill and tables.
3. **Inventory (Meshy/Tripo).** 15–20 small props, instanced and merged — the
   density the eye is asking for. This is where the sponsor pipelines earn it.
4. **Crowd + light (mix).** Standing guests and a bartender (baked statics + 1
   animated), pendant lamps and hidden strip light. Zero new dynamic lights.

All generated materials get graded to the palette (INK/PAPER/VERMILION/PETROL/
MUSTARD/COPPER, `artDirection.ts`). The Meshy tint path already does this for
untextured previews; textured Rodin outputs must be generated from a
palette-locked reference still (see "Source stills").

## Read test — the actual acceptance

Judged from the same two probes, squinted as in the film contact-sheet review:

| # | Test | Today | Pass |
|---|---|---|---|
| 1 | Longest continuous bare run on the far wall, projected at the wide pose | ~4–5 m | ≤ 1.2 m |
| 2 | Distinct warm light pools visible on the backdrop plane | 0 | ≥ 3 |
| 3 | Distinct diner/staff silhouettes readable at the window band | ~2 | ≥ 6 |
| 4 | Distinct furniture silhouettes between sill and tables (dividers, plants, standing guests) | 0 | ≥ 3 |
| 5 | 200 ms glance: does the band read as *a room with people* without the film overlays? | no | yes |

Plus hard budgets (below). If a change wins read tests 1–5 but breaks a budget,
the change is not done.

## Prop kit

Home coordinates are proposals; verify each against the guest hit proxies
(`Guest` bodies must stay clickable — flagging a guest is a game verb) and the
waiter lane (z −8.7, keep 0.3 m clearance; nothing new in z −8.4..−9.0).

### Batch 1 — the read (do first, ~8 jobs)

**Shipped v1 in code (7 Dec).** The Meshy/Rodin/Tripo MCPs were not connected
in the session that implemented this, and only `RODIN_API_KEY` exists locally —
so Batch 1 was built procedurally to the palette instead, and nothing was
bought. What landed:

- `src/scene/BackdropBar.tsx` — mirror with faked reflection gradient, two
  shelves with copper rails and warm strip lights, 30 wine / 12 spirit /
  12 water bottles (instanced, per-instance tints), 4 jars, hanging glasses
  + rack, two pendant lamps with emissive bulbs, three additive light pools,
  a copper pot rail above the shelves, and a canvas "TONIGHT" menu board.
- `src/scene/DiningDressing.tsx` — two planter screens and two standing guests
  (one with a coupe), merged to two vertex-coloured meshes (2 draws).
- Far wall framed prints removed (they floated over the mirror).
- The MISE EN MOSH sign was raised from y 3.86 to 4.75 to clear the pan rail
  and its seven pans; it is now whole in the wide/overview frame, and sits
  above the pass camera's top edge (trade-off accepted for the wide read).

Measured at the film wide pose: 292 draws, 1.83 M tris, 6 lights, 5 instanced
meshes, 51 merged meshes (baseline for this brief was 362–377 draws at a
first-person pose, so the add is well inside the +35 draw budget; a like-for-
like before/after draw count should be taken at the same pose next time).
Probes: `docs/backdrop-kit/probe/after-wide.png`, `after-pass.png`,
`after-room.png`. Generated-asset swap-in remains one mount per prop: the
positions and materials above are the homes to feed Meshy/Rodin prop
components when credits are approved.

**Perf gate — run 7 Dec, DPR 1.5 (canvas 1080×1920 backing), 3 × 120 frames:**

| camera | window means | spread | calls | cpu median | unstable |
|---|---|---|---|---|---|
| third person (default) | 16.66–16.67 ms | 0.01 ms | 212–220 | 2.2 ms | false |
| first person | 16.66–16.67 ms | 0.01 ms | 256–261 | 2.3 ms | false |

Both are vsync-capped at 60 Hz with ~14 ms of headroom and zero long tasks.
Run with `node film/zaxis-video-01/v3/tools/bench.mjs` (dev server; dev
carries extra overhead, so a dev pass is a conservative pass).

**Batch 2 — partially shipped in code (7 Dec).** Landed: the walnut hutch
base under shelf A (the last big bare purple band — cabinet 1 draw, copper
dividers merged into the existing rail mesh), and a bar-kit silhouette set on
shelf A (ice bucket with a leaning bottle, bread basket with baguettes, bowl
stack — one merged vertex-coloured mesh, 1 draw). Wine row re-spaced to end
at x 0.55 so the kit and jars have room. +2 draws total, gate re-run clean.

Still open in Batch 2, with the reason each was deferred:
- **Bar stools / bartender** — the waiter lane rear edge is z −9.25 and his
  body occupies z −8.45..−8.95; stools at a usable depth would either break
  his clearance or stand in open floor with no counter facing them. Needs a
  staging decision before placing.
- **Tall plants at x ±4.6** — outside the ±4.11 window opening; invisible
  from every camera the film and gameplay actually use. Skip unless a new
  camera makes that flank visible.
- **Wine bucket on the floor / bowl stacks below the sill line** — visible in
  wide, hidden in the pass frame behind the sill; low payoff until a camera
  closer to the wall exists.
- Generated GLB versions of every Batch 1/2 prop — still the sponsor swap-in
  route once credits are approved.

| Prop | Route | Prompt / reference | Tris | Home | Grade |
|---|---|---|---|---|---|
| Back-bar relief | **Rodin** image→3D, `flat` | Source still: back-bar interior, two shelf lines with bottles, a mirror between them, glasses hung under the top shelf — composed in palette (cream/petrol/mustard/copper, flat shapes, no text) | 15–25k | far wall z −9.55, x −3.6..3.4, bottom y 0.9 | PBR kept only if generated in-palette; else tint |
| Wine bottle | **Meshy** preview, instanced ×10 | "a single tall green wine bottle, thick bistro glass, flat matte surface, no label, no text" | 1.5–2k | relief shelf lines + BOH back bar | tint `#2d5346`, rough 0.35 |
| Spirit bottle | **Meshy** preview, instanced ×8 | "a single squat amber spirit bottle with a short neck, flat matte finish, no label, no text" | 1.5–2k | same | tint `#a3652c`, rough 0.4 |
| Water bottle | **Meshy** preview, instanced ×6 | "a single clear water bottle with a tapered neck, thick glass, no label, no text" | 1.5–2k | same | tint `#cdd6cf`, rough 0.3 |
| Pendant lamp | **Meshy** preview, instanced ×2 | "a bistro pendant lamp with a small metal dome shade and a warm bulb, short cord, no text" | 2k | y 2.9, z −7.4, x −2.4 / 2.6 | tint copper + emissive bulb |
| Booth divider + planter | **code + Meshy plant** | divider: code box + cushion strip; plant: "a bushy potted fern in a terracotta pot, simple silhouette" | code + 3k | x −1.05 / 3.5, z −5.6 | palette |
| Standing guest | **Tripo/Meshy** image→3D, static bake ×2 | Source still: relaxed standing diner holding a glass, eveningwear in the COATS tones; seated pose not required | 3–5k | z −5.8, x −2.85 / 1.55 (between tables, off the click paths) | tint per coat |
| Chalkboard menu | **code + canvas** (`signTexture`) | — | 2 quads | BOH back-bar wall, x 3.3 | existing sign grade |

### Batch 2 — the bar (after Batch 1 passes)

| Prop | Route | Prompt | Tris | Home |
|---|---|---|---|---|
| Glass rack | Meshy | "a hanging stemware rack with six upside-down wine glasses, simple silhouettes" | 2.5k | above BOH shelf |
| Wine bucket | Meshy | "a chilled wine bucket with one bottle leaning out, small handles" | 2k | BOH back bar / pass corner |
| Bread basket | Meshy | "a rattan bread basket with three baguettes and two round rolls, no text" | 2.5k | BOH back bar |
| Bar stool | Meshy, instanced ×4 | "a backless bistro bar stool with four wooden legs and a round seat" | 2.5k | BOH back bar |
| Bowl stack | Meshy | "a stack of four shallow white ceramic bowls" | 1.5k | BOH shelf, near the bowl line |
| Tall plant | Meshy | "a tall potted palm in a stone planter, simple silhouette" | 3k | window flank, x ±4.6, z −5.7 |
| Bartender | existing rodin rig + one stock clip | body from `scripts/rodin/`; idle = a pour/serve loop | as shipped | BOH back bar, x 3.3 |

Reuse first: `platestack.glb`, `panstack.glb`, `shaker.glb`, `tablesetting.glb`,
`venue-*.glb` already ship and stay.

Skip for batch 1: table settings and napkins. The sill hides them from the
player's only camera; dress tables after first-person head look is revisited.

## Source stills — keep the grade before the mesh exists

For every Rodin/Tripo image→3D job, compose the reference still **from the game
palette** (flat fills, 2–3 values per object, no gradients, no labels, no
photographic lighting). The same still goes to Rodin as the `image` input so
textures bake in-palette instead of needing a rescue grade. Cheap and
deterministic: draw the stills as canvas or generate them with imagegen from
palette swatches, then crop per prop.

## Sponsors — who makes what

- **Meshy** — the inventory engine. Untextured smart-topology previews, 5 cr
  each, 2.5–3.5k tris, tinted by us (`MeshyProp`, `docs/meshy-pipeline.md`).
  12–14 jobs ≈ 60–70 cr for both batches.
- **Hyper3D Rodin** — the relief and anything that needs true topology. One
  image→3D job at 300–500k faces, then decimated; PBR only when the source
  still was palette-locked. Costs to be confirmed at batch start (ledger).
- **Tripo** — fast image→3D drafts for crowd bodies and plants where silhouette
  matters more than finish; promote winners to Meshy/Rodin only if they fail
  the read test.
- **In-house** — chalkboards/menus/prints via `signTexture` + imagegen; the
  relief still; all tint grades.

## Normalization pipeline (per asset)

```bash
# 1. land it
public/models/backdrop/<name>.glb

# 2. decimate to target (Rodin inputs are 300–500k; Meshy previews are already ~3k)
npx @gltf-transform/cli simplify in.glb out.glb --ratio 0.05
npx @gltf-transform/cli prune out.glb out2.glb   # drops the Icosphere artifact

# 3. wire it
#    mount behind PropBoundary + Suspense; add to preloadModels() boot list;
#    tint via the MeshyProp pattern (single MeshStandardMaterial per family).
```

Batching rules, in order of preference:

1. **InstancedMesh** for repeated identical families (bottles, stools,
   pendants). The repo has `instanced: 0` today and the perf note names this as
   the next win — this kit should not add 40 single-bottle draws.
2. **Vertex-colour merged statics** for the crowd (the `BackgroundCrew` pattern:
   one material, colours in the geometry) so six diners are a handful of draws.
3. `StaticMerge` only where geometry and material truly match; it buckets by
   material signature and most palette variation correctly refuses to merge.

## Budgets (hard)

| Budget | Ceiling | Today |
|---|---|---|
| Added draw calls (after instancing/merging) | ≤ +35 | 362–377 total |
| Added triangles | ≤ +350k | ~2.0 M/frame |
| Texture memory added | ≤ 3 MB | 45 textured materials |
| New dynamic lights | 0 | 6 |
| New shadow casters | 0 on the backdrop plane | 79 |

Perf gate: built artifact (`VITE_DIAGNOSTICS=1 npm run build`), M3 class GPU,
DPR 1.5, `?bench=1` — window medians ≤ 17.5 ms, `unstable: false`. Re-read
`?stats=1` after each cluster, as the perf note instructs.

## Measurement protocol

```bash
# before/after stills — same poses, same viewport, HUD hidden
cd film/zaxis-video-01/v3/tools
node harness.mjs still wide /Users/udingethe/Dev/games/miseenmosh/docs/backdrop-kit/probe/after-wide.png
node harness.mjs still pass /Users/udingethe/Dev/games/miseenmosh/docs/backdrop-kit/probe/after-pass.png
```

Review the pair side by side against the read tests, then the film's own style:
the backdrop must not out-resolve the cooks. If the wall starts to look
photographic next to a linocut face, the grade is wrong, not the mesh.

## Risks / traps

- **Clickability.** Guest bodies are hit targets; nothing new may sit between
  the player's ray and a guest at the pass poses.
- **Waiter lane.** z −8.7 is measured to 0.3 m clearance; new furniture goes in
  front (z > −8.0) or on the wall plane (z ≈ −9.55), never in the lane.
- **Resolution mismatch.** A crisp 2k-textured relief behind soft illustrated
  props reads as a photo cut-out. Grade first, then judge.
- **Material sprawl.** Every distinct tint is a potential extra draw; prefer
  family tints (one green, one amber, one pale) over per-object colour.
- **StaticMerge is at its ceiling.** Do not widen buckets to chase merges; use
  instancing/vertex colours instead.

## Non-goals

- No generated room shell, no photoreal wall, no 4k textures, no new real
  lights, no rigged crowd beyond one bartender, no changes to the cook line
  (it is the film's subject and its staging is measured).

## Ledger note

Nothing in this brief buys anything yet. Meshy jobs are ~5 cr each and run
through the existing pipeline; Rodin/Tripo credits get confirmed and recorded
per job (`motion/provenance.json` pattern) when the owner green-lights Batch 1.
