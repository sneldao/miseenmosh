export const SIM_STEP = 0.1;
// one second of catch-up per frame: the sim only goes slow-motion below 1 fps
// instead of below 2.5 fps, which is where software-rendered laptops live
export const MAX_FRAME_DELTA = 1;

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
