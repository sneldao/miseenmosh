import { Suspense, useLayoutEffect, useMemo, useRef } from "react";
import {
  Box3,
  CanvasTexture,
  CapsuleGeometry,
  Color,
  ExtrudeGeometry,
  Group,
  InstancedMesh,
  LatheGeometry,
  Matrix4,
  Mesh,
  MeshStandardMaterial,
  Quaternion,
  Euler,
  RepeatWrapping,
  Shape,
  ShapeGeometry,
  SRGBColorSpace,
  Vector3,
  Vector2,
} from "three";
import { useGLTF } from "@react-three/drei";
import { INK, VERMILION } from "./artDirection";
import { LIVING_PASS, SIGNATURE_SERVICE } from "./livingPass";
import { type DishCondition, conditionFromCooking } from "../game/culinary";
import StaticMerge from "./StaticMerge";
import PropBoundary from "./PropBoundary";
import { modelUrl } from "./modelUrl";

export interface FoodModelProps {
  dish: string;
  quality?: number; // presentation evidence only — the game rules change next step
  sauce?: "saved" | "split" | null;
  finish?: "classic" | "herb"; // supported Wellington revision, future state wiring
  condition?: DishCondition; // canonical assessment — drives defects when present
  scale?: number;
  /** withhold the sauce decal entirely (a live/pending sauce has no final
   *  look yet) — keeps the condition honest instead of a guessed smooth */
  suppressSauce?: boolean;
}

const FISH_PINK = "#e8a0a0";
const MEAT_PINK = "#c97878";
const PASTRY = "#d9a04a";
const PASTRY_PALE = "#e2bd7d";
const PASTRY_DARK = "#7d5226";
const LEAF = "#4a7a3a";
const CREAM_FOOD = "#efe0b8";
const GRAVY = "#6a4526";
const BERRY = "#8a2a3a";

/** Deterministic scatter: no random(), the same plate every frame. */
const det = (i: number, k: number) => {
  const v = Math.sin(i * 12.9898 + k * 78.233) * 43758.5453;
  return v - Math.floor(v);
};

function fishShape(len: number, tall: number) {
  const s = new Shape();
  s.moveTo(-len, 0);
  s.quadraticCurveTo(-len * 0.5, tall, 0, tall * 0.85);
  s.quadraticCurveTo(len * 0.7, tall * 0.6, len, tall * 0.25);
  s.lineTo(len * 1.12, tall * 0.55); // tail top
  s.lineTo(len * 1.02, 0); // tail notch
  s.lineTo(len * 1.12, -tall * 0.4); // tail bottom
  s.lineTo(len, -tall * 0.1);
  s.quadraticCurveTo(len * 0.5, -tall * 0.55, 0, -tall * 0.6);
  s.quadraticCurveTo(-len * 0.6, -tall * 0.5, -len, 0);
  return s;
}

function loafShape(len: number, tall: number) {
  const s = new Shape();
  s.moveTo(-len, 0);
  s.lineTo(len, 0);
  s.quadraticCurveTo(len * 1.02, tall * 0.5, len * 0.92, tall * 0.8);
  s.quadraticCurveTo(len * 0.4, tall, 0, tall);
  s.quadraticCurveTo(-len * 0.4, tall, -len * 0.92, tall * 0.8);
  s.quadraticCurveTo(-len * 1.02, tall * 0.5, -len, 0);
  return s;
}

function inkLoop(r: number, y: number, tube = 0.006) {
  return (
    <mesh position={[0, y, 0]} rotation={[Math.PI / 2, 0, 0]}>
      <torusGeometry args={[r, tube, 6, 28]} />
      <meshStandardMaterial color={INK} roughness={0.85} />
    </mesh>
  );
}

/** where the sauce sits on the plate: in front of the food, inside the rim —
 *  shared with PlateCorrection so the whisk lands in the pool */
export const SAUCE_CENTRE = [0.08, 0.3] as const;
/** Saved sauce forms one pool; split sauce separates into pools and oil beads.
 *  Pale lemon for scallop, herb sauce for mullet, gravy for Wellington and lamb. */
function Sauce({
  mode,
  color = GRAVY,
}: {
  mode: "saved" | "split";
  color?: string;
}) {
  if (mode === "saved") {
    if (SIGNATURE_SERVICE) {
      // Packet J: a hand-poured jus — a tapered arc with a caramel edge and
      // one directional highlight running with the pour
      return (
        <group>
          {[0, 1, 2, 3, 4].map((i) => {
            const t = i / 4;
            const a = 0.4 + t * 1.9;
            return (
              <mesh
                key={i}
                position={[
                  SAUCE_CENTRE[0] - 0.05 + Math.cos(a) * 0.13,
                  0.004,
                  SAUCE_CENTRE[1] + Math.sin(a) * 0.075,
                ]}
                scale={[1 + t * 0.5, 0.1, 0.5 + t * 0.35]}
              >
                <sphereGeometry args={[0.055, 14, 8]} />
                <meshStandardMaterial color={color} roughness={0.38} />
              </mesh>
            );
          })}
          {/* caramel rim where the arc thins to a stroke */}
          {[0, 1, 2].map((i) => {
            const a = 0.4 + (i / 2) * 1.9;
            return (
              <mesh
                key={i}
                position={[
                  SAUCE_CENTRE[0] - 0.05 + Math.cos(a) * 0.165,
                  0.0035,
                  SAUCE_CENTRE[1] + Math.sin(a) * 0.1,
                ]}
                scale={[1, 0.35, 0.45]}
                rotation={[0, -a, 0]}
              >
                <sphereGeometry args={[0.016, 8, 6]} />
                <meshStandardMaterial color="#9a5c1e" roughness={0.5} />
              </mesh>
            );
          })}
          {/* the sheen a smooth jus throws — one directional streak */}
          <mesh
            position={[SAUCE_CENTRE[0] + 0.02, 0.011, SAUCE_CENTRE[1] + 0.04]}
            rotation={[0, -0.7, 0]}
            scale={[1, 0.15, 0.18]}
          >
            <sphereGeometry args={[0.045, 10, 6]} />
            <meshStandardMaterial color="#e8c98a" roughness={0.15} metalness={0.1} />
          </mesh>
        </group>
      );
    }
    return (
      <mesh
        position={[SAUCE_CENTRE[0], 0.004, SAUCE_CENTRE[1]]}
        scale={[1, 0.1, 0.45]}
      >
        <sphereGeometry args={[0.16, 18, 10]} />
        <meshStandardMaterial color={color} roughness={0.45} />
      </mesh>
    );
  }
  if (SIGNATURE_SERVICE) {
    // Packet J: broken sauce — dull separated patches ringed by amber beads
    return (
      <group>
        {[0, 1].map((i) => (
          <mesh
            key={i}
            position={[
              SAUCE_CENTRE[0] + (i === 0 ? -0.08 : 0.08),
              0.004,
              SAUCE_CENTRE[1] + (i === 0 ? -0.02 : 0.02),
            ]}
            scale={[1.15, 0.09, 0.65]}
          >
            <sphereGeometry args={[0.07, 14, 8]} />
            <meshStandardMaterial color={color} roughness={0.62} />
          </mesh>
        ))}
        {/* dull broken film between the pools */}
        {[0, 1, 2].map((i) => (
          <mesh
            key={`p${i}`}
            position={[
              SAUCE_CENTRE[0] - 0.05 + i * 0.05,
              0.0025,
              SAUCE_CENTRE[1] + (i % 2 ? -0.055 : 0.05),
            ]}
            scale={[1.4, 0.25, 0.9]}
          >
            <sphereGeometry args={[0.03, 10, 6]} />
            <meshStandardMaterial color={color} roughness={0.85} />
          </mesh>
        ))}
        {/* separated fat beads beading amber at the edges */}
        {[0.3, 1.2, 1.9, 2.8, 3.6, 4.4, 5.2, 5.9].map((a, i) => (
          <mesh
            key={i}
            position={[
              SAUCE_CENTRE[0] + Math.cos(a) * (0.13 + (i % 2) * 0.02),
              0.012,
              SAUCE_CENTRE[1] + Math.sin(a) * 0.07,
            ]}
          >
            <sphereGeometry args={[0.011 + (i % 3) * 0.003, 8, 6]} />
            <meshStandardMaterial color="#e8a832" roughness={0.18} metalness={0.15} />
          </mesh>
        ))}
      </group>
    );
  }
  return (
    <group>
      {[0, 1].map((i) => (
        <mesh
          key={i}
          position={[
            SAUCE_CENTRE[0] + (i === 0 ? -0.08 : 0.08),
            0.004,
            SAUCE_CENTRE[1] + (i === 0 ? -0.02 : 0.02),
          ]}
          scale={[1, 0.11, 0.6]}
        >
          <sphereGeometry args={[0.07, 14, 8]} />
          <meshStandardMaterial color={color} roughness={0.5} />
        </mesh>
      ))}
      {[0.45, 1.9, 3.1, 4.7].map((a, i) => (
        <mesh
          key={i}
          position={[
            SAUCE_CENTRE[0] + Math.cos(a) * 0.135,
            0.012,
            SAUCE_CENTRE[1] + Math.sin(a) * 0.06,
          ]}
        >
          <sphereGeometry args={[0.012, 8, 6]} />
          <meshStandardMaterial
            color="#c99a4a"
            roughness={0.2}
            metalness={0.15}
          />
        </mesh>
      ))}
    </group>
  );
}

const SAUCE_COLOR: Record<string, string> = {
  "Scallop, one": "#e8d9a0",
  "Red mullet, crying": "#7b8a4a",
};

function wellingtonSection() {
  // rounded cross-section: X = width across the loaf, Y = height
  const s = new Shape();
  s.moveTo(-0.14, 0.02);
  s.lineTo(0.14, 0.02);
  s.quadraticCurveTo(0.18, 0.08, 0.15, 0.17);
  s.quadraticCurveTo(0.08, 0.25, 0, 0.25);
  s.quadraticCurveTo(-0.08, 0.25, -0.15, 0.17);
  s.quadraticCurveTo(-0.18, 0.08, -0.14, 0.02);
  return s;
}

/** sparse carved ink strokes on near-white — a multiply-style crust map that
 *  marks pastry without blackening it */
let hatchTex: CanvasTexture | null = null;
function hatchTexture(): CanvasTexture {
  if (hatchTex) return hatchTex;
  const c = document.createElement("canvas");
  c.width = c.height = 64;
  const g = c.getContext("2d")!;
  g.fillStyle = "#ffffff";
  g.fillRect(0, 0, 64, 64);
  g.strokeStyle = "rgba(48,44,43,0.16)";
  g.lineWidth = 1.5;
  [
    [8, 12, 24, 8],
    [30, 20, 50, 14],
    [12, 34, 30, 40],
    [40, 44, 56, 38],
    [6, 52, 22, 58],
  ].forEach(([x1, y1, x2, y2]) => {
    g.beginPath();
    g.moveTo(x1, y1);
    g.lineTo(x2, y2);
    g.stroke();
  });
  const t = new CanvasTexture(c);
  t.wrapS = t.wrapT = RepeatWrapping;
  t.colorSpace = SRGBColorSpace;
  hatchTex = t;
  return t;
}

/** an elliptical cap in the YZ plane (a cut face, normal +X) */
function Cap({
  radii,
  y,
  color,
  x = 0,
}: {
  radii: [number, number];
  y: number;
  color: string;
  x?: number;
}) {
  return (
    <group position={[x, y, 0]} rotation={[0, Math.PI / 2, 0]}>
      <mesh scale={[radii[0], radii[1], 1]}>
        <circleGeometry args={[1, 24]} />
        <meshStandardMaterial color={color} roughness={0.7} side={2} />
      </mesh>
    </group>
  );
}

function Wellington({
  finish,
  technique,
}: {
  finish: "classic" | "herb";
  technique: DishCondition["technique"];
}) {
  const { loaf, strip, slice } = useMemo(() => {
    const section = wellingtonSection();
    const loaf = new ExtrudeGeometry(section, {
      depth: 0.4,
      bevelEnabled: true,
      bevelThickness: 0.015,
      bevelSize: 0.015,
      bevelSegments: 3,
    });
    loaf.rotateY(Math.PI / 2); // length along X, width along Z, Y stays food height
    loaf.translate(-0.22, 0, 0);
    // a strip that rides the dome: the section's top arc, given thin thickness
    const stripShape = new Shape();
    stripShape.moveTo(-0.15, 0.155);
    stripShape.quadraticCurveTo(-0.08, 0.235, 0, 0.235);
    stripShape.quadraticCurveTo(0.08, 0.235, 0.15, 0.155);
    stripShape.lineTo(0.15, 0.17);
    stripShape.quadraticCurveTo(0.08, 0.25, 0, 0.25);
    stripShape.quadraticCurveTo(-0.08, 0.25, -0.15, 0.17);
    const strip = new ExtrudeGeometry(stripShape, {
      depth: 0.03,
      bevelEnabled: false,
    });
    strip.rotateY(Math.PI / 2);
    const slice = new ExtrudeGeometry(section, {
      depth: 0.045,
      bevelEnabled: false,
    });
    slice.rotateY(Math.PI / 2);
    return { loaf, strip, slice };
  }, []);
  useLayoutEffect(
    () => () => {
      loaf.dispose();
      strip.dispose();
      slice.dispose();
    },
    [loaf, strip, slice],
  );
  const crust =
    technique === "under"
      ? PASTRY_PALE
      : technique === "over"
        ? PASTRY_DARK
        : PASTRY;
  const centre =
    technique === "under"
      ? "#a83a30"
      : technique === "over"
        ? "#8a7a68"
        : MEAT_PINK;
  const stripColor =
    technique === "over"
      ? "#5f3d1d"
      : technique === "under"
        ? "#d8b078"
        : "#e8bd6a";
  const duxelles = "#4a3220";
  return (
    <group rotation={[0, -0.45, 0]}>
      <mesh geometry={loaf} castShadow>
        <meshStandardMaterial
          color={crust}
          roughness={0.7}
          map={hatchTexture()}
        />
      </mesh>
      {/* pastry bands following the dome, crossed by a lengthwise seam */}
      {[-0.16, -0.08, 0, 0.08, 0.14].map((x) => (
        <mesh key={x} geometry={strip} position={[x, 0.008, 0]}>
          <meshStandardMaterial color={stripColor} roughness={0.65} />
        </mesh>
      ))}
      <mesh position={[-0.01, 0.253, 0]} rotation={[0, 0, 0]}>
        <boxGeometry args={[0.3, 0.008, 0.022]} />
        <meshStandardMaterial color={stripColor} roughness={0.65} />
      </mesh>
      {/* sliced end at x .20: pastry rim, duxelles ring, meat heart */}
      <group position={[0.202, 0, 0]}>
        <Cap radii={[0.14, 0.11]} y={0.135} color={crust} />
        <Cap radii={[0.11, 0.085]} y={0.135} color={duxelles} x={0.004} />
        <Cap radii={[0.075, 0.06]} y={0.135} color={centre} x={0.008} />
      </group>
      {/* two separately cut slices beside it */}
      {[0, 1].map((i) => (
        <group
          key={i}
          position={[0.26 + i * 0.08, 0, -0.03 + i * 0.07]}
          rotation={[0, 0.15 + i * 0.2, 0]}
        >
          <mesh geometry={slice}>
            <meshStandardMaterial
              color={crust}
              roughness={0.7}
              map={hatchTexture()}
            />
          </mesh>
          <Cap radii={[0.11, 0.085]} y={0.135} color={duxelles} x={0.046} />
          <Cap radii={[0.075, 0.06]} y={0.135} color={centre} x={0.05} />
        </group>
      ))}
      {/* herb finish: thyme and parsley laid on the crust */}
      {finish === "herb" ? (
        <group position={[0, 0.26, 0]}>
          {[0, 1, 2, 3].map((i) => (
            <mesh
              key={i}
              position={[(i - 1.5) * 0.07, 0, (det(i, 7) - 0.5) * 0.1]}
              rotation={[0, det(i, 9) * 3, 0]}
            >
              <boxGeometry args={[0.045, 0.006, 0.018]} />
              <meshStandardMaterial color={LEAF} roughness={0.8} />
            </mesh>
          ))}
          {[-0.05, 0.05].map((z) => (
            <mesh key={z} position={[0.02, -0.01, z]} rotation={[0, 0.5, 0]}>
              <sphereGeometry args={[0.014, 6, 6]} />
              <meshStandardMaterial color="#3d5a2e" roughness={0.85} />
            </mesh>
          ))}
        </group>
      ) : (
        <group position={[-0.16, 0.25, 0.06]}>
          <mesh rotation={[0, 0, Math.PI / 2.4]}>
            <cylinderGeometry args={[0.004, 0.004, 0.12, 5]} />
            <meshStandardMaterial color="#3d5a2e" roughness={0.9} />
          </mesh>
          {[0, 1, 2].map((i) => (
            <mesh key={i} position={[0.02 * i, 0.02 + i * 0.008, 0]}>
              <sphereGeometry args={[0.011, 6, 6]} />
              <meshStandardMaterial color={LEAF} roughness={0.85} />
            </mesh>
          ))}
        </group>
      )}
    </group>
  );
}

function Scallop({ technique }: { technique: DishCondition["technique"] }) {
  // a wedge is cut away so the centre is readable: body + cap share the
  // missing sector, two radial faces close it
  const bodyH = technique === "over" ? 0.07 : 0.1;
  const faceColor =
    technique === "under"
      ? "#cfd8d0"
      : technique === "over"
        ? "#c8b090"
        : "#f5eedd";
  return (
    <group>
      <mesh position={[0, bodyH / 2, 0]} castShadow>
        <cylinderGeometry
          args={[0.13, 0.115, bodyH, 20, 1, false, Math.PI / 4, Math.PI * 1.75]}
        />
        <meshStandardMaterial
          color={
            technique === "under"
              ? "#d8c8b0"
              : technique === "over"
                ? "#b89a78"
                : "#f2e6cf"
          }
          roughness={0.55}
        />
      </mesh>
      <mesh position={[0, bodyH + 0.003, 0]}>
        <cylinderGeometry
          args={[0.1, 0.1, 0.006, 20, 1, false, Math.PI / 4, Math.PI * 1.75]}
        />
        <meshStandardMaterial
          color={
            technique === "under"
              ? "#8a5a2a"
              : technique === "over"
                ? "#6a4520"
                : "#c07a2e"
          }
          roughness={0.5}
        />
      </mesh>
      {/* radial cut faces at the two edges of the missing wedge */}
      {[0, Math.PI / 4].map((a) => (
        <mesh
          key={a}
          position={[0.065 * Math.sin(a), bodyH / 2, 0.065 * Math.cos(a)]}
          rotation={[0, a - Math.PI / 2, 0]}
        >
          <planeGeometry args={[0.13, bodyH]} />
          <meshStandardMaterial
            color={faceColor}
            roughness={0.45}
            side={2}
            transparent={technique === "under"}
            opacity={technique === "under" ? 0.85 : 1}
          />
        </mesh>
      ))}
      {inkLoop(0.13, 0.052)}
      <mesh position={[-0.1, bodyH + 0.02, 0.02]} rotation={[0.3, 0, 0.4]}>
        <boxGeometry args={[0.06, 0.008, 0.025]} />
        <meshStandardMaterial color={LEAF} roughness={0.8} />
      </mesh>
    </group>
  );
}

function RedMullet({ technique }: { technique: DishCondition["technique"] }) {
  const fillet = useMemo(() => {
    const g = new ExtrudeGeometry(fishShape(0.28, 0.09), {
      depth: 0.05,
      bevelEnabled: true,
      bevelThickness: 0.015,
      bevelSize: 0.015,
      bevelSegments: 2,
    });
    g.translate(0, 0.02, -0.025);
    return g;
  }, []);
  useLayoutEffect(() => () => fillet.dispose(), [fillet]);
  return (
    <group>
      <mesh geometry={fillet} castShadow>
        <meshStandardMaterial
          color={
            technique === "under"
              ? "#d8b8b0"
              : technique === "over"
                ? "#9a6a55"
                : FISH_PINK
          }
          roughness={0.55}
        />
      </mesh>
      {/* silvery skin sheen + score marks */}
      {[-1, 0, 1].map((i) => (
        <mesh key={i} position={[i * 0.1, 0.075, 0]} rotation={[0, 0.25, 0]}>
          <boxGeometry args={[0.012, 0.006, 0.1]} />
          <meshStandardMaterial color={INK} roughness={0.8} />
        </mesh>
      ))}
      {/* lemon wedge */}
      <group position={[0.22, 0.02, 0.16]} rotation={[0.2, 0.4, 0]}>
        <mesh>
          <cylinderGeometry
            args={[0.06, 0.06, 0.025, 16, 1, false, 0, Math.PI / 2]}
          />
          <meshStandardMaterial color="#f0d95a" roughness={0.6} />
        </mesh>
        <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, 0.013, 0]}>
          <torusGeometry args={[0.055, 0.008, 6, 12, Math.PI / 2]} />
          <meshStandardMaterial color="#e8e0a8" roughness={0.7} />
        </mesh>
      </group>
    </group>
  );
}

function Risotto({ technique }: { technique: DishCondition["technique"] }) {
  const grains = useRef<InstancedMesh>(null);
  const grainGeo = useMemo(() => new CapsuleGeometry(0.008, 0.025, 3, 5), []);
  useLayoutEffect(() => () => grainGeo.dispose(), [grainGeo]);
  const count = 18;
  useLayoutEffect(() => {
    const im = grains.current;
    if (!im) return;
    const m = new Matrix4();
    const q = new Quaternion();
    const e = new Euler();
    const v = new Vector3();
    const one = new Vector3(1, 1, 1);
    for (let i = 0; i < count; i++) {
      v.set(
        (det(i, 1) - 0.5) * 0.3,
        0.05 + det(i, 2) * (technique === "under" ? 0.06 : 0.04),
        (det(i, 3) - 0.5) * 0.3,
      );
      e.set(det(i, 4) * 3, det(i, 5) * 3, det(i, 6) * 3);
      q.setFromEuler(e);
      m.compose(v, q, one);
      im.setMatrixAt(i, m);
    }
    im.instanceMatrix.needsUpdate = true;
  }, [technique]);
  return (
    <group>
      <mesh
        position={[0, 0.03, 0]}
        scale={[
          1,
          technique === "over" ? 0.95 : technique === "under" ? 0.45 : 0.55,
          1,
        ]}
        castShadow
      >
        <sphereGeometry args={[0.2, 18, 12]} />
        <meshStandardMaterial
          color={
            technique === "under"
              ? "#d8c890"
              : technique === "over"
                ? "#e8d09a"
                : "#efe0b0"
          }
          roughness={0.7}
        />
      </mesh>
      {technique === "under" && (
        <mesh position={[0.02, 0.008, 0.04]} scale={[1, 0.08, 1]}>
          <sphereGeometry args={[0.19, 14, 8]} />
          <meshStandardMaterial color="#e8dcae" roughness={0.35} />
        </mesh>
      )}
      <instancedMesh ref={grains} args={[grainGeo, undefined, count]}>
        <meshStandardMaterial
          color={technique === "under" ? "#faf0cc" : "#f5e9c0"}
          roughness={0.65}
        />
      </instancedMesh>
      {/* saffron threads */}
      {[0, 1, 2].map((i) => (
        <mesh
          key={i}
          position={[(det(i, 11) - 0.5) * 0.16, 0.1, (det(i, 13) - 0.5) * 0.16]}
          rotation={[0, det(i, 15) * 3, Math.PI / 2]}
        >
          <cylinderGeometry args={[0.003, 0.003, 0.05, 4]} />
          <meshStandardMaterial color={VERMILION} roughness={0.7} />
        </mesh>
      ))}
    </group>
  );
}

function LambChop({ technique }: { technique: DishCondition["technique"] }) {
  const meat = useMemo(() => {
    let s: Shape;
    if (LIVING_PASS) {
      // an actual cutlet: the irregular teardrop of a trimmed chop — wide
      // at the meat end, sweeping in to the bone side. No bone hole: the
      // bone sits proud beside the face instead
      s = new Shape();
      s.moveTo(0.15, 0.025);
      s.bezierCurveTo(0.09, 0.065, 0.03, 0.15, -0.08, 0.11);
      s.bezierCurveTo(-0.21, 0.07, -0.17, -0.12, -0.045, -0.115);
      s.bezierCurveTo(0.08, -0.116, 0.12, -0.05, 0.15, 0.025);
    } else {
      s = new Shape();
      s.absarc(0, 0, 0.12, 0, Math.PI * 2);
      s.holes.push(new Shape().absarc(0.02, 0.01, 0.035, 0, Math.PI * 2, true));
    }
    const g = new ExtrudeGeometry(s, {
      depth: 0.045,
      bevelEnabled: true,
      bevelThickness: 0.01,
      bevelSize: 0.01,
      bevelSegments: 2,
    });
    g.rotateX(-Math.PI / 2);
    return g;
  }, []);
  useLayoutEffect(() => () => meat.dispose(), [meat]);
  const crust =
    technique === "under"
      ? "#7a3a34"
      : technique === "over"
        ? "#5a3a28"
        : "#8a4a30"; // LP: the charred dark rim of a hard sear
  if (!LIVING_PASS) {
    return (
      <group>
        <mesh geometry={meat} position={[0, 0.02, 0]} castShadow>
          <meshStandardMaterial
            color={
              technique === "under"
                ? "#7a3a34"
                : technique === "over"
                  ? "#8a8278"
                  : "#a86a58"
            }
            roughness={0.7}
          />
        </mesh>
        {/* cut face + bone */}
        <mesh position={[0, 0.052, 0]} scale={[0.8, 1, 0.8]}>
          <cylinderGeometry args={[0.095, 0.095, 0.01, 16]} />
          <meshStandardMaterial color={MEAT_PINK} roughness={0.7} />
        </mesh>
        <mesh position={[0.14, 0.04, 0.02]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.018, 0.018, 0.16, 8]} />
          <meshStandardMaterial color="#efe6d0" roughness={0.7} />
        </mesh>
        <mesh position={[0.21, 0.04, 0.02]}>
          <sphereGeometry args={[0.028, 8, 8]} />
          <meshStandardMaterial color="#efe6d0" roughness={0.7} />
        </mesh>
      </group>
    );
  }
  return (
    <group>
      {/* charred rim — the crust carries the sear, the same silhouette */}
      <mesh geometry={meat} position={[0, 0.02, 0]} castShadow>
        <meshStandardMaterial color={crust} roughness={0.65} />
      </mesh>
      {/* the pink cut face, inset inside the char */}
      <mesh
        geometry={meat}
        position={[0, 0.035, 0]}
        scale={[0.84, 0.92, 0.84]}
      >
        <meshStandardMaterial
          color={
            technique === "under"
              ? "#a86a72"
              : technique === "over"
                ? "#8a7a70"
                : MEAT_PINK
          }
          roughness={0.7}
        />
      </mesh>
      {/* parallel sear hash across the face */}
      {[-0.05, 0, 0.05].map((o) => (
        <mesh key={o} position={[o * 0.5 - 0.03, 0.087, o]} rotation={[0, 0.5, 0]}>
          <boxGeometry args={[0.12 - Math.abs(o) * 0.6, 0.004, 0.012]} />
          <meshStandardMaterial color="#3a2214" roughness={0.8} />
        </mesh>
      ))}
      {/* Packet J: the return pass — a cross-hatch of scorch riding the
          same sear, short of the condition marks at the rim */}
      {SIGNATURE_SERVICE &&
        [-0.04, 0.01, 0.05].map((o) => (
          <mesh key={`j${o}`} position={[o * 0.5 - 0.02, 0.088, -o * 0.8]} rotation={[0, -0.65, 0]}>
            <boxGeometry args={[0.1 - Math.abs(o) * 0.5, 0.003, 0.009]} />
            <meshStandardMaterial color="#241208" roughness={0.9} />
          </mesh>
        ))}
      {SIGNATURE_SERVICE && (
        <mesh position={[0.02, 0.0875, -0.06]} rotation={[0, 0.9, 0]}>
          <boxGeometry args={[0.06, 0.002, 0.05]} />
          <meshStandardMaterial color="#2e1608" roughness={0.95} />
        </mesh>
      )}
      {/* a thyme sprig — stem plus small leaves */}
      <group position={[-0.04, 0.062, -0.14]} rotation={[0, 0.4, 0]}>
        <mesh rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.003, 0.003, 0.11, 5]} />
          <meshStandardMaterial color="#3f5f3a" roughness={0.8} />
        </mesh>
        {[0, 1, 2, 3].map((i) => (
          <mesh key={i} position={[(i - 1.5) * 0.025, 0.004, (i % 2 - 0.5) * 0.012]}>
            <sphereGeometry args={[0.006, 5, 4]} />
            <meshStandardMaterial color="#4c7047" roughness={0.85} />
          </mesh>
        ))}
      </group>
      {/* Packet J: a fresh herb sprig against the sear — brighter than the
          plate's thyme, tucked at the meat end away from condition marks */}
      {SIGNATURE_SERVICE && (
        <group position={[0.03, 0.09, 0.1]} rotation={[0, -0.5, 0]}>
          <mesh rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.0025, 0.0025, 0.07, 5]} />
            <meshStandardMaterial color="#4a7a3f" roughness={0.8} />
          </mesh>
          {[0, 1, 2].map((i) => (
            <mesh key={i} position={[(i - 1) * 0.018, 0.003, (i % 2 - 0.5) * 0.01]}>
              <sphereGeometry args={[0.005, 5, 4]} />
              <meshStandardMaterial color="#6f9a55" roughness={0.8} />
            </mesh>
          ))}
        </group>
      )}
      {/* sides opposite the sauce: carrot batons + golden potato halves */}
      <group position={[-0.18, 0.012, -0.1]}>
        {[0, 1].map((i) => (
          <mesh key={i} position={[i * 0.05, 0.012, i * 0.02 - 0.01]} rotation={[0, 0.2 + i * 0.5, Math.PI / 2]}>
            <capsuleGeometry args={[0.011, 0.07, 3, 6]} />
            <meshStandardMaterial color="#c05e22" roughness={0.7} />
          </mesh>
        ))}
      </group>
      <group position={[-0.16, 0.012, 0.08]}>
        {[0, 1].map((i) => (
          <mesh key={i} position={[i * 0.055, 0.014, 0]} scale={[1, 0.6, 0.85]} rotation={[0, i * 0.9, 0]}>
            <sphereGeometry args={[0.032, 10, 8]} />
            <meshStandardMaterial color="#d9a84a" roughness={0.6} />
          </mesh>
        ))}
      </group>
      {/* the bone, proud off the narrow end */}
      <mesh position={[0.17, 0.045, 0.015]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.016, 0.016, 0.14, 8]} />
        <meshStandardMaterial color="#efe6d0" roughness={0.7} />
      </mesh>
      <mesh position={[0.23, 0.045, 0.015]}>
        <sphereGeometry args={[0.026, 8, 8]} />
        <meshStandardMaterial color="#efe6d0" roughness={0.7} />
      </mesh>
    </group>
  );
}

function Pommes({ technique }: { technique: DishCondition["technique"] }) {
  const swirl = useMemo(() => {
    const pts = [
      new Vector2(0.001, 0),
      new Vector2(0.16, 0.01),
      new Vector2(0.13, 0.05),
      new Vector2(0.09, 0.09),
      new Vector2(0.05, 0.12),
      new Vector2(0.001, 0.14),
    ];
    return new LatheGeometry(pts, 24);
  }, []);
  useLayoutEffect(() => () => swirl.dispose(), [swirl]);
  return (
    <group>
      <mesh
        geometry={swirl}
        scale={technique === "over" ? [0.8, 1.35, 0.8] : [1, 1, 1]}
        castShadow
      >
        <meshStandardMaterial
          color={
            technique === "under"
              ? "#d0bf98"
              : technique === "over"
                ? "#e8d8b0"
                : CREAM_FOOD
          }
          roughness={0.5}
        />
      </mesh>
      {/* undercooked: distinct lumps the masher missed */}
      {technique === "under" &&
        [0, 1, 2, 3, 4, 5].map((i) => {
          const a = det(i, 21) * Math.PI * 2;
          const r = 0.05 + det(i, 23) * 0.07;
          return (
            <mesh
              key={i}
              position={[
                Math.cos(a) * r,
                0.045 + det(i, 25) * 0.06,
                Math.sin(a) * r,
              ]}
            >
              <sphereGeometry args={[0.016 + det(i, 27) * 0.008, 7, 6]} />
              <meshStandardMaterial color="#e0d0a8" roughness={0.8} />
            </mesh>
          );
        })}
      {/* butter well */}
      <mesh position={[0, 0.135, 0]}>
        <cylinderGeometry args={[0.035, 0.04, 0.014, 12]} />
        <meshStandardMaterial color="#e8b93a" roughness={0.35} />
      </mesh>
      {/* spoon ribbon across */}
      <mesh position={[0.08, 0.05, 0.1]} rotation={[0.5, 0.4, 0.9]}>
        <cylinderGeometry args={[0.008, 0.008, 0.16, 6]} />
        <meshStandardMaterial color={INK} metalness={0.5} roughness={0.4} />
      </mesh>
      {inkLoop(0.155, 0.012)}
    </group>
  );
}

function Foie({
  technique,
  collapsed,
}: {
  technique: DishCondition["technique"];
  collapsed: boolean;
}) {
  return (
    <group>
      {[-0.1, 0.11].map((px, i) => (
        <group
          key={i}
          position={[px, 0, i * 0.06 - 0.02]}
          scale={technique === "under" ? [1.1, 0.6, 1.1] : [1, 1, 1]}
        >
          <mesh position={[0, 0.04, 0]} castShadow>
            {/* a collapsed medallion loses a sector — a torn piece sits beside it */}
            <cylinderGeometry
              args={[
                0.095,
                0.095,
                0.08,
                18,
                1,
                false,
                0,
                collapsed && i === 0 ? Math.PI * 1.65 : Math.PI * 2,
              ]}
            />
            <meshStandardMaterial
              color={
                technique === "under"
                  ? "#c8a88a"
                  : technique === "over"
                    ? "#a8886a"
                    : "#d9b99a"
              }
              roughness={0.55}
              side={2}
            />
          </mesh>
          <mesh position={[0, 0.082, 0]}>
            <cylinderGeometry
              args={[
                0.078,
                0.078,
                0.004,
                18,
                1,
                false,
                0,
                collapsed && i === 0 ? Math.PI * 1.65 : Math.PI * 2,
              ]}
            />
            <meshStandardMaterial color="#efd9c0" roughness={0.6} side={2} />
          </mesh>
          {/* overcooked foie dries into crumbles on the surface */}
          {technique === "over" &&
            [0, 1, 2].map((j) => (
              <mesh
                key={j}
                position={[
                  (det(j, 31 + i) - 0.5) * 0.12,
                  0.09,
                  (det(j, 33 + i) - 0.5) * 0.12,
                ]}
              >
                <sphereGeometry args={[0.009, 6, 5]} />
                <meshStandardMaterial color="#8a6a52" roughness={0.9} />
              </mesh>
            ))}
        </group>
      ))}
      {collapsed && (
        <group position={[-0.02, 0, 0.1]}>
          {[0, 1].map((i) => (
            <mesh
              key={i}
              position={[
                det(i, 37) * 0.05,
                0.015 + i * 0.01,
                det(i, 39) * 0.04,
              ]}
            >
              <boxGeometry args={[0.03, 0.025, 0.028]} />
              <meshStandardMaterial color="#d9b99a" roughness={0.7} />
            </mesh>
          ))}
        </group>
      )}
      {/* toast triangle */}
      <mesh position={[0.02, 0.02, 0.16]} rotation={[0, 0.5, 0]}>
        <cylinderGeometry args={[0.1, 0.1, 0.025, 3]} />
        <meshStandardMaterial color="#c8934a" roughness={0.75} />
      </mesh>
      {/* fruit garnish */}
      {[0, 1].map((i) => (
        <mesh key={i} position={[-0.16 + i * 0.05, 0.025, 0.14 + i * 0.03]}>
          <sphereGeometry args={[0.02, 8, 8]} />
          <meshStandardMaterial color={BERRY} roughness={0.4} />
        </mesh>
      ))}
    </group>
  );
}

function Souffle({
  technique,
  collapsed,
}: {
  technique: DishCondition["technique"];
  collapsed: boolean;
}) {
  const ramekin = useMemo(() => {
    const pts = [
      new Vector2(0.001, 0),
      new Vector2(0.11, 0),
      new Vector2(0.115, 0.12),
      new Vector2(0.105, 0.12),
      new Vector2(0.1, 0.02),
      new Vector2(0.001, 0.02),
    ];
    return new LatheGeometry(pts, 24);
  }, []);
  useLayoutEffect(() => () => ramekin.dispose(), [ramekin]);
  return (
    <group>
      <mesh geometry={ramekin} castShadow>
        <meshStandardMaterial color="#f2ead6" roughness={0.7} />
      </mesh>
      {/* ribbed walls */}
      {Array.from({ length: 12 }, (_, i) => (
        <group key={i} rotation={[0, (i * Math.PI) / 6, 0]}>
          <mesh position={[0.112, 0.06, 0]}>
            <boxGeometry args={[0.006, 0.11, 0.006]} />
            <meshStandardMaterial color="#e0d4ba" roughness={0.75} />
          </mesh>
        </group>
      ))}
      {/* the rise: proud dome, or a sad collapse */}
      <mesh
        position={[0, collapsed ? 0.125 : 0.16, 0]}
        scale={[1, collapsed ? 0.3 : 1, 1]}
        castShadow
      >
        <sphereGeometry
          args={[0.105, 16, 12, 0, Math.PI * 2, 0, Math.PI / 2]}
        />
        <meshStandardMaterial
          color={
            collapsed
              ? "#b08a5a"
              : technique === "under"
                ? "#d8c090"
                : technique === "over"
                  ? "#8a5c30"
                  : "#e2b25a"
          }
          roughness={0.6}
        />
      </mesh>
      {collapsed && (
        <mesh position={[0, 0.13, 0]} rotation={[0, 0.5, 0]}>
          <boxGeometry args={[0.05, 0.006, 0.008]} />
          <meshStandardMaterial color={INK} roughness={0.9} />
        </mesh>
      )}
    </group>
  );
}

function Tart({
  technique,
  collapsed,
}: {
  technique: DishCondition["technique"];
  collapsed: boolean;
}) {
  const shell = useMemo(() => {
    const pts = [
      new Vector2(0.001, 0),
      new Vector2(0.13, 0.005),
      new Vector2(0.145, 0.04),
      new Vector2(0.15, 0.055),
    ];
    // a collapsed shell loses a sector outright
    return new LatheGeometry(
      pts,
      28,
      0,
      collapsed ? Math.PI * 1.6 : Math.PI * 2,
    );
  }, [collapsed]);
  useLayoutEffect(() => () => shell.dispose(), [shell]);
  // LatheGeometry sweeps from +Z around +Y — a missing 1.6π..2π sector takes
  // flutes 11..13 with it; crumbs spill into that same gap
  const flutes = collapsed
    ? Array.from({ length: 11 }, (_, i) => i)
    : Array.from({ length: 14 }, (_, i) => i);
  return (
    <group>
      <mesh geometry={shell} castShadow>
        <meshStandardMaterial
          color={
            technique === "under"
              ? "#caa870"
              : technique === "over"
                ? "#8a5c2e"
                : "#caa258"
          }
          roughness={0.7}
          side={2}
        />
      </mesh>
      {/* fluted rim — three flutes go with the missing sector */}
      {flutes.map((i) => {
        const a = (i * Math.PI * 2) / 14;
        return (
          <mesh
            key={i}
            position={[Math.sin(a) * 0.145, 0.055, Math.cos(a) * 0.145]}
          >
            <sphereGeometry args={[0.02, 8, 6]} />
            <meshStandardMaterial
              color={
                technique === "under"
                  ? "#c8a070"
                  : technique === "over"
                    ? "#8a5c2e"
                    : "#d9b268"
              }
              roughness={0.7}
            />
          </mesh>
        );
      })}
      {/* crumbs where the rim gave way */}
      {collapsed &&
        [0, 1, 2].map((i) => {
          const a = Math.PI * (1.68 + i * 0.1);
          return (
            <mesh
              key={i}
              position={[Math.sin(a) * 0.17, 0.008, Math.cos(a) * 0.17]}
            >
              <sphereGeometry args={[0.012 + det(i, 41) * 0.008, 6, 5]} />
              <meshStandardMaterial color="#caa258" roughness={0.85} />
            </mesh>
          );
        })}
      {/* custard: undercooked spills loose over the rim, right sits set */}
      <mesh position={[0, 0.048, 0]}>
        <cylinderGeometry args={[0.125, 0.125, 0.02, 20]} />
        <meshStandardMaterial color="#efd98f" roughness={0.4} />
      </mesh>
      {technique === "under" && (
        <mesh
          position={[0.1, 0.012, 0.08]}
          rotation={[0, 0.7, 0]}
          scale={[1, 0.15, 0.55]}
        >
          <sphereGeometry args={[0.1, 12, 8]} />
          <meshStandardMaterial color="#efd98f" roughness={0.35} />
        </mesh>
      )}
      {/* overcooked: the rim dries and cracks */}
      {technique === "over" &&
        [0, 1, 2].map((i) => {
          const a = (i * Math.PI * 2) / 3 + 0.5;
          return (
            <mesh
              key={i}
              position={[Math.cos(a) * 0.13, 0.058, Math.sin(a) * 0.13]}
              rotation={[0, -a, 0.5]}
            >
              <boxGeometry args={[0.035, 0.004, 0.006]} />
              <meshStandardMaterial color={INK} roughness={0.9} />
            </mesh>
          );
        })}
      {/* berries */}
      {[0, 1, 2, 3, 4].map((i) => {
        const a = (i * Math.PI * 2) / 5 + 0.4;
        const r = i === 0 ? 0 : 0.07;
        return (
          <mesh key={i} position={[Math.cos(a) * r, 0.075, Math.sin(a) * r]}>
            <sphereGeometry args={[0.024, 10, 8]} />
            <meshStandardMaterial
              color={i % 2 ? BERRY : "#3a4a8a"}
              roughness={0.35}
            />
          </mesh>
        );
      })}
    </group>
  );
}

/** Unknown dish: an honest piece of cooked food, not a disguised named dish. */
/** The Trellis-baked Wellington (assets/dishes/bake.mjs — fal nano-banana
 *  reference → Trellis 2 mesh → gltf-transform optimize). One fixed mesh, so
 *  the procedural loaf stays the authority for condition reading: the baked
 *  take carries ideal and near-ideal plates, while clearly under/over plates
 *  fall back to the parametric version whose cut face tells the doneness
 *  story honestly. Tint multiplies can only darken, and the herb finish is a
 *  procedural extra the mesh does not know. */
function BakedWellingtonModel({
  technique,
}: {
  technique: DishCondition["technique"];
}) {
  const { scene } = useGLTF(modelUrl("dishes/wellington-baked.glb"));
  const model = useMemo(() => {
    const m = scene.clone(true);
    m.updateMatrixWorld(true);
    const box = new Box3().setFromObject(m);
    const dims = box.getSize(new Vector3());
    const c = box.getCenter(new Vector3());
    m.position.set(-c.x, -box.min.y, -c.z);
    const tint =
      technique === "over"
        ? new Color("#8a5a30")
        : technique === "under"
          ? new Color("#fff0d8")
          : new Color("#ffffff");
    m.traverse((node) => {
      const mesh = node as Mesh;
      if (!mesh.isMesh) return;
      mesh.userData.staticMerge = false;
      const mat = (mesh.material as MeshStandardMaterial).clone();
      mat.color.copy(tint);
      mat.roughness = Math.min(1, (mat.roughness ?? 0.7) + 0.1);
      mesh.material = mat;
      mesh.castShadow = true;
    });
    const wrap = new Group();
    wrap.add(m);
    wrap.scale.setScalar(0.44 / Math.max(dims.x, dims.z));
    return wrap;
  }, [scene, technique]);
  return <primitive object={model} />;
}

type Tech = DishCondition["technique"];

/** Cooking tone: signatures show under/correct/over as colour and posture,
 *  the same honest axis the house dishes use. */
const cookTone = (t: Tech, under: string, right: string, over: string) =>
  t === "under" ? under : t === "over" ? over : right;

// --- the visiting chefs' signatures --------------------------------------
// One builder per Order Book dish, all primitives and all deterministic.
// They are the exam's own dockets (gold band on the paper), so they must
// read at 22 px from the pass as clearly as the house menu does.

/** Spain — a thick tortilla, cut seam across the top, onion at the edge. */
function Tortilla({ technique }: { technique: Tech }) {
  return (
    <group>
      <mesh position={[0, 0.05, 0]} castShadow>
        <cylinderGeometry args={[0.175, 0.182, 0.1, 26]} />
        <meshStandardMaterial
          color={cookTone(technique, "#f0e0b0", "#dfb970", "#9a6a34")}
          roughness={0.75}
        />
      </mesh>
      <mesh position={[0, 0.101, 0]}>
        <cylinderGeometry args={[0.173, 0.173, 0.004, 26]} />
        <meshStandardMaterial
          color={cookTone(technique, "#f6e8c0", "#e8c67e", "#a8763a")}
          roughness={0.6}
        />
      </mesh>
      <mesh position={[0.015, 0.105, 0]} rotation={[0, 0.6, 0]}>
        <boxGeometry args={[0.27, 0.002, 0.013]} />
        <meshStandardMaterial color={INK} roughness={0.8} />
      </mesh>
      {[0, 1, 2, 3, 4].map((i) => (
        <mesh
          key={i}
          position={[Math.cos(i * 1.7) * 0.165, 0.054, Math.sin(i * 1.7) * 0.165]}
          rotation={[0, i, 0]}
        >
          <boxGeometry args={[0.026, 0.014, 0.014]} />
          <meshStandardMaterial
            color={i % 2 ? "#f2e2b4" : "#e0c07a"}
            roughness={0.8}
          />
        </mesh>
      ))}
      {/* the potato and onion, browned into the top face */}
      {[0, 1, 2, 3, 4, 5].map((i) => (
        <mesh
          key={i}
          position={[
            Math.cos(i * 2.4 + 0.4) * (0.05 + det(i, 7) * 0.1),
            0.104,
            Math.sin(i * 2.4 + 0.4) * (0.05 + det(i, 8) * 0.1),
          ]}
          rotation={[0, det(i, 9) * 3, 0]}
        >
          <boxGeometry args={[0.02, 0.003, 0.014]} />
          <meshStandardMaterial
            color={cookTone(technique, "#e8cf9a", "#c99a56", "#7a5224")}
            roughness={0.7}
          />
        </mesh>
      ))}
    </group>
  );
}

/** Spain — prawns curled in a terracotta cazuela of garlic oil. */
function Gambas({ technique }: { technique: Tech }) {
  const shrimp = cookTone(technique, "#b8b0a6", "#e8865e", "#b4553a");
  const head = cookTone(technique, "#c8a07a", "#d96a4a", "#8a3a28");
  return (
    <group>
      <mesh position={[0, 0.037, 0]} castShadow>
        <cylinderGeometry args={[0.17, 0.148, 0.07, 22]} />
        <meshStandardMaterial color="#a8563a" roughness={0.8} />
      </mesh>
      <mesh position={[0, 0.068, 0]}>
        <cylinderGeometry args={[0.146, 0.146, 0.008, 22]} />
        <meshStandardMaterial
          color={cookTone(technique, "#d8b87a", "#c98a3a", "#8a5a22")}
          roughness={0.25}
        />
      </mesh>
      {[0, 1, 2, 3, 4].map((i) => {
        const a = i * 1.26;
        return (
          <group
            key={i}
            position={[Math.cos(a) * 0.072, 0.078, Math.sin(a) * 0.072]}
            rotation={[0, a, 0]}
          >
            {/* the curl: a wide arc of body, thick enough to read as a prawn */}
            <mesh rotation={[Math.PI / 2, 0.2, 0]}>
              <torusGeometry args={[0.038, 0.017, 7, 12, Math.PI * 1.25]} />
              <meshStandardMaterial color={shrimp} roughness={0.5} />
            </mesh>
            <mesh position={[0.05, 0, 0.012]} rotation={[0, 0, 0.5]}>
              <sphereGeometry args={[0.019, 8, 6]} />
              <meshStandardMaterial color={head} roughness={0.55} />
            </mesh>
            {/* tail fan */}
            <mesh position={[-0.04, 0, -0.01]} rotation={[0, 0, -0.5]}>
              <boxGeometry args={[0.024, 0.006, 0.026]} />
              <meshStandardMaterial color={head} roughness={0.6} />
            </mesh>
          </group>
        );
      })}
      {[0, 1, 2, 3, 4].map((i) => (
        <mesh
          key={i}
          position={[Math.cos(i * 2.1) * 0.115, 0.072, Math.sin(i * 2.1) * 0.115]}
          rotation={[0, i * 2.4, 0.1]}
        >
          <boxGeometry args={[0.034, 0.007, 0.014]} />
          <meshStandardMaterial color="#f2e6c0" roughness={0.6} />
        </mesh>
      ))}
      {[0, 1].map((i) => (
        <mesh
          key={i}
          position={[
            Math.cos(i * 4.2 + 0.8) * 0.1,
            0.074,
            Math.sin(i * 4.2 + 0.8) * 0.1,
          ]}
          rotation={[0, i * 2.7, 0]}
        >
          <cylinderGeometry args={[0.014, 0.014, 0.005, 8]} />
          <meshStandardMaterial color={VERMILION} roughness={0.6} />
        </mesh>
      ))}
    </group>
  );
}

/** Spain — octopus rounds over potato, oil, a dust of pimentón. */
function Pulpo({ technique }: { technique: Tech }) {
  return (
    <group>
      <mesh position={[0, 0.016, 0]} castShadow>
        <cylinderGeometry args={[0.135, 0.13, 0.03, 22]} />
        <meshStandardMaterial color="#f0e2c0" roughness={0.7} />
      </mesh>
      <mesh position={[0, 0.035, 0]} scale={[1, 0.1, 1]}>
        <sphereGeometry args={[0.132, 18, 8]} />
        <meshStandardMaterial color="#c98a3a" roughness={0.3} />
      </mesh>
      {[0, 1, 2].map((i) => {
        const a = -0.7 + i * 0.7;
        return (
          <group
            key={i}
            position={[Math.sin(a) * 0.085, 0.06, Math.cos(a) * 0.085 - 0.01]}
          >
            <mesh castShadow>
              <cylinderGeometry args={[0.054, 0.062, 0.038, 16]} />
              <meshStandardMaterial
                color={cookTone(technique, "#a87a8a", "#8a4456", "#5e2e3c")}
                roughness={0.55}
              />
            </mesh>
            {[0, 1, 2, 3].map((j) => (
              <mesh
                key={j}
                position={[
                  Math.cos(j * 1.55 + a) * 0.036,
                  0.021,
                  Math.sin(j * 1.55 + a) * 0.036,
                ]}
              >
                <sphereGeometry args={[0.007, 6, 6]} />
                <meshStandardMaterial color="#e8c8c0" roughness={0.6} />
              </mesh>
            ))}
          </group>
        );
      })}
      {[0, 1, 2, 3, 4].map((i) => (
        <mesh
          key={i}
          position={[Math.cos(i * 1.9) * 0.115, 0.036, Math.sin(i * 1.9) * 0.115]}
        >
          <boxGeometry args={[0.012, 0.002, 0.009]} />
          <meshStandardMaterial color="#8a2a1e" roughness={0.8} />
        </mesh>
      ))}
    </group>
  );
}

/** France — a whole sole in brown butter, parsley, lemon. */
function Sole({ technique }: { technique: Tech }) {
  const fillet = useMemo(() => {
    const g = new ExtrudeGeometry(fishShape(0.31, 0.12), {
      depth: 0.05,
      bevelEnabled: true,
      bevelThickness: 0.014,
      bevelSize: 0.014,
      bevelSegments: 2,
    });
    g.translate(0, 0.02, -0.03);
    return g;
  }, []);
  useLayoutEffect(() => () => fillet.dispose(), [fillet]);
  return (
    <group>
      <mesh geometry={fillet} castShadow>
        <meshStandardMaterial
          color={cookTone(technique, "#f0dcae", "#d9a85e", "#96683a")}
          roughness={0.6}
        />
      </mesh>
      {/* nut-brown butter, pooled flat at the fish's near edge */}
      <mesh position={[-0.04, 0.004, 0.1]} scale={[1.25, 0.05, 0.5]}>
        <sphereGeometry args={[0.1, 14, 8]} />
        <meshStandardMaterial color="#96681f" roughness={0.3} />
      </mesh>
      {[0, 1, 2, 3, 4, 5].map((i) => (
        <mesh
          key={i}
          position={[
            Math.cos(i * 1.6) * 0.09,
            0.088,
            Math.sin(i * 1.6) * 0.06 + 0.02,
          ]}
        >
          <boxGeometry args={[0.014, 0.003, 0.009]} />
          <meshStandardMaterial color="#3f6b3a" roughness={0.8} />
        </mesh>
      ))}
      <group position={[0.3, 0.05, 0.13]} rotation={[0.05, 0.3, 0]}>
        <mesh>
          <cylinderGeometry args={[0.075, 0.075, 0.03, 16, 1, false, 0, Math.PI / 2]} />
          <meshStandardMaterial color="#f2dc4e" roughness={0.5} />
        </mesh>
        <mesh position={[0, 0.016, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.074, 0.006, 5, 16, Math.PI / 2]} />
          <meshStandardMaterial color="#f8ec9a" roughness={0.45} />
        </mesh>
      </group>
    </group>
  );
}

/** France — béarnaise in a warmed ramekin, tarragon still green. */
function Bearnaise({ technique }: { technique: Tech }) {
  const sauce = cookTone(technique, "#e8dcb0", "#efd27a", "#d0a850");
  return (
    <group>
      <mesh position={[0, 0.05, 0]} castShadow>
        <cylinderGeometry args={[0.125, 0.095, 0.1, 20]} />
        <meshStandardMaterial color="#efe6d0" roughness={0.5} />
      </mesh>
      <mesh position={[0, 0.101, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.12, 0.009, 6, 22]} />
        <meshStandardMaterial color="#f2ead8" roughness={0.5} />
      </mesh>
      <mesh position={[0, 0.095, 0]}>
        <cylinderGeometry args={[0.107, 0.107, 0.006, 20]} />
        <meshStandardMaterial color={sauce} roughness={0.18} />
      </mesh>
      {/* a pale ribbon of the emulsion, just turned */}
      <mesh position={[0.01, 0.1, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.062, 0.006, 5, 18, Math.PI * 1.4]} />
        <meshStandardMaterial color="#f8e8b0" roughness={0.2} />
      </mesh>
      {[0, 1, 2, 3, 4].map((i) => (
        <mesh
          key={i}
          position={[
            Math.cos(i * 1.9) * 0.07,
            0.1,
            Math.sin(i * 1.9) * 0.06,
          ]}
          rotation={[0, i, 0]}
        >
          <boxGeometry args={[0.014, 0.002, 0.007]} />
          <meshStandardMaterial color="#3f6b3a" roughness={0.8} />
        </mesh>
      ))}
      <mesh position={[0.07, 0.108, -0.03]} rotation={[0.3, 0.7, 0.4]}>
        <cylinderGeometry args={[0.002, 0.002, 0.055, 4]} />
        <meshStandardMaterial color="#4a7a3a" roughness={0.8} />
      </mesh>
    </group>
  );
}

/** France — a lifted meringue on crème anglaise, caramel threads. */
function IleFlottante({
  technique,
  collapsed,
}: {
  technique: Tech;
  collapsed?: boolean;
}) {
  const meringue = cookTone(technique, "#f6efe0", "#fbf7ea", "#e8dcc0");
  return (
    <group>
      <mesh position={[0, 0.019, 0]} castShadow>
        <cylinderGeometry args={[0.18, 0.16, 0.038, 22]} />
        <meshStandardMaterial color="#f2ead4" roughness={0.4} />
      </mesh>
      <mesh position={[0, 0.04, 0]} scale={[1, 0.06, 1]}>
        <sphereGeometry args={[0.165, 20, 10]} />
        <meshStandardMaterial color="#efe0a8" roughness={0.25} />
      </mesh>
      <group position={[0, collapsed ? 0.048 : 0.088, 0]}>
        <mesh scale={[1, collapsed ? 0.32 : 0.85, 1]} castShadow>
          <sphereGeometry args={[0.095, 18, 12]} />
          <meshStandardMaterial color={meringue} roughness={0.65} />
        </mesh>
        {!collapsed && (
          <mesh position={[0.02, 0.08, 0]} scale={[1, 0.75, 1]}>
            <sphereGeometry args={[0.056, 14, 10]} />
            <meshStandardMaterial color={meringue} roughness={0.65} />
          </mesh>
        )}
      </group>
      {/* spun caramel, resting on the sauce around the meringue */}
      {[0, 1].map((i) => (
        <mesh
          key={i}
          position={[0.005, 0.047, 0]}
          rotation={[Math.PI / 2, 0, i * 1.2]}
        >
          <torusGeometry args={[0.115 - i * 0.02, 0.005, 5, 20, Math.PI * 1.35]} />
          <meshStandardMaterial color="#a86a28" roughness={0.35} />
        </mesh>
      ))}
      {[0, 1, 2].map((i) => (
        <mesh
          key={i}
          position={[Math.cos(i * 2.2) * 0.13, 0.05, Math.sin(i * 2.2) * 0.13]}
        >
          <boxGeometry args={[0.016, 0.009, 0.014]} />
          <meshStandardMaterial color="#b8863a" roughness={0.5} />
        </mesh>
      ))}
    </group>
  );
}

/** West Africa — jollof rice, red grains, peas and plantain. */
function Jollof({ technique }: { technique: Tech }) {
  const grains = useRef<InstancedMesh>(null);
  const grainGeo = useMemo(() => new CapsuleGeometry(0.009, 0.026, 3, 5), []);
  useLayoutEffect(() => () => grainGeo.dispose(), [grainGeo]);
  const count = 26;
  useLayoutEffect(() => {
    const im = grains.current;
    if (!im) return;
    const m = new Matrix4();
    const q = new Quaternion();
    const e = new Euler();
    const v = new Vector3();
    const one = new Vector3(1, 1, 1);
    for (let i = 0; i < count; i++) {
      const a = det(i, 1) * Math.PI * 2;
      const r = 0.03 + det(i, 7) * 0.14;
      v.set(
        Math.cos(a) * r,
        0.05 + det(i, 2) * 0.038,
        Math.sin(a) * r,
      );
      // grains lie across the mound; a few stand, most are strewn flat
      e.set(1.15 + det(i, 4) * 0.9, det(i, 5) * 3, 1.15 + det(i, 6) * 0.9);
      q.setFromEuler(e);
      m.compose(v, q, one);
      im.setMatrixAt(i, m);
    }
    im.instanceMatrix.needsUpdate = true;
  }, [technique]);
  return (
    <group>
      <mesh
        position={[0, 0.03, 0]}
        scale={[1, technique === "over" ? 0.34 : 0.42, 1]}
        castShadow
      >
        <sphereGeometry args={[0.19, 20, 12]} />
        <meshStandardMaterial
          color={cookTone(technique, "#e0a070", "#c8562a", "#8a3a1e")}
          roughness={0.75}
        />
      </mesh>
      <instancedMesh ref={grains} args={[grainGeo, undefined, count]}>
        <meshStandardMaterial
          color={cookTone(technique, "#e8b080", "#e06a32", "#9a4422")}
          roughness={0.7}
        />
      </instancedMesh>
      {[0, 1, 2, 3, 4].map((i) => (
        <mesh
          key={i}
          position={[
            Math.cos(i * 1.9 + 0.4) * (0.07 + det(i, 11) * 0.04),
            0.096,
            Math.sin(i * 1.9 + 0.4) * (0.07 + det(i, 12) * 0.04),
          ]}
        >
          <sphereGeometry args={[0.013, 8, 6]} />
          <meshStandardMaterial color="#4a7a3a" roughness={0.7} />
        </mesh>
      ))}
      {[0, 1].map((i) => (
        <mesh
          key={i}
          position={[
            Math.cos(i * 2.8 + 1.6) * 0.065,
            0.1,
            Math.sin(i * 2.8 + 1.6) * 0.065,
          ]}
        >
          <boxGeometry args={[0.016, 0.011, 0.016]} />
          <meshStandardMaterial color="#e8842a" roughness={0.7} />
        </mesh>
      ))}
      <mesh position={[0.165, 0.02, 0.12]} rotation={[0, 0.7, 0.2]}>
        <cylinderGeometry args={[0.052, 0.052, 0.018, 14]} />
        <meshStandardMaterial color="#d8a03a" roughness={0.6} />
      </mesh>
    </group>
  );
}

/** West Africa — egusi in a clay bowl, a red oil line, fufu alongside. */
function Egusi({ technique }: { technique: Tech }) {
  return (
    <group>
      <mesh position={[0, 0.039, 0]} castShadow>
        <cylinderGeometry args={[0.165, 0.132, 0.078, 20]} />
        <meshStandardMaterial color="#5e3a24" roughness={0.8} />
      </mesh>
      <mesh position={[0, 0.076, 0]}>
        <cylinderGeometry args={[0.143, 0.143, 0.008, 20]} />
        <meshStandardMaterial
          color={cookTone(technique, "#d8c88a", "#c9a83e", "#8a6a24")}
          roughness={0.35}
        />
      </mesh>
      <mesh position={[0, 0.081, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.132, 0.009, 6, 26]} />
        <meshStandardMaterial color="#a8421e" roughness={0.3} />
      </mesh>
      {[0, 1, 2].map((i) => (
        <mesh
          key={i}
          position={[Math.cos(i * 2.2) * 0.065, 0.084, Math.sin(i * 2.2) * 0.055]}
        >
          <boxGeometry args={[0.024, 0.012, 0.018]} />
          <meshStandardMaterial color="#6a3a22" roughness={0.6} />
        </mesh>
      ))}
      {[0, 1, 2].map((i) => (
        <mesh
          key={i}
          position={[Math.cos(i * 2.1 + 1) * 0.1, 0.086, Math.sin(i * 2.1 + 1) * 0.07]}
          rotation={[0, i, 0]}
        >
          <boxGeometry args={[0.034, 0.004, 0.016]} />
          <meshStandardMaterial color="#3a5a2a" roughness={0.8} />
        </mesh>
      ))}
      <mesh position={[-0.18, 0.032, 0.13]} scale={[1, 0.55, 1]}>
        <sphereGeometry args={[0.078, 14, 10]} />
        <meshStandardMaterial color="#f2ecd8" roughness={0.85} />
      </mesh>
    </group>
  );
}

/** West Africa — suya skewers, charred chunks and yaji dust. */
function Suya({ technique }: { technique: Tech }) {
  const meat = cookTone(technique, "#a87a5a", "#6e3a24", "#3a2218");
  return (
    <group>
      {[0, 1].map((k) => (
        <group
          key={k}
          position={[0, 0.034 + k * 0.014, 0]}
          rotation={[0, -0.62 + k * 1.16, 0]}
        >
          <mesh rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.008, 0.008, 0.38, 6]} />
            <meshStandardMaterial color="#c9a878" roughness={0.9} />
          </mesh>
          {[-0.105, 0, 0.105].map((x, i) => (
            <mesh key={i} position={[x, 0, 0]} rotation={[0, i * 0.6, 0]}>
              <boxGeometry args={[0.065, 0.055, 0.058]} />
              <meshStandardMaterial color={meat} roughness={0.7} />
            </mesh>
          ))}
        </group>
      ))}
      {[0, 1, 2, 3, 4, 5].map((i) => (
        <mesh
          key={i}
          position={[
            Math.cos(i * 1.5) * (0.12 + det(i, 13) * 0.05),
            0.009,
            Math.sin(i * 1.5) * (0.09 + det(i, 14) * 0.05),
          ]}
        >
          <sphereGeometry args={[0.007, 6, 6]} />
          <meshStandardMaterial color="#8a3418" roughness={0.8} />
        </mesh>
      ))}
      {[0, 1, 2].map((i) => (
        <mesh
          key={i}
          position={[
            Math.cos(i * 2.3 + 0.6) * 0.135,
            0.012,
            Math.sin(i * 2.3 + 0.6) * 0.11,
          ]}
          rotation={[0.2, i, 0]}
        >
          <boxGeometry args={[0.058, 0.003, 0.014]} />
          <meshStandardMaterial color="#efe8e0" roughness={0.7} />
        </mesh>
      ))}
    </group>
  );
}

/** Japan — three nigiri on slate, laid once. */
function Nigiri({ technique }: { technique: Tech }) {
  const rice = cookTone(technique, "#ddd2b8", "#f6f0dc", "#e0d4b0");
  const fish = ["#e88a6a", "#f0d2ba", "#b04a3a"];
  return (
    <group>
      <mesh position={[0, 0.008, 0]} castShadow>
        <boxGeometry args={[0.34, 0.014, 0.18]} />
        <meshStandardMaterial color="#2b2b30" roughness={0.6} />
      </mesh>
      {[-0.11, 0, 0.11].map((x, i) => (
        <group key={x} position={[x, 0.015, 0]} rotation={[0, (i - 1) * 0.12, 0]}>
          <mesh position={[0, 0.024, 0]} rotation={[0, 0, Math.PI / 2]}>
            <capsuleGeometry args={[0.026, 0.05, 4, 8]} />
            <meshStandardMaterial color={rice} roughness={0.7} />
          </mesh>
          <mesh position={[0, 0.052, 0]} scale={[1, 0.35, 0.8]}>
            <boxGeometry args={[0.095, 0.03, 0.056]} />
            <meshStandardMaterial
              color={cookTone(technique, "#f0d8cc", fish[i], "#8a3a30")}
              roughness={0.45}
            />
          </mesh>
          {i === 1 && (
            <mesh position={[0, 0.054, 0]}>
              <boxGeometry args={[0.026, 0.026, 0.062]} />
              <meshStandardMaterial color="#1d2a22" roughness={0.8} />
            </mesh>
          )}
        </group>
      ))}
      <mesh position={[0.16, 0.02, -0.05]}>
        <sphereGeometry args={[0.014, 8, 8]} />
        <meshStandardMaterial color="#7aa03a" roughness={0.8} />
      </mesh>
      <mesh position={[0.16, 0.018, 0.05]} rotation={[Math.PI / 2, 0, 0.4]}>
        <torusGeometry args={[0.02, 0.006, 5, 10, Math.PI * 1.4]} />
        <meshStandardMaterial color="#e8a8b0" roughness={0.7} />
      </mesh>
    </group>
  );
}

/** Japan — chawanmushi: a trembling custard under shrimp and ginkgo. */
function Chawanmushi({ technique }: { technique: Tech }) {
  return (
    <group>
      <mesh position={[0, 0.05, 0]} castShadow>
        <cylinderGeometry args={[0.1, 0.078, 0.1, 20]} />
        <meshStandardMaterial color="#333844" roughness={0.45} />
      </mesh>
      <mesh position={[0, 0.1, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.098, 0.009, 6, 22]} />
        <meshStandardMaterial color="#454a58" roughness={0.5} />
      </mesh>
      <mesh position={[0, 0.094, 0]}>
        <cylinderGeometry args={[0.092, 0.092, 0.006, 20]} />
        <meshStandardMaterial
          color={cookTone(technique, "#f0e8c8", "#f2e6a8", "#c8b878")}
          roughness={0.2}
        />
      </mesh>
      <mesh position={[-0.02, 0.102, 0]} rotation={[Math.PI / 2, 0, 0.4]}>
        <torusGeometry args={[0.03, 0.009, 6, 12, Math.PI * 1.2]} />
        <meshStandardMaterial color="#e8866a" roughness={0.5} />
      </mesh>
      {[0.035, 0.052].map((x, i) => (
        <mesh key={i} position={[x, 0.102, 0.012 - i * 0.024]}>
          <sphereGeometry args={[0.012, 8, 8]} />
          <meshStandardMaterial color="#d8c06a" roughness={0.6} />
        </mesh>
      ))}
      <mesh position={[0.01, 0.108, -0.034]} rotation={[0.4, 0.8, 0.2]}>
        <boxGeometry args={[0.05, 0.003, 0.018]} />
        <meshStandardMaterial color="#3f7a3a" roughness={0.7} />
      </mesh>
      {technique === "over" &&
        [0, 1, 2].map((i) => (
          <mesh
            key={i}
            position={[Math.cos(i * 2.1) * 0.055, 0.098, Math.sin(i * 2.1) * 0.045]}
          >
            <sphereGeometry args={[0.007, 6, 6]} />
            <meshStandardMaterial color="#b8a878" roughness={0.5} />
          </mesh>
        ))}
    </group>
  );
}

/** Japan — miso black cod, lacquered glaze, ginger and shiso. */
function MisoCod({ technique }: { technique: Tech }) {
  const fillet = useMemo(() => {
    const g = new ExtrudeGeometry(fishShape(0.25, 0.13), {
      depth: 0.06,
      bevelEnabled: true,
      bevelThickness: 0.015,
      bevelSize: 0.015,
      bevelSegments: 2,
    });
    g.translate(0, 0.02, -0.03);
    return g;
  }, []);
  useLayoutEffect(() => () => fillet.dispose(), [fillet]);
  return (
    <group>
      <mesh geometry={fillet} castShadow>
        <meshStandardMaterial
          color={cookTone(technique, "#a87a52", "#6e3c1e", "#2e1a10")}
          roughness={0.35}
          metalness={0.05}
        />
      </mesh>
      {/* glaze, pooled thin at the front edge */}
      <mesh position={[0.04, 0.004, 0.19]} scale={[1, 0.06, 0.4]}>
        <sphereGeometry args={[0.12, 14, 8]} />
        <meshStandardMaterial color="#8a4a1c" roughness={0.25} />
      </mesh>
      {[0, 1].map((i) => (
        <mesh
          key={i}
          position={[-0.2 + i * 0.022, 0.024, 0.1]}
          rotation={[Math.PI / 2, 0, 0.3 + i]}
          scale={1 - i * 0.2}
        >
          <torusGeometry args={[0.024, 0.006, 5, 10, Math.PI * 1.3]} />
          <meshStandardMaterial color="#e8a8b0" roughness={0.7} />
        </mesh>
      ))}
      <mesh position={[0.17, 0.014, -0.11]} rotation={[0, 0.6, 0]}>
        <boxGeometry args={[0.08, 0.003, 0.06]} />
        <meshStandardMaterial color="#3f6b3a" roughness={0.7} />
      </mesh>
      {[0, 1, 2].map((i) => (
        <mesh
          key={i}
          position={[Math.cos(i * 2.4) * 0.09, 0.075, Math.sin(i * 2.4) * 0.05]}
        >
          <sphereGeometry args={[0.0045, 6, 6]} />
          <meshStandardMaterial color="#f0e8d0" roughness={0.6} />
        </mesh>
      ))}
    </group>
  );
}

function Fallback({ quality }: { quality: number }) {
  return (
    <group>
      <mesh position={[0, 0.035, 0]} castShadow>
        <cylinderGeometry args={[0.12, 0.14, 0.07, 14]} />
        <meshStandardMaterial
          color={quality < 45 ? "#8a6a44" : "#b88a52"}
          roughness={0.65}
        />
      </mesh>
      <mesh position={[0.14, 0.006, 0.1]} scale={[1, 0.12, 0.7]}>
        <sphereGeometry args={[0.12, 12, 8]} />
        <meshStandardMaterial color={GRAVY} roughness={0.5} />
      </mesh>
    </group>
  );
}

export default function FoodModel({
  dish,
  quality = 76,
  sauce = null,
  finish = "classic",
  condition,
  scale = 1,
  suppressSauce = false,
}: FoodModelProps): JSX.Element {
  // legacy callers without a condition get a pure, deterministic derivation —
  // quality is already qualityOfCondition's output in the live path, so the
  // resulting fields agree with what the state layer stored
  const eff =
    condition ??
    conditionFromCooking(dish, quality, {
      sauce,
      recipeFinish: finish,
    });
  const technique = eff.technique;
  const sauceState = suppressSauce
    ? null
    : eff.sauce === "none"
      ? null
      : eff.sauce === "split"
        ? ("split" as const)
        : ("saved" as const);
  const proceduralWellington = (
    <Wellington finish={eff.recipeFinish} technique={technique} />
  );
  // the baked mesh carries plates it can portray honestly: a right cook
  // reads as its pink-centred self, and over darkens correctly under the
  // tint. Undercooked (a raw centre the mesh cannot show), collapsed, and
  // the herb finish stay procedural — the cut face must not lie.
  const bakedWellington =
    technique !== "under" &&
    eff.structure !== "collapsed" &&
    eff.recipeFinish !== "herb";
  const body =
    dish === "Beef Wellington" ? (
      bakedWellington ? (
        <PropBoundary fallback={proceduralWellington}>
          <Suspense fallback={proceduralWellington}>
            <BakedWellingtonModel technique={technique} />
          </Suspense>
        </PropBoundary>
      ) : (
        proceduralWellington
      )
    ) : dish === "Scallop, one" ? (
      <Scallop technique={technique} />
    ) : dish === "Red mullet, crying" ? (
      <RedMullet technique={technique} />
    ) : dish === "Risotto (stood up)" ? (
      <Risotto technique={technique} />
    ) : dish === "Lamb sauce (missing)" ? (
      <LambChop technique={technique} />
    ) : dish === "Pommes purée" ? (
      <Pommes technique={technique} />
    ) : dish === "Foie torchon" ? (
      <Foie technique={technique} collapsed={eff.structure === "collapsed"} />
    ) : dish === "Soufflé (weeping)" ? (
      <Souffle
        technique={technique}
        collapsed={eff.structure === "collapsed"}
      />
    ) : dish === "Tart of the day" ? (
      <Tart technique={technique} collapsed={eff.structure === "collapsed"} />
    ) : dish === "Tortilla de patatas" ? (
      <Tortilla technique={technique} />
    ) : dish === "Gambas al ajillo" ? (
      <Gambas technique={technique} />
    ) : dish === "Pulpo a la gallega" ? (
      <Pulpo technique={technique} />
    ) : dish === "Sole meunière" ? (
      <Sole technique={technique} />
    ) : dish === "Sauce béarnaise" ? (
      <Bearnaise technique={technique} />
    ) : dish === "Île flottante" ? (
      <IleFlottante
        technique={technique}
        collapsed={eff.structure === "collapsed"}
      />
    ) : dish === "Jollof rice" ? (
      <Jollof technique={technique} />
    ) : dish === "Egusi" ? (
      <Egusi technique={technique} />
    ) : dish === "Suya skewers" ? (
      <Suya technique={technique} />
    ) : dish === "Omakase nigiri" ? (
      <Nigiri technique={technique} />
    ) : dish === "Chawanmushi" ? (
      <Chawanmushi technique={technique} />
    ) : dish === "Miso black cod" ? (
      <MisoCod technique={technique} />
    ) : (
      <Fallback quality={quality} />
    );
  const hurried = eff.plating === "hurried";
  const bakeKey = `${dish}|${quality}|${sauce ?? "-"}|${finish}|${scale}|${suppressSauce ? "ns" : ""}|${JSON.stringify(eff)}`;
  return (
    <group scale={scale}>
      <StaticMerge key={bakeKey}>
        {/* a hurried plate lands off-centre, slightly turned, and leaves
          three honest smears/crumbs near the rim */}
        <group
          position={hurried ? [0.045, 0, -0.035] : [0, 0, 0]}
          rotation={hurried ? [0, 0.18, 0] : [0, 0, 0]}
        >
          {body}
        </group>
        {sauceState && (
          <Sauce mode={sauceState} color={SAUCE_COLOR[dish] ?? GRAVY} />
        )}
        {hurried &&
          [0, 1, 2].map((i) => {
            const a = det(i, 47) * Math.PI * 2;
            const r = 0.3 + det(i, 49) * 0.1;
            return (
              <mesh
                key={i}
                position={[Math.cos(a) * r, 0.006, Math.sin(a) * r]}
                scale={[1, 0.25, 0.6]}
                rotation={[0, det(i, 51) * 3, 0]}
              >
                <sphereGeometry args={[0.022 + det(i, 53) * 0.01, 8, 6]} />
                <meshStandardMaterial
                  color={i === 2 ? "#d9cba0" : (SAUCE_COLOR[dish] ?? GRAVY)}
                  roughness={0.6}
                />
              </mesh>
            );
          })}
      </StaticMerge>
    </group>
  );
}
