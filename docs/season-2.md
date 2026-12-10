# Season 2 — The Order Book

Working design for the next arc of Mise en Mosh: themed nights, a season
structure, named regulars, and a deeper use of the OpenGame platform.
Written 10 Dec 2026 after a pass over the OpenGame catalog ahead of the jam
deadline (18 Dec).

## The principle

The jam scores **Depth — "choices that matter, systems that build on each
other, a reason to come back."** Themed nights are how we answer it, but only
if a theme **remaps a verb or a parameter of the pass**, not the food names.

Bad: "Spanish night" with the same tickets, same timing, new garnish.
Good: tapas night triples the tickets and shrinks the plates; the pass
becomes a rhythm game, and the visiting chef explains why the room expects
it that way.

Each themed night is one shippable unit:

- one rule twist (a number change in the pass),
- one visiting chef with a demand and a verdict,
- a native-language voice set with subtitles,
- one permanent room upgrade,
- three signature dishes (asset phase).

## What the catalog taught us

| Game | Primitive worth taking |
| --- | --- |
| Owambe (@eureka) | A cuisine carried by a voiced MC and its own music; yard → beach-house progression |
| Torppa: A Year on the Croft | A calendar of months, three fresh challenges every year |
| Làng Ngầm | One narrative letter per calendar day; requests as missions |
| Midnight Dining Car | Seven legs, a limited pantry, dishes recombined from constraints |
| Night Line | A careless answer returns later as a real emergency |
| Lullwood / Last Contact | Sign-in carries progress; career follows the account; boards and achievements used heavily |
| Wings of Wonder | Rare events that "only happen now and then" |
| Lore | Follow any villager's life story; hundreds of achievements |

Platform fact from the SDK reference: boards support **career aggregation**,
**columns with aggregates/ratios**, and **variants/filters**; achievements
unlock per published session; the player's OG portrait is available as a
PNG. Mise en Mosh currently ships three flat boards and three achievements.

## 1. The Order Book (season card)

The residency becomes a visible calendar of 9 nights (the career's authored
run is nine). Each card is a
*booking*: cuisine, one rule twist, one booked guest. The card hangs in the
3D room (diegetic) and is readable in the HUD before service.

- Players choose some order ("we open with the French night — maman is
  visiting").
- Arcade keeps an instant "tonight's special" that samples one themed night
  with reduced duration, so the fast path never waits on the season.
- Season state persists with the career (localStorage; see persistence
  findings below).

First slice: read-only calendar + fixed order, then reorderable.

## 2. The Pass Exchange (visiting chefs)

Each themed night a visiting chef stands at the shoulder of the pass:

- voiced in their language with subtitles; one demand at briefing, reactions
  during service, a verdict at close;
- a second score axis beside stars: **the nod**;
- the nod leaves a **recipe** — a permanent unlock usable on later nights.

This is Owambe's MC idea used as a boss: the cuisine becomes a character,
and the character becomes progression.

## 3. The Chef's Notebook (journal and season card)

After each service the game writes a short entry in the chef's hand: what
the room said, one regular's quote, the receipt. At season's end it composes
into a **Menu of the Season**: 9 nights, 9 star rows, the player's OG
portrait and handle from the SDK, in the existing receipt language.

- Reuses the receipt/review card aesthetic (no new renderer).
- Is the share object and the reason to fill the menu.
- Entries persist per season; opening the notebook is a pause-screen read.

## 4. Regulars with arcs

Five or six regulars, each on a three-night arc that only advances on
themed nights:

- the homesick expat who orders their grandmother's dish,
- the couple who met at the pass,
- the guest sent back on night one who returns as someone,
- the wine seller who never orders food,
- the inspector's predecessor.

Delivered through the existing chatter system; state lives in the career
save. This is the "more narrative moments" players asked for, at voice-line
cost rather than systems cost.

## 5. Once-a-season bookings

Rare, unmissable nights that invert mechanics:

- **The wedding** — 30 covers, two hours of tickets, no breathers.
- **The wake** — a silence night: no claps, no shouting, positivity
  features deliberately off, which makes the next night's applause land.
- **The TV crew** — the camera changes; plating is judged from above.
- **The rival's table** — he books under a false name; catch him or he
  steals the review.

Wings of Wonder's "rare things that only happen now and then," made loud.

## 6. The room remembers

One permanent decor upgrade per themed night, visible in the 3D room:

| Theme | Upgrade |
| --- | --- |
| Spain | painted azulejo panels flanking the pass window |
| France | a row of copper pans hung above the pass |
| West Africa | a kente cloth hung on the wall |
| Japan | an indigo noren over the pass-through |

Regulars comment on new decor. Cumulative without a stat screen. All four
are procedural (canvas textures and merged geometry, nothing to download)
and are placed on the back wall the default camera actually reads: azulejo
on the flanks, copper above the right flank, kente above the left, noren
hanging from the pass beam. Stored as `career.decor` in the save.

## 7. Platform depth

Cheap, available now, and directly on the rubric:

### Boards

- keep `service_stars`, `streaks`, `run_stars` (existing shapes untouched);
- add `themed_stars`: keep-best, 0–5, one `cuisine` variant
  (spanish / french / west-african / japanese) and one `nods` column;
- add `season_tour`: keep-career, `from: themed_stars`, `scoreAgg: sum`,
  0–20 — four guest chefs × five stars. The career board takes no runs;
  submitting the themed run feeds it.

The SDK in use already supports variants, columns and career boards — no
upgrade needed.

### Achievements (draft)

| Id | Title | Condition |
| --- | --- | --- |
| `nod_of_the_pass` | Nod of the Pass | Earn a visiting chef's nod |
| `sent_back_the_master` | Nothing Sent Back | France: clear eighty on every guest plate without one send-back |
| `tourist` | Tourist | Finish any themed night |
| `seasoned_traveller` | Seasoned Traveller | Finish one night of every theme in a season |
| `the_quiet_room` | The Quiet Room | Serve the wake with zero screams |
| `thirty_covers` | Thirty Covers | Survive the wedding |
| `sauce_alchemist` | Sauce Alchemist | Hold the reduction through a full French service |
| `one_bite_each` | One Bite Each | Serve twelve tapas plates in one night |
| `the_notebook` | The Notebook | Complete a season and open the Menu of the Season |
| `chefs_table` | Chef's Table | Serve the inspector their own review (hidden) |

M0 ships and can unlock `tourist`, `nod_of_the_pass`, `one_bite_each` and
`seasoned_traveller`; the rest are declared in the manifest and unlock as
their systems land.

### Events

`night_start`, `night_end {night, cuisine, stars, walkouts}`,
`dish_judged {verdict, quality}`, `chef_nod`, `season_complete`,
`notebook_open`, `menu_card_shared`. Funnel data to find where players
stop, as Lullwood does.

## The themed nights

| Night | Twist (the verb that changes) | Visiting chef |
| --- | --- | --- |
| Spain | Tapas: 3× tickets, tiny plates, shorter quality window; the pass is a rhythm | Doña Carmen — "in Spain the tortilla is never sent back cold" |
| France | Sauce work: one station holds a reduction; firing early ruins the sauce, not the sear | Chef Laurent — judges the sauce before the plate |
| West Africa | Communal platters: fewer, larger tickets for whole tables; batching replaces speed | Aunty Adaeze — "the table eats together or not at all" |
| Japan | Omakase: no CALL — the chef chooses the order; the menu disappears | Chef Sato — judges sequence, not speed |
| Italy (stretch) | Family service: portions scaled to table size; overplating is an insult | Nonna Rosa |

**M0 bends the pass, not the dishes.** Spain: +15% dockets, −10% fuse,
+1 rail, nod for twelve warm covers with no walkout. France: −5% dockets,
+15% fuse, +4 quality floor, nod at four stars over an 80 average. West
Africa: −18% dockets, +20% fuse, −1 rail, nod for a room kept together.
Japan: −10% fuse, nod for no misses and no complaints. Batching, the sauce
station, omakase (no CALL) and platter scaling arrive with M1–M3.

## The chef's exam (shipped in M0)

The booking is not only a multiplier. Once per themed night, mid-service,
the visiting chef calls one **exam**: a single authored demand with a
window, called in their voice on the pass. The chef now calls it; the
player must answer with the pass.

| Night | Exam | Window | Kept by | Missed by |
| --- | --- | --- | --- | --- |
| Spain | **The round** — three signature tapas to three different tables | 36 s from 62 s | all three served | one binned, or the clock |
| France | **The reduction** — Laurent's sauce starts to break | 22 s from 70 s | walk to the sauce station (Q) and TEND it (R) | letting it die |
| West Africa | **The long table** — one table, one pot | 36 s from 64 s | all three plates landed within 20 s of each other | a gap over 20 s, one binned, or the clock |
| Japan | **The omakase** — courses 1–3, in order | 36 s from 66 s | served in sequence | a course served early (the room hears it, −10 hospitality) |

- The exam's dockets are the chef's own: signature dishes, gold band on
  the paper, spread across stations 0–2. The omakase numbers them on the
  docket (`N°1`…`N°3`).
- The exam keeps its own serve receipts, so a verdict survives the rail
  pruning done dockets; the HUD shows the live counter, course chips, the
  window, and the kept/lost line, folding to a one-line strip after eight
  seconds.
- **The nod now requires the exam.** A night that ignores the chef's one
  demand does not earn the booking's verdict, however clean the numbers.
- A binned or stolen exam docket fails the round — BEEFCAKES' runner can
  sabotage a guest chef, and the room will hear about it.

The exam is the depth promise in miniature: a rule that only exists on one
night, a body action (walk, tend, sequence) rather than a number tweak, and
a verdict that feeds the season's progression.

Each: ~12 visiting-chef lines (native language + subtitles), 1 room
applause variant, 2 regular lines, 3 signature dishes, 1 decor prop.

## Content cost per theme

- **Dishes**: procedural in M1 (built from primitives, like the house
  menu); Meshy/GLB upgrades can replace them later without touching the
  rules.
- **Voice**: extend `scripts/elevenlabs-room.mjs` with a `visiting-chef`
  manifest; ~12 lines per chef; native speakers rewording.
- **Decor**: one prop per theme, placed in the venue component.
- **Accuracy**: vet each cuisine's details, keep lines in-language with
  subtitles, disclose invented dishes in the devlog and the About page,
  same as the period-accuracy rule.

## Phasing

**M0 — foundation (shipped this pass).** Season data model (`season.ts`);
Order Book strip + guest-chef card in the briefing; themed-night engine
(theme → printer pace, docket fuse, rail width, quality floor, chef nod);
the four **chef exams** (round, reduction, long table, omakase) with the
nod gated on them; platform depth (`themed_stars`, `season_tour`, four
unlockable achievements, cuisine/nod events); all four themes playable with
existing dishes; season log in the career save; room upgrade hooks
reserved. Verified build and tests; no deploy without the owner's yes.

**M1 — voices and content (shipped this pass, uncommitted).** Six baked
ElevenLabs takes per chef (demand, call, kept, lost, nod, miss — 24 files,
`public/voice/chef-*.mp3`, loudness-normalised), routed through the voice
bus with the speech-synthesis fallback; the review chains the chef's nod
into the critic's read so the two never talk over each other. Twelve
signature dishes now have procedural plates (`FoodModel.tsx`) and own
culinary profiles, so the exam is read on the same condition axes as the
house menu. Four procedural room upgrades unlocked at the themed review.
Verified: tsc, 344 tests, production build, browser QA of voices, decor and
plates. Accuracy review of the signature dishes still owed before the
season ships.

**M2 — memory.** Notebook entries; Menu of the Season card; regulars and
their arcs; inspector as a season thread.

**M3 — rare nights.** Wedding, wake, TV crew, rival's table; daily
"tonight's special" seeded by date; season reorder.

## Success measures

- night-2 completion and night-9 completion rates (events funnel);
- sign-in rate after a season (progress carryover);
- shares of the Menu of the Season card;
- returning players across the 9-night season;
- for the jam: Depth and Fun scores on the rubric.

## Open questions

- ~~Does the manifest schema support variants and career boards?~~ Yes —
  shipped as `themed_stars` + `season_tour`.
- ~~Is a 12-night season too long; cap at 9?~~ The career already caps at
  9; the Order Book uses those same nine nights.
- Which cuisine first for M1 asset generation depends on Meshy credits
  left after the entry gallery.
