# Growth plan — the plays problem

Written 11 Dec 2026 after a pass over the live OpenGame catalog (1,136 games)
and 17 leading game pages, ahead of Jam #1 close (18 Dec 2026, 23:59 PT).
Companion read: [season-2.md](season-2.md).

## The measurement

- **Most played sort:** Mise en Mosh is card 53 of 1,136 (52nd game, top ~5%).
- **Plays sampled on game pages, 11 Dec:** Mise en Mosh 73 · Lost Marbles
  ~8.2k · OG Snipes ~2.5k · Scrapfall ~1.7k · Last Contact ~1.6k ·
  A Journey 866 · Lullwood 729 · The After Market 521.
- The two outright leaders (Super Mario Zombies ~41k, Karen Warfare ~24k)
  are a mod and a decomp — not jam-eligible. The jam scores five craft
  criteria equally (creativity, depth, fun, performance, visual fidelity);
  plays are not one of them. For 18 Dec, this is a conversion problem,
  not a judging problem.

## What earns plays on this platform

| Primitive | Evidence in the top 60 | Ours |
| --- | --- | --- |
| Hover film on the catalog card | 15 of 17 sampled leaders have one (`hv` set); the rest of the card is still | `hv: null` — static cover |
| Player-count chip + lobbies | 16/60 advertise 1–NP (Karen 1–4, Property Damage 1–8, Coilheart 1–16); the chip is itself a hook | "Single player" |
| Serial portfolio cross-promo | @fate 13/60, @meticulai 5/60, @ball-zee 3/60 — new releases inherit each other's audience | one game |
| IP / meme recognition | the entire top 2 | n/a (original) |
| Named cast as the hook | "Karen", "Jimothy", "Ol' Grandpa" in the title | Le Mosh / Mosh & Son on the poster, not in the hook |
| Instant start | leaders go frame 1 → playing | poster → click → briefing |
| Meta loops + leaderboards | LEVEL / STICKERS / WINS loops | stars, season tour, 13 achievements (already strong) |

## Why we're at 73 — not a craft problem

1. The only discovery surface shows a still image.
2. Solo-only: no invite coefficient, and the social promise a "1–4P" chip
   makes before anyone clicks.
3. The primary CTA asks for a nine-night residency; the 150-second sample
   is a ghost button inside the menu.
4. One game against portfolios that cross-feed.
5. Niche genre at the head of a list sorted by recognition.
6. No external funnel yet — catalog placement only.

## Execution plan, ranked by leverage

### P0 — Arcade-first front door (hours) — DONE (uncommitted)

For a visitor with no save, the primary button starts the 150-second
service; the nine-night residency becomes the secondary button. Returning
players keep `CONTINUE — NIGHT n` as primary. Enter (autoFocus) starts the
slice, matching the leaders' one-key start. The residency secondary got a
readable style because the old ghost style vanished on the dark kitchen.

- Files: `src/hud/HUD.tsx` (title block), `src/game/introCopy.ts` (copy),
  `src/ui.css` (`.title-secondary`).
- Verified: 344/344 tests, `tsc -b` and production build clean on the
  sandbox; local fresh-session QA shows `PLAY TODAY'S SERVICE — 150s`
  primary, legible `TAKE THE PASS — NINE NIGHTS` secondary, and Enter lands
  in the arcade briefing (150s / 1 inspector / 0 saves). Copy later
  tightened by P3 to the daily service.

### P1 — Shareable moment: the service receipt (1 day) — DONE (uncommitted)

The end-of-service review now names up to four rare beats as gold-stamped
chips (CLOCKED THE INSPECTOR rarest-first, FIVE STARS, SILENT SERVICE,
STREAK ×n, BRIGADE INTACT, NOTHING SENT BACK, NOTHING SMASHED — clean-line
claims need ≥8 covers), the receipt copy carries day key, moments, house
signature and a `Beat my pass — <play URL>` line, and the card stamps
TODAY'S SERVICE with the UTC day. The SDK has **no** clip/share API
(`og.invite` only); the shelf Record button is platform-side, so the in-game
side is copy text plus a hint that a run can be recorded from the shelf
toolbar. A creator can also feature one own recording on the gallery with
`opengame media add-recording`.

- Files: `src/game/receipt.ts` (new), `src/game/receipt.test.ts` (new),
  `src/hud/HUD.tsx` (ReviewCard), `src/ui.css` (`.receipt-moments`).
- Verified: sandbox `tsc -b` + production build clean, 356/356 tests; local
  QA shows the daily header, four chips, COPY RECEIPT → COPIED, and the
  title reset clearing `dailyKey`.

### P2 — Card film (1–2 days, path verified) — STORYBOARD READY (owner-gated)

15 of 17 sampled leaders autoplay a film on hover. Verified mechanics
(11 Dec, CLI upgraded to 0.13.18):

- `hv` is the game's **hover video**, chosen from one of the game's own
  gallery videos: 3–6 s window, encoded 854×480 silent loop
  (docs.opengame.io/guides/game-page). Not generated from player clips.
- The creator path is `opengame media check <file>` →
  `opengame media add <file> --trailer --main-trailer` →
  `opengame media edit <id> --hover 12.5-17 --cards`. `--main-trailer`
  also sets `autoplaySrc` (showcase), which only one catalog game has.
- To keep it versioned: a `page.gallery` block in `opengame.json`, applied
  by `opengame media sync` (never by a deploy).
- Editorial billboard films (`assets.opengame.gg/films/billboard-*`) and
  "OpenGame Original" placement are **not available to creators**.

Needed: a 16:9 1920×1080 master, 5–60 s, 24–60 fps. The existing Z-axis
cuts are vertical 1080×1920, so this is a new master, not a re-wrap. The
film doubles as the trailer tile judges see. Storyboard gate before encode.

- [trailer-16x9.md](trailer-16x9.md): 24 s shot list (calm pass → sent
  back → smug/smash/relief → panic → walkout → inspector → clocked → receipt
  verdict → title over live play), hover window 16.2–19.2 s encoded 854×480
  silent, capture via the existing `MM_VIEW=landscape` harness on the
  current build, encode/registration/acceptance gates. Owner approves the
  sheet, then the cut; nothing encoded or uploaded.

### P3 — Daily seeded service (2–3 days) — DONE (uncommitted)

One fixed-seed service per UTC day. The arcade front door now starts
today's service (`dailyKey` = UTC date, FNV-1a → mulberry32), the briefing
says so, the review is stamped TODAY'S SERVICE — YYYY-MM-DD, and the run
submits `daily_stars` (best stars by day key) so the board is a comparison
rather than a score. Leaving the daily restores the residency's own dice.
Same seed for every player: verified in `service-review.test.ts` (two
entrances → identical key and RNG sequence, career start unseeded) and by
local QA (`2026-12-11` in both the store and the review header).

- Files: `src/game/seed.ts`, `src/game/seed.test.ts` (new), `src/game/state.ts`,
  `src/game/og.ts`, `opengame.json` (board `daily_stars`), `src/game/introCopy.ts`,
  `src/hud/HUD.tsx`, `src/ui.css`.

### P4 — Pass-and-play 1–2P (post-jam)

Two players at one keyboard alternating stations. Makes the catalog chip
read 1–2P — the strongest non-IP hook on the platform. The chip comes from
the manifest `players` field (`{ mode: "private", min: 1, max: 2 }`); our
current `players: "single"` is why the index shows `pm: "solo", mx: 1`.
Too large to risk before 18 Dec.

### P5 — External clip cadence (owner-gated)

Three vertical cuts from real play: inspector bust, perfect service, one
chef voice line. Posted from the owner's accounts only, after owner review,
zero spend.

## Metrics

- Plays on the game page; position on the Most played sort.
- Clips tab presence; leaderboard entries per day.
- Arcade starts vs residency starts (feed line already marks ARCADE SLICE;
  add a lightweight local counter only if it stays out of the bundle cost).

## Non-goals

- Chasing plays before 18 Dec at the cost of jam craft.
- Any paid promotion. Every public clip gets owner review first.
