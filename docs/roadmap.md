# Roadmap — 30 days to Dec 18 close

**Current direction:** [design.md — flagship experience](design.md#flagship-direction--culinary-authorship-and-a-living-restaurant): culinary authorship, an expressive living kitchen, genuine brigade coordination and a restaurant that remembers. Execution follows [M0–M3 in the attachment plan](player-attachment-plan.md#flagship-milestones-and-priorities-21-nov).

**Active correction (24 Nov):** the [C1–C8 critique-response register](player-attachment-plan.md#critique-response-implementation-register-24-nov) is the implementation checklist. It fixes star incentives, food/hospitality conflation, cheap service strategies, repeated night pressure, walkout continuity, button-sequence onboarding and thin endings before scope grows. Historical checks below are not acceptance of those corrections.

**Parallel production track:** [living-kitchen-plan.md](living-kitchen-plan.md) (v4) — the owner's stillness/emotion/stakes feedback of 23 Nov. Phase A (no spend) split across three devs: D1 bodies/idle motion, D2 room/equipment/dining, D3 mood/pacing/audio — merged as one batched deploy; Phase B generated assets behind per-job approvals; Phase C the fact-gated nine-night beat script.

**Implemented baseline:** factual reviews and critic fixes; the direct opening and compact returning-night briefing; a locally verified service → morning → next-service route with independent stations, food conditions, sauce correction and credited Wellington recipe memory. Whole-kitchen presentation is a playable foundation, with artistic, motion, performance and human acceptance still open. The broader nine-night expansion remains planned. The historical week checklists below record delivered features; they do not establish the new quality bar or estimate the expanded schedule.

Hard limits to design around: review runs OFFLINE (all assets baked),
desktop mouse+keyboard, <50MB to first playable (warning), first frame
<30s (hard), no sign-in/crypto/ads. 5 deploys/day, 5 reviews/UTC day.

## Week 0 — prove the pipeline (Nov 18–20)

- [x] `opengame init`, Vite + R3F scaffold, boots to frame (day 1)
- [ ] Spike the sponsor pipeline end-to-end on ONE character:
      MiniMax H3 portrait → Idol Max Turbo rigged GLB → renders in-scene
      (blocked on fal + ElevenLabs keys from user)
- [ ] One brigade voice (Voice Design) + one bark (Text to Dialogue) +
      one SFX + music sting, all baked, playing on a click
      (WebAudio synth SFX live as placeholder: print/bell/slam/rip/
      shatter/gasp/sting/chorus/review)
- [x] Kitchen mock: pass counter, ticket rail, 3 stations, dining window
      (dressed: tile walls, worn floor, gig poster, pans, bottles)

## Week 1 — the service loop is fun with no art

- [x] Ticket rail → stations → plates to the pass → SERVE/SEND BACK/SMASH
      (plating delay by skill, quality tiers, plate slide-in, verdict stamps)
- [x] Brigade agents: PETRA/DIMITRI/ANWAR — skill + morale, load-driven
      drain, walkouts with storm-off animation, chef covers dead stations
- [x] Physics chaos v1: smash debris burst; dropped plates done
      (fires/pans TBD)
- [x] Scream mechanic + YES-CHEF chorus (randomized call-backs,
      adrenaline window, rising morale cost)
- [x] Review card v1 — receipt-style card, quotable critic line, stat row,
      COPY REVIEW clipboard artifact, seeded replay

## Week 2 — the game gets its brain

- [x] Critic detection v1: inspector on a fast tell clock (phone + notes),
      civilian decoys, flag via raycast click, dessert deadline slams shut,
      signature-dish ordering (always the Wellington), critic verdict on card
- [x] Service pressure: 55s ticket TTL + table walks, streak system,
      dessert-course stampede, BEEFCAKES rival set-pieces (loiter warn,
      bespoke steal line, torn rail stub), regulars forgive once
- [x] Feel layer: full keyboard play (1-9/S/B/X/F/space/P), pause,
      ambient chef barks, guest heckles, verdict stamps, synth SFX
- [x] Plating decisions (20 Nov, the 9/10 patch): every plate has a sear
      window — FIRE (F) inside the gold for +8, or fire early to free the
      slot at −6. Waiting is playing.
- [x] Ego with a job (20 Nov): spendable clout in the back office
      (inspector's champagne, dessert on the house, name above the door
      +1★), ego-gated review lines, lifetime-ego LEGEND ending
- [x] The quiet virtue (20 Nov): zero screams over 8+ covers earns the
      SILENT SERVICE star + review line — restraint is a strategy now
- [x] All-eleven push (20 Nov): coursing (tables eat together +6), 86 the
      dish (E, slate-wipe with a price), table requests (FAST/EXTRA CHAR
      bets, D to refuse), streak ceremonies (×10/×15/×20), Beefcakes'
      runner (visible body, H to shoo), critic's exit (head high / coat on),
      ego tiers (COMMIS→LEGEND, door needs CHEF), call the board (3 wagers),
      the man with the van (£100/£130 loan), split-sauce whisk (M),
      edge-char from smouldering stations (+4, fire sooner), mid-service
      table comp (C, £20). Verification caught a real bug: requests were
      cleared on pull — cravings now survive to the pass.
- [x] Cohesion pass (20 Nov): expo language (FIRE/HANDS/CORNER with
      all-day counts), kitchen memory (smashed dish haunts family meal,
      press remembers silent nights, BEEFCAKES remembers outbids, van
      reminder on debt nights), hidden nuggets (Wellington trilogy,
      empty-pass scream, champagne-knew verdict, silent-legend tail,
      fish joke).
- [x] Brigade sim depth: trauma scars on walkouts (persist, drain
      faster), defections via feud (NEW_BLOOD replacements), morale
      carries overnight with partial rest, cook memory (favourite dish
      bonus, sendback/overscream grudges with personal barks, cleared
      by the family meal)
- [x] Progression skeleton: 3 venues star-gated (5★→LE MOSH,
      10★→MOSH & SON), per-venue price/spawn/critic-tell multipliers
- [x] Multi-night residency: 9-night arc, cash ledger (covers − wages
      − breakage), office briefing screen, feud cards with choices,
      localStorage save/resume, three endings
- [x] Morning fish-market bidding (3 seeded lots, contested outbid vs Beefcakes, per-station quality buffs)
- [x] Run mutators (20 Nov): one HOUSE RULE per residency, chosen N1 — DOUBLE SHIFT (doubled runners) / NO BIN (86 off) / SHORT FUSE (20% faster walks)
- [x] Provenance texture (20 Nov): one true clause per market lot in three voices (fishmonger/butcher/farm), craft line in the family meal, sensory payoff in the verdict, press headline on 4–5★ cards — gossip, never lessons
- [x] Verbosity cut (20 Nov): service hints stateful-only (runner/request/flag), bad serves one line, feed lines numbered not narrated, new ticker lines pop, low-morale cooks tremble — motion carries urgency, words carry verdicts
- [ ] Menu setting / station assignment layer on top of bought stock
- [ ] Dedicated coaching actions (drinks/press exist; named training TBD)

## Week 3 — dress it like a band biopic

> **Pivot (19 Nov): the form upgrade.** The art direction is locked; the
> camera is not. Full plan: [first-person-upgrade.md](first-person-upgrade.md).

- [x] Phase 1 — first-person pass: pointer-lock camera, constrained look,
      shimmy, hands + plate, RMB inspect, center reticle, charge scream,
      `V` fallback (dates to Week 3)
- [x] Phase 2 — the room answers: look-to-aim fires/guests/rail,
      dining room, rail cap, physical ticket rail, 3D speech bubble,
      spatial audio beds (per-station sizzle, murmur, rail drone) +
      panned one-shots, station heat glow with smoke warning, readable
      dining tables (press / regulars / couple / walk-in), critic
      escalation tells
- [x] Ambient life (21 Nov): guests sip + weight-shift on their own
      clocks, sconces dip with candle-grade flicker, service bell dings
      on every serve, cooks idle between plates, bad ticker lines
      tremble once, title card drifts — small + slow, so the urgent
      channel (fire, dying tickets, phone flash) keeps the frame
- [ ] Phase 3 — prep as a place: office scene, desk objects, one decision
      each, night-gated disclosure; Night 1 enters service directly via the
      two-action opening (revised 21 Nov: replaced mid-rush cold open;
      prep lives in the optional KITCHEN BOOK)
      _(family-meal ritual already in: praise / crispy bit / silence,
      clears grudges)_
- [ ] Phase 4 — venue re-dress (stall → bistro → flagship), lighting tiers
- [ ] Full cast + props via the pipeline (Idol Max / meshy-t2.5)
- [ ] Complete audio pass: 8–12 voices, music score _(synth SFX +
      ambience beds done; first voice slice shipped 20 Nov — local-synth
      YES-CHEF chorus + review read-out, VOICE toggle (U); ElevenLabs bake to go)_
- [ ] Feud system + rival chefs (incl. Beefcakes), newspaper clippings
- [ ] VHS-grain flashbacks, title sequence, review card art
- [ ] Hidden critic-mode unlock

## Week 4 — polish, check, ship

- [ ] opengame check --build cycles; resize across the 5 viewports _(CSS pass shipped 20 Nov: 1100/760/480 breakpoints + voice button; verify on preview)_
- [ ] Performance pass: 45fps @1080p on ordinary laptop, <50MB first frame
- [ ] Playtest sessions (10/day allowance); fix confirmed findings only
- [ ] Deploy early, iterate — latest live version at deadline is judged.
      Runbook: [deploy.md](deploy.md) (deploy from the root; `build.output` packages `dist/`)
- [x] Publish → Simulation & management + all three sponsor tracks
      (21 Nov — FIRST publish, release `b21576f9` / version 8 / SUB-1885
      live at https://opengame.io/g/9i7mjkmdx4. Jam answers go on
      `opengame publish`, evidence text on the deploy page)
- [ ] Cross-submit to Chroma Awards (by Jan 7) — interactive narrative _(checklist: [chroma-submit.md](chroma-submit.md); same bytes as the OpenGame build)_

## Shipped 30 Nov — legibility + arcade slice (tests 263/263, build clean)

- [x] Priority-stack camera narrator + impulse + dead zone + `?debug=director` viewfinder
- [x] Inspectable brigade: BT runtime + stage, shared blackboard + walkout HSM + debug branch
- [x] Audio as evidence selector (fire > sauce > drowning > walkout > critic > runner)
- [x] LOD measured (guest-b 70% validates, ~13%); `scripts/lod-characters.mjs` + `docs/perf-lod-note.md`, binaries untouched
- [x] Arcade slice: 3-min single service from title, review returns to title

## Released 2 Dec — version 28, release `d7a83cfe`, SUB-6584

Live at https://opengame.io/g/9i7mjkmdx4. Deployed from the root, review passed
on the first playtest, no refusal. Carries the rail/docket perf work, the
`shadows="percentage"` correction (three r187 removed PCFSoftShadowMap and the
bare flag was silently falling back), and the pulled `opengame.json` with
`controls: [keyboard, mouse]`.

Two check results to keep in mind on the next deploy: `missing-ref` reports 8
files under `assets/` (the inner half of `modelUrl()`'s template string, and
three's unused draco defaults) — heuristic, and the models load; the runtime
`assets/three-*.js` request was clean in the browser. `engine` is always
inconclusive until review playtests it.

## Shipped 2 Dec — playtest response (tests 292/292, build clean)

- [x] Hold ladder `liveCapFor` 4→9 by night (+ `MAX_LIVE_DOCKETS` shared with the scene);
      dessert stampede and `expedite` respect it
- [x] Pace floor eased in (7 s at open → 1.2 s over 25 s) instead of stepping to 1.2 s
- [x] `CLOSES IN` countdown + `LAST ORDERS` beat; bad nights still play to 150 s
- [x] Night-1 teaching hint: what a good service is, and the keys that make one
- [x] Waiter lane cleared (deep tables forward, 0.96 m / 1.05 m) — unverified on
      hardware. Re-read from `DiningRoom.tsx` on 2 Dec: the waiter's lane is
      z = -8.4, the deepest seated guest now resolves to about z = -7.44
      (group -7.15, local offset -0.34 at 0.86 scale), the two old -8.1/-8.2
      tables are gone, and the far wall's inner face is -9.45 — so by placement
      the lane clears by roughly 0.9 m and the walk-through cannot recur from
      coordinates. What still needs eyes is the rigged body's real bounds
      (coat, arm, tray swing) overhanging those numbers
- [x] `PassPrinter`: frozen roller, half-fed sheet, amber lamp, one bark per night
- [x] Rail draws all nine keyed dockets (0.34 m pitch); digits 7–9 no longer invisible
- [x] Rail `serviceTime` re-render + per-spawn docket rasterisation — paper
      painted once and blitted, canvases pooled, stub self-gates in its frame
      loop; 1.509 → 0.114 ms per nine-card burst (13.2×, 5×100 bursts, headless
      Chrome/ANGLE Metal). See [perf note](perf-frame-budget.md)
- [x] Judder measured on hardware that renders: 60.2 fps at service start,
      53.4 fps mid-service at 1280×633 DPR 1 on an Apple M3 — median and p95 on
      the 16.7 ms window, but 3 frames over 33 ms and one at 450 ms
- [ ] Profile that long frame (hitch, not overload) and re-measure at 1080p
      DPR 1.5, where fill is ~5× — see [perf note](perf-frame-budget.md).
      Per-frame draw load read from the renderer on 2 Dec: **373 calls,
      1,987,427 triangles, 331 geometries, 85 textures, 31 programs** — the
      triangle count is the place to look
- [x] Rail composition: the dockets sit under the status panel and off the
      default view; the night-1 hint points at cards a player cannot see
      — fixed 6 Dec (below)
- [x] 5 Dec re-render pass: scream meter lifted out of the HUD root,
      positional digits off the docket paper, resolution ratcheted instead of
      limit-cycling — see [perf note](perf-frame-budget.md). Still open: the
      HUD root's own 10 Hz subscriptions and the instanced-mesh pass

## Shipped 6 Dec — player-feedback pass (tests 316/316, build clean)

- [x] Status panel legibility: the hint lines moved inside the `.house-left`
      scrim as a stacked `.hints` column — cream on dark glass instead of
      yellow over the scene, and no more stacking on top of the telemetry
- [x] Waiter passage proven by posed bounds, not arithmetic: 46 samples over
      the 45 s walk loop give nearest body −8.13 m and stride rear −9.26 m
      against diners' deepest rear −7.87 m (dado rail front −9.39 m, wall
      −9.45 m). Guest clips pinned at the hips' x/z after measuring up to
      0.45 m of clip drift outward — see [design.md](design.md)
- [x] Kitchen chatter (ElevenLabs v3 text-to-dialogue): ten baked takes —
      calls, "heard"-style answers, grumbles under 35 morale, praise when
      flying — scheduled 22–38 s through the service tick, with a quieter
      chorus answer about a second behind a golden fire. Voice-only, bypasses
      the VOICE toggle but respects master mute, ~330 KB in `public/voice/`
- [x] Rail composition: the row centres on the live count around x −0.55 m
      instead of hanging from slot 0, so a short rail's dockets sit 26°…6°
      left of the reticle rather than 51–55° (outside the 16:9 half-frame and
      under the status panel). First-person view verified by camera projection:
      cards at 1.99 m, no occlusion; hint names the keys as well as the aim

## Contest track — Z-Axis, closes 24 Jan

Terms researched 2 Dec: [research/z-axis.md](research/z-axis.md). The
build-in-public pool is paid **in the order videos are reviewed**, so a post
in December is worth more than a better one in January. Process and ledger:
[devlog/build-in-public.md](devlog/build-in-public.md).

- [x] Write up the character/motion pipeline — 5 generated characters and 5
      text-to-motion clips were shipping undocumented (meshy-pipeline.md §Batch 2)
- [ ] Submit the Gaming entry in December with what exists (live game,
      props, characters, [meshy-pipeline.md](meshy-pipeline.md)) — editable
      until close
- [ ] Demo video on YouTube/Vimeo/Bilibili + cover image + tool declaration
- [ ] Trend check (oriane.xyz / `monid` TikTok feed) before writing hooks
- [ ] **Video 01 for TikTok** — see [z-axis-video-01.md](z-axis-video-01.md);
      blocked on a 60 fps capture box (this machine cannot hold the frame rate)
- [ ] Gate, post, register slots 01–06 (`#ad` + link + registration); none is
      registered yet
- [ ] Fix the waiter lane and measure judder before any gameplay footage is
      filmed — craft is 30% of the score
- [ ] Making-of slots 07–08 (the sentence → body → apron-rip provenance)
- [ ] Keep every registered post public and unedited until 31 Jan
- [ ] Verify PayPal + tax details in February (14-day reply window or forfeit)

## Standing disciplines

- Commit often — clean dev history is the eligibility evidence.
- Track decisions in this file; keep design.md the single source of truth.
