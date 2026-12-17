# LP0 status — the stage and the evidence (living-pass plan)

Checkpoint after the LP0 work packet. Baseline plan: `docs/living-pass-plan.md`
(LP0 "Lock the stage and the evidence"). Commits: `380a588` (clock), `46cb5fc`
(frame rate + scenes), and the layout commit on top of it.

## Replay clock — resolved

- `src/game/replay.ts`: replay feeds real frame deltas through the same
  `advanceSimulation` accumulator the live loop uses; both paths tick at
  `SIM_STEP` (0.1 s) with inputs applied at tick boundaries.
- `createReplayPlayer(store, scene, hz = 60)`: input sampling cadence is
  configurable; the sim still steps at `SIM_STEP`, so 30/60/120 Hz agree on
  tick boundaries. Test: same first-bite scene at 30/60/120 Hz produces
  identical snapshots.
- Snapshots now carry ticket id/dish/state/sauce/sauceState, the first-sauce
  `sauceOutcome` (saved/split/remade + lesson), and delivery
  id/table/recipient/plate conditions — the plan's "identity, not just
  score".
- Scenes with a night start reseed the store RNG from `scene.seed`, so a
  replay is reproducible even though `resetCareer` leaves `Math.random`.

## Scenes — living-pass-save / living-pass-miss

- `film/replays/living-pass-save.json`: Night 2 lamb fired, whisk at t=3
  (inside the 7 s window) → outcome `saved`, plate 88/smooth, served to the
  regulars' table 13, taste nectar.
- `film/replays/living-pass-miss.json`: no rescue; the window expires
  (~7.1 s) → outcome `split`, plate 70/split, served broken.
  (First authoring pressed `m` at t=0.2, which whisks and *saves* — the
  scene was re-authored with a no-op marker key so the miss branch is real.)
- Goldens regenerated through the real film pipeline (Vite + Playwright) and
  locked by golden tests in `src/game/replay.test.ts`; a branch test asserts
  save vs miss diverge on `sauceOutcome` and the served plate's sauce. Stills
  are gitignored by repo convention; snapshots are the committed evidence.

## The floor — `src/scene/restaurantLayout.ts`

One module now owns the named world transforms (metres, Y up), deriving from
`artDirection.ts` (`STATION_X` / `LINE_SHIFT` / `PASS_Z`) and resolving the
`line` group's parent transform once: `COOK_Z`, `LINE_PLATE_Z`, station anchors,
pass counter/rail/printer z, `PASS_EYE`, `PASS_CAM` / `INSPECT_CAM` /
`OPENING_FOCUS`, stance views, dining-room seat anchors + waiter lane, runner
lanes (commis/porter), hatch z, and the clearance envelopes.

Consumers moved onto it: `cameraDirector.ts` (its duplicate `STATION_X` is
gone), `FirstPerson.tsx`, `stationCameras.ts`, `DiningRoom.tsx` (seats, waiter
lane), `CommisRunner.tsx` / `PorterRunner.tsx` (pickup/standby/exit/lanes),
`KitchenScene.tsx` (cook x literals).

**Sauce stance fix:** the stance used to look at `[-3.6, 1.1, 0.1]` — the
left station. It now frames the centre cook (Dimitri, station 1) at
`[0, 1.25, COOK_Z]`, matching the whisk takeover camera. Pinned by
`restaurantLayout.test.ts` and confirmed on film: at 1280x720 the centre
station projects to screen centre (640, 339) and `pick` there hits Dimitri's
rig (`runtime-dimitri-workspace` / PortraitSocket).

## Clearances and probes

- `restaurantLayout.test.ts` sweeps the carry envelope (0.45 m) and seat
  envelope (0.62 m) against every seat anchor in both travel directions, and
  the runner lanes against the line/pass/hatch, requiring the documented
  0.10 m margin. Waiter lane keeps 0.14 m to the dado rail and ~0.6 m to the
  deepest guest lean (the measured numbers from the DiningRoom bounds probe).
- `scripts/probe-layout.mjs` projects the named anchors through the live
  camera at 1280x720 and 1600x900 (Playwright): all anchors inside the frustum,
  no occlusion surprises; `pick` at each anchor's pixel names the expected
  object. Run in the sandbox: `REPLAY_ROOT=/root/mm node probe-layout.mjs`.

## Verified

- 441/441 vitest (37 files), `tsc -b` clean, in the mm-build sandbox.
- Film pipeline re-run without `--update`: all three goldens match.

## Still open (honest list)

- Real-time clips with sound and the muted HUD-off comprehension cut are not
  producible in the headless harness (`--mp4` is the unimplemented stretch);
  they need a human recording pass. First-person-view stills likewise.
- Human sign-off (the plan's five questions) is a human pass.
- LP1+ (Dimitri's readable performance, LP2 sauce readability, LP3 delivery
  contract) are untouched, per the plan's ordering.
