# Slot 08 trend check — Monid's free social API (9 Dec 2026)

The Build-in-Public gate asks for the hook to be checked against what is
actually working ("one search in `oriane.xyz` or one pass of `monid`'s TikTok
trending feed") before posting. This is that pass, run against Monid's
new free tier.

## The free tier (what was announced)

Provider `sft` ("Simple Free Tools") inside Monid: **17 endpoints across
Reddit, TikTok and YouTube at $0**, alongside the paid tools we already use.

- 5 Reddit · 6 TikTok · 6 YouTube; plus free Instagram/X/LinkedIn endpoints
  on the same shared pool.
- Limits: 50/hour, 200/day shared across the six-platform tools; 300/day
  across every `sft` endpoint; resets 00:00 UTC; empty results are not
  charged; up to 50 comments per call.
- Notable new reads: `/free/tiktok/transcript`, `/free/youtube/transcript`,
  `/free/reddit/comments` — plus the same video/profile reads we need for
  post-publish view counts.
- Landing page: <https://monid.ai/lp/free-social-api> (redirect from
  freeapi.so). Discovery: `monid discover -t free -q "<query>"`.
- Paid adjunct, not used: Jev creator scoring (typesafe, $0.042 per 1M input
  tokens).

## Method and cost

Search → TikTok `sortBy: most-liked` + `postedWithin: this-month`, limit 20;
YouTube relevance, limit 10; Reddit default month, limit 10. Raw outputs and
full run records (inputs, provider responses) sit next to this file as
`*.out.json` / `*.run.json`.

**11 calls, every one $0.0000** (balance unchanged at $0.93). One duplicate
cooking-game run came from a killed batch — still free, just quota.

Operational note: `monid run` occasionally answers *HTTP 504 ... try again
later* on the create call **even though the run was created**. Check
`monid runs list` before re-firing; blind retries burn shared quota.

## What the data says

### TikTok — "made a game with ai" / "ai game devlog" (this month, most-liked)

| Views | Post |
|---|---|
| 1.58M | "Yall go play my game doe👀" — roblox dev |
| 1.38M | "that ai slop is garbage" — anti-AI backlash |
| 1.17M | "Coding my ragdoll game using ForgeGUI MCP" |
| 734K | "The roblox ai workflow from a 1.2 Billion robux per year developer" |
| 690K | "Claude keeps getting better" — devlog |
| **683K** | **"Before and after AI 🤖"** — wishlist CTA |
| 446-455K | "Part 2/14"-style serialised devlogs, POV game clips |
| **138K** | **"A Stray Line is made by humans <3"** — human-made counter-positioning |
| 90K | "He gave an AI 100 hours to make a video game…" |
| 63K | "Follow To See Progress 👀" |

Takeaways: the AI-gamedev lane is hot this month; **before/after is a proven
structure**, confession/effort framing works, serialised devlog ("Part N",
"follow for progress") works, and the anti-slop backlash is loud enough to be
the top post — which makes honest, labelled AI use a differentiator, not a
liability.

### TikTok — "cooking game" (this month, most-liked)

| Views | Post |
|---|---|
| 925K | "Everything went downhill after this" — chaos challenge |
| 497K | kitchen-sim clip |
| 377K | "Christmas Bakery Simulator" — devlog |
| 245K | "Part 14 of making Food FPS game" — devlog |
| **234K + 114K** | **"Can We Cook?"** — *"your waiter can't speak, your chef can't hear, and your cook can't see"* (one paid ad) |
| 55K | "Sneak peek of cooking rush gameplay" |

The comedy-of-failure framing is the house style in our exact genre, and
cooking-game devlogs hold 55K–377K.

### TikTok — "meshy" (this month, most-liked)

Tool-brand content is small: the best relevant clip is 126K ("Modelling a
character used to take me 3 weeks. This moth witch took one afternoon in
Meshy"); most brand-tagged posts sit at 5–90K amid unrelated noise.
**Game-led hooks out-earn tool-led hooks by an order of magnitude** — keep
the tool name in the copy (required anyway) and out of the hook.

## YouTube — "made a cooking game with ai" / "made a game with meshy"

- "Can AI Beat Me In Cooking?" — 4.6M; "Can Cooking Mama make you good at
  cooking?" — 3.3M; "I Made a Hotdog Game Instead of Getting a Real Job" —
  446K; "The State of Cooking Games…" — 430K; "Can AI Make A Better Game
  Than Me?" — 250K.
- "I Built a Souls-Like Game in 3 Days — Every Asset Made by AI" — 201K;
  "Meshy Is EXCEPTIONAL at Building 3D Godot Games With Claude" — 84K;
  tutorial-grade Meshy videos sit under 15K.

Working openings: the question hook ("Can AI…") and the time-boxed build
("in 3 days"). Both belong to established channels; for a 28-follower
account the achievable pattern is the devlog/before-after one, not the
"Can AI…" format — copying that opening without the channel behind it
reads as overpromise.

## Reddit — "meshy" (past month)

Small subreddits (r/meshyai, r/aigamedev, r/TopologyAI); top post 294 up
(Meshy 7.5 poly reduction). One caution post worth knowing:
*"Meshy is retroactively wiping your existing animations, including in
SHIPPED games"* — ours are baked into local GLBs at build time, so the
runtime is unaffected; `provenance.json` keeps the task IDs.

## Verdict on the slot-08 hook

> "We couldn't afford a trailer, so we generated the kitchen we wish we could
> build — then showed you the one that actually shipped."

- **Passes.** It is a confession + an explicit before/after — the two
  structures with measured traction (683K before/after; 446K confession).
  The on-screen "STAGE 1/3 · AI CONCEPT — NOT GAMEPLAY" chip plays the same
  before/after role visually.
- Tool name stays in the copy (and the required tags), not in the hook.
- Do not switch to a "Can AI…?" opening — that format is carried by
  4M-view channels; from 28 followers it invites the slop reaction the 1.38M
  post channels.
- The failure-comedy second line ("morale drops and the brigade walks out on
  its own") matches the "Can We Cook?" pitch style that works in this genre.

## Account baseline (expectations, measured 9 Dec)

@papajimjam: 28 followers, 36 posts; the last ten videos: **45–170 views,
0–2 likes**. Nothing here rides on followers — the post must earn For-You
distribution. Levers allowed by the rules: the hashtag/tags, and Meshy
community amplification (partner promotion is authorised; paid boosting
voids the views).

## Post-publish checker (the recurring use of the free API)

When the owner posts the slot-08 video:

1. Record the TikTok URL here.
2. One command, free per call:
   `tools/bip-views.sh <posted-url>` — prints views/likes/
   comments/shares and appends a row to [`views.csv`](views.csv).
3. Sweep the account (optional): `monid run -p sft -e /free/tiktok/videos
   -i '{"handle":"papajimjam","limit":10}'`.
4. Cadence: day 1, day 3, then weekly until 31 Jan 2027 (views are counted
   on 31 Jan). The 200/day quota makes this free forever.
5. Keep the post public and unedited — the checker also proves it is still
   up (a deleted video answers 404).

### Log

Rows accumulate in [`views.csv`](views.csv); mirror the milestone numbers
here for humans.

- 2026-12-10 10:30Z — 0 / 0 / 0 / 0 (day 1, publication day)
- 2026-12-11 14:36Z — 109 / 0 / 0 / 0 (day 2 — first For-You distribution,
  flat engagement)
- Next checkpoints: day 3 (12 Dec), then weekly to 31 Jan.
