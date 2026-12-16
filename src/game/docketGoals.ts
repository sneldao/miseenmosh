import { dishProfile } from "./culinary";
import { sideOrderFor } from "./serviceScore";

export type NightVow = "star" | "house" | "brigade";

export type StatedRequirement = {
  id: "standard" | "request" | "goal";
  text: string;
};

export interface DocketContext {
  dish: string;
  table: number;
  requestMod?: "FAST" | "EXTRA CHAR" | null;
  night: number;
  vow?: NightVow | null;
}

export interface GoalRef {
  id: string;
  label: string;
}

export interface GoalPin {
  goalId: string;
  label: string;
  ticketId?: number;
  table?: number;
  at: number;
}

export type GoalActionKind = "serve" | "refuse" | "batch" | "move101";

const VOW_GOALS: Record<NightVow, GoalRef> = {
  star: { id: "vow:star", label: "Vow: no walkouts, inspector clocked" },
  house: { id: "vow:house", label: "Vow: table 101 turns twice" },
  brigade: { id: "vow:brigade", label: "Vow: nobody walks out" },
};

/** The night's goal that touches this plate, if any. Side orders that name a
 *  dish, a request or table 101 touch a single docket; the rest touch the
 *  whole service and stay on the brief. */
export function goalFor(c: DocketContext): GoalRef | null {
  const order = sideOrderFor(c.night);
  if (order) {
    const touches =
      (order.id === "n3_golden" && c.dish === "Beef Wellington") ||
      (order.id === "n4_fast" && c.requestMod === "FAST") ||
      ((order.id === "n7_101" || order.id === "n8_champagne") &&
        c.table === 101);
    if (touches) return { id: `side:${order.id}`, label: order.text };
  }
  if (c.vow === "house" && c.table !== 101) return null;
  return c.vow ? VOW_GOALS[c.vow] : null;
}

export const MAX_STATED_REQUIREMENTS = 3;

/** What the table has plainly asked for — the house standard, any active
 *  request on this docket, and the night goal that touches it. Nothing that
 *  the sim hides. */
export function statedRequirements(c: DocketContext): StatedRequirement[] {
  const reqs: StatedRequirement[] = [
    { id: "standard", text: dishProfile(c.dish).standard },
  ];
  if (c.requestMod === "FAST")
    reqs.push({ id: "request", text: "Wants it FAST — under 30 seconds" });
  else if (c.requestMod === "EXTRA CHAR")
    reqs.push({ id: "request", text: "Wants EXTRA CHAR — fired golden" });
  const goal = goalFor(c);
  if (goal) reqs.push({ id: "goal", text: goal.label });
  return reqs.slice(0, MAX_STATED_REQUIREMENTS);
}

/** The first committed action of the night pins the goal; nothing later
 *  re-pins it. A plate that answers no goal leaves the pin alone. */
export function commitGoal(
  prev: GoalPin | null,
  action: {
    kind: GoalActionKind;
    goal: GoalRef | null;
    ticketId?: number;
    table?: number;
    at: number;
  },
): GoalPin | null {
  if (prev) return prev;
  if (!action.goal) return null;
  const pin: GoalPin = {
    goalId: action.goal.id,
    label: action.goal.label,
    at: action.at,
  };
  if (action.ticketId !== undefined) pin.ticketId = action.ticketId;
  if (action.table !== undefined) pin.table = action.table;
  return pin;
}

/** A goal is credited at most once per service — a batch cannot pay twice. */
export function creditGoal(
  credited: readonly string[],
  goalId: string,
): { credited: string[]; newly: boolean } {
  if (credited.includes(goalId))
    return { credited: [...credited], newly: false };
  return { credited: [...credited, goalId], newly: true };
}

function shortGoal(goalId: string): string {
  return goalId.startsWith("side:") ? "the side order" : "the vow";
}

/** Serving the right dish for a different goal is harmless: full plate
 *  consequences, plus one plain named beat. Never a penalty or a retarget. */
export function harmlessMismatch(
  table: number,
  servedGoalId: string | null,
  pinnedGoalId: string | null,
): string | null {
  if (!servedGoalId || !pinnedGoalId) return null;
  if (servedGoalId === pinnedGoalId) return null;
  return `Table ${table}'s plate answers ${shortGoal(servedGoalId)}, not ${shortGoal(pinnedGoalId)}.`;
}
