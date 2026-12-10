# Post 08 — "We couldn't afford a trailer"

Slot 08 of ten. A ≥40 s Build-in-Public cut about the entry, built 9 Dec 2026
on the free HappyWan week. Concept shots are HappyWan generations and are
labelled on screen; the gameplay block is the shipped build.

## The clip

- Master: `docs/devlog/media/zaxis-08-happywan.mp4` — 1080×1920@30, 53.4 s,
  40.5 MB, burned captions, −15.0 LUFS integrated / −1.2 dBTP.
- Encoded on `video-archive` (2 vCPU, Ubuntu ffmpeg 6.1 + libass) to keep the
  Mac free; fonts bundled in `film/zaxis-bip-08/fonts/` (Courier New Bold from
  the repo, Georgia Bold from this Mac) so the render is reproducible there.
- Source project: [film/zaxis-bip-08](film/zaxis-bip-08) (`build.sh`,
  `tools/bip08.ass`, `clips/`, `shots.json`).
- Structure (the "show the making" angle): start (concept) → three WIP stages
  (AI concept → Meshy pipeline → shipped build) → finished, ending on the live
  link card.
- Concept shots (fal, `alibaba/happy-wan/text-to-video`, 9:16 1080p):
  `a-opener` 6 s ticket-rail push-in · `b-walkout` 9 s stylised brigade
  walkout · `c-apron` 4 s apron mid-flight · `d-cloche` 6 s cloche lift.
  Gameplay block reuses the verified v5 raw trims (cook-c 1.0–5.2, wide
  3.0–5.8 and 10.0–13.4, petra 8.6–10.2, exit 9.6–12.6).
- Audio: fal land-underscore trimmed to 53.4 s under ElevenLabs stems
  (braam ×3, riser, scream, scratch, trombone, chaching, printer).

## Copy (TikTok first; same master for X/IG/YT)

```
We couldn't afford a trailer, so we generated the kitchen we wish we could build — then showed you the one that actually shipped.
You're the chef at the pass. One scream at a time, morale drops and the brigade walks out on its own.
5 Meshy bodies · 5 motion tasks · 10 credits each · 6 props · 60–90 KB GLB each
Play it: https://opengame.io/g/9i7mjkmdx4
Made with @MeshyAI. #ZAxisAwards #ad
```

Disclosure `#ad` is in the post, not a reply. Concept shots are HappyWan
generations and the video says so on screen; gameplay is the shipped build.

Hook check (9 Dec): AI-gamedev before/afters pull 683K+ views while
Meshy-brand hooks top out around 126K — keep the tool name in the copy (and
the required tags), not the opening line. Do not switch to a "Can AI…?"
opening; that format is carried by 4M-view channels.

## Gate (from [build-in-public.md](build-in-public.md))

- [x] Features the entry — 15 s of shipped gameplay plus two Meshy pipeline
      stills; the concept block is labelled "AI CONCEPT — NOT GAMEPLAY".
- [x] Eligible platform — master is platform-neutral 9:16; post from an owned
      account (TikTok @papajimjam first).
- [x] Copy carries `#ZAxisAwards`, `@MeshyAI` and `#ad`; link is the live build.
- [ ] Registered — paste the posted URL into the entry's Build in Public step
      **after** posting (owner step).
- [x] Portable — clip in `docs/devlog/media/`, copy in this file.
- [x] Trend check — done 9 Dec via Monid's new free social API (11 free
      calls across TikTok/YouTube/Reddit and the owner's account; $0.0000
      total). Verdict: the hook holds — confession + before/after are the two
      structures with measured traction this month. Evidence:
      [research/trend-08](research/trend-08/README.md).
- [ ] Nothing known-broken on camera — dining-room wide kept short; no waiter
      lane beat; `?debug` affordances out of frame.
- [ ] Connect the TikTok account to the entry once (OAuth step on the
      submission page) when registering.

## Owner steps (nothing is posted yet)

1. Watch the cut: `docs/devlog/media/zaxis-08-happywan.mp4`.
2. Upload manually from @papajimjam with the copy above (trend check is done).
3. Connect TikTok on the entry, paste the URL into Build in Public, record it
   in the ledger.
4. Start the free view log right after posting:
   `tools/bip-views.sh <posted-url>` — run it on day 1, day 3,
   then weekly until 31 Jan; it appends to
   [research/trend-08/views.csv](research/trend-08/views.csv) at $0 per call.
5. Optional amplification, allowed by the rules (paid boosting is not):
   paste the note below into Meshy's community/Discord once the post is live.
6. Leave public and unedited until 31 Jan 2027; no paid boosting.

## Amplification note (owner sends — nothing is posted by us)

> Made a 53 s Build-in-Public video for our Z-Axis entry: four AI-concepted
> shots from the free HappyWan week (labelled on screen so nobody mistakes
> them for gameplay), the Meshy pipeline that built the real brigade, then
> the shipped game itself. Live on TikTok from @papajimjam: <posted URL>.
> Made with @MeshyAI · #ZAxisAwards. If it fits the community showcase, a
> share would mean a lot — the game is free to play.

Why this wording: it leads with the making, states the concept/gameplay split
up front (the anti-slop posture the data rewards), and asks for a share
without implying payment.
