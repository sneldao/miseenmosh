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
  sauce: "saved" | "split" | null;
  lesson?: string;
}

export interface SauceCueInterrupt {
  ticketId: number;
  until: number;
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
}

/** how long the stamp survives its ticket's removal (served / binned) */
export const SAUCE_CUE_HOLD_SECONDS = 4;

function isHero(night: number, regularsTable: number, t: { table: number; lesson?: string }): boolean {
  return night === 2 && t.lesson === "first-sauce" && t.table === regularsTable;
}

export function selectSauceCue(input: SauceCueInput): SauceCue | null {
  const { sauce, tickets, serviceTime, night, regularsTable, lastCue } = input;

  // 1. the live interrupt — its ticket still plating gets the warn cue
  if (sauce) {
    const t = tickets.find((x) => x.id === sauce.ticketId);
    if (t && t.state === "plating") {
      return {
        ticketId: t.id,
        station: t.station,
        dish: t.dish,
        table: t.table,
        lesson: t.lesson,
        phase: serviceTime >= sauce.until ? "split" : "warn",
        at: serviceTime,
        hero: isHero(night, regularsTable, t),
        until: sauce.until,
      };
    }
    // interrupt outlived its ticket (plated/fired/binned under it): the split stands
    if (t && t.sauce === "split") {
      return {
        ticketId: t.id, station: t.station, dish: t.dish, table: t.table, lesson: t.lesson,
        phase: "split", at: serviceTime, hero: isHero(night, regularsTable, t), until: null,
      };
    }
  }

  // 2. a resolved outcome still on a live ticket (ready at the rail, held at the pass)
  const split = tickets.find((x) => x.sauce === "split");
  if (split) {
    return {
      ticketId: split.id, station: split.station, dish: split.dish, table: split.table,
      lesson: split.lesson, phase: "split", at: serviceTime,
      hero: isHero(night, regularsTable, split), until: null,
    };
  }
  const saved = tickets.find((x) => x.sauce === "saved");
  if (saved) {
    return {
      ticketId: saved.id, station: saved.station, dish: saved.dish, table: saved.table,
      lesson: saved.lesson, phase: "saved", at: serviceTime,
      hero: isHero(night, regularsTable, saved), until: null,
    };
  }

  // 3. the retained stamp, only while its hold lasts
  if (lastCue && serviceTime - lastCue.at <= SAUCE_CUE_HOLD_SECONDS) {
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
  const remaining = Math.max(0, cue.until - serviceTime);
  return Math.max(0, Math.min(1, 1 - remaining / warnWindow)) * 0.85;
}
