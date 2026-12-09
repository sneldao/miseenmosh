# Z-Axis next steps — from submitted to front-runner

Entry submitted 8 Dec 2026 (`01a253a4…`), editable until **24 Jan 2027**.
Judging: creativity 40 · craft 30 · AI innovation 30, plus Best Use of Meshy.
The bar and the gaps: [research/z-axis-gallery.md](research/z-axis-gallery.md).
This is the backlog that closes the gaps, ranked by judging leverage per unit
of effort. Nothing here is a republish risk: entry edits are in-place until
the close.

## P0 — entry assets (no new generation, no new capture where possible)

**Status 9 Dec:** P0 items 1–4 are **done**. The 16:9 cut carries a fal music
bed and explicit WIP cards, is uploaded **unlisted**
(https://youtu.be/FP4H-pvA_FI) and attached as the entry's second video; the
entry was resubmitted 9 Dec in one batch and sits `IN REVIEW`, off the Gallery
until re-approved.

**Slot 08 cut ready 9 Dec (not posted).** 53.4 s 9:16 Build-in-Public video
built on the free HappyWan week: four fal concept shots labelled on screen,
then the Meshy pipeline, then the shipped gameplay; copy and gate checklist in
[docs/devlog/post-08-happywan.md](devlog/post-08-happywan.md). Master at
`docs/devlog/media/zaxis-08-happywan.mp4`. Remaining owner steps: trend check,
manual upload from @papajimjam, connect TikTok on the entry, paste the URL into
Build in Public.

1. **16:9 demo video, added as a second video** (`+ Add another video`).
   The current demo is a 9:16 Short and pillarboxes in the gallery player;
   leaders ship 16:9 with custom thumbnails. Target: 90–150 s, captioned,
   making-of + gameplay — the LONE FRAME format ("how it was made + chapter
   one gameplay"), because it serves both the craft and the AI-innovation
   scores. Needs a landscape capture run (`harness.mjs` with a 1920×1080
   viewport and wide/pass/line poses), the existing vertical takes for the
   beats, and the Meshy UI stills. **Owner review before upload** (new cut).
2. **Best Use depth** — add two more screenshot pairs: a Meshy text-to-motion
   task page → the in-game walkout; the prop batch in Meshy → the cloche on
   the pass. The form allows more pairs; leaders show their tooling.
3. **Gallery images** — grow 8 → 14–20 stills: walkout strip frames, the back
   bar, the end card, the brigade cards, Meshy UI captures, the receipt.
4. **Workflow copy** — lead with numbers (5 bodies + rigs, 5 motion tasks /
   50 credits, 6 props / 30 credits, ~0.4 MB GLB set, 5 state-driven clips)
   and keep the one-sentence-to-one-performance argument up top.

### 9 Dec: uploaded and resubmitted

- Owner approved the spend and the cut on condition it stays unlisted and
  reads as WIP. Added two burned-in cards: title line "WORK IN PROGRESS —
  UPDATED BUILD + MORE MOTION WITHIN 10 DAYS" and end line "WIP preview ·
  updated cut with more motion within 10 days".
- Music bed: `film/zaxis-video-01/music/fal-land-underscore-105s.wav` (fal
  stable-audio-25, 105 s, one take; `music/gen3.py` + `jobs3.json`). Steady
  ~-20 LUFS bed with clean tail. Muxed with `loudnorm I=-18 TP=-1.5`, fades
  1.2 s in / 3.4 s out → final **-18.1 LUFS integrated, -1.7 dBTP**.
- Build script now writes `out/land-16x9-silent.mp4`; the muxed master stays
  `out/land-16x9-demo.mp4` (100.27 s, 1920×1080@30, 35.0 MB) so a re-render
  cannot silently drop the audio.
- Uploaded **unlisted** to YouTube (OnchainAIGuy):
  https://youtu.be/FP4H-pvA_FI — title "Mise en Mosh — WIP making-of +
  gameplay (Meshy Z-Axis Awards)", description states it is a WIP preview
  that will be replaced within 10 days. Made-for-kids: No.
- Attached as the entry's second video (`2 of 5 videos`), draft saved, then
  **resubmitted in one batch**. Entry reads "Your entry is in" and stays off
  the Gallery until the new version is approved.

### What landed on 8 Dec (draft saved on the entry)

- Landscape capture rig: `MM_VIEW=landscape node harness.mjs …` → 1280×720
  CSS at `?capture=1.5` = **1920×1080**; `MM_BEATS=<file>` runs a scripted
  beat list (`tools/beats-landscape*.json`); new `cloche` pose.
- Two takes: `raw/land-service-wide.mp4` (50 s), `raw/land-walkouts.mp4`
  (62.7 s, Dimitri leaves at ~40 s, ANWAR at ~62 s, Petra holds the pass).
- 16:9 cut: `out/land-16x9-demo.mp4` — **100.3 s, 1920×1080@30, 25.9 Mbps**,
  captions burned via libass (`tools/land-16x9.ass`), build script
  `tools/build-land-16x9.sh`, contact sheet `out/land-16x9-contact.png`.
  Silent at the time; the 9 Dec pass above adds the fal bed and WIP cards.
- Pairs added: animation (Meshy motion library → in-game walkout) and prop
  (cloche task wireframe → cloche on the pass); gallery images 8 → 15.
- Workflow copy replaced with the numbers-first version.
- Reminder on resubmit: *"Resubmitting takes your entry off the Gallery until
  the new version is approved"* — batch the video upload into one resubmit.

## P1 — deepen the Meshy integration (the differentiator)

The one thing no sampled leader does is bind **generated motion to simulation
state**. Batch 2 of text-to-motion clips, ~10 credits each (balance showed
1,345 in-account on 8 Dec):

| Game state | Prompt (draft) | Use |
|---|---|---|
| SEND BACK / smug | "a cook slides a plate across a counter and points at it with a flat hand, then folds their arms" | pass beat on a rejected dish |
| SMASH | "a furious cook slams a plate down and sweeps the pieces off the counter" | the smash verb finally has a body |
| Critic arrival | "a waiter straightens his jacket and sweeps a hand toward a table with a small bow" | the inspector's entrance |
| Relief | "a cook tastes from a ladle, exhales with relief and wipes their brow with the back of a hand" | first clean service / morale recovery |
| Overload panic | "a cook sprints between stations waving both arms overhead" | station fire / ticket overflow |

Wiring is the work already proven in Batch 1: retarget SMPLH → Mixamo, bake
into the runtime GLB, fire from state (never a timeline). Acceptance: each
clip fires only from its state, loops/seams measured like the prep windows,
no regression in the capture harness.

Optional, only if P0/P1 land early: one hero-character fidelity pass
(multi-image-to-3D + remesh, the LONE FRAME route) — decide against the
triangle/frame budget before starting.

## P2 — distribution and reach

5. **Build in Public ≥40 s video** (slot 08): captioned, `#ZAxisAwards` +
   `@MeshyAI`, account connect once, pasted into Step 4. The X WIP post is not
   eligible (<40 s).
6. **PayPal verification** early — rewards are forfeited if verification is
   unanswered; payout details stay with the owner.
7. **Touch input** — the explicit craft gap vs leaders (KITBASH, Cake
   Factory, Supermarket Brawl all run on phones). Scope separately; a
   January port spends craft hours, so decide with eyes open.

## Order of work

P0 items 2–4 are afternoon-sized and land first. Item 1 needs the landscape
capture rig and an owner review. P1 motion batch is one Meshy sitting plus
the retarget pipeline. P2 waits for owner actions (verification, posting).

## Owner gates

- Review of the 16:9 cut before upload.
- PayPal details and account connections.
- Any new public post — review before publishing, zero spend.

## Status 2026-12-09

- Motion batch 2 (Smug / Smash / Relief / Panic / Critic) is generated,
  retargeted, baked into the runtime GLBs and wired to game state; Smash and
  Smug verified in a live playtest. Relief, Panic and the porter's Critic bow
  need a night where those states actually fire (fire/overload, whisk save,
  inspector) before they can be eyeballed.
- CPU-heavy work now runs on a Daytona sandbox (node22, 2 cores, Ashburn):
  `npm ci`, `tsc -b`, `vite build`, `vitest run` and the served preview.
  This Mac only renders the playtest tab in short bursts.
- Open decision: batch 1 was generated on Motion Prime, whose notice bars
  use/display in the UK/EU. Regenerate those five on Motion Swift (15
  credits) before the next judged upload.

## Update 2026-12-09 (later) — batch 1 replaced, flinch + walkout seen live

- Batch 1 regenerated on Motion Swift (18 credits: 5 takes + one 4 s slip of
  prep-grill that is unused) and rebaked into the same GLBs under the same
  clip names. UK/EU restriction issue is closed; provenance.json carries the
  new task IDs and a resolved compliance note.
- Remote build green with the new GLBs (`tsc -b`, `vite build`); bind
  excursions gesture-scale, no blowouts.
- Playtested on daytona: the flinch fires on a held scream in night-2 service
  (all three cooks recoil, hands up, settle within the 2 s clip; STRAINED
  banners show), and Walkout played when two cooks walked out after morale
  collapse. Night 1's tutorial blocks screams until the lesson completes —
  it swallows `scream()` while `openingStep` is set, which is why earlier
  attempts showed nothing.
- Still uneyeballed: Relief (whisk save), Panic (station fire) and the
  porter's Critic bow — same wiring as Smug/Smash, need a night where those
  states actually occur.
- At the next resubmit, batch the entry metadata so the workflow line reads
  10 motion tasks, not 5.
