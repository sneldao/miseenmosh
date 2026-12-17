/**
 * Paper-cast kit for the secondary bodies.
 *
 * The hero cooks wear printed collage heads on shaped bodies; the background
 * crew, the two standing bar guests and the pair-table companions were left as
 * capsule mannequins — bowling-pin torsos, ball heads, mitten hands — and they
 * stand right beside the heroes, where the gap reads as unfinished. This kit
 * gives those bodies the same grammar at a fraction of the cost:
 *
 *  - one merged, vertex-coloured mass per body (torso, apron and its cross
 *    straps, boots, collar, buttons) drawn with one cloth-textured material;
 *  - shoulder-pivoted arms with rolled cuffs, bare forearms and a thumbed
 *    hand, so the existing procedural gestures carry real limbs;
 *  - a head built like PortraitHead: a skull shell, a hair silhouette (toque,
 *    bandana, bun, flat cap, crop) and a flat printed face — the faces are
 *    painted once into an 8-cell atlas, ink on paper grain, and every body
 *    maps to its own cell (the same trick as the collage cutouts, so the
 *    crew stop reading as faceless dolls without any new art dependency).
 *
 * Everything is generated deterministically; no runtime asset fetches.
 */

import {
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
  CanvasTexture,
  CapsuleGeometry,
  Color,
  CylinderGeometry,
  LatheGeometry,
  MeshBasicMaterial,
  MeshStandardMaterial,
  PlaneGeometry,
  SphereGeometry,
  SRGBColorSpace,
  Vector2,
} from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { CREAM, INK, clothTexture } from "./artDirection";

export type HairKind = "toque" | "bandana" | "bun" | "cap" | "crop";

export interface CrewLook {
  height: number;
  build: number;
  /** shirt colour; for `cut: "suit"` this is the jacket colour */
  shirt: string;
  /** apron colour — omit for suit/plain bodies */
  apron?: string;
  trouser: string;
  hair: HairKind;
  hairColor: string;
  hatColor?: string;
  rolled?: boolean;
  towel?: boolean;
  /** face atlas cell 0..7 (also picks the skin tone) */
  face: number;
  cut?: "worker" | "suit";
}

/** skin tones, index-aligned with the atlas cells */
export const FACE_SKIN = ["#d9a77c", "#c08a5e", "#a06a44", "#8a5a3c"] as const;

const CELL = 128;
const COLS = 4;
const ATLAS = CELL * COLS;

/* ------------------------------------------------------------------ */
/* shared materials                                                    */
/* ------------------------------------------------------------------ */

let clothMat: MeshStandardMaterial | null = null;
/** one cloth-textured, vertex-coloured material for every paper-cast body */
export function crewClothMat(): MeshStandardMaterial {
  if (!clothMat) {
    clothMat = new MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.9,
      map: clothTexture(),
    });
  }
  return clothMat;
}

let faceMat: MeshBasicMaterial | null = null;
let faceAtlas: CanvasTexture | null = null;

export function crewFaceMat(): MeshBasicMaterial {
  if (!faceMat) {
    faceMat = new MeshBasicMaterial({
      map: crewFaceAtlas(),
      transparent: true,
      alphaTest: 0.4,
      toneMapped: false,
    });
  }
  return faceMat;
}

/* ------------------------------------------------------------------ */
/* painted faces                                                       */
/* ------------------------------------------------------------------ */

const INK_RGBA = (a: number) => `rgba(36,24,14,${a})`;

function oddRandom(seed: number) {
  let a = seed * 191 + 17;
  return () => {
    a = (a * 16807) % 2147483647;
    return a / 2147483647;
  };
}

/** one printed face, ink on paper grain, clipped to a cut-out oval */
function paintFace(g: CanvasRenderingContext2D, i: number) {
  const col = i % COLS;
  const row = Math.floor(i / COLS);
  const ox = col * CELL;
  const oy = row * CELL;
  const cx = ox + CELL / 2;
  const cy = oy + 68;
  const rx = 50;
  const ry = 58;
  const skin = FACE_SKIN[i % FACE_SKIN.length];
  const rnd = oddRandom(i + 3);

  g.save();
  g.beginPath();
  g.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
  g.clip();
  g.fillStyle = skin;
  g.fillRect(ox, oy, CELL, CELL);

  // light falls from the pass: warm at the brow, a shade pocket at the jaw
  const grad = g.createRadialGradient(cx - 10, cy - 16, 10, cx, cy + 6, 82);
  grad.addColorStop(0, "rgba(255,240,214,0.22)");
  grad.addColorStop(0.55, "rgba(255,240,214,0)");
  grad.addColorStop(1, "rgba(56,30,16,0.24)");
  g.fillStyle = grad;
  g.fillRect(ox, oy, CELL, CELL);

  // paper grain
  for (let k = 0; k < 110; k++) {
    g.fillStyle =
      rnd() > 0.5 ? "rgba(40,24,12,0.05)" : "rgba(255,240,214,0.05)";
    const s = 1 + rnd() * 1.6;
    g.fillRect(ox + rnd() * CELL, oy + rnd() * CELL, s, s);
  }
  // print hatching down one cheek
  g.strokeStyle = "rgba(60,32,16,0.10)";
  g.lineWidth = 1.2;
  for (let k = 0; k < 5; k++) {
    g.beginPath();
    g.moveTo(cx + 8 + k * 4, cy + 2);
    g.lineTo(cx + 2 + k * 4, cy + 34);
    g.stroke();
  }

  const eyeY = oy + 60;
  const eyeDX = 17;
  const browY = eyeY - 15;

  // brows — the whole expression sits here at 30 px
  const browTilts: [number, number][] = [
    [0.16, -0.05],
    [0.28, -0.1],
    [0.05, 0.05],
    [-0.12, 0.14],
  ];
  const browTilt = browTilts[i % 4];
  g.strokeStyle = INK_RGBA(0.9);
  g.lineWidth = i === 6 ? 4 : 3;
  g.lineCap = "round";
  for (const sd of [-1, 1]) {
    const tilt = sd === -1 ? browTilt[0] : browTilt[1];
    g.beginPath();
    g.moveTo(cx + sd * (eyeDX - 9), browY + 2 + sd * tilt * 10);
    g.quadraticCurveTo(
      cx + sd * eyeDX,
      browY - 4 + sd * tilt * 14,
      cx + sd * (eyeDX + 9),
      browY + 1 - sd * tilt * 6,
    );
    g.stroke();
  }

  // eyes: almond + lid + pupil glint
  for (const sd of [-1, 1]) {
    const ex = cx + sd * eyeDX;
    g.fillStyle = "rgba(250,240,222,0.85)";
    g.beginPath();
    g.ellipse(ex, eyeY, 6.2, 3.4, 0, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = "rgba(32,21,12,0.92)";
    g.beginPath();
    g.arc(ex + sd * 0.8, eyeY + 0.4, i === 4 ? 2.4 : 2.8, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = INK_RGBA(0.8);
    g.lineWidth = 1.6;
    g.beginPath();
    g.ellipse(ex, eyeY - 0.6, 6.4, 3.6, 0, Math.PI * 1.05, Math.PI * 1.95);
    g.stroke();
  }
  // crow's feet for the older cells
  if (i === 2 || i === 6) {
    g.strokeStyle = INK_RGBA(0.35);
    g.lineWidth = 1.1;
    for (const sd of [-1, 1]) {
      for (const k of [-1, 0, 1]) {
        g.beginPath();
        g.moveTo(cx + sd * (eyeDX + 8), eyeY + k * 3);
        g.lineTo(cx + sd * (eyeDX + 15), eyeY - 2 + k * 5);
        g.stroke();
      }
    }
    // forehead lines
    for (const y of [oy + 30, oy + 36]) {
      g.beginPath();
      g.moveTo(cx - 16, y);
      g.quadraticCurveTo(cx, y - 3, cx + 16, y);
      g.stroke();
    }
  }

  // nose — one hook, the classic print shorthand
  g.strokeStyle = INK_RGBA(0.6);
  g.lineWidth = 1.8;
  g.beginPath();
  g.moveTo(cx + (i % 2 ? -1.5 : 1.5), eyeY + 5);
  g.quadraticCurveTo(cx + 3, eyeY + 15, cx - 2, eyeY + 17);
  g.stroke();

  // mouth by cell
  if (i === 2 || i === 6) {
    // moustache over a firm mouth
    g.strokeStyle = INK_RGBA(0.92);
    g.lineWidth = 4.6;
    g.lineCap = "round";
    for (const sd of [-1, 1]) {
      g.beginPath();
      g.moveTo(cx, eyeY + 24);
      g.quadraticCurveTo(cx + sd * 9, eyeY + 22, cx + sd * 13, eyeY + 27);
      g.stroke();
    }
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(cx - 7, eyeY + 32);
    g.quadraticCurveTo(cx, eyeY + 34, cx + 7, eyeY + 32);
    g.stroke();
  } else if (i === 3) {
    g.strokeStyle = INK_RGBA(0.8);
    g.lineWidth = 2.2;
    g.beginPath();
    g.moveTo(cx - 8, eyeY + 32);
    g.quadraticCurveTo(cx, eyeY + 26, cx + 8, eyeY + 32);
    g.stroke();
  } else if (i === 7) {
    // smirk
    g.strokeStyle = INK_RGBA(0.85);
    g.lineWidth = 2.2;
    g.beginPath();
    g.moveTo(cx - 6, eyeY + 30);
    g.quadraticCurveTo(cx + 2, eyeY + 31, cx + 9, eyeY + 26);
    g.stroke();
  } else {
    g.strokeStyle = INK_RGBA(0.85);
    g.lineWidth = 2.2;
    g.beginPath();
    g.moveTo(cx - 8, eyeY + 30);
    g.quadraticCurveTo(cx, eyeY + 33, cx + 8, eyeY + 30);
    g.stroke();
  }

  // stubble
  if (i === 1 || i === 5) {
    g.fillStyle = "rgba(40,26,14,0.5)";
    for (let k = 0; k < 26; k++) {
      const ang = -0.4 + rnd() * (Math.PI + 0.8);
      const rad = 40 + rnd() * 12;
      g.fillRect(cx + Math.cos(ang) * rad * 0.9, cy + Math.sin(ang) * rad, 1.2, 1.2);
    }
  }

  // round glasses (the bookkeeper pair)
  if (i === 4) {
    g.strokeStyle = INK_RGBA(0.85);
    g.lineWidth = 1.6;
    for (const sd of [-1, 1]) {
      g.beginPath();
      g.arc(cx + sd * eyeDX, eyeY, 9.5, 0, Math.PI * 2);
      g.stroke();
    }
    g.beginPath();
    g.moveTo(cx - eyeDX + 9, eyeY - 1);
    g.quadraticCurveTo(cx, eyeY - 5, cx + eyeDX - 9, eyeY - 1);
    g.stroke();
    g.fillStyle = "rgba(240,250,255,0.08)";
    for (const sd of [-1, 1]) {
      g.beginPath();
      g.arc(cx + sd * eyeDX, eyeY, 9, 0, Math.PI * 2);
      g.fill();
    }
  }

  g.restore();

  // the cut edge of the printed paper
  g.beginPath();
  g.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
  g.strokeStyle = INK_RGBA(0.5);
  g.lineWidth = 2.4;
  g.stroke();
}

function crewFaceAtlas(): CanvasTexture {
  if (faceAtlas) return faceAtlas;
  const c = document.createElement("canvas");
  // 4 columns by 2 rows of 128px cells — the second row's faces live in the
  // bottom half of the texture, so height is 2*CELL, not a square ATLAS
  c.width = ATLAS;
  c.height = 2 * CELL;
  const g = c.getContext("2d")!;
  for (let i = 0; i < COLS * 2; i++) paintFace(g, i);
  faceAtlas = new CanvasTexture(c);
  faceAtlas.colorSpace = SRGBColorSpace;
  faceAtlas.anisotropy = 4;
  return faceAtlas;
}

/** a face-plane with the atlas cell's UVs, sized to a head */
export function facePlaneGeo(cell: number): BufferGeometry {
  const g = new PlaneGeometry(0.148, 0.182);
  const u0 = (cell % COLS) / COLS;
  const v0 = 1 - (Math.floor(cell / COLS) + 1) / 2;
  const uv = g.attributes.uv as BufferAttribute;
  for (let i = 0; i < uv.count; i++) {
    uv.setXY(i, u0 + uv.getX(i) * (1 / COLS), v0 + uv.getY(i) * 0.5);
  }
  uv.needsUpdate = true;
  return g;
}

/* ------------------------------------------------------------------ */
/* geometry helpers                                                    */
/* ------------------------------------------------------------------ */

function shade(hex: string, k: number): string {
  return `#${new Color(hex).multiplyScalar(k).getHexString()}`;
}

function tint(geo: BufferGeometry, color: string): BufferGeometry {
  const c = new Color(color);
  const n = geo.attributes.position.count;
  const arr = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    arr[i * 3] = c.r;
    arr[i * 3 + 1] = c.g;
    arr[i * 3 + 2] = c.b;
  }
  geo.setAttribute("color", new BufferAttribute(arr, 3));
  return geo;
}

const SKIN = (look: CrewLook) => FACE_SKIN[look.face % FACE_SKIN.length];

/* ------------------------------------------------------------------ */
/* body                                                                */
/* ------------------------------------------------------------------ */

function torsoGeo(color: string, b: number): BufferGeometry {
  // waist → chest → sloped shoulders, elliptical section; the hero bodies use
  // the same silhouette in extruded card form
  const profile = (
    [
      [0.155, 0.0],
      [0.168, 0.07],
      [0.19, 0.2],
      [0.215, 0.33],
      [0.212, 0.4],
      [0.185, 0.445],
      [0.125, 0.468],
      [0.075, 0.474],
      [0, 0.476],
    ] as [number, number][]
  ).map(([r, y]) => new Vector2(r * b, y));
  const g = new LatheGeometry(profile, 18);
  g.scale(1, 1, 0.78);
  return tint(g, color);
}

export interface MassOptions {
  legs?: boolean;
  /** base height of the torso (seated bodies start lower) */
  torsoY?: number;
  /** bake arms in a resting pose instead of mounting them separately */
  arms?: "none" | "rest" | "drink";
  elbow?: number;
}

/**
 * The merged static mass of one paper-cast body: legs + boots + torso +
 * collar + apron/suit furniture. Arms and the head are built separately
 * (`buildCrewArm`, `buildCrewHead`) so the animation can pivot them.
 */
export function buildCrewMass(look: CrewLook, opts: MassOptions = {}): BufferGeometry {
  const s = look.height / 1.72;
  const b = look.build;
  const torsoY = opts.torsoY ?? 0.9;
  const suit = look.cut === "suit";
  const parts: BufferGeometry[] = [];

  if (opts.legs !== false) {
    for (const sd of [-1, 1]) {
      const x = sd * 0.085 * b;
      const shin = tint(new CylinderGeometry(0.052 * b, 0.062 * b, 0.32, 10), look.trouser);
      shin.translate(x, 0.31, 0);
      const thigh = tint(new CylinderGeometry(0.07 * b, 0.058 * b, 0.34, 10), shade(look.trouser, 1.08));
      thigh.translate(x, 0.62, -0.005);
      const sole = tint(new BoxGeometry(0.105, 0.03, 0.25), INK);
      sole.translate(x, 0.015, 0.035);
      const boot = tint(new BoxGeometry(0.095, 0.1, 0.16), suit ? INK : shade(look.trouser, 0.5));
      boot.translate(x, 0.09, 0.01);
      parts.push(shin, thigh, sole, boot);
    }
    const hips = tint(new BoxGeometry(0.3 * b, 0.15, 0.2), look.trouser);
    hips.translate(0, 0.875, 0);
    parts.push(hips);
  } else {
    const hips = tint(new BoxGeometry(0.28 * b, 0.16, 0.18), look.trouser);
    hips.translate(0, torsoY - 0.03, 0);
    parts.push(hips);
  }

  const torso = torsoGeo(look.shirt, b);
  torso.translate(0, torsoY, 0);
  parts.push(torso);

  const neck = tint(new CylinderGeometry(0.048, 0.056, 0.15, 10), SKIN(look));
  neck.translate(0, torsoY + 0.5, 0);
  parts.push(neck);

  if (suit) {
    const collar = tint(new CylinderGeometry(0.085, 0.075, 0.055, 12), shade(look.shirt, 0.8));
    collar.translate(0, torsoY + 0.465, 0);
    parts.push(collar);
    const shirtPanel = tint(new BoxGeometry(0.115, 0.25, 0.012), CREAM);
    shirtPanel.translate(0, torsoY + 0.32, 0.172);
    parts.push(shirtPanel);
    for (const sd of [-1, 1]) {
      const lapel = tint(new BoxGeometry(0.045, 0.28, 0.014), shade(look.shirt, 0.86));
      lapel.rotateZ(sd * 0.22);
      lapel.translate(sd * 0.072, torsoY + 0.32, 0.185);
      parts.push(lapel);
    }
    const knot = tint(new BoxGeometry(0.024, 0.024, 0.014), INK);
    knot.translate(0, torsoY + 0.43, 0.194);
    parts.push(knot);
    for (const sd of [-1, 1]) {
      const wing = tint(new BoxGeometry(0.036, 0.026, 0.012), INK);
      wing.rotateZ(sd * -0.3);
      wing.translate(sd * 0.032, torsoY + 0.43, 0.192);
      parts.push(wing);
    }
    for (const y of [0.2, 0.1]) {
      const btn = tint(new SphereGeometry(0.009, 6, 6), INK);
      btn.translate(0.05, torsoY + y, 0.182);
      parts.push(btn);
    }
  } else {
    const collar = tint(new CylinderGeometry(0.08, 0.072, 0.05, 12), shade(look.shirt, 0.94));
    collar.translate(0, torsoY + 0.472, 0);
    parts.push(collar);
    const placket = tint(new BoxGeometry(0.014, 0.3, 0.008), shade(look.shirt, 0.82));
    placket.translate(0, torsoY + 0.28, 0.158);
    parts.push(placket);

    if (look.apron) {
      const apron = look.apron;
      const bib = tint(new BoxGeometry(0.245 * b, 0.3, 0.014), apron);
      bib.translate(0, torsoY + 0.16, 0.168);
      const skirt = tint(new BoxGeometry(0.3 * b, 0.4, 0.016), apron);
      skirt.rotateX(-0.05);
      skirt.translate(0, -0.24, 0.15);
      const tie = tint(new BoxGeometry(0.26 * b, 0.035, 0.018), shade(apron, 0.9));
      tie.translate(0, -0.04, -0.14);
      const knot = tint(new SphereGeometry(0.027, 8, 8), shade(apron, 0.85));
      knot.translate(0, -0.04, -0.16);
      const pocket = tint(new BoxGeometry(0.13, 0.12, 0.01), shade(apron, 0.93));
      pocket.translate(0, torsoY + 0.085, 0.177);
      parts.push(bib, skirt, tie, knot, pocket);
      for (const sd of [-1, 1]) {
        const strapF = tint(new BoxGeometry(0.032, 0.3, 0.012), apron);
        strapF.rotateZ(sd * -0.12);
        strapF.translate(sd * 0.085, torsoY + 0.34, 0.172);
        const strapB = tint(new BoxGeometry(0.032, 0.3, 0.012), apron);
        strapB.rotateZ(sd * 0.5);
        strapB.rotateX(0.35);
        strapB.translate(sd * 0.05, torsoY + 0.32, -0.135);
        const tail = tint(new BoxGeometry(0.028, 0.2, 0.01), apron);
        tail.rotateZ(sd * 0.18);
        tail.translate(sd * 0.045, -0.18, -0.155);
        parts.push(strapF, strapB, tail);
      }
      for (const y of [0.25, 0.15, 0.05]) {
        const btn = tint(new SphereGeometry(0.008, 6, 6), INK);
        btn.translate(0, torsoY + y, 0.178);
        parts.push(btn);
      }
      if (look.towel) {
        const towel = tint(new BoxGeometry(0.1, 0.2, 0.012), "#e9e1cf");
        towel.rotateZ(0.06);
        towel.translate(0.17 * b, -0.18, 0.175);
        parts.push(towel);
      }
    } else {
      for (const y of [0.34, 0.25, 0.16]) {
        const btn = tint(new SphereGeometry(0.008, 6, 6), INK);
        btn.translate(0, torsoY + y, 0.162);
        parts.push(btn);
      }
    }
  }

  // arms baked in place for the static bodies (bar guests) — built unscaled
  // so the single final scale below applies to the whole body
  if (opts.arms === "rest" || opts.arms === "drink") {
    for (const sd of [-1, 1]) {
      const arm = buildCrewArm(look, 1, opts.arms === "drink" && sd === 1 ? -1.45 : 0);
      if (opts.arms === "drink" && sd === 1) {
        arm.rotateX(-0.25);
      }
      arm.rotateZ(sd * 0.06);
      arm.translate(sd * 0.25 * b, torsoY + 0.39, 0);
      parts.push(arm);
    }
  }

  const merged = mergeGeometries(parts)!;
  merged.scale(s, s, s);
  return merged;
}

/* ------------------------------------------------------------------ */
/* arms                                                                */
/* ------------------------------------------------------------------ */

/** One arm from a shoulder pivot at the origin, hanging down -y. */
export function buildCrewArm(look: CrewLook, s: number, elbow = 0): BufferGeometry {
  const b = look.build;
  const rolled = look.rolled ?? false;
  const skin = SKIN(look);
  const upper = tint(new CapsuleGeometry(0.054 * b, 0.17, 4, 10), look.shirt);
  upper.translate(0, -0.12, 0);
  const parts: BufferGeometry[] = [upper];

  const lower: BufferGeometry[] = [];
  if (rolled) {
    const cuff = tint(new CylinderGeometry(0.065 * b, 0.058 * b, 0.055, 10), shade(look.shirt, 0.9));
    cuff.translate(0, -0.23, 0);
    lower.push(cuff);
    const fore = tint(new CapsuleGeometry(0.042 * b, 0.14, 4, 10), skin);
    fore.translate(0, -0.35, 0);
    lower.push(fore);
  } else {
    const fore = tint(new CapsuleGeometry(0.046 * b, 0.17, 4, 10), look.shirt);
    fore.translate(0, -0.36, 0);
    lower.push(fore);
    const cuff = tint(new CylinderGeometry(0.044 * b, 0.042 * b, 0.035, 10), shade(look.shirt, 0.9));
    cuff.translate(0, -0.46, 0);
    lower.push(cuff);
  }
  const hand = tint(new SphereGeometry(0.048 * b, 10, 8), skin);
  hand.scale(1, 1.15, 0.78);
  hand.translate(0, -0.525, 0.004);
  lower.push(hand);
  const thumb = tint(new CapsuleGeometry(0.015 * b, 0.035, 3, 6), skin);
  thumb.rotateZ(0.7);
  thumb.rotateX(-0.4);
  thumb.translate(0.03 * b, -0.51, 0.032);
  lower.push(thumb);

  const fore = mergeGeometries(lower)!;
  if (elbow) {
    fore.translate(0, 0.26, 0);
    fore.rotateX(elbow);
    fore.translate(0, -0.26, 0);
  }
  parts.push(fore);

  const merged = mergeGeometries(parts)!;
  merged.scale(s, s, s);
  return merged;
}

/* ------------------------------------------------------------------ */
/* head                                                                */
/* ------------------------------------------------------------------ */

/** skull + hair from a neck-top pivot; the face plane is separate. */
export function buildCrewHead(look: CrewLook, s: number): BufferGeometry {
  const skin = SKIN(look);
  const parts: BufferGeometry[] = [];

  const skull = tint(new SphereGeometry(0.105, 16, 14), skin);
  skull.scale(0.94, 1.05, 0.99);
  skull.translate(0, 0.085, 0.005);
  parts.push(skull);
  for (const sd of [-1, 1]) {
    const ear = tint(new SphereGeometry(0.028, 8, 8), skin);
    ear.scale(0.5, 1, 0.8);
    ear.translate(sd * 0.096, 0.075, 0.012);
    parts.push(ear);
  }

  const hc = look.hairColor;
  if (look.hair === "toque") {
    const hat = look.hatColor ?? CREAM;
    const band = tint(new CylinderGeometry(0.108, 0.112, 0.05, 14), hat);
    band.translate(0, 0.185, 0.005);
    const puff = tint(new SphereGeometry(0.102, 14, 10), hat);
    puff.scale(1.25, 0.85, 1.25);
    puff.translate(0, 0.245, 0.005);
    const rim = tint(new CylinderGeometry(0.104, 0.104, 0.02, 14), shade(hat, 0.9));
    rim.translate(0, 0.158, 0.005);
    parts.push(band, puff, rim);
  } else if (look.hair === "bandana") {
    const cap = tint(new SphereGeometry(0.112, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.55), hc);
    cap.scale(1, 0.85, 1);
    cap.translate(0, 0.1, 0);
    const knot = tint(new SphereGeometry(0.03, 8, 8), hc);
    knot.translate(0, 0.08, -0.1);
    parts.push(cap, knot);
    for (const sd of [-1, 1]) {
      const tail = tint(new BoxGeometry(0.03, 0.1, 0.012), hc);
      tail.rotateX(0.5);
      tail.rotateZ(sd * 0.25);
      tail.translate(sd * 0.022, 0.03, -0.112);
      parts.push(tail);
    }
  } else if (look.hair === "bun") {
    const cap = tint(new SphereGeometry(0.109, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.6), hc);
    cap.scale(1, 0.9, 1);
    cap.translate(0, 0.1, 0);
    const bun = tint(new SphereGeometry(0.052, 10, 8), hc);
    bun.translate(0, 0.145, -0.092);
    parts.push(cap, bun);
  } else if (look.hair === "cap") {
    const dome = tint(new SphereGeometry(0.109, 14, 8, 0, Math.PI * 2, 0, Math.PI * 0.5), hc);
    dome.scale(1.02, 0.75, 1.02);
    dome.translate(0, 0.152, 0.004);
    const brim = tint(new BoxGeometry(0.15, 0.012, 0.075), shade(hc, 0.9));
    brim.rotateX(-0.12);
    brim.translate(0, 0.162, 0.115);
    parts.push(dome, brim);
  } else {
    const cap = tint(new SphereGeometry(0.108, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.62), hc);
    cap.scale(1, 0.92, 1);
    cap.translate(0, 0.1, 0);
    parts.push(cap);
  }

  const merged = mergeGeometries(parts)!;
  merged.scale(s, s, s);
  return merged;
}

/** where the face plane sits relative to the head pivot, unscaled */
export const FACE_OFFSET: [number, number, number] = [0, 0.075, 0.118];
/** shoulder pivots relative to the body origin, unscaled */
export function shoulderPivots(look: CrewLook): [number, number] {
  return [0.25 * look.build, 1.29];
}
