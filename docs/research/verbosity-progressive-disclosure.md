# Verbosity & progressive disclosure — research + audit

How much the game says, when it says it, and what to tune. Sources via Serper (deep).

## What the best say

- **Valve invisible tutorial (Half-Life 2, App2top dev library).** New threats debut in safe contexts: the first zombie is behind a fence; barnacles catch barrels before they catch you. The pattern is *establish, then test* — never a popup where a staged encounter works. Mega Man and Portal do the same (first room has one exit; the portal is already there).
- **3-step organic tutorials (GameDev Academy / Game Wisdom / Celeste).** Introduce in safety → use for real → combine with other systems. Celeste teaches dash with an optional strawberry before any mandatory dash. Apple's WWDC guidance: a tutorial covers the core loop's 2–3 parts only; everything else (upgrades, stores, messages) is discovered after.
- **Slay the Spire hover-glossary.** Text-heavy design made readable by pushing definitions to hover: keywords compress rules (Vulnerable, Exhaust), appear on many cards so players learn once, and popups vanish when the cursor leaves. Nothing is forced into memory.
- **Balatro information hierarchy.** Color as a strict system (neutral / active / exceptional), 3-layer feedback (confirm → magnitude → back to decision-ready), big numbers as gameplay objects, stable layout zones. Roguelikes live or die on *interface fatigue* — the 50th run must read as fast as the 1st.
- **HUD tiers (aslain.dev / madegooddesigns / Sinfull).** Vital (always visible) / contextual (appears when needed) / on-demand (menu/key). The cardinal sin: treating everything as tier one — "when everything is loud, nothing is readable." Shape over text; stable anchoring (muscle memory for where health lives); animate changes, never resting positions.
- **Keyword emphasis (uxdesign.cc).** Words carrying equal weight slow reaction; color + bold on action words and game objects lets players act without re-reading. Dialog borders on fringes keep focus.
- **Hades dialogue gating (prior research).** 2–4 line exchanges, gated by run state, never repeated unskippably. Repetition is the delivery mechanism, not the content.

## Audit: what Mise en Mosh already does right

- **Phasing is progressive disclosure.** N1 plate→judge only; each night adds ≤2 verbs (sauce N2, requests+86 N5, folklore N6…). The 9-night arc *is* the tutorial and nobody noticed — the highest compliment.
- **One interrupt at a time.** Sauce, request, folklore, runner never overlap. This is the game's load cap and its most important anti-verbosity system. Protect it.
- **Feed capped at 23, kind-tagged** (drama/good/bad/info). Chronological + severity-tinted is the right call for a chaos feed.
- **First-appearance warnings** (FOLKLORE_*_WARN, BEEFCAKES_WARN) are Valve barnacles: the threat introduces itself before it bites.
- **Office costs inline** ("−£70", "+3 skill, −8 morale") = StS keyword compression: learn once, decide fast.
- **Beat-ordered briefing** (market → feud → office) with fixed order = Balatro stable zones. Don't reshuffle.
- **1–2 line feed/bark/epilogue discipline** already matches the Hades 2–4 line rule. Name it as a rule so it survives.

## Pressure points + recommendations (cheap → expensive)

1. **Keyword styling (XS).** Key verbs in feed/office (FIRE, WHISK, SHOO, FLAG, 86, SMASH) get bold + color via a shared class. The `.kbd` pattern exists; extend to verbs. Reaction speed without re-reading.
2. **Review card hierarchy (S).** The card grows: quote, vow, persona, folklore, epilogue, cover = 6 text lines. Rank it visually: stars → quote (the hook, biggest) → persona voice lines → stats small. Share text keeps everything (off-screen, no cost).
3. **First-time gentling (S, the Celeste strawberry).** First sauce split of a run gets a 7s whisk window, then 4s. First runner approaches 20% slower. Establish, then test — adaptive disclosure, no text added.
4. **Two-verbs-per-night cap (rule, free).** N5 ships requests + 86 together; acceptable, but make it the documented maximum and never stack a new verb on a persona's debut night.
5. **Briefing beat budget (M).** Count office options per night; if a night exceeds ~7 distinct decisions, demote one to a hint (e.g., seating auto-suggests). Beats stay fixed-order; depth grows inside beats, never as new beats.
6. **Tell-volume governor (M).** Late nights stack tells (critic + press + lore + flying/fatigue barks). Cap non-critical feed to 1 line per ~4s during the last 40s; queue the rest. The finale should feel loud, not spammy.
7. **On-demand glossary (L, only if needed).** A StS-style hover/key legend for the full key list. Only if playtests show key confusion — the inline costs may already cover it.

## Adopted rules

- 2–4 lines per beat, always. One interrupt at a time, always. Fixed briefing order, always.
- New verbs ≤2/night, never on a persona debut. Threats introduce themselves (warn line) before they bite.
- Loud is earned: ceremonies and caps, not volume. When everything is loud, nothing is readable.

## Dec 1 pass — shipped (shortlist approved by Udi)

The framing for this pass: pick **one primary channel per moment** — visual, motion, interrupt, or text — and demote the rest to on-demand. Implemented on `progressive-disclosure-pass`:

1. **Verb styling extended to hints (audit #1, finished).** `rich()` now renders hint text too, and `.hint .verb` sits beside `.ticker .verb` — action words pop in both feed lines and the coach lines, so the emphasis system is uniform.
2. **Confessional speech bubbles.** Confession lines clamp to 2 lines with a bubble tail; hover unclamps and shows the full line (title attr too). Persona text demotes from a permanent block to an on-demand read.
3. **Edge pulse on interrupt transitions.** `EdgePulse` watches sauce/request/runner/folklore/fire state transitions and flashes a 260ms inset box-shadow on the frame edge in a per-type color (sauce blue, request amber, runner rust, folklore red, fire hot orange). The frame itself becomes the interrupt's visual channel; text stays in the ticker.
4. **First-time gentling (audit #3).** Already present in the code: the first sauce split of a run gets a 7s whisk window, then the standard 4s (`sauceGentled`), and the first runner warns 10s out instead of 6s (`runnerGentled`). Discovered during the audit, so no change was needed — recorded here so it survives as intentional.
5. **Stamp-first review verdict.** The receipt card now opens with an oversized rubber stamp — REJECTED / SEEN / NOTICED / ACCLAIMED by star count — that fades out, leaving the stars and stats as the quiet residue. The verdict is the hook; the numbers are the afterimage.
6. **Market lots as a card strip.** Lots sit in a wrapping `.lots-row` of fixed-basis cards with clamped descriptions (hover to unclamp) and notes hidden until hover. The briefing beat reads as a market scene, not a paragraph.

## Backlog — the rest of the Dec-1 menu (in rough priority order)

- ~~**One-beat-open tabs.**~~ **Shipped.** The returning-night briefing (`QuickBrief`) renders its beats as a wrapping tab strip (`.beat-tabs`); one body open at a time, the first beat still awaiting an answer is the one that opens, and each tab carries a done mark, so the strip is the progress indicator.
- **Market voice takes.** Each lot gets a one-line persona aside instead of the `.lnote` note, read in that persona's voice.
- **Feud speech bubbles.** Feud beats reuse the confessional bubble component, so feuds and confessions share one visual grammar.
- **Contract read-aloud.** Office contracts open with a one-line spoken summary before the cost breakdown.
- **Coaching-as-dialogue.** Hints become 2-line coach dialogue (Hades gating) instead of imperative system lines.
- **Ledger demotion.** The ledger drops from a top-level tab to an on-demand panel; the feed already carries what it says.
- **Mood-glyph primary status.** Brigade mood reads as a glyph chip first, text second — shape over words.
- **Petra-reads-incident split.** Incident narration splits: the event line in the feed, Petra's commentary one beat later, so the beat has one speaker at a time.
- ~~**Near-miss handwritten margin note.**~~ **Shipped.** The review card's near-miss line (`.nearmiss`) is now an italic pencil annotation in the left margin, rotated slightly off-square; the record line sits a touch squarer so the two don't read as the same voice.
- **Interrupt illustration sprites.** Each interrupt type gets a small sprite anchor so the pulse color and the scene icon match.
- **Petra calls interrupts as baked barks.** Prebaked one-liners per interrupt type (no runtime TTS), so the interrupt has a voice without new text systems.
- **Tell-volume governor (audit #6).** Cap non-critical feed to 1 line per ~4s during the last 40s; queue the rest. The finale should feel loud, not spammy.
- **Bark dedup.** Identical barks within one service collapse into one line with a count.
- **Fault illustration callout.** The review card's fault line gets a small illustration keyed to the fault type.
- **Correction head-turn motion.** When a correction lands, the addressed crew member's sprite head-turns — motion as the primary channel.
- **Ending roll-call portraits.** The ending ceremony shows each crew member's portrait as their line lands (Balatro stable-zone thinking applied to the finale).
- **Pan-throw third-star ceremony.** A 3-star verdict triggers a dedicated pan-throw beat on the review card instead of a text flourish.
- **Boot lines as voice.** The boot sequence lines get the barked-bark treatment rather than plain text.
- **Contextual first-mention key lines.** When a key is first needed, one line names it in context; the full key legend stays off-screen (audit #7 stays deferred until playtests ask for it).
- ~~**Channel-owner rule for AGENTS.md.**~~ **Shipped.** `AGENTS.md` at the repo root states the V/M/I/T channel-owner rule and the standing audit rules above.
