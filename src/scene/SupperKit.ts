import {
  BufferGeometry,
  CatmullRomCurve3,
  Color,
  CylinderGeometry,
  Float32BufferAttribute,
  LatheGeometry,
  MeshStandardMaterial,
  SphereGeometry,
  TubeGeometry,
  Vector2,
  Vector3,
} from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { clothTexture } from "./artDirection";

/** Living Pass supper-club palette — 1930s London: lozenge, oxblood
 *  leather, black walnut, deep petrol and brass under shaded warm ivory.
 *  Vertex tints carry the hand-hewn variation; materials stay flat stock. */
export const SUPPER = {
  ink: "#241d1a",
  skin: "#d8a077",
  skinShade: "#b5764f",
  skinDark: "#9a6248",
  blush: "#c97f63",
  eyeWhite: "#f2e8d8",
  iris: "#3a2a20",
  brow: "#2a1c14",
  lip: "#8c4434",
  lipRed: "#a03028",
  linen: "#efe6d2",
  petrol: "#1f4a4d",
  gold: "#c9a24a",
  brass: "#a8803c",
  copper: "#b06a42",
  walnut: "#3a2417",
  walnutDark: "#241712",
  oxblood: "#5e2226",
  claret: "#6e2430",
  steel: "#b8bcc2",
  goblet: "#2e5d46",
  hairDark: "#241a18",
  auburn: "#4a2c1a",
  chestnut: "#54301c",
  grey: "#b8b0a4",
  leaf: "#3f6b4a",
  leafB: "#57854f",
  amberTip: "#8a6a34",
} as const;

export type V = [number, number, number];

/** Collects vertex-tinted primitives into ONE indexed geometry — every new
 *  face/table/prop is a fixed merge done once in a memo, never per frame. */
export class Kit {
  private parts: BufferGeometry[] = [];

  add(g: BufferGeometry, color: string, at: V = [0, 0, 0], rot: V = [0, 0, 0]) {
    // only pass NEW geometries; supports custom per-vertex AO tints already on g
    g.rotateX(rot[0]);
    g.rotateY(rot[1]);
    g.rotateZ(rot[2]);
    g.translate(...at);
    const c = new Color(color),
      n = g.attributes.position.count,
      a = new Float32Array(n * 3),
      tint = g.getAttribute("color");
    for (let i = 0; i < n; i++) {
      a[i * 3] = c.r * (tint?.getX(i) ?? 1);
      a[i * 3 + 1] = c.g * (tint?.getY(i) ?? 1);
      a[i * 3 + 2] = c.b * (tint?.getZ(i) ?? 1);
    }
    g.setAttribute("color", new Float32BufferAttribute(a, 3));
    this.parts.push(g);
  }

  oval(c: string, p: V, r: V, rot: V = [0, 0, 0], segments = 10) {
    this.add(
      new SphereGeometry(1, segments, Math.max(5, Math.floor(segments * 0.65))).scale(...r),
      c,
      p,
      rot,
    );
  }

  lathe(c: string, p: V, profile: [number, number][], depth = 1, segments = 20) {
    this.add(
      new LatheGeometry(
        profile.map((q) => new Vector2(...q)),
        segments,
      ).scale(1, 1, depth),
      c,
      p,
    );
  }

  cyl(c: string, p: V, r0: number, r1: number, h: number, rot: V = [0, 0, 0], segments = 10) {
    this.add(new CylinderGeometry(r0, r1, h, segments), c, p, rot);
  }

  line(c: string, r: number, points: V[], steps = 8) {
    this.add(
      new TubeGeometry(
        new CatmullRomCurve3(points.map((p) => new Vector3(...p))),
        steps,
        r,
        5,
      ),
      c,
    );
  }

  finish() {
    const out = mergeGeometries(this.parts);
    if (!out) throw Error("invalid supper kit");
    this.parts.forEach((g) => g.dispose());
    return out;
  }
}

/** Paint a per-vertex AO/style tint onto a geometry BEFORE kit.add — add()
 *  multiplies it into the part colour. fn receives position and writes
 *  rgb. */
export function tintGeo(g: BufferGeometry, fn: (x: number, y: number, z: number, i: number) => [number, number, number]) {
  const pos = g.attributes.position;
  const a = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i++) {
    const [r, gg, b] = fn(pos.getX(i), pos.getY(i), pos.getZ(i), i);
    a[i * 3] = r;
    a[i * 3 + 1] = gg;
    a[i * 3 + 2] = b;
  }
  g.setAttribute("color", new Float32BufferAttribute(a, 3));
  return g;
}

/** shared material roles — matte skin/hair and wood, woven linen & coat,
 *  satin brass/steel. Vertex colours do the modelling. */
let skinMat: MeshStandardMaterial | null = null;
let clothMat: MeshStandardMaterial | null = null;
let metalMat: MeshStandardMaterial | null = null;
export function supperSkin(): MeshStandardMaterial {
  return (skinMat ??= new MeshStandardMaterial({ vertexColors: true, roughness: 0.82, metalness: 0.02 }));
}
export function supperCloth(): MeshStandardMaterial {
  return (clothMat ??= new MeshStandardMaterial({ vertexColors: true, map: clothTexture(), roughness: 0.94 }));
}
export function supperMetal(): MeshStandardMaterial {
  return (metalMat ??= new MeshStandardMaterial({ vertexColors: true, metalness: 0.55, roughness: 0.42 }));
}
