import { useEffect, useMemo } from "react";
import { LIVING_PASS } from "./livingPass";
import { ROOM_DIVIDERS } from "./restaurantLayout";
import { planterPair } from "./SupperRoom";
import { BufferAttribute, BufferGeometry, Color, ConeGeometry, CylinderGeometry } from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import {
  buildCrewHead,
  buildCrewMass,
  crewClothMat,
  crewFaceMat,
  facePlaneGeo,
  type CrewLook,
} from "./crewkit";

/**
 * The dining row's furniture — Batch 1 of docs/backdrop-kit-brief.md:
 * two planter screens and two standing guests between the tables. The seated
 * five read as busts over the sill; these give the plane in front of them
 * furniture silhouettes and a vertical rhythm, so the row reads as a room.
 *
 * The standing pair used to be capsule pins with ball heads — dead centre in
 * the play frame, the most-forward bodies after the cooks, and the first thing
 * the eye found when it doubted the room. They are now paper-cast suited
 * figures from the same kit as the brigade (crewkit.ts): shaped jacket, lapels
 * and shirt front, printed face card, and — for the teal one — a coupe in his
 * raised hand.
 *
 * Everything is merged into three geometries (furniture, bodies, face cards)
 * so the whole dressing costs three draws. Placement rule from the brief:
 * nothing sits on a guest's click ray (tested from the pass camera) and
 * nothing enters the waiter lane at z −8.7.
 */

const SCALE = 1.12;

function part(
  geo: BufferGeometry,
  color: string,
  at: [number, number, number],
  rot?: [number, number, number],
): BufferGeometry {
  const g = geo.clone();
  if (rot) {
    if (rot[0]) g.rotateX(rot[0]);
    if (rot[1]) g.rotateY(rot[1]);
    if (rot[2]) g.rotateZ(rot[2]);
  }
  g.translate(at[0], at[1], at[2]);
  const c = new Color(color);
  const n = g.attributes.position.count;
  const arr = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    arr[i * 3] = c.r;
    arr[i * 3 + 1] = c.g;
    arr[i * 3 + 2] = c.b;
  }
  g.setAttribute("color", new BufferAttribute(arr, 3));
  return g;
}

const PANEL = "#efe6d2";
const TRIM = "#caa050";
const BASE = "#2a2018";
const POT = "#a65a3a";
const LEAF_A = "#3f6b4a";
const LEAF_B = "#57854f";

/** planters between the table columns; z −5.6-ish, in front of the seats.
 *  Living Pass: the front aisle runs at z −5.94 — the planters step back
 *  behind it so the route stays clear. */
export const DIVIDERS: { x: number; z: number }[] = LIVING_PASS
  ? ROOM_DIVIDERS
  : [
      { x: -2.95, z: -5.7 },
      { x: 1.55, z: -5.62 },
    ];

const LEAVES = [0.35, -0.25, 0.6, -0.5, 0.12, -0.62];

function furnitureGeometry(): BufferGeometry {
  // LP dresses the same divider centres as bespoke fluted planters —
  // identical footprint, no column-and-cone silhouettes
  if (LIVING_PASS) return planterPair(ROOM_DIVIDERS);
  const parts: BufferGeometry[] = [];
  for (const { x, z } of DIVIDERS) {
    const at = (y: number): [number, number, number] => [x, y, z];
    parts.push(part(new CylinderGeometry(0.34, 0.38, 0.1, 4), BASE, at(0.05), [0, Math.PI / 4, 0]));
    parts.push(part(new CylinderGeometry(0.36, 0.36, 0.72, 8), PANEL, at(0.46)));
    parts.push(part(new CylinderGeometry(0.365, 0.365, 0.05, 8), TRIM, at(0.805)));
    parts.push(part(new CylinderGeometry(0.12, 0.09, 0.16, 10), POT, at(0.9)));
    LEAVES.forEach((tilt, i) => {
      const color = i % 2 ? LEAF_B : LEAF_A;
      parts.push(
        part(
          new ConeGeometry(0.05, 0.34, 6),
          color,
          [x + Math.cos(i * 1.05 + 0.4) * 0.05, 1.14, z + Math.sin(i * 1.05 + 0.4) * 0.05],
          [tilt * 0.5, i * 1.05, tilt * 0.6],
        ),
      );
    });
  }
  return mergeGeometries(parts)!;
}

interface StandingGuest {
  x: number;
  z: number;
  rot: number;
  /** head turned off the body's axis, so the pair are not two posts */
  headYaw: number;
  coat: string;
  trouser: string;
  hair: CrewLook["hair"];
  hairColor: string;
  drink: boolean;
  face: number;
  height: number;
  build: number;
}

const STANDING: StandingGuest[] = [
  // the teal suit with the coupe — half turned toward his companion.
  // Living Pass keeps him clear of the front aisle, deeper toward his table
  {
    x: LIVING_PASS ? -5.5 : -2.35, z: LIVING_PASS ? -8.5 : -6.2, rot: LIVING_PASS ? 1.13 : 0.5, headYaw: -0.32,
    coat: "#33505f", trouser: "#26282b", hair: "crop", hairColor: "#241a18",
    drink: true, face: 6, height: 1.70, build: 1.0,
  },
  // the maroon suit, standing off and watching the room
  {
    x: LIVING_PASS ? 5.6 : 3.62, z: LIVING_PASS ? -8.5 : -6.3, rot: LIVING_PASS ? -1.15 : -0.5, headYaw: 0.38,
    coat: "#6e2f3a", trouser: "#241f1c", hair: "bun", hairColor: "#4a3424",
    drink: false, face: 3, height: 1.66, build: 1.05,
  },
];

function peopleGeometry(): { bodies: BufferGeometry; faces: BufferGeometry } {
  const bodies: BufferGeometry[] = [];
  const faces: BufferGeometry[] = [];
  for (const g of STANDING) {
    const look: CrewLook = {
      height: g.height, build: g.build, shirt: g.coat, trouser: g.trouser,
      hair: g.hair, hairColor: g.hairColor, cut: "suit", face: g.face,
    };
    const s = g.height / 1.72;
    const headPivot = 1.46 * s;
    const parts: BufferGeometry[] = [
      buildCrewMass(look, { arms: g.drink ? "drink" : "rest" }),
    ];

    // the head is neck-local geometry: yaw it around the neck axis, THEN
    // lift to neck height — the old translate-rotate-translate cancelled
    // the lift and left the head on the floor
    const headGeo = buildCrewHead(look, s);
    headGeo.rotateY(g.headYaw);
    headGeo.translate(0, headPivot, 0);
    parts.push(headGeo);

    if (g.drink) {
      // a coupe riding the raised hand (the drink arm is baked +x)
      const hx = 0.265 * s;
      const hz = 0.33 * s;
      parts.push(part(new ConeGeometry(0.052, 0.075, 10, 1, true), "#e9e7da", [hx, 1.13 * s, hz], [Math.PI, 0, 0]));
      parts.push(part(new CylinderGeometry(0.006, 0.006, 0.09, 6), "#e9e7da", [hx, 1.075 * s, hz]));
      parts.push(part(new CylinderGeometry(0.028, 0.032, 0.008, 10), "#e9e7da", [hx, 1.03 * s, hz]));
    }

    const face = facePlaneGeo(g.face);
    face.translate(0, headPivot + 0.075 * s, 0.118 * s);
    face.rotateY(g.headYaw);

    for (const p of parts) {
      p.scale(SCALE, SCALE, SCALE);
      p.rotateY(g.rot);
      p.translate(g.x, 0, g.z);
      bodies.push(p);
    }
    face.scale(SCALE, SCALE, SCALE);
    face.rotateY(g.rot);
    face.translate(g.x, 0, g.z);
    faces.push(face);
  }
  return { bodies: mergeGeometries(bodies)!, faces: mergeGeometries(faces)! };
}

export default function DiningDressing() {
  const furniture = useMemo(() => furnitureGeometry(), []);
  const people = useMemo(() => peopleGeometry(), []);
  const cloth = crewClothMat();
  const face = crewFaceMat();
  useEffect(
    () => () => {
      furniture.dispose();
      people.bodies.dispose();
      people.faces.dispose();
    },
    [furniture, people],
  );
  return (
    <group name="dining-dressing">
      <mesh geometry={furniture}>
        <meshStandardMaterial vertexColors roughness={0.75} metalness={0.05} />
      </mesh>
      <mesh geometry={people.bodies} material={cloth} />
      <mesh geometry={people.faces} material={face} />
    </group>
  );
}
