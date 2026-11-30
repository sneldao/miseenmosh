export const SIM_STEP = 0.1;
export const MAX_FRAME_DELTA = 0.4;

export function advanceSimulation(
  accumulated: number,
  frameDelta: number,
  tick: (dt: number) => void,
): number {
  let remaining = accumulated + Math.min(frameDelta, MAX_FRAME_DELTA);
  while (remaining + 1e-6 >= SIM_STEP) {
    tick(SIM_STEP);
    remaining = Math.max(0, remaining - SIM_STEP);
  }
  return remaining;
}
