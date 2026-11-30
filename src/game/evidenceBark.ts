/** Audio as evidence (goofyfish pattern: cue, don't decorate).
 *
 * The room already barks every 16–30s. Most of those lines are flavor.
 * This module adds the prioritized factual layer on top: if something the
 * player can act on is true right now, the bark names it with its verb.
 * Otherwise it returns null and the tick falls back to flavor.
 *
 * Priority (first true wins):
 *  1 burning station — smother it
 *  2 split sauce live — whisk it (M)
 *  3 drowning station (overloadT > 5) — call tickets in ones
 *  4 morale collapsed (<25) — about to walk
 *  5 critic tell active — feed them first
 *  6 runner at the rail — shoo him
 */

export interface EvidenceCook {
  name: string;
  station: number;
  burning: boolean;
  overloadT: number;
  morale: number;
}

export interface EvidenceSnapshot {
  cooks: EvidenceCook[];
  sauceActive: boolean;
  runnerActive: boolean;
  criticTell: boolean;
}

export interface EvidenceBark {
  text: string;
  who: string;
}

export function evidenceBark(snap: EvidenceSnapshot): EvidenceBark | null {
  const burning = snap.cooks.find((c) => c.burning);
  if (burning)
    return {
      text: `${burning.name} — fire on station. Smother it.`,
      who: burning.name,
    };
  if (snap.sauceActive)
    return { text: `Sauce splitting — whisk it back (M).`, who: "THE PASS" };
  const drowning = [...snap.cooks].sort((a, b) => b.overloadT - a.overloadT)[0];
  if (drowning && drowning.overloadT > 5)
    return {
      text: `${drowning.name} is drowning — call in ones.`,
      who: drowning.name,
    };
  const weakest = [...snap.cooks].sort((a, b) => a.morale - b.morale)[0];
  if (weakest && weakest.morale < 25)
    return {
      text: `${weakest.name} is about to walk. Praise them or lose them.`,
      who: weakest.name,
    };
  if (snap.criticTell)
    return {
      text: `Notebook out — the inspector's writing. Feed them first.`,
      who: "THE ROOM",
    };
  if (snap.runnerActive)
    return {
      text: `Runner at the rail — shoo him.`,
      who: "THE PASS",
    };
  return null;
}
