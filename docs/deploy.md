# Deploying *Mise en Mosh*

**Short version:** deploy from the repo root. The manifest already says where
the build lands.

```bash
npx vite preview --port 4180 --strictPort   # verify first
opengame deploy --wait                      # builds, packages dist/, uploads
```

## The manifest does the packaging

`opengame.json` declares the build:

```json
"build": { "command": "npm run build", "output": "dist" }
```

`npm run build` is `tsc -b && vite build && cp opengame.json dist/ && node
scripts/build-receipt.mjs`. The copied manifest and `RECEIPT.json` are local
release metadata: the CLI consumes the manifest and does not ship either file
in the uploaded archive. OpenGame hosts **static files** — there is no build
server on their side — and this field is what tells the uploader which folder
that is.

Without it, the checker reads the root `index.html`, sees
`<script src="/src/main.tsx">` (TypeScript, which no browser runs), fails the
deploy as `source-not-build`, and adds a heuristic `missing-ref` for the nine
files that only exist in `dist/` (draco, models).

## Do not deploy the folder

```bash
opengame deploy dist --no-build   # ✗ creates a second game
```

The CLI links the folder it runs in, so deploying *inside* `dist/` wrote
`dist/.opengame/project.json` pointing at a brand-new game with a new
`publicId`. That release never reached the jam entry. If it happens, delete
the duplicate (`opengame delete --game <id> --title "Mise en Mosh" --yes`),
remove `dist/.opengame`, and deploy from the root.

Vite empties `dist/` on every build, so the stale link would have been wiped
anyway — but the wasted deploy is real.

## The sequence

1. **Verify locally.** `npx vite preview --port 4180 --strictPort`, then play
   the real flow (title → briefing → service). A bad deploy costs one of five
   in 24 hours; a local check costs nothing.
2. **Deploy.** `opengame deploy --wait` from the repo root. It runs the build
   command, packages `dist/`, and stays for the checks so the preview URL
   comes back in the same run.
   - `--no-build` reuses the existing `dist/` instead of rebuilding — use it
     only when you just built and changed nothing else.
   - `--publish` waits for review and publishes the moment it passes.
3. **Record the preview.** `opengame status` or `opengame deployments` for
   `releaseId` + `previewUrl`. Put the preview URL in the devlog / submission
   notes so the judge link is never stale.

## What to check inside the iframe (not just locally)

Pointer lock behaves differently in a frame, so the first thing to test on a
fresh preview is the thing localhost can't prove:

- click **BEGIN RESIDENCY → RUN SERVICE** — the camera dollies to the pass
  and the cursor locks;
- mouse look, and arrow-key shimmy;
- hold **RMB** — the plate raises and turns to the eye, dish print readable;
- click a station / a guest in the dining window — the centre raycast lands;
- hold **Space** — the charge meter fills; over-hold turns it red and costs
  morale; release roars;
- **V** — drops to the cinematic camera and back (this is the fallback if
  pointer lock is refused, so verify it works *before* trusting the lock);
- **Escape** — unlocks and pauses; the game is still playable after resume.

If pointer lock is blocked by the frame, ship anyway: `V` is the supported
path and the game is fully playable from the cinematic camera.

## Ground truth

```bash
opengame status        # current release, preview URL, limits, findings
opengame deployments   # every deploy, newest first, with release ids
opengame games         # every game on the account — duplicates show up here
opengame limits        # deploy + submission budget
```

Budgets that bite: **5 deploys / 24 h**, **5 jam submissions / day**,
**10 playtests / 24 h**. Deploying early is cheap; deploying a broken build
late is not.

## Rollback

Bad release on the preview, deadline close:

```bash
opengame deployments           # find the last good release id
opengame rollback <releaseId>
```

The jam judges the **latest live version at the deadline** — so the last
deploy of the day should be a deliberate, verified one, and rollback exists
for the case where it wasn't.

## Manifest

`opengame.json` carries title, tagline, description, genre and controls.
`description: "auto"` and `controls: "auto"` are written by review from the
build; give them words once the game is stable, since auto-review reads the
first 90 seconds and the cold open changes what it sees.

## Log

- **19 Nov** — `build.output` added; release `de6d1a82` (first-person pass)
  landed on `9i7mjkmdx4` after a duplicate game was created and deleted.
  That used the fifth deploy of the day; the Phase 2 build (dining room,
  aim reticle, rail cap) is committed but waits for the 23:46 UTC reset.
- **19 Nov, 23:50 UTC** — release `47b6bc21` (dining room, aim reticle,
  DOM rail cap, physical ticket rail with PLATE IT) is Ready; deployment
  `5dc01c3c`, 26 files / 7.7 MiB. The daily deploy allowance did not
  actually reset at 23:46 — the quota page reports the next slot at
  **01:44 UTC on 20 Nov** — but the deploy went through, so treat the
  reported reset time as advisory and check `opengame status` before
  planning a last-minute deploy. Preview links need the owner's sign-in;
  the game origin refuses a bare visit, so live checks happen inside the
  OpenGame page or a hosted playtest.
- **20 Nov, 01:54 UTC** — release `15a15a8b` (3D speech bubble replaces
  the ticker in first person, heat lamps moved behind the rail,
  pointer-lock refusal falls back to the `V` camera instead of stranding
  the player) is Ready; deployment `6216e7ae`; preview
  `https://opengame.io/g/9i7mjkmdx4?preview=15a15a8b-fc33-47e9-acd8-288190f9288e`.
  Verified on the local build through a tunnel (the sandbox browser
  cannot reach localhost): bubble pops for scream / bark / walkout with
  a legible speaker stamp, dockets unobstructed, ticker present again
  after `V`. A second `deploy` in the same session hit the 5/24 h cap
  (used 5/5, next slot 02:54 UTC) and left a stale `upload_pending` in
  `status` — the release itself is fine, so do not re-deploy to "fix"
  the status; it clears on the next deploy.
- **20 Nov, ~04:15 UTC** — the six-slice build (audio beds, family meal,
  cook memory, readable tables, Beefcakes set-piece, heat glow) is
  committed (`5331c6e`) and pushed but NOT live. `opengame deploy --wait`
  resumed the *saved* deploy with its *original archive* (deployment
  `7384f6a5`, pre-slice code) and burned the last of the 5 daily slots —
  next slot **12:01 UTC**. To ship the new build after the reset, deploy
  with a **fresh idempotency key** or it will resume the stale archive
  again: `opengame deploy --wait --idempotency-key "$(uuidgen)"`.
  Never run a bare second `deploy` to check on the first — the resume
  looks like progress and costs a slot.
- **20 Nov, ~05:30 UTC** — the 9/10 patch (sear window, clout spends,
  silent-service star) is committed but NOT live: still no deploy slots
  until **12:01 UTC**. Verified each slice in-browser on the local build
  through a tunnel (25 golden fires, rushed-fire line, champagne bought
  for 15 ego, SILENT SERVICE ★ + tail quote on the review card). After
  the reset: `opengame deploy --wait --idempotency-key "$(uuidgen)"`.
- **21 Nov, ~15:25 UTC** — FIRST PUBLISH. Release `b21576f9` (ambient-life
  build: guest sip/shift, sconce dips, bell ding on serve, cook idle,
  bad-line tremor + everything since `5331c6e`) is **live** as SUB-1885,
  version 8. Entered Game Jam #1 on `simulation-management` + all three
  sponsor tracks (elevenlabs, fal, meshy), sponsor email on file. The game
  had never actually been published before — every prior deploy was
  preview-only, so this was a first publish (`awaiting_details`) that
  needed the jam answers on `opengame publish`, not `submit`. Fresh
  `--idempotency-key` dodged the stale `upload_pending`. Draco
  `missing-ref` heuristic fired again — false positive, all six GLBs are
  uncompressed. Share: https://opengame.io/g/9i7mjkmdx4 — sponsor
  `--evidence-*` text can be added later via the deploy page.
- **21 Nov, evening UTC** — release `5e4dd584` (first-land overhaul:
  prod black screen fixed via base-relative `modelUrl()` + per-prop
  `PropBoundary`, zero-JS boot shell, real `useProgress` bar, GLBs
  deferred until after the title and preloaded on BEGIN, WebGL/failure
  cards, `?debug=props`) is Ready; preview
  `https://opengame.io/g/9i7mjkmdx4?preview=5e4dd584-268d-4270-ba15-8d826fae4c60`.
  No `missing-ref` heuristic this time — the base-relative paths fixed
  it. Deployed from the root with a fresh `--idempotency-key`;
  4 daily slots remain. Still to verify inside the real iframe:
  boot shell → title + % bar → briefing with props fading in.
- **20 Nov, ~06:40 UTC** — the all-eleven build (coursing, 86, requests,
  milestones, runner, critic exit, ego tiers, board, loan, sauce, edge,
  comp) committed but NOT live: still no deploy slots until **12:01
  UTC**. Verified each slice in-browser on the local build through a
  tunnel (5★ silent review, both request verdicts, both shoo outcomes,
  board payout, loan + repay, whisk saves, coursing, 86, milestones).
  After the reset: `opengame deploy --wait --idempotency-key "$(uuidgen)"`.
- **22 Nov, ~22:45 UTC** — release `15b856f8` (flagship overhaul:
  culinary authorship + service review, real rigged bodies for Petra,
  Dimitri and Anwar with station work clips, portrait sockets and
  bone-local tools, cream-and-colour room, first-person opening
  close-up, real cooker/skillet/tongs) is **published and live** —
  SUB-2015 review outcome `publish`, live at
  https://opengame.io/g/9i7mjkmdx4 serving `index-DOdAbBGz.js`
  (verified against local dist hash). Draco `missing-ref` heuristic
  fired again — still a false positive, all eleven GLBs uncompressed.
  Jam entry retained: Game Jam #1, all four tracks incl. meshy + fal.
  Push needed `gh auth switch --user sneldao` first — the active gh
  account had defaulted to `thisyearnofear` which lacks write access.

## a82befdd — Commis runner live + brigade mount fix (23 Nov 2026)

- `opengame deploy . --wait` → release `a82befdd-c2fa-44c2-9392-ac99a209f1bd`,
  SUB-2019, review passed and auto-published.
- Ships: real commis body carrying the pass' plates (standby → lift →
  carry → return loop on `lastDelivery`), commis portrait spec + crop,
  and a fix for a pre-existing `brigadeReady` render loop that silently
  dropped both real cooks to illustrated fallbacks (React #185).
- Verified live: commis waits at the pass' right end on the published
  page; real brigade bodies at SAUCE/PASTRY; zero `__propErrors`.
- Jam entry retained on all four tracks.
- Quota after this deploy: 3 deploys left today, 8 playtests left.

## a0374713 — Porter live: send-backs hauled to wash-up (23 Nov 2026)

- `opengame deploy . --wait` → release `a0374713-9159-4602-93d0-2035ab20220f`,
  SUB-2020, review passed and auto-published.
- Ships: real porter body (Meshy T2.5 + N1, textured, ~8.4k faces,
  rigged, Motion Prime heavy bus-tub haul) running the send-back loop —
  standby left → walk to pickup → grab → haul off-frame left → return
  empty → standby, queued on repeated send-backs, grey bus tub riding a
  TubSocket with the actual rejected dish (FoodModel by quality) inside,
  masked collage portrait on PortraitSocket.
- Verified live on https://opengame.io/g/9i7mjkmdx4 (Version 12):
  porter at left standby with portrait during service, commis at the
  pass' right end, real Petra/Dimitri/Anwar bodies at their stations,
  a full night-1 service ran to the review screen (brigade walkout
  fired — Running clips exercised in the wild). No visible errors.
- Same two known inconclusive findings: Draco `missing-ref` (false
  positive — no GLB compressed) and the r187 engine heuristic.
- Quota after this deploy: 2 deploys left today.

## 7a0ec476 — Runner spatial audio pass (23 Nov 2026)

- `opengame deploy . --wait` → release `7a0ec476-d7f8-4571-9ab2-564a244c9073`,
  SUB-2021, review passed and auto-published.
- Ships: new synth cues `step` / `clatter` / `splash` wired into the
  runner phase machines — commis footfalls + tray-lift clatter, porter
  footfalls + mid-grab clatter + tub-shift clinks + wash-up splash.
  Pan rides each runner's live x so steps sweep the stereo field.
- Verified pre-deploy on the prod preview: send-back ran the full porter
  loop, zero `__propErrors`. Sound levels are meter-set and NOT yet
  listened to by a person — flagged in the production status doc.
- Quota after this deploy: 1 deploy left today.

## Phase A batch — living kitchen (23 Nov 2026)

- `opengame deploy` → SUB-2072, review passed and auto-published.
- Ships: Dev 3 unified mood system (glyphs, pacing floor, simmer bed),
  Dev 1 idle prep loops + watch state, Dev 2 equipment/dressing +
  pair-table gestures — all three lanes merged as the one batched deploy
  the plan called for.
- Frame capture at integration: p50 ~16.7 ms, p99 ~18.5 ms, 0 long tasks.
- Quota after this deploy: 0 deploys left today.

## Living-kitchen batch 2 (24 Nov 2026)

- `opengame deploy` → SUB-2205, release `88978e5f`, review passed and
  auto-published ~90 s after upload. Live at opengame.io/g/9i7mjkmdx4.
- Ships: walkout + flinch generated clips (apron-rip hold then scripted
  exit; strain-spike flinch in idle), morning confessionals + book
  badge/auto-open (`beats.ts`), five dining silhouettes + hat +
  per-guest scale, the NaN fix, and the restage/crew lane.
- Same draco `missing-ref` heuristic as before — still a false positive
  (registered decoder path, no draco-compressed GLBs ship).
- Quota after this deploy: 4 deploys left today.
- **2 Dec** — release `38a8dbd8` (playtest response: night-scaled docket hold,
  eased pace floor, `CLOSES IN` countdown + `LAST ORDERS`, pass-printer stall,
  rail at nine cards, waiter aisle cleared) reviewed and **published itself**
  as SUB-6511 on `9i7mjkmdx4`: live at https://opengame.io/g/9i7mjkmdx4.
  `opengame check --build` passed with two inconclusive heuristics worth
  knowing about: the "missing" GLBs it names (`assets/characters/waiter.glb`
  etc.) are built at runtime from `BASE_URL` and are present in `dist/models/`,
  and the STUN/TURN relay it flags is a library default the game never uses.

## v39 — daily board first in the manifest (11 Dec 2026)

- After v38, the live page listed only `service_stars` and `streaks`, and
  `daily_stars` was missing even though an accepted entry existed
  (`GET /v1/player/stats`: best 3, `meta.level: "2026-12-11"` — the UTC day
  lands as the level, so submission + seed work).
- Reordered `opengame.json` so `daily_stars` leads (docs: the page opens on
  the first board) and deployed the unchanged dist (`--no-build`, fresh
  idempotency key) → release `5f97aae3`, deploy `41b907b8`, SUB-9723,
  auto-published as Version 39.0 after a ~90 s review.
- The release archive is byte-identical to v38's: the CLI keeps
  `opengame.json` out of the zip and ships the manifest in the deploy request
  (the new order is visible in `.opengame/project.json`).
- The regenerated page (v39, 16:16 UTC) **still lists only the two boards**.
  The platform page builds tabs from boards with entries, not from manifest
  order, and a board with a single entry stays hidden: across 48 sampled game
  pages / 96 visible boards, the smallest board anywhere has 5 entries, and
  none shows a 0–4 entry board. Docs promise "the boards as tabs in the order
  you list them", so this looks like a platform display rule, not a game bug.
- Also learned: the page never renders score `level` meta — entries carry only
  name/score/stats/tags (checked on this game and four others). "Today's date
  as the level" is therefore an in-game/API fact (`TODAY'S SERVICE — 2026-12-11`,
  `player/stats`), not something the OpenGame page can show.
- Deploy allowance after: 3 of 5 left in the rolling day (resets 21:26 UTC).


## v40 — L2 first-minute compression + L3 depth surfacing (11 Dec 2026)

- Build key `l2l3-1797029504` → release `5922661e-1999-4dd8-b703-c5311afc865d`,
  deploy `58a16c28-acc9-44f4-88fa-b7a294b78129`, **SUB-9855**, published
  (certified 22:54 UTC; page shows Version 32.1). Live game origin
  `https://w8cjb2vi6wys.opengame.gg`, page `opengame.io/g/9i7mjkmdx4`.
- Live smoke through the real page (Play now → referrer-gated OOPIF, fresh
  profile, 23:29 UTC):
  - title copy present verbatim: promise line, `THE SEASON — nine nights ·
    four guest chefs · four exams`, sponsor line, `PLAY TODAY'S SERVICE — 150s`;
  - arcade → ARCADE SLICE brief → OPEN THE DOORS → service;
  - pointer lock acquires on a click in first person (second click in two
    runs; the first mousedown can land before the canvas owns activation —
    no pointerlockerror); V releases the lock and drops to the room
    (`reticle` gone);
  - save/resume across a full browser restart: `CONTINUE — NIGHT 2`;
  - zero console errors / exceptions.
- Finding (pre-existing): `startService` calls `saveCareer` unconditionally
  (`state.ts:2308`), so an **arcade** service persists `mem-career` even
  though the arcade advertises "0 saves" and sets `hasSave:false`. On the next
  visit the title offers `CONTINUE — NIGHT 2` and hides the arcade CTA and the
  season line. Candidate one-line fix: `if (!s.arcade) saveCareer(...)` —
  needs its own deploy, so not folded into the v40 release.

## v41 — arcade must not write the career save (12 Dec 2026)

- Fix for the v40 finding: `saveCareer` now returns early while
  `useGame.getState().arcade` is true (`src/game/state.ts`, single choke
  point), so no arcade path — start of service or settlement — can persist
  `mem-career`. The guard sits next to the existing `saveBlocked` early
  return; residency saves are untouched.
- Sandbox build + full suite green (356/356 on node22, clean tree): dist
  tarred off the sandbox, uploaded with `--no-build`, no findings beyond the
  usual inconclusive three r187 heuristic.
- Release `fcdb479d-f071-4850-9881-1f4861afad1c`, deploy
  `0f43471b-3d39-4eaa-b3c7-eb222408fb36`, **SUB-9930**, auto-published
  (certified 03:20 UTC) on `w8cjb2vi6wys.opengame.gg`.
- Live smoke on the published build (fresh Chrome profile, OOPIF session,
  real localStorage):
  - arcade → ARCADE SLICE brief → OPEN THE DOORS → 9 s of service →
    `mem-career` absent, no `mem-*` keys at all (pre-fix this wrote at
    service start);
  - full page reload → title still shows `PLAY TODAY'S SERVICE — 150s`,
    `TAKE THE PASS — NINE NIGHTS` and the season line; no `CONTINUE`;
  - residency → brief → OPEN THE DOORS → `mem-career` written (`night: 1`);
    reload → `CONTINUE — NIGHT 1` resumes as before;
  - zero console errors / exceptions.
- Deploy allowance after: 1 of 5 left in the rolling day (resets 15:02 UTC).

## v42 — day streak + a spoiler-free share line (14 Dec 2026)

- Two owner-approved playability gaps from
  [research/cooking-games-playability.md](research/cooking-games-playability.md):
  1. **Day streak** — `src/game/habit.ts` (new): one finished service a day
     increments the streak; one missed day freezes it, two reset it to one;
     the day turns at 03:00 (grace for late services), not midnight; a
     seven-day plaque is earned once and kept through resets. Its own key
     (`mem-days`) — the arcade still writes no career. Settle hooks it right
     after `submitBoard("streaks", …)` in `src/game/state.ts`; the title
     shows `DAY n — KEEP IT` (`.title-days`), and the plaque raises one feed
     line. `liveStreak` keeps claiming a streak through the grace day but
     not after two.
  2. **Share line** — `shareLine()` in `src/game/receipt.ts` prepends the
     clipboard receipt with one spoiler-free line (stars, date, service
     streak, day streak, link — no plate, no person, no narration), so the
     receipt can be pasted anywhere without spoiling the game.
- Sandbox build (mm-build, node22): `tsc -b` clean, vitest **370/370**
  (28 files; +17 new), `vite build` green. AppleDouble `._*` files from a
  macOS tar broke collection once — cleaned before the green run.
- Release `3518eaa9-0097-412f-9caf-7f69b43b1a20`, deploy
  `666396f5-8c18-4907-891e-c17920dda3aa`, **SUB-12623**, published
  (live release `92a3cb2d`, page shows Version 32.4). Mistake worth
  logging: the deploy command was run twice back to back, so an
  earlier upload (deployment `0894a057`, SUB-12620) was superseded and
  one deploy slot was wasted — 2 of 5 used for the day.
- Live smoke on the published build (fresh Chrome profile, OOPIF session,
  real partitioned storage):
  - fresh title: arcade CTA, **no** `.title-days` (no streak yet);
  - arcade, doors, then the 150 s clock unattended → review at 150 s;
    `mem-days` written `{"last":"2026-12-14","streak":1,"best":1,
    "plaque":false}`; `mem-career` still absent (v41 guard holds);
  - full reload → title shows `DAY 1 — KEEP IT`, arcade CTA and season
    line intact, no `CONTINUE`;
  - seeded `mem-days` (streak 4) → title renders `DAY 4 — KEEP IT`
    (DOM text + computed styles: full-screen card, opacity 1);
  - zero console errors / exceptions.
- Gaps in the visual proof, stated plainly: the outer-page
  `Page.captureScreenshot` does not composite the game's title overlay at
  the title screen (it does on the review screen, and the same gap exists
  in the v40 release's screenshot), so the day line is proven in DOM and
  layout, not in a pixel of that capture; the real player surface renders
  the same card correctly (ego screenshot shows promise line + buttons).
  The clipboard text itself (SHARE line, `day n` included) is covered by
  unit tests only — the live COPY REVIEW button was not exercised.
- Note for QA: an arcade run now legitimately leaves `mem-days` behind.
  `mem-career` absence remains the arcade-isolation invariant; `mem-days`
  presence is the habit working.

## v43 — freeze candidate: one door, six keys, one goal per night (16 Dec 2026)

- Ships the review fixes #1–#10 and the sparse-onboarding cuts of the 16 Dec
  freeze candidate (commit `d49becd`): one title door (`PLAY TODAY'S
  SERVICE`), one-goal briefs with the Kitchen Book holding the rest,
  night-gated in-service manual, five-number status strip, Petra's baked
  arcade line, voice on by default (97 clips), real 7 s / 12 s whisk hold,
  no-sear penalty, 1 s frame catch-up, pointer-lock guard on dining-room
  clicks. Also includes the owner's day streak (`habit.ts`), spoiler-free
  `SHARE —` line, arcade `RUN IT AGAIN` / `BEGIN THE NINE NIGHTS` receipt
  paths and season tour.
- Verified from the committed tree in the Daytona build (mm-build): `tsc -b`
  clean, vitest **372/372** (28 files), `vite build` green
  (`assets/index-CUmnLBA2.js`, `assets/index-BMeo_sOX.css`); bot step8 plus
  three full 150 s arcade runs (68 / 86 / 89 actions), zero console or page
  errors.
- Deployed from the repo root with `--no-build`, a fresh idempotency key and
  update notes ("One door, one goal per night"): release
  `d06f8029-5422-4792-862b-64b55cd24140`, deploy
  `915514b0-9ce0-4da9-b424-c18bef7f24e2`, **SUB-16408**, certified and
  auto-published 14:29 UTC (page shows Version 32.5). Allowance after:
  1 of 5 deploys used (4 left, resets 17 Dec 14:27 UTC), 1 of 5 submissions,
  1 of 10 playtests.
- Live smoke on the published build (logged-out Chromium, fresh profile, game
  frame `w8cjb2vi6wys.opengame.gg`):
  - `assets/index-CUmnLBA2.js` is the script served;
  - fresh title: promise line, `PLAY TODAY'S SERVICE`,
    `150 seconds · no save`, `Menu`, sponsor line, no day line;
  - Menu open: `TAKE THE PASS — NINE NIGHTS`, `NIGHT 1/9 · 5★ → LE MOSH ·
    10★ → MOSH & SON`, season line, hint, CONTROLS, VOICE ON, HOW IT WORKS
    (PREP), The brigade;
  - CONTROLS: HOUSE MANUAL with full key rows (1–9, click, F, S / B / X, I,
    E, M, T, H, K, D, R …);
  - arcade brief: `ARCADE SLICE — 150 SECONDS`, PETRA / DIMITRI / ANWAR,
    "Read the plate. Call it. Keep the brigade.", one `OPEN THE DOORS ↵`;
  - service: status strip NIGHT 2 · SERVED 0 · EGO 10 · CLOSES IN · WALKED 0;
    board SINKS, SAUCE, PASS, ROOM, SCREAM SPACE, VOICE ON U, BREAD G,
    NEXT N, COMP C; pointer-lock veil `CLICK TO TAKE THE PASS`;
  - zero console errors / exceptions.
- Not verified: audio by ear, a full arcade run to the receipt on the live
  build (the identical bundle reached the receipt in the sandbox bots), and
  the day-streak plaque on the live build.

## v44 — First Bite: taste the plate with the table (16 Dec 2026)

- Wave 1 of [first-bite-plan.md](first-bite-plan.md), commit `95e6e3f`: the
  First Bite taste card (hold `L` to savour up to +2.6 s, `?taste=0`
  take-back switch), D1 inspect preview (real `I` shows band, line, five axes
  and observations without spending the bite), D2 docket goals + goal pin,
  D3 staged inspector tell (3.5 s fuse, feed line + ticker), D4 signature
  aftertaste, D5 sound cells / stereo duet / hold-to-savour, D6 forgiveness
  audit in `docs/design.md`, E3 `frameQuality` hysteresis behind
  `?quality=hysteresis` (default ratchet unchanged), E4 `sources.json` +
  build receipt (`build-receipt.mjs`, `check:dist`, `check:sources`), E2
  measure scripts, E5 README rewrite. Wave 2 (v45: D7 station takeovers + E1
  replay film) not started.
- Verified from the committed tree in the Daytona build (mm-build): `tsc -b`
  clean, vitest **419/419** (34 files), `check:sources` 189/189 match, final
  build receipt `95e6e3f-27cea20abdc3` — **196 files / 44.65 MB**, entry
  `assets/index-CkBl5TwY.js`, CSS `index-DTNv3ut5.css`, three chunk
  `three-BKdLYMYl.js`; `check:dist` hash-for-hash pass.
- Bots on the clean `4180` preview (`/root/pw`, zero console / page errors):
  step5 exit 0 (64 actions, 21 dishes, 1★, streak ×14, FOOD 61, SERVICE 67);
  step5b exit 0 (83 actions, 26 dishes, 1★); step7 exit 0 (77 actions, 24
  dishes, 1★, streak ×11, inspector missed); step8-fast exit 0 (title → Menu
  → CONTROLS 21 rows → arcade brief → service → Night 1 brief → Kitchen Book
  → opening clicks at 0–46 s; NIGHT 1 · SERVED 2 · EGO 13 · WALKED 0;
  screenshot calls stripped for sandbox speed); taste-variant exit 0 (88
  actions, 28 dishes, 16 cards opened — 2 nectar / 1 delight / 12 fine /
  1 horror; first 3 are regular tables, the rest the inspector's table, exempt
  per plan §3 rule 4).
- Real-key `L` / `I` runs (step10-realkey, preview): take pass — invite
  "TABLE 11 · LAMB SAUCE (MISSING) · L taste it with them", real `L` opens a
  nectar card with the clock frozen 145→145, the card closes itself and the
  clock resumes; the second invite is ignored and expires; kill pass
  `?taste=0` — two served, never invited, no card, service keeps running;
  cold pass — cold plate (+40 s) opens band **fine** (quality 64, "Cold where
  it should be hot."), not horror (raw + cold is the horror case).
- E2 measurements: first-minute PASS (first-serve sim 5/5/5, second-serve
  9/9/10, 7 actions, take-Esc card 841 ms, hold-L extended card,
  `/root/qa/e2-first-minute.json`); cue check PASS after one clean rerun
  (nectar pans 0→−0.4 at 1184 ms → +0.4 at 2489 ms; horror +0.4 at 2403 ms →
  −0.4 at 3211 ms; fine −0.4 only, no voice; each band voice file once;
  duplicate mp3 none; one earlier flake noted); frame cost — card adds zero
  draws (447.8 vs 449.4) and zero long tasks (open p95 interval 1726.5 ms,
  closed 2690.2 ms under SwiftShader; the default 60-frame / p95 16.7 ms
  checks are unreachable under SwiftShader and are reported only — the
  real-GPU budget stays `docs/perf-frame-budget.md`); stills for all four
  bands at 0.5 / 2.6 / 4.8 s, reduced motion, 1280×720, and the D3 ticker
  line "Table 10 opens a notebook and studies the pass."
- Audio meter (local mac, ffmpeg ebur128): 101/101 files measured; all 8
  taste files pass (−19 LUFS ±0.4, peaks −3.5 to −1.5 dBTP); 15 pre-existing
  non-taste files sit outside ±0.8 LUFS (chatter-bravo, chatter-fire-two,
  chatter-flying, chef-adaeze call/demand/kept/lost, chef-carmen
  call/demand/kept/lost/nod, chef-kenji-demand, petra-bark-4, petra-bark-9,
  room-el-kala) — unchanged by v44. The sandbox has no ffmpeg, so LUFS is
  not measurable there.
- Deployed from the repo root with `--no-build` (dist synced from the sandbox
  final build, `RECEIPT.json` removed first; `opengame.json` is local-only).
  The first attempt with update notes "Taste the plate with the table" was
  refused before upload (`update_refused`, an `ice-server` heuristic finding
  on a relay string in `assets/index-CkBl5TwY.js`); retried with a fresh
  idempotency key and notes "First Bite: taste each plate with your guests,
  plus inspect preview, docket goals, staged inspector tell, sound duet and
  build receipt": release `a6631471-eac4-4805-b422-99ef412fd663`, deploy
  `e57ba53c-8345-485f-a9ca-f2a606fc3b35`, **SUB-16938**, certified
  `publish` and auto-published 17:53:56 UTC (the live player shows **Version
  32.6**). Allowance after: 2 of 5 deploys used (3 left, resets 17 Dec
  14:27 UTC), 2 of 5 submissions, 2 of 10 playtests.
- Live smoke on the published build (`live-v44-smoke.mjs`, logged-out
  Chromium, game frame `https://w8cjb2vi6wys.opengame.gg/`, real keys):
  - served script `./assets/index-CkBl5TwY.js`; title door and brief text as
    v43 (brief: `ARCADE SLICE — 150 SECONDS | PETRA | DIMITRI | ANWAR | Read
    the plate. Call it. Keep the brigade. | OPEN THE DOORS ↵`);
  - real `v` shows the ticker (first-person hides it by default);
  - real `i` with a plate at the pass (22.4 s): inspect preview opens, band
    HORROR, "It tastes tired. The sauce has given up.", 5 axes,
    observations "Pale skin, glassy flesh / The plate has gone cold / A
    hurried finish" (`live-v44-inspect-preview.png`);
  - real `l` on the invite "TABLE 13 · RED MULLET, CRYING · L taste it with
    them" (30.5 s): card `taste is-horror stage-after`, band HORROR; real
    Escape closes it (56.3 s) (`live-v44-taste-card.png`);
  - inspector tell seen live in the ticker: "Table 10 opens a notebook and
    studies the pass.";
  - zero console errors / page exceptions.
  - A first smoke run on the same build failed two script-side checks (an
    unset `opened.card` field and the ticker hidden by first-person all run);
    the script was fixed and rerun, the build unchanged.
- Live parity (`check-live-parity.mjs`, rewritten around the real embed
  path: the game origin returns the OpenGame 403 wrapper to a bare
  `index.html` fetch):
  - assets: 194/194 non-HTML receipt files fetched from the live host match
    sha256 + bytes, 0 mismatches / 0 fetch errors; `index.html` is rewritten
    by the host into its own shell (433,428 bytes vs 3,791 receipt bytes)
    and still loads the receipted entry `assets/index-CkBl5TwY.js`;
    `opengame.json` is local-only (404 on the host);
  - served (inside the opengame.io embed frame, 1440×852 DPR 1 — the frame's
    own viewport, matched by the local preview at the same size) vs local
    preview at title / brief / service; the host trailer poster dismissed by
    a real click, CSS animations/transitions disabled at capture on both
    sides, the `autoFocus` ring blurred on both sides, live clock cell masked:
    title HUD mean 0.173/255 with 31 px beyond ±2 (max 4, glyph antialiasing
    on "Spot the inspector. Keep the brigade."); brief HUD mean 0.231/255
    with 0 px beyond ±2 (max 2); service HUD mean 0.0044/255 with 49 px
    beyond ±2 (commis bar tips, 1–2 px of live sim timing) — all pass.
    Full-frame including the WebGL canvas differs (animated scene,
    SwiftShader), recorded not gated;
  - gate restated for this capture path: HUD pass = mean ≤ 0.3/255 and
    ≤ 0.01% of pixels beyond ±2, because page-vs-embed-frame capture adds ±1
    rounding across the image;
  - network: 45 requests from the game origin on the served side, 0
    duplicates; local preview 127 requests with 3 repeated portrait webps
    (the sandbox static server sends `Cache-Control: no-store`; not present
    on the live host); zero console / page errors both sides;
  - `/root/qa/e2-live-parity.json`: `LIVE_PARITY_PASS true`.
- Not verified: audio by ear; visuals structurally, not aesthetically; the
  SwiftShader 60 fps / p95 window; `tasteTally` on the production build
  (read in sandbox bots and the review receipt); the critic camera in arcade
  staging; `?taste=0` on the live iframe (verified on the preview only).

## v45 — Step into their hands (16 Dec 2026)

- Wave 2 of [first-bite-plan.md](first-bite-plan.md), commit `c87a892`
  (pushed to `main`; previous `5564bd9`): D7 Z1 station takeovers — catch /
  whisk / stay invites and beats, `TAKEOVER_OFFER_SECONDS` 2.5 s,
  `TAKEOVER_BEAT_SECONDS` 2.2 s, `TAKEOVER_CLOSE_GUARD_MS` 350 ms, anchors
  catch `[-2.65, 1.9, 0.85]` / whisk `[-0.9, 1.82, 0.75]` / stay
  `[2.65, 1.92, 0.9]`, quotes “Caught it.” / “I saw it split.” /
  “I'm staying.”, `stationCameras.ts`, FirstPerson camera override,
  `TakeoverVignette.tsx` + `.takeover` CSS, real `l` opens a takeover offer
  first and else the taste offer, `?takeover=0` take-back (the keepsake still
  resolves, never offered or opened), three baked ElevenLabs lines
  `voice/takeover-{petra,dimitri,anwar}.mp3` + manifest +
  `speakTakeover`; E1 host-stepped deterministic replay (`src/game/replay.ts`
  + tests, `film/replays/first-bite.json`, `scripts/replay-film.mjs` →
  `first-bite.snapshots.json` + one PNG per beat, golden-file test, DEV-only
  install in `App.tsx`, `KitchenScene.tsx` replay hold; `StationWarp.tsx`
  and `Speak` voice-stem path removed). Also 8 unit-test mock fixes
  (`speakTakeover: vi.fn()` in existing suites).
- Verified from the committed tree in the Daytona build (2-core / 2 GB
  sandbox, `BUILD_COMMIT=c87a892 BUILD_DIRTY=0`): `tsc -b` clean, vitest
  **433/433** (36 files), `check:sources` 192/192 match, final receipt
  `c87a892-46a085cb8c5b` — **199 files / 44.69 MB** (46,864,837 bytes),
  entry `assets/index-CdZ9vJS2.js`, CSS `index-c8ml85Ni.css`, three chunk
  `three-BKdLYMYl.js`; `check:dist` hash-for-hash pass; the three takeover
  mp3s are in the dist. (Receipt kept out of the deployed dist.)
- Takeover verification on the dev preview (`?capture=1`, replay-held
  service, real keys; scripts `/root/pw/takeover-stills.mjs`,
  `/root/pw/takeover-perf.mjs`; logs `/root/qa/takeover-stills.log`,
  `takeover-real.log`, `takeover-perf.log`):
  - staged, three kinds: catch — invite "PETRA · CAUGHT IT L take Petra's
    hands", beat eyebrow "PETRA'S HANDS · BEEF WELLINGTON", line “Caught
    it.”, sub "PETRA caught the split before the pass did. The plate is whole
    because of these hands.", hint "any key or click for the pass", medallion
    `/assets/recraft/cast-gilliam/petra-512.webp`, eye `[-2.65, 1.9, 0.85]`;
    whisk — "DIMITRI · SAVED THE SAUCE", "DIMITRI'S HANDS · LAMB SAUCE
    (MISSING)", “I saw it split.”, eye `[-0.9, 1.82, 0.75]`; stay — "ANWAR ·
    STAYED", "ANWAR'S HANDS", “I'm staying.”, eye `[2.65, 1.92, 0.9]`; each
    beat closes on its own timer, the pass rig is returned and can be
    re-passed, the card sits inside the 1280×720 viewport; stills
    `/root/qa/takeover-{catch,whisk,stay}-{invite,beat}.png`;
  - real keepsake path: station-2 Anwar `honored` with morale ≤ 12 fired
    the stay offer through the real tick path; real `l` opened
    `takeover is-stay` at `[2.65, 1.92, 0.9]`, its timer closed it, paused
    false after, eye returned `[0, 2.19, 4.03]`, Anwar `{honoredUsed: true,
    walkedOut: false, rescues: 1}` (`takeover-stay-real-{invite,beat}.png`);
  - `?takeover=0`: keepsake resolved (`honoredUsed: true`, `walkedOut:
    false`, `rescues: 1`), `inviteInDom: false`, `inviteEver: false`,
    `takeoverOffer: false`;
  - perf (replay-held arcade, 8 hand-ticked captured frames per window):
    pass view 482–483 draw calls (1.42M tris, eye `[0, 1.86, 3.27]`) → warp
    230 draw calls ×8, no new draws (1.50M tris, paused, phase service, eye
    at the anchor) → after 433 draw calls ×8 (1.98M tris, paused false, eye
    `[0, 1.74, 3.02]`); zero real errors (one known dev-only React
    `fetchPriority` warning from `HUD.tsx`); `PERF_PASS true`.
- Bots on the clean `4180` preview (static server on the final dist, zero
  console / page errors; logs `/root/qa/v45-step*.log`,
  `v45-taste-variant.log`): step5 exit 0 (64 actions, 21 dishes, 0★, FOOD
  54, SERVICE 67, "SILENT SERVICE", WALL_USED 247); step5b exit 0 (83
  actions, 26 dishes, 2★, streak ×26, FOOD 68, SERVICE 68, WALL_USED 152);
  step7 exit 0 (87 actions, 27 dishes, 2★, streak ×27, FOOD 68, SERVICE 67,
  review at 259 s wall); step8-fast exit 0 (title face → menu → N1 manual →
  arcade brief → service → Night 1 brief → Kitchen Book; NIGHT 1 SERVED 2
  EGO 13 WALKED 0; ERRORS []); taste-variant exit 0 (86 actions, 27 dishes,
  10 cards opened — 1 nectar / 9 fine; WALL_USED 329); real-key taste pass
  (`ONLY=take node step10-realkey.mjs`) exit 0, REALKEY_PASS true: invite
  "TABLE 11 · LAMB SAUCE (MISSING) L taste it with them" → card nectar
  opened at 13.5 s wall, clock frozen 146→146, card closed itself, clock
  resumed 146→145, second invite ignored and expired.
- Audio meter (local mac, ffmpeg ebur128; 104/104 files measured): 89 ok /
  15 FAIL — the same 15 pre-existing non-taste files as v44; the three new
  takeover voices pass: `takeover-anwar` −19.1 LUFS / −1.4 dBTP (13 KB),
  `takeover-dimitri` −19.0 / −1.4 (13 KB), `takeover-petra` −19.0 / −3.9
  (10 KB).
- Deployed from the repo root with `--no-build` (dist synced from the
  sandbox final build, `RECEIPT.json` removed; `opengame.json` local-only).
  First attempt, notes "Step into their hands", was refused before upload
  (`update_refused`: the `ice-server` heuristic finding on the relay name
  in `assets/index-CdZ9vJS2.js:4`, same class as v44; nothing uploaded).
  Retried once with a fresh idempotency key and notes "Step into their
  hands: station takeovers behind the pass, the restartable replay film,
  and the First Bite taste card with your guests": release
  `0dbde2d0-e7f6-4c99-8aaf-fd7e1b5fa2f1`, operation/deploy
  `21602a5d-746e-4399-84b6-fea8c56bab8f`, **SUB-17434**, certified
  `publish`, published 23:01:53 UTC; live page
  `https://opengame.io/g/9i7mjkmdx4` shows **Version 32.7**. Allowance
  after: playtests 3 of 10 (7 left, resets 17 Dec 14:28 UTC), submissions 3
  of 10, deploys 1 of 10 in the new day window (resets 17 Dec 22:59 UTC).
- Live smoke on the published build (`live-v45-smoke.mjs`, logged-out
  Chromium with SwiftShader flags, game frame
  `https://w8cjb2vi6wys.opengame.gg/`, real keys; log
  `/root/qa/live-v45-smoke.log`, JSON `/root/qa/live-v45-smoke.json`):
  - page Version 32.7; served script `./assets/index-CdZ9vJS2.js`; title
    "Spot the inspector. Keep the brigade. / PLAY TODAY'S SERVICE"; brief
    "ARCADE SLICE — 150 SECONDS | PETRA | DIMITRI | ANWAR | Read the plate.
    Call it. Keep the brigade. | OPEN THE DOORS ↵"; service ["NIGHT 2",
    "SERVED 0", "EGO 10", "CLOSES IN 2:28", "WALKED 0"];
  - real `l` with no offer is a no-op (`lNoOfferNoop true`); real `v` shows
    the ticker (`tickerShown true`); real `l` on the invite "TABLE 11 ·
    LAMB SAUCE (MISSING) L taste it with them" (first attempt, 7.7 s wall,
    SERVED 1) opened `taste is-nectar stage-lift`, band **NECTAR**; real
    Escape closed it (17.2 s wall); screenshot
    `/root/qa/live-v45-taste-card.png` shows the card "TABLE 11 · DIMITRI'S
    HAND / Lamb sauce (missing) / NECTAR" under the Version 32.7 header;
  - served bundle from the live host (200, 554,783 bytes) contains
    `takeover-invite is-`, `takeover-card`, the three
    `voice/takeover-*.mp3` paths and “I saw it split.”; the three voices
    served 200 `audio/mpeg` (ID3: petra 9,793 / dimitri 13,050 / anwar
    12,897 bytes); no takeover invite fired in the smoke run (not reachable
    in a first session without the keepsake);
  - zero console errors / page exceptions;
  - a first smoke run on the same build failed the taste-card checks only
    because the sandbox's slow headless frame (~1.2 s per key event) let the
    4 s offer expire before the `l` keydown landed, and the script did not
    retry; the build was unchanged; the script was hardened (SwiftShader
    flags, confirm `.taste` before recording an open, retry on the next
    invite, ticker after the card, `./` entry compare) and the rerun passed
    on the first invite.
- Live parity (`check-live-parity.mjs`, receipt `c87a892-46a085cb8c5b`):
  - assets: 197/197 non-HTML receipted files fetched from the live host
    match sha256 + bytes, 0 mismatches / 0 fetch errors; `index.html` is
    host-rewritten (433,428 bytes) and still loads the receipted entry;
    `opengame.json` local-only (404);
  - served vs local preview at 1440×852 DPR 1 (clock cell masked, CSS
    animations disabled, autoFocus blurred both sides): title HUD mean
    0.173/255, 31 px beyond ±2 (max 4); brief 0.231/255, 0 px (max 2);
    service mean 0.0015/255, 14 px beyond ±2 (0.0011%, max 143 — one
    commis-bar tip at bbox x161–166 y797–822) — all pass; full frame incl.
    canvas differs (animated scene, SwiftShader), recorded not gated;
  - network: 45 game-origin requests on the served side, 0 duplicates;
    local preview 127 requests with 3 repeated portrait webps (local
    `no-store` preview); zero console / page errors both sides;
  - first run failed the service HUD gate by 0.0001 point (123 px, 0.0101%,
    commis bar tips plus a hint digit; clock 5 s adrift because the live
    frame's clock reads were slow and the loop waited for an exact `2:29`);
    the harness clock-settle loop was changed to break at-or-past `2:29`
    (gate unchanged), rerun passed — `/root/qa/e2-live-parity.json`:
    `LIVE_PARITY_PASS true`.
- Not verified: audio by ear (takeover voices baked and meter-checked
  only); visuals structurally, not aesthetically (the three takeover beats
  were inspected as stills at their anchors, not watched in motion at
  speed); a takeover on the published build through the live iframe (the
  keepsake trigger needs a twice-praised station at low morale — staged and
  real keepsake paths verified on the dev preview; the live smoke confirms
  the takeover UI strings in the served bundle and the voices served);
  `?takeover=0` on the live iframe (verified on the preview only); the
  SwiftShader 60 fps / p95 window; real GPU.

## v32.8 — The Living Pass (18 Dec 2026)

- Source: `main` at `1763b8b`; the byte-verified build was produced before the
  final test-fixture-only commit and therefore carries receipt
  `fc9426b-491186966b81` (**197 files / 33.56 MB**, entry
  `assets/index-AnWFFvrK.js`). Feature chain: `VITE_LIVING_PASS=1`,
  `VITE_HATCH_RELAY=1`, `VITE_GROUPED_LOADS=1` (no signature-service flag).
  Seven unused duplicate character models were excluded from the competition
  package; all models used by the game remained present.
- Verified in Daytona before upload: **531/531** tests with the same feature
  chain, `tsc` clean, source/asset checks green, the downloaded candidate
  matched its receipt byte-for-byte, and OpenGame's local check passed with
  only inconclusive generated-model/networking heuristics. Real-input
  production playthroughs passed with zero browser errors: arcade served 27
  dishes and restarted cleanly; reduced motion completed its service path;
  residency clicked the lesson cards, finished Night 1, advanced to Night 2
  and restored that save after reload.
- Deployed from the repo root with `--no-build` after removing the local-only
  `dist/RECEIPT.json`; update title **The Living Pass**. Release
  `4e864c8f-f79a-40cb-bef6-ce718f6ccfd1`, operation/deploy
  `ef86bd0f-b65e-49ef-88ac-68a510590960`, **SUB-19746**, certified `publish`
  at 01:56:10 UTC and auto-published as **Version 32.8**. The jam entry kept
  Simulation & management, ElevenLabs, fal and Meshy. Server review returned
  no findings; the retained deploy finding is only the inconclusive Three.js
  r187 heuristic.
- Live smoke on the published iframe passed: title → briefing → service,
  Dimitri's sauce intervention, first plate served, waiter/dining room visible,
  pause/resume and cinematic fallback all worked with zero browser errors.
  Live asset integrity matched **195/195** served game assets; `opengame.json`
  and the receipt were not shipped.
- Rollback: Version 32.7/SUB-17434 remains the previous published release;
  its source is preserved locally as tag `jam/v45-32.7`.
- Not verified: real-GPU frame pacing, native pointer lock in a manual headed
  browser, and audio by ear. SwiftShader timing remains nonrepresentative.

## v32.9 — The Signature Service (18 Dec 2026)

- Source: `main` at `e4df77a`; the runtime is byte-identical to commit
  `a0def6f` (the intervening commit changed documentation only). Build receipt
  `a0def6f-1007532382c3` — **197 local files / 33.58 MB** including the local
  manifest, entry `assets/index-BHgiMm_9.js`. Feature chain:
  `VITE_LIVING_PASS=1`, `VITE_HATCH_RELAY=1`, `VITE_GROUPED_LOADS=1`,
  `VITE_SIGNATURE_SERVICE=1`. The unflagged control build contained none of the
  signature-service strings.
- Pre-deploy verification: **541/541** four-flag tests, `tsc` clean,
  `check:sources` 196/196, `check:dist` 197/197, save/miss signature probes,
  compact/reduced-motion visual probes and real-input arcade/reduced/career
  production playthroughs all passed with zero browser errors. The arcade
  production run served 26 dishes and restarted cleanly; the career run
  reached Night 2 and restored its save. `opengame check` passed **196** upload
  files / 35,210,518 bytes with only the established inconclusive relay-name
  and generated/dynamic-model-path heuristics.
- Deployed from the repo root with `--no-build` immediately after that exact
  build, with `dist/RECEIPT.json` removed first and a fresh idempotency key.
  Update title **The Signature Service**; notes: “Rescue a breaking sauce with
  a circular whisk stroke, then preview the first bite at the table it was
  cooked for. The served plate, guest reaction and kitchen return are part of
  one continuous service.” Release `6a223634-a5ca-49d4-9648-bed5bedeb0c9`,
  operation/deploy `baf25539-a979-4719-b0a6-99fb82b6d0f9`, archive
  35,238,554 bytes / 196 files, **SUB-21089**, certified `publish` at
  16:41:24 UTC and auto-published as **Version 32.9**. Review findings: none;
  the deploy retains only the inconclusive Three.js r187 engine heuristic.
  Jam entry retained: Simulation & management, ElevenLabs, fal and Meshy.
- Public page verified after publication: Version 32.9, jam status Entered,
  update text visible at `https://opengame.io/g/9i7mjkmdx4`.
- Live smoke on the published iframe (`live-pj-smoke.mjs`, logged-out Chromium
  with SwiftShader flags, real keys; evidence under
  `film/working-service/rc-a0def6f/live/`): served entry exactly
  `./assets/index-BHgiMm_9.js`; page Version 32.9; title → arcade briefing →
  service passed; real `l` with no offer was a no-op; first invite read
  “TABLE 11 · LAMB SAUCE (MISSING) · L preview the first bite”; real `l`
  opened `taste is-nectar stage-lift signature-bite`, band NECTAR, at 9.7 s;
  real Escape closed it at 16.2 s; real `v` showed the ticker; the bundle
  contained the signature copy/scene markers and not the legacy “taste it
  with them” copy; the three takeover voices served as audio/mpeg; zero
  console errors or page exceptions.
- Live parity (`check-live-parity.mjs`, receipt copy
  `film/working-service/rc-a0def6f/RECEIPT.json`): **195/195** non-HTML,
  non-manifest files fetched from the live host matched sha256 and bytes;
  `index.html` was host-rewritten but loaded the receipted entry;
  `opengame.json` correctly 404ed. HUD parity passed at title, briefing and
  service inside the real embed (title mean 0.173/255, brief 0.231/255,
  service 0.000268/255 with the live clock cell masked); full WebGL canvases
  differ as expected because the scene is animated/software-rendered. Network:
  48 game-origin requests, no duplicates; zero browser errors.
  `LIVE_PARITY_PASS true`.
- Rollback: Version 32.8/SUB-19746, release
  `4e864c8f-f79a-40cb-bef6-ce718f6ccfd1`.
- Not verified: real-GPU frame pacing, native pointer lock in a manual headed
  browser, continuous motion by eye at full speed and audio by ear. The live
  smoke is structural and still-frame evidence; SwiftShader timing is not a
  frame-rate measurement.

### Page media refresh — Signature Service media set (18 Dec 2026)

No game-code change; the runtime stays at Version 32.9/SUB-21089. The page
media was rebuilt because the pre-Living Pass trailer (11 Dec) no longer
represented the game and the gallery was empty (0/10 images, 1/4 videos).

- Capture: deterministic fake-clock harness `mm-capture-signature.mjs` in the
  Daytona sandbox (`mm-build`), headless Chromium/SwiftShader at 1280×720,
  deviceScaleFactor 1.5 → 1920×1080 JPEGs, one screenshot per pumped frame.
  The scripted playthrough: night-2 arcade, fire ticket 1 (lamb sauce
  missing) → split warning → walk the line (Q) → whisk rescue → plate ready
  (quality 88, smooth) → collect → inspect → serve → delivery → taste offer
  → first-bite preview opened with `L`, held 156 frames → closed → return.
  Zero console errors. Frames under `/root/signature-media-run/` in the
  sandbox; selects copied to `film/signature-media-final/`.
- Trailer: `film/signature-media-final/signature-service-trailer.mp4` —
  1920×1080, 30 fps, 501 frames, 16.7 s, h264/yuv420p + AAC 48 kHz stereo,
  15 MB. Assembled by `mm-assemble-signature.py` (concat conform of selected
  frame ranges, end-card hold, ASS captions, game-audio mix from
  `public/audio/`: metal intro, whisk, sear, bell, applause, nectar voice).
  Loudness-normalised to −14.2 LUFS integrated / −0.9 dBFS true peak after
  disabling `alimiter`'s auto-level (`level=0`), which had been boosting the
  master into clipping. Narrative: kitchen alive → sauce splitting → rescue
  → inspection → follow the plate → first bite → end card.
- Gallery: ten 1920×1080 JPEGs (0.2–0.4 MB each) covering the sauce split,
  whisk rescue, dining room, plate inspection, waiter crossing, first bite,
  table reaction, Dimitri watching, brigade wide and service at the pass.
  The original pick for slot 3 (an overhead plate frame with letterbox bars
  and mostly empty counter) was replaced with an over-the-waiter's-shoulder
  dining-room frame after visual review.
- Validation: `opengame media check` passed all 11 files locally before any
  upload. Images uploaded first (the empty gallery was the biggest certain
  win), all live within a minute; the trailer followed with `--trailer
  --wait`, state live on first review, no findings.
- Publication: `6f24e4e3-a58f-4efc-9ec2-42b64479c95f` promoted with
  `--main-trailer --hover 1.5-6 --poster 2.7 --cards` (hover covers the
  sauce-splitting close-up with its captions; the poster is Dimitri's
  close-up). The previous trailer `684e6eb8-4bcb-4b10-8bd9-e9dc768b141d`
  remains live as an ordinary trailer fallback at position 1. Image
  positions 1–10 in narrative order, each with title (≤40 chars) and
  description (≤280).
- Verified on the public page (logged-out headless Chromium in the sandbox,
  1440×900): hero showcase plays the new trailer with the chosen poster
  frame, the media strip carries both videos and all ten stills, page title
  and Version 32.9 unchanged. 29 media image elements / 2 video elements in
  DOM.
- Not verified: hover-preview playback in a headed browser, lightbox layout
  on mobile viewports, trailer audio by ear through the site player.

## 2026-12-18 — Media refresh part 2: three more gallery videos (32.9, no game change)

Same frozen build (Version 32.9 / SUB-21089). Filled the three remaining
video slots after removing the outdated original trailer
(`684e6eb8-4bcb-4b10-8bd9-e9dc768b141d`, pre-Living Pass footage) at the
user's direction. A survey of all 111 jam entries informed the design:
most entries ship one video; the strongest multi-video pattern is
trailer + uncut gameplay showcase + short moment loops. Median jam video
is 40 s; 53 entries have zero gallery images.

- Capture: one continuous 28.4 s deterministic service in the `mm-build`
  Daytona sandbox against the vite dev server (`window.__game` is
  dev-only by design — production builds never expose it, so static-serve
  captures cannot drive the harness). 30 fps fake-clock stepping,
  1920×1080. Run 1 was lost to a pause bug (Escape closes the taste
  vignette but also pauses the game without pointer lock); run 2 let the
  vignette auto-close at `TASTE_SECONDS`, the waiter landing registered
  (`delivery.arrivals`) and the capture ended cleanly. Events identical
  across runs (deterministic replay).
- The three videos, all cut from that single capture, 1920×1080 30 fps
  h264/AAC, two-pass loudnorm to ≈−14.5 LUFS / TP −1.5:
  - **One service, uncut** (28.4 s, position 1): the full plate — fire,
    split, circular whisk rescue, inspect, serve, waiter crossing,
    first-bite vignette, landing — HUD visible, no captions. Position 1
    straight after the trailer, hover 5.0–8.0 (the whisk), poster 5.0.
  - **The rescue, close** (7.0 s, position 12): the whisk rescue as a
    tight loop. Hover 1.0–4.0, poster 2.6.
  - **The first bite** (6.8 s, position 13): guest leans in, tastes,
    Dimitri watches. Hover 0.8–3.8, poster 1.8.
- **Server harshness review lesson**: uploads are checked for audio
  harshness *after the server levels loudness* (`review.audio_harsh`,
  refusal carries an evidence window in ms). Two iterations were refused
  before passing. Causes found by spectrogram: (1) near-digital-silence
  windows — the 16-bit noise floor reads as broadband noise once levelled,
  fixed by running a continuous musical bed from frame zero with no gaps;
  (2) noise-based sfx dominating the spectrum — `hiss` (looped sizzle)
  dropped entirely, `whisk` lowpassed at 3.4 kHz and lowered, music bed
  raised so tonal content always dominates. Music+voice-only mixes pass
  as-is. Refused items still occupy gallery slots and must be removed
  with `media rm`; killing an `add` mid-upload leaves a zombie "uploading"
  item that also holds a slot. Local `media check` does not include the
  harshness review.
- Final strip order: trailer, uncut, ten images, rescue, first-bite.
  All four video slots now filled; quota cost 5 of the 20 daily video
  checks (two refused iterations plus one zombie).
- Verified on the public page (logged-out headless Chromium): all four
  video titles and image titles in DOM, hero hover plays, strip ordered
  as designed.
- Local archive: `film/signature-media-uncut/` (53 MB, untracked):
  the three final mp4s.

## v32.9.1 — Service polish (18 Dec 2026)

- Source: `main` at `52ef924`, merged from PR #9. Build receipt
  `52ef924-ac16ffb16f52` — **197 local files / 33.59 MB** including the
  local manifest and receipt, entry `assets/index-D1YYQotq.js`. Feature
  chain: `VITE_LIVING_PASS=1`, `VITE_HATCH_RELAY=1`,
  `VITE_GROUPED_LOADS=1`, `VITE_SIGNATURE_SERVICE=1`.
- Ships: the compact warm illustrated review/PrepBook/live-HUD polish,
  baked Petra review-note playback, and the two low-risk trailer visual
  corrections (no disembodied saucepan hand; the first-bite lean pivots at
  the seated hip instead of travelling into the table). No navigation,
  delivery, sauce-timing, camera, or IK rewrite.
- Pre-deploy verification: **541/541** tests, `check:sources` 196/196,
  `check:dist` 197/197, save/miss signature probes, bite-visual probe, and
  the four-flag production build all passed. `opengame check` passed
  **196** upload files / 35,219,204 bytes with only the established
  inconclusive relay-name and generated/dynamic-model-path heuristics.
- Deployed from the repo root with `--no-build` immediately after that
  exact build, `dist/RECEIPT.json` removed first and fresh idempotency key
  `1B2AC32A-5BB2-4D6B-8EF3-34E4CDFF7014`. Update title **Service polish**.
  Release `422e9e98-486e-4c86-92fd-f9b75fb19938`, operation/deploy
  `be028b82-9ff8-41df-b4fc-c1b6a722ef92`, **SUB-21762**, certified
  `publish` at 23:44:08 UTC and auto-published as **Version 32.9.1**.
  Review findings: none; the deploy retains only the inconclusive Three.js
  r187 engine heuristic. Jam entry retained: Simulation & management,
  ElevenLabs, fal and Meshy.
- Public page verified after publication in logged-out headless Chromium:
  Version **32.9.1**, jam status Entered, update title and notes visible
  at `https://opengame.io/g/9i7mjkmdx4`. The embedded game requested
  `./assets/index-D1YYQotq.js`; fetching it inside the live frame returned
  200, 678,258 bytes, sha256
  `e1712b07d2a705be39afe75e603451bc44a43077cdd3da762e6057625829f060`,
  exactly matching the local build. The frame booted to the title screen
  with one canvas and `window.__booted`; the only console message was the
  expected headless-frame focus permissions-policy notice.
- Rollback: Version 32.9/SUB-21089, release
  `6a223634-a5ca-49d4-9648-bed5bedeb0c9`.
- Not verified: native pointer lock in a headed browser, real-GPU frame
  pacing, continuous motion by eye at full speed, and audio by ear.

## 2026-12-19 — Post-close media accuracy refresh (32.9.1, no game change)

Same frozen judged build (Version 32.9.1 / SUB-21762). No gameplay, deploy,
release or version change: this replaced gallery media that still showed the
two visual defects fixed before the jam close (the disembodied saucepan hand
and the first-bite lean travelling into the table). The jam rules expressly
allow post-close updates for players while judges play the build recorded at
the close; v32.9.1 was published about eight hours before that close, so the
replacement media represents the judged build rather than a post-deadline
gameplay change.

- Capture: repeated the deterministic 1920×1080/30 fps fake-clock capture
  pipeline on the `mm-build` Daytona sandbox with the exact fixed
  `PanWhisk`, `DiningRoom` and `BrigadeKitchen` sources hash-checked against
  local `main`. The continuous service run produced 851 frames / 28.37 s
  with zero console errors (sauce saved, one plate served, one waiter
  landing). The segmented trailer run produced 429 frames with zero console
  errors; the first-bite preview opened successfully and no forced close was
  needed.
- Replacement videos, all h264/AAC 1920×1080/30 fps and passed by the
  server content review on the first upload:
  - **The Signature Service** — `6f24e4e3` → `c914c073-a539-434f-8473-d3390b7f39ce`,
    16.7 s, trailer/main trailer/cards video retained, hover 1.5–6.0,
    poster 2.7. Measured −14.2 LUFS integrated / TP −1.2 dBFS, no silence
    events.
  - **One service, uncut** — `d8a0e374` → `5e77508a-cfad-4a80-9b8c-e893d7c2fea0`,
    28.4 s, hover 5.0–8.0, poster 5.0. Measured −14.5 LUFS / TP −1.5.
  - **The rescue, close** — `b3ac4ad2` → `565a7326-3e73-4235-970c-4c12588b24e9`,
    7.0 s, hover 1.0–4.0, poster 2.6. Measured −16.6 LUFS / TP −1.4.
  - **The first bite** — `ebe1c469` → `c31a0cc0-192f-41e9-8519-7474d54eb6ff`,
    6.8 s, hover 0.8–3.8, poster 1.8. Measured −15.5 LUFS / TP −1.5.
- Replacement stills, all exact 1920×1080 frames from the fixed continuous
  capture and all passed by the server review on the first upload:
  - The sauce is splitting: `04b0f049` → `8222e502-88ce-482f-9259-9db5418d2b91`
  - Save it with your own hands: `3a0c3956` → `5858b1ac-b222-448f-be8f-777d4e67676d`
  - The first bite: `59f3b1d1` → `b3c88e7e-dae6-4e0f-bebf-b5edc5ed0720`
  - The table reacts: `d9f5b15c` → `69e0bda8-2b39-46d6-9a87-ea657f7fe91e`
  - Dimitri watches: `eae80df8` → `481bb2e7-2c4a-4683-9c3b-42bd33ff0752`
- The previous masters remain locally as rollback archives in
  `film/signature-media-final/` and `film/signature-media-uncut/`; the fixed
  replacement masters, capture manifests and assembly metadata are in
  `film/signature-media-fixed/` (untracked, as before). The original trailer
  file hash exactly matched the removed server asset before replacement.
- Quota cost: 4 of 20 daily video checks and 5 of 60 daily image checks.
  No refusal or zombie upload in this pass. Titles, descriptions, trailer
  flags, cards-video selection, hover windows and poster times were restored;
  final strip order is trailer, uncut, the ten narrative stills, rescue,
  first-bite.
- Verified on the public page in a fresh logged-out headless Chromium
  session (`agent-browser`, no saved login): `Version 32.9.1` is present;
  the hero video is playing (`readyState` 4, 1920×1080) from
  `c914c073.../v1080.mp4` with the `poster-2700.jpg` poster; all nine new
  asset ID prefixes appear in the rendered DOM; 31 image elements and 2
  video elements are present; and the media tabs read in the intended order:
  banner, The Signature Service, One service uncut, the ten stills, The
  rescue close, The first bite.
- Not verified: hover-preview playback and trailer audio by ear through the
  site player, lightbox layout on mobile viewports, or judge-facing frozen
  presentation (the rules freeze the game build, not necessarily the public
  page media).

## v46 — A guided first shift (25 Dec 2026)

- Source: `main` at `826ec2a`, built from `git archive HEAD` in the
  `mm-build` Daytona sandbox with `BUILD_COMMIT=826ec2a BUILD_DIRTY=0`.
  Build receipt `826ec2a-dbc97d24114d` — 198 local files / 35,234,920 B,
  entry `assets/index-CNfk23xZ.js` (sha256
  `ca648428203a6ead6e0ad0d09c5a916b1ec8d10d06ab218abd1a897d6c9f024f`,
  687,253 B; CSS `index-CJa78MWr.css`). Feature chain: `VITE_LIVING_PASS=1`,
  `VITE_HATCH_RELAY=1`, `VITE_GROUPED_LOADS=1`, `VITE_SIGNATURE_SERVICE=1`.
- Ships: the response to the Anna playtest rejection. A three-card
  first-shift briefing (`.first-shift`, `introCopy.ts`) before a fresh
  device's first arcade service; a guided first plate in the daily arcade
  where the clock holds at 2:30 behind one Beef Wellington while the coach
  walks through call → fire at gold → collect → serve (deterministic gold
  88, then the 150 s run); speech sheets clamped to the camera safe frame
  (`bubbleClamp.ts`) and drawn over the room instead of clipping into
  walls or the screen edge; the reticle aim raycast scoped to
  interact-tagged subtrees (`interactPick.ts`); adaptive render-scale floor
  lowered to 0.5, a `renderProbe.ts` lite pass for software renderers and
  a master-bus limiter; pointer lock made opt-in with a `TAKE THE PASS`
  offer after the first serve; the boot fail-safe moved to
  `public/boot-guard.js` for the Anna CSP. No scoring, economy, camera or
  station logic change.
- Pre-deploy verification: `tsc -b` clean, 49 files / **558** tests pass,
  `check:dist` 198/198 against the receipt; the flagged preview QA run
  (`v47-guide.mjs` on `mm-build`) logged zero console errors — three
  cards, clock held 2:30, coach through the guide to serve (food 88), the
  `TAKE THE PASS` offer, the returning-device path and `?guide=1` force.
  `opengame check` passed **197** upload files / 35,230,403 bytes with
  only the two established inconclusive heuristics (relay-name
  `ice-server`, generated/dynamic model paths `missing-ref`).
- Deployed from the repo root with `--no-build` after that exact build and
  with `dist/RECEIPT.json` removed, idempotency key
  `0114C045-713B-4AD6-9BE1-94CEE312A7E5`, update title **A guided first
  shift**. Release `dde64d76-5d00-428e-b715-e70e6674dbdd`,
  operation/deploy `875c451d-a30f-40b7-b1ce-f006b0acbfda`,
  **SUB-50927**, certified `publish` at 15:11:12 UTC and auto-published as
  **Version 32.10**. Review findings: none; the deploy keeps only the
  inconclusive Three.js r187 engine heuristic. The server kept the website
  description (`keptFields: ["description"]`, metadata revision 9) —
  `opengame pull` re-syncs the local manifest.
- Public page verified after publication in logged-out headless Chromium
  on `mm-build`: Version **32.10** and the update title on
  `https://opengame.io/g/9i7mjkmdx4`; the embedded frame loads
  `./assets/index-CNfk23xZ.js` and `./boot-guard.js`; fetching the entry
  inside the live frame returned 200, 687,253 bytes, sha256
  `ca648428…6c9f024f`, exactly matching the local build, with zero console
  or page errors. The host page's `.og-poster` overlay ("Play now") covers
  the frame until its own Play now is clicked. After that, real mouse
  clicks and keys inside the frame went title → all three briefing cards →
  service with the coach line `FIRST ORDER · THE CLOCK WAITS`, clock held
  at 2:30 → key 1 call (`ON THE FIRE`) → golden window (`GOLD — click the
  docket to FIRE it now`) → F fire → S serve: served 1, quality 88, clock
  running 2:29, `TAKE THE PASS` offer showing, next ticket Lamb sauce
  (missing). Screenshots: `live-v46-card1.png`, `live-v46-guide.png`,
  `live-v46-served.png` in `/root/qa` on the sandbox.
- Quota after: 4 of 5 daily deploys left (resets 26 Dec 15:10 UTC), 9 of
  10 playtests, 4 of 5 submissions.
- Rollback: Version 32.9.1 / SUB-21762, release
  `422e9e98-486e-4c86-92fd-f9b75fb19938`.
- Not verified: real-GPU frame pacing, pointer lock by hand in a headed
  browser, and audio by ear (the preview QA ran under SwiftShader only, so
  its fps is not evidence).
