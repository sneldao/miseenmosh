# Player-feedback directions — play the cook, the house's ambitions, and cutting the surface

Captured 16 Dec 2026, after the review-fix round. Source: people who actually
played the live build. Two kinds of feedback arrived, and they pull opposite
ways unless we design for both:

1. **"Let me be Petra for a bit, then Dimitri."** Played feedback asked to
   switch perspectives inside the kitchen — different cooks, different
   capabilities, different experiences.
2. **"Give the kitchen something it is working towards."** Overarching house
   goals with hard trade-offs: profit (supply quality × price × comps × wait),
   atmosphere, morale, mistakes (hair in food), burnout, love — and the chain
   from someone walking out → ticket time → reviews and stars.
3. **The counter-reading (ours):** nobody is playing it because it is *too
   much*. A 22-row control glossary (`Glossary` in `src/hud/HUD.tsx`), a title
   with two doors, a briefing with contract + side order + brigade, then a
   service with ten interrupt verbs, is a lot to ask of a first-touch judge.

We are not getting plays. That is a reach problem first and a design problem
second — but the design problem the players named is real. The thesis of this
note: **go deep on one identity layer and one goal layer, and cut everything
that is not one of those.** Adding ambition without cutting surface will not
fix why people put it down.

Place: Z-Axis entry (editable to 24 Jan 2027). The §1/§2 ambitions are for
Z-Axis; only the §3 cuts are built into the 17 Dec freeze candidate. Every
proposal keeps the hard limits in `docs/roadmap.md` (offline, desktop mouse +
keyboard, <50 MB to first playable, first frame <30 s, no sign-in).

---

## 1. Play the cook — perspective as a takeover, not a second game

The game's identity is "you are the head chef on the pass". Every hint, voice
line, camera and interrupt is written from that chair. Making three full
stations playable is three games forked off one; a takeover is one game with
three lenses.

**What is already in the sim (seeds, no new art needed):**

| Seed | Where | What it already does |
| --- | --- | --- |
| Three cooks with their own skill and favourite dish | `Cook` in `src/game/state.ts`, `STATION_FAVE` | Petra 0.72 / Beef Wellington, Dimitri 0.55 / Pommes purée, Anwar 0.64 / Soufflé |
| Keepsakes | `honored` / `honoredUsed` | Petra's bare-hand catch, Dimitri's whisk-in-hand — the moment "the cook is you" already exists for one second |
| Grudges, morale, overload | `Cook` (grudge, morale, overloadT) | A cook has a bad night and it shows in the plate |
| Station verbs | `tend` (R), `whisk` (M) | Theme reduction and split sauce are already station-level actions |
| First-person camera | `src/scene/FirstPerson.tsx` | The pass view is already built; Q/W already walks the line |

**The design: Station Takeovers.**

- **Z1 — hands (days).** The keepsake stops being an automatic save and
  becomes a prompt: when the moment lands ("Petra is already there" / "the
  sauce is breaking"), the player presses one key to *step in as the cook*
  for one action from the cook's own camera: Petra's catch, Dimitri's whisk,
  Anwar's turn of a soufflé. One verb, one camera move, two seconds, back to
  the pass. This alone answers "play as Petra for a bit" at jam scale.
- **Z2 — a cook's read (weeks).** Each cook sees the same ticket differently.
  Petra sees doneness (the gold line is clearer / sear meter faster to read),
  Dimitri sees a split *before* it shows in the world, Anwar sees timing and
  collapse risk. Each has one private line for the night ("Petra: nothing in
  the bin"), scored on the receipt. The player chooses which cook to shadow
  before doors open; the other two run on their own honour as today.
- **Z3 — a full night in their hands (season).** A whole service from a
  station camera with that cook's verb set and a cook-specific receipt. This
  is the ambitious end state and only worth building after Z1/Z2 prove people
  want it.

**The trade-off.** A second role shares verbs with the pass; a different game
does not. The moment a takeover needs its own tutorial or hotkey
memorisation we have rebuilt the problem in §3. So: takeovers reuse the
existing keys and last seconds, and there is never more than one new verb in
a night (the `agents.md` rule already says this).

---

## 2. The house has ambitions — hard choices on dials the sim already turns

Right now the economy is real but invisible: cash, gear (£80 a level), the
morning fish market against Beefcakes, bread (£3 a basket), champagne comp
(£20), vows, side orders, theme exams, the 101 table, regulars' mercy. The
player feels randomness, not ownership. The missing layer is **a named
ambition and a legible price**.

**The design: The House Ledger.** One ambition per arc (3 nights) on a
two-of-three dial, chosen on the brief in the same place the vow sits today:

- **Fortune** — margin: price covers, decide the supply (the market lots
  already exist: `marketBuffs`), spend on gear, comp sparingly. Win condition
  on cash + covers.
- **Standing** — press, inspector, the visiting chefs' exams: spend on prime
  supply, comp the right table, hold nothing back on the pass.
- **Family** — the brigade: morale, rest, keeping all three cooks, zero
  walkouts. Costs money and covers; pays in keepsakes, lower fumbles, the
  regulars' mercy.

Each ambition changes what a night *costs* the others. The ledger at close
prints the trades in plain words: "Fortune +£41 · Family −2 morale · one
docket expired". A night can still be played with no ambition (arcade);
"load the ledger" is the residency's layer.

**Dial by dial, using what exists:**

| Dial | Existing hook | New decision |
| --- | --- | --- |
| Quality of supplies | Morning market / `menuBuffs`, Beefcakes outbid | Spend the night's budget on cheap vs prime lot: floor vs cost |
| Price charged | cash, tips | A cover price band (modest / fair / ambitious) that shifts cash and the room's mood |
| Comps | `C` champagne £20, inspector comp | Comp budget per night vs morale/ambiance gain and margin loss |
| Wait times | `N` wave next in early (+2 pressure), ticket TTL, misses | Rush calls early for tempo at the cost of pressure and mistakes |
| Mistakes (hair in food) | No system today; has `overloadT`, `grudge`, `morale` | One incident family with a visible cause: a drowning or grudging cook produces the hair/dropped/wrong-table beat. Fix: `R` family verb. Never random punishment from nowhere |
| Burnout | `overloadT`, `burning`, `walkedOut` | Rest a cook for a night: station covered by the chef at lower skill, morale recovers, no keepsake tonight |
| Love / bonds | `fave`, `grudge`, `honored`, feuds | Pair affinity instead of a romance axis: who has whose back. Affinity raises the keepsake odds and the rescue bark; a grudge breaks it. One number, no new screens |
| Walkout → ticket time → stars | Walkout returns the ticket to the rail (`tickets.push({ ...t, state: "rail" })`), wait time, misses, `scoreService` | Stop hiding it: hold the writer's hand from walkout → rail → clock → star; the receipt names the chain and who was carrying the station |

**The trade-off.** Every dial is a balance pass, and the balance was
re-tuned today. So phase it: the ledger + the visible chain first (no new
rules, only naming and scoring what happens), then **one** new dial at a time
(comps budget, supply lots, mistakes), each with a bot run before the next.
"Love" stays a single affinity number or waits for a season.

---

## 3. Cut to amplify — the "it's complicated" reading

22 glossary rows, 10+ mid-service keys, two title doors, contract + side
order + vow + theme exam + streak + ego. The `agents.md` rule ("new verbs ≤ 2
a night, never on a persona's debut", "one primary channel, 2–4 lines per
beat") is right — the built UI does not yet enforce it. The nine-night arc is
already a hidden tutorial (`research/verbosity-progressive-disclosure.md`),
but the arcade starts at night 2: its first service carries the first-sauce
lesson and every other key is on the board from second zero. Cuts are cheap,
reversible, and the only thing a no-plays game can test before adding more:

- **One door on the title.** `PLAY` (arcade 150 s) is the only primary CTA.
  The nine-night pass stays as the post-receipt primary ("BEGIN THE NINE
  NIGHTS") where it already works. The second title button, the season strip
  and the hint line move into the menu or behind the first receipt.
- **A six-key service.** `1–9` call, aim + click, `F`, `S`, and the one
  context key the hint names. `E` (86), `T` (101), `K` (fire), `R`
  (folklore), `Q/W` (walk the line), `V`, `0`, `N` are real verbs with no
  home on the board; gate them behind the night that needs them and keep the
  glossary showing only what that night uses. First service should not need
  the `?` card at all.
- **One contract per night.** Brief shows the night's single goal (contract
  or side order or vow, not all three); the rest lives in the receipt
  details.
- **Name the result sooner.** The first served plate should be one press
  away from doors open. Measure time-to-first-plate; target under 10 s from
  "OPEN THE DOORS".

**The trade-off.** Cuts remove texture the owner and returning players enjoy
(walking the line, folklore repairs). Keep them in the build and in the
residency, and gate the *prompts* not the mechanics — a player who opens the
glossary can still find every verb. What we cannot keep is showing all of
them to someone in their first minute.

**Status (16 Dec 2026): first pass built.** One door on the title
(`PLAY TODAY'S SERVICE`, with the nine-night pass, season strip and hint
behind the Menu); arcade brief is the kicker, the three portraits, one line
and the door; Night 1 and returning-night briefs show the cast and the one
contract, with side order, vow, recipe, coaching and family meal moved to the
Kitchen Book; in-service glossary lists only the verbs the night uses (full
manual from the title's CONTROLS); the status strip is five numbers. Mechanics
are unchanged — every verb still works on every night it did before.

---

## 4. Order of work (Z-Axis window, now → 24 Jan)

1. **Measure the complication read first (1–2 days, no build risk).** Five
   first-timers on the current build; record where they stall, keys pressed,
   time to first plate, completion. If they stall before the first serve, §3
   is the work. If they complete and ask for more, §1/§2 is.
2. **Cuts (§3).** Title single door, six-key first service, one goal per
   brief. Most of this is already in the backlog of
   [research/verbosity-progressive-disclosure.md](research/verbosity-progressive-disclosure.md)
   (on-demand glossary, briefing beat budget, ledger demotion, one-beat
   tabs); the played feedback is the signal that the on-demand glossary is
   now needed. Each is a small diff and a bot run with the existing harness.
3. **Ledger + visible chain (§2, legibility half).** Ambition choice on the
   brief, receipt ledger line, walkout → rail → clock → star chain in feed
   and receipt. No new simulation rules; pure surfacing and scoring of
   existing state.
4. **Takeovers Z1 (§1).** Three keepsake prompts with a short station camera
   and the cook's own line. This is the demo beat for the next video: "for
   two seconds, you are Dimitri."
5. **One dial (§2) + cooks' read Z2 (§1).** Only after 1–4 have been played
   by someone who is not us.

## 5. Not doing

- A full supplier/price/comps simulation with new failure states before
  anyone has been observed using the ledger.
- A romance/love system; bonds are one affinity number built from
  fave/grudge/honored.
- Random "hair in the food" punishments; any mistake beat must be traceable
  to a cause the player could see (a drowning station, a grudge, a rushed
  call).
- Three full playable stations before a single takeover has been played.

## 6. Open questions for the owner

- Which cook is the face of the first takeover? Petra has the catch and the
  loudest voice; Dimitri has the whisk and the first-sauce lesson. Suggests
  Petra Z1, Dimitri when the split shows early.
- Is the ledger for the residency only (nine nights) or does the arcade get
  one lightweight "house ambition" stamp on the receipt?
- What is the one number we want to move by 24 Jan — first-serve time,
  minutes played, or return plays? The plan above is ordered for
  "completion rate first, depth second".
