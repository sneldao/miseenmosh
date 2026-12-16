# Post 08 — "We couldn't afford a trailer"

Slot 08 of ten. A ≥40 s Build-in-Public cut about the entry, built 9 Dec 2026
on the free HappyWan week and recut 10 Dec as a 40.6 s reaction-led energy
cut. Concept shots are HappyWan generations and are labelled on screen; the
gameplay block is the shipped build.

## The clip

- Master: `docs/devlog/media/zaxis-08-energy.mp4` — 1080×1920@30, 40.6 s,
  25.2 MB, −15.4 LUFS integrated / −2.1 dBTP. (Replaces the unposted 53.4 s
  `zaxis-08-happywan.mp4`; that file is still in `media/` for reference.)
- Encoded locally with the static ffmpeg build (libass + drawtext); fonts
  bundled in `film/zaxis-bip-08/fonts/`.
- Source project: [film/zaxis-bip-08](film/zaxis-bip-08) (`build-energy.sh`,
  `tools/bip08-energy.ass`, `clips/`).
- Structure (energy cut): chaos cold open on the line (1.2 s hits on the
  braam) → the Meshy-homage dream flash (three concept shots, labelled on
  screen) → six character reactions cut on the 1.6 s bar grid over live
  gameplay (smug, smash, relief, flinch, panic, walkout — each a real
  `stage:` one-shot from the shipped build) → cloche drop on the second braam
  → end card fading over live play.
- Concept shots in the flash are the free-week HappyWan generations (fal,
  `alibaba/happy-wan`, native 9:16 1080p): `b-walkout` 9 s brigade walkout ·
  `c-apron` 4 s apron mid-flight · `d-cloche` 6 s cloche lift. The on-screen
  chips say `CONCEPT: AI-GENERATED` and `9:16 · TEXT→VIDEO` — they do not
  claim Meshy made the video; Meshy's role in this entry is the 3D character
  pipeline inside the gameplay you see.
- Gameplay takes are the current v5 raws; relief was reshot mid-session with
  the mood glyph fully in frame (`raw/r-relief-b.mp4`), and the two SAUCE-
  station hero beats are punched in 1.25×.
- Audio: brass bed `fal-ramsay-brass-30s` under ElevenLabs stems (braam ×2,
  riser, screams, scratches, trombone, printer, chaching, ambience) and a
  low-passed 33–39 s coda. The brass source fades out from 26 s, so the bed
  splices an 8-beat copy of the groove (13.19–16.39) at the bar line 25.99
  to keep the pulse under the last reaction cuts; measured after the fix the
  bed holds ~−17 dB mean through 28.5 s, then a ~1.4 s suck-out into the
  30.0 s braam.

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
- [x] Posted — 10 Dec 2026, 10:28, from @papajimjam:
      https://www.tiktok.com/@papajimjam/video/7717620255585062165 — public,
      branded-content + AI-generated labels on, cover at 0:34.
- [x] Registered — post **1156755** in the entry's Step 4, submitted
      10 Dec 2026, 15:23 UTC, status **Reviewing** (passed all automatic
      checks).
- [x] Portable — clip in `docs/devlog/media/`, copy in this file.
- [x] Trend check — done 9 Dec via Monid's new free social API (11 free
      calls across TikTok/YouTube/Reddit and the owner's account; $0.0000
      total). Verdict: the hook holds — confession + before/after are the two
      structures with measured traction this month. Evidence:
      [research/trend-08](research/trend-08/README.md).
- [x] Nothing known-broken on camera — mood-glyph clip fixed (relief reshot
      with FOCUSED fully in frame), hero beats punched in, dining-room wide
      kept short, no waiter lane beat, `?debug` affordances out of frame.
- [x] Connect the TikTok account to the entry — bio-code check, done
      10 Dec 2026: `O1LWG2` sits at the end of the @papajimjam bio
      ("vibes\n\nO1LWG2"); verification passed; the code can be removed now.

## Rejected 11 Dec — Step 4 wants voice-over or captions

Meshy's review refused post 1156755: "your post has to Include voice-over or
on-screen captions that explain the video." The energy cut's chips only
*label* the concept block; nothing told a viewer what they were watching.

Recut ready (12 Dec) and **posted 13 Dec 2026**:
`docs/devlog/media/zaxis-08-voiced.mp4` —
same 40.6 s cut with a six-line narrator voice-over (ElevenLabs, George) and
burned-in captions transcribing the read. Bed is sidechain-ducked under the
voice; master 1080×1920@30, h264+AAC 44.1 kHz, 24.4 MB, −14.6 LUFS /
−2.1 dBTP (was −15.4). Source: [film/zaxis-bip-08](../../film/zaxis-bip-08)
(`tools/gen-vo.mjs`, `tools/build-voiced.sh`, `tools/bip08-voiced.ass`,
VO stems in `out/vo/`). Frame checks: caption band sits at y≈1620, clear of
the burned end card and the chips.

Voice-over script (timed to the cut):

- 0.35: "One scream can empty this kitchen. Mise en Mosh."
- 4.30: "Opening shots are AI concepts, labelled — not gameplay."
- 8.55: "What you see now is the shipped build: five generated cooks, rigged
  and animated from Meshy clips."
- 16.00: "Send a plate back and a cook breaks. Push morale and the brigade
  walks out. Every reaction fires from game state — never a timeline."
- 26.45: "Ten text-to-motion tasks, six props, five bodies. About four
  hundred kilobytes."
- 32.20: "Mise en Mosh. Free in your browser. Made with Meshy. Play it
  today."

Posted 13 Dec 2026 from @papajimjam (owner approved the cut first):
https://www.tiktok.com/@papajimjam/video/7718701333209042196 — same copy,
`Disclose post content` → `Branded content` + `AI-generated content` labels
on, cover uploaded from the 0:34 end-card frame (extracted still, 1080×1920),
visibility Everyone. TikTok Studio showed "Content under review" right after
posting (its own pipeline, not Meshy's). The rejected post 1156755 stays
public and unedited.

Step 4 re-registered 13 Dec 14:29 UTC (owner said go): post **1157199**,
status **Reviewing**, both "One last check" confirmations (organic engagement,
PayPal) ticked. Posted 08:23 UTC per the dashboard. Slot accounting is
unclear for a rejected re-entry — assume it costs slot 09 unless the
dashboard reopens 08 (see the ledger).

## Posted (10 Dec 2026)

Live from @papajimjam at 10:28:
https://www.tiktok.com/@papajimjam/video/7717620255585062165

Caption is the copy below; branded-content disclosure and the
AI-generated-content label are on; cover is the 0:34 frame (cloche + MISE EN
MOSH title over live play). Day-1 view log (free `sft` endpoint): 0/0/0/0 at
10:30Z; day 2 (11 Dec 14:36Z): 109/0/0/0 — first For-You distribution, no
likes/comments/shares yet.

Registered the same day: @papajimjam verified against the entry via bio code
`O1LWG2` (TikTok's public profile carried the code at 15:20 UTC), then the
URL was submitted through Step 4 with both attestations (organic engagement;
valid PayPal within 14 days of settlement). Post **1156755**, submitted
15:23 UTC, status **Reviewing** — automatic checks passed, awaiting Meshy's
manual review.

Payout is verified too: `dropevents@hotmail.co.uk` confirmed by inbox code
(`Q090B4`) on 10 Dec — "Email verified … now your payout account."

## Owner steps (remaining)

1. Optional amplification, allowed by the rules (paid boosting is not):
   paste the note below into Meshy's community/Discord now that the post is
   live.
2. Leave public and unedited until 31 Jan 2027; no paid boosting. Keep the
   view log running: `tools/bip-views.sh <posted-url>` on day 3, then weekly
   until 31 Jan (days 1–2 are logged; next checkpoint day 3, then weekly;
   appends to
   [research/trend-08/views.csv](research/trend-08/views.csv) at $0 per call).

## Amplification note (owner sends — nothing is posted by us)

> Made a 40 s Build-in-Public video for our Z-Axis entry: AI-concepted shots
> from the free HappyWan week (labelled on screen so nobody mistakes them
> for gameplay), the Meshy pipeline that built the real brigade, then the
> shipped game itself. Live on TikTok from @papajimjam: <posted URL>.
> Made with @MeshyAI · #ZAxisAwards. If it fits the community showcase, a
> share would mean a lot — the game is free to play.

Why this wording: it leads with the making, states the concept/gameplay split
up front (the anti-slop posture the data rewards), and asks for a share
without implying payment.
