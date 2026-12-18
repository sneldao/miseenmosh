/** A real brigade workspace: the anatomical cook plus the station-specific
 *  hero props their Work clip actually reaches (Dimitri's sauce pot sits
 *  where the spoon dips; Anwar's bowl is carried in the arm's cradle).
 *  One Suspense boundary per station in KitchenScene keeps boot fast and
 *  a failed GLB falls back to the illustrated cook + legacy counter. */

import { useLayoutEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { useGLTF } from "@react-three/drei";
import { LatheGeometry, MathUtils, Mesh, MeshStandardMaterial, Quaternion, Vector2, Vector3, type Group } from "three";
import type { GLTF } from "three/examples/jsm/loaders/GLTFLoader.js";
import BrigadeCook, { BRIGADE } from "./BrigadeCook";
import SauceSurface from "./SauceSurface";
import { COPPER, INK, LINE_SHIFT, PETROL, useReducedMotion } from "./artDirection";
import { LIVING_PASS, SIGNATURE_SERVICE } from "./livingPass";
import PanWhisk from "./PanWhisk";
import { signatureWhisk } from "../game/panStroke";
import { SAUCE_PAN } from "./restaurantLayout";
import { useGame } from "../game/state";
import StaticMerge from "./StaticMerge";
import dimitriURL from "../../assets/meshy/dimitri-pilot/runtime-dimitri.glb?url";
import anwarURL from "../../assets/meshy/anwar-pilot/runtime-anwar.glb?url";

const BODY_URL = { 1: dimitriURL, 2: anwarURL } as const;

/** Dimitri's sauce pot on the squashed counter, centred where the spoon
 *  dips mid-clip (probe: stir at local (-0.19, ~0.95, 0.33)). */
function SaucePot({ x }: { x: number }) {
  // actor-local stir point -> counter-local (actor z -3.95, counter z -3.2)
  const px = x - 0.19, pz = -3.62;
  return (
    <group position={[px, 0, pz]}>
      <StaticMerge>
      {/* low burner block lifting the pot to spoon height */}
      <mesh position={[0, 0.86, 0]} castShadow receiveShadow>
        <boxGeometry args={[0.5, 0.07, 0.5]} />
        <meshStandardMaterial color="#2a2522" roughness={0.85} />
      </mesh>
      <mesh position={[0, 0.97, 0]} castShadow>
        <cylinderGeometry args={[0.16, 0.13, 0.16, 18]} />
        <meshStandardMaterial color={INK} metalness={0.55} roughness={0.45} />
      </mesh>
      {/* the sauce itself — deep purée gloss */}
      <mesh position={[0, 1.045, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[0.135, 18]} />
        <meshStandardMaterial color="#7a4a22" roughness={0.35} />
      </mesh>
      {/* side handle toward the steadying left hand */}
      <mesh position={[0.2, 0.99, 0]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.013, 0.013, 0.12, 6]} />
        <meshStandardMaterial color={INK} metalness={0.5} roughness={0.5} />
      </mesh>
      <mesh position={[-0.19, 0.99, 0]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.013, 0.013, 0.1, 6]} />
        <meshStandardMaterial color={COPPER} metalness={0.6} roughness={0.4} />
      </mesh>
      </StaticMerge>
    </group>
  );
}

/** Anwar's pastry scatter on the squashed counter: ramekins + flour dust,
 *  small so his carried bowl stays the hero. */
function PastryScatter({ x }: { x: number }) {
  return (
    <group position={[x - 0.35, 0, -3.55]}>
      <StaticMerge>
      {[0, 1, 2].map((i) => (
        <group key={i} position={[i * 0.16, 0.925, (i % 2) * 0.1]}>
          <mesh castShadow>
            <cylinderGeometry args={[0.05, 0.04, 0.045, 12]} />
            <meshStandardMaterial color="#efe9dd" roughness={0.7} />
          </mesh>
          <mesh position={[0, 0.024, 0]} rotation={[-Math.PI / 2, 0, 0]}>
            <circleGeometry args={[0.042, 12]} />
            <meshStandardMaterial color={["#efe0b8", "#d8a04a", "#caa050"][i]} roughness={0.6} />
          </mesh>
        </group>
      ))}
      </StaticMerge>
    </group>
  );
}

/** The working pan Dimitri's spoon actually dips into (Living Pass): an
 *  open rolled copper saucepan — not the capped prop — with a steel inner
 *  lip, heat-tinted bottom, brass rivets, a black handle on a petrol enamel
 *  trivet over the .92 m counter. Bottom .948 m, rim 1.092 m; the sauce pool
 *  is a live SauceSurface that reads the cue and the spoon's wake. */
function WorkingPan({ tip }: { tip: React.MutableRefObject<Group | null> }) {
  // open saucepan profile in absolute metres: bottom .948, rim 1.092,
  // r .192 — a turned pot, wall rolled out at the lip
  const bodyGeo = useMemo(
    () =>
      new LatheGeometry(
        [
          new Vector2(0.001, 0.948),
          new Vector2(0.12, 0.949),
          new Vector2(0.168, 0.955), // heat-tinted bottom edge
          new Vector2(0.185, 0.99),
          new Vector2(0.19, 1.04),
          new Vector2(0.192, 1.088),
          new Vector2(0.196, 1.092), // the rolled rim
          new Vector2(0.19, 1.096),
          new Vector2(0.186, 1.092), // inner lip turns back down
          new Vector2(0.182, 1.02),
          new Vector2(0.17, 0.96),
          new Vector2(0.001, 0.952),
        ],
        28,
      ),
    [],
  );
  // line-local: SAUCE_PAN is world-space — this group rides the line's z
  const lz = SAUCE_PAN.z - LINE_SHIFT;
  return (
    <group position={[SAUCE_PAN.x, 0, lz]}>
      {/* the range identity: a worn petrol enamel inlay behind the burner,
          bronze edging, and a cast-iron grate — service-worn, not showroom */}
      <mesh position={[0, 0.921, -0.16]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[0.62, 0.4]} />
        <meshStandardMaterial color="#1f5254" roughness={0.62} metalness={0.2} />
      </mesh>
      {[[-0.31, -0.36], [0.31, -0.36], [-0.31, 0.04], [0.31, 0.04]].map(([ex, ez], i) => (
        <mesh key={i} position={[ex, 0.921, ez]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[0.018, 0.4]} />
          <meshStandardMaterial color="#8a6a34" metalness={0.6} roughness={0.45} />
        </mesh>
      ))}
      {/* four grate prongs holding the pot over the worn patch */}
      {[[-0.14, -0.14], [0.14, -0.14], [-0.14, 0.14], [0.14, 0.14]].map(([gx, gz], i) => (
        <mesh key={i} position={[gx, 0.946, gz]} castShadow>
          <boxGeometry args={[0.03, 0.052, 0.03]} />
          <meshStandardMaterial color="#241d18" metalness={0.4} roughness={0.7} />
        </mesh>
      ))}
      {/* glassy oil highlights — a cook's range, used daily */}
      <mesh position={[0.16, 0.922, -0.24]} rotation={[-Math.PI / 2, 0, -0.5]}>
        <circleGeometry args={[0.045, 12]} />
        <meshStandardMaterial color="#3a2c14" metalness={0.7} roughness={0.15} transparent opacity={0.55} />
      </mesh>
      <mesh position={[-0.2, 0.922, -0.2]} rotation={[-Math.PI / 2, 0, 0.9]}>
        <circleGeometry args={[0.03, 10]} />
        <meshStandardMaterial color="#3a2c14" metalness={0.7} roughness={0.15} transparent opacity={0.45} />
      </mesh>
      {/* petrol enamel stove trivet on the .92 m counter */}
      <mesh position={[0, 0.925, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.26, 0.27, 0.05, 20]} />
        <meshStandardMaterial color={PETROL} roughness={0.6} />
      </mesh>
      <mesh position={[0, 0.948, 0]}>
        <cylinderGeometry args={[0.22, 0.22, 0.008, 20]} />
        <meshStandardMaterial color="#241d18" roughness={0.9} />
      </mesh>
      {/* the open pot itself */}
      <mesh geometry={bodyGeo} castShadow>
        <meshStandardMaterial color={COPPER} metalness={0.75} roughness={0.35} />
      </mesh>
      {/* heat tint on the bottom ring */}
      <mesh position={[0, 0.956, 0]}>
        <cylinderGeometry args={[0.171, 0.15, 0.014, 20]} />
        <meshStandardMaterial color="#3a2c20" metalness={0.5} roughness={0.5} />
      </mesh>
      {/* steel inner lip */}
      <mesh position={[0, 1.09, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.187, 0.005, 8, 28]} />
        <meshStandardMaterial color="#b8bcc0" metalness={0.8} roughness={0.25} />
      </mesh>
      {/* black handle off the right, brass rivets at the mount */}
      <group position={[0.185, 1.03, 0]} rotation={[0, 0, -0.08]}>
        <mesh position={[0.14, 0.01, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
          <cylinderGeometry args={[0.016, 0.019, 0.28, 10]} />
          <meshStandardMaterial color="#1c1610" roughness={0.6} />
        </mesh>
        {[-1, 1].map((i) => (
          <mesh key={i} position={[0.006, 0.01 + i * 0.02, 0]} rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.008, 0.008, 0.01, 8]} />
            <meshStandardMaterial color="#c9a24a" metalness={0.7} roughness={0.35} />
          </mesh>
        ))}
      </group>
      {/* dark contact underfoot */}
      <mesh position={[0, 0.926, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[0.2, 20]} />
        <meshStandardMaterial color="#171310" roughness={1} transparent opacity={0.7} />
      </mesh>
      {/* the live sauce: reads the cue and the spoon's wake — outside any
          static merge so its uniforms stay its own */}
      <group position={[0, 1.08 - 0.062, 0]}>
        <SauceSurface
          name="WorkingSauce"
          color="#7a4a22"
          level={0.85}
          station={1}
          radius={SAUCE_PAN.radius}
          tip={tip}
        />
      </group>
      {/* Packet J: the player's own whisk hand, parked on the rim until a
          live split arms it — pot-local, shares panContact with the surface */}
      {SIGNATURE_SERVICE && (
        <group position={[0, SAUCE_PAN.y, 0]}>
          <PanWhisk />
        </group>
      )}
      {SIGNATURE_SERVICE && <StoveGlow />}
      {/* pan-specific range identity: scalloped brass knobs, the enamel edge
          of the stove, an inset cast-iron grate, a folded striped towel */}
      {[0.19, 0.3].map((kx) => (
        <mesh key={kx} position={[kx, 0.93, 0.24]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.028, 0.028, 0.03, 9]} />
          <meshStandardMaterial color="#c9a24a" metalness={0.7} roughness={0.35} />
        </mesh>
      ))}
      <mesh position={[0, 0.945, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.235, 0.006, 6, 24]} />
        <meshStandardMaterial color={PETROL} roughness={0.6} />
      </mesh>
      <mesh position={[0.31, 0.935, -0.06]} rotation={[0, 0.4, 0]}>
        <boxGeometry args={[0.16, 0.025, 0.1]} />
        <meshStandardMaterial color="#e8e0cc" roughness={0.9} />
      </mesh>
      <mesh position={[0.31, 0.952, -0.06]} rotation={[0, 0.4, 0]}>
        <boxGeometry args={[0.16, 0.006, 0.1]} />
        <meshStandardMaterial color="#3a5a62" roughness={0.85} />
      </mesh>
    </group>
  );
}

/** The pour that closes the cue: on resolution a short ribbon of sauce runs
 *  from the real spoon tip to that ticket's actual plate — a tapering thread
 *  for a save, a thread that breaks and drops a bead for a split. 0.45 s of
 *  service time, drawn in the workspace's own frame, gone on pause. */
function SauceRibbon({ tip }: { tip: React.MutableRefObject<Group | null> }) {
  const seg = useRef<Mesh>(null);
  const bead = useRef<Mesh>(null);
  const reduced = useReducedMotion();
  const w = useRef({
    a: new Vector3(),
    b: new Vector3(),
    d: new Vector3(),
    n: new Vector3(),
    q: new Quaternion(),
    up: new Vector3(0, 1, 0),
  });
  useFrame((rs) => {
    const s = useGame.getState();
    const m = seg.current;
    const m2 = bead.current;
    if (!m || !m2) return;
    const stamp = s.lastSauceCue;
    const t = stamp ? s.tickets.find((x) => x.id === stamp.ticketId) : null;
    // Packet J: the player's signature whisk keeps Dimitri's spoon parked for
    // the 1.15 s of authored strokes — the pour simply starts that late
    const sigDelay =
      SIGNATURE_SERVICE &&
      stamp &&
      signatureWhisk.ticketId === stamp.ticketId &&
      signatureWhisk.at === stamp.at
        ? 1.15
        : 0;
    const stampAge = stamp ? s.serviceTime - stamp.at - sigDelay : -1;
    // the pour only exists while the ticket is actually plating or ready —
    // a stamp outliving its plate is a phantom target, so the ribbon hides
    const live =
      !reduced &&
      !s.paused &&
      s.phase === "service" &&
      stamp &&
      stamp.station === 1 &&
      stamp.phase !== "warn" &&
      (t?.state === "plating" || t?.state === "ready") &&
      stampAge >= 0 &&
      stampAge <= 0.6 &&
      tip.current;
    const plateNode = live && stamp
      ? rs.scene.getObjectByName(`PlateTarget-${stamp.ticketId}`) ?? null
      : null;
    if (!live || !stamp || !plateNode) {
      m.visible = false;
      m2.visible = false;
      return;
    }
    const { a, b, d, n, q, up } = w.current;
    tip.current!.getWorldPosition(a);
    m.parent?.worldToLocal(a); // workspace-local: the frame the pan lives in
    // that ticket's actual plate, in the same workspace frame — the pour
    // lands just above the rim, not under it
    plateNode.getWorldPosition(b).y += 0.06;
    m.parent?.worldToLocal(b);
    // the thread actually reaches the rim: .22 s after the stamp it starts,
    // .24 s of travel lands it — matches the wrist arc's hold window
    const age = stampAge;
    const p = MathUtils.clamp((age - 0.22) / 0.24, 0, 1);
    const split = stamp.phase === "split";
    d.subVectors(b, a);
    // the thread runs tip -> plate; a split thread only reaches part way
    const reach = split ? Math.min(p * 1.1, 0.55) : p;
    n.copy(d).normalize();
    m.position.copy(a).addScaledVector(d, reach * 0.5);
    q.setFromUnitVectors(up, n);
    m.quaternion.copy(q);
    const thick = 1 - p * 0.55;
    m.scale.set(thick, Math.max(0.01, d.length() * reach), thick);
    m.visible = d.length() * reach > 0.02;
    if (split) {
      // past the break a single bead falls the rest of the way
      m2.position.copy(a).addScaledVector(d, Math.min(1, reach + 0.4 * p));
      m2.position.y -= 0.05 * p * p;
      m2.scale.setScalar(1 - p * 0.3);
      m2.visible = true;
    } else {
      m2.visible = false;
    }
  });
  if (reduced) return null;
  return (
    <>
      <mesh ref={seg} visible={false}>
        <cylinderGeometry args={[0.0065, 0.011, 1, 6]} />
        <meshStandardMaterial color="#7a4a22" roughness={0.35} />
      </mesh>
      <mesh ref={bead} visible={false}>
        <sphereGeometry args={[0.013, 8, 6]} />
        <meshStandardMaterial color="#7a4a22" roughness={0.35} />
      </mesh>
    </>
  );
}

export default function BrigadeKitchen({
  index,
  x,
  onReady,
}: {
  index: 1 | 2;
  x: number;
  onReady: (ready: boolean) => void;
}) {
  const [body] = useGLTF([BODY_URL[index]]);
  useLayoutEffect(() => { onReady(true); return () => onReady(false); }, [onReady]);
  const entry = BRIGADE[index];
  // the spoon tip — shared with the working pan so its SauceSurface wake
  // follows the real utensil, and the probe can anchor on "SpoonTip"
  const tip = useRef<Group>(null);
  return (
    <group name={`${entry.glb}-workspace`}>
      <BrigadeCook
        x={x}
        cookId={index}
        gltf={body as unknown as GLTF}
        config={entry.config}
        tip={index === 1 ? tip : undefined}
      />
      {index === 1 && LIVING_PASS && <SauceRibbon tip={tip} />}
      {index === 1 ? (
        LIVING_PASS ? (
          <WorkingPan tip={tip} />
        ) : (
          <SaucePot x={x} />
        )
      ) : (
        <PastryScatter x={x} />
      )}
    </group>
  );
}

/** Packet J — the burner reads station 1's work: a quiet ember ring under
 *  the hero pot while a ticket plates or the fire's on, no extra light. */
function StoveGlow() {
  const m = useRef<Mesh>(null);
  useFrame(() => {
    const s = useGame.getState();
    const g = m.current;
    if (!g) return;
    const burning = !!s.cooks[1]?.burning;
    const plating = s.tickets.some((t) => t.station === 1 && t.state === "plating");
    g.visible = s.phase === "service" && !s.paused && (burning || plating);
    const mt = g.material as MeshStandardMaterial;
    mt.opacity = burning ? 0.85 : 0.4;
  });
  return (
    <mesh ref={m} position={[0, 0.953, 0]} rotation={[-Math.PI / 2, 0, 0]} visible={false}>
      <circleGeometry args={[0.16, 18]} />
      <meshStandardMaterial
        color="#c9732a"
        emissive="#ff9a3c"
        emissiveIntensity={1.4}
        transparent
        opacity={0.4}
        toneMapped={false}
      />
    </mesh>
  );
}
