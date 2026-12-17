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
  sauce: { ticketId: number; until: number } | null;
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
  // 2. live interrupt on a ticket still plating -> whisk it back now
  if (sauce && serviceTime < sauce.until) {
    const t = tickets.find((x) => x.id === sauce.ticketId);
    if (t && t.state === "plating") {
      return { verb: "whisk", ticketId: t.id };
    }
  }
  return null;
}

/** The station a pan click should act on: the live interrupt's station when
 *  one is splitting there, else the station clicked. Used so a click on the
 *  centre pan whisks Dimitri's sauce instead of firing a new plate. */
export function panClickStation(
  clickedStation: number,
  input: Omit<GuardInput, "held" | "correction"> & { held?: GuardTicket | null; correction?: { ticketId: number } | null },
): { station: number; whisk: boolean } {
  const action = resolveSauceAction({ ...input, held: input.held ?? null, correction: input.correction ?? null });
  if (action?.verb === "whisk") {
    const t = input.tickets.find((x) => x.id === action.ticketId);
    return { station: t?.station ?? clickedStation, whisk: true };
  }
  return { station: clickedStation, whisk: false };
}
