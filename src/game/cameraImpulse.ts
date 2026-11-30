/** Unified camera impulse (phantom-camera impulse/noise pattern).
 *
 * Scream and smash used to shake with two ad-hoc decays inline in the rig.
 * One function now owns the feel: a scream hits hard and rings ~700ms, a
 * smash is shorter ~450ms, both decay linearly and sum. Pure + tested; the
 * R3F rig only multiplies by sin() noise.
 */

export function impulseAmp(
  now: number,
  screamAt: number | null,
  smashAt: number | null,
): number {
  const s =
    screamAt != null && now - screamAt < 700
      ? (1 - (now - screamAt) / 700) * 0.16
      : 0;
  const m =
    smashAt != null && now - smashAt < 450
      ? (1 - (now - smashAt) / 450) * 0.09
      : 0;
  return s + m;
}
