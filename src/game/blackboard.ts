/** Shared blackboard + walkout HSM (limboai pattern: BTs read one board, HSM owns transitions).
 *
 * Pure + tested. The sim stays authoritative; this module only derives the
 * readable view every cook's tree shares: how many tickets per station,
 * sauce/runner/critic facts, and the walkout state machine.
 */

export type WalkoutState = "steady" | "strained" | "at-risk" | "walked";

export type WalkoutEvent =
  "scream" | "smash" | "sendback" | "fire" | "praise" | "recover" | "walk";

export interface ServiceBoard {
  ticketsByStation: number[];
  sauceActive: boolean;
  runnerActive: boolean;
  criticTable: number | null;
  criticTell: boolean;
  serviceTime: number;
}

export function buildBoard(input: {
  tickets: { station: number; state: string }[];
  sauce: unknown;
  runner: { fled?: boolean } | null;
  guests: { isCritic: boolean; table: number; tellKind: unknown }[];
  serviceTime: number;
}): ServiceBoard {
  const ticketsByStation = [0, 1, 2].map(
    (st) =>
      input.tickets.filter((t) => t.station === st && t.state !== "done")
        .length,
  );
  const critic = input.guests.find((g) => g.isCritic);
  return {
    ticketsByStation,
    sauceActive: !!input.sauce,
    runnerActive: !!input.runner && !input.runner.fled,
    criticTable: critic?.table ?? null,
    criticTell: !!critic?.tellKind,
    serviceTime: input.serviceTime,
  };
}

/** HSM transition: screams/smash/fire push toward walked, praise/recover pull back. */
export function nextWalkoutState(
  current: WalkoutState,
  event: WalkoutEvent,
): WalkoutState {
  if (current === "walked") return "walked";
  if (event === "walk") return "walked";
  switch (current) {
    case "steady":
      if (event === "scream" || event === "fire") return "strained";
      if (event === "smash" || event === "sendback") return "strained";
      return "steady";
    case "strained":
      if (event === "praise" || event === "recover") return "steady";
      if (event === "scream" || event === "smash" || event === "fire")
        return "at-risk";
      return "strained";
    case "at-risk":
      if (event === "praise" || event === "recover") return "strained";
      if (event === "scream" || event === "smash" || event === "fire")
        return "walked";
      return "at-risk";
  }
}

/** Debug view: which BT branch is live for this cook — future overlay reads this. */
export function debugNodeFor(input: {
  walkedOut: boolean;
  burning: boolean;
  morale: number;
  overloadT: number;
  grudge: string | null;
  spikes: { anger: number; panic: number; strain: number };
}): string {
  if (input.walkedOut) return "Selector > walked-out";
  if (input.burning) return "Selector > at-risk > burning";
  if (input.spikes.panic > 0) return "Selector > at-risk > panic";
  if (input.morale < 25) return "Selector > at-risk > morale-collapsed";
  if (input.spikes.anger > 0) return "Selector > at-risk > smashed-plate";
  if (input.morale < 45) return "Selector > at-risk > morale-low";
  if (input.grudge) return "Selector > at-risk > grudge";
  if (input.spikes.strain > 0) return "Selector > strained > scream-strain";
  if (input.overloadT > 0) return "Selector > strained > drowning";
  if (input.morale < 70) return "Selector > strained > tired";
  return "Selector > steady";
}
