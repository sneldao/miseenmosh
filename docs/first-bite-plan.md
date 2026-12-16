# The First Bite and the final pass — freeze integration plan (v44 / v45)

Written 16 Dec 2026, for the 17 Dec freeze build. Status: **Wave 1 built as
v44 (commit 95e6e3f, live as SUB-16938, Version 32.6); Wave 2 built as v45
(commit c87a892, live as SUB-17434, Version 32.7).**
Parts I–II (§1–§11) are the First Bite itself, the one new emotional beat
going into the freeze candidate after v43 (live as SUB-16408, Version 32.5).
Part III (§12–§17) is the rest of the Gusteau's ("A Pinch of Paris") gold,
folded into the same final pass at the owner's direction: inspect preview,
stated docket requirements, staged attention tell, unscored signature,
sound duet, Z1 station takeovers, declarative replay film, measurement,
adaptive hysteresis, asset integrity and a judge-facing README.

The centre is still one idea:

> **When a plate lands, you may taste it with the table.** One press, five
> seconds, the world held still — and the dish is either wonderful or a
> disaster, in words, in flavour, in the cook's eyes.

Everything in Part I serves that one beat. Part III (§12–§17) maps the
remaining Gusteau's details onto Mise en Mosh and schedules them into two
waves: **v44** (the bite plus every self-contained addition that does not
touch the 3D camera) and **v45** (Z1 station takeovers and the declarative
replay film), both inside the freeze window if green. The hard limits in
[roadmap.md](roadmap.md) still hold (offline, desktop mouse + keyboard,
first frame < 30 s, no sign-in, no new 3D draws).

---

## 1. Why this is the hook, the lever and the quality

The played feedback said the game is hard to enter and has no emotional
centre. The cuts in v43 removed surface; this adds a reason to serve one
more plate. One feature, three jobs:

- **Hook.** The first served plate of a service offers a 5-second tasting
  card: the only moment of pure hospitality in the game. It is a frame worth
  screenshotting and a 10-second clip for the next video ("for five seconds,
  you are at the table").
- **Lever.** The card tells you *why* a plate is 36 or 88 in the only terms
  a cook has: five flavour axes and one honest defect note ("Raw at the
  centre", "Oil and butter are no longer speaking"). It teaches the craft
  with no manual line, and it steers the next plate: a horrendous bite is
  diagnostic, never a random punishment. It offers each dish once per
  service, so a new dish is always taught there first.
- **Quality.** It concentrates the game's art direction — lino food palette,
  the review's Iowan/Palatino display serif, the cooks' portraits, the room
  voices already baked into `public/voice/` — into one letterboxed frame.
  And it touches no scoring, no RNG, no economy: a lens, not a new rule.

### What Gusteau's taught, mapped

| Gusteau's | What we take | What we leave |
| --- | --- | --- |
| 5.41 s non-destructive taste preview | A paused 5.4 s vignette (`TASTE_SECONDS`); the sim is frozen while it plays | The 3D mouth animation — ours is a DOM card over the live dining room |
| First taste amplified (1 vs 0.29 after ~15 s) | Invite once per dish per service, first plate from the pass only | Decay timers — zero timers, service clock only |
| Five flavour axes (bright/fruit/rich/sharp/garden) | `salt · butter · acid · fire · garden`, derived from the dish's profile and its `DishCondition` | Separate recipe simulation |
| Loose matching, commitment memory (`trip.check`) | The plate the sim already judged is the plate tasted; the card quotes that verdict, never re-rolls | New delivery rules |
| 3-note D-minor cells, verified by offline dB assertions | Three new synth stings + 8 baked voice takes; `scripts/check-audio-mix.mjs` must pass | — |
| Forgiveness envelopes (ready delay, cancel release) | 4.0 s offer window; any key skips the card after 0.5 s; auto-close at 5.4 s; ignoring costs nothing | — |
| Playwright `freeze` / `sample` / `still` capture hooks | The same: `?capture=1` staged still, real-key bot path otherwise | — |
| Adaptive quality, pixel-diff web check, packaging | Already covered by our perf/web checks — this feature adds zero GPU cost (DOM only) | — |

---

## 2. The experience, beat by beat

### 2.1 The offer (service runs on)

When a single plate is served (not a batch run-table), a small invitation
appears bottom-centre, above the action dock and clear of the stamp:

```
       TABLE 4 · BEEF WELLINGTON
   [L]  taste it with them          ────────────────
```

- A 1px hairline under the prompt drains over the 4.0 s offer window.
  Its width is computed from `serviceTime - tasteOffer.at` on the existing
  10 Hz tick — not a CSS animation, so it freezes correctly when the game
  pauses.
- `L` opens the card; a pointer click on the invitation does the same
  (first-person and pointer-lock alike). Ignored, it simply disappears.
  Nothing else in service changes.
- The invitation is the entire tutorial. No modal, no new brief line.

### 2.2 The card (world held still)

Opening sets `taste` and pauses the sim exactly the way `glossary` does
(`paused: true`, restoring whatever pause state it found). The overlay is a
fixed DOM layer above the canvas: ink scrim, two letterbox bars easing in
12px, content on the existing serif face. No new meshes, no camera move, no
blur filter.

| t (s) | Delight / nectar | Horror | Fine |
| --- | --- | --- | --- |
| 0.0–0.4 | scrim + letterbox; a soft hush; ambience ducked | same | same |
| 0.4–1.6 | eyebrow `TABLE 4 · PETRA'S HAND` (48px cook medallion from `cast-gilliam`); dish name in display serif; five axis bars draw to the dish's flavour profile on warm gold | bars stagger and collapse — one crude axis spikes, the rest fall to stubs; an ink blot lands | bars fill evenly, flat linen colour |
| 1.6–2.4 | one italic defect note, or `Not a thing out of place.` | the defect notes (`Raw at the centre.`, `The shape has given up.`) | neutral note |
| 2.4–4.4 | verdict line, large italic serif, voiced; `tasteBloom` (three notes, D minor resolving up) | verdict line, voiced; `tasteCollapse` (minor second, detuned, a dull thud) | verdict line (unvoiced); one low `tasteLift` only |
| 4.4–5.4 | consequence chips from the serve that just happened: `CLEAN PLATE CLUB · PETRA +3` | `COMPLAINT · STREAK BROKEN · PETRA −5` | plain chips or none |

Totals: **5.4 s** for nectar / delight / horror, **3.6 s** for fine.
`Space` / `Enter` / `Esc` / `L` / click closes early once 0.5 s has passed;
otherwise the card closes itself. Closing restores `paused`, un-ducks
ambience, and does **not** re-request pointer lock (same as the glossary;
the browser needs a gesture).

### 2.3 Bands — and the honesty rule

The card never invents a verdict. `quality` is already
`qualityOfCondition(dish, condition)` (`src/game/culinary.ts:221`), the same
number `judge` uses, so bands sit exactly on the existing `tierOf`
thresholds (`src/game/state.ts:732`) with one subdivision:

| Band | Quality | Where it comes from today |
| --- | --- | --- |
| `nectar` | ≥ 85 | 88 only: spotless condition on a hot dish |
| `delight` | 72–84 | warm (−8), hurried (−10), or one soft fault |
| `fine` | 45–71 | over (68), split (70), cold (64), under (60), collapsed (54) |
| `horror` | < 45 | raw + cold (36), collapsed + cold, stacked faults, floor 5 |

The design contract "physical condition, pass judgment, HUD feedback and
review cannot disagree" (`docs/design.md`) holds by construction: the axis
distortion and the defect notes read the same `DishCondition` fields that
`qualityOfCondition` reads. No new RNG, no quality change, no economy
change — `judge` computes the same numbers with or without the taste.

---

## 3. Rules

**Offer (`maybeOfferTaste`, called from the serve branch of `judge`):**

1. `verdict === "serve"`, and not `options.batch` (a RUN TABLE batch is a
   table run, not a pass).
2. `phase === "service"`, `!openingStep` (Night 1's taught-by-doing opening
   is never interrupted), `!glossary`, no `taste` already open.
3. Not disabled by the `?taste=0` kill switch (§7).
4. The **critic's plate** (`table === criticTable`) is always offered.
   Otherwise: the dish has not been tasted this service
   (`!tastedDishes.includes(dish)`) and `tasteCount < 3`.
5. Offering increments `tasteTally.offered` and `tasteCount`, sets
   `tasteOffer = { ticketId, dish, table, at: serviceTime, critic, chips }`.
   The chips are assembled in the same serve branch, from the same locals
   that wrote the feed line (streak, cook morale, tip), so they cannot
   contradict it.

**Expiry** (in `tick`, beside the ticket expiry pass): clear `tasteOffer`
when `serviceTime - tasteOffer.at > 4.0`.

**Open (`openTaste()`):** requires `tasteOffer`. Sets
`taste = { id, ...offer, cookName, quality, band, condition, recipeFinish,
startedAt: performance.now(), resumePaused: paused }`, `paused: true`,
`tasteOffer: null`, pushes `dish` to `tastedDishes`, increments
`tasteTally.taken` and the band counter, appends a `taste` ServiceEvent,
ducks ambience, plays `tasteLift`, then a band cue, then
`playTasteLine(band)` (delight/nectar/horror only).

**Tick freeze:** `tick` returns immediately when `s.taste` (and while
paused, as today). Belt and braces: no path can age a ticket behind a card.

**Reset:** every service start (arcade, residency, continue) clears
`taste`, `tasteOffer`, `tastedDishes`, `tasteCount` and `tasteTally`.

**Tally shape:**
`{ offered, taken, nectar, delight, fine, horror }`.

**Hotkeys** (`useHotkeys` in `src/hud/HUD.tsx:2527`), before the glossary
branch because the card owns all input:

```
if (s.taste) { if (elapsed >= 500) closeTaste() on L / Space / Enter / Escape; return; }
...
if (s.tasteOffer && k === "l") { openTaste(); return; }
```

`L` is currently bound to nothing on any night (`move101` owns `T`).
Inside the card the 500 ms guard stops a key-repeat from the opening press
from closing it at once.

**Reading load:** `L` is not added to the service glossary's core rows.
The `CONTROLS` manual gains one line (`L — taste with the table —
optional`) and the in-service glossary from night 2 gains one `optional`
row — `["L", "taste the plate with the table — optional"]` — matching the
`V` and `0` rows that are already optional there. The invitation itself
remains the only teaching.

---

## 4. Content — flavour and words

All copy lives in one pure module, `src/game/taste.ts`, keyed by dish name
with a generic fallback. Axes are `salt, butter, acid, fire, garden`
(0..1 each). Draft lines (final pass in the editor — gorgeous and sparse,
no exclamation marks, no adjectives repeated across dishes):

| Dish | salt butter acid fire garden | nectar (≥85) | delight (72–84) | fine (45–71) | horror (<45) |
| --- | --- | --- | --- | --- | --- |
| Beef Wellington | .55 .85 .25 .10 .45 | The pastry gives like a held breath. Perfect. | Butter, beef, a whisper of thyme. That is the dish. | The beef is right. The room is not on its feet. | Pastry, beef, and something that has stopped trying. |
| Scallop, one | .80 .60 .55 .05 .20 | One bite. Salt, sweet, and then nothing — gone too soon. | It tastes of the sea, briefly and kindly. | A decent scallop. It asked for nothing more. | It tastes of the pan, and of a mistake. |
| Red mullet, crying | .60 .55 .65 .05 .70 | The skin is crisp and the fish is barely done. Beautiful. | Herbs, lemon, a clean line of flavour. | The fish is fine. The sauce is the one weeping. | It tastes tired. The sauce has given up. |
| Risotto (stood up) | .75 .80 .30 .05 .40 | It stands. It trembles. It is exactly right. | Creamy, salted, with a bite at the centre. | It holds. The rice has lost a little wonder. | It does not stand. It sits there, defeated. |
| Lamb sauce (missing) | .65 .80 .35 .05 .55 | The sauce is here, and it is everything. Lamb and patience. | Deep, glossy, reduced to the right whisper. | The lamb is good. The sauce is on trial. | Where is the sauce? It tastes of absence. |
| Pommes purée | .60 .95 .10 .00 .20 | Like eating a cloud that was trained in butter. | Butter and salt. Dimitri's whisk is in this. | Smooth. Forgiving. It asks nothing of you. | Cold, grainy, and it tastes of hurry. |
| Foie torchon | .55 .90 .35 .00 .30 | It melts before you can decide about it. Extraordinary. | Rich, clean, and quiet. Leave it alone. | It is fine. It is not the one you remember. | Heavy, grey, wrong at the edges. |
| Soufflé (weeping) | .35 .85 .10 .00 .25 | It rises past the rim and holds. Perfect. | Light as a lie and twice as sweet. | It rose. It did not fall. It did not soar. | It weeps. It tastes of egg and apology. |
| Tart of the day | .50 .80 .55 .00 .45 | Sharp fruit, sweet butter, a base that shatters just so. | The fruit sings and the pastry listens. | Sweet and neat. A safe plate. | The pastry is a rumour of itself. It tastes of wet sand. |
| _fallback (visiting signatures, house)_ | .55 .65 .35 .10 .35 | Everything in balance. Nothing out of place. | A clean, generous plate. | A decent plate. It does what it says. | It tastes of the moment it stopped being cared for. |

**Defect notes** — one short italic line, the highest-penalty defect first
(same order as `correctionNeeded` in `culinary.ts`, so the copy never
points at a fault the player cannot fix):

- `structure === "collapsed"` → The shape has given up.
- `technique === "under"` → Raw at the centre.
- `technique === "over"` → The edges taste of the pan's heat.
- `sauce === "split"` → Oil and butter are no longer speaking.
- `temperature === "cold"` and served hot → Cold where it should be hot.
- `temperature === "warm"` and served hot → Lukewarm.
- `plating === "hurried"` → Thrown down, not finished.
- none → Not a thing out of place.

**Axis rendering** (`tasteAxes(dish, condition, band)`): on nectar/delight
the bars are the dish's profile, jittered ±0.04 deterministically by axis
index so they feel drawn rather than printed. On fine they are flattened
20% toward the mean. On horror each present defect bends one axis: under →
`garden` raw spike; over → `fire` spikes, `butter` falls; split → `butter`
and `acid` fight (one up, one down); collapsed → all axes multiplied .45;
cold → all axes .5 and the bar colour goes grey; hurried → alternating
±0.15. Pure function of `(dish, condition)`, unit-tested inside 0..1.

---

## 5. File-by-file implementation

Estimated diff: ~950 new lines + ~120 edited, 6 new small files, 2 new
asset sets. No dependency changes.

### New

**`src/game/taste.ts`** (pure; imports only types from `culinary.ts`)
- Types: `TasteBand`, `TasteOffer`, `TasteSession`, `TasteTally`,
  `TasteDish`.
- Constants: `TASTE_SECONDS = 5.4`, `TASTE_FINE_SECONDS = 3.6`,
  `TASTE_OFFER_SECONDS = 4.0`, `TASTE_CLOSE_GUARD_MS = 500`,
  `MAX_TASTES_PER_SERVICE = 3`, `NECTAR_AT = 85`.
- `bandOf(quality)`, `tasteDisabledByUrl()`, `DISH_TASTE` + `tasteFor(dish)`,
  `tasteAxes(dish, condition, band)`, `defectNotes(condition)`,
  `verdictLine(dish, band)`, `emptyTally()`.

**`src/game/taste.test.ts`**
- Bands sit on real `qualityOfCondition` outputs: ideal hot dish → nectar
  (88); warm only → delight (80); hurried → delight (78); over → fine (68);
  cold → fine (64); under → fine (60); collapsed → fine (54); under+cold →
  horror (36); floor 5 → horror.
- Every `DISH_PROFILES` name in `culinary.ts` has a `DISH_TASTE` entry and
  all four lines non-empty (guards drift when a dish is added).
- `tasteAxes` stays inside 0..1 for every dish × condition permutation.
- `defectNotes` order matches `correctionNeeded`.
- `bandOf` boundaries 85 / 72 / 45 exactly.

**`src/hud/TasteVignette.tsx`**
- `TasteInvite()` — the bottom-centre prompt; reads `tasteOffer`,
  `serviceTime`; click calls `openTaste()`.
- `TasteVignette()` — reads `taste`; an internal rAF stage clock in
  `performance.now()` for the staged CSS classes (`data-stage="lift|bite|
  verdict|after"`); auto-close at band duration; `useReducedMotion()`
  (matchMedia) short-circuits to a static card; click closes after the
  guard; plays nothing itself (store `openTaste` owns audio, matching how
  other actions call `sfx`/`speakLine`).

**`scripts/elevenlabs-taste.mjs`**
- Clone of `elevenlabs-room.mjs` header/key resolution
  (`ELEVENLABS_API_KEY` → `.env.local` → `~/.config/elevenlabs/key`, which
  exists on this machine), `eleven_turbo_v2_5`, stems in
  `assets/voice/stems-taste`, output `public/voice/taste-<band>-<n>.mp3`,
  manifest `public/voice/taste-manifest.json`, loudness normalised the
  same way as the room takes. Eight takes:
  - nectar: "Oh. Oh, that is the dish." / "More. Please."
  - delight: "That is a proper plate." / "Chef. That one sings."
  - horror: "What happened here?" / "I cannot eat this."
  - fine: "That will do, chef." / "Clean plate. Fair enough."
  Voices: the diner voices already in the room script (the room's own
  accents, not Petra — the verdict belongs to the table). If a diner voice
  id is not reusable, fall back to the existing `room-*.mp3` takes through
  `NAMED` and ship zero new audio this pass (§7 says how to verify).

**`src/game/taste-store.test.ts`** (or added to the existing state tests)
- Serve a pristine plate → `tasteOffer` set, `tasteTally.offered = 1`;
  batch serve → none; openingStep → none.
- Advance `tick` 4.1 s → offer cleared, nothing else changed.
- `openTaste()` → `paused === true`, `taste.band === "delight"`,
  `tastedDishes` contains the dish, `events` gains a `taste` event;
  `tick(1)` leaves `serviceTime` unchanged; `closeTaste()` restores the
  previous `paused` value (both when it was false and when the player had
  paused with `P` first).
- Same dish served twice → one offer; fourth distinct dish → no offer;
  critic's table after the cap → offered.
- `?taste=0` → no offers (function injected, not location, for testability).

### Edited

**`src/game/state.ts`**
- Imports from `./taste`; state fields `taste`, `tasteOffer`,
  `tastedDishes`, `tasteCount`, `tasteTally` (defaults in the initial
  object ~L1950 and reset wherever `lastDelivery` resets, ~L2061 and the
  per-service reset).
- Actions `openTaste()` / `closeTaste()` beside `toggleGlossary`
  (~L7006), sharing its resume-paused pattern; ambience duck via the
  existing `duckAmbience` import (`src/game/sound.ts`).
- `tick`: early `if (s.taste) return;`; offer expiry in the ticket pass.
- Serve branch of `judge` (after `foodQuality` is known, non-batch):
  build `chips` from that branch's own locals; call `maybeOfferTaste`.
- `ServiceEvent` (`src/game/serviceEvents.ts`): new variant
  `{ kind: "taste"; ticketId: number; dish: string; table: number; band: TasteBand; quality: number }`.
  Check the few `switch (event.kind)` sites in `serviceReview.ts` and
  tests for exhaustiveness; add the default/ignore branch.

**`src/hud/HUD.tsx`**
- `useHotkeys`: taste branch first; `l` opens the offer; `T` untouched.
- Mount `<TasteInvite />` and `<TasteVignette />` in the service overlay
  group beside `<Stamp />` (root render ~L2947) — independent of `paused`
  and `glossary` overlays.
- `glossaryRows` (~L2689): manual row `["L", "taste the plate with the
  table — optional"]`; in-service row for `night >= 2`.
- Do not touch `Stamp`, `Milestone`, `Chorus`, the title, the briefs.

**`src/ui.css`**
- `.taste-invite` (bottom-centre, `z-index` under modals, `pointer-events`
  on the prompt only; hairline uses `transform: scaleX`), `.taste` fixed
  scrim (`radial-gradient` over `rgba(10,8,8,.9)`), `.taste-bar` letterbox
  (transform translateY in, `prefers-reduced-motion` none), `.taste-card`
  max-width ~44rem, eyebrow / medallion, `.taste-dish` (Iowan Old Style
  stack like `.review` notes, 3.2rem), `.taste-axes` (five columns, label
  in ticket smallcaps, bar track 6px, fill warm gold `#ffd76a`/`#e08a2a`),
  band modifiers `.is-nectar` (gold shimmer on one axis), `.is-horror`
  (bars `#8fa39a`, accent `#ff8a7a`, a CSS-ink blot pseudo-element),
  `.is-fine` (linen `#c9b48a`), verdict line, chips row. Only `opacity`
  and `transform` animate.

**`src/game/sound.ts`**
- Add `"tasteLift" | "tasteBloom" | "tasteCollapse"` to `Sfx`; three
  synth cases at the existing `switch` (~L265): lift = low sine swell + a
  soft filtered-noise hush (0.5 s); bloom = three sine/triangle notes in D
  minor rising (D4–F4–A4, 0.9 s, slight detune); collapse = a descending
  minor second on a detuned saw through a lowpass, plus a short thud
  (0.8 s). Both go through `sfx()` so `SFX_GAIN`, pan and master mute
  apply. No new asset files for sound.

**`src/game/voice.ts`**
- `TASTE_VOICE: Record<"nectar" | "delight" | "fine" | "horror", string[]>`
  mapping to `voice/taste-<band>-<n>.mp3`; `playTasteLine(band, seed)`
  (variant = `seed % variants.length`), respects `voiceEnabled` and
  `isMasterMuted()`, routes through the existing `playBaked` /
  `routeBaked` on the voice bus. Extend `voiceDiagnostics()` with the taste
  URLs so the live smoke can see them load.

**`src/game/serviceReview.ts`, `src/game/receipt.ts`**
- `ReviewFacts.tasted?: TasteTally` (optional so no existing call site or
  test breaks).
- `buildServiceStory`: one fragment, only when `tasted.taken > 0`:
  - `horror > 0` → "You tasted what went out. One bite will not be
    forgotten."
  - else `nectar + delight > 0` → "The first bites were taken at the
    table and remembered."
- Receipt detail row: `FIRST BITES — 2 taken · 1 delight · 1 horror`
  (plain ASCII dashes/dots to match the receipt face). `shareLine()`
  unchanged.
- Tests in `service-review.test.ts` / `receipt` tests for both with and
  without `tasted` (the shared-function neighbour check).

**Docs**
- [design.md](design.md): under "Reading load" and "Opening flow", five
  lines for the first bite and the optional `L`.
- [jam-push-plan.md](jam-push-plan.md): status line after deploy.
- [deploy.md](deploy.md): v44 entry after the deploy (same format as v43).

---

## 6. Art and voice assets

- **Reused, zero risk:** `assets/recraft/cast-gilliam/<cook>-512.webp` (the
  cook medallion), the existing palette tokens, the Iowan/Palatino stack,
  `public/audio/sfx/` untouched, `sound.ts` synths, `duckAmbience`.
- **New voice, baked once, local:** 8 takes via `scripts/elevenlabs-taste.mjs`
  (~2 minutes, key on disk). Then:
  `node scripts/check-audio-mix.mjs` → all taste mp3s at −19 LUFS ±0.8,
  true peak ≤ −1 dBTP (same bar as the 97 existing takes).
- **Fallback if any voice id or bake fails:** skip the bake, map the three
  voiced bands in `NAMED` to existing room takes (`"Brava. Brava."` for
  delight, `"Magnifique!"` for nectar, `"Madonna mia…"` for horror), keep
  the plan otherwise intact. No deploy is blocked on ElevenLabs.
- **No new raster art this pass.** The card is typography, bars, palette
  and the cook medallion. If time allows after verification, one lino
  reaction plate for horror (ink blot) by CSS instead — already specified.

---

## 7. Verification

Ordered cheapest-first; nothing is "done" until seen on the published
build with a real key.

1. **Types + unit (sandbox `/root/mm`):** `tsc -b` clean; `vitest run` all
   green (372 existing + ~30 new), including the `DISH_PROFILES` drift
   guard and the neighbour tests in `serviceReview`/`receipt`.
2. **Build:** `vite build` clean; check bundle growth (expected: a few KB;
   audio files lazy-fetched only when a card opens — the mp3s are static
   `public/voice/` assets, not in the JS graph).
3. **Staged capture of all four bands** (Playwright in `/root/pw`, dev
   preview, `?capture=1` + a staged store hook to force each band — staging
   is allowed for visuals; feel is only judged unstaged): stills at
   t+0.5, t+2.6, t+4.8 s for nectar, delight, fine, horror; plus a
   `prefers-reduced-motion: reduce` still and a 1280×720 (the owner's
   window) still. Reject any frame where the scrim isn't composited or the
   card overflows the viewport.
4. **Real-key playthrough (unstaged):** arcade run on the preview build;
   serve the first plate, wait for the invitation, press `KeyL` (real key
   event, not `evaluate`), assert `paused` via state, wait, screenshot,
   confirm auto-close and that `serviceTime` resumes; then serve a second
   dish and ignore the invitation → expiry at 4 s, service never stalled.
   One run where a plate is left to go cold → `horror` card on real play.
5. **Regression bots:** the three existing arcade bots unchanged
   (68/86/89 actions) — they ignore the invitation, so their scores must
   not move. One new bot variant that presses `L` on every offer → same
   scores, `tasteTally.taken >= 1`. Run the full nine-night harness once.
6. **Audio:** `node scripts/check-audio-mix.mjs`; `sfxDiagnostics()` dead =
   0; `voiceDiagnostics().taste` all loaded; confirm ambience ducks and
   restores across open/close. Audio by ear is not verifiable here — say
   so in the deploy log; the owner's ears are the gate.
7. **No new GPU cost:** `?stats=1` before/after on the preview — same draw
   calls, frame time within noise while the card is open (DOM only), 10 Hz
   tick commits unchanged.
8. **Live smoke on the published build** (outer page
   `https://opengame.io/g/9i7mjkmdx4`, click Play, real iframe): script
   index changes to the new hash; play the arcade opening, serve the first
   plate, see `L — taste it with them`, press `KeyL`, capture the card
   (screenshot saved), close, confirm service continues, zero console
   errors. This becomes the "seen live" evidence in `docs/deploy.md`.
9. **Kill switch:** `?taste=0` on the same build → no invitations, same
   playable service (take-back flag).

---

## 8. Freeze-window schedule and deploy

Today is 16 Dec; v43 was deployed 14:27 UTC (allowance 1/5, resets 17 Dec
14:27 UTC; 4 left). Freeze is 17 Dec; **no deploys 18 Dec**. T+0 is
greenlight on this plan.

| When | What | Gate |
| --- | --- | --- |
| T+0 → T+1.5 h | Branch `first-bite`; code, copy, CSS, tests; bake 8 voice takes | `tsc -b`, vitest green |
| T+1.5 → T+2.5 h | Sandbox build; staged stills for four bands + reduced motion; real-key preview run; audio meter; perf check | All four stills opened and judged at full size |
| T+2.5 → T+3 h | Bot regression (3 arcade + 9-night + taste variant); commit; push (`gh auth switch --user sneldao` if needed) | Bots equal-or-better; tree clean except `dist-v40-bak/` |
| T+3 h | **Deploy v44** from repo root: `opengame deploy . --no-build --wait --idempotency-key "$(uuidgen)" --notes "Taste the plate with the table" --json`. Expected version bump v43 → v44 (major). One deploy, one key, never from inside `dist/`. | Release certified; allowance 2/5 |
| T+3 → T+3.5 h | Live smoke on the published build (step 8 above); log v44 in `docs/deploy.md`; update `docs/jam-push-plan.md`; commit + push docs | Screenshot of the card from the live build; zero errors |
| 17 Dec | Freeze. No feature changes. Only a hotfix if the live build is broken. | — |
| 18 Dec | No deploys. | — |

**Rollback.** Keep a clean `dist` snapshot of v43 (build from commit
`67696a2` in the sandbox) beside the v44 build. If the published build
fails the live smoke or the invitation blocks input: revert the merge
commit on `main`, rebuild, and redeploy with a fresh idempotency key (one
slot is held in reserve for this). With 5-per-rolling-day and the reset at
17 Dec 14:27 UTC, v44 + one rollback fits inside today's window; if the
window has already reset, still cap at two deploys total for the freeze.

**Quota note.** Submissions 1/5 and playtests 1/10 are untouched by this
plan (no resubmission, no new playtest requested).

---

## 9. Out of scope (explicitly not in v44 / v45)

- Any change to plate quality, tips, streaks, economy or RNG. The card is a
  lens; the goal pin (§13.2) only dedupes goal credit and names a
  mismatch — it changes no balance number.
- The House Ledger and Z2/Z3 cook reads / full-station nights
  (`docs/player-feedback-directions.md` §1–§2) — still Z-Axis, not the
  freeze build. Z1 hands is in §14.
- A tasting codex or Kitchen Book page; a romance/affinity thread; new
  recipes; new dishes.
- 3D camera moves other than the one Z1 takeover warp (§14); mouth or
  chewing animation; new meshes; blur/post effects; new draws.
- "Second bite", decay timers, or a taste that changes how a guest scores.
- A settings toggle for the invitation. The kill switch is the URL flag;
  ignoring the prompt is the user-facing off switch.
- Resubmitting to the jam or opening a new playtest.

## 10. Decided defaults (change before T+0 if wanted)

- **Key:** `L` — "lean in". Free on every night; `T` belongs to table 101.
- **Frequency:** first serve of each dish per service, max 3, critic's
  plate always; never in the Night 1 opening.
- **Effect on the game:** none. The lever is what the player learns and
  what the receipt remembers (`FIRST BITES` line and one story fragment).
- **Placement:** `docs/first-bite-plan.md`; shipped as v44 with notes
  "Taste the plate with the table".
- **Voice:** 8 new baked takes if the bake succeeds; existing room takes
  as fallback. Text always carries the verdict.

## 11. Alongside the bite — other Gusteau's gold worth folding into v44

Ranked by value per unit of freeze risk. Items 1–4 are part of v44; 5–7
only if they are green and the clock allows; the rest is written down and
left.

**Take now (cheap, display/verification only, zero balance change):**

1. **The cook's own dish on the card.** Gusteau's compliments a guest's
   favourite after the swallow; Mise already knows each cook's favourite
   (`STATION_FAVE`, `src/game/state.ts:309`, and "favourites get the good
   hands", `:875`). If the served dish is the cook's `fave`, the eyebrow
   reads `PETRA'S OWN DISH` and a `delight`/`nectar` line is credited to
   the cook's hands. One field on `TasteSession`, one conditional in the
   vignette. Ties the tasting to the person whose night it is.
2. **The room looks at the plate.** Gusteau's attention chain is eyes →
   head turn → flinch; Mise already crossfades a guest's `tell` clip for
   3.5 s on `tellAt` (`src/scene/DiningRoom.tsx:602`, `:153`). Add
   `tasteEcho: { table, at, mood }` to state, set on `openTaste` (none for
   ignored offers); `GuestGLB`'s `telling` predicate ORs it in, so the
   tasted table's guest turns to the plate — `tell` clip on delight, the
   `fight` clip on horror where that guest has one. Same GLBs, same clips,
   no new draws, no new state for the tell system.
3. **Measure the first minute.** Gusteau's measurement tools (kitchen
   speed, pass budget, shift time) against our §3 target: first plate
   under 10 s from OPEN THE DOORS. A Playwright measurement in `/root/pw`
   records door → first serve → offer shown → card taken → card closed →
   second serve across three arcade runs, before and after v44. No game
   code; the numbers go in the deploy log so the bite cannot silently slow
   the front door.
4. **Build receipt and served-file check.** Gusteau's whitelist +
   SHA256SUMS re-verified after packaging, and the served-vs-local pixel
   check. Add `scripts/build-receipt.mjs`: after `vite build`, write
   commit, index script name and sha256 of every file in `dist/` to
   `dist/RECEIPT.json` (not shipped by OpenGame, kept locally); after
   deploy, hash the published `assets/index-*.js` and compare with the
   receipt before the live smoke. Cheap, and it closes the "smoke-tested
   one build, players got another" gap.

**Only if 1–4 are green:**

5. **The lesson never blocks.** Gusteau's lessons auto-complete when
   bailed. Mise's Night 1 opening waits for the player (`tick` returns
   while `openingStep`); add a nudge, not an auto-complete: after 15 s on
   an opening step the hint keycap pulses once (uses existing
   `stallAnnounced`-style local, no new state). Touches Night 1, so only
   with a fresh bot pass on the opening.
6. **Favourite aftertaste on the receipt.** If a tasted delight is the
   table's `featuredDish`, the `FIRST BITES` row adds `· table 4's
   favourite`; pure copy in `receipt.ts`, no new data.
7. **Perf hysteresis, as a measurement only.** Gusteau's adaptive quality
   (trimmed mean, p88, ignore dt > .16) goes into `?bench=1` reporting;
   do not replace the adaptive-DPR controller before freeze.

**Leave (and why):**

- Cosmetic residue that persists in the night (paw traces, oil, water):
  needs decals or new draws in the dining room; perf risk before freeze.
- Per-produce crunch audio: no per-ingredient interaction; the 3-note cook
  cells and verdict stings carry the cue language (§13.5).
- Loose requirement matching and harmless wrong dishes as a delivery rule:
  contradicts Mise's send-back / smash stakes and the honesty rule. The
  half that transfers is stated requirements and a harmless *goal* mismatch
  (§13.2).
- Touch / mobile input tools: desktop mouse + keyboard is a stated hard
  limit.

Two items previously on this list moved into Part III once the owner asked
for the full list: the attention sequence (§13.3 — staged with the existing
tell clip and poses, no new IK) and signature authorship (§13.4 — copy and
a room glance, no plating geometry).

---

# Part III — the rest of the Gusteau's gold, in the same final pass

## 12. At a glance

| # | Gusteau's | Mise feature | Main files | Size | Wave | Risk |
| --- | --- | --- | --- | --- | --- | --- |
| D1 | 5.4 s non-destructive taste preview | `I` inspect shows the predicted first-bite card | `taste.ts`, `HUD.tsx` | S | v44 | low |
| D2 | `trip.check`, harmless mismatch | Stated docket requirements + goal pin / credit dedupe | `docketGoals.ts`, `state.ts` | M | v44 | med |
| D3 | Eyes → head → flinch, fuse window | Inspector tell staged across its 3.5 s fuse | `attention.ts`, `DiningRoom.tsx`, `HUD.tsx` | M | v44 | med |
| D4 | Rosette unscored, room notices | Herb finish as unscored signature + aftertaste line | `taste.ts`, `TasteVignette.tsx` | S | v44 | low |
| D5 | 3-note D-minor cells, L/R duet, hold-sniff | Cook cells, cook/verdict stereo duet, hold-to-savour | `sound.ts`, `voice.ts`, `audioPlan.ts` | M | v44 | med |
| D6 | Forgiveness everywhere | Audit and document the envelopes already built | docs only | XS | v44 | none |
| D7 | Lessons on the station, bail auto-completes | Z1 keepsake takeover: 2.2 s station warp, one key | `state.ts`, `StationWarp.tsx`, `HUD.tsx` | L | v45 | med-high |
| E1 | Declarative film scenes in 1/60 ticks | Replay stepper + film capture from the real store | `replay.ts`, `scripts/replay-film.mjs` | L | v45 | med |
| E2 | Measure, don't eyeball | First-minute, frame-cost, cue-count, live-parity scripts | `scripts/measure-*.mjs` | M | v44 | low |
| E3 | Adaptive quality with hysteresis | `frameQuality.ts` ported with 13/22/33/43/60/120 fps test | `frameQuality.ts`, `App.tsx` | S | v44 | low-med |
| E4 | Build/asset integrity | `sources.json` + hashes, dist receipt, re-open check | `scripts/check-sources.mjs`, `build-receipt.mjs` | S | v44 | low |
| E5 | README as judge-facing proof | README: metres, controls, every check command, provenance | `README.md` | S | v44 | none |

XS/S ≈ under 150 lines; M ≈ 150–400; L ≈ 400+. Total new code estimate:
~1,900 lines across ~15 new files and ~12 edited, plus tests.

---

## 13. Design details

### 13.1 D1 — Inspect previews the bite without spending it

Gusteau's tasting spoon previews the garnish in 5.4 s while the pot keeps
its recipe, heat and stir progress. Mise already has the non-destructive
preview verb: `I` inspect (HUD `plate-inspect` block, `src/hud/HUD.tsx:295`
–`355`), and its cost is the existing nerve trade ("the +3 bravado on
nerve is the trade" — a blind pass sees a plate, not a diagnosis).

- `src/game/taste.ts` gains `previewPlate(dish, condition, finish?)`
  returning the exact same `{ band, quality, verdict, axes, notes }` that
  `openTaste` will show later. One code path (`bandOf`, `tasteAxes`,
  `verdictLine`, `defectNotes`), so the preview cannot disagree with the
  card.
- The inspect panel adds: a band chip (`NECTAR` / `DELIGHT` / `FINE` /
  `HORROR`), the verdict line in italic serif, and the five mini axis
  bars. Export `<TasteAxes axes />` from `TasteVignette.tsx` and reuse it
  in the panel — no second component.
- Never pauses, never consumes, never marks the plate as tasted; tasting
  the served plate still gets the full card.
- Test: for each dish × condition, `previewPlate` deep-equals the session
  the store builds on `openTaste` (guards the shared path).

### 13.2 D2 — Stated requirements and the goal pin

Gusteau's rings the bell (`trip.check`) to capture the guest at the moment
of action; a wrong dish is served harmlessly; only the right one clears the
pin. Mise's requests already commit at the moment of action (`request`
carries `ticketId` and `until`, `src/game/state.ts:1042`); what is missing
is (a) stating requirements on the docket instead of hiding them, and
(b) one commit/dedupe rule for the night's multi-part goals.

- New pure `src/game/docketGoals.ts`:
  - `statedRequirements(state, ticket): string[]` — at most three plain
    chips: the dish's house standard (`dishProfile.standard`), an active
    request on this ticket ("wants it fast" / "extra char"), and the night
    goal that touches this table (from `nightContract` / `sideOrderFor`).
    Only values the sim already shows somewhere — nothing hidden.
  - `commitGoal(prev, action): GoalPin` — captures `{ goalId, ticketId?,
    table?, at }` at the moment of serving, refusing, moving 101 or
    committing a table batch. A later action cannot re-pin it.
  - `creditGoal(credited, goalId, source)` — a goal clears at most once.
    If an action resolves a different goal, the plate is served with all
    its normal consequences and the feed adds one named harmless beat
    ("Table 9's plate answers the side order, not the vow."). No penalty,
    no retarget, no double reward.
- State: `goalPin: GoalPin | null` and `creditedGoals: string[]` per
  service; route vow/side-order credit through `creditGoal`; render the
  pin as a single chip on the pass panel's docket header (not on the
  brief — v43's one-goal brief stays). `statedRequirements` renders inside
  the inspect panel (D1) so the surface stays inspect-deep, not always-on.
- Reading load: requirements appear only on `I` and one pin chip; nothing
  new on the title, brief or glossary.
- Tests: matrix of goals × actions; mismatch served and harmless; no
  double credit across a batch; requirements never exceed three and never
  read hidden fields.

### 13.3 D3 — The inspector tell as a sequence with a fuse

Gusteau's attention is eyes → head turn → flinch, each with its own reach
and duration, under a visibility model. Mise's hidden inspector is the
identity core, but the tell is a single flash (`tellAt` at
`src/game/state.ts:4689`; the `tell` clip crossfades for 3.5 s in
`src/scene/DiningRoom.tsx:153` and `:620`). The fix is legibility, not a
new rule: flagging, windows and scoring stay exactly as today.

- New pure `src/game/attention.ts`: `TELL_FUSE = 3.5`, `tellStage(age)` →
  `"eyes" | "turn" | "body" | "gone"` with boundaries 0–0.8 / 0.8–1.6 /
  1.6–3.5, and `inView(camera, target, halfAngle)` for the on-camera test.
  `DiningRoom.tsx` imports `TELL_FUSE` instead of its literal 3.5.
- `DiningRoom.tsx` `GuestGLB`: time-slice the existing crossfade against
  the stage — eyes: tell weight ~0.15 plus a small head yaw toward the
  plate/notebook (group rotation, ~0.08 rad); turn: weight ~0.55; body:
  full tell clip. Same GLB, same clips, same loops — no new IK, no new
  draws.
- `HUD.tsx`: the ticker / `CriticCam` marker steps from a quiet dot (eyes)
  to a bracket (turn) to `!` (body); the feed tell line is pushed when
  the stage reaches `turn` instead of instantly; the critic's intro line
  stays where it is. Off-camera tells (`!inView`) still read in the ticker
  so nothing is lost.
- Tests: `tellStage` boundaries; staged capture on the inspector night
  (eyes / turn / body stills); bot run confirming the tell line still
  lands and flagging works as before.

### 13.4 D4 — The signature is unscored, and the room notices

Gusteau's rosette (up to 1,352 dots) is never scored: eyes trace it, the
companion glances over, the bowl turns design-first. Mise's seed is the
Wellington herb finish (`RecipeFinish = "classic" | "herb"`,
`WELLINGTON_FINISHES`, `recipeCredit` shared/house, in
`src/game/culinary.ts:345`–`365`). The herb finish today changes no
quality — only `extraSeconds: 0.8`. That is already unscored authorship;
the missing part is the room noticing.

- On the taste card, when the plate carries the house signature (herb
  finish, credited to its cook or the house) and the band is delight or
  nectar, an aftertaste line lands at ~3.4 s: "They notice the thyme and
  parsley — Dimitri's finish, the room says." (copy uses the existing
  `recipeCredit` name, never invents one). It never changes band, quality
  or score.
- The same card fires the room glance (§11 item 2 `tasteEcho`), and the
  receipt adds `SIGNATURE NOTICED ×n` beside `FIRST BITES`.
- Tests: herb vs classic quality equality under the same condition (guard
  against the signature ever leaking into score); aftertaste appears only
  for a herb-finish plate in a delight/nectar band.

### 13.5 D5 — Sound cells, the cook/verdict duet, hold-to-savour

Gusteau's: a three-note D-minor cell per ingredient, two flavours as a
left/right duet, a hold-to-sniff that freezes the clock for 2.614 s, and
dB assertions offline. Mise's version is voices and the pass.

- `src/game/audioPlan.ts` (pure, testable): `COOK_CELLS` — three-note
  D-minor motifs (pitch classes from D, E, F, G, A, B♭) with distinct
  contours per cook; `tasteCuePlan(band, cookName, seed)` → an ordered,
  deduplicated cue list: cook cell panned left (−0.4) → verdict cell and
  voiced line panned right (+0.4) on delight/nectar; horror reverses the
  order (verdict first, cook cell a minor second down); fine plays the
  cook cell only. Each cue carries `{ id, kind, pan, at }`.
- `src/game/sound.ts`: add `cookCell(cookName, { pan })` and the three
  cases from §5; `sfx()` already takes `pan`. `src/game/voice.ts`:
  `playBaked` / `routeBaked` gain an optional `pan` (StereoPanner on the
  voice bus; default 0 so nothing existing changes). New takes tagged with
  the same `pan`.
- Hold-to-savour: while the card is at the verdict stage, holding `L` or
  `Space` extends its deadline up to `TASTE_HOLD_MAX = 2.6 s`; releasing
  lets the countdown finish. Pure `lingerDeadline(now, holding, base)`
  in `taste.ts`; the world stays paused either way.
- Tests: `audioPlan` — every cue appears once, pans are ±0.4, every cell
  uses D-minor pitch classes; `lingerDeadline` cases; in `/root/pw` a
  preview script patches `AudioContext` / `StereoPannerNode` before load,
  opens a nectar card, asserts pan values within ±0.02 and the voiced
  file requested exactly once. This shrinks "not verified by ear" to
  "verified structurally, not aesthetically" — the phrase goes in the
  deploy log.

### 13.6 D6 — Forgiveness audit (no code)

Gusteau's forgiveness pattern is independent confirmation of the line we
just built. Write the existing envelopes into `docs/design.md` and the
README in one table: 7 s / 12 s whisk holds, split-sauce hold,
`SAUCE_CORRECTION_SECONDS = 2.4`, the opening's free waiting
(`openingStep`), the offer window (4.0 s), the card's 0.5 s guard, the
auto-close and the hold extension, Night 1 pointer-lock never demanded.
Any gap noticed during the audit is recorded, not fixed, unless the fix is
one line inside `taste.ts`/`tasteHold`.

---

## 14. Z1 Station Takeovers (D7, v45)

Gusteau's "Meet the chefs": four portraits with one verb each, warping
into the live persistent kitchen; bailing auto-completes the lesson. That
is Z1 from `docs/player-feedback-directions.md` §1, and this is how we
build the hands-only cut.

- **Trigger.** The three keepsake moments already fire inside `tick`:
  Petra's catch (`src/game/state.ts:3613`), Dimitri's whisk (`:3792`),
  Anwar's stay (`:4414`). They resolve automatically today; keep that
  resolution, and at the same moment set
  `takeoverOffer = { cookId, kind: "catch" | "whisk" | "stay", dish,
  at: serviceTime }`.
- **Offer.** For 2.5 s of service time, the same bottom-centre slot as the
  taste invitation reads `L — take Petra's hands`. Ignored → it expires;
  the keepsake already resolved (bail auto-completes). Priority when both
  the taste offer and a takeover offer are live: the takeover first, the
  taste offer waits its remaining window (never both on screen).
- **Takeover.** `openTakeover()` pauses the sim like the card. A 2.2 s
  beat: camera warps to a station anchor (new
  `src/scene/stationCameras.ts`, positions derived from the built
  geometry — station 0 at x −3.6 per `src/scene/FirstPerson.tsx:357`, the
  other two read from the station constants), the cook performs the
  keepsake's rescue frame, one line in the cook's voice
  (`public/voice/takeover-{petra,dimitri,anwar}.mp3`, baked by extending
  `scripts/elevenlabs-bake.mjs` with the three existing voices: "Caught
  it.", "I saw it split.", "I'm staying."), the caption + medallion
  from the tastes card. Any key, or 2.2 s, ends the beat; the camera
  returns to the pass and `paused` is restored. No forked sim, no
  tutorial, no save, no new verb except `L` (already taught by the bite).
- **Files.** `state.ts` (offer/takeover state, `openTakeover` /
  `closeTakeover`, offer expiry in `tick`); `src/scene/StationWarp.tsx`
  (a camera override in the style of the `FirstPerson` capture pose,
  `src/scene/FirstPerson.tsx:470`–`504`, active only while `takeover`);
  `src/hud/TakeoverVignette.tsx` + `.takeover` CSS; `HUD.tsx` hotkey
  branch and mounts; `voice.ts` three entries; one bake script addition.
- **Tests.** Store lifecycle: keepsake still resolves once; offer expires
  in 2.5 s; `openTakeover` pauses and freezes `tick`; `closeTakeover`
  restores camera state and pause; a takeover never stacks with a taste
  card; bot presses `L` on the offer on a keepsake night and captures the
  beat; perf check: no new draw calls when the warp is active.
- **Risk and order.** This is the only item that moves the 3D camera on a
  live night; build it last, behind `?takeover=0` as the take-back flag.

---

## 15. Replay film and measurement (E1, E2 v45/v44)

### 15.1 E1 — Host-stepped deterministic replay (v45)

Today the store is reachable in dev only (`window.__game`,
`src/App.tsx:179`), capture pins the DPR (`captureDpr`, `:136`) and there
is a `?stats=1` telemetry capture (`src/scene/Telemetry.tsx:488`); the
films under `film/` are assembled by shell scripts. Gusteau's
`restaurant-film.mjs` advances a declarative scene in 1/60 ticks.

- `src/game/replay.ts`: `ReplayScene { name, seed, start: "arcade" |
  { night }, steps: Step[] }` where a step is `{ t, kind: "action", name,
  args }` or `{ t, kind: "press" | "down" | "up" | "pointer" }`; the
  runner steps the real store at fixed 1/60 s (`tick` with a seeded RNG),
  calls the same store actions the hotkeys call, and records named
  snapshots (`{ t, phase, served, lastQuality, tasteBand, paused }`)
  plus an optional frame grab through the existing telemetry capture.
  HMR-safe, stripped from production (`import.meta.env.DEV`).
- `scripts/replay-film.mjs` (sandbox, Playwright on the dev preview with
  `?capture=1`): loads `film/replays/<name>.json`, runs it, writes
  `film/replays/<name>.snapshots.json` and one PNG per beat; `--mp4`
  pipes the frames through ffmpeg (crf 15, same conventions as
  `film/zaxis-bip-08/build.sh`) and muxes an audio pass.
- First scene: `film/replays/first-bite.json` — arcade open, serve, taste
  a delight, let an offer expire, force a horror plate (waited ticket),
  taste it. The snapshots double as a golden-file regression for v44/v45.
- Scope guard: MP4 assembly and audio mux are the stretch; the stepper,
  snapshots and stills are the deliverable.

### 15.2 E2 — Measure the thing (v44)

Four small scripts in `/root/pw` (run in the sandbox, results pasted into
`docs/deploy.md`):

1. `measure-first-minute.mjs` — three arcade runs; records door → first
   serve → offer shown → card taken → card closed → second serve. Target
   from §3: first plate under 10 s from OPEN THE DOORS, unchanged by the
   bite.
2. `measure-frame-cost.mjs` — call → verdict cost using the existing
   `Telemetry.capture()`: frames drawn, long tasks, p95 frame time
   against `docs/perf-frame-budget.md`; one run with a card opened, one
   without; assert the card adds zero long tasks and zero draws.
3. `check-cues.mjs` — the patched-AudioContext run from §13.5: per-event
   voice request count == 1, pans ±0.4, no duplicate audio fetches.
4. `check-live-parity.mjs` — after deploy: fetch the published
   `index.html` and `assets/*` and compare sha256 against
   `dist/RECEIPT.json`; then Playwright screenshots of the served page and
   the local preview at 1280×720 on three settled frames (title, brief,
   service) — pixel peak ≤ 2/255 and mean ≤ 0.001 on the HUD layer; if
   the WebGL canvas differs by GPU, compare with the canvas masked out
   and say so in the log. Flags duplicate network requests.

---

## 16. Hysteresis, asset integrity, README (E3–E5, v44)

### 16.1 E3 — Adaptive quality with hysteresis

`src/scene/adaptiveDpr.ts` is a deliberate one-way ratchet driven by
drei's `PerformanceMonitor` (`App.tsx:104`–`135`). Gusteau's
`display.js` is the general form: 80-sample trimmed mean + p88; step down
when avg > .0241 s, or p88 > .0345 s and avg > .0219 s; step up only after
three clean windows (avg < .01895 s and p88 < .021 s); ignore hitches
> .16 s; pure unit test at 13 / 22 / 33 / 43 / 60 / 120 fps.

- New pure `src/scene/frameQuality.ts`: `createGovernor({ steps, downAvg,
  downP88, upAfter, ignoreDt })`, `push(dtSeconds)` → `"down" | "up" |
  null`, `applied`. Default ladder `[1, 0.85]` (our floor stays 0.85);
  reset per night as today.
- Unit test `frameQuality.test.ts` at the same six frame rates plus a
  hitch-injection case (200 ms spike ignored).
- Wiring in `AdaptiveResolution`: `?quality=hysteresis` selects the
  governor driven by `useFrame` deltas; default stays the current ratchet
  until the sandbox perf run shows equal or better on the preview, then
  flip the default in a separate commit with the measurement attached.
  `?quality=ratchet` is the take-back.

### 16.2 E4 — Build and asset integrity

- `sources.json` at repo root: one entry per shipped runtime asset
  (`public/**`, everything imported from `assets/**`, the voice takes):
  `sha256`, `bytes`, `license`, `source` (tool + model + date),
  optional `note`. Authored by hand for `license`/`source`; generated
  hashes by `scripts/build-sources.mjs`. `scripts/check-sources.mjs`
  fails on a missing entry, an orphan entry, or a hash mismatch; added as
  `npm run check:sources` and run in verification. The existing bake
  manifests remain the record for voices.
- `scripts/build-receipt.mjs`: after `vite build`, writes
  `dist/RECEIPT.json` — commit, index script name, every file → sha256 —
  and re-opens the directory to re-hash every entry (the round-trip
  assert); plus a `zlib` gunzip round-trip equality check on the JS
  bundle. `scripts/check-dist.mjs` re-verifies a built `dist/` against
  the receipt; the live parity script (§15.2.4) does the same for the
  served files. Receipt is local-only, never shipped.
- `scripts/check-audio-mix.mjs` is already the LUFS/true-peak gate and
  now also covers the taste takes.

### 16.3 E5 — README as judge-facing proof

Rewrite `README.md` (currently 62 lines) as the entry's front door:
- the pitch and the live URL;
- **at a glance**: 150 s arcade, nine nights, three cooks, six-key
  ordinary service, optional `L` taste;
- **controls**: mouse + keyboard only, one table of keys by night;
- **the kitchen in numbers**: exact metres from the scene (dining room
  seat coordinates from `src/scene/DiningRoom.tsx:716`–`728`, station
  anchor x −3.6 from `src/scene/FirstPerson.tsx:357`, the 150 s clock,
  first frame < 30 s, bundle size), measured values only — read from the
  code and the perf logs, not estimated;
- **how to check**: every command and what it proves and what it cannot
  (`npm run test`, `check-audio-mix.mjs`, `check:sources`, `check:dist`,
  bots, live smoke, measure scripts) — ending with "verified
  structurally, not aesthetically";
- **provenance**: ElevenLabs voices, Meshy models, fal/Recraft art,
  Rodin guests, `sources.json`, licences;
- **inspiration**: Gusteau's ("A Pinch of Paris") credited for ideas
  adapted — no code or assets copied.

No in-game text changes; the README stays out of the game.

---

## 17. Delivery order, gates and deploys

Two waves, both inside the freeze window (freeze 17 Dec, no deploys
18 Dec). The wave boundary is chosen so that **v44 is a coherent,
shippable freeze candidate on its own**; v45 only adds.

**Wave 1 — v44 "Taste the plate with the table"**
1. First Bite core (§3–§5) + voice bake + audio meter.
2. D1 inspect preview → D4 signature aftertaste → D5 sound cells/duet/
   hold (they share `taste.ts`, `audioPlan.ts`, `voice.ts`).
3. D3 attention staging → D2 docket goals/pin → D6 forgiveness audit.
4. E3 frameQuality (module + tests, flag off by default) → E4 sources /
   receipt → E2 measure scripts → E5 README.
5. Sandbox: `tsc -b`, vitest, build, four band stills + reduced-motion +
   1280×720, real-key preview run, bots (3 arcade, 9-night, taste
   variant, inspector night for D3), audio meter, cue assertions, perf
   (draws equal, frame cost, quality flag comparison).
6. Commit, push (`gh auth switch --user sneldao` if needed), deploy from
   repo root with `--no-build` and a fresh `--idempotency-key "$(uuidgen)"`,
   notes **"Taste the plate with the table"**. Expected bump v43 → v44.
   Live smoke on the published build (real keys: `L` opens the card;
   `I` shows the preview; inspector night shows the staged tell); live
   parity hash check; log v44 in `docs/deploy.md`, update
   `docs/jam-push-plan.md`; commit + push docs.

**Wave 2 — v45 "Step into their hands"** (same day if green)
7. E1 replay stepper + `first-bite` scene + snapshots/stills (MP4
   stretch).
8. D7 Z1 takeovers last, behind `?takeover=0`.
9. Same gate set: unit tests, staged takeover capture, real-key keepsake
   night, bots, perf (no new draws during warp), build receipt.
10. Deploy v45 with fresh key, notes **"Step into their hands"**; live
    smoke on the published build; log + push docs.

Both waves shipped on 16 Dec: v44 → SUB-16938 (Version 32.6, 17:53 UTC),
v45 → SUB-17434 (Version 32.7, 23:01 UTC). The first v45 attempt with the
short note was refused before upload by the `ice-server` heuristic (same as
v44); retried once with a fresh key and a longer note. The freeze candidate
is v45; v43 remains the rollback target; `?taste=0`, `?takeover=0` and
`?quality=ratchet` stay as take-back flags. See [deploy.md](deploy.md).

**Deploy budget.** v43 used 1 of 5 (16 Dec 14:27 UTC). v44 + v45 = 3 of 5;
one slot is held for a rollback inside the window. If the rolling day has
already reset (17 Dec 14:27 UTC), the same two deploys fit the new day.
One key per deploy, never a bare second deploy, never from inside `dist/`.

**Cut line.** If v44's live smoke is not green, nothing of Wave 2 starts
— fix or roll back v44 to the v43 snapshot. If Wave 2 is not green by
the end of the freeze window, **freeze on v44** and move D7 + E1 to the
Z-Axis window (entry editable to 24 Jan 2027); v43 remains the rollback
target throughout. `?taste=0` and `?takeover=0` are the take-back flags;
`?quality=ratchet` reverts the hysteresis wiring.

**Rollback snapshot.** Before building v44, build commit `67696a2` in the
sandbox into `dist-v43-snapshot/` (outside the repo, beside `dist-v40-bak/`)
and record its receipt; rollback = clean revert commit, build, redeploy
with a fresh key.
