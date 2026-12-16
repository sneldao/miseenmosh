import type { TasteBand } from "./taste";

export const COOK_CELL_PAN = -0.4;
export const VERDICT_PAN = 0.4;

type Cell = readonly [number, number, number];

/** three-note D-minor motifs (D, E, F, A) — one motif per cook's hand */
export const COOK_CELLS: Record<string, Cell> = {
  PETRA: [293.66, 349.23, 329.63],
  DIMITRI: [293.66, 440.0, 349.23],
  ANWAR: [293.66, 329.63, 440.0],
};

const HOUSE_CELL: Cell = [293.66, 349.23, 440.0];

export function cookCellFor(cookName: string): Cell {
  return COOK_CELLS[cookName] ?? HOUSE_CELL;
}

export type TasteCueKind = "tasteLift" | "tasteBloom" | "tasteCollapse" | "cookCell";

export interface TasteCue {
  id: string;
  kind: TasteCueKind;
  pan: number;
  at: number;
  vol?: number;
}

/** the card has two sides: the kitchen's motif on the left, the table's
 *  verdict on the right — stereo you can point at. */
export function tasteCuePlan(band: TasteBand, cookName: string): TasteCue[] {
  const lift: TasteCue = { id: "lift", kind: "tasteLift", pan: 0, at: 0 };
  const cell: TasteCue = { id: "cell", kind: "cookCell", pan: COOK_CELL_PAN, at: 0.45, vol: 1 };
  if (band === "horror") {
    return [
      lift,
      { id: "verdict", kind: "tasteCollapse", pan: VERDICT_PAN, at: 2.4 },
      { ...cell, at: 3.2, vol: 0.8 },
    ];
  }
  if (band === "fine") return [lift, cell];
  return [lift, cell, { id: "verdict", kind: "tasteBloom", pan: VERDICT_PAN, at: 2.4 }];
}
