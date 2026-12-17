import { useEffect, useMemo } from "react";
import { MeshStandardMaterial, PlaneGeometry } from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import StaticMerge from "./StaticMerge";
import { INK, PETROL } from "./artDirection";
import { grimeTexture, smokeTexture, splatterTexture, trafficTexture } from "./roomtex";

/**
 * Packet D1 — kitchen trim and wear, Living Pass only.
 *
 *  - skirting boards along the base of every kitchen wall,
 *  - a perimeter soffit/bulkhead band instead of a ceiling: the pan rail
 *    hangs at y 4.42 and the house sign lives at y 5.62, and a full ceiling
 *    at the required ≥5.2 m would swallow the sign from the pass camera
 *    (the sightline to the sign's bottom edge crosses y 5.2 inside the
 *    ceiling's span). The soffit band runs y 4.55–5.05, 0.68 m deep, which
 *    clears both the rail brackets (y ≤ 4.45) and the sign's sightline by
 *    ~9 cm. castShadow is never set, so the key light still reaches the
 *    room,
 *  - wear overlays: grime at the wall bases, heat bloom on the wall above
 *    the pass-through arch (the wall the line cooks against), traffic
 *    lanes worn into the floor along the pass crossing, the runner
 *    corridor and the service-door approach, splatter near the sauce
 *    station. Transparent planes can't pass StaticMerge, so each wear type
 *    is one manually merged geometry — four draws for all of it.
 */

const STONE = "#e0d0aa";

function quad(
  w: number,
  h: number,
  x: number,
  y: number,
  z: number,
  opts: { flat?: boolean; yaw?: number; spin?: boolean } = {},
): PlaneGeometry {
  const g = new PlaneGeometry(w, h);
  if (opts.spin) g.rotateZ(Math.PI / 2);
  if (opts.flat) g.rotateX(-Math.PI / 2);
  if (opts.yaw) g.rotateY(opts.yaw);
  g.translate(x, y, z);
  return g;
}

function merged(parts: PlaneGeometry[]) {
  const g = mergeGeometries(parts)!;
  for (const p of parts) p.dispose();
  return g;
}

export default function KitchenTrim() {
  /* ----- wear overlay geometries: one per texture type ----- */
  const grimeGeo = useMemo(
    () =>
      merged([
        // back wall base, split around the service-door opening
        quad(15.38, 0.5, -2.31, 0.25, -4.845),
        quad(2.88, 0.5, 8.56, 0.25, -4.845),
        // side walls
        quad(14, 0.5, -8.845, 0.25, 0, { yaw: Math.PI / 2 }),
        quad(14, 0.5, 8.845, 0.25, 0, { yaw: -Math.PI / 2 }),
      ]),
    [],
  );
  const smokeGeo = useMemo(
    () =>
      merged([
        // heat bloom rising off the line onto the wall band above the arch
        // — capped below the soffit underside so nothing embeds in it
        quad(3.2, 1.2, 0.6, 3.9, -4.842),
      ]),
    [],
  );
  const trafficGeo = useMemo(
    () =>
      merged([
        // the pass crossing: line to counter and back, all service long
        quad(1.4, 2.9, 0, 0.004, -0.75, { flat: true }),
        // the runner corridor behind the line, out toward the door side
        quad(1.2, 6.0, 2.5, 0.004, -3.3, { flat: true, spin: true }),
        // the door approach: corridor end bending into the service door
        quad(1.1, 2.4, 5.6, 0.004, -3.95, { flat: true, spin: true, yaw: 0.62 }),
        // the wash-up corner shuffle
        quad(1.1, 2.2, -4.6, 0.004, -3.2, { flat: true, spin: true, yaw: -0.3 }),
      ]),
    [],
  );
  const splatterGeo = useMemo(
    () =>
      merged([
        quad(0.7, 0.7, -0.28, 0.004, -1.85, { flat: true, yaw: 0.7 }),
        quad(0.5, 0.5, 0.35, 0.004, -2.1, { flat: true, yaw: 2.4 }),
        quad(0.4, 0.4, 0.05, 0.004, -2.45, { flat: true, yaw: 4.1 }),
      ]),
    [],
  );
  useEffect(
    () => () => {
      grimeGeo.dispose();
      smokeGeo.dispose();
      trafficGeo.dispose();
      splatterGeo.dispose();
    },
    [grimeGeo, smokeGeo, trafficGeo, splatterGeo],
  );

  const grime = useMemo(() => grimeTexture(), []);
  const smoke = useMemo(() => smokeTexture(), []);
  const traffic = useMemo(() => trafficTexture(), []);
  const splatter = useMemo(() => splatterTexture(), []);
  useEffect(
    () => () => {
      grime.dispose();
      smoke.dispose();
      traffic.dispose();
      splatter.dispose();
    },
    [grime, smoke, traffic, splatter],
  );

  const overlayMat = (map: typeof grime) =>
    new MeshStandardMaterial({
      map,
      transparent: true,
      depthWrite: false,
      roughness: 1,
      polygonOffset: true,
      polygonOffsetFactor: -1,
    });
  const mats = useMemo(
    () => ({
      grime: overlayMat(grime),
      smoke: overlayMat(smoke),
      traffic: overlayMat(traffic),
      splatter: overlayMat(splatter),
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [grime, smoke, traffic, splatter],
  );
  useEffect(
    () => () => {
      mats.grime.dispose();
      mats.smoke.dispose();
      mats.traffic.dispose();
      mats.splatter.dispose();
    },
    [mats],
  );

  return (
    <group name="kitchen-trim">
      <StaticMerge>
        {/* skirting: dark ink strip at the base of every wall, nearly flush
            — a few mm proud so it reads as joinery, not a decal */}
        <mesh position={[-2.31, 0.06, -4.842]}>
          <boxGeometry args={[15.38, 0.12, 0.016]} />
          <meshStandardMaterial color={INK} roughness={0.85} />
        </mesh>
        <mesh position={[8.56, 0.06, -4.842]}>
          <boxGeometry args={[2.88, 0.12, 0.016]} />
          <meshStandardMaterial color={INK} roughness={0.85} />
        </mesh>
        {[-1, 1].map((s) => (
          <mesh key={s} position={[s * 8.842, 0.06, 0]} rotation={[0, s * -Math.PI / 2, 0]}>
            <boxGeometry args={[14, 0.12, 0.016]} />
            <meshStandardMaterial color={INK} roughness={0.85} />
          </mesh>
        ))}

        {/* perimeter soffit: a dropped bulkhead band high on the walls with
            a petrol cornice lip — the tall kitchen's ceiling line without
            a ceiling. Back wall first, then both side walls. */}
        <mesh position={[0, 4.8, -4.49]}>
          <boxGeometry args={[20, 0.5, 0.68]} />
          <meshStandardMaterial color={STONE} roughness={0.9} />
        </mesh>
        <mesh position={[0, 4.53, -4.47]}>
          <boxGeometry args={[20, 0.07, 0.74]} />
          <meshStandardMaterial color={PETROL} roughness={0.7} />
        </mesh>
        {[-1, 1].map((s) => (
          <group key={s}>
            <mesh position={[s * 8.51, 4.8, 0]}>
              <boxGeometry args={[0.68, 0.5, 14]} />
              <meshStandardMaterial color={STONE} roughness={0.9} />
            </mesh>
            <mesh position={[s * 8.49, 4.53, 0]}>
              <boxGeometry args={[0.74, 0.07, 14]} />
              <meshStandardMaterial color={PETROL} roughness={0.7} />
            </mesh>
          </group>
        ))}
      </StaticMerge>

      {/* wear overlays — transparent, merged per texture type, four draws */}
      <mesh geometry={grimeGeo} material={mats.grime} renderOrder={2} />
      <mesh geometry={smokeGeo} material={mats.smoke} renderOrder={2} />
      <mesh geometry={trafficGeo} material={mats.traffic} renderOrder={2} />
      <mesh geometry={splatterGeo} material={mats.splatter} renderOrder={2} />
    </group>
  );
}
