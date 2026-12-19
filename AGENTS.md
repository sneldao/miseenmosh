# Repo rules

## CPU-heavy work

This Mac is CPU-constrained. Run builds, test suites, browser captures,
video rendering, encoding and other CPU-heavy work in the existing
`mm-build` sandbox via the Daytona CLI, not on this Mac. Keep local work to
lightweight edits, transfers and review. If you resumed the sandbox, pause
it after retrieving the results unless it is still needed for active work.

## One primary channel per moment

UI work here starts from a channel decision, not a layout decision. Every new
feature names the **single channel that owns the moment**:

- **V** voice — a baked bark or a spoken line
- **M** motion — an edge pulse, a stamp landing, a head-turn
- **I** illustration — a portrait, a card, a sprite
- **T** text — the ticker line, the label, the cost

Everything else the feature emits demotes to on-demand: hover, a details fold,
a secondary line. A PR that ships a feature says which channel owns it.

Why: when everything is loud, nothing is readable. Text stays available
everywhere, just demoted. See
[research/verbosity-progressive-disclosure.md](docs/research/verbosity-progressive-disclosure.md)
and "Reading load — verbosity budget" in [design.md](docs/design.md).

## Standing rules from that audit

- 2–4 lines per beat, always.
- One interrupt at a time — sauce, request, runner, folklore and fire never overlap.
- Briefing order is fixed; depth grows inside a beat, never as a new beat.
- New verbs ≤2 per night, never on a persona's debut night.
- Threats introduce themselves with a warn line before they bite.
- Establish, then test: first sauce gets a 7s whisk window, first runner warns
  10s out; the standard timings apply after.
- Loud is earned — ceremonies and caps, not volume.

## Contest posts are entered, not just posted

A build-in-public post earns nothing until it is tagged, disclosed (`#ad`),
linked and **registered in the entry**. Ten slots per entrant, pool paid in
review order, posts public until 31 Jan. Gates and ledger:
[docs/devlog/build-in-public.md](docs/devlog/build-in-public.md).
