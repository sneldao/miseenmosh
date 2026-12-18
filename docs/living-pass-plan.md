# The Living Pass

**Implementation proposal | 16 December 2026 | baseline: v45 `c87a892` (local)**

Make a player look up from the tickets because they noticed **Dimitri stop stirring**. They should know what is wrong, be able to help, and see what their decision meant to a diner and to Dimitri tomorrow.

This is a post-freeze production track, not a change to the jam candidate. It implements the [flagship direction](design.md) and the [M0-M3 acceptance contract](player-attachment-plan.md). Keep the [direct opening and approved identities](kitchen-production-plan.md). The prototype is one station **inside the real restaurant**. It is not a substitute for whole-room acceptance. No new spend, deployment or release date is assumed.

## Trying the working slice

Run `VITE_LIVING_PASS=1 npm run dev` on `main`. Use an isolated browser profile for testing. The flag selects the new character, workstation, cameras and physical route; the action guards, delivery ledger and replay clock are shared with the control. Neither build changes the service deadline. **M** (motion) owns the performance; **I** (illustration) identifies the cook. There is no new verb.

On Night 2, let Dimitri work for five seconds before calling the first lamb with `1`. Press `Q` to step up to the pan. Press `M` to save it or let the warning expire. `0` returns to the pass; `F` collects the selected **ready** plate, `I` inspects it, and `S` serves. `W` from the pass steps into the room. The operator can skip the close-ups. Night 1 intentionally keeps the player at the pass. To test a late correction, let the sauce split, collect the plate and press `M` before serving. Pointer movement steers the committed correction in first person; the keyboard-only stroke still works.

The hero combines the existing `assets/meshy/dimitri-pilot/runtime-dimitri.glb` body and Work clip with a dimensional head authored against `assets/recraft/playable/dimitri.webp`, bone-space grip and two-bone reach. The pot, food and wake are authored locally. The existing `runtime-commis.glb` and `public/models/characters/guest-*.glb` rigs carry the delivery and response. This is a hybrid prototype, not a new Blender facial rig or a replacement cast.

### Packet F: hatch relay (experimental)

Use `VITE_LIVING_PASS=1 VITE_HATCH_RELAY=1 npm run dev -- --port 5192 --strictPort`. Without both flags, service still uses the door route. Motion owns the transfer; there is no new action, interrupt or change to scoring or service time. The commis takes the aisle between sauce and pastry, sets the marked tray on the petrol shelf and returns empty. The dining waiter can lift it after 0.4 seconds. If the waiter is still out, the shelf holds the tray and the next dispatch waits at the pass. Only the waiter’s set-down starts the diner’s reaction. Reduced motion omits the moving carriers, not the delivery.

With that server running, `node scripts/probe-relay.mjs` checks ticket 1 on the commis, shelf, waiter and Table 13, then the split outcome with reduced motion. It writes local shots under `film/working-service/relay/`. The original film goldens remain for the door route. The relay replay test pins the two new landing times (9.392 s saved, 13.492 s split) while retaining the original judgments, identity and recipient.

Run `VITE_LIVING_PASS=1 VITE_HATCH_RELAY=1 npm test -- src/game/serviceCapacity.test.ts src/game/replay.test.ts` and repeat with `VITE_HATCH_RELAY=0` for comparison. Seed 9001, 150 seconds, 45 individual serves each:

| Night | Route | Arrived | Outstanding at close | Peak outstanding | Oldest open (s) | Longest completed (s) |
| --- | --- | ---: | ---: | ---: | ---: | ---: |
| 2 | Door | 9 | 36 | 36 | 103.1 | 98.7 |
| 2 | Relay | 30 | 15 | 16 | 40.8 | 40.9 |
| 9 | Door | 10 | 35 | 35 | 104.1 | 95.7 |
| 9 | Relay | 29 | 16 | 16 | 40.6 | 37.5 |

No plate went missing or arrived twice, but the relay still accumulates a queue. The shelf held a tray for up to 3.8 seconds. This is not cleared for rollout.

### Packet G: grouped loads (experimental)

Run `VITE_LIVING_PASS=1 VITE_HATCH_RELAY=1 VITE_GROUPED_LOADS=1 npm run dev -- --port 5192 --strictPort`. Leave the third flag off to compare with Packet F. Motion owns the handoff: no extra prompt or action. A free commis lifts immediately. Only consecutive singles already waiting at the pass can share a board: up to four for one guest, or two rows of up to two for two different tables. Bread and linked batches keep their own trips. Neither runner waits for a better combination or changes the order of service.

The waiter sets down one row at a time, takes the clear aisle between stops and returns after the last one. Each stop starts its own reaction. Its original orders keep their dispatch times, course IDs, conditions and marks; replay tracks the requested ticket, not the head of the tray. In reduced motion the shelf and tables keep their contents but the moving carriers are omitted.

Seed 9001, 150 seconds, 45 individual serves per night. Queued plates are a subset of outstanding plates. Open and completed delivery times start at each plate's own dispatch. Shelf time starts when the commis sets the tray down and is sampled while the shelf is occupied.

| Night | F arrived | G arrived | Outstanding | Queued at pass | Shared / lifts | Two stops | Peak outstanding | Oldest open (s) | Longest completed (s) | Longest on shelf (s) |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 2 | 30 | 39 | 6 | 0 | 13 / 27 | 12 | 8 | 17.5 | 17.5 | 6.7 |
| 9 | 29 | 41 | 4 | 2 | 13 / 26 | 12 | 7 | 16.4 | 16.5 | 7.1 |

Every accepted ticket was accounted for in order at every tick. The longest shelf holds increased from 3.8 seconds on both nights. The queue is smaller but not gone. Keep grouped loads opt-in. Distinguish plates still travelling at the bell from orders stuck at the pass before any rollout decision. Do not extend service or hold the review open.

With the server running, `node scripts/probe-relay.mjs --grouped` follows the first two-stop pickup from real Night 2 actions (ticket 10 to Table 14, then 11 to Table 12). Run without the argument for the single-plate save and miss. For the capacity comparison run `VITE_LIVING_PASS=1 VITE_HATCH_RELAY=1 VITE_GROUPED_LOADS=1 npm test -- src/game/serviceCapacity.test.ts` and repeat with the third flag set to `0`.

### Packet H: the second chair

`VITE_LIVING_PASS=1` enables the visual pass without requiring either delivery experiment. Motion owns the moment. The commis watches the load and his brows lift when orders queue. At a two-top the companion looks down at the dish, then across to the diner. A live tell takes priority. Pause holds the pose and reduced motion leaves the companion seated without the gesture.

The commis keeps the existing Meshy body. The new heads, seated companions, bentwood chairs, folded linen, table settings and planters use vertex-coloured geometry with shared materials. No new downloaded assets, lights or post-processing. The plate still belongs to the same named table.

For the matched shots, start the three-flag server from Packet G and run `node scripts/probe-relay.mjs --art`. The probe checks the head and collar against the rendered pose and records the rescue at Table 13, including a 740 x 390 room view. Inspect `film/working-service/dining-art/` locally. The replay fixes the service beat, not every ambient animation frame.

| 960 x 540, DPR 1, shadows on | G calls | H calls | G triangles | H triangles |
| --- | ---: | ---: | ---: | ---: |
| Commis carrying | 354 | 360 | 1,419,270 | 1,451,268 |
| First bite | 189 | 192 | 1,173,574 | 1,226,312 |

These are individual Chromium software-rendered frames in Daytona, not sustained frame rates. TypeScript, the three-flag production build, 58 delivery/replay/layout tests, the grouped handoff and camera sightline checks passed. The principal diner's raised forearm can still obscure the face in the close-up. The standing bar guests retain their printed faces.

### Packet I: rendering and first bite

Motion owns the bite. The right hand follows the actual landed ticket, including the offset on a shared course. An outward elbow bend leaves the face clear. The handle sits between the wrist and index knuckle, and the tines approach a moving, head-local target rather than a fixed offset from the skull. The Table 13 replay measured the tip within 1 mm of the selected pickup point (22 mm above the food anchor) and at the calibrated lip target on the sampled bite frame. These are marker checks, not continuous contact tests across every guest and clip.

The carry view was submitting all five seated diners and the waiter behind the camera: 1,000,994 triangles. Living Pass now bounds them from the current pose before draw collection. Bone contribution boxes follow the mixer and reach overrides, including rounding in the quantised weights. The four densest diners have alternate triangle indices for distant and peripheral views. They share the original vertices, maps, skeletons and clips; the central diner retains his original 202,358 triangles at first bite. The additional 797,206 bytes of index files are excluded from the ordinary build. Regenerate after any source model or vertex-order change with `node scripts/dining-indices.mjs` and `node scripts/build-sources.mjs`.

| Matched replay frame | H calls | I calls | H triangles | I triangles | I view / shadow calls |
| --- | ---: | ---: | ---: | ---: | ---: |
| Carry, 5.6 s | 359 | 353 | 1,450,960 | 449,966 | 267 / 86 |
| First bite, 11.3 s | 192 | 189 | 1,226,312 | 687,734 | 109 / 80 |

On the three-flag Vite server run `node scripts/probe-relay.mjs --profile`. See `film/working-service/render-reach/` for the generated frame records and captures. This is a separate matched run against Packet H, so ambient changes can shift a draw from the earlier table. Chromium in Daytona, 960 x 540, DPR 1, shadows on. Renderer geometries went from 492 to 496 at carry and 494 to 498 at bite; textures stayed at 114. The probe checks complete draw totals, bounds, detail selection, plate and lip targets, browser errors and the compact view. It instruments submissions and is not a timing run. The three-flag suite (65 reach, bounds, layout, replay and delivery tests), grouped handoff, sightlines, TypeScript and both build paths passed.

### Packet J: the signature service

Run the full candidate chain with `VITE_LIVING_PASS=1 VITE_HATCH_RELAY=1 VITE_GROUPED_LOADS=1 VITE_SIGNATURE_SERVICE=1`. Motion owns both new moments. The pan interaction remains optional beside the guarded keyboard action: at the sauce stance, a held circular pointer stroke emulsifies the live station-one split; a short click still performs the same guarded whisk once, and the keyboard path remains available. The stroke is a camera-plane gesture measured in `panStroke.ts`, not a physics simulation or a new scoring verb. A drag release cannot also resolve through the station click.

The optional first bite is a presentation-only preview of the immutable dispatch. The invitation is explicit (`L preview the first bite`) because the physical tray may still be travelling. Opening it freezes service, hides the ordinary HUD and composes four fixed shots: plate, bite, verdict and — when Dimitri cooked the dish — Dimitri waiting at the pass. The preview plate is a separate `PreviewPlate-<ticket>` positioned on the recorded table with the dispatch's dish, finish and mark; the real tray is not teleported, duplicated or advanced. Closing returns to the same camera and service state. Text remains available in the demoted tasting card; on compact viewports the card keeps identity, band and the details fold while the faces own the verdict.

`node scripts/probe-signature.mjs` uses the seeded Night 2 replay but a real mouse for the circular rescue. It passed both branches: the saved plate reaches `nectar`, the missed plate reaches `fine`, the preview never mutates service state, the plate rests within 5 mm horizontally of its recorded table centre and the real delivery still lands for guest 3 at Table 13. It also checks empty-handed pass frames, the single-owner pan click suppression, the first-person return, browser errors and a 740 x 390 compact bite. `node scripts/probe-bite-visual.mjs`, `--compact` and `--reduced` all passed; reduced motion keeps the montage but removes handheld drift.

Representative instrumented Chromium frames from the passing probe (1152 x 648, software rendering, shadows on) were:

| Beat | Calls | Triangles |
| --- | ---: | ---: |
| Whole kitchen opening | 538 | 1,268,217 |
| Sauce stance | 289 | 824,918 |
| Saved sauce outcome | 345 | 901,770 |
| Empty inspection | 195 | 221,896 |
| Preview plate | 160 | 827,858 |
| Preview fork | 193 | 991,860 |
| Preview verdict | 210 | 1,052,832 |
| Dimitri cutaway | 325 | 864,120 |
| First-person return | 560 | 1,271,903 |

These are submission counts, not frame rates. The first-bite composition is intentionally less expensive than the whole-kitchen return, but draw calls remain the main unresolved rendering cost.

The release candidate is commit `a0def6f`, receipt `a0def6f-1007532382c3`: 197 files / 33.58 MB, entry `assets/index-BHgiMm_9.js`. The same tree built without the experimental chain produced entry `assets/index-0nVJfLhO.js` with none of the signature-service strings, so the feature remains opt-in in source even though the competition build enables it. `check:sources` passed 196 shipped runtime assets and `check:dist` passed all 197 files hash-for-hash. The uncompressed candidate is only about 0.02 MB larger than the Version 32.8 package.

The full four-flag suite passed **541/541**. Real-input production playthroughs against the exact static build passed with zero browser errors: the arcade bot served 26 dishes, reached the review and restarted cleanly; the reduced-motion path served through the altered hint and cinematic fallback; and the pointer-driven residency path clicked the lesson cards, finished Night 1, advanced to Night 2 and restored that save after reload. OpenGame's local package check passed with only the established inconclusive Three.js/networking and generated-model-path heuristics.

The first-minute comparison used the same production harness against Version 32.8 and the candidate. Service-time pacing was not regressed: the first serve arrived at service second 5 in both versions (5–6 across runs), and the second serve arrived at service second 9 in the candidate versus 9–11 in Version 32.8. Wall-clock card durations under Daytona's software renderer are not frame-rate evidence. The important visual difference is that Version 32.8 presents the first bite as a central flavour-analysis card over the kitchen, while the candidate composes the guests, table and immutable plate in the dining room.

### Reproducing the evidence

Use Playwright in an isolated context. If it isn't installed in the project, set `PLAYWRIGHT_MODULE` to the absolute path to its `index.mjs`; `CHROME_PATH` optionally selects an installed browser. The probe-layout and replay-film scripts each start their own dev server.

```sh
node scripts/probe-layout.mjs
node scripts/replay-film.mjs living-pass-save
node scripts/replay-film.mjs living-pass-miss
node scripts/replay-film.mjs first-bite
VITE_LIVING_PASS=1 npm test -- src/game/serviceCapacity.test.ts
```

The probe checks camera travel and first visible surfaces, not merely projected positions. `film/working-service/` holds local angles. The film fixtures compare **state**, not pixels or frame rate. The stepped screenshots in `film/replays/` are for inspection; motion between beats is not sampled continuously. Use `--update` only after reviewing an intentional difference. The identity change follows ticket 1 rather than the last live ticket: after removal the ticket becomes `null` and its immutable dispatch continues to identify the dish. The optional player tasting card is not the diner's first bite.

For seed 9001, the regulars occupy Table 13, guest 3. The expected mark is 3545091765. Save: smooth, 88, set down at service second 12.423, then nectar. Miss: split, 70, set down at 16.523, then fine. The room responds after a 1.5-second examination. These are fixture times, not a promise about a player who waits before firing or serving.

**Capacity remains a constraint.** The seeded stress test accounts for every single-plate judgment through the closing bell, distinguishing arrivals from in-flight and waiting plates. A green accounting test does not mean the queue drained: even with grouped loads, 4–6 plates can remain physically outstanding at close in the two stress services. Do not extend service or hold the review open. Rescuer attribution survives the handoff to the next briefing in memory; a reload uses the recorded outcome without guessing who saved it.

## Implementation status — 18 December 2026 (upstream through Packet J)

The vertical slice, environment pass, Dimitri refinement, relay, grouped loads, rendering pass and signature service are present in the release-candidate chain. The slice requires `VITE_LIVING_PASS=1`; the relay, grouped loads and signature service each require an additional flag. Version 32.8 remains the published rollback point until the candidate is accepted and deployed.

**Delivered.** LP0: shared `restaurantLayout.ts`, accumulator-driven replay/live clock parity, `probe-layout.mjs` sightline harness. LP0-1: authored dining shell — rain-streaked windows, copper pendants, aged plaster and timber, worn tiles, environmental reflections and contact shadows at zero extra real-time lights. LP1 partial: dimensional `DimitriHead` on the existing GLB body — he stirs, tastes (tip within 4.1 mm of the mouth), reaches for the heat control, arrests on the warning, looks to the actual player camera and reacts to the outcome; the five-finger spoon grip is calibrated against the real skinned mesh and pinned after every mixer write, and the warning gaze always beats the arrival glance. LP2: `SauceSurface` wake follows the real spoon tip inside the working copper pan, oil islands bead amber as the split develops, the pour ribbon lands on the actual `PlateTarget-<id>`, action guards unify raycast and keyboard, and pointer steering drives committed corrections. LP3 partial: immutable `ServedPlate`/`Dispatch` ledger, FIFO with linked trips over four plates, deterministic identity marks, the diner examines, bites and reacts by `bandOf(quality)`, and the rescuer identity (`chef`/`dimitri`/`none`) carries into the next morning's beat. LP3 experimental: the hatch relay — a kitchen leg, a physical shelf, a room waiter and a measured capacity improvement from 9-10 to 29-30 arrivals out of 45.

**Verified.** 541/541 Vitest with the full four-flag candidate chain, `tsc` clean, probe green including a 180-frame sustained-warning hold, save/miss/first-bite goldens intact on the door route, relay replay expectations green, rendered plate continuity verified against the replay owner on both normal and reduced-motion paths, Packet J save/miss browser probes green, and an isolated four-flag production build clean at 197 files / 33.58 MB. Real-input arcade, reduced-motion and career/persistence production playthroughs all passed with zero browser errors. Headless Chrome rejects native pointer lock even on a bare page; the fallback and simulated-lock routing are verified, but native mouse capture still needs one manual browser run.

**Known gaps.** Capacity: Packet G reduced outstanding plates at close from 15–16 to 4–6 in the two seeded services. Performance: Packet I cuts submitted triangles by 69% at carry and 44% at first bite. Packet J's sauce stance samples at 289–345 calls / 825–902 K triangles, while the whole-kitchen return still reaches 560 calls / 1.27 M triangles. Draw calls remain high. Craft: Dimitri's grip and facial sculpt are a refined in-engine hybrid, still short of the Blender-authored rig of LP1. Petra and Anwar now use line-sculpted in-engine faces rather than flat portraits, but they are not authored GLB facial rigs. LP4 ensemble and LP5 history are not started.

**Next investment:** measure submission time and frame pacing on real hardware, then reduce the cost of the carry view's 267 main and 86 shadow draws. Check the remaining diners' hand and sleeve clearance before expanding the ensemble to Petra.

## What to build first

| Order | Playable result | Depends on | Stop here if... |
| --- | --- | --- | --- |
| LP0 | Repeatable before/after run, whole-room blockout and sightlines | Current game | Real inputs and the replay disagree about the same ticket. |
| LP1 | Twenty seconds of Dimitri working in the new kitchen, visible from the pass and up close | LP0 | Only the close-up looks good, or he no longer looks like Dimitri. |
| LP2 | A player reads and rescues a splitting sauce, or lets it fail | LP1 | The caption tells the story better than the pan and the cook. |
| LP3 | The dish reaches a pair of regulars; one tastes, the other notices; the cook remembers | LP2 plus the delivery contract below | The food changes in transit, or the optional preview costs service time. |
| LP4 | The rest of the brigade, a whole service and the next morning | LP1-3 accepted | Extra activity makes tickets, hands or the inspector harder to read. |
| LP5 | A kitchen with a history across nine nights | Whole-room M0 and connected M1 pass | Consequences cannot be traced to decisions. |

**First work packet:** record the real Night 2 lesson and its loss branch, mark the current spoon, pan and eye positions in both views, then block the hatch and route with the largest loaded tray. In parallel after those anchors are fixed, sculpt one head and author one station kit. Do not batch the cast, rebuild the menu or migrate renderers before this proof.

## The reference, translated into tests

[A Pinch of Paris](https://github.com/UdulaAbeykoon/gusteaus/tree/ec8ad74ca43533e92df0fb1d0ed4754ef5f0497f) is the craft reference, not a source of assets, characters or code. It allows unhurried exploration. Our 150-second service needs the same physical continuity without mandatory travel or cutscenes.

| Reference observation | Our test at normal play speed |
| --- | --- |
| [The spoon path drives the wake](https://github.com/UdulaAbeykoon/gusteaus/blob/ec8ad74ca43533e92df0fb1d0ed4754ef5f0497f/src/paris/cuisine/bouillonFlow.js) | Stop or reverse the spoon. The wake changes at its tip, not on a global loop. Lift it and the surface settles. |
| [Decoration belongs to the meal](https://github.com/UdulaAbeykoon/gusteaus/blob/ec8ad74ca43533e92df0fb1d0ed4754ef5f0497f/src/paris/cuisine/rosette.js) | A split pool, herb finish or distinctive streak remains identifiable from pass to tray to table, even after another order. |
| [Hands and camera share a seat frame](https://github.com/UdulaAbeykoon/gusteaus/blob/ec8ad74ca43533e92df0fb1d0ed4754ef5f0497f/src/paris/cuisine/tableside.js) | The plate clears the glass and settles on the linen within reach. Fork, wrist, eyes and camera agree on the same bite. |
| [Arrival drives the diner's performance](https://github.com/UdulaAbeykoon/gusteaus/blob/ec8ad74ca43533e92df0fb1d0ed4754ef5f0497f/src/paris/house/diner.js) | Delay the runner. The first bite waits. The partner reacts to the diner, not to the service bell. |

The ambition beyond the reference is **social causality**. A player who protects a cook gets different help later. A player who humiliates them can see the damage in the next service. Use actual service history, not a random sad face.

## LP0 - Lock the stage and the evidence

### Establish the comparison

- Capture the first playable second, quiet prep, first split, rescue, missed rescue, rush, delivery and recovery. Use the same seed, viewport, camera, service time and input trace. Keep a real-time clip with sound, a muted HUD-off version for comprehension and matching stills in pass and first-person views. Compare our [room concept](devlog/media/kitchen-production/room-target-01.webp), the named reference action and the candidate. The [old panic frame](zaxis-entry-v2/gallery/01-panic-fire.png) is historical, not a v45 baseline.
- Reuse `film/replays/first-bite.json`, `scripts/replay-film.mjs` and `src/game/replay.ts`. Add `living-pass-save` and `living-pass-miss` scenes. In an isolated test profile only: the harness resets career state. Keep existing goldens until differences are explained.
- Resolve the clock mismatch first. Live `src/game/timing.ts` accumulates 0.1 s steps; replay directly ticks at 1/60 s. Keep 60 Hz input sampling but pass elapsed time through the same `advanceSimulation` accumulator, reset on session start, and specify input order at tick boundaries. Compare the same actions at 30/60/120 Hz and around expiry. Snapshot ticket ID, condition, outcome, delivery ID, recipient and phase, not just score. A replay that invokes store actions is not an input test.
- Drive new world motion from service time plus bounded render interpolation. Never extrapolate a verdict. Freeze service, mixer, audio cues and route together on pause; only the already permitted interface/vignette clock runs. Record deliberate skips, refresh and tab-resume behaviour. No render callback consumes gameplay RNG or grants a save.

### Build a working floor, not a wall of props

```text
street and lit windows  | regulars and second chair | bar
seated guests           | clear waiter aisle        | returns
------------------ hatch / swinging door -----------------
wash-up and porter      | cross-traffic             | pantry
Petra / grill           | Dimitri / sauce           | Anwar / oven
                 rail, plate landing, bell
                       chef's pass
```

1. Add `src/scene/restaurantLayout.ts` as the shared source for named transforms, in metres, Y up. Start from `artDirection.ts` (`STATION_X`, `LINE_SHIFT`, `PASS_Z`), actual seats in `DiningRoom.tsx` and the current pass eye. Resolve parent transforms once. Move camera targets, working points, pickup, door pivot, return and seat anchors onto it. Remove duplicate station positions in `cameraDirector.ts`. Confirm the sauce stance actually frames the centre cook, not the left station.
2. Block clearances before modelling. Measure tray plus elbows in the carry pose and chair plus guest in the deepest lean. Sweep those envelopes through turns, the open door and the waiter crossing. Require positive clearance including a documented margin; mark waiting points outside the swing. Sample the path with all tray sizes, every seat and both travel directions. Never solve clipping by hiding the carrier.
3. At 1280x720 and a wider desktop size, project eye, hand, pan, inspector, plate and ticket anchors with `Telemetry.tsx` `probe` and confirm occlusion with `pick` and real clicks. Test all stances, a full rail, long dockets and steam. Reposition fixtures before shrinking people or UI. Preserve the inspector's 3.5 s eyes/turn/body tell and the direct Night 1 opening.

## LP1 - A cook you can read across the room

**Illustration (I) owns recognition. Motion (M) owns performance.** Build a slightly disreputable London restaurant that was grand twenty years ago. The foreground is a worn pass with a clear plate landing. The middle is a working line, richest around hands and food. Beyond the hatch, warmer pools of light pick out diners against cooler rainy windows. Leave quiet space behind faces. Distribute wear by use: rubbed enamel at grips, heat tint above burners, knife marks at prep, a clean oval where plates slide.

### Actor and prop production

- Begin with the [approved face](devlog/media/kitchen-production/approved-face-style.png) and `assets/recraft/playable/dimitri.webp`. Preserve the moustache silhouette, striped toque, ink shapes and palette. Produce front, three-quarter and profile drawings, then a sculpted, retopologised head with painted linework anchored to UVs. Compare against the current `PortraitHead` in the actual camera. Keep that fallback until the dimensional version wins an identity review.
- Fit the head to the existing neck and body in Blender. Keep `PortraitSocket` as a reference, not a second visible head. Use eye and jaw bones plus named shape keys for lids, brows, cheeks, lip corners and compression. Author neutral, concentration, concern, relief and restrained resentment. Test eyelid closure and moustache clearance in profile. No generic loop of mouth movement. Use authored mouth cues for a spoken line, silence otherwise.
- Author prep, stir, lift/check, offer, recover and refusal on his own rig. Preserve reactions and walkout. Bake constraints to exported tracks. Give the spoon a grip and tip, pan a rim and surface, hands thumb/finger contact markers. Use captured or keyed motion for weight; limited wrist/elbow correction only for contact. If the reach needs stretching, move the prop or re-author the clip. Keep planted feet and check cuffs, apron and hat through turns.
- Extend `BrigadeCook.tsx` and `BrigadeKitchen.tsx`. Clone the skinned hierarchy per actor, share immutable geometry, give each actor its own mixer. Apply a base clip, then one bounded reaction layer, then gaze and contact. Restore the base before applying offsets; never accumulate them. Clone clips before additive conversion against a matching reference pose. One writer per bone or morph. Let the eyes lead the turn, then the shoulders. Keep urgency legible at pass scale even when the pupils are tiny.

**Twenty-second audition, not a scripted game timer:** 0-5 s steady prep; at 5 s call the lesson ticket; 5-7 s lift and watch the ribbon break; 7-9 s hold the spoon still, meet the chef's eye; at 9 s intervene or let the seven-second window expire at 12 s. Use the remaining time to watch the result and return to work. Follow the actual events if the player acts earlier. Watch the whole act at speed, then scrub contact frames. A beautiful Blender turntable is not acceptance.

### Room and light production

- Author a modular sauce bay, open shelf, range, extractor, drain, jamb and service hatch. Use rolled edges and shaped handles for silhouettes; tile trim, grout, stains and enamel chips share a small atlas. Keep cream, petrol, mustard, vermilion and dark ink. The pan, cloth, glazed china and wet sauce should separate even in greyscale from highlight shape and roughness. No screen-space grain to fake drawn surfaces.
- Retain WebGL 2, React 18, R3F 8.18, Drei 9.122, Three r187 and Zustand for this proof. `App.tsx` already has PCF shadows; `KitchenScene.tsx` has a `RoomEnvironment` PMREM. Replace the generic reflection with one static kitchen capture. Use a second room environment only on materials that visibly need it. PMREM supplies roughness-filtered lighting, not accurate moving reflections. No per-frame cube capture.
- Bake indirect light only for fixed scenery. Preserve non-overlapping `TEXCOORD_1` through export and optimisation; attach the separate light map explicitly to `uv1` via `channel = 1`, with matching orientation and encoding. Inspect seams and a neutral patch. No baked actor shadows or duplicate direct light. Keep one fitted shadow key for moving subjects, restrained fill and local contact shading at feet, rims and plates. Grade the whole room before adding any effects.
- Standard metallic/roughness materials first. Colour and emissive art use sRGB, normal/roughness/metalness/occlusion are non-colour data, linear irradiance stays linear. Inspect R3F's output and tone mapping; perform the display conversion once. Avoid bright white clipping on jackets and plates. Surface response and shadows must survive the low tier.
- Reuse geometry and materials; instance repeated place settings and bottles per zone. Keep animation, skinned meshes and the sauce out of `StaticMerge.tsx`. Its current key omits light/normal/roughness maps and shader variants: exclude the new kit or extend equivalence tests before merging. Use the existing pooled steam renderer, not per-pot emitters (one draw, 26 visible puffs across the room). Fade or redirect plumes that obscure faces.

## LP2 - Watch the pan, not the clock

**M owns the warning and recovery.** First make the existing rule visible. The spoon currently reaches a fixed brown disc in `BrigadeKitchen.tsx`; `equipment/SauceStation.tsx` simmers separate vessels. `FoodModel.tsx` already distinguishes a cohesive pool from separated beads. Connect those ends instead of adding another gauge.

| Source of truth | Physical evidence | Player decision |
| --- | --- | --- |
| Plating, no warning | Glossy ribbon rejoins the pool; a narrow wake follows the spoon. | Watch or attend another station. |
| Live `sauce.ticketId` for this pot | Oil islands break the edge; the lifted ribbon tears; Dimitri arrests his stroke and looks up. | Press `M` or use the matching pan target. The existing short warning stays available. |
| Intervention or honoured rescue | Whisk catches the islands, sheen reconnects. On self-rescue Dimitri reaches first; do not credit the player. | Continue service. The optional keepsake is a recollection, never a second attempt. |
| Expiry or early fire | Beads remain separated on the plate; no triumphant reaction. | Correct the held plate, remake it or send it as it is. |

**Implementation sequence**

1. Add a pure `src/game/sauceCue.ts` selector keyed by ticket and station. Prefer the live interrupt's plating ticket, otherwise the active work ticket at that station. Bind the hero treatment first to Night 2's `Lamb sauce (missing)` at the regulars' actual table. A split at another station must not animate Dimitri's pot. Do not invent an earlier hazard, change RNG or make unrelated dishes look broken. Add `ticketId` to live whisk and rescue events where absent; retain the relevant cue stamp across ticket removal.
2. Add `src/scene/SauceSurface.tsx`. Transform the animated tip into pan-local coordinates after the mixer. A bounded ring of recent immersed positions drives a trailing highlight and normal perturbation; decay when lifted. Blend authored smooth/split masks with saved progress. Keep uniforms stable and vary a program cache key only for shader structure. Reuse the existing WebGL material hook; fail visibly in development if shader chunks change. A static contrasting split/smooth pattern is the reduced-motion and shader fallback. No fluid solver or GPU read-back.
3. Give `HUD.tsx` and the raycast target the same guarded action resolution. Preserve `M` priority: a held split uses `correctPlate()` (2.4 s, 1.2 s at sauce); otherwise `whisk()` saves a live plating ticket immediately. Do not advertise a pan click if correction owns the hands. Respect the seven-second first residency warning, arcade's twelve-second lesson, later standard window and existing stance extension. Test the last valid tick, expiry, early fire, walkout and keepsake consumption. Never shift deadlines for a camera move.
4. Make the existing correction playable in the hands view: optional pointer movement within the pool steers the whisk and wake during the committed correction. Keyboard-only uses the same authored stroke and outcome. Clamp to the rim; pointer release, lost capture or leaving the view returns control to the authored stroke. No extra dexterity tax. `PlateCorrection.tsx` and `FirstPerson.tsx` share food-space anchors; hide duplicate hands. A pressed action answers immediately, not at the end of a camera tween.
5. Resolve the plated presentation from `DishCondition` in `culinary.ts`, never a second food-quality roll. Keep `lastSauceOutcome` (first lesson), `lastSauceHelp` (player intervention) and final served condition distinct. A missed split corrected later can legitimately be a smooth dinner. The morning must not call a keepsake a player save.

**Pass:** run the same order saved, neglected, self-rescued, corrected late and remade. A muted observer can locate the active pot from the pass and distinguish split from smooth on the held plate. A failed rescue does not block service. Compare quality, cash, time, morale and events to the original rules with identical inputs.

## LP3 - The plate has a destination

**M owns the handoff and first bite.** The commis currently leaves frame and reads `lastDelivery` live. A newer serve or bread basket can replace the visible payload; a boolean queue cannot preserve several trips. Fix identity before moving the camera.

### Delivery contract

In a new pure `src/game/delivery.ts`, define transient presentation records. `state.ts` remains the only authority for judgment, service time, guest assignment and career. Proposed shape:

```ts
type ServedPlate = Readonly<{
  ticketId: number; cookName: string; dish: string; quality: number;
  condition: Readonly<DishCondition>; recipeFinish?: RecipeFinish;
  markSeed: number;
}>;
type Dispatch = Readonly<{
  id: number; at: number; table: number; guestId: number;
} & ({ kind: 'course'; plates: readonly ServedPlate[] } | { kind: 'bread' })>;
```

- Scope IDs to the current service. Create a fresh value copy at successful judgment, with the same resolved condition used for display. Derive a plate-local mark from existing IDs, not gameplay RNG. Keep `lastDelivery` as a compatibility projection for existing consumers. Use the same producer for single serve, explicit `runTable(true)` and bread. Only successfully served peers join the batch; never create a second score event. Bread is not a tasting or a scored dish.
- Resolve the destination from `guests` at dispatch, not a fixed regulars index or a guessed table 101 coordinate. Keep a companion visual under that guest's existing hit target, not a sixth suspect. For LP3 dress the selected regulars' table wherever seated. Other tables need honest landings before enabling the new route globally.
- Keep a service-local FIFO and latch the active payload until set-down. Split loads above four into linked tray trips with one course ID, not `slice(0, 4)` data loss. Do not drive the queue from the bounded narrative event log. No save migration for transient props. Clear on service reset, exit and reload, not on pause or a component remount.
- `sampleTrip(trip, serviceTime, layout)` returns phase, pose, tray transform and destination for the runner, fallback tray, guest, sound and camera. Phases: pickup, lift, carry, door, place, release, return. Use authored waypoints and turn arcs, distance-matched gait, shared handoff sockets and reserved crossing slots. Only one visible owner of a plate at once. Use the same anchors for `CommisRunner.tsx`, `KitchenScene.tsx`, `DiningRoom.tsx` and `PorterRunner.tsx`.
- Test throughput in the busiest seeded service **before** polishing. If one route cannot keep up, relay at the hatch to the existing dining waiter; queue the two legs independently with a visible staging shelf. Do not teleport, silently drop orders, slow the service clock or charge guests for animation backlog. Record queue age, pending trips at close and every missing or duplicate arrival. A growing backlog blocks rollout; keep the old route until capacity is proven. Do not hold the review hostage to an animation.

### At the table

On actual set-down, seat the plate in local coordinates, face its identifying mark to the diner and start the reaction. Reach, pause, take one bite, then let the partner notice. A pleased diner goes back for another bite; a disappointed one sets the fork down and reaches for water. Use `bandOf(quality)` for the food, not a hospitality bonus, inspector identity or a new random roll. Retain the 3.5 s tell priority; defer incidental gestures rather than concealing a clue. Trigger porcelain, footsteps and utensil sound at contact, not ticket creation. Listen in stereo and mono. No overlapping narration.

### What Dimitri remembers

On the next morning, use the existing brigade beat, not a new screen. If the chef helped him, Dimitri offers the tasting spoon handle-first. If he rescued it himself, he checks the consistency before offering it. If the sauce went out broken, he studies the spoon instead of meeting the chef's eye. Distinguish the rescuer when recording the lesson: a generic `saved` result alone is insufficient. Where older saves lack evidence, use neutral prep. If he walked out, his existing walkout response takes priority. This is a performance change, not a second morale adjustment.

### Pass, hands, room

- Preserve the pass as home and the player's first-person gaze. Share anchors through `stationCameras.ts` and `FirstPerson.tsx`. `cameraDirector.ts` still arbitrates normal shots. No auto-follow on serve. Use the existing room stance for **live** observation of a trip; return with `0`. This is ordinary service time, not a free pause. No new key.
- For the optional **clock-free** view, use the existing `L` First Bite slot, never a second popup. Render a short presentation-only preview of the committed plate at its seat from the immutable dispatch. Show it as a preview, not a live arrival. Keep the actual trip frozen and untouched. Reuse the taste session, guards, duration and skip; return to the exact prior camera and pause state. Keep text details on demand. If that shot is unavailable, retain the existing card. Never expose a hidden tell in a preview.
- Keep `L` takeover precedence, `?taste=0` and `?takeover=0`. No double award, repeated rescue or conflicting prompts. Reduced motion gets stable cuts and readable pickup/arrival poses, not a missing delivery. Preserve mouse-lock behaviour and verify with a real mouse.

**Pass:** serve two identical dishes to different tables, insert bread mid-lift, run a large batch, interrupt with a tell, pause/resume and restart. Trace every accepted plate ID and mark to one intended seat. Compare with/without preview for identical service state except existing optional taste records. Observe the first bite on a real run, not just a staged screenshot.

## LP4-5 - Scale the performances, then the consequences

| Rollout | Signature performance | Existing decision it should clarify |
| --- | --- | --- |
| Petra | Firm finger test, decisive Wellington cut, visible pastry and centre, eye contact on rejection | Hold, serve or name a genuine fault; see the credited herb finish next night. |
| Anwar | Crouch at the oven, watch the crown, shield the transfer, release held breath | Recognise collapse and judge the actual plate. Do not animate a collapse that never occurred. |
| Dimitri's second dish | Lift a ribbon of puree, let it relax and adjust before offering | Distinguish a loose ribbon from lumps or a stiff peak. |
| Commis, porter, room | Shoulder check at the swing, clear returns, recover from a dropped plate, guests notice a delay | Track where a course went without moving the camera. |
| Remaining menu and nights | Each dish gets its own silhouette, technique, defect and serving action; each venue changes a sightline or relationship | Read the same rules in a new situation, without relearning keys. |

**First add visible consequences without changing balance.** Use a bounded pool of station-local marks: flour by pastry, a wiped arc at sauce, crumbs after cutting, empty places after a walkout. Reset service mess on the next opening. For lasting traces, derive a signed recipe slip from existing credit, a locker from actual crew membership and framed reviews from recorded achievements. Do not infer permanent departure from a temporary walkout. Illustration owns these discoveries; any explanation is on inspection.

**Then test one real dependency, separately from the art pass.** Prototype a smashed plate adding a porter cleanup job; a temporarily occupied porter delays one clean-pan return. Show the last clean pan leaving and give a warn line before any delay. The chef can sequence another existing ticket instead. Use deterministic jobs with a capped wait, guaranteed replacement and no recursive penalty or new interrupt. Compare with the identical service without the smash. Keep only if players anticipate and change a choice. Never add invisible waiting to the artwork rollout. Expand to cross-station help only after this passes; keep the existing economy, relationship and ending tests as controls.

**Channel contract throughout:** one primary channel per moment. Motion for action and physical response, illustration for identity and persistent traces, voice for the rare personal acknowledgement, text for a precise cost or choice. Keep equivalent text accessible, 2-4 lines per beat. No overlapping interrupts, new briefing beats or extra hotkeys in LP0-3. Preserve first runner warning at 10 s, warn before harm and never introduce a verb on a persona debut. Keep the current per-night verb cap.

## Technical production and release gates

| Area | Implementation and evidence required |
| --- | --- |
| Asset handoff | Editable Blender source, metre scale, named sockets, map/clip manifest and ownership record. Export GLB, validate with Khronos, then compare compressed vs source poses, skin weights, morph names, grip and UV sets in-engine. Extend `assets/meshy/prepare-brigade.mjs` only for compatible rigs; never run the old head-cut step on a finished face. One actor through both cameras before batch work. |
| Packaging | Keep existing meshopt/WebP assets. [Prior KTX2 trial](perf-lod-note.md) skipped WebP inputs. For new lossless masters only, A/B ETC1S on broad colours and UASTC on normals, packed ORM and fine ink. Compare GPU residency, transfer, decode time and visual loss including local decoder cost. Keep WebP if there is no win. |
| Runtime | If KTX2 wins, ship the matching Basis JS/WASM locally under the Vite base, call `detectSupport(gl)` before loading and use identical loader configuration for `preloadModels.ts` and mounts. No CDN. Warm the actual camera, lights and material variants before interaction; `compileAsync` does not prove texture upload or first action is hitch-free. Dispose owned mixers, textures and targets, never another actor's cached assets. |
| Rendering | Use `useFrame` with reusable scratch objects and refs for poses/uniforms. No per-frame React updates or geometry rebuilds. Keep the current WebGL material hook isolated. WebGPU/TSL is a separate experiment only if a measured bottleneck merits rewriting those hooks, not a prerequisite. |
| Performance | [Design target](design.md), not a measurement: 1280x720, recorded baseline laptop/browser, aim 60 Hz; p95 frame interval <=20 ms and p99 <=33.3 ms at opening and rush. Record actual DPR, p50/p95/p99, worst stalls, submission CPU, draws, triangles, textures, memory and cold load. Compare interleaved before/after runs at fixed DPR and verify adaptive separately. Use real hardware, not replay's software renderer. A timing trace is not a video; report GPU/presentation evidence separately from JS submission. |
| Quality ladder | Cut distant dressing, steam fill and shadow resolution before face, hand, food or tell evidence. Test at the existing 0.85 DPR floor. Keep the [offline and startup limits](roadmap.md): 50 MB first-playable warning, first frame under 30 s, desktop mouse and keyboard, no sign-in. Count the payload to actual control, not just the shell. No unapproved paid generation. |
| Rollback | Develop separately from the frozen candidate, one build-time opt-in for the prototype. Keep original actors, room and card paths as control until accepted. Verify the ordinary bundle excludes experimental payloads, including files Vite would copy from `public/`. No new save fields before LP5; test old saves and rollback before persisting any new fact. |

### Verification checklist for each playable handoff

- [ ] Add focused Vitest coverage alongside `timing`, `replay`, `takeover`, `taste-store`, `cameraDirector`, `verbs` and the new selectors. Include a deliberately wrong recipient, stale ticket, missing socket and mismatched arrival to prove the relevant checks fail. No snapshots of staged success alone.
- [ ] From a clean test profile, play title -> Night 1 decision -> Night 2 split -> judgment -> delivery -> review -> morning -> next service. Also play daily arcade, reduced motion, voices off, both cameras, rapid inputs and pause during each handoff. Confirm the unsolicited camera never steals a live input and feedback remains readable without colour alone.
- [ ] Rehearse the real route with keyboard and mouse. Separately run `node scripts/replay-film.mjs living-pass-save` and `node scripts/replay-film.mjs living-pass-miss` after authoring fixtures, where Playwright resolves. The harness produces stills/state, not a motion-quality verdict. Review real-time clips and listen before signing off.
- [ ] Use `VITE_DIAGNOSTICS=1 npm run build` then `npm run preview` for `?bench=1`, `?stats=1` and separate fixed-DPR comparisons. Reject unstable samples per the [frame-budget note](perf-frame-budget.md). Check cold loads, repeated services and resource growth. Do not use frame grabs during timing runs.
- [ ] Before a release candidate: update attribution in `scripts/lib/runtime-assets.mjs` and regenerate `sources.json` with `npm run sources` for changed assets. Run `npm test`, `npm run check:sources`, `npm run check:audio` for sound changes, then a clean ordinary `npm run build` and `npm run check:dist`. Serve that exact artifact offline with external requests blocked. Record commit, receipt, browser, hardware, quality and unresolved findings. Publication is separate.

### Human sign-off

Show a fresh player a normal service before explaining the design. Record what they say and where they look. Check again with the HUD hidden and audio muted; these are diagnostic views, not the default experience.

1. **Character:** Who needed you? What did they do that gave it away?
2. **Kitchen:** What was cooking, what was ready, and where was the trouble?
3. **Continuity:** Which plate did you fix, who got it, and how could you tell?
4. **Curiosity:** During thirty quiet seconds, what did you choose to watch or try?
5. **Attachment:** Whose station did you check first the next night, and why?

If the answer depends on reading the recap, revise the action at its source. LP1 is an art checkpoint; M0/M1 close only with all three cooks, a connected room, real service and next-night evidence. Do not treat a passing unit suite or a beauty still as that decision.

## Technical reading behind the decisions

- [Three.js animation system](https://threejs.org/manual/pages/animation-system.html), [AnimationUtils](https://threejs.org/docs/pages/AnimationUtils.html), [SkeletonUtils](https://threejs.org/docs/pages/module-SkeletonUtils.html) and [Blender glTF export](https://docs.blender.org/manual/en/latest/addons/scene_gltf2.html): clip blending, morph targets, rig cloning and export boundaries.
- [Standard material](https://threejs.org/docs/pages/MeshStandardMaterial.html), [texture channels](https://threejs.org/docs/pages/Texture.html), [colour management](https://threejs.org/manual/pages/color-management.html) and [PMREM](https://threejs.org/docs/pages/PMREMGenerator.html): distinguish baked illuminance, surface detail and image-based light.
- [WebGLRenderer](https://threejs.org/docs/pages/WebGLRenderer.html), [material hooks](https://threejs.org/docs/pages/Material.html) and [WebGPURenderer](https://threejs.org/manual/pages/webgpurenderer): warm-up and the actual migration boundary. Verify current API examples against the locked r187 package before coding.
- [Khronos texture guide](https://github.com/KhronosGroup/3D-Formats-Guidelines/blob/main/KTXArtistGuide.md), [glTF Validator](https://github.com/KhronosGroup/glTF-Validator), [GLTFLoader](https://threejs.org/docs/pages/GLTFLoader.html) and [KTX2Loader](https://threejs.org/docs/pages/KTX2Loader.html): quality trade-offs, decoder integration and validation.
- [R3F pitfalls](https://r3f.docs.pmnd.rs/advanced/pitfalls), [scaling performance](https://r3f.docs.pmnd.rs/advanced/scaling-performance) and [Fix Your Timestep](https://gafferongames.com/post/fix_your_timestep/): shared resources, per-frame updates and fixed-step interpolation.
