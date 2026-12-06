# Playtest — Nov 29, 2026

The first playtest run on instrumentation instead of vibes: a headless player
drives the real store through all nine nights at human input rates, and the
numbers are compared across skill profiles. Scripts were scratch-only and are
not in the tree; every finding below is reproducible from the store's public
actions.

## How it was played

A bot issues one action per `latency` seconds and chooses among the actions a
player has: `plateToPass`, `firePlate` (inside the sear window — last 25% of
the cook), `collectPlate`, `setInspecting`, `turnPlate`,
`acknowledgeOpeningDefect`, `judge`, plus the recovery verbs `smotherFire`,
`whisk`, `shooRunner`, `sendBread`, `compTable`. Three profiles:

- **first-timer** — 0.5 s per input, inspects half the plates, calls one plate
  in five wrong, never touches the recovery verbs.
- **competent** — 0.35 s, inspects 60%, one in ten wrong, no recovery verbs.
- **expert** — 0.3 s, inspects everything, runs the full toolbox.

## What the first run found

1. **The five-star scale was dead.** Every profile — including flawless play
   at 0.2 s per input, 43 covers, zero misses — scored *exactly* three stars,
   every night. Hospitality was pinned at 69–70 against a 75 bar, and average
   food quality topped out at 83–84 against an 85 bar. Two of five stars could
   not be earned, so the review card could never say anything new.
2. **The late nights outran human hands.** Served covers fell 36 → 12 across
   the run, misses climbed to 7, and the last four nights paid zero stars — a
   spiral with no recovery.
3. **Money stopped mattering.** £120 became £8,600 across a run where the
   player was *failing*, because revenue (covers × venue price) was charged
   against a flat £90 wage bill and nothing else.
4. **A save without a brigade silently killed every night.** A career loaded
   with an empty `cooks` array ended its first service on the first tick:
   `[].every(...)` is `true`, so `allOut` fired and the review card appeared at
   `serviceTime 0.1` with zero covers. Night 1 masked it (the authored opening
   short-circuits the tick), so the bug appeared as "night 2 is broken".

## What was changed

| Fix | Where |
|---|---|
| Food star bar 85 → **82**; service star bar 75 → **72** | `serviceScore.ts` |
| Bread (+5) and champagne (+8) now score the table they were sent to, capped +10 | `state.ts` (`lookedAfter`) |
| A walkout buys 22 s of slack from the printer; a ×6 streak leans it in | `state.ts` (`drownTil`) |
| Rail dockets count half toward station load — queuing is pressure, not drowning | `state.ts` |
| Better pans now add +4 quality per level instead of raising a floor nobody touches | `state.ts` |
| The defect readout is what inspection buys (it was printed for free) | `HUD.tsx` |
| Rent (£10 × venue price) and food (28% of cover revenue) in the night's accounts | `serviceReview.ts`, `state.ts` |
| Empty brigade self-heals at the doors and on load; `allOut` can't fire on an empty roster | `state.ts` |
| `K` smothers a fire without the mouse; first-person shows the 1–9 rail keys | `HUD.tsx`, `ui.css` |
| Refused verbs say why instead of swallowing the key (86, fire, champagne) | `state.ts` |

## After

| Profile | Stars per night | Total | Cash | Verdict |
|---|---|---|---|---|
| first-timer | 3 4 3 1 0 0 0 0 0 | 11★ | £64 | survives to the graduation, loses the residency |
| competent | 4 4 3 3 3 3 3 3 3 | 29★ | £2,099 | wins comfortably |
| expert | 5 5 5 5 5 5 5 5 5 | 45★ | £3,018 | perfect run, still not rich |

The score now answers the question the player is asking — *did I get better?*
— and money tracks skill instead of congratulating everyone.
