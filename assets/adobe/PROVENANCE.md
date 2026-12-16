# Adobe asset pack — provenance

Generated 2026-12-07 during the Adobe Creative Cloud Pro trial, browser-only
(no desktop installs). Composited locally with Pillow
(`/Users/udingethe/Dev/tools/assetforge/miseenmosh_assets.py` — re-runnable).

## Generation

- Tool: **Adobe Firefly web** (firefly.adobe.com), model **Gemini 3.1
  (Nano Banana 2)** inside Firefly, 2K resolution, auto aspect.
- Cost: 20 generative credits per image (2 images for this project).
- `keyart-pass-raw.png` (3168×1344) — prompt: wide cinematic key art, chaotic
  kitchen pass pushed right, hand-cut collage cooks, carved linework, 1970s
  cookery-book paper, dark quiet negative space left for title. Chosen to match
  the locked art direction (Gilliam collage / linocut / 70s cookery paper);
  it extends the Recraft system, it does not replace it.

## Composited deliverables

| file | use |
| --- | --- |
| `title-card-1920x1080.png` | key art + title typography — jam page hero, posts |
| `end-card-1920x1080.png` | "The chef has been asked to leave his own restaurant." — the clean end card the Z-Axis video notes asked for |
| `og-card-1200x630.png` | social/OG card for posts and any future landing page |
| `vertical-endcard-1080x1920.png` | end frame for 9:16 TikTok/Shorts Z-Axis clips |

Type: Palatino + Courier New (system fonts — no Adobe Fonts dependency, so
nothing breaks after trial cancellation).Colours: cream paper `#f2e7d2`,
amber `#d4af74` sampled from the art.

## Licensing notes

- Firefly-generation with a partner model (Gemini/Nano Banana): Adobe's
  commercially-safe guarantee covers Firefly's own models; partner-model
  outputs are subject to the partner terms surfaced in the app. These assets
  are promotional, not in-game, so risk is low either way.
- Everything is exported locally — no dependency on Adobe cloud libraries.

## Sound effects — `sfx/` (2026-12-07)

Generated with **Adobe Firefly Generate Sound Effects** (Firefly Audio Model —
Adobe's own model, marketed as commercially safe, unlike the partner-model
images). 10 credits per generation, 4 variations each; two variations per
sound kept here. Duration slider was at ~28s, so files are full-length beds —
trim transients to taste during the audio pass (ffmpeg is fine, no Adobe
dependency). Originals downloaded as WAV, compressed to MP3 V3 for bundle
weight; WAVs not retained.

| file | prompt essence |
| --- | --- |
| `ticket-printer-v1/v2.mp3` | dot-matrix order printer chattering, kitchen behind |
| `pan-slam-v1/v2.mp3` | heavy pan slammed on steel pass, metallic clang |
| `ticket-rip-v1/v2.mp3` | order ticket ripped off the rail, close mic |
| `fire-flare-v1/v2.mp3` | gas flare-up whoosh, wok fire roar |
| `dining-murmur-v1/v2.mp3` | dining-room walla, cutlery, glassware — bed for service |

Candidates for the one-interrupt-at-a-time rule: printer = tickets arriving,
rip = ticket stamped/done, pan-slam = mistake/tyrant beat, flare = fire event,
murmur = service bed underneath everything.

## Music — `music-intro-riff-v1.mp3` (2026-12-07)

Generated with **Adobe Firefly Generate Music** (Firefly Music Model — Adobe's
own, "universally licensed" per Adobe, commercially safe). 20 credits/minute;
60s track. Tags: metal style / intense vibe / trailer purpose — the grimy
adrenaline bed for title or Z-Axis cold-opens. WAV master converted to MP3 V2;
not retained. One of four variations; the other three are retrievable from the
Firefly project history within 12h of generation if wanted.

## Batch 3 — video + extended SFX (2026-12-08)

### title-loop.mp4 / title-loop-vertical.mp4
- 8s 720p image-to-video loop, Veo 3.1 Fast inside Firefly, first frame = keyart-pass-raw.png
- Flaming pan toss, tickets flying off the pass rail, steam — linocut style holds throughout
- vertical = ffmpeg center-crop derivative, no extra credits
- Veo is a partner (Google) model — third-party terms apply; use for promo/jam-page hero, not as in-game art
- cost: 160cr

### sfx batch 2 (10cr per generation, 4 variations each, best 2 kept)
- sauce-whisk — frantic whisking (the sauce interrupt)
- service-bell — brass pass bell (order-up / cha-ching layer)
- doorbell-entry — restaurant door chime (inspector/critic entry warning)
- inspector-pen — ominous pen scratching (the inspector writing)
- these are Adobe's own Firefly audio model — commercially safe, unlike partner image/video models

## comedown.mp3 (2026-12-08, Adobe Firefly music, 20cr, 60s loop)

Tags: calm + peaceful + lofi + meditation. The review-card bed — plays under
review/ending phases (wired: src/game/sound.ts `updateComedown`, driven from
src/scene/Ambience.tsx). Lives at public/audio/comedown.mp3. The house band
plays the service; the comedown is the morning after. Adobe's own music
model — commercially safe.
