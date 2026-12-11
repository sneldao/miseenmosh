# The 16:9 trailer — storyboard and capture plan

Why this exists: 15 of 17 sampled leaders on the catalog autoplay a film on
hover; Mise en Mosh shows nothing (`hv: null`, verified 11 Dec). The same cut
doubles as the trailer tile on the game page and the film judges meet first.
This is a gameplay hero cut for the catalog, not another Build-in-Public
making-of — the shelf already has that story in posts 07–08.

Status: storyboard for owner approval. Nothing encoded, nothing uploaded.
Owner gates: approve this sheet, then any publish/registration.

## The spec

| Surface | Spec |
|---|---|
| Master | 1920×1080, 30 fps, H.264, 24 s, −16 LUFS / −1.5 dBTP |
| Hover film (`hv`) | 3–6 s silent window cut from the master, 854×480, loops clean |
| Tile | first frame of the hover window (inspector mid-bust), 16:9 |
| Audio | none required for hover (platform mutes it); master keeps the brass bed for the tile preview |

One unanswered question carries the cut: **who at this pass is the
inspector?** Open on the calm service, land on the clocked inspector and the
verdict — never show the inspector's face before the stamp.

## Shot list (24 s @ 30 fps)

| t | Shot | Camera | State cue | On screen |
|---|---|---|---|---|
| 0.0–2.4 | The pass works — plating, steam, brigade in motion | `wide` | service running, tickets flowing | — |
| 2.4–4.2 | A plate judged at the pass, sent back (match cut on the plate) | `pass` | `sendBack` one-shot | "EVERY PLATE IS A JUDGEMENT" |
| 4.2–7.5 | A cook visibly breaks: smug → smash → relief | `line` tight on the cook | `smug` → `smash` → `relief` one-shots on the bar grid | — |
| 7.5–10.2 | Station goes up: panic, smoke, ticket pile | `line` wider | `panic`; station fire visible | "ONE BAD CALL AND THE BRIGADE FEELS IT" |
| 10.2–13.8 | Walkout — apron off, one cook leaves the line | `exit` | `walkout` one-shot, Dimitri exits | — |
| 13.8–16.2 | The calm returns; a figure at the end of the line is being watched | `room` | inspector on the floor (existing floor actor) | "SPOT THE INSPECTOR" |
| 16.2–19.2 | **Hover window**: clocked inspector + the flaming pass | `pass`, low angle | `spotted: true`, inspector reveal line | "CLOCKED" stamp arm |
| 19.2–22.0 | Verdict: the receipt card lands on the pass | `cloche` push-in on the receipt | review phase (stars visible) | four gold chips: CLOCKED THE INSPECTOR · STREAK ×9 · SILENT SERVICE |
| 22.0–24.0 | Title over live play (end card fades, no cut to black) | `wide`, slow push | live service continues behind | "MISE EN MOSH — play today's service" |

Hover window = master 16.2–19.2 s. If the inspector reveal lands shorter in
the take, take 16.5–18.5 s + the first 0.7 s of the verdict — the loop must
read in one glance at 854×480: one face, one stamp, the word CLOCKED.

Craft rules from the teaser bar: every beat has a deliberate subject; no
dashboard walkthrough, no silent motion graphics; the stamp is the only
"graphic" and it is a game object, not an overlay.

## Capture plan

The rig already exists from the Z-axis entry (see
[z-axis-next-steps](../../docs/z-axis-next-steps.md) and
`film/zaxis-video-01/v5/tools/harness.mjs`):

```sh
# from film/zaxis-video-01/v5 (Chrome headless via cdp.mjs, real store)
MM_VIEW=landscape MM_BEATS=tools/beats-landscape-3.json \
  node tools/harness.mjs take      # → raw/land-*.mp4, 1920×1080 (1280×720 CSS × 1.5)
```

- Poses available: `wide`, `pass`, `line`, `exit`, `room`, `cloche`,
  `anwar`, `petra-glyph`, `relief-a/b` (harness `POSES`). The storyboard uses
  six of them; no new poses are needed except a `pass-low` variant (same
  `pass` position, fov 38, look at the inspector's eyeline) for 16.2–19.2 s.
- The beats file stages real store actions (`window.__game`), the same
  mechanism the reaction clips used — the cut shows state-fired motion, not
  a timeline.
- **Recapture on the current build.** The existing landscape raws
  (`raw/land-service-wide.mp4`, `raw/land-walkouts.mp4`) are 8 Dec, before
  Season 2, the receipt card and the stamped review. Those stay as reference;
  the trailer needs v37 footage.
- Harness targets `http://localhost:5173/?capture=1.5`. Port 5173 is often
  occupied by other local projects — either run Mise there for the take or
  parameterise the URL (one-line change) and keep this command in the doc.
- `?capture=1.5` hides nothing by itself; the harness hides the DOM HUD by
  removing non-canvas root children, so no debug affordances can leak into
  frame. Verify each take's contact sheet before cutting.

## Encode

```sh
FF=~/.local/bin/ffmpeg        # static build with libass/drawtext
# master: concat the selected takes to 24 s, grade flat, burn title/subtitles with libass
# hover: same timeline, silent, scaled
"$FF" -i out/trailer-16x9-silent.mp4 -vf "trim=16.2:19.2,setpts=PTS-STARTPTS,scale=854:480:flags=lanczos" \
  -an -c:v libx264 -crf 20 -pix_fmt yuv420p -movflags +faststart out/hover-854.mp4
```

Loudness for the master with the fal bed: `loudnorm I=-16 TP=-1.5`, 0.8 s
in / 1.2 s out. Measure with the same ffmpeg (`-af ebur128`) — do not trust
the mux.

## Registration (verified CLI path, 11 Dec, CLI 0.13.18)

```sh
opengame media check out/trailer-16x9.mp4          # findings gate
opengame media add out/trailer-16x9.mp4 --trailer --main-trailer   # sets autoplaySrc
opengame media edit <video-id> --hover 16.2-19.2 --cards
opengame media sync                                # applies page.gallery from opengame.json
```

`media sync` reads a `page.gallery` block in `opengame.json`; the deploy
itself never rewrites media, so the gallery stays versioned. Billboards and
OpenGame Originals placements are editorial-only — not available to us.

## Acceptance

- [ ] Hover window legible at 854×480 with no audio: one face, one stamp,
      the word CLOCKED readable in one loop.
- [ ] Master is exactly 1920×1080, 30 fps, 24 s ± 0.5, faststart, audio under
      −16 LUFS / −1.5 dBTP (or silent).
- [ ] No HUD, no debug glyphs, no cursor, no letterbox bars; the title card
      sits over live play, never over black.
- [ ] The catalog hover autoplays on the game page (verified logged-out).
- [ ] Owner has watched the final cut before any upload or registration.
