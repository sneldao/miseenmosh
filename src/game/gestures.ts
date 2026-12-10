/** The chef's hands have a vocabulary. Verdicts stamp timestamps; this pure
 *  picker turns the newest stamp into a gesture for the first-person rig.
 *  Hands only answer when they are free — a raised plate owns them. */

export type GestureKind = "clap" | "fist" | "point" | "salute";

const DURATION: Record<GestureKind, number> = {
  clap: 1.45,
  fist: 0.85,
  point: 0.95,
  salute: 1.15,
};

export interface Gesture {
  kind: GestureKind;
  /** 0..1 through the gesture */
  p: number;
}

export interface GestureStamps {
  clapAt: number;
  smashAt: number;
  sendbackAt: number;
  tipAt: number;
}

const TABLE: { kind: GestureKind; key: keyof GestureStamps }[] = [
  { kind: "clap", key: "clapAt" },
  { kind: "fist", key: "smashAt" },
  { kind: "point", key: "sendbackAt" },
  { kind: "salute", key: "tipAt" },
];

/** Newest active stamp wins; overlapping verdicts never queue up. */
export function gestureAt(
  stamps: GestureStamps,
  now: number,
  handsFree: boolean,
): Gesture | null {
  if (!handsFree) return null;
  let best: { kind: GestureKind; at: number } | null = null;
  for (const { kind, key } of TABLE) {
    const at = stamps[key];
    if (!at) continue;
    const since = now - at;
    if (since < 0 || since >= DURATION[kind] * 1000) continue;
    if (!best || at > best.at) best = { kind, at };
  }
  if (!best) return null;
  return { kind: best.kind, p: (now - best.at) / (DURATION[best.kind] * 1000) };
}

/** Bell envelope: snap in, hold, ease out — hands never pop between poses. */
export function gestureWeight(p: number): number {
  const rise = Math.min(1, p / 0.16);
  const fall = Math.min(1, (1 - p) / 0.28);
  const ease = (v: number) => 1 - Math.pow(1 - v, 3);
  return Math.max(0, Math.min(ease(rise), ease(fall)));
}
