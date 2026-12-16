import type { TakeoverKind } from "../game/takeover";
import { LINE_SHIFT, STATION_X } from "./artDirection";

/** The cook line's world z. Stations and cooks are built at local z ≈ -3.62
 *  inside the `line` group (KitchenScene), which rides LINE_SHIFT forward. */
const COOK_Z = -3.62 + LINE_SHIFT;

export interface StationCamera {
  station: number;
  /** world-space camera position */
  pos: [number, number, number];
  /** world-space look target — the cook's hands and face */
  look: [number, number, number];
  fov: number;
}

/** Z1 station anchors: one three-quarter close view per cook, derived from the
 *  station constants (STATION_X = [-3.6, 0, 3.6]) and the built cook height
 *  (~2.3 m). Petra catches at eye level; Dimitri is lower over the pan;
 *  Anwar is framed a touch wider at the soufflé station. */
export const STATION_TAKEOVER: Record<TakeoverKind, StationCamera> = {
  catch: {
    station: 0,
    pos: [STATION_X[0] + 0.95, 1.9, 0.85],
    look: [STATION_X[0] - 0.02, 1.42, COOK_Z],
    fov: 44,
  },
  whisk: {
    station: 1,
    pos: [STATION_X[1] - 0.9, 1.82, 0.75],
    look: [STATION_X[1] + 0.06, 1.32, COOK_Z],
    fov: 44,
  },
  stay: {
    station: 2,
    pos: [STATION_X[2] - 0.95, 1.92, 0.9],
    look: [STATION_X[2] - 0.04, 1.46, COOK_Z],
    fov: 42,
  },
};

export function takeoverCamera(kind: TakeoverKind): StationCamera {
  return STATION_TAKEOVER[kind];
}
