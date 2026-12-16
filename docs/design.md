# MISE EN MOSH — Design Doc (living spec, updated 2 Dec 2026)

## Fantasy

You are THE CHEF — not cook #3. The pass is your stage. Approve plates or
smash them, scream the brigade into gear or coach them into shape, watch
the dining room for the one guest who decides your stars. Three nights a
week you run service; between services you run your mouth, your menu and
your feuds.

North-star feeling: **authority under pressure.** Ramsay's "Wembley Stadium"
roar when the third star lands — and the pan-throwing cost of getting there.

## Flagship direction — culinary authorship and a living restaurant

**Status: a bounded flagship route is implemented and verified locally; the
larger ambition and visual/human acceptance remain open.** The local build now
connects independent stations, visible food conditions, a timed sauce correction,
and a credited Wellington revision across service → morning → next service.
This does not yet establish culinary authenticity, emotional attachment or the
full nine-night arc. The owner has twice said the proposed uplift is not
ambitious enough. A coherent, colourful kitchen is the visual foundation.
The larger promise is:

> Build a restaurant with a recognisable culinary voice, conduct its brigade
> through extraordinary services, and live with what your food and leadership
> mean to the people around you.

The game should be recognisable in a silent screenshot, pleasurable during an
ordinary interaction, and memorable as a story the player can tell afterwards.
Its identity comes from culinary authorship, expressive service and persistent
relationships working together.

The [playable art direction](#playable-art-direction--expanded-target-21-nov)
defines the image, animation, sound and performance contract. The
[attachment plan](player-attachment-plan.md) owns implementation status and
milestones. The existing loop below remains the baseline; this section
describes the intended transformation. Only the bounded implementation identified
in the tracker should be read as present.

### Critique response — active acceptance contract (24 Nov)

The critical review found five failures in the current rules: stars can reward
side games more than cooking; the nine nights repeat pressure rather than
escalating it; several rescue verbs are too cheap; food quality and hospitality
are mixed into one number; and the opening teaches a sequence before judgment,
then reveals the whole control surface. These are design defects, not a request
for more content. The following contract supersedes contradictory baseline rules.

**1. Stars measure the restaurant, not the meta-game.**

- Services begin at zero stars. Culinary quality contributes 0–3 stars;
  hospitality contributes 0–1; holding the brigade and completing the service
  contributes 0–1. Misses and walkouts can remove at most two stars. The review
  shows each axis and the arithmetic so a player can explain the result.
- Critic detection, silence, smashing, folklore and bets never award a star
  directly. They may affect ego, an accolade, dialogue or the critic's memory.
  A destructive action only improves the score indirectly by preventing a worse
  plate or loss from reaching the dining room.
- Reaching ten stars does not guarantee the final victory. Venue upgrades and
  the ending also consider culinary standard, hospitality, brigade continuity
  and the player's restaurant history.

**2. Food and hospitality have separate evidence.**

- `qualitySum` is culinary only and derives from the same `DishCondition` the
  player can inspect. Coursing, requests, refusals, comps and critic attention
  never alter plate quality.
- `hospitalitySum` records the social outcome: timely courses, requests answered
  or refused, room care and a fed critic. The review reports average food and
  hospitality separately; critic copy names each independently.
- Physical condition, pass judgment, HUD feedback and review cannot disagree.

**3. Every service verb has a price and an honest consequence.**

- Send-back preserves the order's age and the cook's workload. A remake can
  repair a real fault, but cannot refund the table's patience or guarantee that
  the correction survives the next cook's work.
- RUN TABLE serves only the held plate unless the player deliberately commits
  the ready peers shown by the action. No hidden batch action.
- Eighty-six resolves only the affected orders and records the displaced covers
  as misses (or an equivalent explicit service loss). It cannot erase work.
- Bread costs £3, is unavailable without that cash, and buys patience rather
  than quality. Expedite deliberately advances pressure and cannot bypass the
  rail cap or spawn a ticket while the printer is already firing.

**4. Nine nights means nine different decisions.**

Each night declares one central dilemma, one changed service condition, one
brigade opportunity and one grounded next-morning payoff. Nights 1–3 establish
standards and trust; 4–6 introduce outside pressure; 7–9 make accumulated
relationships determine available help and the cost of success. The final
service uses the actual menu, recipe contributors, honors, grudges, trauma,
defections and regulars. Two play styles must change who helps, what can be
served and what the ending remembers—not just the total stars.

**5. The opening teaches observation before command.**

The approved direct entry remains. Petra presents the first plate and the player
serves it; the second plate must be turned and its observed defect understood
before SERVE / SEND BACK / SMASH is enabled. The action produces an immediate
character response and a visible consequence. Waiting remains free during this
lesson. Ordinary controls are disclosed when their object or situation becomes
relevant; the permanent utility rail is reduced to the current decision.

**6. Scope is earned.**

No new verbs are added during this correction. A retained system must either
create a memorable core-service decision, deepen a named relationship, or pay
off in the ending. “Attaches to a key” is not sufficient. Anything that only
multiplies numbers, hides behind a modal, or repeats another system is demoted
to presentation or removed from the critical path.

**Acceptance:** targeted rules tests cover every bullet above; the production
build passes; the real entry route is exercised in a browser; and unfamiliar
player observation remains a separate human gate. Automated reachability is
not evidence of fun, readability or emotional attachment.

### The signature experience

Proposed example, to prove through play:

Petra brings her Wellington to the pass. You turn the plate and inspect the
cut. Its pastry and centre look right; Dimitri's sauce leaves a visibly broken
trail on the spoon. Two plates for the same table are ready, and one guest is
already watching the door.

You can send the meal now, hold it while you correct the sauce at the pass, or
ask Dimitri to remake it and change the table's firing order. Each choice
changes real food condition, timing, workload and a person's response.
Petra can protect the ready dish while you work if her state and station allow
it. The runner takes the actual plates together; the table's reaction follows
what arrived.

The pleasure is in noticing, deciding, handling and coordinating. A spoon
through sauce has resistance and leaves an informative trail; a plate has
weight; a cook meets your eye; the room briefly releases its tension when the
table lands well. These are playable actions, not a cutscene that resolves
the problem for the player.

The next morning, you and a cook can revise one supported element of the dish.
The recipe records the change and its contributor. On the next service the
revision changes preparation, presentation or the way the dish must be timed.
The player has made something that belongs to this restaurant.

This situation must branch coherently if the player serves imperfect food,
requests a remake, humiliates a cook, or never asks for help. A helpful act
must be earned and possible in the current state; the director cannot invent
an available cook or guarantee success for dramatic effect.

### 1. Give the chef a craft to master

Build the repeated interaction around **handle → read → decide → finish →
send**. Not every plate needs all five steps: familiar, readable dishes can
be dispatched quickly, and the player chooses when deeper inspection is worth
the time.

- Inspect with physical actions appropriate to the dish: turn a plate, reveal
  a cut surface, move sauce with a spoon, or test a crust. Each action exposes
  useful evidence. Avoid making every order a sequence of compulsory gestures.
- Make a small set of expert interventions consequential: repair an emulsion,
  adjust a supported finish, redirect a plate, or hold a table's course.
  Skilled attention can rescue a service; it cannot instantly fix every
  mistake or replace the brigade's work.
- Use tactile animation, spatial sound and brief illustrated accents to make
  craft enjoyable. Teach the meaning of cues through use and feedback.
  Do not replace visible evidence with an unexplained colour-coded taste meter.
- Keep dish condition authoritative. Inspection, texture, sound, service
  outcome and review must agree. There is no hidden random verdict that
  contradicts the evidence after the player commits.
- Mouse, keyboard and both existing camera modes reach the same decisions.
  No microphone, gesture-recognition service or precision motor trick is
  required to be a competent chef.

### 2. Let players develop a culinary voice

The menu becomes a playable set of commitments. A selection changes the
stations and techniques the brigade must coordinate, not just a quality bonus.

Start with a bounded set of researched variations on existing dishes. A recipe
can develop through an ingredient choice, a technique or a finish that we
actually represent and simulate. Show the consequences in the food, workload
and timing. Do not promise arbitrary ingredient combinations that the renderer
and rules cannot distinguish.

Recipe development happens after the player has cooked and met the brigade;
the approved direct opening remains. A first morning may offer one meaningful
revision with a cook, enacted around the tasting bench or kitchen book.
Later, menu composition lets players choose a reliable service, an ambitious
signature dish or a demanding combination suited to their team.

Record a dish's lineage: its chosen culinary version and sources, house
adaptations, contributing cooks, previous revisions and significant services.
Credit is a relationship decision with visible consequences. A shared signature
can become a source of pride; appropriating a cook's contribution can leave
a different memory.

Research the traditions represented by the current menu in depth before adding
more cuisines. Supplier relationships, tools, preparation rituals and particular
people carry the context. Cultural claims need sources and appropriate human
review. A character's name does not supply a nationality or a family history.
Specific recipes and their variations deserve care even when the surrounding
kitchen is comic.

### 3. Make service an ensemble performance

All three stations need real independent work, ready space and collection
rules. The chef can fire, hold, redirect, request a correction and coordinate
a table using one consistent targeting model. The visible cook, docket,
held plate and command must always refer to the same order.

The cast performs intention: concentration, irritation, pride, anticipation,
exhaustion and relief. Cooks have recognisable ways of working and supporting
each other. Look, posture, timing and contact carry meaning at play distance.
Neighbour reactions are local and motivated; the room does not bounce together.

Build a service score from the actual work: calls and acknowledgments, knives,
whisks, sizzling pans, the bell and footsteps. Music can respond to the phase
and intensity without turning timing into a mandatory rhythm game. Quiet
moments make a successful rush and a fragile dish feel different.

The authored dramatic situations should emerge through these rules: a course
that must leave together, an ingredient shortage, a regular's meaningful
request, a cook asking for help, or a critic waiting while the house is strained.
They establish stakes and opportunities; they do not prescribe the player's
answer or fabricate a rescue.

### 4. Make the restaurant acquire a history

Persistent choices should change the place and its people across the nine
nights, alongside the existing stars and cash:

- Recipes gain annotations and contributors; the menu and preparation change.
- Suppliers and regulars remember specific interactions and return with
  opportunities grounded in those events.
- A cook's station, habits and willingness to help reflect shared experiences.
- Selected physical traces remain: a repaired object, a keepsake, a clipping,
  an annotated recipe or a changed place setting. These are authored objects
  connected to facts, not a general clutter simulation.
- Family meal lets people respond to what actually happened and influence
  tomorrow. It is a human scene with a useful choice, rather than another
  mandatory statistics screen.

Make the dining room part of the same restaurant: courses arrive, guests wait,
taste, talk and notice each other. An inspector's social behaviour belongs in
that activity. Guest reactions express context and preference; one universal
applause animation cannot stand in for understanding the food.

The final night brings the player's menu, accumulated relationships and
leadership style into one service. The ending shows who helped build the
restaurant, which dish became its signature and what the achievement cost.
Two approaches must produce visibly different memories and opportunities,
not merely different totals.

### 5. Make the ordinary moment spectacularly specific

The art pass applies to the complete experience: room, cast, food, hands,
dockets, dining activity and sound. Carved silhouettes, saturated ink,
illustrated surfaces and choreographed movement make one visual language.
Close-up food must look worth cooking and eating; wide views must make the
brigade's relationships and priorities readable.

Reserve flourishes for actual meaning: a confident pan turn, a knife revealing
a beautiful interior, a runner receiving a complete course, a cook catching a
plate. Brief drawn accents and selective emphasis can heighten those moments
without stealing the camera or covering evidence. Routine actions should
already feel good before we add a celebration.

An authentic shareable artifact can be the player's house recipe, contributors
and the service that made it famous, supported by the event history. Sharing
is optional and never substitutes for experiencing the scene.

### Scope, production and proof

The full ambition is a nine-night authored residency, delivered in measurable
milestones rather than an uncosted list of parallel systems. Existing offline,
desktop, startup and download constraints remain. This document does not
authorise paid production, change the stack or claim a delivery date.

Keep rule state, event facts and presentation responsibilities explicit.
Recipe revisions and relationship memories require versioned save migrations;
existing careers and newer-save protection remain intact. Simultaneous cooking
requires a ticket-lifecycle refactor, not an animation shortcut.

The first flagship checkpoint is **one complete service, the next morning and
the beginning of the following service**, showing:

1. The whole kitchen and all three cooks meeting the new visual identity.
2. Real station coordination and a learnable physical food judgment.
3. A player-chosen intervention and a character consequence.
4. One supported recipe revision with a contributor, remembered and visibly
   expressed when the revised dish is cooked next.
5. The same experience remaining legible and responsive at the documented
   performance target.

Then extend authored dish variations and dramatic situations across the
residency. Internal material/rig tests can be narrow, but a polished isolated
corner is not this checkpoint.

Acceptance requires human play and listening as well as rules and performance
evidence. Players should be able to describe their culinary decision, recognise
a cook's response, identify a change they made to the restaurant, and want
another service. A test suite, an attractive still or a model-generated score
cannot establish that these experiences are fun.

## Core loop — one night

1. **PREP (morning)** — the MORNING MARKET offers 3 seeded lots per night (each with one true clause from its voice: fishmonger, butcher, farm — gossip, never lessons)
   (day-boat scallops, dry-aged beef, "yesterday's fish"...). One lot is
   contested: BEEFCAKES wants it too — outbid him (+£20, +1 heat) or let him
   have it. Bought lots buff a station's plate quality tonight; walk-ins are
   per-night (not saved, so reload can't double-buy). Then the back-office
   shop (drinks / pans / press) and the night's feud card.
2. **SERVICE (the action layer)** — tickets fly in on a rail; brigade works
   stations (physics chaos: pans, flames, dropped plates); finished plates
   hit the pass and YOU judge: SERVE / SEND BACK / SMASH. While a dish
   plates, the last 30% of the cook is the sear: FIRE it inside the window
   (F) for +8 quality, or fire early to free the slot at −6 — waiting is
   playing. Escalating disasters: fires, equipment failure, walk-in
   shortages, staff tilting. Zero screams across a real service (8+ covers)
   earns a SILENT SERVICE accolade and a quieter critic response; it does not
   award a star directly.
   Tables course: plates for one table landing within 20s of each other
   ride the heat (+6 each). Mid-rush you can 86 a dish (E) — dockets binned,
   tables wait, the cook takes it personally. Tables send requests (FAST /
   EXTRA CHAR): nail them (+10) or get noticed (−8), refuse them (D) and
   the press writes it down. Split sauces can be whisked back (M). A
   smouldering station kisses plates with smoke (+4, fire comes sooner).
   Champagne can be comped mid-service (C, £20): the room exhales, the
   regulars remember. The pass speaks kitchen: FIRE calls with all-day
   counts, HANDS and CORNER on the walk, clean-plate clubs. The kitchen
   remembers: smashed dishes haunt the next family meal, the press
   remembers a silent night, BEEFCAKES remembers the market, the van
   watches from across the street when you owe him. Hidden: the
   Wellington trilogy, screaming at an empty pass, champagne that
   arrives before the inspector asks. Missions 9/10: named critics
   (GILLIAM hates noise, MADAME V drops forks, THE KID films everything),
   provenance lots (Lorna's scallops, layby shrooms, yesterday's risk-fish),
   Table 101 (table 14 wobbles, walks faster, morning seating choice, T to
   move mid-rush), one vow a night (STAR/HOUSE/BRIGADE, judged first on
   the card), folklore tests (fork R / glass W / coat H / return D-F /
   flash-ignore). Coaching (N2+): one session a night — PRAISE (+10 morale,
   clears grudge), DRILL (+3 skill, −8 morale, may grudge), REST (−1 trauma). Menu deck (N3+): feature one dish (+6 tonight),
   rest one (off the rail tonight), one set a night. Venue dressing: the room
   moves up with stars (STALL 86 → LE MOSH → MOSH & SON) — wash warms to gold,
   101's cloth goes starched white and the wobble finally gets fixed. Hidden:
   poke the BEEFCAKES wanted poster 3× on the title card to wire CRITIC CAM —
   live telemetry (photos, last flash, fed/gone) but never the table number.
   101 migrates up with the room (14 wobbly corner → 12 window → 10 center
   stage); T-move and wedge/cloth follow the table. Cam counterplay: on the Kid's night a wired cam gets NOTICED — flashes come ~2× faster (easier to
   spot) but every photo tags the pass (−2 ego). GILLIAM goes still (tells
   1.6× slower, but clocking him pays +5 — tradecraft respected); MADAME V
   nods once (+4 ego, warmth for curiosity). 101 are MARA & JUNE (twenty
   years); house-vow-held makes them permanent (regulars forgive twice
   nightly). Twice-praised cooks earn a once-a-night keepsake (PETRA catches,
   DIMITRI pre-whisks, ANWAR stays). N5 is BEEFCAKES night: price-war feud —
   détente (−£70, runners stand down for good) or rivalry (+heat, doubled
   runners tonight). Reviews report the night as it happened: one headline,
   one defining incident, one consequence for tomorrow, built from recorded
   service events — walkouts, rescues, smashes, folklore outcomes — not pools
   of invented prose.
   Phasing: N1 plate→judge only, N2 sauce + coaching, N3-5 GILLIAM,
   N4 clout, N5 requests+86, N6-8 MADAME V + folklore (R to fix),
   N7 101 harsh + seating (T to move), N8 board+vows, N9 THE KID.
   One interrupt at a time — sauce, request, folklore and runner never
   overlap.
3. **CRITIC DETECTION (the deduction layer)** — one guest tonight is a
   mystery inspector. Watch the dining room between tickets: each critic
   has their own tell, matching their intro — GILLIAM writes in a notebook
   (never a camera), MADAME V inspects the place setting, THE KID films on
   a phone — plus behaviour (orders the signature, arrives alone) and the
   feed's written clue. Flag before dessert or get blindsided.
4. **REVIEW (the share artifact)** — the next morning's card: stars, one
   headline, the night's defining incident and its consequence; supporting
   facts (critic verdict, folklore outcome, stats) live in details. The
   same facts carry into the copied and spoken review and the next
   morning's LAST NIGHT line. Deterministically shareable (daily-seed
   service).
5. **FEUD (between nights)** — rival chefs act: poach your sous chef, tip
   off a critic, steal your reservation book, talk trash in the food press.
   You answer with choices that cost ego, money or favors. Ego itself is
   spendable clout in the back office (comp the inspector's champagne,
   dessert on the house, an accolade for your name above the door) — it doesn't
   keep, so spend it or sober up. Lifetime ego gates the LEGEND ending.
6. **ROLE (stay the chef)** — every verb is a pass verb; a commis mode would need a different keyboard. The rise is the room, not the rank (stall → flagship), and the underdog position is economic (debt, van, stall). N1 briefing: "You're the chef because you're the only one who came back." The receiving end is critic mode (hidden NG+): same systems, reversed lens — not a new game.
7. **SCOPE GATES (system vs hint)** — a retained system must create a memorable
   core-service decision, deepen a named relationship, or pay off in the ending.
   It must resolve within a night or across the arc and give the player agency.
   Everything else is a hint: bark, feed, feud card, folklore, review tail.
   Fatigue/joy/communication are already simulated — name their thresholds.
   Cleanliness, inspections, sickness, vermin, covers, TV: events and textures,
   never meters. No system punishes curiosity. Adding another keybinding is not
   a scope justification; no new verbs are part of the current correction.
8. **FLYWHEEL (adaptable × adaptive × retained)** — adaptable: loadout (menu, vows, seating, bets, one HOUSE RULE per residency: DOUBLE SHIFT / NO BIN / SHORT FUSE, chosen N1) plus cross-night combos the feed acknowledges. Adaptive: the game remembers (grudges, press, BEEFCAKES, truce) and says so every morning (morningPaper line). Retained across runs: legends on the title card, daily shared seed, covers collected per ending, critic mode as NG+ (shipped P0–P4; P5 sketched in [archive/scope-flywheel-plan.md](archive/scope-flywheel-plan.md)).
   Ego wears tiers (COMMIS → LEGEND); the room says the new name out loud.
   Call the board: one wager a night (covers / no walks / clock the
   inspector). A man with a van floats you £100 — he wants £130 back
   before the residency ends. Streaks detonate at ×10/×15/×20. BEEFCAKES
   sends a runner you can shoo (H) — it costs you a second. A spotted,
   well-fed inspector leaves head high; an unspotted one slips away.

## Progression

Street stall → bistro → flagship → empire. Stars come from food, hospitality and
a brigade that finishes the work; venues rise at five and ten earned stars.
Passing ten stars opens the final venue but no longer guarantees victory: the
ending also reads the player's culinary record and what the restaurant cost its
people. Each venue adds ticket pressure, new service conditions and critics with
subtler tells. The [night-arc contract](player-attachment-plan.md#critique-response-night-arc-contract-24-nov)
defines the distinct escalation through all nine services.

## Brigade sim (the heart of depth)

Each cook: `skill`, `speed`, `morale`, `trauma`. Screaming = output now,
morale debt later — walkouts mid-service, flame-outs, or a cook who
becomes a star under you. Coaching between services (clawdy mechanic:
invest time, watch them adapt or fail). A brigade member you've broken
can defect to a rival — and return as their sous chef for a revenge
service.

## Voice layer — the ElevenLabs centerpiece

Sponsor brief is "voice that changes how the game feels." Voice IS the
game here:

- **Voice Design**: every brigade member, rival chef and critic gets a
  designed voice (8–12 distinct voices).
- **Text-to-Dialogue**: service barks, feud cutscenes, the review read-out (first slice shipped: local-synth YES-CHEF chorus + review read-out, VOICE toggle U — ElevenLabs bake replaces it).
- **Service chatter (shipped, ElevenLabs v3 text-to-dialogue).** The kitchen
  talks around the shouting: "Order up!" → "Heard, chef." baked as ONE
  dialogue take so the answer lands on the model's own beat; dry grumbles
  between courses ("Every night with the soufflé."); quiet praise when the
  brigade is flying ("That plate's a peach, chef."). Scheduled off the
  service clock (~22–38 s between beats; grumbles when the weakest cook's
  morale is under 35, praise when flying), and a player's golden fire draws
  a quieter chorus answer ("Heard/On it/Yes, chef") about a second later —
  the responder is gated on the same fire that calls the station back.
  Voice-only by design: never feed text, plays regardless of the VOICE
  toggle (master mute still silences it) because it is the sound of a room
  working, like the sear is. Baked by `scripts/elevenlabs-chatter.mjs`
  (anwar = the call, dimitri = the answer); ten takes, ~330 KB total.

- **Sound Effects**: ticket printer, pan hits, fire, plate smash, dining
  room murmur — the kitchen cacophony is a mechanic (you hear a station
  go quiet before you see it).
- **Music**: 90s band-biopic score (the BBC framed the chefs as "the Chef
  Pistols") — grimy intro riff, service-time adrenaline, acoustic comedown
  for the review card.
- **Forced Alignment**: karaoke subtitles on screaming fits — comedy and
  accessibility in one.
- Signature mechanic: the **YES, CHEF** call-response. You scream, the
  brigade answers. Chorus quality = morale read-out you can _hear_.

## Art & asset pipeline (all baked, all in-bundle)

- **fal MiniMax H3 Image** (free until ~Dec 1): dish art, menu cards,
  rival portraits, newspaper/review clippings, venue exteriors, title art.
- **fal Idol Max / Turbo**: hero chef + key characters — image → rigged
  GLB with animations in ~20s.
- **Meshy t2.5** (smart topology, T-pose + rig + free walk/run):
  brigade characters, critics, kitchen props, plates/food at game
  polycounts.
- **Meshy 7.1**: hero props only (the pass, the range, signature dishes).
- Direction: band-biopic grain — VHS-grain feud flashbacks, warm pass
  lighting vs cold dining room, ticket-rail typography, chunky readable
  stations (Papa's-legibility × The-Bear-grit).

## Viral/share design

- **Daily service seed** — same tickets for everyone that day; "Tonight's
  Review" card is the share artifact (stars, covers, walkouts, scream of
  the night). Legends (best streak, silent fives, covers) persist on the
  title card across runs; covers are collected per ending tier (§8).
- **Funny failure is the marketing** — fires, walkouts, the critic
  catching a burnt plate, a brigade member hurling their apron at the
  pass.
- **Hidden mode** — at 3 stars, flip roles: play as the inspector
  infiltrating someone else's service (the receiving end; NG+ per §6).
- **Beefcakes** — gym-bro rival chef: protein-only menu, shirtless
  birthday posts mid-feud. (Named for the Ramsay-at-60 thirst-trap cycle.)
- Screenshot test: a screaming chef silhouette at the pass in a ticket
  storm — legible in 3 seconds, no caption.

## Scope fence (30 days, one dev + agents)

- ONE core room per venue; camera mostly fixed (ticket rail + pass +
  dining-room window). No open world, no multiplayer, no runtime AI calls.
- Scripted+baked dialogue trees, not runtime LLM (offline review).
- Systems create a core-service decision, relationship memory or ending payoff;
  everything else ships as a hint (see §7). No simulated meters without verbs.
- 8–12 voices, ~20–30 generated characters/props max, curated hand-fixes.
- Complete game = 3 venues, ~15 services, feuds, ending (3rd star or
  flame-out epilogue). Short and polished > long and thin.

## Tracks

- Genre: **Simulation & management**
- Sponsors: ElevenLabs (flagship), fal, Meshy — all three, earned via
  real usage.
- Cross-submit: Chroma Awards Experimental / open format as interactive narrative ([chroma-submit.md](chroma-submit.md)) — same bytes, second surface.

## Build history

Nov 18–19 nightly build notes live in [archive/build-history.md](archive/build-history.md).
Shipped plans live in [archive/](archive/) (9/10 missions, scope-vs-hint flywheel).

## Reused DNA (ideas only — legal per rules §06)

| Source                                      | Becomes                         |
| ------------------------------------------- | ------------------------------- |
| clawdy — coach an agent, watch it adapt     | brigade training sim            |
| NIGHT SHIFT / detective — spot the impostor | spot the inspector              |
| snapflip — order-book bidding               | morning fish market             |
| sportwarren — stats-as-love-letter          | brigade sheets, service reports |
| agnej / pinball — physics chaos             | service-floor physics           |
| enigmagift / writersarcade — gen pipelines  | asset pipeline patterns         |
| Beef Cakes (unused name)                    | rival chef character            |

## Art direction — locked (19 Nov)

**Gilliam collage people / linocut food / '70s cookery paper.**
Recraft styles: gilliam-collage da25e4f6, linocut-food 4d3d77fd,
cookery-70s f7f7d7fa (riso-punk f7ae045b banked as alternate).
Band-biopic retired — it produced the cinematic brooding we escaped.
Cast cards + title lineup in assets/recraft/cast-gilliam, dishes in
food-lino, market chalkboard in paper-cookery.

### Playable art direction — expanded target, 21 Nov

**Status: playable foundation implemented; art direction and motion acceptance
remain open.** The brighter room, collage portraits on articulated cooks and
condition-driven food volumes are running locally. They are not a claim that
the finished artwork's quality has been met. The owner wants a more immersive,
performant, colourful kitchen that expresses fun, passion and the cultural
specificity of its food. A brighter corner is insufficient. The next visible
milestone includes a coherent, inhabited **whole kitchen and first service**.
This is the presentation foundation for the broader
[flagship direction](#flagship-direction--culinary-authorship-and-a-living-restaurant);
visual coherence alone does not complete that milestone.

**Creative direction: a living kitchen print.** Carry the collage cast, carved
linework, saturated ink and cookery-paper identity into the playable world.
Use deliberately shaped, stylised 3D for people, hands, tools and food, with
illustrated surfaces and layered background dressing. Foreground subjects
must have volume and survive both existing camera modes; a portrait on a
camera-facing rectangle cannot replace a performing cook.

The active title/cast and food artwork are the visual anchors. The retired
photographic `style-refs/` images may inform kitchen layout, but must not
restore their brooding exposure or realistic material treatment. This
brighter treatment deliberately departs from the title illustration's large
black background while retaining its ink, shapes and colour relationships.

**Image rules**

- Replace the generic primitive cast and hero objects with authored
  silhouettes: expressive heads, readable hands, distinctive clothing,
  curved cookware, shaped handles and food with actual structure.
- Use warm cream, tomato/vermilion, mustard and petrol/turquoise as a coherent
  palette. Reserve dark ink for drawing, separation and selected recesses.
  Faces, food and working surfaces stay readable in shadow.
- Keep print marks attached to their surfaces and broad enough to read from
  the pass. Avoid crawling grain, a global scribble filter and identical
  roughness on cloth, copper, ceramic and sauce.
- Compose a foreground pass, middle-ground brigade and visible dining room.
  People and food occupy the useful frame; the room has depth, crossings and
  contact, rather than a large empty dark surround.
- Maintain one lighting/material contract across the whole room. Bake static
  richness where possible and reserve dynamic light for meaningful events.

**Food has an identity and a standard**

Every menu item needs its own silhouette, ingredients, plating language,
preparation action, sound and visible condition. Nine dish names cannot share
three pictures. Existing `DishSprite.tsx` maps scallop and foie to the fish
image, and risotto, lamb, purée, soufflé and tart to one quenelle image; those
are placeholders to retire.

For each dish, author a small reference sheet: the specific recipe/version
served by this fictional kitchen, culinary sources, ingredients and technique,
visual target, recognisable defects, service timing, and the cook's connection
to it. Regional variations must be named accurately rather than presented as
one universal standard. Research and culinary review remain outstanding;
character names alone do not establish cultural backgrounds.

Initial performance briefs, proposed rather than historical claims:

- **Petra's Wellington:** careful handling and a decisive cut reveal pastry,
  mushroom layer and centre. Its craftsmanship and her pride are legible.
- **Dimitri's pommes purée:** the spoon leaves a deliberate ribbon; he tastes
  and adjusts before presenting. Care is visible in a seemingly simple dish.
- **Anwar's soufflé:** oven anticipation, visible rise and a careful transfer.
  Its fragility creates urgency; his relief after a successful service matters.
- **Scallops:** distinguish the chosen house sear and interior from a wet,
  pale or overcooked result. Lorna's existing supplier story can appear through
  a crate label and a brief relevant exchange.
- **Risotto:** choose and research the house version, then communicate its
  texture through the pan and plated movement. It must have a different
  working rhythm and inspection cue from pastry or grilled food.

Provenance, equipment, technique and particular people carry cultural detail.
Do not substitute national motifs, caricatured accents or mandatory food-history
paragraphs. Supplier and family-meal stories should affect things the player
sees and chooses. Comedy belongs in kitchen personalities and pressure;
culinary care gives the outcome emotional weight.

Visible food evidence must come from the same condition state that judgment
uses. Cosmetic steam is not permission to imply an independently random
temperature or score. Keep assistance until each dish's evidence is readable.

**The room performs a service**

The brigade has preparation, work, presentation, recovery and reaction poses.
Each needs a different stance, timing, gaze and expression, based on the
existing character art and personality. Preserve planted feet, utensil grips
and contact with the work surface. Body bobbing is not a cooking animation.

A quiet kitchen prepares: a towel folds, a knife is honed, someone tastes.
The rush produces purposeful overlapping actions, calls and acknowledgments.
A coordinated table leaves together; a runner collects real resolved plates;
the guest receives them. A rescue has a visible cause, action and response.
After a hard service there is a recognisable release of tension.

Tie these performances to actual tickets and service events. Idle prep must
not pretend to complete orders. Real simultaneous cooking still requires the
station-lifecycle work in attachment-plan stage 4; animation cannot replace it.

Let emotion include pride, generosity, concentration and shared delight as
well as anger. A good dish earns a glance or a tiny smile before the next
ticket. A justified correction and a humiliating smash receive different
responses. Build on Petra's catch, Dimitri's sauce rescue and Anwar staying.

Physical actions remain quick and satisfying: tickets catch on the rail,
plates slide and settle, spoons lift sauce, pans land with weight, breakage
has contact and bounded debris. Keep targets stable and the inspection area
clear. Input stays responsive during presentation.

**Sound and rhythm**

Use spatial and contrasting sounds: distinct chopping, pan sizzle, whisking,
ceramic contact, oven doors, calls and dining-room responses. Let work sounds
and a restrained musical arrangement build with the service, with quieter
spaces for anticipation, judgment and relief. Do not turn every object into
a constant noise source. Human listening is required before approving the mix.

**Performance is part of the style**

Keep React/Three/Zustand and the current renderer for the first production
proof. Use baked room detail, shared material/texture atlases, instancing for
repeats, authored animation, pooled steam/debris and a bounded light rig.
Start with one shadow-casting key. Measure a new pass before retaining it;
full-screen blur, volumetrics and runtime fracture are not baseline features.

Proposed acceptance target, **not an achieved measurement**: on a recorded
baseline laptop/browser at 1280×720, aim for 60 Hz presentation with frame
interval p95 ≤20 ms and p99 ≤33.3 ms on both the opening and a representative
busy service. Record device, quality settings, sample duration, stalls and
memory; measure a bare run separately from screenshots/video. Retain the
existing first-playable download/startup budgets.

Lower tiers reduce background effects, shadow resolution and decoration
before food evidence, expressions, input feedback or inspector tells. They
must retain the same identity and information. Preload/prepare the assets and
shader variants needed by an action before the player can trigger it.

**Next playable milestone**

A full-room visual target leads into the flagship service → morning → next
service checkpoint above. It includes all three recognisable cooks, distinct
representations for every dish it can serve, three signature-dish performances,
physical verdicts and a visible emotional payoff. Internal asset/material
tests may be small, but the owner-facing checkpoint is the whole experience.
Judge it with stills from both cameras, motion through quiet/rush/recovery,
a listening pass and measured frame times. The clean, direct opening remains
the entry.

## Form upgrade — first person (19 Nov)

The fixed diorama camera + DOM HUD reads as a bygone-era management
game. The art stays; the interface grammar changes. Full plan:
[first-person-upgrade.md](first-person-upgrade.md).

**Thesis:** you are the chef — first person, hands on the pass, a kitchen
that flinches when you scream. Same systems, new form. The _Chef-em-up_:
first-person service drama with a brigade you manage by voice. No
first-person cooking game has shipped the tyrant-chef fantasy; the
originality is in the form.

**Phase 1 (built, deployed 19 Nov — release `de6d1a82`):** pointer-lock
camera anchored at the pass, constrained look, shimmy along the line,
hands + plate in hand, RMB to inspect, center-screen reticle with world
raycasts, charge-and-release scream, `V` fallback to the cinematic
camera.

**Phase 2 (built, release `15a15a8b`):** the room answers. The dining
room reads as a room (seated diners in eveningwear, tables and candles,
timber architrave round the pass opening, far wall with prints and
sconces), the reticle reports what it is on (counter / guest / fire,
with SMOTHER and FLAG THEM tags), and the rail caps at six dockets so a
bad run cannot push tickets off-screen. The ticket rail is now physical:
dockets hang on a steel bar over the pass as 3D cards that age, grime and
swing, and PLATE IT on the reticle takes one — the DOM rail is now only
the `V` fallback camera's rail. The ticker's newest line is now a 3D
speech-bubble card over the pass (speaker in ink, leaning toward their
station, one line maximum, gone in under five seconds) — the DOM ticker
is likewise `V`-only now. The room has ears: per-station sizzle beds,
a dining murmur that sours when tables walk, a rail drone, and panned
one-shots (printer right, fires and flashes where they happen). The
steel shows the science — stations glow as they drown, with one smoke
warning before the grease goes up. Tables read back: the press
flashes, the couple fights and makes up, the regulars forgive once,
and the critic's tell escalates in their own idiom — GILLIAM's notebook, MADAME V's inspection, THE KID's phone.
Cooks remember: favourite dishes get the good hands, sendbacks and
held screams earn grudges (and personal barks) until the family meal
clears the table.
**Phase 3:** prep becomes a place — the office, desk objects, one
decision per object, night-gated disclosure. **Phase 4:** venue
re-dress, performance, playtest, deploy.

Shipping runs through [deploy.md](deploy.md): the manifest declares
`build.output: dist`, so deploys go from the repo root and spend one of
five daily slots.

**Rule:** never delete a readable DOM surface without a physical
replacement in the room.

## Reading load — verbosity budget (20 Nov)

How much the game says, when it says it. Full research + audit:
[research/verbosity-progressive-disclosure.md](research/verbosity-progressive-disclosure.md).
Adopted rules:

- **Phasing is the tutorial.** Max two verbs in any service; never a new
  verb on a persona's debut night (peak is N5: requests + 86).
- **One interrupt at a time.** Sauce, request, folklore and runner never
  overlap; dread always precedes a stranger mechanic by a full night.
- **Establish, then test.** First sauce gets a 7s whisk window, first
  runner warns 10s out; the standard timings apply after.
- **The finale stays loud, never spammy.** In the last 40s only the
  critic, the press and first-kindness get feed lines.
- **The card has a reading order.** Review: stars → quote → voices →
  numbers, biggest to smallest. Share text unchanged.
- **Verbs look like verbs.** Feed lines style FIRE/WHISK/SHOO/86 as
  keywords and `(KEY)` hints as keycaps — reaction without re-reading.
- **The manual is on demand — and it is a modal.** `?` opens the key card
  anywhere; it pauses service, owns all input (Escape/?/button close, Tab
  stays inside) and restores the pause state it found. In service the card
  lists only the verbs the night uses; the full manual opens from the title's
  CONTROLS.
- **Motion carries urgency, words carry verdicts.** In service, state
  changes animate first (new lines pop, dying tickets pulse, low-morale
  cooks tremble, sear zones glow); the hint line only speaks for
  stateful events (runner, request, unflagged inspector). Numbers
  replace narration in the feed (+6, +10, −8).
  N8+ auto-seats 101 (overridable) instead of adding an eighth decision.

## Opening flow (21 Nov taught-by-doing pass; cut to sparse text and six keys 16 Dec)

- **Title is one door.** Hero art + one line (`Spot the inspector. Keep the
  brigade.`) + a single CTA: `PLAY TODAY'S SERVICE` (the 150 s arcade slice,
  `150 seconds · no save`), or `CONTINUE — NIGHT n` on a save. The nine-night
  pass (`TAKE THE PASS — NINE NIGHTS`), the residency and season lines,
  CONTROLS, VOICE, HOW IT WORKS (PREP) and the brigade live behind a `Menu`
  disclosure. Space/Enter mirrors the visible door. After an arcade receipt
  the residency is the primary next action (`BEGIN THE NINE NIGHTS`).
- **Night 1 is one card, one goal.** Cast cards with their intros and the
  contract (`EARN THE PASS`), then OPEN THE DOORS and KITCHEN BOOK. Side
  order, family meal and the rest wait in the book. The opening still teaches
  handle → read → decide through one real plate: serve Petra's sound
  Wellington, call the next order, then turn and inspect the second plate
  before its verdict controls unlock. SERVE / SEND BACK / SMASH each produces
  an immediate consequence and Petra response before ordinary service begins.
- **Returning nights are one goal.** `NIGHT n — venue · theme`, the theme
  exam banner and the contract, plus OPEN THE DOORS and KITCHEN BOOK — side
  order, vow, recipe call, coaching, family meal, feud and the last-night
  card live in the book.
- **Prompts arrive with their night.** Mechanics stay live, but the in-service
  manual lists only the verbs the night uses (night 1: 1–9, click, F,
  S/B/X, I, H, G, U, P, ?); walk/comp/next/whisk/fire/V arrive on night 2,
  86/refuse on 5, folklore on 6 (tend from themed nights 3/4/6/8), table 101
  on 7. The status strip is five numbers: NIGHT, SERVED, EGO, CLOSES IN,
  WALKED.
- **Waiting is free while learning.** Until `openingStep` clears, no
  service time, ticket aging, morale drain, misses, spawns, hazards,
  tells or events — only the active cook progresses. Scream, flag,
  fire, comp and camera verbs are inert.
- **The mouse stays free.** Night 1 runs the cinematic/clickable camera
  (`firstPerson: false`); the V first-person view unlocks as usual once
  the opening is done. Pointer lock is never demanded.
- **Controls arrive with their decision.** The HUD foregrounds the current
  plate, station or guest. On night 1 the permanent service buttons are
  SCREAM, VOICE and BREAD only; NEXT, COMP and the stance bar appear from
  night 2. Everything stays reachable from the manual (`?`), and no
  simultaneous utility rail competes with a first verdict.
- **Prep is a book, not a gate.** KITCHEN BOOK holds the whole morning —
  side order, house rule (night 2), recipe call, market, coaching, feud, vow,
  family meal and the last-night card. Nothing in it blocks OPEN THE DOORS.

## Walking the line — stance (25 Nov)

- **The chef has a body.** `stance` (sinks ↔ sauce ↔ pass ↔ room) moves
  the chef and both cameras to a real location in the already-built
  restaurant. Night 1 the pass holds you (the opening stays a pure
  pass tutorial); from night 2, Q/W walk the line, 0 returns, HUD
  buttons and glossary match.
- **No new verbs — verbs gain a location.** The pass loop
  (call/collect/fire/judge/run/inspect) only runs at the pass and says
  so when tried elsewhere. Everything else is voice and carries:
  correction is twice as fast at the sauce station, arriving mid-split
  buys the pan +4s, overload accrues half as fast at the sinks, comp
  lands harder from your hands in the room.
- **Absence is the cost.** The sim never pauses for travel: tickets age,
  sauce windows expire, shoo windows close while you're gone. A fire
  drags the chef home from the room; sauce and sinks already face the
  flames. Veterans collapse nothing — travel is one keypress home.
- **The morning remembers the walk.** `lastWalk` stamps each night's
  stops; the lowest-priority payoff card echoes the furthest (room >
  sinks > sauce) only when no sharper fact claims the cook.

## Legibility thesis (30 Nov) — the camera narrates, the brigade reads as intent

- **Priority-stack camera** (`src/game/cameraDirector.ts`, phantom-camera
  pattern, R3F edition). Pure selector, no three.js: pass 0 < stance 15 <
  opening 20 < inspect 25 < brigade 40 < critic 50, 2s hold, +20 cuts
  through. The rig damps with `1-exp(-k*dt)`, 0.35m dead zone, unified
  `impulseAmp` (scream 700ms/0.16 + smash 450ms/0.09). Only owns the
  cinematic camera — FP keeps the eye. Brigade shot is group-framed from
  live `edgeStations` with span pullback. `?debug=director` is the
  viewfinder: desired shot + board + per-cook BT branch.
- **Inspectable brigade** (limboai pattern, TS edition). `brigadeBT.ts` is a
  tiny Selector/Sequence/Condition/Action runtime; `stageOfCook` mirrors
  `deriveMood` thresholds (STEADY/STRAINED/AT_RISK/WALKED) so word, glyph,
  pose and bark never disagree. `blackboard.ts` is the shared board
  (tickets/sauce/runner/critic) + walkout HSM
  steady→strained→at-risk→walked with praise/recover pullback +
  `debugNodeFor` naming the live branch. HUD tooltips surface stage+reason;
  the sim stays authoritative, the tree names what the numbers mean.
- **Audio as evidence.** `evidenceBark.ts` runs first each `barkAt`:
  burning → sauce split (M) → drowning (overloadT>5) → morale<25 → critic
  tell → runner. Flavor is the fallback, never the news. Text-first with
  synth fallback when voice is on (no bake without a key).
- **Models: compressed, not budgeted.** All 17 GLBs already
  meshopt+webp+quant. Cost is runtime verts (`guest-b` 227k/11.5MB GPU).
  `scripts/lod-characters.mjs` generates validated LOD1 to gitignored
  `public/models-opt/` (guest-b 70% validates drift 0.00003, ~13% saving)
  — swap deliberately, never in place, never join rigs.
- **Arcade slice (goofyfish rule).** Title Menu → ARCADE SLICE (3 MIN):
  fresh night-2 single 150s service, no save, review returns to title.
  The 9-night residency is untouched; the slice is the 3-minute demo.

## Playtest response (2 Dec) — the wall is a slope, and it is visible

Feedback in one breath: *"initially there's nothing to be done, then it ramps up
crazily fast to overwhelming and juddering, it's not clear what makes a good vs
a bad service, and does the service ever end?"* Each answer is a cause, not a
copy tweak.

- **The ramp was a step.** The printer's pace floor snapped to 1.2 s the moment
  the room filled and stayed there. It now eases in: `floorGap = 1.2 + (1-warm)
  × 5.8` with `warm = clamp((serviceTime − 5) / 25)`, over the printed pace
  (N1 `10.5 − t/30`, N≥2 `7.5 − t/25`) × `spawnMul` × `0.8..1.3 rng`. The
  opening 30 s is slow because the arithmetic says so, not because a flag is on.
- **The ceiling is a ladder, not nine.** `liveCapFor(night)` =
  `[4,5,6,7,8,9,9,9,9]` (`MAX_LIVE_DOCKETS`), exported and shared with the scene.
  At a 55 s docket fuse and ~4 inputs a ticket, a full nine is an action every
  1.5 s sustained — the exact pressure playtesters called overwhelming. Night 9
  is the crescendo and gets the full room; night 3 has not taught requests or
  the 86 yet. The dessert stampede and `expedite` both respect the hold, and
  waving a docket in at the hold no longer costs the brigade +2 pressure for a
  ticket the printer refuses. **Balance numbers are the designer's call** — they
  are in one array for exactly that reason.
- **A full rail was silent.** The printer had no state of its own, so "full" and
  "quiet night" looked identical. `PassPrinter.tsx` now shows it: the roller
  freezes mid-turn, the sheet hangs half-fed and jitters (still under
  reduced-motion), the lamp pulses amber. Once a night the pass says it in words
  (`stallAnnounced`, reset at service start) — a machine the player can watch
  beats a counter they have to read.
- **Every keyed docket is drawn.** The rail cut to six cards while digits 1–9
  key `rail[n−1]`, so from night 6 a player could call three orders they were
  never shown. Nine slots now at 0.34 m pitch. The row used to be laid out
  from slot 0 against a fixed nine-slot grid, so a short rail hung at the
  bar's far-left end: three cards at x −2.66…−1.98, 51–55° off the
  first-person gaze — outside the 16:9 half-frame (~49°) and under the status
  panel (edge ~32°) — while the night-1 hint pointed at them. The row now
  centres on the live count around `RAIL_X = −0.55` (three cards land ~26°…6°
  left of the reticle), the bar's hanging rods bracket the visible length, and
  the torn stub anchors where the stolen front card hung (the row at theft
  held one more card, so its mid sat at `rail.length / 2`).
- **The clock is a promise.** `CLOSES IN` counts down instead of up, with a
  `LAST ORDERS` beat at `SERVICE_LEN − 30`. Service still only ends at
  `SERVICE_LEN` or when the brigade has walked out — a bad night is not cut
  short. Nine authored night contracts each have a payoff, the 55 s fuse already
  empties a collapsing room faster than the printer fills it, and the review is
  the verdict the night was played for.
- **"What makes a good service" was never said.** A night-1 hint (lowest
  priority, < 90 s) states good vs bad service and the 1–9 / F / S / ? keys.
- **Waiters walked through tables.** Two deep tables sat in the only aisle:
  guest-b `−7.85 → −7.05`, guest-d `−7.90 → −7.15`, hidden capsule with them.
  The lane at `z = −8.4` is fixed (a forward lane would put the waiter inside
  the pass counter), so the tables moved; clearances were 0.96 m and 1.05 m
  against the waiter's shoulders — **arithmetic only, and it was wrong**: it
  used the placed transforms, not the drawn bodies. The generated guest clips
  carry hips translation drift (up to ~0.45 m of swing), so guest-d's posed
  body reached `z = −8.03` while the waiter's walk stride reached `−7.84` —
  they interpenetrated exactly where he stops to serve. Fixed by measuring
  the posed bounds instead: `CharacterGLB` now pins the hips' x/z at
  the bind pose (`pinRoot`), guest-d's table moved to `−7.0`, and the lane
  moved back to `z = −8.7`. Sampled over a full 45 s waiter loop with the
  diagnostics `bounds()` probe: diners' deepest drawn rear edge `−7.87`, the
  waiter's nearest `−8.13` (0.26 m of air), his rear `−9.26` against the
  wall face at `−9.45`. Watched as well as counted.
- **Judder is a hitch now, not an overload.** The rail stopped re-rendering on
  every `serviceTime` commit (the stub gates itself in its frame loop) and the
  docket paper is painted once, blitted and pooled instead of rasterised per
  ticket: 1.509 → 0.114 ms per nine-card burst, measured. On an M3 at
  1280×633 DPR 1 the service holds 60.2 fps at the open and 53.4 mid-service
  with median and p95 on the 16.7 ms window — but 3 frames over 33 ms and one
  at 450 ms. Profile that long frame; the per-spawn texture upload and the
  10 Hz `Plates` re-render are the named suspects. Numbers and limits:
  [perf note](perf-frame-budget.md).

## Forgiveness audit (v44, D6) — where the kitchen never punishes you twice

Every envelope below already existed before Wave 1; this table is the audit
record (no behaviour changed), with the code each one lives in. Anything a
player can hesitate over has a window that is longer than the hesitation.

| Envelope | What it forgives | Where it lives | Value |
|---|---|---|---|
| Whisk window (split sauce) | Time to notice a split and press `M` before it goes out broken | `state.ts` split interrupt / plating hold | 7 s first split of a run (`sauceGentled`), 12 s in arcade, 4 s after; a live split keeps its plate at plating until the window closes |
| Whisk hold (hands) | Committing to the whisk instead of the pass | `state.ts` `whisk()`, `SAUCE_CORRECTION_SECONDS` | 2.4 s at the pass, halved to 1.2 s when the chef is already at the sauce station |
| Opening's free waiting | Reading the first plate as long as you like | `state.ts` `openingStep` tick branch | Service clock only advances to the plating time; nothing expires, nothing spawns, no penalty for waiting |
| Opening's two lessons | Serving before inspecting the flawed second plate | `state.ts` `judge` opening guards | The opening accepts only the verb each plate teaches |
| First Bite offer | Deciding whether to taste | `TasteInvite` / `tick` | 4.0 s of service time before the offer fades; tasting is always optional |
| First Bite card | Reading the verdict; savouring the finish | `taste.ts`, `TasteVignette` | 5.4 s card (3.6 s for fine), service paused while open, `L` held extends up to +2.6 s (`TASTE_HOLD_MAX`) |
| Card close guard | Accidentally dismissing the card on the click that opened it | `TASTE_CLOSE_GUARD_MS` in `HUD.tsx` / `TasteVignette` | 500 ms; `Esc`/`Space`/`Enter`/click close only after it, and the auto-close never eats the dismissal |
| Tasting is never scored | Missing the card costs nothing; the plate's verdict is already sealed | `state.ts` `openTaste`/`closeTaste` | Only the tally moves (`tastedDishes`, `tasteTally`); no service/quality/hospitality change |
| Inspect preview | Spending the bite to look | `HUD.tsx` `.plate-inspect`, `previewPlate` | `I` previews band/verdict/axes without pausing, consuming or marking the dish |
| Docket requirements | Guessing hidden rules | `docketGoals.ts` `statedRequirements` | ≤3 plain chips: house standard, active request, touching night goal |
| Goal pin mismatch | Serving toward a different goal than the pin | `docketGoals.ts` `harmlessMismatch` | Full normal consequences plus one plain feed beat; no penalty, no retarget, no double credit |
| Pointer lock on night 1 | Being captured by the mouse on the teaching night | `FirstPerson.tsx`, `HUD.tsx` `locked = night < 2` | Pointer lock is only requested on click inside first person; denial falls back to the fixed pass view |

Gaps noticed and recorded, not changed (none cheap and in `taste.ts`):
- The taste offer's 4.0 s runs on the service clock, so it also ticks while
  the chef is in first person or inspecting; the card itself pauses service
  once opened. Watched, not changed — the offer is optional either way.
- `L` hold-to-savour listens on `window`; losing the tab (blur) releases the
  hold and the remaining card time drains normally. Intended, recorded only.
