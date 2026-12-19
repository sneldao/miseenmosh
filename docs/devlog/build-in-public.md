# Build-in-public — how a post becomes an entry

The Z-Axis Awards pay for videos about the entry, but only for videos that are
**tagged, disclosed, registered and left standing until 31 Jan 2027**. A draft
that gets posted straight to X earns nothing. This is the gate every post
passes, plus the ledger that proves it. Contest terms:
[research/z-axis.md](../research/z-axis.md).

## Platform

**TikTok first** (owner's call, 2 Dec): cooking-game content is trending there
and the failure-clip format suits it. Instagram and YouTube stay eligible for
the same master. Read the rules on the funnel before celebration — the game is
desktop-keyboard only, so a TikTok viewer cannot play from the link; the clip
has to be worth watching on its own.

Two tools, neither of which posts for us: `monid` has TikTok **read**
endpoints (trending feed, a video's metadata, an account's posts) for trend
checks and later view counts, and `oriane.xyz` searches social video by
what is on screen and in the caption — use it before writing a hook, not
instead of writing one. **Uploading is manual.**

## The budget: ten slots

Ten videos per entrant, $50,000 cap. Only the **highest tier reached is paid**
— an approved post is $40, 2k views is $60, 10k is $75 — so a slot spent on
thin content is worth about as much as a slot unspent, and a slot is
**permanently gone**. Six drafts exist (`post-01`…`post-06`); four slots are
unallocated.

## The gate

A post is **not posted** until all six are true:

- [ ] **It features the entry.** The game on screen — not a prop turntable, not
      a Meshy UI tour with the game absent.
- [ ] **Platform is eligible:** Instagram, TikTok, YouTube, X or Facebook, from
      an account we own. (The entry's own demo video is a different thing:
      YouTube, Vimeo or Bilibili.)
- [ ] **Copy carries three things:** `#ZAxisAwards`, the entry/event link from
      the submission page, and `#ad` (or the platform's paid-partnership
      label where it has one). Without the disclosure the post is ineligible,
      not merely underpaid.
- [ ] **It is registered** — pasted into the entry's Build in Public step on
      the submission page, then the URL recorded in the ledger below. This is
      the step that turns a post into an entry; it is also the step most
      likely to be forgotten.
- [ ] **Recording is portable:** the clip is in `docs/devlog/media/` and the
      copy is in the post file, so the clip can go out on another eligible
      platform without re-shooting. Whether a cross-post counts as a second
      video is not stated in the rules — assume it costs a slot until the
      submission page says otherwise.
- [ ] **Nothing known-broken is on camera.** The waiter lane is code-cleared
      (deep tables forward, 0.96 m / 1.05 m) but still **unverified on
      hardware**, and judder is **unmeasured** — neither has been watched by a
      person (see [roadmap](../roadmap.md), 2 Dec). So: shoot the dining room
      wide and short, flag every frame that contains a server so it can be
      checked before it goes in the cut, and don't build a beat that only works
      if the lane is clean.
- [ ] **The hook was checked against what is actually working** — one search in
      `oriane.xyz` or one pass of `monid`'s TikTok trending feed. Copying a
      working opening is cheap; inventing one is not.

## Retention

- Every registered post stays **public and unedited until 31 Jan 2027**.
  Deleting it or materially editing it forfeits the reward and can require
  repayment.
- Views are counted **on 31 Jan**, so a post registered in mid-December keeps
  accruing with no further work. Late posts pay less for the same content.
- No paid boosting of our own. Promotion by Meshy or a Partner is allowed and
  we authorise it; anything bought through a platform's promo tools voids
  those views.

## Capture

Film from the **deployed build**, not this development machine — the scene
cannot hold its frame rate here, so anything shot locally is unrepresentative
and the judder is unmeasurable. `?debug=props` and other debug affordances stay
out of frame.

## What the submission page's Step 4 asks (checked 8 Dec)

The entry's own Build in Public step is stricter than this doc assumed:

- A **new** video about the entry — publishing an older clip does not count —
  and it must be **at least 40 s** with **voice-over or on-screen captions**
  explaining what is on screen.
- Pick one of three angles (show the work / show the making / show how it is
  done) and hit its beats: finished piece plus three closer looks, or start →
  three work-in-progress stages → finished, or workflow + three steps with
  real settings and one problem/fix.
- Tag `#ZAxisAwards` **and** the Meshy account — `@MeshyAI` (TikTok, YouTube,
  X), `@meshy.ai` (Instagram), `@Meshy` (Facebook).
- Connect the platform account to the entry **once per platform** when the
  post is submitted (an OAuth-style step, not a paste).
- Max 10 submissions, $50,000 cap, rewards paid to a verified **PayPal**.
- Rejected during review: low-effort/unedited/still-image videos, paid views,
  anything published before 16 Nov 2026.

Consequence: the 18.2 s slot-07 cut **cannot be registered**, so Step 4 was
left empty at submission; slots 08–10 stay free for compliant ≥40 s cuts
(slot 08 candidate: the making-of in [z-axis-series.md](../z-axis-series.md)).

## Ledger

| # | Draft | The visible thing | Platform | Posted | Registered | Approved | Views 31 Jan | Paid |
|---|---|---|---|---|---|---|---|---|
| 01 | [post-01-zaxis](post-01-zaxis.md) | 5 Meshy props hit the pass | — | — | — | — | — | — |
| 02 | [post-02-chaos](post-02-chaos.md) | scream → walkout → pans | — | — | — | — | — | — |
| 03 | [post-03-cast](post-03-cast.md) | cast reveal | — | — | — | — | — | — |
| 04 | [post-04-deploy](post-04-deploy.md) | live link | — | — | — | — | — | — |
| 05 | [post-05-testers](post-05-testers.md) | testers wanted | — | — | — | — | — | — |
| 06 | [post-06-firstland](post-06-firstland.md) | black screen → first paint | — | — | — | — | — | — |
| 07 | [z-axis-video-01](../z-axis-video-01.md) | scream → Petra/Dimitri walk out → receipt verdict · 18.2 s v5 WIP, 1080×1920@60 | X @thisyearnofear (TikTok/IG/YT eligible) | [8 Dec](https://x.com/thisyearnofear/status/2130094178625536269) | — (<40 s floor, not registrable) | — | — | — |
| 08 | [post-08-happywan](post-08-happywan.md) | concept (HappyWan) → state-fired reactions → shipped gameplay · 40.6 s, 1080×1920@30 | TikTok @papajimjam | [10 Dec](https://www.tiktok.com/@papajimjam/video/7717620255585062165) | registered 10 Dec — post 1156755, **rejected 11 Dec** (no voice-over/captions explaining the video) | — | 109 (11 Dec, running) | — |
| 08b | [post-08-happywan](post-08-happywan.md) — voiced recut (ElevenLabs + captions) | same 40.6 s cut, six-line VO + burned captions, same copy | TikTok @papajimjam | [13 Dec](https://www.tiktok.com/@papajimjam/video/7718701333209042196) | registered 13 Dec 14:29 UTC — post 1157199, status **Approved** | confirmed 19 Dec | 198 (19 Dec, running) | $40 + 10 credits, Earning (not paid) |
| 09 | [stars-vs-screams](stars-vs-screams.md) | breaking-point mechanic → state-fired walkout → receipt score · 48.0 s, 1080×1920@30 | TikTok @papajimjam | [19 Dec](https://www.tiktok.com/@papajimjam/video/7721038308725247252) | registered 19 Dec 15:35 UTC — post 1158327, status **Reviewing** | — | 11 (19 Dec 15:36 UTC, running) | — |
| 10 | — | unallocated (prop batch, [meshy-pipeline](../meshy-pipeline.md)) | — | — | — | — | — | — |

19 Dec dashboard check: Step 4 lists 1158327 reviewing, 1157199 approved and 1156755 rejected, with a maximum of 10 submissions and no remaining-slot counter. Draft numbers are not submission counts. Do not infer a final slot from this ledger.

Film numbers and slot numbers are different things: `video-01` is the film's name, and one film spends one slot. Use the dashboard before registering another post.

## Copy template

```
<one visible thing, in the game, in the first second>
<one honest number: credits, KB, polycount, tickets per service>
Play it: <live link>
Made with @MeshyAI. #ZAxisAwards #ad
```

The disclosure goes on the post, not in a reply, and the link must be the one
the submission page specifies.

## Calendar

| When | What |
|---|---|
| 8 Dec 2026 | **Entry submitted** (id `01a253a4…`), demo video unlisted on YouTube, Step 4 left empty |
| December | Gate and register compliant ≥40 s posts (slots 08–10) as they go out |
| 24 Jan 2027 | Entries close — last chance to register a video |
| 31 Jan 2027 | Views counted; posts must still be public and unedited |
| 18–26 Feb | Winner notification window; answer within 14 days or forfeit |
| From Feb | PayPal payout after verification (PayPal in our own name, W-8BEN if outside the US) |
