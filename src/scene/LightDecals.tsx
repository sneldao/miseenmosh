import { useEffect, useMemo } from "react";
import {
  AdditiveBlending,
  MeshBasicMaterial,
  NormalBlending,
  PlaneGeometry,
  type BufferGeometry,
} from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { contactShadowTexture, radialGlowTexture, spillTexture } from "./roomtex";
import { SEAT_ANCHORS, TABLE_Y } from "./restaurantLayout";
import { DIVIDERS } from "./DiningDressing";

/**
 * Packet D2 — painted light and contact shade. These decals are deliberately
 * unlit and transparent: the room reads as pooled pendant light and cool wet
 * window spill without paying a real-light shader cost on every material.
 * Transparent geometry cannot pass StaticMerge, so each pool family is one
 * manually merged mesh and one draw.
 */

function flatQuad(
  w: number,
  d: number,
  x: number,
  y: number,
  z: number,
  yaw = 0,
): PlaneGeometry {
  const g = new PlaneGeometry(w, d);
  g.rotateX(-Math.PI / 2);
  if (yaw) g.rotateY(yaw);
  g.translate(x, y, z);
  return g;
}

function merged(parts: PlaneGeometry[]): BufferGeometry {
  const g = mergeGeometries(parts)!;
  for (const p of parts) p.dispose();
  return g;
}

function useDecalMaterial(
  map: ReturnType<typeof radialGlowTexture>,
  options: {
    color: string;
    opacity: number;
    additive?: boolean;
  },
) {
  const material = useMemo(
    () =>
      new MeshBasicMaterial({
        map,
        color: options.color,
        transparent: true,
        opacity: options.opacity,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -2,
        blending: options.additive === false ? NormalBlending : AdditiveBlending,
      }),
    // colour/opacity are constants per material family; spreading options
    // here would rebuild the material every render
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [map],
  );
  useEffect(() => () => material.dispose(), [material]);
  return material;
}

/** Dining-room pools and grounding shade. Coordinates are local to
 *  DiningRoom's shifted group, the same frame the furniture is built in. */
export function DiningLightDecals() {
  const glow = useMemo(() => radialGlowTexture(), []);
  const spill = useMemo(() => spillTexture(), []);
  const shade = useMemo(() => contactShadowTexture(), []);
  useEffect(
    () => () => {
      glow.dispose();
      spill.dispose();
      shade.dispose();
    },
    [glow, spill, shade],
  );

  const tablePoolGeo = useMemo(
    () =>
      merged(
        SEAT_ANCHORS.map(([x, z], i) =>
          flatQuad(0.9, 0.9, x, TABLE_Y[i] + 0.831, z + 0.62),
        ),
      ),
    [],
  );
  const floorPoolGeo = useMemo(
    () =>
      merged(
        SEAT_ANCHORS.map(([x, z]) =>
          flatQuad(2.15, 1.85, x, 0.012, z + 0.62),
        ),
      ),
    [],
  );
  const windowSpillGeo = useMemo(
    () =>
      merged(
        [-4.2, 0, 4.2].map((x) =>
          // the dense end of the spill texture sits at negative z — the wall
          flatQuad(1.7, 2.9, x, 0.014, -9.95),
        ),
      ),
    [],
  );
  const contactGeo = useMemo(() => {
    const parts: PlaneGeometry[] = [];
    for (const [x, z] of SEAT_ANCHORS) {
      // pedestal and chair/guest footprint are separated: the eye needs the
      // pedestal rooted, but the sitter is the mass the light can't reach
      parts.push(flatQuad(1.3, 1.12, x, 0.018, z + 0.62));
      parts.push(flatQuad(0.92, 0.78, x, 0.019, z + 0.04));
    }
    for (const { x, z } of DIVIDERS) parts.push(flatQuad(1.0, 0.9, x, 0.02, z));
    // the back-bar hutch: a long low shade falling forward from its toe line
    parts.push(flatQuad(7.1, 0.72, 0, 0.02, -11.13));
    return merged(parts);
  }, []);

  useEffect(
    () => () => {
      tablePoolGeo.dispose();
      floorPoolGeo.dispose();
      windowSpillGeo.dispose();
      contactGeo.dispose();
    },
    [tablePoolGeo, floorPoolGeo, windowSpillGeo, contactGeo],
  );

  const tablePoolMat = useDecalMaterial(glow, { color: "#ff9f3e", opacity: 0.48 });
  const floorPoolMat = useDecalMaterial(glow, { color: "#ff9f4c", opacity: 0.27 });
  const windowSpillMat = useDecalMaterial(spill, { color: "#7895bd", opacity: 0.34 });
  const contactMat = useDecalMaterial(shade, { color: "#080604", opacity: 0.42, additive: false });

  return (
    <group name="dining-light-decals">
      {/* light first, shade after it: contact shade remains a shadow inside
          the pool instead of being lifted back out by additive colour */}
      <mesh geometry={tablePoolGeo} material={tablePoolMat} renderOrder={2} />
      <mesh geometry={floorPoolGeo} material={floorPoolMat} renderOrder={2} />
      <mesh geometry={windowSpillGeo} material={windowSpillMat} renderOrder={2} />
      <mesh geometry={contactGeo} material={contactMat} renderOrder={3} />
    </group>
  );
}

/** Kitchen-side painted pools only. The fitted key already reaches every
 *  counter and most equipment here — inspection against the D1 captures showed
 *  honest cast shadows under the wash-up, range, crates and station benches —
 *  so Packet D2 deliberately does NOT double-darken the kitchen floor with
 *  contact blobs. The dining room is the place the key camera cannot cover. */
export function KitchenLightDecals() {
  const glow = useMemo(() => radialGlowTexture(), []);
  const spill = useMemo(() => spillTexture(), []);
  useEffect(
    () => () => {
      glow.dispose();
      spill.dispose();
    },
    [glow, spill],
  );

  const passPoolGeo = useMemo(
    () => merged([flatQuad(3.7, 0.86, -0.7, 1.154, 1.15)]),
    [],
  );
  const lineGlowGeo = useMemo(
    () => merged([flatQuad(5.6, 1.65, 0, 0.012, -0.62)]),
    [],
  );
  const hatchSpillGeo = useMemo(
    () => merged([flatQuad(7.4, 1.15, 0, 0.014, -4.18)]),
    [],
  );
  useEffect(
    () => () => {
      passPoolGeo.dispose();
      lineGlowGeo.dispose();
      hatchSpillGeo.dispose();
    },
    [passPoolGeo, lineGlowGeo, hatchSpillGeo],
  );

  const passPoolMat = useDecalMaterial(glow, { color: "#ffad58", opacity: 0.28 });
  const lineGlowMat = useDecalMaterial(glow, { color: "#ff9b45", opacity: 0.22 });
  const hatchSpillMat = useDecalMaterial(spill, { color: "#6f8eb5", opacity: 0.18 });

  return (
    <group name="kitchen-light-decals">
      <mesh geometry={passPoolGeo} material={passPoolMat} renderOrder={2} />
      <mesh geometry={lineGlowGeo} material={lineGlowMat} renderOrder={2} />
      <mesh geometry={hatchSpillGeo} material={hatchSpillMat} renderOrder={2} />
    </group>
  );
}
