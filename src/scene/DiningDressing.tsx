import { useEffect, useMemo } from "react";
import { BufferAttribute, BufferGeometry, CapsuleGeometry, Color, ConeGeometry, CylinderGeometry, SphereGeometry } from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

/**
 * The dining row's furniture — Batch 1 of docs/backdrop-kit-brief.md:
 * two planter screens and two standing guests between the tables. The seated
 * five read as busts over the sill; these give the plane in front of them
 * furniture silhouettes and a vertical rhythm, so the row reads as a room.
 *
 * Everything is merged into two vertex-coloured geometries (furniture, people)
 * so the whole dressing costs two draws. Placement rule from the brief: nothing
 * sits on a guest's click ray (tested from the pass camera) and nothing enters
 * the waiter lane at z −8.7.
 */

const SCALE = 1.12;

function part(
  geo: BufferGeometry,
  color: string,
  at: [number, number, number],
  rot?: [number, number, number],
  scale = 1,
): BufferGeometry {
  const g = geo.clone();
  if (rot) {
    if (rot[0]) g.rotateX(rot[0]);
    if (rot[1]) g.rotateY(rot[1]);
    if (rot[2]) g.rotateZ(rot[2]);
  }
  if (scale !== 1) g.scale(scale, scale, scale);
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

/** planters between the table columns; z −5.6-ish, in front of the seats */
const DIVIDERS: { x: number; z: number }[] = [
  { x: -2.95, z: -5.7 },
  { x: 1.55, z: -5.62 },
];

const LEAVES = [0.35, -0.25, 0.6, -0.5, 0.12, -0.62];

function furnitureGeometry(): BufferGeometry {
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

function guestBody(coat: string, skin: string, hair: string, drink: boolean): BufferGeometry[] {
  const parts: BufferGeometry[] = [
    part(new CapsuleGeometry(0.16, 0.42, 6, 10), coat, [0, 1.02, 0]),
    part(new SphereGeometry(0.21, 10, 8), coat, [0, 1.34, 0], [0, 0, 0]), // shoulders
    part(new CapsuleGeometry(0.042, 0.3, 4, 8), coat, [-0.25, 1.14, 0.02], [0, 0, 0.16]),
    part(new SphereGeometry(0.105, 14, 14), skin, [0, 1.52, 0]),
    part(new SphereGeometry(0.105, 12, 10), hair, [0, 1.545, -0.015], [0.25, 0, 0], 0.98),
  ];
  if (drink) {
    // right arm bent, coupe at chest height
    parts.push(part(new CapsuleGeometry(0.042, 0.26, 4, 8), coat, [0.24, 1.2, 0.16], [-1.0, 0, -0.1]));
    parts.push(part(new SphereGeometry(0.038, 8, 8), skin, [0.24, 1.12, 0.3]));
    parts.push(part(new ConeGeometry(0.05, 0.08, 10, 1, true), "#e9e7da", [0.24, 1.22, 0.33], [Math.PI, 0, 0]));
    parts.push(part(new CylinderGeometry(0.006, 0.006, 0.09, 6), "#e9e7da", [0.24, 1.135, 0.33]));
  } else {
    parts.push(part(new CapsuleGeometry(0.042, 0.3, 4, 8), coat, [0.25, 1.14, 0.02], [0, 0, -0.16]));
  }
  return parts;
}

const STANDING: { x: number; z: number; rot: number; coat: string; skin: string; hair: string; drink: boolean }[] = [
  { x: -2.35, z: -6.2, rot: 0.5, coat: "#33505f", skin: "#cf9d7c", hair: "#241a18", drink: true },
  { x: 3.62, z: -6.3, rot: -0.5, coat: "#6e2f3a", skin: "#c08a62", hair: "#4a3424", drink: false },
];

function peopleGeometry(): BufferGeometry {
  const parts: BufferGeometry[] = [];
  for (const g of STANDING) {
    for (const geo of guestBody(g.coat, g.skin, g.hair, g.drink)) {
      geo.scale(SCALE, SCALE, SCALE);
      geo.rotateY(g.rot);
      geo.translate(g.x, 0, g.z);
      parts.push(geo);
    }
  }
  return mergeGeometries(parts)!;
}

export default function DiningDressing() {
  const furniture = useMemo(() => furnitureGeometry(), []);
  const people = useMemo(() => peopleGeometry(), []);
  useEffect(
    () => () => {
      furniture.dispose();
      people.dispose();
    },
    [furniture, people],
  );
  return (
    <group name="dining-dressing">
      <mesh geometry={furniture}>
        <meshStandardMaterial vertexColors roughness={0.75} metalness={0.05} />
      </mesh>
      <mesh geometry={people}>
        <meshStandardMaterial vertexColors roughness={0.85} metalness={0.05} />
      </mesh>
    </group>
  );
}
