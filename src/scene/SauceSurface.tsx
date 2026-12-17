/** LP2.2 — SauceSurface: the pan reads the sauce cue, not a second gauge.
 *
 *  `src/game/sauceCue.ts` is the single source of truth (live interrupt ->
 *  resolved outcome -> retained stamp). This component turns that cue into a
 *  split amount on the hero pot's surface: oil islands break the edge ring as
 *  the split deepens. Bound to station 1 — a split at another station never
 *  animates Dimitri's pot (cueAtStation). Reduced motion gets a static
 *  contrasting split/smooth pattern — no time uniform, no fluid solver,
 *  no GPU read-back.
 */
import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { useGame, useGameEq } from "../game/state";
import { cueAtStation, selectSauceCue, splitLevel, type SauceCue } from "../game/sauceCue";
import { useReducedMotion } from "./artDirection";

const cueSig = (c: SauceCue | null) =>
  c ? `${c.ticketId}:${c.station}:${c.phase}:${c.hero}` : "none";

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
      }),
    (a, b) => cueSig(a) === cueSig(b),
  );
}

/** The hero pot's simmer disc, patched with uSplit. Static contrasting
 *  pattern under reduced motion. */
export default function SauceSurface({
  color,
  level,
  station = 1,
}: {
  color: string;
  level: number;
  station?: number;
}) {
  const reduced = useReducedMotion();
  const cue = useSauceCue();
  const serviceTime = useGame((s) => s.serviceTime);
  // a split at another station must not animate this pot
  const split = cueAtStation(cue, station) ? splitLevel(cue, serviceTime) : 0;
  const shader = useRef<THREE.WebGLProgramParametersWithUniforms | null>(null);
  const mat = useMemo(() => {
    const m = new THREE.MeshStandardMaterial({ color, roughness: 0.3 });
    m.onBeforeCompile = (s) => {
      s.uniforms.uTime = { value: 0 };
      s.uniforms.uSimmer = { value: 0.35 };
      s.uniforms.uSplit = { value: 0 };
      s.vertexShader = s.vertexShader
        .replace("#include <common>", "#include <common>\nvarying vec2 vSimmerUv;")
        .replace("#include <uv_vertex>", "#include <uv_vertex>\nvSimmerUv = uv;");
      s.fragmentShader = s.fragmentShader
        .replace(
          "#include <common>",
          "#include <common>\nvarying vec2 vSimmerUv;\nuniform float uTime;\nuniform float uSimmer;\nuniform float uSplit;",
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
            // oil islands: a second interference field, revealed as uSplit rises
            float oil = sin(vSimmerUv.x * 37.0 + uTime * 0.7) * sin(vSimmerUv.y * 29.0 - uTime * 0.9)
                      + 0.35 * sin((vSimmerUv.x - vSimmerUv.y) * 53.0 + uTime * 1.3);
            float islands = smoothstep(0.45, 0.75, oil) * uSplit * step(r, 0.98);
            diffuseColor.rgb += bub * vec3(0.28, 0.2, 0.1) + ring * vec3(0.14, 0.09, 0.04) + drift * vec3(0.2, 0.14, 0.08);
            // separated beads: islands darken and gloss over, gaps stay dull
            diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * 0.55 + vec3(0.10, 0.06, 0.02), islands * 0.8);
          }`,
        );
      shader.current = s;
    };
    return m;
  }, [color]);
  useFrame(({ clock }) => {
    const sh = shader.current;
    if (!sh) return;
    (sh.uniforms.uTime as THREE.IUniform).value = reduced ? 0 : clock.elapsedTime;
    (sh.uniforms.uSimmer as THREE.IUniform).value = level;
    (sh.uniforms.uSplit as THREE.IUniform).value = reduced ? Math.min(1, split) : split;
  });
  return (
    <mesh position={[0, 0.062, 0]} rotation={[-Math.PI / 2, 0, 0]} material={mat}>
      <circleGeometry args={[0.082, 24]} />
    </mesh>
  );
}
