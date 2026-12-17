import { useEffect, useLayoutEffect, useMemo, useRef } from "react";
import {
  AdditiveBlending,
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
  CanvasTexture,
  CapsuleGeometry,
  Color,
  CylinderGeometry,
  DoubleSide,
  InstancedMesh,
  LatheGeometry,
  MeshBasicMaterial,
  MeshStandardMaterial,
  Object3D,
  PlaneGeometry,
  SRGBColorSpace,
  SphereGeometry,
  Vector2,
} from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { COPPER, MUSTARD } from "./artDirection";

/**
 * The back bar behind the dining row — Batch 1 of docs/backdrop-kit-brief.md,
 * built to the brief's palette because the Meshy/Rodin tooling was not
 * connected when it shipped. Same read target: two shelf lines of bottles in
 * front of a mirror, a hanging glass rack, strip light, two pendants and three
 * fake light pools, so the plum far wall stops reading as a bare field from
 * the pass. Sponsor GLBs can replace individual pieces later (the mounts are
 * plain meshes, so a MeshyProp/RodinProp can stand in at the same coordinates).
 *
 * Coordinates are local to DiningRoom's group (world = local + 0.26 y).
 * The waiter lane is z −8.7 with his drawn rear edge at −9.25; every front
 * face here stays behind −9.29, so nothing reaches him.
 */

const SHELF_A = 1.35;
const SHELF_B = 2.42;
import { ROOM_SHIFT } from "./restaurantLayout";

const SHELF_Z = -9.37;
const SHELF_W = 6.6;
const WALL_Z = -9.44;

/** deterministic 0..1 from two ints — placements must be stable across runs */
const h = (i: number, k = 1) => {
  const v = Math.sin(i * 12.9898 + k * 78.233) * 43758.5453;
  return v - Math.floor(v);
};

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

function lathe(profile: [number, number][], segments = 10): LatheGeometry {
  return new LatheGeometry(profile.map(([x, y]) => new Vector2(x, y)), segments);
}

/** bottle families — silhouette only, the eye reads the outline at 10 m.
 *  Every profile ends on the axis: an open lathe neck seen from above shows
 *  the shelf plank through the hole and reads as a glowing white tip. */
const WINE: [number, number][] = [
  [0, 0], [0.040, 0], [0.043, 0.008], [0.043, 0.19], [0.040, 0.215],
  [0.018, 0.25], [0.015, 0.29], [0.015, 0.315], [0.019, 0.318],
  [0.019, 0.335], [0.012, 0.338], [0, 0.338],
];
const SPIRIT: [number, number][] = [
  [0, 0], [0.045, 0], [0.048, 0.01], [0.048, 0.16], [0.040, 0.19],
  [0.017, 0.21], [0.016, 0.24], [0.020, 0.243], [0.020, 0.26], [0.013, 0.263], [0, 0.263],
];
const WATER: [number, number][] = [
  [0, 0], [0.035, 0], [0.037, 0.006], [0.037, 0.20], [0.030, 0.225],
  [0.014, 0.24], [0.014, 0.285], [0.018, 0.288], [0.018, 0.30], [0.011, 0.302], [0, 0.302],
];
/** wine glass, foot at y 0, open at the rim — hung upside-down in the rack */
const GLASS: [number, number][] = [
  [0, 0], [0.028, 0], [0.028, 0.006], [0.008, 0.014], [0.006, 0.10],
  [0.012, 0.105], [0.034, 0.115], [0.034, 0.175], [0.030, 0.19],
];

/** a real back bar is not one green: burgundy, olive glass, brown, slate */
const WINE_TINTS = ["#2f5b45", "#3d5a35", "#5a4a28", "#46525c", "#6a3a2a", "#384d3a"] as const;
const SPIRIT_TINTS = ["#a3652c", "#8a5a2a", "#b5773a", "#7a4a24"] as const;
const WATER_TINTS = ["#8fa39a", "#a9bab2", "#7f948c"] as const;

type Place = [number, number, number, number, number]; // x y z rotY scale

function shelfRow(from: number, to: number, count: number, y: number): Place[] {
  const out: Place[] = [];
  for (let i = 0; i < count; i++) {
    const x = from + ((to - from) * i) / (count - 1) + (h(i, 5) - 0.5) * 0.02;
    out.push([
      x,
      y + 0.025,
      SHELF_Z + (h(i, 2) - 0.5) * 0.05,
      h(i, 3) * Math.PI * 2,
      0.92 + h(i, 4) * 0.2,
    ]);
  }
  return out;
}

function Bottles({ geometry, colors, places, metalness = 0.06 }: {
  geometry: BufferGeometry;
  /** per-instance tints: one flat colour turned every lit neck into the same
   *  white glint, which reads as a row of candles rather than a bar */
  colors: readonly string[];
  places: Place[];
  metalness?: number;
}) {
  const ref = useRef<InstancedMesh>(null);
  const material = useMemo(
    () => new MeshStandardMaterial({ color: "#ffffff", roughness: 0.75, metalness }),
    [metalness],
  );
  useEffect(() => () => material.dispose(), [material]);
  useLayoutEffect(() => {
    const m = ref.current;
    if (!m) return;
    const d = new Object3D();
    const c = new Color();
    places.forEach(([x, y, z, ry, s], i) => {
      d.position.set(x, y, z);
      d.rotation.set(0, ry, 0);
      d.scale.setScalar(s);
      d.updateMatrix();
      m.setMatrixAt(i, d.matrix);
      m.setColorAt(i, c.set(colors[i % colors.length]));
    });
    m.instanceMatrix.needsUpdate = true;
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
  }, [places, colors]);
  return <instancedMesh ref={ref} args={[geometry, material, places.length]} />;
}

const JARS = (() => {  const body = new CylinderGeometry(0.042, 0.048, 0.15, 10);
  body.translate(0, 0.075, 0);
  const lid = new CylinderGeometry(0.045, 0.045, 0.025, 10);
  lid.translate(0, 0.162, 0);
  return mergeGeometries([body, lid])!;
})();
const JAR_COLORS = ["#4a7a5a", "#a04a30", "#5a7a9a", "#caa050"];
const JAR_PLACES: Place[] = JAR_COLORS.map((_, i) => [
  2.6 + i * 0.14,
  SHELF_A + 0.025,
  SHELF_Z + 0.04,
  h(i, 7) * Math.PI,
  1,
]);

function Jars() {
  const ref = useRef<InstancedMesh>(null);
  useEffect(() => {
    const m = ref.current;
    if (!m) return;
    const c = new Color();
    JAR_COLORS.forEach((hex, i) => m.setColorAt(i, c.set(hex)));
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
  }, []);
  useLayoutEffect(() => {
    const m = ref.current;
    if (!m) return;
    const d = new Object3D();
    JAR_PLACES.forEach(([x, y, z, ry], i) => {
      d.position.set(x, y, z);
      d.rotation.set(0, ry, 0);
      d.scale.setScalar(1);
      d.updateMatrix();
      m.setMatrixAt(i, d.matrix);
    });
    m.instanceMatrix.needsUpdate = true;
  }, []);
  return (
    <instancedMesh ref={ref} args={[JARS, new MeshStandardMaterial({ color: "#ffffff", roughness: 0.45 }), JAR_COLORS.length]} />
  );
}

function Glasses() {
  const ref = useRef<InstancedMesh>(null);
  const RACK_Y = SHELF_B - 0.045;
  const places = useMemo(
    () => Array.from({ length: 6 }, (_, i): Place => [-1.1 + i * 0.44, RACK_Y, SHELF_Z + 0.02, h(i, 9) * 0.4, 1]),
    [RACK_Y],
  );
  const material = useMemo(
    () => new MeshStandardMaterial({ color: "#e9e7da", roughness: 0.28, metalness: 0.05 }),
    [],
  );
  useEffect(() => () => material.dispose(), [material]);
  const geometry = useMemo(() => {
    const g = lathe(GLASS, 10);
    g.rotateX(Math.PI); // hang foot-up, bowl down
    return g;
  }, []);
  useEffect(() => () => geometry.dispose(), [geometry]);
  useLayoutEffect(() => {
    const m = ref.current;
    if (!m) return;
    const d = new Object3D();
    places.forEach(([x, y, z, ry], i) => {
      d.position.set(x, y, z);
      d.rotation.set(0, ry, 0);
      d.scale.setScalar(1);
      d.updateMatrix();
      m.setMatrixAt(i, d.matrix);
    });
    m.instanceMatrix.needsUpdate = true;
  }, [places]);
  return <instancedMesh ref={ref} args={[geometry, material, places.length]} />;
}

function menuTexture(): CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 320;
  const g = c.getContext("2d")!;
  g.fillStyle = "#1e1710";
  g.fillRect(0, 0, 256, 320);
  g.strokeStyle = "#caa050";
  g.lineWidth = 6;
  g.strokeRect(10, 10, 236, 300);
  g.fillStyle = "#efe6d2";
  g.textAlign = "center";
  g.font = "bold 30px Georgia, serif";
  g.fillText("TONIGHT", 128, 64);
  g.font = "22px Georgia, serif";
  g.fillText("WELLINGTON", 128, 122);
  g.fillText("SEABASS", 128, 166);
  g.fillText("LAMB / NO SAUCE", 128, 210);
  g.strokeStyle = "rgba(239,230,210,0.5)";
  g.lineWidth = 2;
  g.beginPath();
  g.moveTo(56, 240);
  g.lineTo(200, 240);
  g.stroke();
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  return t;
}

export default function BackdropBar() {
  const wineGeo = useMemo(() => lathe(WINE), []);
  const spiritGeo = useMemo(() => lathe(SPIRIT), []);
  const waterGeo = useMemo(() => lathe(WATER), []);
  useEffect(
    () => () => {
      wineGeo.dispose();
      spiritGeo.dispose();
      waterGeo.dispose();
    },
    [wineGeo, spiritGeo, waterGeo],
  );

  const winePlaces = useMemo(() => shelfRow(-3.15, 0.55, 18, SHELF_A), []);
  const spiritPlaces = useMemo(() => shelfRow(-3.05, -0.55, 12, SHELF_B), []);
  const waterPlaces = useMemo(() => shelfRow(0.52, 3.0, 12, SHELF_B), []);
  // shelves + copper front rails + strip lights: merged per material
  const shelfGeo = useMemo(() => {
    const a = new BoxGeometry(SHELF_W, 0.05, 0.14);
    a.translate(0, SHELF_A, SHELF_Z);
    const b = new BoxGeometry(SHELF_W, 0.05, 0.14);
    b.translate(0, SHELF_B, SHELF_Z);
    return mergeGeometries([a, b])!;
  }, []);
  const railGeo = useMemo(() => {
    const parts: BufferGeometry[] = [SHELF_A, SHELF_B].map((y) => {
      const r = new CylinderGeometry(0.012, 0.012, SHELF_W, 8);
      r.rotateZ(Math.PI / 2);
      r.translate(0, y + 0.008, SHELF_Z + 0.078);
      return r;
    });
    // the cabinet under shelf A: copper top edge and door dividers, so the
    // lower band reads as joinery rather than another bare wall field.
    // Front faces stop at −9.2975, behind the waiter's drawn rear edge −9.25.
    const top = new BoxGeometry(6.8, 0.02, 0.018);
    top.translate(0, 1.26, -9.305);
    parts.push(top);
    for (const x of [-2.15, -1.1, 0, 1.1, 2.15]) {
      const strip = new BoxGeometry(0.02, 1.12, 0.015);
      strip.translate(x, 0.62, -9.305);
      parts.push(strip);
    }
    return mergeGeometries(parts)!;
  }, []);

  // below shelf A: the hutch base the whole bar sits on
  const cabinetGeo = useMemo(() => {
    const c = new BoxGeometry(6.8, 1.25, 0.24);
    c.translate(0, 0.625, WALL_Z + 0.02);
    return c;
  }, []);

  // bar kit: ice bucket with a leaning bottle, bread basket, bowl stack —
  // the shelf clutter that turns "bottles on a plank" into service
  const barKitGeo = useMemo(() => {
    const parts: BufferGeometry[] = [];
    const TOP = SHELF_A + 0.025;
    const bucket = tint(new CylinderGeometry(0.105, 0.085, 0.17, 14), "#9aa0a4");
    bucket.translate(1.15, TOP + 0.085, SHELF_Z + 0.02);
    const lean = tint(new CylinderGeometry(0.034, 0.034, 0.13, 10), "#5a3a2a");
    lean.rotateZ(0.42);
    lean.translate(1.21, TOP + 0.2, SHELF_Z + 0.02);
    const neck = tint(new CylinderGeometry(0.012, 0.016, 0.05, 8), "#5a3a2a");
    neck.rotateZ(0.42);
    neck.translate(1.245, TOP + 0.285, SHELF_Z + 0.02);
    const basket = tint(new CylinderGeometry(0.112, 0.09, 0.085, 12), "#b98a52");
    basket.translate(1.82, TOP + 0.043, SHELF_Z + 0.02);
    for (const [bx, rot] of [[-0.03, 0.5], [0.028, -0.35]] as const) {
      const loaf = tint(new CapsuleGeometry(0.023, 0.16, 3, 8), "#c9a262");
      loaf.rotateZ(rot);
      loaf.rotateX(Math.PI / 2);
      loaf.translate(1.82 + bx, TOP + 0.075, SHELF_Z + 0.02);
      parts.push(loaf);
    }
    const bowlColors = ["#efe6d2", "#e6dcc6", "#efe6d2"];
    bowlColors.forEach((c, i) => {
      const bowl = tint(new CylinderGeometry(0.075 - i * 0.005, 0.055, 0.02, 12), c);
      bowl.translate(2.3, TOP + 0.01 + i * 0.02, SHELF_Z + 0.02);
      parts.push(bowl);
    });
    parts.push(bucket, lean, neck, basket);
    return mergeGeometries(parts)!;
  }, []);
  const stripGeo = useMemo(() => {
    const parts = [SHELF_A, SHELF_B].map((y) => {
      const s = new BoxGeometry(SHELF_W - 0.2, 0.016, 0.03);
      s.translate(0, y - 0.032, SHELF_Z + 0.075);
      return s;
    });
    return mergeGeometries(parts)!;
  }, []);
  const rackGeo = useMemo(() => {
    const RACK_Y = SHELF_B - 0.045;
    const bar = new CylinderGeometry(0.01, 0.01, 2.5, 8);
    bar.rotateZ(Math.PI / 2);
    bar.translate(0, RACK_Y, SHELF_Z + 0.02);
    const parts: BufferGeometry[] = [bar];
    for (const x of [-1.25, 1.25]) {
      const drop = new BoxGeometry(0.02, 0.09, 0.02);
      drop.translate(x, RACK_Y + 0.045, SHELF_Z + 0.02);
      parts.push(drop);
    }
    return mergeGeometries(parts)!;
  }, []);

  // pot rail above the shelves: the purple band over the bar was bare, and a
  // row of hanging copper is the one silhouette this kitchen already speaks
  const potRailGeo = useMemo(() => {
    const parts: BufferGeometry[] = [];
    const bar = new CylinderGeometry(0.014, 0.014, 5.6, 8);
    bar.rotateZ(Math.PI / 2);
    bar.translate(0, 2.92, WALL_Z + 0.1);
    parts.push(bar);
    const POTS = [
      { x: -2.45, r: 0.17, h: 0.3 },
      { x: -1.02, r: 0.13, h: 0.24 },
      { x: 0.58, r: 0.16, h: 0.28 },
      { x: 2.02, r: 0.12, h: 0.22 },
    ];
    for (const p of POTS) {
      const pan = new CylinderGeometry(p.r, p.r * 0.82, 0.032, 16);
      pan.rotateX(Math.PI / 2);
      pan.translate(p.x, 2.7, WALL_Z + 0.09);
      const stem = new BoxGeometry(0.022, p.h, 0.022);
      stem.translate(p.x, 2.7 + p.r + p.h * 0.4, WALL_Z + 0.09);
      const hook = new CylinderGeometry(0.006, 0.006, 0.09, 5);
      hook.translate(p.x, 2.92 - 0.045, WALL_Z + 0.1);
      parts.push(pan, stem, hook);
    }
    return mergeGeometries(parts)!;
  }, []);

  const mirrorTex = useMemo(() => {
    const c = document.createElement("canvas");
    c.width = 256;
    c.height = 128;
    const g = c.getContext("2d")!;
    g.fillStyle = "#232f38";
    g.fillRect(0, 0, 256, 128);
    // what a mirror would actually hold: the plum wall opposite, warm lamps,
    // one cool sheen — enough to read as depth, not as a black hole
    const plum = g.createRadialGradient(70, 70, 6, 70, 70, 90);
    plum.addColorStop(0, "rgba(94,68,90,0.55)");
    plum.addColorStop(1, "rgba(94,68,90,0)");
    g.fillStyle = plum;
    g.fillRect(0, 0, 256, 128);
    const warm = g.createRadialGradient(150, 52, 4, 150, 52, 60);
    warm.addColorStop(0, "rgba(255,196,128,0.35)");
    warm.addColorStop(1, "rgba(255,196,128,0)");
    g.fillStyle = warm;
    g.fillRect(0, 0, 256, 128);
    const sheen = g.createLinearGradient(0, 128, 256, 0);
    sheen.addColorStop(0.35, "rgba(255,255,255,0)");
    sheen.addColorStop(0.5, "rgba(255,255,255,0.10)");
    sheen.addColorStop(0.65, "rgba(255,255,255,0)");
    g.fillStyle = sheen;
    g.fillRect(0, 0, 256, 128);
    const t = new CanvasTexture(c);
    t.colorSpace = SRGBColorSpace;
    return t;
  }, []);
  useEffect(() => () => mirrorTex.dispose(), [mirrorTex]);
  const pendantGeo = useMemo(() => {
    const parts: BufferGeometry[] = [];
    for (const x of [-2.1, 2.3]) {
      const cord = tint(new CylinderGeometry(0.006, 0.006, 1.6, 6), "#3d3a36");
      cord.translate(x, 3.55, -7.5);
      const bell = tint(new CylinderGeometry(0.045, 0.21, 0.16, 16, 1, true), COPPER);
      bell.translate(x, 2.72, -7.5);
      parts.push(cord, bell);
    }
    return mergeGeometries(parts)!;
  }, []);
  const bulbGeo = useMemo(() => {
    const parts = [-2.1, 2.3].map((x) => {
      const b = new SphereGeometry(0.045, 10, 10);
      b.translate(x, 2.6, -7.5);
      return b;
    });
    return mergeGeometries(parts)!;
  }, []);

  const poolTex = useMemo(() => {
    const c = document.createElement("canvas");
    c.width = c.height = 128;
    const g = c.getContext("2d")!;
    const grd = g.createRadialGradient(64, 64, 4, 64, 64, 64);
    grd.addColorStop(0, "rgba(255,206,140,0.50)");
    grd.addColorStop(0.5, "rgba(255,176,90,0.16)");
    grd.addColorStop(1, "rgba(255,176,90,0)");
    g.fillStyle = grd;
    g.fillRect(0, 0, 128, 128);
    const t = new CanvasTexture(c);
    t.colorSpace = SRGBColorSpace;
    return t;
  }, []);
  useEffect(() => () => poolTex.dispose(), [poolTex]);
  const poolGeo = useMemo(() => {
    const parts = [-2.3, 0.3, 2.4].map((x) => {
      const p = new PlaneGeometry(1.9, 1.5);
      p.translate(x, 1.95, WALL_Z + 0.115);
      return p;
    });
    return mergeGeometries(parts)!;
  }, []);

  const menuTex = useMemo(() => menuTexture(), []);
  useEffect(() => () => menuTex.dispose(), [menuTex]);

  return (
    <group name="backdrop-bar" position={[0, 0, ROOM_SHIFT]}>
      {/* mirror between the shelf lines — the depth the flat wall was missing */}
      <mesh position={[0, 1.95, WALL_Z]}>
        <planeGeometry args={[4.4, 1.9]} />
        <meshStandardMaterial map={mirrorTex} metalness={0.45} roughness={0.3} />
      </mesh>
      <mesh geometry={shelfGeo} position={[0, 0, 0]}>
        <meshStandardMaterial color="#e6d9bd" roughness={0.7} />
      </mesh>
      <mesh geometry={cabinetGeo}>
        <meshStandardMaterial color="#33281f" roughness={0.82} />
      </mesh>
      <mesh geometry={barKitGeo}>
        <meshStandardMaterial vertexColors roughness={0.55} metalness={0.08} />
      </mesh>
      <mesh geometry={railGeo}>
        <meshStandardMaterial color={COPPER} metalness={0.6} roughness={0.35} />
      </mesh>
      <mesh geometry={potRailGeo}>
        <meshStandardMaterial color={COPPER} metalness={0.55} roughness={0.4} />
      </mesh>
      <mesh geometry={stripGeo}>
        <meshStandardMaterial color="#2a2018" emissive="#ffc27a" emissiveIntensity={2.6} />
      </mesh>
      <Bottles geometry={wineGeo} colors={WINE_TINTS} places={winePlaces} />
      <Bottles geometry={spiritGeo} colors={SPIRIT_TINTS} places={spiritPlaces} metalness={0.1} />
      <Bottles geometry={waterGeo} colors={WATER_TINTS} places={waterPlaces} metalness={0.12} />
      <Jars />
      <mesh geometry={rackGeo}>
        <meshStandardMaterial color="#3d3a36" roughness={0.5} metalness={0.4} />
      </mesh>
      <Glasses />
      <mesh geometry={pendantGeo}>
        <meshStandardMaterial vertexColors roughness={0.45} metalness={0.45} side={DoubleSide} />
      </mesh>
      <mesh geometry={bulbGeo}>
        <meshStandardMaterial color="#ffd9a0" emissive="#ffb04a" emissiveIntensity={3.2} />
      </mesh>
      <mesh geometry={poolGeo}>
        <meshBasicMaterial
          map={poolTex}
          transparent
          depthWrite={false}
          blending={AdditiveBlending}
          opacity={0.42}
        />
      </mesh>
      {/* menu board at the right end of the wall, tie to the night's dish */}
      <mesh position={[3.55, 2.15, WALL_Z + 0.02]}>
        <boxGeometry args={[0.56, 0.72, 0.04]} />
        <meshStandardMaterial color={MUSTARD} roughness={0.6} />
      </mesh>
      <mesh position={[3.55, 2.15, WALL_Z + 0.045]}>
        <planeGeometry args={[0.48, 0.64]} />
        <meshStandardMaterial map={menuTex} roughness={0.85} />
      </mesh>
    </group>
  );
}
