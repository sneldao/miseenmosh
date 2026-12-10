// The simulation commits a ticket age and a clock on every 0.1 s tick. A
// component that subscribes to the raw array or clock re-renders ten times a
// second even when nothing it draws changed. These signatures cover only the
// fields a render reads, so zustand can hand back the previous value and skip
// the render while the clock keeps moving underneath.
import type { Ticket } from "./state";

function cond(t: Ticket) {
  const c = t.condition;
  return c
    ? `${c.technique}/${c.sauce}/${c.structure}/${c.temperature}/${c.plating}`
    : "";
}

/** the rail cards and HUD: ageing is floored to the second they display */
export function ticketVisualSig(t: Ticket): string {
  return [
    t.id,
    t.state,
    t.station,
    t.table,
    t.dish,
    Math.floor(t.age),
    Math.round(t.quality),
    t.sear ?? "",
    t.sauce ?? "",
    t.plateAt,
    t.plateDur,
    t.readyAt ?? "",
    cond(t),
    t.requestedCorrection ? 1 : 0,
    t.recipeContributor ?? "",
    t.inspected ? 1 : 0,
    t.lesson ?? "",
  ].join(":");
}

/** the rail dockets print table/dish/station; age and grime animate per frame */
export function ticketRailSig(t: Ticket): string {
  return [t.id, t.state, t.table, t.dish, t.station].join(":");
}

/** the 3D plates draw dish/condition; the ageing clock never reaches them */
export function ticketPlateSig(t: Ticket): string {
  return [
    t.id,
    t.state,
    t.station,
    t.dish,
    Math.round(t.quality),
    t.sauce ?? "",
    cond(t),
    t.plateDur,
    t.plateAt,
  ].join(":");
}

export function sameTickets(
  a: Ticket[],
  b: Ticket[],
  sig: (t: Ticket) => string,
): boolean {
  if (a === b) return true;
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) if (sig(a[i]) !== sig(b[i])) return false;
  return true;
}
