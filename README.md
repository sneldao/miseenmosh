# MISE EN MOSH

**Play it: https://opengame.io/g/9i7mjkmdx4** — live on OpenGame,
Game Jam #1 entry (Simulation & management + ElevenLabs / fal / Meshy
sponsor tracks). No sign-in, no install.

*Everything in its place. Until the tickets start flying.*

You're the enfant-terrible chef. Run the pass, break your brigade or build
it, spot the Michelin inspector hiding in tonight's service — make them all
say **YES, CHEF.**

A kitchen-tyrant service game for **OpenGame Game Jam #1** (Nov 18 – Dec 18,
2026). Browser-native, desktop, static build, no sign-in.

## At a glance

- **150-second service** — the daily arcade slice resets at midnight UTC, no save.
- **Nine-night residency** — morning markets, a rival who steals tickets, fires, a
  visiting guest chef, and a review that remembers exactly what happened.
- **Three cooks to keep or break** — Petra, Dimitri and Anwar each have a cell
  and a breaking point. Persuasion is optional.
- **Six-key ordinary service** — call, fire, inspect, serve, send back, smash.
  Every other verb joins the manual on the night it first matters.
- **Taste the plate with the table** (optional, `L`) — a 5.4-second card shows
  what the room tastes: five flavour axes, a named band, an aftertaste line.
  It never scores you and never costs a clock.
- **One hidden inspector** — the tell is staged across a 3.5 s fuse: eyes, then
  a turn, then the whole body. You can learn to read it.

## Controls — mouse + keyboard only

One table of keys by night. The in-game `?` glossary always shows the live set.

| Keys | Verb | From |
|---|---|---|
| `1`–`9` | call the docket on the rail | night 1 |
| click / `F` | fire or collect the aimed ticket | night 1 |
| `S` / `B` / `X` | serve · send back · smash the plate | night 1 |
| `I` | inspect the held plate (previews the bite without spending it) | night 1 |
| `H` | shoo BEEFCAKES' runner | night 1 |
| `G` | bread service — £3 settles a hanging table | night 1 |
| `L` | taste the plate with the table — optional, pauses service | night 1 (offered after a serve) |
| `M` | whisk back a splitting sauce | night 2 |
| `C` | comp the hanging table — £20 champagne | night 2 |
| `N` | wave the next order through — +2 pressure | night 2 |
| `K` | smother a station fire | night 2 |
| `Q` / `W` · `0` | walk the line · back to the pass | night 2 |
| `V` | first-person pass view (pointer lock is only asked for here, on click) | night 2 |
| `E` / `D` | 86 the dish · refuse a request | night 5 |
| `R` | fix the folklore · tend a visiting chef's reduction | night 6 |
| `T` | move table 101 mid-rush | night 7 |
| `U` | brigade voices on / off | night 1 |
| `P` / `Esc` | pause | night 1 |
| `?` | glossary | night 1 |

On the taste card: hold `L` to savour (up to +2.6 s), `Esc` / `Space` /
`Enter` / click to close once the 0.5 s guard has passed. `?taste=0` turns
the invitation off (the take-back switch).

## The kitchen in numbers

Measured from the scene and the build, not estimated.

- **Service clock:** 150 s per night (`SERVICE_LEN`, `src/game/state.ts`).
- **Dining room:** 16 × 9 m floor at z −8.4 m; five guest seats at
  (−4.25, −6.5), (−1.70, −7.05), (0.45, −6.05), (2.65, −7.00) and
  (4.35, −6.60) — depths 6.05 to 7.05 m from the pass; waiter lane at
  z −8.7 m (`src/scene/DiningRoom.tsx`).
- **Stations:** station 0 anchor at x −3.6 m, pot-wash bay at (−6.0, −4.3);
  pass camera at (0, 3.6, 7.3), fov 40° (`src/scene/FirstPerson.tsx`,
  `src/App.tsx`).
- **First frame:** the build boots offline from static files; target under
  30 s on the judge's connection (the shell paints before the 3D pass mounts).
- **Bundle:** 44.65 MB over 196 built files — `three` chunk 1,116 kB
  (309 kB gzip), game chunk 550 kB (172 kB gzip), CSS 59 kB (14 kB gzip)
  plus the model, voice and art assets; exact hashes in the build receipt.
- **Frame budget:** ~372 draws at the pass; on an M3 at 1280×633 DPR 1 the
  service holds 60.2 fps at the open and 53.4 fps mid-service, p95 inside the
  16.7 ms window — see `docs/perf-frame-budget.md`.
- **Adaptive resolution:** floor 0.85× DPR. Default is a one-way ratchet within
  a night (`src/scene/adaptiveDpr.ts`); `?quality=hysteresis` opts into the
  sampled governor (`src/scene/frameQuality.ts`, 80-frame trimmed mean + p88,
  three clean windows to climb back).

## How to check

Every command and what it proves — and what it cannot.

| Command | Proves | Cannot prove |
|---|---|---|
| `npm run test` | 419 unit assertions over the pure sim, review, taste card, audio plan, goals and frame governor | that the screen looks or sounds right |
| `npm run check:audio` | every shipped voice mp3 lands at −19 LUFS ±0.8 with true peak ≤ −1 dBTP | that a line is audible over the mix in a room |
| `npm run check:sources` | every shipped runtime asset matches `sources.json` (no missing, orphan or changed file) | that a licence reading is legally perfect |
| `npm run check:dist` | a built `dist/` matches its `RECEIPT.json` hash for hash | that a CDN served those bytes |
| `node scripts/check-audio-mix.mjs` | the same LUFS/peak gate, per file, with names | — |
| bots in `/root/pw` (sandbox) | 3-minute arcade, nine-night residency, real-key `L`/`I` runs, inspector tell | taste or delight |
| `measure-*.mjs`, `check-cues.mjs`, `check-live-parity.mjs` | first-minute timings, card frame cost, audio cue pans/counts, served-vs-receipt parity | long-run feel |

**Verified structurally, not aesthetically** — unit tests, meters and parity
hashes prove wiring and budgets; a human ear and eye still own the verdict on
whether the card lands.

## Provenance

Everything generated is baked at asset time and ships offline; the game never
calls a network at runtime. One entry per shipped runtime asset (sha256, bytes,
licence, source) lives in [`sources.json`](sources.json), authored from the
production ledger.

- **Voices & audio — ElevenLabs** (jam sponsor track): `eleven_turbo_v2_5`,
  `eleven_multilingual_v2` and `eleven_v3` dialogue takes for Petra, Dimitri,
  Anwar, the visiting chefs, the room chatter and the taste card (101 mp3s in
  `public/voice/`, ~2.5 MB); sound-generation SFX; music generation. Bake
  scripts: `scripts/elevenlabs-bake.mjs`, `elevenlabs-room.mjs`,
  `elevenlabs-chefs.mjs`, `elevenlabs-taste.mjs`, `assets/sfx/bake.mjs`,
  `assets/music/bake.mjs`. Manifests in `public/voice/*.json` remain the
  per-take record.
- **3D models — Meshy** (jam sponsor track): props and the brigade pilots
  (`meshy-t2.5`, `meshy-n1`, `meshy-7.1`, Motion Prime) under
  `public/models/` and `assets/meshy/`; pipeline in `docs/meshy-pipeline.md`.
- **3D models — Rodin (Hyper3D)** (jam sponsor track): the dining-room cast
  and venue props (`scripts/rodin/`), LOD/compress copies via
  `scripts/lod-characters.mjs`.
- **Art & models — fal** (jam sponsor track): nano-banana cast cards and
  receipt paper (`assets/fal/`), Trellis 2 mesh for the hero Wellington
  (`public/models/dishes/wellington-baked.glb`).
- **Art — Recraft**: band-biopic grain style, cast cards, food line art,
  playable heads and stamps (`assets/recraft/manifest.json`, 2026-11-18).
- **Kitchen equipment — Innerscene**: tongs, skillet and cooker, dedicated to
  CC0 1.0 (`assets/props/README.md`).
- **Fallback voices:** the earlier fal/Kokoro bake stays in
  `assets/voice/bake.mjs` as the synth fallback.

## Verification receipts

- `docs/deploy.md` — every deploy, its idempotency key and live smoke result.
- `docs/first-bite-plan.md` — the v44 "Taste the plate with the table" plan.
- `docs/design.md` — design record, including the v44 forgiveness audit.
- `docs/perf-frame-budget.md` — measured frame budget and draw counts.

## Inspiration

The tasting-spoon preview, the docket requirement chips, the staged tell and
the forgiveness envelopes are ideas adapted from **Gusteau's ("A Pinch of
Paris")**. No code or assets were copied; every system is implemented in this
repository against Mise's own simulation.

## Ground rules (from the jam)

- New game, made inside the jam window — reuses *ideas* only.
- Everything generated is baked into the bundle (review runs offline).
- No crypto, payments, accounts, ads or tracking. Mouse + keyboard.

## More

- Design: [docs/design.md](docs/design.md)
- Build plan: [docs/first-bite-plan.md](docs/first-bite-plan.md) · [docs/roadmap.md](docs/roadmap.md)
- Deploy log: [docs/deploy.md](docs/deploy.md)
- Docs index: [docs/README.md](docs/README.md) (research, history, archive)
