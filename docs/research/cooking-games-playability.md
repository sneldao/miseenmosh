# Cooking-game playability teardown — what to take before the 18 Dec freeze

Researched 13 Dec 2026 in three parallel threads (classic arcade lineage, modern
management sims, narrative + retention), then audited against this repo so the
list below is gaps, not duplicates. Jam judging is creativity / depth / fun /
performance / visual fidelity; adds must be cheap and cannot destabilise the
build inside ~3 days.

## What the field does (condensed)

**Classic lineage**

| Game | Tension device | Pacing lever | Failure cost |
|---|---|---|---|
| Overcooked 1–2 | more tasks than workers; disruptions | order volume + star gates | none — timer + score ([deep dive](https://www.gamedeveloper.com/design/game-design-deep-dive-building-truly-cooperative-play-in-i-overcooked-i-)) |
| Cook, Serve, Delicious | rush spikes over chores; ticket borders blue→yellow→red | day structure, menu management | lost money, no run end |
| Diner Dash | draining hearts at many tables; same-verb chain bonus | customer mix + quota | guest leaves, star shortfall |
| Papa's Gamerias | four accuracy axes, "Perfect!" only at 100% | day lists, rank-gated ingredients | smaller tip, star demotion |
| Cooking Fever | happiness bar + level timer | 40 levels, tuned star thresholds | replay, fewer stars ([source](https://gamedesign.consulting/introducing-challenge-to-casual-games-cooking-fever/)) |
| Cooking Mama | judged micro-steps summed to one grade | recipe length | medal grade only |

**Modern management**

| Game | Structure | Meta lever | Transferable |
|---|---|---|---|
| PlateUp! | 15 days; 1-of-2 card after each day, each also raises difficulty | franchise banks cards | draft that is also a nerf |
| Dave the Diver | dive → bar; covers set by Cooksta rank | rank raises covers you must feed | finite servings (waste vs sellout) |
| Automachef | contracts with **3 objectives of rising strictness** | components | tiered goals per level |
| Kitchen Rush | 4 × 4-minute rounds | prestige buys next-round perks | **payroll at close**; action-as-timer |
| Battle Chef Brigade | hunt → cook → **published rubric** judges | bracket | judges state criteria before you plate |
| Chef Life | day campaign, menu/price/staff | stars, equipment | price vs plate cost |

**Narrative + retention**

- Venba models "the thought process of the cook": half-legible recipes, the
  plate is the answer key ([GUR](https://gamesuserresearch.com/venba-playtesting-a-hit-narrative-cooking-game/)).
- Good Pizza, Great Pizza: order fragments + tics ("no sauce. Ever.") carry
  character in three words ([GD](https://www.gamedeveloper.com/design/good-pizza-great-pizza-would-not-exist-if-not-for-costco)).
- A Taste of the Past: fail-safe minigames — a wrong ingredient simply cannot
  be placed ([NookGaming](https://www.nookgaming.com/a-taste-of-the-past-review/)).
- Streak UX: grace windows, decay instead of reset, milestones at 7/30/50,
  encouraging copy ([Smashing](https://www.smashingmagazine.com/2026/02/designing-streak-system-ux-psychology/)).
- Wordle discipline: date-seeded, self-terminating in ~2 min, spoiler-free
  share ([essay](https://www.dailyunfold.com/blog/daily-habit-design), [GD](https://www.gamedeveloper.com/design/the-rise-of-once-a-day-games-lessons-learned-from-wordle-s-legacy)).

## The audit — what we already answer

| Proposed by research | Status in this build |
|---|---|
| Chain the verdict verb, soft break | **Have**: streak with ×3 clap, ×5 hum, ×10/15/20 ceremonies, house-best beat, room-stop jackpot; break = complaints+1, streak→0 (`src/game/state.ts:6394-6482`) |
| Discrete patience states, not countdowns | **Have**: ticket `aging`/`dying` classes over a 55 s TTL (`src/hud/HUD.tsx:448`) |
| No hard fail; score is the only loss | **Have**: every service completes; walkouts and misses cost stars, not the run |
| Judges state criteria (BCB) | **Have, partly**: season teaser prints per-chef exam lines (`EXAM_LINE`, `HUD.tsx:1828`) and the live call card restates the rule (`HUD.tsx:1861+`) |
| Date-seeded daily + board | **Have**: UTC `dailyKey`, `daily_stars` board (`state.ts:5032`) |
| Exam win changes later nights | **Partly**: kept/missed → ego ±5, decor unlock, seasonLog (`state.ts:4773-4788`); no mechanical buff |
| Shareable receipt | **Have**: receipt text card + COPY REVIEW (`src/game/receipt.ts`) |

So: don't build a combo system, patience bars, fail-state removal, exam
rubrics, or a daily seed. They exist.

## Ranked gaps (impact × jam-fit ÷ ≤3-day cost)

### 1. The day streak with a grace window (small, retention) — recommended
Only the *in-service* streak exists; there is no multi-day habit and the
title never says "you were here yesterday". Wordle-lineage evidence says a
date-seeded daily plus a forgiving streak is the cheapest return hook.
Build: its own localStorage key (never `mem-career` — the arcade must not
write a save), UTC day key already exists; 3 h grace before a day counts as
missed; decay to 0 only after 2 missed days; plaque feed at 7 (brass plate
on the pass wall copy), title line "DAY 6 — KEEP IT". Covers both arcade and
residency. ~0.5–1 day, low risk, testable pure functions.
**Shipped 14 Dec 2026** (v42, SUB-12623): `src/game/habit.ts`, title
`.title-days`, day claimed through the grace day only.

### 2. Three-tier night goals — PASS / GOOD / GOLD (small, depth legibility)
Automachef's ladder applied to data we already score. Before the doors open,
the brief prints tonight's three thresholds (e.g. stars, covers with zero
walkouts, inspector clocked); the receipt stamps which tier landed. Nothing
new is simulated; judges see goals, players get a target. ~1 day, low risk.
**Cut from the Dec 17 freeze** (review, 16 Dec 2026): the receipt is still
being compressed and the jam window is too short to add pre-service rules
and a receipt stamp safely. Carry the idea to Z-Axis rather than rushing it.

### 3. The smeared docket (medium, creativity + story) — the ambitious one
Venba's "half-legible recipe" made interactive: late in the service one
docket prints half-smeared; the dish must be inferred from a bark heard
earlier in the night (a regular's tic, the visiting chef's demand, the
inspector's order). Correct dish = bonus and a named moment; wrong = one
complaint, never a catastrophe; SMASH clears it for the usual price, so it
can never soft-lock (A Taste of the Past's fail-safe rule). Biggest
creativity payoff on the list; ~1.5–2 days with tests; the only candidate
with real state risk, so it lands last and, if the week is short, as a
one-night flag rather than everywhere.
**Cut from the Dec 17 freeze** (review, 16 Dec 2026): the state risk is real
and a part-printed docket would need its own onboarding and a new test pass.
Carry to Z-Axis; do not flag it on this build.

### 4. Payday at close (medium, management track)
Wages are currently auto-deducted in the ledger (`state.ts:2639`). Kitchen
Rush's lesson: the moment wages leave the till is a decision. A morning card
after every third night: pay in full (morale +) or defer half (cash now,
morale −, one walkout risk). Reuses the feud-card UI. ~1 day plus tuning;
only if the sim-track story wants a second management verb.

### 5. The spoiler-free share line (small, fun/return)
One 2–3 line emoji block prepended to the copied receipt: date, stars,
inspector, streak, no dish names. Wordle's share works because it spoils
nothing. ~0.5 day, pure function, tests.
**Shipped 14 Dec 2026** (v42, SUB-12623): `shareLine()` leads the clipboard
receipt; stars, date, service streak, day streak, link.

### 6. Inspector continuity (small, optional)
Papa's recurring critic (Jojo) buffs tips for days after a correct call. We
have press headlines but the inspector is anonymous per night. Fold into
#2's gold tier as a named plaque rather than building a new system.

## What not to do before freeze

- Menu/station-assignment layer, finite servings, 7-slot loadouts: real
  designs, but they touch the core economy — Season-2 scale, not this week.
- Action-as-timer cooks, rival cook-off mode: bigger than the window.
- Any new 3D asset work in gameplay paths: performance criterion judge is
  watching frame time; these five are all DOM/data.

## Suggested schedule (freeze candidate 17 Dec, no deploys 18 Dec)

1. Day 14: #1 + #5 in one deploy (habit + share, both pure-function heavy).
2. Day 15: #2 goals, one deploy; verify on the live iframe.
3. Day 16: #3 smeared docket behind a single night flag + tests; deploy if
   green, otherwise hold for Season 2.
4. Day 17: QA only; freeze the candidate. #4/#6 ride Season 2.

## Sources

Per-game citations are inline above; each claim was cross-checked across at
least two sources where the thread could, and anything single-sourced is
marked unverified in the thread notes: Overcooked postmortem and CSD ticket
states (community-documented), Papa's jojo/star structure (Fandom + Steam
guides), Cooking Fever thresholds (design write-up), PlateUp cards (wiki),
Kitchen Rush (review), BCB rubric (community rubric + GD article), Venba
(GUR playtest interview), GPGP (GD interview), A Taste of the Past (review),
CrazyGames leaderboard SDK docs, streak UX (Smashing), Wordle lineage (GD
essay + daily-design essay). Unverified and excluded from ranking: Dave's
exact Cooksta cover counts, Chef Life's 33-day figure, Cooking Fever event
specifics.
