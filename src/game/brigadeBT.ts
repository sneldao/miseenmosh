/** Inspectable brigade agents (limboai pattern, TS edition).
 *
 * The sim already stores numbers — morale, overloadT, trauma, grudge,
 * burning, spikes. This module adds the readable layer on top: a tiny
 * behavior-tree runtime (Selector/Sequence/Condition/Action over a
 * blackboard) plus a `stageOfCook` derivation the HUD, ink glyphs, body
 * poses and barks can all read:
 *
 * STEADY -> STRAINED -> AT_RISK -> WALKED
 *
 * No behavior changes. The tree never writes the store; it names what the
 * numbers already mean so the walkout reads as intent, not a stat.
 */

export type Stage = "STEADY" | "STRAINED" | "AT_RISK" | "WALKED";

export interface CookBlackboard {
  morale: number; // 0..100
  overloadT: number; // seconds spent drowning (>3 live tickets)
  grudge: string | null;
  burning: boolean;
  trauma: number; // nights spent broken
  walkedOut: boolean;
  working: boolean;
  spikes: { anger: number; panic: number; strain: number; relief: number };
}

export type BTStatus = "success" | "failure" | "running";

export interface BTNode {
  tick(bb: CookBlackboard): BTStatus;
}

export const cond = (fn: (bb: CookBlackboard) => boolean): BTNode => ({
  tick: (bb) => (fn(bb) ? "success" : "failure"),
});

export const action = (
  fn: (bb: CookBlackboard) => BTStatus = () => "success",
): BTNode => ({ tick: fn });

export const selector = (children: BTNode[]): BTNode => ({
  tick: (bb) => {
    for (const c of children) {
      const s = c.tick(bb);
      if (s !== "failure") return s;
    }
    return "failure";
  },
});

export const sequence = (children: BTNode[]): BTNode => ({
  tick: (bb) => {
    for (const c of children) {
      const s = c.tick(bb);
      if (s !== "success") return s;
    }
    return "success";
  },
});

/** Walkout tree, highest-risk first — the order IS the readability. */
export const walkoutTree: BTNode = selector([
  // gone is gone
  sequence([cond((bb) => bb.walkedOut), action(() => "success")]),
  // about to throw the apron: fire, panic, or morale collapsed
  sequence([
    selector([
      cond((bb) => bb.burning),
      cond((bb) => bb.spikes.panic > 0),
      cond((bb) => bb.morale < 25),
      cond((bb) => bb.trauma >= 3),
    ]),
    action(() => "success"),
  ]),
  // angry: a smash/send-back on their plate, low morale, or a held grudge
  sequence([
    selector([
      cond((bb) => bb.spikes.anger > 0),
      cond((bb) => bb.morale < 45),
      cond((bb) => !!bb.grudge),
    ]),
    action(() => "success"),
  ]),
  // strained: screamed at, drowning, or tired
  sequence([
    selector([
      cond((bb) => bb.spikes.strain > 0),
      cond((bb) => bb.overloadT > 0),
      cond((bb) => bb.morale < 70),
    ]),
    action(() => "success"),
  ]),
]);

export interface StageResult {
  stage: Stage;
  /** short machine reason for the HUD tooltip / debug view */
  reason: string;
}

/** Derive the readable stage. Mirrors `deriveMood` thresholds so the word,
 *  the glyph, the pose and the bark gate never disagree. */
export function stageOfCook(bb: CookBlackboard): StageResult {
  if (bb.walkedOut) return { stage: "WALKED", reason: "apron thrown" };
  if (bb.burning) return { stage: "AT_RISK", reason: "station burning" };
  if (bb.spikes.panic > 0) return { stage: "AT_RISK", reason: "panic spike" };
  if (bb.morale < 25) return { stage: "AT_RISK", reason: "morale collapsed" };
  if (bb.trauma >= 3) return { stage: "AT_RISK", reason: "trauma scar" };
  if (bb.spikes.anger > 0) return { stage: "AT_RISK", reason: "smashed plate" };
  if (bb.morale < 45) return { stage: "AT_RISK", reason: "morale low" };
  if (bb.grudge) return { stage: "AT_RISK", reason: `grudge: ${bb.grudge}` };
  if (bb.spikes.strain > 0)
    return { stage: "STRAINED", reason: "scream strain" };
  if (bb.overloadT > 0)
    return { stage: "STRAINED", reason: "drowning tickets" };
  if (bb.morale < 70) return { stage: "STRAINED", reason: "tired" };
  return {
    stage: "STEADY",
    reason: bb.working ? "focused on ticket" : "calm",
  };
}
