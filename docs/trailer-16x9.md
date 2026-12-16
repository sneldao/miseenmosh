# The 16:9 trailer — storyboard and capture plan

Why this exists: 15 of 17 sampled leaders on the catalog autoplay a film on
hover; Mise en Mosh shows nothing (`hv: null`, verified 11 Dec). The same cut
doubles as the trailer tile on the game page and the film judges meet first.
This is a gameplay hero cut for the catalog, not another Build-in-Public
making-of — the shelf already has that story in posts 07–08.

Status: cut, watched and registered (11 Dec). Master uploaded as trailer +
main trailer (media `684e6eb8-4bcb-4b10-8bd9-e9dc768b141d`, strip 2), hover
window set to 16.6–19.6 and cards enabled. Verified logged out: the catalog
card's `data-clip` is `hover-16600-19600.mp4` and it plays on hover.

## The spec

| Surface | Spec |
|---|---|
| Master | 1920×1080, 30 fps, H.264, 24 s, −16 LUFS / −1.5 dBTP |
| Hover film (`hv`) | 3–6 s silent, 854×480, loops clean — cut from the receipt take (stamp + chips → GILLIAM), not trimmed from the master |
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
| 16.2–19.2 | **Hover window (as cut)**: ACCLAIMED stamp lands on the receipt, chips CLOCKED THE INSPECTOR · FIVE STARS · SILENT SERVICE · STREAK ×9 | receipt (DOM), CDP screencast at 1.5× | review phase, stars 5, critic spotted | — |
| 19.2–22.0 | Verdict settles: "SPOTTED. NEVER SERVED." · YOU CLOCKED THEM — GILLIAM, the season-tour CTA inside the card | receipt hold | review phase | — |
| 22.0–24.0 | Title over live play (end card fades, no cut to black) | `wide`, slow push | live service continues behind | "MISE EN MOSH — play today's service" |

The hover is not trimmed from the master: the stamp's 0.8 s land-and-fade is
too short to survive a crop of the master. It is cut from the cast take
(`out/cast.mp4`, receipt settles at 12.26 s), a 3.5 s silent 854×480 crop-pan
— chips + ACCLAIMED stamp (cast 12.30–13.80) → GILLIAM + "YOU CLOCKED THEM"
(→ 15.80). One face, one stamp, the word CLOCKED in one loop. The master's
16.2–19.2 window now maps to the receipt shot (16.7–22.0); it still carries
the stamp and chips for anyone who scrubs there.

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

## Encode (as built, 11 Dec)

```sh
FF=~/.local/bin/ffmpeg        # static build with libass/drawtext
D=film/zaxis-video-01/v5

# master — concat segments (30 fps, 1920×1080, crf 14) to out/trailer/timeline.mp4,
# then captions + brass bed in one pass
cd $D && "$FF" -y -i out/trailer/timeline.mp4 -i ../music/fal-ramsay-brass-30s.wav \
  -filter_complex "[0:v]subtitles=tools/trailer-16x9.ass[v];[1:a]atrim=2:26,asetpts=PTS-STARTPTS,afade=t=in:st=0:d=0.8,afade=t=out:st=22.8:d=1.2,loudnorm=I=-16:TP=-1.5:LRA=11[a]" \
  -map "[v]" -map "[a]" -c:v libx264 -crf 18 -preset slow -pix_fmt yuv420p -r 30 \
  -c:a aac -b:a 192k -movflags +faststart -t 24 out/trailer-16x9.mp4

# hover — 3.5 s silent 854×480 crop-pan from the cast receipt take
"$FF" -y -ss 12.30 -t 3.5 -i out/cast.mp4 -vf "crop=540:304:x=682:y='if(lt(t,1.5),152,if(gt(t,3.2),676,152+524*pow((t-1.5)/1.7,2)*(3-2*(t-1.5)/1.7)))':exact=1,scale=854:480:flags=lanczos,setsar=1,fps=30" \
  -an -c:v libx264 -crf 18 -preset slow -pix_fmt yuv420p -movflags +faststart out/hover-854x480.mp4
```

Measured: master 24.000 s, 1920×1080, 30 fps, h264+aac, faststart,
−16.1 LUFS, true peak −3.7 dBTP. Hover 3.5 s, 854×480, 30 fps, no audio
stream. End titles are shadow-only (no outline) over the live last shot.

## Registration (verified CLI path, 11 Dec, CLI 0.13.18)

The platform hover is a **window of the uploaded video** (3–6 s, sound
stripped server-side) — there is no hover-file upload. Our 854×480 cut is a
social/fallback asset, not the `hv` source; the `hv` window is taken from the
master's receipt shot instead.

```sh
opengame media check out/trailer-16x9.mp4          # findings gate
opengame media add out/trailer-16x9.mp4 --trailer --main-trailer   # sets autoplaySrc
opengame media edit <video-id> --hover 16.6-19.6 --cards   # receipt: stamp → chips → GILLIAM
opengame media sync                                # applies page.gallery from opengame.json
```

`media sync` reads a `page.gallery` block in `opengame.json`; the deploy
itself never rewrites media, so the gallery stays versioned. Billboards and
OpenGame Originals placements are editorial-only — not available to us.

## Acceptance

- [x] Hover window legible at 854×480 with no audio: one face, one stamp,
      the word CLOCKED readable in one loop (ACCLAIMED lands at 0.1–0.5 s;
      chips row reads first, GILLIAM closes the loop).
- [x] Master is exactly 1920×1080, 30 fps, 24 s ± 0.5, faststart, audio under
      −16 LUFS / −1.5 dBTP (or silent). Measured −16.1 LUFS / −3.7 dBTP.
- [x] No HUD, no debug glyphs, no cursor, no letterbox bars; the title card
      sits over live play, never over black.
- [x] The catalog hover autoplays on the game page (verified logged-out).
      Catalog card (`.og-case`) carries `data-clip` =
      `hover-16600-19600.mp4`; CDP probe at 1280×2000, fresh profile, card
      hovered: preview `<video>` playing, t=3 s, loop, muted, 260×163.
      Platform-generated clip is 854×480, 30 fps, 3.0 s; frame check shows
      the ACCLAIMED stamp landing ~0.45 s in and the receipt running to
      GILLIAM.
- [x] Owner has watched the final cut before any upload or registration
      (approved 11 Dec).

Deliverables (11 Dec): `film/zaxis-video-01/v5/out/trailer-16x9.mp4`
(8.1 MB) and `film/zaxis-video-01/v5/out/hover-854x480.mp4` (0.9 MB).
