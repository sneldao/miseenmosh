/** Priority-stack camera narrator (phantom-camera pattern, R3F edition).
 *
 * Pure selector — no three.js, no React, fully testable. The thin R3F rig in
 * `FirstPerson.tsx` damps toward the selected pose with frame-rate
 * independent `1 - exp(-k*dt)` blending and holds a shot for a minimum time
 * so tells don't flicker the frame.
 *
 * Priorities (higher wins):
 *  0 default pass diorama
 * 15 player stance (walks the line — never stolen, player-initiated)
 * 20 opening focus (night-1 judge teaching beat)
 * 25 inspection (held plate under judgment)
 * 40 brigade edge (burning / EDGE morale — frame the line)
 * 50 critic tell (notebook / inspect / phone — cut to the room)
 */

import { INSPECT_CAM, OPENING_FOCUS, PASS_CAM, STANCE_VIEWS, stationAnchor } from "../scene/restaurantLayout";

export type ShotName =
  "pass" | "stance" | "opening" | "inspect" | "brigade" | "critic";

export interface Shot {
  name: ShotName;
  priority: number;
  /** world-space camera position */
  pos: [number, number, number];
  /** world-space look target */
  look: [number, number, number];
  fov: number;
  /** damping rate: fast cuts for fire, slow glides for story */
  tween: number;
}

export interface DirectorSnapshot {
  phase: string;
  firstPerson: boolean;
  paused: boolean;
  openingStep: string | null;
  inspecting: boolean;
  stance: "sinks" | "sauce" | "pass" | "room";
  /** set when the inspector is actively giving a tell */
  criticTell: boolean;
  /** critic table 10..14 when known, for framing */
  criticTable: number | null;
  /** any cook burning / EDGE / about to walk */
  brigadeEdge: boolean;
  /** stations (0..2) in trouble — group-framed, not cut to one */
  edgeStations?: number[];
}

export const HOLD_SECONDS = 2.0;

const PASS: Shot = {
  name: "pass",
  priority: 0,
  pos: [...PASS_CAM.pos],
  look: [...PASS_CAM.look],
  fov: PASS_CAM.fov,
  tween: 2.2,
};

const OPENING: Shot = {
  name: "opening",
  priority: 20,
  pos: [...OPENING_FOCUS.pos],
  look: [...OPENING_FOCUS.look],
  fov: OPENING_FOCUS.fov,
  tween: 2.0,
};

const INSPECT: Shot = {
  name: "inspect",
  priority: 25,
  pos: [...INSPECT_CAM.pos],
  look: [...INSPECT_CAM.look],
  fov: INSPECT_CAM.fov,
  tween: 5.0,
};

export const DEAD_ZONE = 0.35;

function brigadeShot(edgeStations?: number[]): Shot {
  if (!edgeStations || edgeStations.length === 0)
    return {
      name: "brigade",
      priority: 40,
      pos: [0, 2.4, 2.8],
      look: [-1.5, 1.2, -3.0],
      fov: 45,
      tween: 4.5,
    };
  const xs = edgeStations.map((s) => stationAnchor(s)[0]);
  const lo = Math.min(...xs);
  const hi = Math.max(...xs);
  const span = hi - lo;
  // frame bounds, not the average: midpoint anchors, span sets distance +
  // height + width so both extremes stay in frame as trouble spreads
  const mid = (lo + hi) / 2;
  const back = 2.8 + Math.min(1.6, span * 0.25);
  const height = 2.4 + Math.min(0.8, span * 0.1);
  return {
    name: "brigade",
    priority: 40,
    pos: [mid * 0.5, height, back],
    look: [mid, 1.2, -3.0],
    fov: span > 4 ? 50 : 45,
    tween: 4.5,
  };
}

function criticShot(table: number | null): Shot {
  // tables 10–14 run left to right; mirror tablePan() in state.ts
  const x =
    table == null ? 0 : Math.max(-1, Math.min(1, ((table - 12) / 2) * 0.7)) * 4;
  return {
    name: "critic",
    priority: 50,
    pos: [x * 0.4, 2.6, 4.5],
    look: [x, 1.2, -6.5],
    fov: 38,
    tween: 1.6,
  };
}

const STANCE_POS: Record<DirectorSnapshot["stance"], Shot> = (
  Object.keys(STANCE_VIEWS) as (keyof typeof STANCE_VIEWS)[]
).reduce((acc, key) => {
  const v = STANCE_VIEWS[key];
  acc[key] = {
    name: "stance",
    priority: 15,
    pos: [...v.pos],
    look: [...v.look],
    fov: v.fov,
    tween: 3.2,
  };
  return acc;
}, {} as Record<DirectorSnapshot["stance"], Shot>);
STANCE_POS.pass = PASS;

/** Pure priority select — no hold, no damping. The rig adds both. */
export function selectShot(snap: DirectorSnapshot): Shot {
  if (snap.phase !== "service" || snap.paused || snap.firstPerson) return PASS;
  // the director only owns the cinematic camera; FP keeps the eye
  if (snap.criticTell) return criticShot(snap.criticTable);
  if (snap.brigadeEdge) return brigadeShot(snap.edgeStations);
  if (snap.inspecting) return INSPECT;
  if (snap.openingStep === "judge") return OPENING;
  if (snap.stance !== "pass") return STANCE_POS[snap.stance];
  return PASS;
}

/** Hold logic: keep the current shot for HOLD_SECONDS unless a shot
 *  at least 20 priority higher arrives (critic always cuts). */
export function shouldCut(current: Shot, next: Shot, heldFor: number): boolean {
  if (next.name === current.name) return false;
  if (next.priority >= current.priority + 20) return true;
  if (heldFor < HOLD_SECONDS) return false;
  return next.priority > current.priority || next.priority < current.priority;
}
