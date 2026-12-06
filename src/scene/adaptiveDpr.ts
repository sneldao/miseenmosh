/**
 * One-way resolution ratchet.
 *
 * drei's `PerformanceMonitor` decides when frames have been consistently over
 * or under the band; this decides what to do about it. The old wiring handed
 * every monitor factor straight to `setDpr`, so a machine hovering at the band
 * edge downshifted on a slow stretch, ran faster, upshifted back into the load
 * that made it slow, and dropped again. Each flip resized the backbuffer — a
 * hitch and a visible pop that players read as judder.
 *
 * So within a night the DPR only ratchets down: a machine that has paid for a
 * drop does not climb back into the load that caused it. The monitor is keyed
 * by night, so tomorrow starts from full resolution again.
 *
 * Free of three so the rule can be tested without a renderer.
 */

export interface RatchetState {
  /** the DPR last handed to the renderer */
  applied: number;
  /** true once the ratchet has reached the floor */
  locked: boolean;
}

const EPS = 1e-3;

export function initialRatchet(initialDpr: number): RatchetState {
  return { applied: initialDpr, locked: false };
}

/**
 * The next DPR to apply, or the same state object when nothing should change.
 * Identity is the signal: apply only when a *different* value comes back, so
 * repeated monitor calls never resize the canvas.
 */
export function nextDpr(
  state: RatchetState,
  monitorFactor: number,
  initialDpr: number,
  floor: number,
): RatchetState {
  if (state.locked) return state;
  const wanted = Math.min(initialDpr, Math.max(floor, initialDpr * monitorFactor));
  // no rises: the monitor seeing light is the machine running light *because*
  // of the resolution we already gave up
  if (wanted >= state.applied - EPS) return state;
  const applied = Math.max(floor, wanted);
  return { applied, locked: applied <= floor + EPS };
}
