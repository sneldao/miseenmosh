/** LP2 — the sauce cue selector. Pure: no store, no three.js, fully testable.
 *
 *  One question, one answer: which pot is in trouble right now, and how bad is
 *  it? Keyed by ticket AND station, so a split at another station never
 *  animates Dimitri's pot.
 *
 *  Priority:
 *   1. the live interrupt's plating ticket (the warn window, then the split)
 *   2. a ticket already carrying a resolved sauce outcome (split/saved)
 *   3. the retained cue stamp, briefly, after its ticket was removed —
 *      served or binned — so the aftermath can still read on the pan
 *
 *  The hero treatment binds first to Night 2's authored lesson ticket
 *  ("Lamb sauce (missing)") at the regulars' ACTUAL table — resolved from
 *  guests, never a guessed index.
 */

export interface SauceCueTicket {
  id: number;
  dish: string;
  table: number;
  station: number;
  state: string;
  /** legacy resolved outcome flag */
  sauce: "saved" | "split" | null;
  /** the judged condition — its sauce verdict beats the legacy flag:
   *  condition.split is a real split even without the flag; condition.smooth
   *  resolves a legacy split (a landed correction) */
  condition?: { sauce?: string | null } | null;
  lesson?: string;
}

export interface SauceCueInterrupt {
  ticketId: number;
  until: number;
  /** when the window opened — the warn ramp uses (until - startedAt) */
  startedAt?: number;
}

export type SauceCuePhase = "warn" | "split" | "saved";

export interface SauceCueStamp {
  ticketId: number;
  station: number;
  dish: string;
  table: number;
  lesson?: string;
  phase: SauceCuePhase;
  /** serviceTime the cue was last confirmed live */
  at: number;
}

export interface SauceCue extends SauceCueStamp {
  /** the hero treatment: Night 2's first-sauce lesson at the regulars' table */
  hero: boolean;
  /** warn-window deadline while the interrupt is live; null once resolved */
  until: number | null;
  /** when the warn window opened — the ramp window is until - startedAt */
  startedAt?: number;
}

export interface SauceCueInput {
  /** the live split-sauce interrupt, if any */
  sauce: SauceCueInterrupt | null;
  tickets: readonly SauceCueTicket[];
  serviceTime: number;
  night: number;
  /** the regulars' actual table this service, from guests — never a guess */
  regularsTable: number;
  /** the last confirmed cue, retained across ticket removal */
  lastCue: SauceCueStamp | null;
  /** optional station scope: when set, only this station's cues count —
   *  live interrupt, resolved outcome, retained stamp all filter to it, and
   *  a fresh plating job there owns the pot */
  station?: number;
}

/** how long the stamp survives its ticket's removal (served / binned) */
export const SAUCE_CUE_HOLD_SECONDS = 4;

function isHero(night: number, regularsTable: number, t: { table: number; lesson?: string }): boolean {
  return night === 2 && t.lesson === "first-sauce" && t.table === regularsTable;
}

/** The resolved sauce outcome for a ticket: the judged condition beats the
 *  legacy flag — condition.split is a real split, condition.smooth resolves
 *  a legacy split into a save (the correction landed). Nothing else counts. */
export function effectiveOutcome(t: SauceCueTicket): "split" | "saved" | null {
  const c = t.condition?.sauce;
  if (c === "split") return "split";
  if (c === "smooth") return t.sauce === "split" ? "saved" : t.sauce;
  return t.sauce;
}

export function selectSauceCue(input: SauceCueInput): SauceCue | null {
  const { sauce, tickets, serviceTime, night, regularsTable, lastCue, station } = input;
  const eligible = (t: SauceCueTicket) => station === undefined || t.station === station;

  // 1. the live interrupt — only at the watched station, and its ticket
  //    still plating gets the warn cue
  if (sauce) {
    const t = tickets.find((x) => x.id === sauce.ticketId);
    if (t && eligible(t) && t.state === "plating") {
      return {
        ticketId: t.id,
        station: t.station,
        dish: t.dish,
        table: t.table,
        lesson: t.lesson,
        phase: serviceTime + 1e-6 >= sauce.until ? "split" : "warn",
        at: serviceTime,
        hero: isHero(night, regularsTable, t),
        until: sauce.until,
        startedAt: sauce.startedAt,
      };
    }
    // interrupt outlived its ticket (plated/fired/binned under it): the split stands
    if (t && eligible(t) && effectiveOutcome(t) === "split") {
      return {
        ticketId: t.id, station: t.station, dish: t.dish, table: t.table, lesson: t.lesson,
        phase: "split", at: serviceTime, hero: isHero(night, regularsTable, t), until: null,
      };
    }
  }

  // 2. a resolved outcome still on a live ticket — the first plating job owns
  //    the pot, then ready at the rail, then held at the pass; done/rail
  //    carry no cue. A fresh plating job with no outcome yet beats any older
  //    resolved cue — never prioritise an old split over a current save.
  const job = tickets.find((t) => eligible(t) && t.state === "plating");
  if (station !== undefined && job && effectiveOutcome(job) === null) return null;
  for (const state of ["plating", "ready", "pass"] as const) {
    const t = tickets.find((x) => eligible(x) && x.state === state && effectiveOutcome(x) !== null);
    if (t) {
      return {
        ticketId: t.id, station: t.station, dish: t.dish, table: t.table,
        lesson: t.lesson, phase: effectiveOutcome(t)!, at: serviceTime,
        hero: isHero(night, regularsTable, t), until: null,
      };
    }
  }

  // 3. the retained stamp, only while its hold lasts, only for the watched
  //    station — and never over a fresh plating job there: the new pan owns
  //    the pot
  if (
    lastCue &&
    (station === undefined || lastCue.station === station) &&
    serviceTime - lastCue.at >= 0 &&
    serviceTime - lastCue.at <= SAUCE_CUE_HOLD_SECONDS &&
    !(station !== undefined && tickets.some((t) => eligible(t) && t.state === "plating"))
  ) {
    return {
      ...lastCue,
      hero: isHero(night, regularsTable, lastCue),
      until: null,
    };
  }
  return null;
}

/** True when this cue belongs to a given station's pot — a split at another
 *  station must not animate Dimitri's pan. */
export function cueAtStation(cue: SauceCue | null, station: number): boolean {
  return cue != null && cue.station === station;
}

/** Cue -> split amount in 0..1. Warn ramps as the window closes (the surface
 *  visibly breaks before the deadline); split is fully broken; saved decays
 *  back to a smooth pool; no cue means no invented hazard. */
export function splitLevel(cue: SauceCue | null, serviceTime: number, warnWindow = 7): number {
  if (!cue) return 0;
  if (cue.phase === "split") return 1;
  if (cue.phase === "saved") return 0;
  if (cue.until == null) return 0;
  // the ramp window is the interrupt's own duration, not a fixed constant
  const window = Math.max(0.01, cue.until - (cue.startedAt ?? cue.until - warnWindow));
  const remaining = Math.max(0, cue.until - serviceTime);
  return Math.max(0, Math.min(1, 1 - remaining / window)) * 0.85;
}
