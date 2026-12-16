export const TELL_FUSE = 3.5;
export const TELL_EYES_UNTIL = 0.8;
export const TELL_TURN_UNTIL = 1.6;

export type TellStage = "quiet" | "eyes" | "turn" | "body" | "gone";

/** attention is a sequence, not a switch: eyes first, then the turn, then
 *  the body commits — the same 3.5 s fuse the scene has always used. */
export function tellStage(age: number): TellStage {
  if (!Number.isFinite(age) || age < 0) return "quiet";
  if (age >= TELL_FUSE) return "gone";
  if (age < TELL_EYES_UNTIL) return "eyes";
  if (age < TELL_TURN_UNTIL) return "turn";
  return "body";
}

/** the tell reads on screen from the turn stage on */
export function tellShowing(age: number): boolean {
  const st = tellStage(age);
  return st === "turn" || st === "body";
}

/** is a guest inside the camera cone (yaw 0 looks down -Z)? */
export function inView(
  cam: { x: number; z: number; yaw: number },
  target: { x: number; z: number },
  halfAngle = Math.PI / 3,
  range = 18,
): boolean {
  const dx = target.x - cam.x;
  const dz = target.z - cam.z;
  const dist = Math.hypot(dx, dz);
  if (dist > range) return false;
  if (dist < 1e-3) return true;
  const bearing = Math.atan2(-dx, -dz);
  let diff = bearing - cam.yaw;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  return Math.abs(diff) <= halfAngle;
}
