/** LP2.2 — SauceSurface: the pan reads the sauce cue, not a second gauge.
 *
 *  `src/game/sauceCue.ts` is the single source of truth (live interrupt ->
 *  resolved outcome -> retained stamp). This component turns that cue into a
 *  split amount on the hero pot's surface: oil islands break the edge ring as
 *  the split deepens. Bound to station 1 — a split at another station never
 *  animates Dimitri's pot (cueAtStation). Reduced motion gets a static
 *  contrasting split/smooth pattern — no time uniform, no fluid solver,
 *  no GPU read-back.
 *
 *  Living Pass: the wake is written by the actual spoon tip (`uWake`), not
 *  by a clock — trail highlights and the perturbed normal follow where the
 *  spoon just was, decaying over ~0.4 s. Samples only land while the tip is
 *  inside the pool and moving, so a lifted spoon never stirs the sauce.
 */
import { useEffect, useMemo, useRef, type MutableRefObject } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { useGame, useGameEq } from "../game/state";
import { cueAtStation, selectSauceCue, splitLevel, type SauceCue } from "../game/sauceCue";
import { panContact } from "../game/panStroke";
import { SIGNATURE_SERVICE } from "./livingPass";
import { useReducedMotion } from "./artDirection";

const cueSig = (c: SauceCue | null) =>
  c
    ? `${c.ticketId}:${c.station}:${c.phase}:${c.hero}:${c.until}:${c.startedAt}`
    : "none";

/** The live cue for the sauce station, from the shared selector (stable
 *  equality so a new cue object per tick does not re-render the scene). */
export function useSauceCue(): SauceCue | null {
  return useGameEq(
    (s) =>
      selectSauceCue({
        sauce: s.sauce,
        tickets: s.tickets,
        serviceTime: s.serviceTime,
        night: s.career.night,
        regularsTable: s.guests.find((g) => g.kind === "regulars")?.table ?? -1,
        lastCue: s.lastSauceCue ?? null,
        station: 1,
      }),
    (a, b) => cueSig(a) === cueSig(b),
  );
}

const WAKE_SAMPLES = 6;
/** seconds over which a wake sample fades to nothing */
const WAKE_DECAY = 0.4;

/** The hero pot's simmer disc, patched with uSplit + uWake. Static
 *  contrasting pattern under reduced motion. */
export default function SauceSurface({
  color,
  level,
  station = 1,
  radius = 0.082,
  name,
  tip,
}: {
  color: string;
  level: number;
  station?: number;
  /** disc radius in metres — the working pan's pool is wider than the cups' */
  radius?: number;
  name?: string;
  /** spoon tip object — its world position writes the wake */
  tip?: MutableRefObject<THREE.Group | null>;
}) {
  const reduced = useReducedMotion();
  const cue = useSauceCue();
  const shader = useRef<THREE.WebGLProgramParametersWithUniforms | null>(null);
  const mesh = useRef<THREE.Mesh>(null);
  // a fixed ring of six wake samples — no per-frame arrays or clones
  const wake = useRef({
    pts: Array.from({ length: WAKE_SAMPLES }, () => new THREE.Vector3(9, 9, 0)),
    ages: new Float32Array(WAKE_SAMPLES).fill(WAKE_DECAY + 1),
    next: 0,
  });
  const lastTip = useRef(new THREE.Vector3());
  const lastPc = useRef(new THREE.Vector3(9, 0, 9));
  const hasTip = useRef(false);
  const scratch = useRef(new THREE.Vector3());
  const simT = useRef(0);
  const splitSm = useRef(0);

  const mat = useMemo(() => {
    const m = new THREE.MeshStandardMaterial({ color, roughness: 0.3 });
    m.onBeforeCompile = (s) => {
      s.uniforms.uTime = { value: 0 };
      s.uniforms.uSimmer = { value: 0.35 };
      s.uniforms.uSplit = { value: 0 };
      s.uniforms.uSwirl = { value: 0 };
      s.uniforms.uWake = {
        value: Array.from({ length: WAKE_SAMPLES }, () => new THREE.Vector3(9, 9, 0)),
      };
      s.vertexShader = s.vertexShader
        .replace("#include <common>", "#include <common>\nvarying vec2 vSimmerUv;")
        .replace("#include <uv_vertex>", "#include <uv_vertex>\nvSimmerUv = uv;");
      s.fragmentShader = s.fragmentShader
        .replace(
          "#include <common>",
          "#include <common>\nvarying vec2 vSimmerUv;\nuniform float uTime;\nuniform float uSimmer;\nuniform float uSplit;\nuniform float uSwirl;\nuniform vec3 uWake[6];",
        )
        .replace(
          "#include <color_fragment>",
          `#include <color_fragment>
          {
            vec2 c = (vSimmerUv - 0.5) * 2.0;
            float r = length(c);
            float b1 = sin(vSimmerUv.x * 46.0 + uTime * 2.6) * sin(vSimmerUv.y * 41.0 - uTime * 2.1);
            float b2 = sin((vSimmerUv.x + vSimmerUv.y) * 31.0 - uTime * 1.7) * sin(vSimmerUv.x * 23.0 + uTime * 3.1);
            float bub = smoothstep(0.72, 0.98, b1 * b2) * uSimmer * step(r, 1.0);
            // edge ring: the simmer climbs the wall — a split breaks it
            float ring = smoothstep(0.78, 1.0, r) * uSimmer * (1.0 - uSplit * 0.75);
            float drift = (sin(vSimmerUv.x * 9.0 + uTime * 0.8) * 0.5 + 0.5) * 0.08 * uSimmer;
            // the spoon's actual trail: wake points are disc-local xy with
            // strength in .z — a gloss highlight where the spoon just moved
            float wakeSum = 0.0;
            for (int i = 0; i < 6; i++) {
              vec3 w = uWake[i];
              float d = length(c - w.xy);
              float infl = w.z * (1.0 - smoothstep(0.0, 0.42, d));
              wakeSum += infl;
            }
            // oil islands: a second interference field, revealed as uSplit
            // rises — beaded amber droplets vs the cohesive dark pool
            float oil = sin(vSimmerUv.x * 37.0 + uTime * 0.7) * sin(vSimmerUv.y * 29.0 - uTime * 0.9)
                      + 0.35 * sin((vSimmerUv.x - vSimmerUv.y) * 53.0 + uTime * 1.3)
                      + wakeSum * 0.9; // the trail seeds the separation
            // Packet J: the stir closes the separation behind each stroke —
            // uSwirl is the arc fraction the player's circle has covered
            float islands = smoothstep(0.45, 0.75, oil) * uSplit * (1.0 - uSwirl * 0.85) * step(r, 0.98);
            diffuseColor.rgb += bub * vec3(0.28, 0.2, 0.1) + ring * vec3(0.14, 0.09, 0.04) + drift * vec3(0.2, 0.14, 0.08);
            // trail highlight: the wake reads as a glossy sheen, ambered
            // where the split is already beading
            vec3 sheen = mix(vec3(0.22, 0.16, 0.07), vec3(0.42, 0.26, 0.06), uSplit);
            diffuseColor.rgb += wakeSum * sheen;
            // separated beads: islands darken and gloss over, gaps stay dull
            diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.92, 0.47, 0.055), islands);
          }`,
        )
        .replace(
          "#include <normal_fragment_begin>",
          `#include <normal_fragment_begin>
          {
            // the wake perturbs the surface normal along its own trail —
            // the sheen reads as ripples the spoon actually drew
            vec2 c2 = (vSimmerUv - 0.5) * 2.0;
            vec2 tilt = vec2(0.0);
            for (int i = 0; i < 6; i++) {
              vec3 w = uWake[i];
              vec2 dv = c2 - w.xy;
              float d = length(dv);
              if (d > 1e-4 && w.z > 0.001)
                tilt += w.z * (1.0 - smoothstep(0.0, 0.5, d)) * normalize(dv);
            }
            normal = normalize(normal + vec3(tilt.x * 0.6, tilt.y * 0.6, 0.0));
          }`,
        );
      shader.current = s;
    };
    m.customProgramCacheKey = () => "sauce-surface-wake";
    return m;
  }, [color]);

  useEffect(() => () => mat.dispose(), [mat]);

  useFrame((_, dt) => {
    const sh = shader.current;
    if (!sh) return;
    const gs = useGame.getState();
    const paused = gs.paused;
    const step = paused || reduced ? 0 : Math.min(dt, 0.05);
    // service time is read inside the frame, never subscribed — the 10 Hz
    // commit must not repaint the pot
    const split = cueAtStation(cue, station)
      ? splitLevel(cue, gs.serviceTime)
      : 0;
    // feed the wake from the real spoon tip: world -> disc-local xy, .z is
    // the tip's height above the pool — only while it is inside and moving
    const wk = wake.current;
    if (tip?.current && mesh.current && step > 0) {
      tip.current.getWorldPosition(scratch.current);
      mesh.current.worldToLocal(scratch.current);
      const h = scratch.current.z;
      const within =
        Math.hypot(scratch.current.x, scratch.current.y) < radius &&
        h > -0.152 &&
        h < 0.02;
      const moved =
        hasTip.current &&
        scratch.current.distanceTo(lastTip.current) > 0.0015;
      if (within && moved) {
        const i = wk.next;
        wk.pts[i].set(scratch.current.x / radius, scratch.current.y / radius, 0);
        wk.ages[i] = 0;
        wk.next = (i + 1) % WAKE_SAMPLES;
      }
      lastTip.current.copy(scratch.current);
      hasTip.current = true;
    } else if (step > 0) {
      hasTip.current = false;
    }
    // Packet J: the player's own whisk shares its pool-plane contact
    // directly (x, -z matches the disc's uv handedness) — no world readback
    if (SIGNATURE_SERVICE && panContact.hot > 0 && step > 0) {
      const px = panContact.x / radius;
      const py = -panContact.z / radius;
      if (Math.hypot(px, py) < 1.05 && Math.hypot(px - lastPc.current.x, py - lastPc.current.z) > 0.02) {
        const i = wk.next;
        wk.pts[i].set(px, py, 0);
        wk.ages[i] = 0;
        wk.next = (i + 1) % WAKE_SAMPLES;
      }
      lastPc.current.set(px, 0, py);
    } else {
      lastPc.current.set(9, 0, 9);
    }
    // paused (step 0): the wake holds where it was — nothing decays frozen
    for (let i = 0; i < WAKE_SAMPLES; i++) wk.ages[i] += step;
    const arr = sh.uniforms.uWake.value as THREE.Vector3[];
    for (let i = 0; i < WAKE_SAMPLES; i++) {
      const a = wk.ages[i];
      if (a < WAKE_DECAY) arr[i].set(wk.pts[i].x, wk.pts[i].y, 1 - a / WAKE_DECAY);
      else arr[i].set(9, 9, 0);
    }
    // the pot's own clock: stepped sim time, and a split that eases back
    // when the sauce recovers instead of snapping shut
    simT.current += step;
    const dampS = 1 - Math.exp(-step / 0.18);
    splitSm.current += (split - splitSm.current) * (reduced ? 1 : dampS);
    (sh.uniforms.uTime as THREE.IUniform).value = reduced ? 0 : simT.current;
    (sh.uniforms.uSimmer as THREE.IUniform).value = level;
    (sh.uniforms.uSplit as THREE.IUniform).value = Math.min(1, splitSm.current);
    (sh.uniforms.uSwirl as THREE.IUniform).value = SIGNATURE_SERVICE ? panContact.swirl : 0;
  });
  return (
    <mesh
      ref={mesh}
      name={name}
      position={[0, 0.062, 0]}
      rotation={[-Math.PI / 2, 0, 0]}
      material={mat}
    >
      <circleGeometry args={[radius, 24]} />
    </mesh>
  );
}
