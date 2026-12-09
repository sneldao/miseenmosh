# Video 01 — "the chef has been asked to leave his own restaurant"

Film 01 of the campaign — it spends one of ten contest slots, booked as slot 07
in the [ledger](devlog/build-in-public.md). TikTok first. Catastrophe format,
not making-of: this film's job is reach, and the pipeline story gets its own
slots later. Terms and platform rationale:
[research/z-axis.md](research/z-axis.md); series allocation and the other
episodes: [z-axis-series.md](z-axis-series.md).

## Build status — v2 cut exists (7 Dec)

`film/zaxis-video-01/v2/out/zaxis-01-v2.mp4` — 23.0 s, 1080×1920, 30 fps,
full mix. Beat map, craft notes and the source-truth finding are in
[film/zaxis-video-01/NOTES.md](../film/zaxis-video-01/NOTES.md). Two things
this doc's shot list got wrong, now corrected by the footage:

- The existing chaos capture holds only ~4.2 s of gameplay; the walkouts are
  evidenced by the log line ("PETRA WALKED. DIMITRI WALKED. / Scream #14.
  It's working less."), never by footage. A held frame on that log replaces
  the planned walkout shot.
- The in-game review card already says "The chef has been asked to leave his
  own restaurant." — the series line is the game's, not an invented caption.
  The cut still re-types it on a clean end-card so it can be brand furniture.

The v2 cut proves the edit language end-to-end. The re-shoot
([capture brief](z-axis-capture-brief.md)) replaces the gameplay band only.

## The one sentence

A chef sim where you're the tyrant: three cooks walk out mid-service and the
receipt says the chef has been asked to leave his own restaurant.

## What is actually working (TikTok, checked 2 Dec)

Four keyword searches through `monid` (`anyapi /tiktok.search_keyword`,
$0.0006 each), top posts by views:

| Query | Top result | Pattern |
|---|---|---|
| cooking game | 25.4M · 27 s · "Rip fingers" #cookingclash #vr | VR slapstick, physical comedy |
| cooking game | 9.3M · 27 s · "Cute games to download" | listicle |
| chef game sim | 4.4M · 60 s Cooking Simulator | familiar sim, reaction |
| chef game sim | 979k · 21 s · "so much fire it broke the game" | **failure comedy** |
| chef game sim | 429k · 93 s · "First Day As A Chef" | first-person framing |
| restaurant chaos game | 1.7M · 31 s Cooking Clash | "how chaotic" framing |
| restaurant chaos game | 675k · 13 s · "rats rats rats" #indiedev | terse, absurdist |
| restaurant chaos game | 2.7k–9k · 25–41 s | **the realistic floor for an unknown indie** |

Three conclusions that change the brief:

1. **Length 24–28 s, not 14.** The breakout cluster is 20–28 s; the 13–15 s
   clips that hit are either VR or one-hit gags.
2. **Failure beats craft.** "It broke the game", "how chaotic", "rip fingers"
   — the register that travels is things going wrong, not a tidy loop.

   `oriane.xyz` says the same thing from the other end (2 Dec). A
   spoken-words search for cooking-gameplay clips returned **99 videos,
   20.2M total views, 6.3% engagement**: the corpus is dominated by
   Overcooked co-op chaos framed as relationships breaking — "family bonding
   ends in screaming", "all the relationships you destroyed playing
   Overcooked" — plus panic dialogue as the hook ("cut I'm panicking ah I
   threw it away") and cast-choice prompts ("Choose your character! Who are
   you picking to help you?", 14.3K). The calibration that matters: **a big
   account's routine gameplay posts sit at 6.8–14.3K** (OfflineTV's Overcooked
   clips) — our $60–$75 tiers (2k–10k views) are exactly that band, so the
   plan is to post _at_ the working register, not above it.
3. **VR owns the physical comedy** (Cooking Clash holds four of the top five).
   We cannot out-hands a Quest. Our edge is the thing VR can't do: **characters
   that quit** and **a receipt that judges you**.

## Format

- **9:16, 24–26 s, loopable.** Hook lands by 1.5 s; the receipt is the last
  frame and the first frame is the same rail, so it loops without a seam.
- **No talking head, no logo, no tutorial.** Text overlays only, in the game's
  own print style.
- **Sound:** one impact on the scream, silence on the empty stations, a hard
  sting on the receipt. Trending audio is worth testing on slot 02 — slot 01
  needs the audio to carry the joke.

## Three deliveries, one master

One capture feeds three platform posts (research: 7 Dec, in
[z-axis-series.md](z-axis-series.md)). The master below is the TikTok and
Shorts film; X gets its own 14–15 s re-cut.

| | TikTok (A) | YouTube Shorts (B) | X (D) |
|---|---|---|---|
| Length | 24–26 s master, loop seam at the rail | same master | 14–15 s re-cut: rail + overlay (0–1.5), scream/flinch/apron (1.5–4), two more walkouts (4–8.5), receipt (8.5–11.5), AI overlay (11.5–14); drop shot 5 |
| First frame | packed rail + overlay "I screamed once. Three cooks quit." | same | same, held 1.5 s max |
| Copy | caption below, ≤5 tags, `#ad` in caption + branded-content toggle | title "Chef game where your staff can quit mid-service (AI-generated cooks)"; description 2 lines + link; pinned comment; paid-promotion box | "my chef game, 15 seconds: your staff can quit mid-service, and the receipt fires you." + tags; link in first reply; receipt line repeated in caption (card may be illegible in-feed) |
| Order | first | +48 h | Saturday, `#screenshotsaturday` |

The receipt is the loop seam on TikTok and Shorts (last frame → packed rail),
so don't trim the tail below 24 s. X doesn't loop and doesn't need the calm —
that beat is what makes X viewers think the video has frozen.

## Shot list (re-timed to sabre, 2 Dec — ensemble cut)

Contractor captures gameplay only: [z-axis-capture-brief.md](z-axis-capture-brief.md)
(self-contained, send them that doc). Brigade faces come from existing stills.

| # | In | Out | Shot | Source |
|---|---|---|---|---|
| 1 | 0.0 | 2.0 | ticket rail packed, printer chattering and stopping dead (thumbnail frame) | capture |
| 2 | 2.0 | 6.0 | SCREAM pressed → nearest cook **flinches**; apron rip, throws it down, walks out | capture, 3+ takes |
| 3 | 6.0 | 12.0 | second + third cooks walk; tickets still printing | capture |
| 4 | 12.0 | 18.0 | empty stations, calm dining room, intercut brigade reaction faces (Petra, Anwar, commis, porter, Dimitri take as 1–2 s beat; each still gets a name card) | capture + stills |
| 5 | 18.0 | 20.0 | empty pass held, bed ducked to near-silence | capture (steady, no move) |
| 6 | 20.0 | 22.5 | receipt card slides in and slams on the s22 music peak: "The chef has been asked to leave his own restaurant." | capture, slow push |
| 7 | 22.5 | 25.0 | overlay: "every cook here is AI-generated. so is the apron rip." hold, loop back to shot 1 | overlay + reuse |

Two edit overlays carry the stakes, both added in the cut:

- **Service clock** — small print-style timestamp in a corner, 19:01 at the
  first scream → 19:22 fired. The clip reads as evidence, not a demo.
- **Name cards** on the shot-4 stills — "Petra · grill · 6 years · out
  19:04". The relationship is the joke; anonymous faces are not.

The receipt is the series' end-card: same print card every episode, different
line, so it becomes the brand by post three. Do not restyle it per clip.

Shot 7 is the Meshy claim and it must be **true on screen**: shots 2–3 are the
generated characters playing generated clips, so the claim is demonstrated
rather than asserted. Do not cut to a turntable or a Meshy UI — that is a
making-of move and belongs in slots 07–08.

Walkouts are morale, not a button: cooks start at 70 and walk at 12, so seven
full-charge screams empty the brigade together, and an over-held scream is what
produces the flinch in shot 2. Anwar's keepsake can make him stay once — cut
that take. Both recipes, with the exact numbers, are in the capture brief so the
contractor is not guessing at the hero shot.

## Caption

```
I built a chef game where your staff can quit mid-service.
every cook is AI-generated — body and animation.
the apron rip is a clip made from the sentence "dramatic kitchen walkout".

play it (desktop, keyboard): https://opengame.io/g/9i7mjkmdx4

#ZAxisAwards #ad #gamedev #indiegame #cookinggame
```

- `#ad` is mandatory and stays in the caption, not a reply.
- The link is the game page; the entry link the submission page requires goes
  in when the post is registered.
- "desktop, keyboard" in the caption is deliberate: the game has no touch
  input, and a phone viewer should know before they tap.

## What we already have, and what we don't

| Asset | State |
|---|---|
| `docs/devlog/media/night1-chaos-clip.mp4` | 15 s but **12 fps** — too choppy for a hero clip; useful as an animatic only (it predates the printer, the closing clock and the new rail) |
| `film/heygen-contest/qualifying-clips/shot_01_ticket_storm.mp4` | AI-generated ticket storm, not the game — b-roll at best, and it would muddy an "AI 3D" claim with an "AI video" one |
| 60 fps gameplay capture | **missing** — this machine cannot hold the frame rate (the scene is ~2.0M triangles / 373 draw calls per frame; software rendering gives 0.6 fps) |
| first cut | `film/zaxis-video-01/zaxis-01-animatic.mp4` — 1080×1920, 25 s, silent; 12 fps footage and an older receipt card, so timing only. Status notes: `film/zaxis-video-01/NOTES.md` (untracked) |
| The receipt card, the flinch, the walkout | all in the build, all capturable |

**Everything under `film/` and `music/` is local to this machine and not in the
repo** (the folder 404s on GitHub). That includes the animatic first cut, the
eight staged ElevenLabs SFX, the three fal music takes, the Chimera test and
the mix map in `NOTES.md`. Until those are committed — or the takes are
re-generated from `music/gen.py` + `jobs.json` — nobody else can rebuild or
review the cut, and the "one take, two surfaces" reuse depends on an asset only
this box has.

## Audio is staged, mix map is set

Eight ElevenLabs v3 sounds sit in `film/zaxis-video-01/audio/` (bed +
printer + scream + scratch-slam + sad trombone + receipt cha-ching + braam +
sparkle; takes 2–4 still in ElevenLabs history). No voiceover — SFX plus a
trending TikTok sound layered at upload. Mix map with timings and the one gain
fix (printer +6–10 dB) is in `film/zaxis-video-01/NOTES.md`.

## Chimera cold-open test: watched, fails as hero (2 Dec)

One take: Dimitri reads the receipt line (v4, Roger voice), 720p 9:16, 8 s,
22.5K credits, staged in `film/zaxis-video-01/chimera-test/` with full
notes. Verdict: too flat — the register is Ramsay / Kitchen Nightmares /
Hell's Kitchen × Ratatouille (rambunctious, loud, high-variety), and one
deadpan talking head is the opposite. No more Chimera takes until a decided
slot needs one.

New direction: **ensemble, not monologue.** The Dimitri take becomes one 1–2 s
beat in a rapid-fire brigade sequence (Petra, Anwar, commis, porter — stills
all in `docs/devlog/media/kitchen-production/`), cut to music. Reaction
faces + walkout motion sell chaos better than one man reading.

## Music moves to fal (funded key stored)

`FAL_KEY` is in `.env.local` (gitignored, never committed, never printed).
Candidates for a 25 s high-energy bed, all API-driven (no browser sessions):
Round 1 (2 Dec, Stable Audio 2.5, 30 s each) rejected on listen: urgency
without silliness — all three read serious. Kept in `music/` as alternates
only (`fal-ramsay-brass`, `fal-panic-chase`, `fal-receipt-doom`; removed
from Downloads). Round 2 same day, same model, comedy-urgency grammar
(cartoon-chase: banjo/xylophone/tuba/polka, sparse bouncy mixes that leave
room for the sad-trombone + cha-ching SFX gags), in `music/` + Downloads:
`fal-yakety-kitchen-30s` (Benny Hill banjo + tuba oom-pah, 165 BPM),
`fal-sabre-service-30s` (pizzicato + brass stabs + slide whistle, 140→170),
`fal-polka-nightmares-30s` (deranged accordion + shouted heys, 150 BPM).
All peaks ~0 dB, no duds. **Verdict (user listen, 2 Dec): sabre wins,
yakety second, polka out.** The cut gets built to sabre; yakety is the
backup (e.g. a second slot or the BTS).

Sabre energy map (per-second momentary loudness, ebur128): hot from s1,
peak s22, dip s24, natural fade s29 — no built-in dead stop, so the
empty-stations silence is an edit move (duck the bed hard ~s18–20, let the
receipt cha-ching + braam land dry). Trim to 25 s off the tail (s0–25 keeps
the peak and loses the fade). Gen scripts + job IDs: `music/gen.py` +
`jobs.json`, `music/gen2.py` + `jobs2.json`. Still on the table: MiniMax
Music 2.6 (a shouted "YES, CHEF" vocal hook) or Lyria 3.5 (structured
full-length). ElevenLabs stays on SFX + voices where it's already staged.

## Capture it for vertical, not for a wide screen

The animatic was cut from a 1280×578 capture, which can only fill about a
quarter of a 9:16 frame — the rest becomes blur. The re-shoot should frame the
pass and the stations **for 9:16**: zoom the game camera in (the director
camera can hold a shot), capture 1080×1920 or a 1080-wide crop, and let the
rail read as texture in the top third instead of the subject.

## Build status — v3 vertical-native cut (7 Dec, revised)

`film/zaxis-video-01/v3/out/zaxis-01-v3.mp4` — 18.2 s, 1080×1920 @ 60 fps,
captured from our own build (`?capture=1.5`, dev-only camera override,
canvas.captureStream at 60 fps). Four angle takes of one deterministic
scream cascade: cook-c hook → wide cascade → petra walkout close → exit
master (apron rip, walk past camera) → wide aftermath → receipt verdict.
Overlay copy is verbatim game feed text; the DOM HUD is not capturable, so
clocks/slips/stamps are re-created print UI. One staged condition, logged in
`film/zaxis-video-01/NOTES.md`: ANWAR's morale floor before scream 9 (arcade
night 2 has no keepsake). The old assumption that the night-1 clip showed
the current art is dead: the shipped build is bright illustrated flat colour.

## v5 WIP publish copy (posted 8 Dec, @thisyearnofear)

Owner-approved cut, posted to X on 8 Dec:
https://x.com/thisyearnofear/status/2130094178625536269

Clip: `docs/devlog/media/zaxis-01-v5-wip.mp4` (8.1 MB, 18.2 s, 1080×1920@60).
Published copy, verbatim:

```
One scream. Petra's glare freezes mid-chop. Dimitri's mustache trembles, then
his apron drops. The lamb burns while the pass holds its breath — you can
smell the service dying. WIP cut of Mise en Mosh:
https://opengame.io/g/9i7mjkmdx4 @MeshyAI @elevenlabs @opengamio
#ZAxisAwards #ad
```

Tags are the relevant parties: @MeshyAI (event host + Best Use of Meshy),
@elevenlabs (SFX + jam sponsor track), @opengamio (jam host). Two walkouts is
what the cut shows (Petra, Dimitri) — do not say three.

Still to do, owner-side: ~~paste the post URL into the entry's Build in Public
step~~ — **decision 8 Dec: not registered.** The submission page's Build in
Public rules require a *new* video of **at least 40 s** with voice-over or
on-screen captions, tagged `#ZAxisAwards` + `@MeshyAI`, plus a one-time
account connection per platform; the 18.2 s post cannot qualify, and
registering a non-compliant post invites rejection during review. Step 4 was
left empty (optional), so slots 08–10 stay free for a compliant ≥40 s cut.

## Entry submitted (8 Dec 2026)

Entry `01a253a4-f23d-72d7-8497-3ee347040552` — "Mise en Mosh", Gaming,
United Kingdom, solo — reads **SUBMITTED** on meshy.ai (review, then
Gallery on approval; editable until 24 Jan 2027).

What the entry carries:

- **Demo video** — `film/zaxis-entry-demo/out/zaxis-entry-demo.mp4`, 24.6 s,
  1080×1920@60, h264+aac: wide opener (3–6 s of the v5 wide take) → the v5
  story cut → slow push on the vertical end card ("PLAY FREE —
  OPENGAME.IO"). Uploaded to YouTube as **unlisted** (OnchainAIGuy channel,
  checks complete, no issues): https://youtube.com/shorts/WJ9cBDG-Pt8
  (video id `WJ9cBDG-Pt8`). Mix in `film/zaxis-entry-demo/mix-norm.wav`.
- **8 stills** — probe takes wide/pass/line/cook-c/petra/exit, plus
  `docs/devlog/media/service-props.png` and `brigade-cards.png`.
- **Best Use of Meshy** — 3D model · texture · rig · animation; one
  screenshot pair (Meshy viewport of Petra's textured mesh →
  `probe/petra.png` in-game at the range); the workflow text (pipeline doc
  condensed); link to the X WIP post.
- **Other tools** — ElevenLabs, Hyper3D Rodin, Recraft, fal, Adobe Firefly,
  Qoder.
- **Experience link** — https://opengame.io/g/9i7mjkmdx4 (deploy
  `a98308bb`, live 8 Dec).
- **Step 4 Build in Public** — empty on purpose (see above).

### Strengthening pass, same day (saved as draft)

Status read `IN REVIEW`; the edits were saved as a draft and batched with the
video (a resubmit removes the entry from the Gallery until the new version
is approved).

- **Second video, 16:9** —
  `film/zaxis-video-01/v5/out/land-16x9-demo.mp4`: 100.3 s, 1920×1080@30,
  captions burned in, making-of + gameplay. Built by
  `tools/build-land-16x9.sh` from two landscape takes
  (`raw/land-service-wide.mp4`, `raw/land-walkouts.mp4`) and four Meshy UI
  stills; text in `tools/land-16x9.ass`.
- **Images 8 → 15** — landscape hero/pass/line, cloche close-up, walkout
  frame, Meshy motion library, cloche task wireframe.
- **Pairs 1 → 3** — Petra mesh → in-game (original); motion library →
  walkout; cloche wireframe → cloche on the pass.
- **Workflow** — rewritten numbers-first (5 bodies + rigs, 5 motion tasks /
  50 credits, 6 props / 30 credits, 60–90 KB GLBs, ~0.4 MB prop set).

### Uploaded and resubmitted (9 Dec)

Owner approved the music spend on condition the video stays **unlisted** and
says plainly that it is a WIP.

- **WIP cards burned in** — title: "WORK IN PROGRESS — UPDATED BUILD + MORE
  MOTION WITHIN 10 DAYS"; end: "WIP preview · updated cut with more motion
  within 10 days".
- **Music bed** — `music/fal-land-underscore-105s.wav` (fal stable-audio-25,
  105 s; `music/gen3.py` + `jobs3.json`). Muxed at `loudnorm I=-18 TP=-1.5`
  with 1.2 s / 3.4 s fades → **-18.1 LUFS, -1.7 dBTP**. The build script now
  writes `out/land-16x9-silent.mp4`; the muxed master stays
  `out/land-16x9-demo.mp4` (100.27 s, 35.0 MB).
- **Uploaded unlisted** — https://youtu.be/FP4H-pvA_FI (OnchainAIGuy),
  title "Mise en Mosh — WIP making-of + gameplay (Meshy Z-Axis Awards)";
  description states it is a WIP preview to be replaced within 10 days.
  Not made for kids; copyright check clean.
- **Entry updated** — second video attached (`2 of 5 videos`), draft saved,
  then **resubmitted in one batch**. Meshy reads "Your entry is in" and the
  entry sits off the Gallery until re-approved.

## Acceptance before posting

- [ ] First frame readable at thumbnail size: rail, chef, chaos.
- [ ] The flinch and the walkout are visible without a caption explaining them.
- [ ] Receipt text legible on a phone at 9:16.
- [ ] Loops without a jump at the cut.
- [ ] No debug affordance (`?debug=props`, fps counter) in frame.
- [ ] Caption has `#ad`, the link, and the disclosure line.
- [ ] Registered in the entry's Build in Public step, URL into the ledger.

## Success

2,000 views unlocks the $60 tier; 10,000 reaches $75. Anything past 50,000 is
the $150 tier and is a tail, not a target — see the target math in
[research/z-axis.md](research/z-axis.md).
