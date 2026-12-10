/**
 * The room remembers.
 *
 * One permanent upgrade per visiting-chef night, installed at the review and
 * kept for the rest of the career (career.decor). All four are cumulative and
 * procedural — canvas textures and merged geometry, nothing to download:
 *
 *   Spain   painted azulejo panels flanking the pass window
 *   France  a row of copper pans hung above the flanks of the pass window
 *   W. Africa  a kente cloth hung over the left flank of the back wall
 *   Japan   an indigo noren over the pass-through
 *
 * Everything stays outside the line group: decor belongs to the room, and the
 * line's staging moves independently (see KitchenScene).
 */

import { useEffect, useMemo } from "react";
import {
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
  Color,
  CylinderGeometry,
  DoubleSide,
  TorusGeometry,
} from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { useGame } from "../game/state";
import { COPPER, INK } from "./artDirection";
import { azulejoTexture, kenteTexture, norenTexture } from "./tex";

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

/** Spain — two painted bands on the tiled wall, flanking the arch. The wall
 *  is empty either side of the pass window at every first-person yaw; the
 *  cobalt reads as a deliberate fixture, not more tile. */
function AzulejoPanels() {
  const tex = useMemo(() => azulejoTexture(), []);
  useEffect(() => () => tex.dispose(), [tex]);
  return (
    <group>
      {[-6.35, 6.35].map((x) => (
        <group key={x} position={[x, 2.15, -4.83]}>
          <mesh>
            <boxGeometry args={[2.82, 1.92, 0.03]} />
            <meshStandardMaterial color={INK} roughness={0.85} />
          </mesh>
          <mesh position={[0, 0, 0.018]}>
            <planeGeometry args={[2.7, 1.8]} />
            <meshStandardMaterial map={tex} roughness={0.55} metalness={0.05} />
          </mesh>
        </group>
      ))}
    </group>
  );
}

/** France — a row of copper pans hung above the right flanks of the pass
 *  window: three copper tones and one steel, hung unevenly on their hooks.
 *  One merged geometry, one draw, vertex colours. Sits above the azulejo
 *  band so the two upgrades stack instead of fighting. */
function CopperWall() {
  const geo = useMemo(() => {
    const parts: BufferGeometry[] = [];
    const pans: [number, number, number, string][] = [
      // local x, local y, radius, tone
      [-1.42, 0.02, 0.16, "#b46a3c"],
      [-0.84, -0.02, 0.21, "#c98a52"],
      [-0.24, 0.05, 0.17, "#8f4f2c"],
      [0.38, -0.03, 0.24, "#b46a3c"],
      [1.0, 0.03, 0.18, "#7c8288"],
      [1.58, -0.01, 0.2, "#c98a52"],
    ];
    for (const [x, y, r, colour] of pans) {
      const bowl = tint(new CylinderGeometry(r, r * 0.84, 0.035, 20), colour);
      bowl.rotateX(Math.PI / 2);
      bowl.translate(x, y, 0);
      parts.push(bowl);
      const rim = tint(new TorusGeometry(r, 0.009, 5, 22), colour);
      rim.translate(x, y, 0.018);
      parts.push(rim);
      // handle up to a small iron hook — the pan hangs, it is not mounted flat
      const handle = r * 0.9;
      const stem = tint(new BoxGeometry(0.022, handle, 0.015), "#3d3a36");
      stem.translate(x, y + r + handle / 2, 0.012);
      parts.push(stem);
      const hook = tint(new BoxGeometry(0.016, 0.05, 0.03), "#2b2723");
      hook.translate(x, y + r + handle, 0.02);
      parts.push(hook);
    }
    return mergeGeometries(parts) ?? new BufferGeometry();
  }, []);
  useEffect(() => () => geo.dispose(), [geo]);
  return (
    <group position={[6.15, 3.3, -4.72]}>
      <mesh geometry={geo}>
        <meshStandardMaterial
          vertexColors
          metalness={0.75}
          roughness={0.38}
          side={DoubleSide}
        />
      </mesh>
    </group>
  );
}

/** West Africa — a kente cloth hung over the left flank of the back wall, rod
 *  and hem included; golds, greens and reds against the tile. */
function KenteCloth() {
  const tex = useMemo(() => {
    const t = kenteTexture();
    t.repeat.set(2, 1);
    return t;
  }, []);
  useEffect(() => () => tex.dispose(), [tex]);
  return (
    <group position={[-6.15, 3.16, -4.72]}>
      {/* rod + brackets */}
      <mesh position={[0, 0.62, 0.03]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.022, 0.022, 3.2, 10]} />
        <meshStandardMaterial color="#2a1d28" roughness={0.8} />
      </mesh>
      {[-1.45, 1.45].map((x) => (
        <mesh key={x} position={[x, 0.62, -0.02]}>
          <boxGeometry args={[0.06, 0.1, 0.08]} />
          <meshStandardMaterial color={COPPER} metalness={0.6} roughness={0.4} />
        </mesh>
      ))}
      <mesh position={[0, 0, 0]}>
        <planeGeometry args={[3.0, 1.12]} />
        <meshStandardMaterial map={tex} roughness={0.9} side={DoubleSide} />
      </mesh>
      {/* the folded hem, a strip of its own cloth */}
      <mesh position={[0, -0.62, 0.005]} rotation={[-0.18, 0, 0]}>
        <planeGeometry args={[3.0, 0.16]} />
        <meshStandardMaterial map={tex} roughness={0.9} side={DoubleSide} />
      </mesh>
    </group>
  );
}

/** Japan — a noren over the pass-through, three indigo panels on one rod,
 *  uneven lengths. It frames the room the way a doorway does; the pass shelf
 *  and every plate below stay clear. */
function Noren() {
  const tex = useMemo(() => norenTexture(), []);
  useEffect(() => () => tex.dispose(), [tex]);
  const panels: [number, number][] = [
    // centre x, panel height (uneven, as they hang)
    [-1.47, 0.86],
    [0, 0.78],
    [1.47, 0.92],
  ];
  return (
    <group position={[0, 3.12, -4.75]}>
      <mesh rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.018, 0.018, 4.5, 10]} />
        <meshStandardMaterial color="#2b2723" roughness={0.7} />
      </mesh>
      {panels.map(([x, h]) => (
        <mesh key={x} position={[x, -h / 2 - 0.02, 0.01]}>
          <planeGeometry args={[1.42, h]} />
          <meshStandardMaterial map={tex} roughness={0.92} side={DoubleSide} />
        </mesh>
      ))}
    </group>
  );
}

export default function RoomUpgrades() {
  const decor = useGame((s) => s.career.decor);
  if (!decor || decor.length === 0) return null;
  return (
    <>
      {decor.includes("spanish") && <AzulejoPanels />}
      {decor.includes("french") && <CopperWall />}
      {decor.includes("west-african") && <KenteCloth />}
      {decor.includes("japanese") && <Noren />}
    </>
  );
}
