# Jam push — doubling the odds before freeze

Written 11 Dec 2026, eight days before entries close (18 Dec, 23:59 PT =
19 Dec 08:00 UTC). Owner's bar: at least double the odds across the board
before we freeze. Judging is five equal criteria — creativity, depth, fun,
performance, visual fidelity — with 29 judges (21 community, 5 sponsor,
3 OpenGame). Plays, likes and scores are not judged; the film, the first
minute and the visible depth are what nominations are made of.

## Where we stand (baseline, honest)

| Award | Now | After this plan |
| --- | --- | --- |
| Simulation & management top 3 | ~30–40% | **60–70%** |
| Best Game Overall top 3 | ~3–5% | **6–10%** |
| ElevenLabs track (3 winners) | ~10–15% | **20–30%** |
| Meshy track (3 winners) | ~10–20% | **20–35%** |
| fal track (3 winners, fewest entries) | ~15–25% | **30–40%** |
| At least one award (both entries) | ~50% | **75%** |

The genre odds ride on fun/depth (our strongest axes); the sponsor odds ride
on making the sponsor usage legible; the overall podium is a discovery and
first-impression game, which is exactly what the film and the first minute
move.

## Levers, ranked by leverage

### L1 — The 16:9 film (approved 11 Dec) — `docs/trailer-16x9.md`

Hover film on the catalog card, main-trailer tile, gallery film. 15/17
leaders have one; ours is `hv: null` and the gallery is empty. This is the
single biggest nomination lever across every award. No deploy needed to
register (`opengame media`), so it does not burn deploy slots.

Gate: owner watches the cut. Then `media check` → `media add --trailer
--main-trailer` → `media edit --hover 16.2-19.2 --cards` → `media sync`.

### L2 — First minute (fun criterion)

The judge's first 90 seconds is the weakest criterion today. Work:
- compress title → play: one click to the arcade briefing, Enter starts the
  service; the briefing should offer RUN NOW, not a read.
- protect the first-night high: the camera intro must land within ~3 s of
  the click; no pointer-lock dead end (V fallback already exists).
- make failure cheap: restart from the review screen in one click.
Ship in one focused deploy; verify in the live iframe after review.

### L3 — Surface depth early (depth criterion)

Depth is our best card but a judge only sees it after a night or two:
- review screen after an arcade night offers `BOOK THE SEASON TOUR` as the
  primary next action (guest chefs, exams, order book), with the four chef
  cards visible.
- title shows the season banner for returning players (already partially
  there); make the first-session path show it once.
No new systems — visibility only.

### L4 — Sponsor legs (approved 11 Dec: description line shipped)

- Description now ends "Built with ElevenLabs voices, Meshy characters and
  venue, and fal dish meshes generated from reference images." (live).
- The L1 film doubles as the sponsor evidence: voices audible, cast and room
  visible, plates in frame.
- In-game title footer: a one-line `Voices: ElevenLabs · Cast & room: Meshy
  · Dishes: fal` — legible to sponsor judges without opening anything.
- `opengame details --models` already lists meshy, elevenlabs, fal; keep it.

### L5 — Freeze readiness (protects the floor)

One full QA pass on the live iframe of the candidate build: pointer lock +
V fallback, save/resume, every season exam night reachable, review receipts,
zero console errors, boot with a cold cache. Fix only what breaks; no
refactors after 15 Dec.

### L6 — Chroma Awards Season 2 (approved 11 Dec)

Separate competition, **no entry fee** (faq), submissions to 7 Jan 2027,
games division. Same build entered there. Owner-gated: needs the owner's
Chroma account to submit; prepared, not submitted, until the owner says go.

## Status (11 Dec, end of day)

- **L1 film**: 24 s master and 3.5 s hover cut and verified; owner approved
  the cut. Registered 11 Dec: trailer + main trailer live (strip 2, media
  `684e6eb8…`), hover window 16.6–19.6, cards on. Logged-out catalog card
  plays the windowed preview (CDP check). `media sync` is a no-op — no
  `page` block in `opengame.json`.
- **L2/L3**: live as v40 (release `5922661e`, SUB-9855, published 22:54 UTC).
  Live-iframe smoke green: title copy, arcade entry, pointer lock + V,
  save/resume, zero console errors. One pre-existing defect logged in
  `docs/deploy.md` (arcade start writes a save → `CONTINUE — NIGHT 2` hides
  the arcade CTA); fix needs its own deploy.
- **L4**: description line and title sponsor footer are live (verified in
  the smoke).
- **L5**: pointer lock, V fallback, save/resume and console clean verified;
  season exam nights and cold-cache boot still to run.

## Status (14 Dec, mid-push)

Owner approved the research-derived playability batch and its order
([research/cooking-games-playability.md](research/cooking-games-playability.md)):
day streak + share line first, night goals second, smeared docket gated.

- **v41** (12 Dec): arcade no longer writes `mem-career` — protects the
  daily board from an inflated career save; smoke green.
- **v42** (14 Dec, live): day streak (`mem-days`, 3 h grace, one missed day
  frozen, plaque at 7) and the spoiler-free `SHARE —` first line on the
  clipboard receipt. Release `3518eaa9`, SUB-12623 published; live smoke
  green (see `docs/deploy.md`, v42)
- **Next**: 15 Dec PASS / GOOD / GOLD night goals; 16 Dec smeared docket
  behind a one-night flag only if the build is green; 17 Dec freeze
  candidate. No deploys 18 Dec.
- Remaining L5: season exam nights reachable, review receipts, cold-cache
  boot on the live build.

## Status (16 Dec — freeze candidate)

Players said two things: "let me play as Petra / Dimitri" and "it's too
complicated". The first is Z-Axis backlog
([player-feedback-directions.md](player-feedback-directions.md) §1–§2); the
second shipped ahead of the freeze:

- **Review fixes #1–#10** (from the critical review of the live build):
  sear/plating/sauce-window holds so the promised 7 s / 12 s whisk window is
  real, no-sear penalty so firing at the gold matters, arcade first-sauce
  window stretched to 12 s, near-miss lines name the verb, arcade receipt
  consequence line, voice on by default (97 baked clips), frame-delta catch-up
  raised to 1 s so software-rendered laptops stay real-time, pointer-lock
  guard on dining-room clicks. PASS / GOOD / GOLD goals and the smeared
  docket were cut to Z-Axis.
- **Sparse onboarding, more voice** (the §3 cuts): one door on the title
  (`PLAY TODAY'S SERVICE`, nine-night pass + season strip behind the Menu);
  arcade brief is kicker + portraits + one line + the door; Night 1 and
  returning briefs show the cast and the one contract (side order, vow,
  recipe, coaching, family meal moved to KITCHEN BOOK); in-service glossary
  lists only the verbs the night uses (full manual from the title's
  CONTROLS); status strip is five numbers; night-1 service board is SCREAM /
  VOICE / BREAD only; arcade gets Petra's baked first-plate line.
  Mechanics are not gated — only prompts and manual rows.
- **Also in this commit** (owner work already in the tree): day streak +
  plaque (`habit.ts`, `.title-days`), spoiler-free `SHARE —` line on the
  receipt, arcade receipt `RUN IT AGAIN` / `BEGIN THE NINE NIGHTS` one-click
  paths, the season-tour cut on the receipt.
- **Verified**: sandbox `tsc -b` clean, vitest 28 files / 372 tests, vite
  build green; Playwright bots on the built preview — title/Menu/manual/arcade
  brief/Night 1 brief → Kitchen Book → opening → Night 1 manual, plus three
  full 150 s arcade runs to the receipt (68 / 86 / 89 actions, zero console
  or page errors). Audio is not verified by ear.
- **Shipped as v43** (16 Dec): commit `d49becd` pushed to `main`; live as
  release `d06f8029-5422-4792-862b-64b55cd24140`, **SUB-16408**, published
  14:29 UTC (page Version 32.5) with update notes. Live smoke on the published
  build green (served bundle, title, Menu, manual, arcade brief, service, zero
  console errors — see `docs/deploy.md`, v43). 4 of 5 deploys remain for the
  rolling day; the live build is the freeze candidate. No deploys 18 Dec.
- **Shipped as v44 — First Bite, Wave 1** (16 Dec): commit `95e6e3f` pushed
  to `main`; `tsc -b` clean, vitest 34 files / 419 tests, `check:sources`
  189/189, build receipt `95e6e3f-27cea20abdc3` (196 files / 44.65 MB, entry
  `assets/index-CkBl5TwY.js`), `check:dist` match. Bots on the 4180 preview
  green: step5 / 5b / 7 full 150 s arcade runs, step8-fast title → Menu →
  manual → arcade → Night 1 brief → Kitchen Book → opening, taste-variant
  (16 cards: 2 nectar / 1 delight / 12 fine / 1 horror), real-key `L` / `I`
  take / kill (`?taste=0`) / cold (band fine) passes, E2 first-minute and cue
  checks, stills for all four bands. Live as release
  `a6631471-eac4-4805-b422-99ef412fd663`, **SUB-16938**, certified and
  auto-published 17:53 UTC (page Version 32.6). Live smoke green with real
  keys (V ticker, I preview HORROR, L taste card HORROR + Escape close,
  inspector tell line live, zero errors); live parity green (194/194 assets
  hash-match, HUD layers match, no duplicate game requests). 2 of 5 deploys
  used (3 left, resets 17 Dec 14:27 UTC), 2 of 5 submissions, 2 of 10
  playtests — see `docs/deploy.md`, v44. Audio not verified by ear; visuals
  structurally, not aesthetically.
- **Shipped as v45 — Step into their hands, Wave 2** (16 Dec): commit
  `c87a892` pushed to `main`; `tsc -b` clean, vitest 36 files / 433 tests,
  `check:sources` 192/192, build receipt `c87a892-46a085cb8c5b` (199 files /
  44.69 MB, entry `assets/index-CdZ9vJS2.js`), `check:dist` match. D7 Z1
  station takeovers behind `?takeover=0` (catch / whisk / stay invites and
  beats, 2.5 s offer, 2.2 s beat, three baked voices) and E1 host-stepped
  deterministic replay (`film/replays/first-bite.json` + golden snapshots +
  per-beat stills; dev-only installation, stripped from production). Dev-
  preview verification: staged three kinds at their anchors with stills,
  real keepsake path + real `l` (stay), `?takeover=0` take-back, real-key
  taste `step10-realkey` `ONLY=take` (REALKEY_PASS true), perf no new draws
  during the warp (pass view 482–483 → warp 230 → after 433 draw calls,
  paused service at anchor, zero real errors). Bots on the 4180 preview
  green: step5 / 5b / 7 full 150 s arcade runs, step8-fast opening,
  taste-variant (10 cards: 1 nectar / 9 fine). Live as release
  `0dbde2d0-e7f6-4c99-8aaf-fd7e1b5fa2f1`, **SUB-17434**, certified and
  auto-published 23:01 UTC (page Version 32.7). Live smoke green with real
  keys (served entry, real `l` no-op without an offer, real `l` → taste card
  nectar + Escape close, real `v` ticker, takeover UI strings in the served
  bundle, three takeover voices served 200, zero errors); live parity green
  (197/197 assets hash-match, HUD title/brief/service match, no duplicate
  game requests). See `docs/deploy.md`, v45. Audio not verified by ear;
  visuals structurally, not aesthetically; a takeover itself was not played
  on the live build (verified on the dev preview only).

## Schedule

| Date | Work |
| --- | --- |
| 11 Dec | Description line (done). Film recce: harness, `pass-low` pose, takes run. |
| 12 Dec | Capture takes on the current build; pick shots; rough cut. |
| 13 Dec | Master + hover encode; owner reviews the cut. Register film after sign-off. |
| 13–14 Dec | L2 first-minute + L3 depth-surfacing on the sandbox; tests + build green. |
| 14 Dec | Deploy L2/L3 (one deploy, verify live). |
| 15–16 Dec | L5 QA on the live build; fix only defects. |
| 17 Dec | Freeze candidate; final verified deploy; keep ≥1 deploy slot spare. |
| 18 Dec | No deploys. Confirm the live version and the entry at close. |

## Risks

- Capture runs on the Mac against a dev server (the harness stages real
  store actions via `window.__game`, which production builds hide); builds,
  tests and profiling stay on the sandbox. Never a dev server in the sandbox.
- Review playtests can take ~35 min; any deploy after 17 Dec risks its
  review window — the freeze date assumes the 24 h grace is a safety net,
  not the plan.
- Film registration does not consume deploy slots; the two shops are
  independent.
