/** Parameterized station subtree (limboai BTSubtree pattern).
 *
 * One function per job, parameterized by station — not three copies of
 * grill/sauté/pastry logic. The tick and the verbs call these with the
 * ticket's station; behavior stays identical except the HSM hook: an
 * AT_RISK cook (morale<45 or holding a grudge) works 10% slower. That
 * makes the walkout readable in timing, not just in the label.
 */
import {
  STATION_BARKS,
  GRUDGE_BARKS,
  FATIGUE_BARKS,
  FLYING_BARKS,
} from "./barks";

export function cookDuration(input: {
  skill: number;
  rng: () => number;
  walkedOut: boolean;
  coverMultiplier: number;
  adrenaline: boolean;
  recipeExtra: number;
  atRisk: boolean;
}): number {
  let dur = 2.0 + (1 - input.skill) * 2.5 + input.rng() * 1.2;
  if (input.walkedOut) dur *= input.coverMultiplier;
  if (input.adrenaline) dur /= 1.7;
  dur += input.recipeExtra;
  if (input.atRisk) dur *= 1.1;
  return dur;
}

export type BarkBank = "grudge" | "fatigue" | "flying" | "station";

export function stationBarkBank(kind: BarkBank, station: number): string[] {
  const i = Math.min(2, Math.max(0, station));
  switch (kind) {
    case "grudge":
      return GRUDGE_BARKS[i];
    case "fatigue":
      return FATIGUE_BARKS[i];
    case "flying":
      return FLYING_BARKS[i];
    case "station":
      return STATION_BARKS[i];
  }
}
