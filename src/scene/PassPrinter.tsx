import { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { DoubleSide, Mesh, MeshStandardMaterial } from "three";
import { themedLiveCap, useGame } from "../game/state";
import { INK, PASS_Z, useReducedMotion } from "./artDirection";

/**
 * The pass printer, right of the rail.
 *
 * The hold used to be invisible: when the rail was full the printer simply
 * stopped, which is indistinguishable from a quiet night. So it is a machine
 * you can watch — the roller spins while orders are landing, freezes and the
 * sheet hangs half-fed when the rail is full, and the lamp goes amber. Nothing
 * here is a HUD number; the paper says it.
 */
const PRINTER_X = -1.82; // between the left plate lane and the rail's right end
const PRINTER_Y = 1.1; // on the counter top
const PRINTER_Z = PASS_Z + 0.16; // forward of the plate lanes, on the same top

export default function PassPrinter() {
  const paper = useRef<Mesh>(null);
  const roller = useRef<Mesh>(null);
  const lamp = useRef<Mesh>(null);
  const feed = useRef(0); // 0 shut … 1 a fresh order just fed out
  const newest = useRef(-1);
  const reduced = useReducedMotion();

  useFrame(({ clock }, dt) => {
    const s = useGame.getState();
    if (s.phase !== "service" || s.paused) return;

    let rail = 0;
    let newestId = -1;
    for (const t of s.tickets) {
      if (t.state !== "rail") continue;
      rail++;
      if (t.id > newestId) newestId = t.id;
    }
    const stalled = rail >= themedLiveCap(s.career.night);

    // a docket landing kicks the sheet out; it retracts on its own
    if (newestId !== newest.current) {
      newest.current = newestId;
      if (newestId >= 0) feed.current = 1;
    }
    const rest = stalled ? 0.55 : 0; // a full rail leaves it half-fed, stuck
    feed.current =
      rest > feed.current
        ? rest
        : Math.max(rest, feed.current - dt * 1.6);

    const t = clock.elapsedTime;
    if (paper.current) {
      paper.current.position.z = 0.095 + feed.current * 0.075;
      const jam = stalled && !reduced ? Math.sin(t * 31) * 0.0016 : 0;
      paper.current.rotation.x = -0.06 + jam;
    }
    if (roller.current) {
      // frozen mid-turn is the tell: a full rail stops the machine dead
      roller.current.rotation.x += stalled ? 0 : dt * 9;
    }
    if (lamp.current) {
      const m = lamp.current.material as MeshStandardMaterial;
      m.emissiveIntensity = stalled
        ? 0.55 + (reduced ? 0 : Math.sin(t * 6.5) * 0.4)
        : 0.05;
    }
  });

  return (
    <group position={[PRINTER_X, PRINTER_Y, PRINTER_Z]}>
      {/* enamel body, ink-black so it reads as machinery against the petrol */}
      <mesh position={[0, 0.1, 0]} castShadow receiveShadow>
        <boxGeometry args={[0.34, 0.2, 0.2]} />
        <meshStandardMaterial color={INK} roughness={0.55} metalness={0.25} />
      </mesh>
      {/* brass top plate */}
      <mesh position={[0, 0.205, 0]} castShadow>
        <boxGeometry args={[0.3, 0.01, 0.16]} />
        <meshStandardMaterial color="#b8913e" metalness={0.7} roughness={0.35} />
      </mesh>
      {/* the feed mouth */}
      <mesh position={[0, 0.145, 0.101]}>
        <boxGeometry args={[0.2, 0.018, 0.004]} />
        <meshStandardMaterial color="#0a0806" roughness={0.9} />
      </mesh>
      {/* roller: turns while orders land, stops when the rail is full */}
      <mesh
        ref={roller}
        position={[0, 0.132, 0.108]}
        rotation={[0, 0, Math.PI / 2]}
      >
        <cylinderGeometry args={[0.014, 0.014, 0.19, 10]} />
        <meshStandardMaterial color="#9aa0a6" metalness={0.8} roughness={0.3} />
      </mesh>
      {/* the half-fed sheet */}
      <mesh ref={paper} position={[0, 0.148, 0.095]} rotation={[-0.06, 0, 0]}>
        <planeGeometry args={[0.17, 0.11]} />
        <meshStandardMaterial
          color="#f2e5c9"
          roughness={0.85}
          side={DoubleSide}
          toneMapped={false}
        />
      </mesh>
      {/* amber lamp: steady dim when the rail has room, pulsing when it does not */}
      <mesh ref={lamp} position={[0.115, 0.222, 0]}>
        <cylinderGeometry args={[0.014, 0.016, 0.018, 10]} />
        <meshStandardMaterial
          color="#2a1a10"
          emissive="#ff9a2e"
          emissiveIntensity={0.05}
          roughness={0.4}
        />
      </mesh>
    </group>
  );
}
