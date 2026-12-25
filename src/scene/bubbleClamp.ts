import { type Group, type PerspectiveCamera, Vector3 } from "three";

/** the shouting sheet's size and the NDC rect it is kept inside: clear of
 *  the frame edges, the rail strip and the `?` / PAUSE corner */
export const BUBBLE_W = 1.0;
export const BUBBLE_H = 0.44;
export const BUBBLE_TAIL = 0.155;
export const BUBBLE_SAFE_X = 0.86;
export const BUBBLE_SAFE_TOP = 0.84;
export const BUBBLE_SAFE_BOTTOM = 0.08;

const _right = new Vector3();
const _up = new Vector3();
const _c = new Vector3();
const _p = new Vector3();

/**
 * Pull a yaw-billboarded sheet back inside the safe NDC rect when the eye
 * has turned it out of frame. Works in angles about the eye: the sheet faces
 * the camera horizontally, so its apparent half-extents are angles, and they
 * stay finite where projected corners would blow up (an edge beside the
 * lens). The card keeps its distance from the eye; orientation is the
 * caller's to re-aim. Returns true when the position was moved.
 */
export function clampBubbleToScreen(
  g: Group,
  camera: PerspectiveCamera,
  scale: number,
): boolean {
  camera.updateMatrixWorld();
  camera.matrixWorldInverse.copy(camera.matrixWorld).invert();
  _c.setFromMatrixPosition(g.matrixWorld);
  _p.copy(_c).applyMatrix4(camera.matrixWorldInverse);
  const depth = -_p.z;
  if (depth < 0.2) return false; // at or behind the eye there is nothing to clamp

  const tanV = Math.tan((camera.fov * Math.PI) / 360);
  const tanH = tanV * (camera.aspect || 1);
  const hDist = Math.hypot(_p.x, _p.z);
  const dist = Math.max(0.2, Math.hypot(hDist, _p.y));
  const ax = Math.atan2(_p.x, -_p.z);
  const ay = Math.atan2(_p.y, hDist);
  // a corner sits at cam (dh sin nx ± w cos nx, dv ± h, −(dh cos nx ∓ w sin nx)
  // with dh = dist cos ny, dv = dist sin ny; its NDC x is tan(azimuth)/tanH,
  // so the side clamp is exact at nx = aMaxX − atan(w/dh); its NDC y divides
  // by the corner's own depth, which shrinks by w |sin nx| on the outer side.
  // The two hooks only feed each other weakly, so three rounds settle both.
  const w = (BUBBLE_W * scale) / 2;
  const hTop = (BUBBLE_H * scale) / 2;
  const hBot = (BUBBLE_H / 2 + BUBBLE_TAIL) * scale;
  const kTop = BUBBLE_SAFE_TOP * tanV;
  const kBot = BUBBLE_SAFE_BOTTOM * tanV;
  const aMaxX = Math.atan(BUBBLE_SAFE_X * tanH);
  let nx = ax;
  let ny = ay;
  for (let i = 0; i < 3; i++) {
    const halfW = Math.atan(w / (Math.cos(ny) * dist));
    nx = ax;
    if (ax + halfW > aMaxX) nx = aMaxX - halfW;
    else if (ax - halfW < -aMaxX) nx = -aMaxX + halfW;
    const outer = w * Math.abs(Math.sin(nx));
    const rT = Math.hypot(1, kTop * Math.cos(nx));
    const rB = Math.hypot(1, kBot * Math.cos(nx));
    const yMax =
      Math.atan(kTop * Math.cos(nx)) -
      Math.asin(Math.min(1, (hTop + kTop * outer) / (dist * rT)));
    const yMin =
      Math.asin(Math.max(-1, (hBot - kBot * outer) / (dist * rB))) -
      Math.atan(kBot * Math.cos(nx));
    ny = ay;
    if (ay > yMax) ny = yMax;
    else if (ay < yMin) ny = yMin;
  }
  if (nx === ax && ny === ay) return false;

  // re-place the card on the sphere of radius `dist` around the eye
  const cm = camera.matrixWorld.elements;
  _right.set(cm[0], cm[1], cm[2]);
  _up.set(cm[4], cm[5], cm[6]);
  _c.set(cm[8], cm[9], cm[10]);
  const dh = Math.cos(ny) * dist;
  g.position
    .set(cm[12], cm[13], cm[14])
    .addScaledVector(_right, dh * Math.sin(nx))
    .addScaledVector(_up, dist * Math.sin(ny))
    .addScaledVector(_c, -dh * Math.cos(nx));
  g.updateMatrixWorld();
  return true;
}
