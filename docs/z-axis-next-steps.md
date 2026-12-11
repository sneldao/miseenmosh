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

### 9 Dec — slot 08 trend check done; free checker for the payout window

- Monid's new free social tier (`sft` provider: 17 Reddit/TikTok/YouTube
  endpoints, $0, 50/hour + 200/day shared) ran the gate's trend check:
  11 search calls, every one $0.0000 → [research/trend-08](devlog/research/trend-08/README.md)
  (path: `docs/devlog/research/trend-08/`).
- Verdict: hook holds. AI-gamedev before/afters and confession devlogs are
  this month's working structures (683K / 446K views); Meshy-brand hooks top
  out ~126K, so the tool stays in the copy, not the hook. The 1.38M-view
  "AI slop is garbage" post means the labelled concept block is the honest
  differentiator, not a liability.
- Account baseline measured: @papajimjam has 28 followers, 36 posts; last ten
  videos 45–170 views. The post must earn For-You distribution on its own —
  hashtag reach plus Meshy community amplification (allowed; paid boosting
  voids views) are the levers.
- After posting: the same free tier is the view checker — now one command,
  `tools/bip-views.sh <url>`, tested 9 Dec against an existing post (148
  views, row written to `views.csv`). Run it day 1, day 3, then weekly to
  31 Jan; routine and log in the research README (a deleted video answers
  404, so it also proves the post is still up). $0 forever at 200 calls/day.
- Amplification note for Meshy's community is drafted in
  [post-08-happywan](devlog/post-08-happywan.md) (owner sends after posting;
  partner shares are allowed, paid boosting is not).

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

## Update 2026-12-09 (evening) — v2 16:9 demo cut, state-triggered motion

- New landscape capture rig path proven end to end: `states` probe fires all
  seven states in one session; `beats-landscape-3.json` take
  `v5/raw/land-states-v3.mp4` (64 s, zero decode errors) holds
  smug (sendback) · smash · relief · flinch · panic + smoke · walkout (apron
  rip + exit) in one continuous story.
- v2 cut `v5/out/land-16x9-v2-demo.mp4` — **67.1 s, 1920×1080@30, h264 +
  AAC**, mean −20.7 dB / peak −1.8 dB, bed from `music/fal-land-underscore-105s.wav`
  (loudnorm I=−18 TP=−1.5, fades 1.2 in / 3.4 out). Silent master
  `out/land-16x9-v2-silent.mp4`; build `tools/build-land-16x9-v2.sh`, captions
  `tools/land-16x9-v2.ass` (remote DejaVu variant alongside). Rendered on
  video-archive (~1 min with ffmpeg 6.1's x264).
- Structure: title → pass/sendback (smug + haul) → smash → relief → flinch →
  panic/fire → walkout with the verbatim Meshy prompt → Meshy library →
  prop task → models grid → live scream cascade with the 10-task card → end
  titles fading **over the live last shot** (outline+shadow only, minimal
  copy), per the end-card note in memory.
- **Porter Critic bow dropped from the cut.** In headless takes the porter
  stands at standby through the staged `criticSpotted` flip; no readable fold
  at the framed distance (re-verified on `bow-proof.mp4` and a dedicated
  `bow3` take). The caption would have claimed a motion the frames do not
  show, so the beat was removed rather than faked. Smug is covered by the
  send-back card; the `10 text-to-motion tasks` line stays defensible.
- Owner gates unchanged: upload the new cut to YouTube (unlisted, then
  swap/keep as owner prefers) and resubmit the entry in one batch with the
  metadata reading **10 motion tasks** and gallery 15 → 20 stills.

## Update 2026-12-09 (night) — v2 uploaded and entry resubmitted

- **YouTube:** v2 demo uploaded unlisted on OnchainAIGuy —
  https://youtu.be/hBrTEefJrfU — title "Mise en Mosh — every cook is
  generated, every reaction is a clip (Meshy Z-Axis Awards)". Upload went
  through Studio; copyright check returned "No issues found"; not made for
  kids; visibility Unlisted.
- **Meshy entry resubmitted** (`01a253a4…`, status **IN REVIEW**, last
  edited Dec 9, 2026; sits off the Gallery until re-approved). One batched
  submit carried:
  - Second video replaced: the 100 s WIP cut (`youtu.be/FP4H-pvA_FI`) →
    the new 67 s demo (`youtu.be/hBrTEefJrfU`). First video (25 s short)
    unchanged.
  - "How you made it" now leads with the v2 numbers line: 5 bodies +
    auto-rigs · 10 text-to-motion tasks · 6 props · ~0.4 MB GLB set ·
    6 state-driven reaction clips (smug, smash, relief, flinch, panic,
    walkout), never a timeline.
  - Tools → Best Use of Meshy → Workflow rewritten to 10 motion tasks and
    six simulation-fired reaction clips (was "five motion clips"). Uses
    unchanged (3D model · Texture · Rig · Animation, 3 pairs).
  - Gallery 15 → 20 with the five stills in `docs/zaxis-entry-v2/gallery/`
    (one upload silently dropped on the first pass; identified by
    pixel-diff against the signed derivatives and re-added — final count
    verified 20/20).
- Remaining owner gates: BIP slot 08 post (not posted), TikTok connect,
  PayPal verification; slot 09 decision.
- **X (organic):** v2 demo posted from @thisyearnofear —
  https://x.com/thisyearnofear/status/2130716843765871013 — copy leads with
  the six state-fired reaction clips, tags @MeshyAI + #ZAxisAwards with a
  #ad disclosure, play link included. Video verified on the permalink at
  67.1 s. No boosting.

## Update 2026-12-10 — slot 08 posted and registered (post 1156755)

- **Slot 08 energy cut is live** from @papajimjam, public:
  https://www.tiktok.com/@papajimjam/video/7717620255585062165 — 40.6 s,
  chaos cold open → labelled HappyWan dream flash → six state-fired reactions
  → end card over live play. Caption per
  [devlog/post-08-happywan](devlog/post-08-happywan.md); branded-content
  disclosure and the AI-generated-content label are on; cover at 0:34
  (cloche + MISE EN MOSH over live play). TikTok's post review cleared within
  minutes.
- Day-1 view log via the free `sft` endpoint: 0/0/0/0 at 10:30Z
  ([research/trend-08/views.csv](devlog/research/trend-08/views.csv)).
- Day-2 view log (11 Dec 14:36Z): **109 views / 0 likes / 0 comments / 0
  shares** — first For-You distribution, engagement still flat. Next
  checkpoints: day 3, then weekly to 31 Jan.
- Entry status now reads **APPROVED** (the 9 Dec resubmission cleared).
- **Registered.** The owner pasted bio code `O1LWG2` into @papajimjam's bio
  (the save took a few minutes to show publicly; once it did, verification
  passed). The URL was submitted through Step 4 with both attestations;
  post **1156755** — submitted 10 Dec 15:23 UTC, status **Reviewing**
  (automatic checks passed, awaiting Meshy's manual review).
- PayPal: `dropevents@hotmail.co.uk` verified as the payout account on
  10 Dec (inbox code `Q090B4`). Note: re-submitting the email re-sends the
  code and invalidates the previous one — use the newest email.
- Only owner-side item left: optional Meshy community amplification
  (allowed; no paid boosting). Post stays public and unedited until 31 Jan
  2027.
