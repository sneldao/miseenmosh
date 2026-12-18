/** Packet J — the optional stir gesture at the sauce pan. Pure steering
 *  math plus the module-local transient channel shared by PanWhisk (input),
 *  SauceSurface (shader contact) and the pour delay — deliberately not
 *  store state, like whiskSteer, so a frame of motion never re-renders. */

export type Stir = { x: number; z: number; arc: number };

export function stirStep(prev: Stir, dx: number, dz: number): Stir {
  const x = prev.x + dx,
    z = prev.z + dz,
    k = Math.max(1, Math.hypot(x, z) / 0.122);
  const turn =
    Math.min(Math.hypot(prev.x, prev.z), Math.hypot(x, z) / k) > 0.032
      ? Math.atan2(prev.x * z - prev.z * x, prev.x * x + prev.z * z)
      : 0;
  return { x: x / k, z: z / k, arc: prev.arc + (Math.abs(turn) < 1.25 ? turn : 0) };
}

export const STIR_ARC = Math.PI * 1.5;

/** live gesture state, keyed to the exact s.sauce identity that armed it */
export const panStroke = {
  /** sauce key the hold was armed under — any other cue must re-arm */
  key: null as string | null,
  hold: false,
  moved: 0,
  /** suppress the station click on a drag-release */
  justDragged: false,
  stir: { x: 0, z: 0, arc: 0 } as Stir,
};

/** shared with SauceSurface in the same disc plane — no world readback */
export const panContact = { x: 0, z: 0, hot: 0, swirl: 0 };

/** stamped when a real player whisk lands at the hero pan — the authored
 *  recovery and the pour delay both read this identity */
export const signatureWhisk = { ticketId: -1, at: -1 };

export function endPanStroke() {
  panStroke.hold = false;
  panStroke.key = null;
  panContact.hot = 0;
  panContact.swirl = 0;
}
