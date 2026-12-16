/**
 * Resolution governor with hysteresis.
 *
 * A slow stretch drops one rung; getting back up needs three clean windows in
 * a row, so a machine hovering at the band edge does not flip back into the
 * load that slowed it. Deltas over `ignoreDt` (tab switches, GC hitches, a
 * shader compile) never enter the window.
 *
 * Pure: takes seconds between frames, returns "down" | "up" | null.
 */

export type GovernorDecision = "down" | "up" | null;

export interface GovernorOptions {
  steps?: readonly number[];
  downAvg?: number;
  downP88?: number;
  slowAvg?: number;
  upAvg?: number;
  upP88?: number;
  upAfter?: number;
  windowSize?: number;
  ignoreDt?: number;
}

export interface Governor {
  push(dtSeconds: number): GovernorDecision;
  readonly applied: number;
  readonly level: number;
  reset(): void;
}

export const DEFAULT_STEPS: readonly number[] = [1, 0.85];

export function createGovernor(opts: GovernorOptions = {}): Governor {
  const steps = opts.steps ?? DEFAULT_STEPS;
  const downAvg = opts.downAvg ?? 0.0241;
  const downP88 = opts.downP88 ?? 0.0345;
  const slowAvg = opts.slowAvg ?? 0.0219;
  const upAvg = opts.upAvg ?? 0.01895;
  const upP88 = opts.upP88 ?? 0.021;
  const upAfter = opts.upAfter ?? 3;
  const windowSize = opts.windowSize ?? 80;
  const ignoreDt = opts.ignoreDt ?? 0.16;

  const buf: number[] = [];
  let level = 0;
  let clean = 0;

  const trim = (n: number) => Math.floor(n * 0.1);

  return {
    get applied() {
      return steps[level];
    },
    get level() {
      return level;
    },
    reset() {
      buf.length = 0;
      level = 0;
      clean = 0;
    },
    push(dtSeconds: number): GovernorDecision {
      if (!(dtSeconds > 0) || dtSeconds > ignoreDt) return null;
      buf.push(dtSeconds);
      if (buf.length < windowSize) return null;
      const sorted = [...buf].sort((a, b) => a - b);
      buf.length = 0;
      const drop = trim(sorted.length);
      let sum = 0;
      const kept = sorted.slice(drop, sorted.length - drop);
      for (const v of kept) sum += v;
      const avg = sum / kept.length;
      const p88 =
        sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * 0.88))];
      if (avg > downAvg || (p88 > downP88 && avg > slowAvg)) {
        clean = 0;
        if (level < steps.length - 1) {
          level++;
          return "down";
        }
        return null;
      }
      if (avg < upAvg && p88 < upP88) {
        clean++;
        if (clean >= upAfter && level > 0) {
          level--;
          clean = 0;
          return "up";
        }
        return null;
      }
      clean = 0;
      return null;
    },
  };
}
