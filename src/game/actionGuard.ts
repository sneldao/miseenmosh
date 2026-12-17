/** LP2.3 — the guarded sauce-action resolution, shared by HUD.tsx (the M key)
 *  and the raycast target (a click on the pan). Pure: no store, no DOM.
 *
 *  M priority, exactly as the plan reads it:
 *   1. a held split plate owns the key — correctPlate() (2.4 s, 1.2 s at the
 *      sauce stance), never a whisk
 *   2. otherwise a live plating-ticket interrupt — whisk() saves immediately
 *   3. if a correction is running, the hands are committed — advertise
 *      nothing (no pan click) until it ends
 */

export interface GuardTicket {
  id: number;
  station: number;
  state: string;
  condition?: { sauce?: string | null } | null;
}

export interface GuardInput {
  /** ticket held at the pass, if any */
  held: GuardTicket | null;
  /** the live split-sauce interrupt, if any */
  sauce: { ticketId: number; until: number; startedAt?: number } | null;
  tickets: readonly GuardTicket[];
  /** live correction — owns the hands until done */
  correction: { ticketId: number } | null;
  serviceTime: number;
}

export type GuardedSauceAction =
  | { verb: "correctPlate"; ticketId: number }
  | { verb: "whisk"; ticketId: number }
  | null;

export function resolveSauceAction(input: GuardInput): GuardedSauceAction {
  const { held, sauce, tickets, correction, serviceTime } = input;
  // a running correction owns the hands — advertise nothing
  if (correction) return null;
  // 1. held split at the pass -> the correction, with M priority
  if (held && held.condition?.sauce === "split") {
    return { verb: "correctPlate", ticketId: held.id };
  }
  // 2. live interrupt on a ticket still plating -> whisk it back now.
  // The 1e-6 epsilon absorbs the 0.1 s sim-step's FP noise without moving
  // the deadline off its tick.
  if (sauce && serviceTime < sauce.until - 1e-6) {
    const t = tickets.find((x) => x.id === sauce.ticketId);
    if (t && t.state === "plating") {
      return { verb: "whisk", ticketId: t.id };
    }
  }
  return null;
}

export type StationAction =
  | "fire"     // a real fire — smother first
  | "whisk"    // this station's pan is splitting — whisk it back
  | "correct"  // the held split plate owns the verb at its own station
  | "ready"    // collect this station's ready plate
  | "cooking"  // fire whatever this station is plating
  | "station"; // nothing here, or the hands are committed elsewhere

/** One guarded resolution for every click on a station pan — centre reticle,
 *  aim reticle and the unlocked mouse all read the same answer:
 *   1. a real fire smothers first
 *   2. a running correction owns the hands — the pan advertises nothing
 *   3. the shared sauce action resolves held + live interrupt: a whisk or the
 *      held correction only lands when the click is on ITS station — a held
 *      split blocks the other live pan rather than firing it
 *   4. otherwise ordinary collect/fire */
export function stationAction(
  index: number,
  input: GuardInput & { burning: boolean },
): StationAction {
  if (input.burning) return "fire";
  if (input.correction) return "station";
  const r = resolveSauceAction(input);
  if (r?.verb === "whisk") {
    const t = input.tickets.find((x) => x.id === r.ticketId);
    if (t && t.station === index) return "whisk";
    // a live pan elsewhere doesn't turn this click into a fire on it —
    // fall through to this station's ordinary collect/fire
  }
  if (r?.verb === "correctPlate") {
    if (input.held && input.held.station === index) return "correct";
    // the held split owns the verb — clicking another live pan fires nothing
    return "station";
  }
  if (input.tickets.some((t) => t.station === index && t.state === "ready")) return "ready";
  if (input.tickets.some((t) => t.station === index && t.state === "plating")) return "cooking";
  return "station";
}
