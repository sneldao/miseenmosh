import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import {
  AdditiveBlending,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  PlaneGeometry,
} from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import StaticMerge from "./StaticMerge";
import { useGame } from "../game/state";
import { useReducedMotion } from "./artDirection";
import { DINING_FAR_WALL_Z, SEAT_ANCHORS } from "./restaurantLayout";
import {
  headlightSweepTexture,
  menuPrintTexture,
  plasterTexture,
  rainDripsTexture,
  rainGlassTexture,
  reviewPrintTexture,
  staffPrintTexture,
} from "./roomtex";

/**
 * Packet D1 — the dining room shell under the Living Pass: what the room
 * looks like when it used to be grand. Wainscot below the dado, aged plaster
 * above it, three tall rain-glass windows, skirting, cornice, a beamed
 * ceiling, pendant lamps pooling over each table, and the framed evidence
 * of better years — including one conspicuously empty frame.
 *
 * Everything here is LP-only; DiningRoom mounts it behind LIVING_PASS and
 * the frozen build never pays for it. All geometry is static and shared-
 * material inside StaticMerge, so the whole shell costs a handful of draws.
 *
 * Forced decisions, documented:
 *
 *  - The back bar (BackdropBar) occupies x ±3.4 of the far wall, dead in
 *    front of the centre window. Rather than move the bar — the waiter
 *    lane clearances are measured against it — the centre window stands
 *    behind it and reads above the pot rail and between the bottles. A bar
 *    fitted in front of a window is exactly what "grand twenty years ago,
 *    slightly disreputable now" looks like; the flanking windows carry the
 *    rain read. The existing menu board sits proud of the right window
 *    reveal.
 *
 *  - Sconces move from ±4.2 (the window centres) outboard to ±6.2.
 */

const WALL_Z = DINING_FAR_WALL_Z; // wall centre line
const FACE = WALL_Z + 0.15; // front face of the far wall box
const WALL_W = 17;

/** window rhythm — centres per the packet, sized to clear the bar ends */
const WINDOWS = [-4.2, 0, 4.2];
const WIN_W = 1.24;
const WIN_BOT = 1.25;
const WIN_TOP = 3.7;

/* LP venue dressing: the plaster and wood take a per-venue tint so the
 * room still warms as the career progresses — the texture stays neutral. */
export const LP_DRESS = [
  { plaster: "#967f94", wainscot: "#4a372c", floor: "#7a6a5e" },
  { plaster: "#a08a8c", wainscot: "#523b2a", floor: "#8a7160" },
  { plaster: "#b59570", wainscot: "#5e4128", floor: "#9a7a58" },
];

/** deterministic ambience jitter — local to the renderer, never gameplay RNG */
function sweepHash(i: number) {
  const v = Math.sin(i * 12.9898 + 41.73) * 43758.5453;
  return v - Math.floor(v);
}

export default function DiningShell({ venue = 0 }: { venue?: number }) {
  const dress = LP_DRESS[Math.min(2, venue)];
  const reduced = useReducedMotion();

  const plaster = useMemo(() => {
    const t = plasterTexture();
    t.repeat.set(5, 1.5);
    return t;
  }, []);
  const rain = useMemo(() => rainGlassTexture(), []);
  const rainDrips = useMemo(() => rainDripsTexture(), []);
  const sweepTex = useMemo(() => headlightSweepTexture(), []);
  const menuPrint = useMemo(() => menuPrintTexture(), []);
  const reviewPrint = useMemo(() => reviewPrintTexture(), []);
  const staffPrint = useMemo(() => staffPrintTexture(), []);
  useEffect(
    () => () => {
      plaster.dispose();
      rain.dispose();
      rainDrips.dispose();
      sweepTex.dispose();
      menuPrint.dispose();
      reviewPrint.dispose();
      staffPrint.dispose();
    },
    [plaster, rain, rainDrips, sweepTex, menuPrint, reviewPrint, staffPrint],
  );

  // the glass panes of all three windows as ONE geometry+material: a basic
  // material can't pass through StaticMerge, so the merge is manual here —
  // three windows cost one draw, not three
  const glassGeo = useMemo(() => {
    const parts = WINDOWS.map((cx) => {
      const p = new PlaneGeometry(WIN_W - 0.14, WIN_TOP - WIN_BOT - 0.14);
      p.translate(cx, (WIN_BOT + WIN_TOP) / 2, FACE + 0.035);
      return p;
    });
    const g = mergeGeometries(parts)!;
    for (const p of parts) p.dispose();
    return g;
  }, []);
  useEffect(() => () => glassGeo.dispose(), [glassGeo]);

  // the animated rain is a second transparent skin, a few millimetres proud
  // of the baked pane but still behind the mullions — one merged draw
  const dripGeo = useMemo(() => {
    const parts = WINDOWS.map((cx) => {
      const p = new PlaneGeometry(WIN_W - 0.14, WIN_TOP - WIN_BOT - 0.14);
      p.translate(cx, (WIN_BOT + WIN_TOP) / 2, FACE + 0.041);
      return p;
    });
    const g = mergeGeometries(parts)!;
    for (const p of parts) p.dispose();
    return g;
  }, []);
  useEffect(() => () => dripGeo.dispose(), [dripGeo]);

  // the passing headlight is masked to the window panes themselves: one
  // merged ribbon geometry, with the smear travelling through its UVs. This
  // keeps the effect off the plaster, the wainscot, the bar and the waiters.
  const sweepGeo = useMemo(() => {
    const parts = WINDOWS.map((cx) => {
      const p = new PlaneGeometry(WIN_W - 0.16, 0.46);
      p.translate(cx, 1.7, FACE + 0.047);
      // All panes sample one moving light in wall space, not three identical cars.
      const uv = p.getAttribute('uv');
      const positions = p.getAttribute('position');
      for (let i = 0; i < uv.count; i++) uv.setX(i, 0.5 + positions.getX(i) / 4);
      return p;
    });
    const g = mergeGeometries(parts)!;
    for (const p of parts) p.dispose();
    return g;
  }, []);
  useEffect(() => () => sweepGeo.dispose(), [sweepGeo]);

  // backing planes behind the glass, so nothing ever shows through
  const backingGeo = useMemo(() => {
    const parts = WINDOWS.map((cx) => {
      const p = new PlaneGeometry(WIN_W - 0.08, WIN_TOP - WIN_BOT - 0.08);
      p.translate(cx, (WIN_BOT + WIN_TOP) / 2, FACE + 0.012);
      return p;
    });
    const g = mergeGeometries(parts)!;
    for (const p of parts) p.dispose();
    return g;
  }, []);
  useEffect(() => () => backingGeo.dispose(), [backingGeo]);

  // unlit on purpose: the pane IS the light source at night — a standard
  // material in this dim room reads as near-black no matter the emissive,
  // while the authored texture already carries the streetlamp glow, the
  // rain streaks and the dark base in the right proportions
  const glassMat = useMemo(
    () =>
      new MeshBasicMaterial({
        map: rain,
        color: "#c2cfe3",
      }),
    [rain],
  );
  useEffect(() => () => glassMat.dispose(), [glassMat]);

  const dripMat = useMemo(
    () =>
      new MeshBasicMaterial({
        map: rainDrips,
        color: "#d8e8fb",
        transparent: true,
        opacity: 0.38,
        depthWrite: false,
      }),
    [rainDrips],
  );
  useEffect(() => () => dripMat.dispose(), [dripMat]);

  const sweepMat = useMemo(
    () =>
      new MeshBasicMaterial({
        map: sweepTex,
        transparent: true,
        opacity: 0,
        depthWrite: false,
        blending: AdditiveBlending,
      }),
    [sweepTex],
  );
  useEffect(() => () => sweepMat.dispose(), [sweepMat]);

  const sweepMesh = useRef<Mesh>(null);
  const ambientTime = useRef(0);
  const sweepIndex = useRef(0);
  const nextSweepAt = useRef(18 + sweepHash(0) * 6);
  useFrame((_, dt) => {
    const st = useGame.getState();
    if (!reduced && !st.paused) {
      const step = Math.min(dt, 0.05);
      // positive UV drift moves the painted drops down the vertical panes;
      // pause holds the texture exactly where it was, no resume jump
      rainDrips.offset.y = (rainDrips.offset.y + step * 0.034) % 1;
      ambientTime.current += step;
    }
    const mesh = sweepMesh.current;
    if (!mesh) return;
    if (reduced) {
      mesh.visible = false;
      return;
    }
    const SWEEP_SECONDS = 1.8;
    while (nextSweepAt.current + SWEEP_SECONDS < ambientTime.current) {
      sweepIndex.current += 1;
      nextSweepAt.current += 18 + sweepHash(sweepIndex.current) * 12;
    }
    const p = (ambientTime.current - nextSweepAt.current) / SWEEP_SECONDS;
    if (p < 0 || p > 1) {
      mesh.visible = false;
      return;
    }
    // Move the four-metre glow across the full window bank.
    const direction = sweepIndex.current % 2 === 0 ? 1 : -1;
    mesh.visible = true;
    sweepTex.offset.x = direction * (1.75 - 3.5 * p);
    sweepMat.opacity = Math.sin(p * Math.PI) * 0.24;
  });

  return (
    <group name="dining-shell">
      <StaticMerge>
        {/* ---------- the far wall itself: plaster above the dado ----------
            the base wall box stays (DiningRoom FarWall); this skin replaces
            its flat colour with aged plaster. A thin plane, not a second
            wall — 4 mm proud, no z-fight. */}
        <mesh position={[0, 2.95, FACE + 0.004]}>
          <planeGeometry args={[WALL_W, 3.9]} />
          <meshStandardMaterial map={plaster} color={dress.plaster} roughness={0.94} />
        </mesh>

        {/* ---------- wainscot: a dark wood field below the dado ----------
            panel rhythm across the wall: inset panels with trim molding,
            the joinery the room was built with. */}
        <mesh position={[0, 0.575, FACE + 0.006]}>
          <boxGeometry args={[WALL_W, 0.87, 0.012]} />
          <meshStandardMaterial color={dress.wainscot} roughness={0.82} />
        </mesh>
        {/* inset panels: twelve bays, each a recessed centre with a trim
            frame — the trim is two nested rectangles, not a flat print */}
        {Array.from({ length: 12 }, (_, i) => {
          const px = -7.7 + i * 1.4;
          return (
            <group key={i} position={[px, 0.57, FACE + 0.012]}>
              {/* recessed panel centre */}
              <mesh position={[0, 0, 0.001]}>
                <boxGeometry args={[1.06, 0.62, 0.006]} />
                <meshStandardMaterial color={dress.wainscot} roughness={0.9} />
              </mesh>
              {/* trim molding: four rails making the frame */}
              {[
                [0, 0.35, 1.18, 0.06],
                [0, -0.35, 1.18, 0.06],
              ].map(([tx, ty, tw, th], k) => (
                <mesh key={k} position={[tx, ty, 0.008]}>
                  <boxGeometry args={[tw, th, 0.016]} />
                  <meshStandardMaterial color={dress.wainscot} roughness={0.7} />
                </mesh>
              ))}
              {[
                [-0.56, 0],
                [0.56, 0],
              ].map(([tx, ty], k) => (
                <mesh key={`v${k}`} position={[tx, ty, 0.008]}>
                  <boxGeometry args={[0.06, 0.64, 0.016]} />
                  <meshStandardMaterial color={dress.wainscot} roughness={0.7} />
                </mesh>
              ))}
            </group>
          );
        })}
        {/* skirting board at the floor line, slightly proud of the wainscot */}
        <mesh position={[0, 0.07, FACE + 0.016]}>
          <boxGeometry args={[WALL_W, 0.14, 0.02]} />
          <meshStandardMaterial color="#241a14" roughness={0.85} />
        </mesh>
        {/* cornice strip where the wall meets the ceiling */}
        <mesh position={[0, 4.78, FACE + 0.02]}>
          <boxGeometry args={[WALL_W, 0.18, 0.05]} />
          <meshStandardMaterial color="#c9b895" roughness={0.85} />
        </mesh>
        <mesh position={[0, 4.65, FACE + 0.012]}>
          <boxGeometry args={[WALL_W, 0.07, 0.028]} />
          <meshStandardMaterial color="#c9b895" roughness={0.85} />
        </mesh>

        {/* ---------- three tall windows ---------- */}
        {WINDOWS.map((cx) => (
          <group key={cx} position={[cx, 0, 0]}>
            {/* outer architrave molding */}
            {[
              [0, WIN_TOP + 0.045, WIN_W + 0.18, 0.09],
              [0, WIN_BOT - 0.045, WIN_W + 0.18, 0.09],
            ].map(([fx, fy, fw, fh], k) => (
              <mesh key={`h${k}`} position={[fx, fy, FACE + 0.03]}>
                <boxGeometry args={[fw, fh, 0.06]} />
                <meshStandardMaterial color="#d4c6a6" roughness={0.8} />
              </mesh>
            ))}
            {[-1, 1].map((s) => (
              <mesh key={`s${s}`} position={[s * (WIN_W / 2 + 0.045), (WIN_BOT + WIN_TOP) / 2, FACE + 0.03]}>
                <boxGeometry args={[0.09, WIN_TOP - WIN_BOT, 0.06]} />
                <meshStandardMaterial color="#d4c6a6" roughness={0.8} />
              </mesh>
            ))}
            {/* mullions: two vertical bars, one horizontal — painted dark */}
            {[-1, 1].map((s) => (
              <mesh key={`m${s}`} position={[s * (WIN_W - 0.14) / 6, (WIN_BOT + WIN_TOP) / 2, FACE + 0.045]}>
                <boxGeometry args={[0.045, WIN_TOP - WIN_BOT - 0.1, 0.03]} />
                <meshStandardMaterial color="#4a3c2e" roughness={0.8} />
              </mesh>
            ))}
            <mesh position={[0, (WIN_BOT + WIN_TOP) / 2, FACE + 0.045]}>
              <boxGeometry args={[WIN_W - 0.1, 0.045, 0.03]} />
              <meshStandardMaterial color="#4a3c2e" roughness={0.8} />
            </mesh>
            {/* sill */}
            <mesh position={[0, WIN_BOT - 0.11, FACE + 0.05]}>
              <boxGeometry args={[WIN_W + 0.26, 0.05, 0.11]} />
              <meshStandardMaterial color="#c9b895" roughness={0.8} />
            </mesh>
          </group>
        ))}
        {/* backing planes — inside the merge so they cost nothing extra */}
        <mesh geometry={backingGeo}>
          <meshStandardMaterial color="#05070c" roughness={1} />
        </mesh>

        {/* ---------- ceiling: dark warm plaster, castShadow UNSET so the
            key light still reaches the room, plus beams across it ---------- */}
        <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, 4.86, -8.55]}>
          <planeGeometry args={[WALL_W, 6.9]} />
          <meshStandardMaterial color="#231a15" roughness={1} />
        </mesh>
        {[-5.9, -7.3, -8.7, -10.1].map((z) => (
          <mesh key={z} position={[0, 4.74, z]}>
            <boxGeometry args={[WALL_W, 0.2, 0.22]} />
            <meshStandardMaterial color="#2c1e14" roughness={0.9} />
          </mesh>
        ))}

        {/* ---------- pendant lamps pooling over the five tables ----------
            emissive bulb only — the real light pooling is D2's job.
            Height decision: the spec's cord-down-to-2.1 put the shade at
            ~20° elevation from the room camera — clean off the top of the
            frame, so nothing read. Real dining pendants hang a handspan
            over the cover; the shade bottom sits at 1.75, clearing the
            tallest companion head (~1.6) and never entering the waiter
            lane behind the tables. */}
        {SEAT_ANCHORS.map(([tx, tz], i) => {
          const z = tz + 0.62;
          return (
            <group key={i} position={[tx, 0, z]}>
              {/* cord from the ceiling down to the shade */}
              <mesh position={[0, 3.4, 0]}>
                <cylinderGeometry args={[0.008, 0.008, 2.9, 6]} />
                <meshStandardMaterial color="#241c16" roughness={0.9} />
              </mesh>
              {/* small copper cone shade */}
              <mesh position={[0, 1.85, 0]}>
                <coneGeometry args={[0.17, 0.2, 14, 1, true]} />
                <meshStandardMaterial color="#b0803e" metalness={0.55} roughness={0.4} side={2} />
              </mesh>
              {/* warm bulb inside the shade */}
              <mesh position={[0, 1.76, 0]} name={`PendantBulb-${i}`}>
                <sphereGeometry args={[0.045, 10, 10]} />
                <meshStandardMaterial color="#ffd9a0" emissive="#ffb04a" emissiveIntensity={3.4} />
              </mesh>
            </group>
          );
        })}

        {/* ---------- framed prints + the empty frame ---------- */}
        {/* menu from the grand year, far left bay */}
        <group position={[-7.55, 2.3, FACE + 0.02]}>
          <mesh>
            <boxGeometry args={[0.56, 0.74, 0.035]} />
            <meshStandardMaterial color="#3a2c1c" roughness={0.7} />
          </mesh>
          <mesh position={[0, 0, 0.02]}>
            <planeGeometry args={[0.48, 0.66]} />
            <meshStandardMaterial map={menuPrint} roughness={0.85} />
          </mesh>
        </group>
        {/* opening-night brigade, inner left pier */}
        <group position={[-5.35, 2.32, FACE + 0.02]}>
          <mesh>
            <boxGeometry args={[0.66, 0.52, 0.035]} />
            <meshStandardMaterial color="#3a2c1c" roughness={0.7} />
          </mesh>
          <mesh position={[0, 0, 0.02]}>
            <planeGeometry args={[0.58, 0.44]} />
            <meshStandardMaterial map={staffPrint} roughness={0.85} />
          </mesh>
        </group>
        {/* the burned review, framed anyway — far right bay */}
        <group position={[7.55, 2.3, FACE + 0.02]}>
          <mesh>
            <boxGeometry args={[0.56, 0.74, 0.035]} />
            <meshStandardMaterial color="#3a2c1c" roughness={0.7} />
          </mesh>
          <mesh position={[0, 0, 0.02]}>
            <planeGeometry args={[0.48, 0.66]} />
            <meshStandardMaterial map={reviewPrint} roughness={0.85} />
          </mesh>
        </group>
        {/* the missing award: a conspicuously EMPTY ornate frame, the ghost
            rectangle of whatever hung in it still on the plaster, and the
            brass nail it hung from */}
        <group position={[5.25, 2.42, FACE + 0.02]}>
          {/* the ghost: a faintly darker rectangle where the plaque shaded
              the plaster for twenty years — a transparent stain, so it
              darkens whatever plaster tint the venue wears */}
          <mesh position={[0, 0, -0.012]} userData={{ staticMerge: false }}>
            <planeGeometry args={[0.44, 0.6]} />
            <meshStandardMaterial color="#14100c" transparent opacity={0.28} depthWrite={false} roughness={1} />
          </mesh>
          {/* ornate frame, hollow: four gilded rails with a darker outer
              molding behind them — the empty centre shows the ghost on the
              wall where the award used to hang */}
          {[
            [0, 0.345, 0.62, 0.09],
            [0, -0.345, 0.62, 0.09],
          ].map(([fx, fy, fw, fh], k) => (
            <mesh key={`oh${k}`} position={[fx, fy, 0]}>
              <boxGeometry args={[fw, fh, 0.045]} />
              <meshStandardMaterial color="#8a6a2e" metalness={0.55} roughness={0.45} />
            </mesh>
          ))}
          {[-1, 1].map((s) => (
            <mesh key={`ov${s}`} position={[s * 0.265, 0, 0]}>
              <boxGeometry args={[0.09, 0.6, 0.045]} />
              <meshStandardMaterial color="#8a6a2e" metalness={0.55} roughness={0.45} />
            </mesh>
          ))}
          {/* inner gilt lip, a step prouder and brighter */}
          {[
            [0, 0.285, 0.5, 0.045],
            [0, -0.285, 0.5, 0.045],
          ].map(([fx, fy, fw, fh], k) => (
            <mesh key={`ih${k}`} position={[fx, fy, 0.014]}>
              <boxGeometry args={[fw, fh, 0.05]} />
              <meshStandardMaterial color="#b8913e" metalness={0.6} roughness={0.35} />
            </mesh>
          ))}
          {[-1, 1].map((s) => (
            <mesh key={`iv${s}`} position={[s * 0.225, 0, 0.014]}>
              <boxGeometry args={[0.045, 0.53, 0.05]} />
              <meshStandardMaterial color="#b8913e" metalness={0.6} roughness={0.35} />
            </mesh>
          ))}
          {/* the brass nail, still in the wall, still waiting */}
          <mesh position={[0, 0.5, 0.01]} rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.012, 0.012, 0.03, 8]} />
            <meshStandardMaterial color="#c9a24a" metalness={0.7} roughness={0.3} />
          </mesh>
        </group>
      </StaticMerge>
      {/* rain-glass panes: one mesh for all three windows, faintly lit from
          the street side — emissive only, no real lights this batch */}
      <mesh geometry={glassGeo} material={glassMat} />
      {/* the moving layer of the rain: sparse streaks scrolling over the
          baked glass, frozen rather than hidden while service is paused */}
      <mesh geometry={dripGeo} material={dripMat} renderOrder={4} />
      {/* a car passing outside in the rain: one warm-cool smear crossing
          the window band every 18–30 ambient seconds. It never carries a
          game meaning, so its peak stays deliberately below candle/flash
          brightness and reduced motion never shows it. */}
      <mesh
        ref={sweepMesh}
        geometry={sweepGeo}
        material={sweepMat}
        visible={false}
        renderOrder={5}
      />
    </group>
  );
}
