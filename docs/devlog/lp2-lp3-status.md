# Living-pass progress — LP2 (watch the pan) and LP3 (the plate has a destination)

Checkpoint after LP0. Plan: `docs/living-pass-plan.md`. Commits on main:
`2a78445` (LP2.1), `5b15e20` (LP3 contract), `4887c83` (LP2.3),
`5d3b9ef` (LP2.2), `c3b3f7d` (LP3 identity).

## LP2 — watch the pan, not the clock

- **sauceCue.ts (pure selector):** `selectSauceCue()` answers which pot is in
  trouble, keyed by ticket AND station — live interrupt's plating ticket first
  (warn window → split), then a resolved split/saved outcome on a live ticket,
  then a retained stamp (`lastSauceCue`, transient, never persisted) that
  survives the ticket's removal for 4 s. Hero binds only to Night 2's
  first-sauce lesson at the regulars' actual table. `splitLevel()` maps the
  cue to 0..1 surface breakage. `ticketId` added to whisk-intervention and
  rescue events where absent.
- **SauceSurface.tsx:** the hero pot's disc gains a `uSplit` uniform — oil
  islands break the edge ring as the window closes; saved rejoins the pool.
  Station-keyed (`cueAtStation`), so another station's split never animates
  Dimitri's pot. Reduced motion = static contrasting pattern, no solver, no
  GPU read-back.
- **actionGuard.ts (shared guard):** HUD's `M` and the raycast pan click now
  resolve through `resolveSauceAction()` — held split → `correctPlate` with M
  priority; live plating interrupt → `whisk` immediately; running correction
  owns the hands and advertises nothing. Tests cover last-valid-tick, expiry,
  early fire, cross-station attribution.
- **LP2 pass (comparison):** a replay test runs living-pass-save vs
  living-pass-miss with identical inputs and asserts only the sauce branch
  differs: intervention event present/absent, 88/smooth vs 70/split,
  `lastSauceOutcome` saved vs split, `lastSauceHelp` set only on the save.
- Already in place and verified: plated presentation resolves from
  `DishCondition` in FoodModel (never a second quality roll); PlateCorrection
  is wired in world and first-person hands.

## LP3 — the plate has a destination

- **delivery.ts (pure contract):** `ServedPlate`/`Dispatch` records, one
  producer for single serve / `runTable(true)` / bread; fresh value copy at
  judgment with the resolved condition; plate marks derived from IDs
  (`markSeedFor`, never gameplay RNG); recipient resolved from `guests` at
  dispatch; `toLastDelivery()` keeps the legacy projection.
- **Service-local FIFO** (`createDeliveryQueue`): latches the active payload
  until set-down, splits loads >4 into linked trips sharing one course id,
  `clear()` only on service reset/exit/reload.
- **sampleTrip()**: pickup → lift → carry → door → place → release → return,
  distance-matched gait over authored waypoints with quadratic turn arcs,
  reserved hatch crossing slots, loud `missingSocket` for tables without an
  honest landing. Tests: wrong recipient / stale trip / missing socket /
  mismatched arrival fail; a busy seeded service drains with every plate
  delivered exactly once.
- **state.ts:** all three serve paths build their record through the one
  producer; transient `lastDispatch` cleared wherever `lastDelivery` is.
- **CommisRunner keys on dispatch ids** with a queued-id FIFO — a newer
  serve or the bread basket can no longer replace an in-flight trip's visible
  payload; the carried plates render from the active trip's dispatch.

## Verified

- 475/475 vitest (40 files), `tsc -b` clean, film pipeline goldens match
  on re-run (sandbox). The only page error in film logs is a pre-existing
  React `fetchPriority` warning on an HUD img.

## Status at `08b8baa`+ (LP2.4 + rescuer distinction)

LP0 complete; LP2's selector/surface/guard and LP3's contract/identity are in
and verified (475/475 vitest, tsc clean, goldens match). The plan's remaining
work is asset production and human passes, detailed below — see
"Still open".

## Still open (honest list)

- LP2.4 is in: pointer steering of the whisk within the pool during a committed
  correction (`whiskSteer.ts`, shared food-space anchors, rim-clamped,
  release/lost-capture returns to the authored stroke).
- LP3 scene work: at-the-table set-down/reaction from the dispatch, the
  clock-free `L` preview. The next-morning memory beat is in at line level
  (`beats.ts` now distinguishes player-saved from self-rescued via
  `lastSauceHelp`); the physical spoon-offer performance is animation work.
- LP1 art passes (sculpted head, authored clips audition) and LP4-5
  (brigade performances, consequences) — asset production + human sign-off.
- Real-time clips with sound and human sign-off need a recording/human pass;
  the headless harness produces stills + state goldens only.
