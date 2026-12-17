/** LP2.4 — optional pointer steering for the committed whisk correction.
 *
 *  Keyboard-only play uses the authored stroke in PlateCorrection. While the
 *  correction runs in the hands view, pointer movement steers the whisk tip
 *  within the sauce pool; PlateCorrection and FirstPerson share food-space
 *  anchors (SAUCE_CENTRE from FoodModel) through this tiny mutable holder —
 *  deliberately NOT store state, so steering never re-renders React per frame.
 *  Pointer release, lost capture or leaving the view clears it and the
 *  authored stroke resumes.
 */

/** pool radius in FoodModel local units (the plate is 0.112; the sauce pool
 *  sits inside it) minus the whisk tip's own radius */
export const POOL_RADIUS = 0.062;

let steer: [number, number] | null = null;

export function setWhiskSteer(v: [number, number] | null): void {
  steer = v;
}

export function whiskSteer(): [number, number] | null {
  return steer;
}

/** accumulate a pointer delta into the food-space offset, clamped to the rim */
export function nudgeWhiskSteer(dx: number, dy: number): void {
  const cur = steer ?? [0, 0];
  const nx = cur[0] + dx;
  const ny = cur[1] + dy;
  const len = Math.hypot(nx, ny);
  const max = POOL_RADIUS;
  if (len > max) {
    steer = [(nx / len) * max, (ny / len) * max];
  } else {
    steer = [nx, ny];
  }
}
