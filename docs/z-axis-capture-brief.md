# Capture brief — video 01 gameplay footage (contractor copy)

Date: 2 Dec 2026. You are capturing gameplay for a 25-second vertical TikTok,
slot 01 of a 10-video build-in-public campaign for the Meshy Z-Axis Awards.
Read this doc only — everything you need is here. Questions welcome before
you shoot, not after.

## The game

- URL: https://opengame.io/g/9i7mjkmdx4 — desktop browser, **keyboard only**
  (no touch input; caption will say so, not your problem).
- A chef sim where you're the tyrant: three cooks walk out mid-service and the
  receipt judges you. Your footage should show exactly that.
- Deterministic daily seed: same day = same tickets. Note the date you
  capture on in your delivery message so the edit can match the receipt card.
- Controls you'll need: `1`–`9` call a docket, `F` fire/collect, `S`/`B`/`X`
  serve / send back / smash, `I` inspect, and **Space held** to scream. `P`
  pauses. That is enough to shoot everything below.

## Tech spec (non-negotiable)

- **60 fps**, no exceptions. The last capture was 12 fps and is unusable.
- Frame **for 9:16 vertical** (1080×1920 or a 1080-wide crop region), not for
  a wide screen. Zoom the game camera in. The ticket rail should read as
  texture in the top third, stations and cooks large in the middle. A
  1280×578 wide capture can only fill a quarter of a 9:16 frame and will be
  rejected.
- **Use a machine with a discrete GPU.** The scene is about 2.0 million
  triangles and 370 draw calls per frame; it runs fine on a real GPU and
  collapses to a slideshow on software rendering or weak integrated
  graphics. Verify 60 fps in your recorder *before* you roll — the file
  metadata has to say 60, not the preview.
- No debug affordances in frame: no `?debug=props`, no fps counter, no dev
  overlays. If you need them to set up, turn them off before rolling.
- Deliver raw clips, high bitrate (ProRes or near-lossless h264), plus one
  contact sheet or thumbnail per take. Name files `take-NN-what.mp4`.

## The edit this feeds (25 s cut to music, timings are seconds)

Music bed is already picked (frantic orchestral comedy at 140–170 BPM; hits
hot from s1, **peaks at s22**, natural dip s24). Capture longer than you think —
10–20 s per beat, we trim. The bed peaks at s22 and the receipt lands on
that peak, so the receipt shot wants to be the cleanest material you send.

| # | Edit time | What we need | Source | Notes |
|---|---|---|---|---|
| 1 | 0.0–2.0 | Ticket rail packed, printer chattering, then stopping dead | capture | This is also the **thumbnail frame** |
| 2 | 2.0–6.0 | Scream → nearest cook **flinches**; apron rip, throws it down, walks out | capture, 3+ takes | The money shot. Flinch must read without a caption |
| 3 | 6.0–12.0 | Second and third cooks walk; tickets still printing | capture | Contrast: humans leave, machine doesn't care |
| 4 | 12.0–18.0 | Empty stations, calm dining room | capture | We intercut brigade stills over it — shoot room only |
| 5 | 18.0–20.0 | Empty pass, held — near silence in the edit | capture, 5+ s steady | No camera move |
| 6 | 20.0–22.5 | Receipt card slides in and slams on the s22 peak | capture | Text must be legible on a phone at 9:16 |
| 7 | 22.5–25.0 | Overlay ("every cook here is AI-generated") holding, loop back to shot 1 | overlay — ours | Nothing to capture here, but the tail must cut back to a clean packed rail |

**Loop requirement.** The first frame and the last frame must be the same
packed rail, so the clip loops without a seam. Shoot shot 1 twice — once for
the open, once as a clean tail — or hold the rail at the end of your last take.

Also welcome: any unscripted chaos (fires, pile-ups, a full walkout cascade).
If the game gives you comedy, roll on it — the brief is "things going wrong,"
not a tidy loop.

## How to get the money shot (read this before you roll)

The walkout is not a button. It is morale: each cook starts a night at 70 and
walks out the moment their morale hits 12 or below. Two ways to get there, both
read off the build's own constants — treat the numbers as a starting point and
confirm them in one dry take before you shoot for the edit:

- **The cascade (all three at once).** Hold Space to full charge, release, and
  repeat. A hard scream costs every cook roughly 8–11 morale depending on how
  long you hold and how many you have already done, so expect to empty the
  brigade in about seven. This gives you shots 2–3 as one continuous event —
  shoot it wide, and also from the pass. **Over-holding a scream** (holding
  past full) is what produces the flinch line and the grudges — that is your
  shot 2 — and it costs the most of all.
- **One cook first.** Don't scream: leave three live dockets on a single
  station and the station overloads. It smokes at about 5 s, ignites at about
  8 s, and a burning cook drains morale at twice the rate — roughly a minute
  from fire to apron on the floor. Good for a single dramatic exit; shoot the
  fire itself as free b-roll.

**Two things that will eat a take:**

- **Anwar may refuse to leave.** He has a keepsake that makes him look at the
  door, look at the soufflé, and stay once ("keepsake spent"). If the third
  walkout doesn't happen, scream once more and he goes — but cut that take, or
  you'll have a cook standing in a shot that needs an empty station.
- **The camera cuts itself.** The build runs a director that changes shot by
  priority with a minimum hold of 2 s. A 20-second take will contain cuts, so
  shoot each beat as its own take and expect to pick the steady portion. For
  shot 5, sit in the pass stance with nothing firing and the frame will hold.

## What you don't need

- Audio mixing: the cut has its own bed and SFX — but see the 7 Dec addendum
  below, the game's own kitchen chatter is now part of the capture.
- Character close-ups: the brigade (Petra, Anwar, commis, porter, Dimitri)
  already exists as stills + walk frames; you shoot gameplay only.
- Editing, color, titles, overlays: delivery is raw takes, we cut.

## Delivery

- Drop files wherever suits you (Drive/Dropbox/wetransfer) and send the link
  plus the capture date (for the daily seed) and your fps/resolution confirm.
- Acceptance: 60 fps verified, 9:16-framable, no debug UI, receipt legible,
  ≥3 usable apron-rip takes, and one clean steady empty-pass hold of 5 s or
  more. Anything short of that gets a re-shoot note, kindly but firmly.

## If you'd rather not shoot it yourself

The game page has a **Record** button in its own toolbar. Test it first: if it
returns a 60 fps master, that is the cheapest compliant capture and you can
skip the hardware question entirely. If it doesn't, the spec above stands.

## Addendum — 7 Dec: the capture now feeds a series

Same session, three small changes:

- **Record system (desktop) audio.** The kitchen has in-game chatter now
  ("yes chef", "order up", "heard", grumbles). The first real click on the
  game unlocks audio — start every take with a click, never a staged state,
  and don't talk over the capture. Keep the recorder's gain modest; the clip
  should be quiet, not clipped.
- **Shoot the scream cascade twice.** Once as scripted above for shots 2–3,
  and once held to roughly seven full-charge screams until the whole brigade
  walks (a later film counts them). Same framing, no overlays.
- **Receipt takes last**, after the cascade is proven; the receipt is
  deterministic per day seed, so the capture date still goes in the message.

If the **Record** button is used, check that it captures audio as well as
video; if it doesn't, use the desktop recorder instead.
