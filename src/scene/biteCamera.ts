/** Packet J — camera grammar for the optional first-bite preview. Pure
 *  positions only: the FirstPerson rig owns damping, reduced motion and the
 *  return to whatever camera the player had before L. */
import { COOK_Z, SEAT_ANCHORS, tableTop } from "./restaurantLayout";

export interface BiteShot {
  key: "plate" | "bite" | "verdict" | "cook";
  pos: [number, number, number];
  look: [number, number, number];
  fov: number;
}

const validSeat = (table: number) => table >= 10 && table < 15;

/** The preview is a small piece of montage, not a free camera: plate,
 *  bite, table reaction, then Dimitri only when the plate is his. */
export function signatureBiteShot(
  table: number,
  cookName: string,
  elapsed: number,
  duration: number,
): BiteShot | null {
  if (!validSeat(table)) return null;
  const idx = table - 10;
  const [x, seatZ] = SEAT_ANCHORS[idx];
  const top = tableTop(idx);
  const plate: BiteShot = {
    key: "plate",
    pos: [x + 0.28, top[1] + 0.88, top[2] + 0.48],
    look: [x, top[1] + 0.03, top[2]],
    fov: 28,
  };
  const bite: BiteShot = {
    key: "bite",
    pos: [x + 1.16, top[1] + 0.66, top[2] + 0.62],
    look: [x - 0.04, top[1] + 0.31, seatZ + 0.16],
    fov: 40,
  };
  const verdict: BiteShot = {
    key: "verdict",
    pos: [x + 1.34, top[1] + 0.72, top[2] + 0.78],
    look: [x - 0.28, top[1] + 0.4, seatZ + 0.1],
    fov: 42,
  };
  const cook: BiteShot = {
    key: "cook",
    pos: [0.72, 1.45, 0.28],
    look: [0.02, 1.29, COOK_Z],
    fov: 33,
  };
  if (elapsed < 0.48) return plate;
  if (elapsed < 2.35) return bite;
  const cookLead = duration <= 4 ? 0.65 : 0.95;
  if (cookName === "DIMITRI" && elapsed >= Math.max(2.35, duration - cookLead)) return cook;
  return verdict;
}
