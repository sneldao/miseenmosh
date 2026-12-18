import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import { useFrame } from "@react-three/fiber";
import { useGLTF } from "@react-three/drei";
import { useGame, useGameEq } from "../game/state";
import { tellShowing, tellStage } from "../game/attention";
import { useReducedMotion } from "./artDirection";
import { SEAT_ANCHORS, WAITER_LANE_Z, DINING_FAR_WALL_Z, RELAY_SHELF, RELAY_WAITER, ROOM_SHIFT, tableTop } from "./restaurantLayout";
import { HATCH_RELAY, LIVING_PASS, SIGNATURE_SERVICE } from "./livingPass";
import { useDiningBounds } from "./useDiningBounds";
import { LoadedTray, TripPlates, TrayCarry, TRAY_ROW } from "./CommisRunner";
import { Companion, Seat, SupperTable, coupleFighting } from "./SupperRoom";
import { Kit, supperMetal } from "./SupperKit";
import { sampleTrip, SHELF_DWELL, type Arrival, type Trip } from "../game/delivery";
import { createReach } from "./reach";
import { bandOf } from "../game/taste";
import { AnimationAction, AnimationMixer, Bone, Box3, BoxGeometry, BufferGeometry, Euler, Group, LoopRepeat, MathUtils, Mesh, MeshStandardMaterial, Object3D, Quaternion, SkinnedMesh, Vector3 } from "three";
import CharacterGLB from "./CharacterGLB";
import RodinProp from "./RodinProp";
import PropBoundary from "./PropBoundary";
import { modelUrl } from "./modelUrl";
import StaticMerge from "./StaticMerge";
import SignatureBitePlate from "./SignatureBite";
import BackdropBar from "./BackdropBar";
import DiningDressing from "./DiningDressing";
import DiningShell, { LP_DRESS } from "./DiningShell";
import { DiningLightDecals } from "./LightDecals";
import { woodFloorTexture } from "./roomtex";
import {
  buildCrewArm,
  buildCrewHead,
  buildCrewMass,
  crewClothMat,
  crewFaceMat,
  facePlaneGeo,
  type CrewLook,
} from "./crewkit";

/** Eveningwear: warm and cool so guests never read as brigade whites. */
const COATS = ["#6e2f3a", "#33505f", "#6d5a2c", "#463463", "#2d5346"];

/** Silhouette table: five same-shaped bodies read as staff even at different
 *  seat heights — the eye needs different *proportions*. Shoulders, torso,
 *  head, hair and arm thickness all vary per guest; one wears a hat instead
 *  of a hair cap so the row holds an unmistakable non-uniform head. */
const SHAPES = [
  { shoulder: 0.46, torsoR: 0.17, torsoL: 0.3, head: 0.115, hairH: 0.62, armR: 0.045, hat: false },
  { shoulder: 0.56, torsoR: 0.19, torsoL: 0.24, head: 0.105, hairH: 0.45, armR: 0.052, hat: false },
  { shoulder: 0.38, torsoR: 0.145, torsoL: 0.36, head: 0.125, hairH: 0.78, armR: 0.04, hat: false },
  { shoulder: 0.5, torsoR: 0.16, torsoL: 0.3, head: 0.115, hairH: 0.62, armR: 0.045, hat: true },
  { shoulder: 0.42, torsoR: 0.2, torsoL: 0.26, head: 0.1, hairH: 0.55, armR: 0.05, hat: false },
];

/**
 * The second chair's body, built once per look from the paper-cast kit. It
 * used to be three capsules and a ball head — the least-bad way to fill the
 * chair while the seated five were busts, but at the pair tables it stands a
 * metre from a Rodin guest and read as a mannequin. Cached by coat so a
 * remount costs nothing: eight possible patrons, two builds.
 */
interface CompanionParts {
  mass: BufferGeometry;
  head: BufferGeometry;
  face: BufferGeometry;
  arm: BufferGeometry;
}
const companionCache = new Map<string, CompanionParts>();
function companionParts(coat: string, grey: boolean): CompanionParts {
  const key = `${coat}:${grey ? 1 : 0}`;
  let parts = companionCache.get(key);
  if (!parts) {
    const look: CrewLook = {
      height: 1.72, build: 1.0, shirt: coat, trouser: "#241d18",
      hair: "crop", hairColor: grey ? "#b8b0a4" : "#241a18",
      cut: "suit", face: grey ? 2 : 5,
    };
    const mass = buildCrewMass(look, { legs: false, torsoY: 0.62 });
    const head = buildCrewHead(look, 1);
    head.translate(0, 1.18, 0);
    const face = facePlaneGeo(look.face);
    face.translate(0, 1.255, 0.118);
    parts = { mass, head, face, arm: buildCrewArm(look, 1) };
    companionCache.set(key, parts);
  }
  return parts;
}

/** Guests beyond the pass-through window. The tell: the guest raises a
 *  phone and flashes — the critic does it often, civilians rarely.
 *  Click a guest to flag them (one shot). */export function Guest({
  id,
  x,
  z,
  y = 0,
  scale = 1,
  venue = 0,
  visible = true,
  glanceRef,
}: {
  id: number;
  x: number;
  z: number;
  /** seat height offset — used to break the row of level heads (see mount) */
  y?: number;
  scale?: number;
  venue?: number;
  /** hide the capsule body when a Rodin-pipeline GLB stands in for it */
  visible?: boolean;
  /** 0..1 — a plate-landing glance the second chair steals */
  glanceRef?: { current: number };
}) {
  // 101 migrates up with the room: wobbly corner → window → center stage
  const hundredOne = [14, 12, 10][Math.min(2, venue ?? 0)];
  const flagGuest = useGame((s) => s.flagGuest);
  const criticFlagged = useGame((s) => s.criticFlagged);
  // the tell clock ticks every 0.1 s; the body only draws identity
  const g = useGameEq(
    (s) => s.guests.find((x) => x.id === id),
    (a, b) =>
      a === b ||
      (!a && !b) ||
      (!!a &&
        !!b &&
        a.id === b.id &&
        a.kind === b.kind &&
        a.table === b.table &&
        a.isCritic === b.isCritic),
  );
  // a course on this guest's actual table retires the empty cover
  const servedAtTable = useGame((s) =>
    s.delivery.arrivals.some(
      (a) =>
        a.trip.kind === "course" &&
        a.trip.guestId === id &&
        a.trip.table === (s.guests.find((x) => x.id === id)?.table ?? -2),
    ),
  );
  // ...and so does the waiter's set-down slide over the same cloth
  const settingDown = useGame((s) => {
    const w = s.delivery.relay?.waiter;
    return (
      w?.kind === "course" &&
      w.guestId === id &&
      w.table === g?.table &&
      sampleTrip(w, s.serviceTime).phase === "place"
    );
  });
  // the optional bite is a preview of the plate after landing: while that
  // montage is open, the empty cover yields just as it will for the real tray
  const previewAtTable = useGame((s) =>
    !!(
      SIGNATURE_SERVICE &&
      s.taste &&
      s.taste.guestId === id &&
      s.taste.table === g?.table
    ),
  );
  const body = useRef<Group>(null);
  const companion = useRef<Group>(null);
  const saltArm = useRef<Group>(null);
  const phone = useRef<Group>(null);
  const notebook = useRef<Group>(null);
  const flash = useRef<Mesh>(null);
  const flame = useRef<Mesh>(null);
  const motionTime = useRef(0);
  const reduced = useReducedMotion();
  useFrame((_, dt) => {
    const st = useGame.getState();
    // guests are ambient life: they don't animate off the service clock,
    // but they do freeze with a pause and never jump on resume
    if (st.paused || st.phase !== "service") return;
    if (!reduced) motionTime.current += Math.min(dt, 0.05);
    const t = motionTime.current;
    if (body.current) {
      // Idle life: breathe, weight-shift, and a slow sip-cycle per guest.
      // These amplitudes are set by the distance, not by taste. A guest is
      // ~10.4 m out, where the frame spends ~0.0023 rad per pixel: the old
      // ±0.045 rad weight-shift was 0.7 px, i.e. nothing, which is why the row
      // behind the pass was read as "completely static". At 3x the number still
      // isn't the point — what reads at 10 m is only the big lever (a head
      // tilt of ±0.16 rad swings the top of a 1.45-scaled head ~3 px) — so the
      // beats below carry the motion and the sip is deliberately deep.
      body.current.rotation.y = reduced ? 0 : Math.sin(t * 0.5 + id) * 0.3;
      const sipCycle = (t * 0.07 + id * 0.37) % 1;
      const sip = !reduced && sipCycle > 0.88 ? Math.sin((sipCycle - 0.88) / 0.12 * Math.PI) : 0;
      body.current.rotation.x = sip * 0.3;
      body.current.rotation.z = reduced ? 0 : Math.sin(t * 0.34 + id * 2.1) * 0.15;
      body.current.position.y = (reduced ? 0 : Math.sin(t * 1.1 + id * 1.7) * 0.03) + sip * 0.05;
    }
    if (flame.current) {
      const f = reduced ? 1 : 0.8 + Math.sin(t * 7.3 + id * 2.1) * 0.22;
      flame.current.scale.set(LIVING_PASS ? 0.55 : 1, LIVING_PASS ? f * 1.1 : f, LIVING_PASS ? 0.55 : 1);
      (flame.current.material as MeshStandardMaterial).emissiveIntensity = 3.4 * f;
    }
    // read the guest live: the tell clock ticks without re-rendering the body
    const g = st.guests.find((x) => x.id === id);
    if (!g) return;
    // the tell is what the critic actually does: notebook, phone, or a
    // lean over the place setting — identity stays hidden until flagged.
    // staged: eyes (0–0.8s) → turn (0.8–1.6s) → body (1.6–3.5s)
    const age = g.tellAt >= 0 ? st.serviceTime - g.tellAt : -1;
    const stage = tellStage(age);
    const telling = stage === "turn" || stage === "body";
    const echo = !!st.tasteEcho && st.tasteEcho.table === g.table && (() => {
      const a = st.serviceTime - st.tasteEcho.at;
      return a >= 0.4 && a < 3.2;
    })();
    if (phone.current) phone.current.visible = telling && g.tellKind === "phone";
    if (notebook.current) notebook.current.visible = telling && g.tellKind === "notebook";
    // modest forward lean: reading the notebook, or studying the setting
    const leaning = telling && (g.tellKind === "notebook" || g.tellKind === "inspect");
    if (body.current) {
      body.current.rotation.x += leaning ? 0.2 : 0;
      // eyes stage: the head finds the tell before the hand commits
      if (stage === "eyes") {
        body.current.rotation.y += 0.14;
        body.current.rotation.x += 0.06;
      }
      // taste echo: a neighbouring table glances at the plate being tasted
      if (echo) body.current.rotation.y += 0.18;
    }
    const snapping = telling && g.tellKind === "phone" && (reduced ? true : t % 0.8 < 0.1);
    if (flash.current) {
      (flash.current.material as MeshStandardMaterial).emissiveIntensity = snapping ? (reduced ? 0.7 : 6) : 0;
    }
    // pair tables get a second body with a life of its own: the couple
    // fights and makes up on its COUPLE_FIGHT beats, the regulars lean
    // in together, and somebody occasionally passes the salt
    if (!LIVING_PASS && companion.current) {
      const cp = companion.current;
      cp.rotation.y = reduced ? 0 : Math.sin(t * 0.44 + id + 1.9) * 0.11;
      cp.rotation.x = reduced ? 0 : Math.sin(t * 0.62 + id * 1.3) * 0.03;
      cp.rotation.z = 0;
      cp.position.x = -0.62;
      cp.position.y = reduced ? 0 : Math.sin(t * 1.05 + id * 2.3) * 0.011;
      // the beat rides tellAt — every couple line lands as a gesture too
      // the delayed glance at a plate that just landed rides the idle
      // sway rather than replacing it
      if (glanceRef?.current) cp.rotation.y += glanceRef.current * 0.5;
      const age = st.serviceTime - g.tellAt;
      const b = !reduced && age >= 0 && age < 5
        ? Math.sin(Math.min(1, age / 0.9) * Math.PI * 0.5) * Math.min(1, Math.max(0, (5 - age) / 0.9))
        : 0;
      if (body.current && b > 0) {
        if (g.kind === "couple") {
          // read the beat itself: the freshest line this table actually
          // said — fighting/crying pulls them apart, "made up" draws them
          // back. Falls back to parity when the line was suppressed.
          const fight = coupleFighting(st, g.table, g.tells);
          if (fight) {
            body.current.rotation.y += 0.5 * b;
            cp.rotation.y -= 0.6 * b;
            cp.rotation.z = Math.sin(t * 8.5) * 0.05 * b;
            body.current.rotation.z += Math.sin(t * 9.3 + 1) * 0.04 * b;
          } else {
            body.current.rotation.y -= 0.35 * b;
            cp.rotation.y += 0.42 * b;
            cp.position.x += 0.1 * b;
            cp.rotation.x += 0.12 * b;
          }
        } else {
          // Mara & June, twenty years in: a nod and a lean on their beat
          body.current.rotation.y -= 0.2 * b;
          cp.rotation.y += 0.25 * b;
          cp.rotation.x += 0.1 * b;
        }
      }
      // the salt pass — one reach across the table on a long slow cycle
      if (saltArm.current) {
        const sc = (t * 0.05 + id * 0.53) % 1;
        const reach = !reduced && sc > 0.9 ? Math.sin(((sc - 0.9) / 0.1) * Math.PI) : 0;
        saltArm.current.rotation.x = 0.7 + reach * 0.85;
        saltArm.current.rotation.y = -reach * 0.55;
      }
    }
    // delivery lean-in: food lands, the room tips toward it — hardest at
    // the table it actually lands on. The landing is the delivery FIFO's
    // setdown arrival, not a render-clock guess.
    const arr = st.delivery.arrivals[st.delivery.arrivals.length - 1];
    if (!reduced && arr && body.current) {
      const dAge = st.serviceTime - arr.at;
      if (dAge >= 0 && dAge < 2.6) {
        const lean = Math.sin(Math.min(1, dAge / 0.5) * Math.PI * 0.5) * Math.min(1, Math.max(0, 2.6 - dAge));
        const amp = arr.trip.table === g.table ? 0.24 : 0.09;
        body.current.rotation.x += lean * amp;
        if (companion.current) companion.current.rotation.x += lean * amp;
      }
    }
  });
  if (!g) return null;
  const coat = criticFlagged && g.isCritic ? "#8a3ac0" : COATS[id % COATS.length];
  const shape = SHAPES[id % SHAPES.length];
  // the couple and the regulars are two-tops — Mara & June's subplot
  // plays on the COUPLE_FIGHT beats at whatever table they've taken
  const paired = g.kind === "couple" || g.kind === "regulars";
  const coat2 = COATS[(id + 2) % COATS.length];
  // LP seats a real bespoke figure — the painted bust is the control path
  const cp = !LIVING_PASS && paired ? companionParts(coat2, g.kind === "regulars") : null;
  return (
    <group
      position={[x, y, z]}
      userData={{ interact: { kind: "guest", id } }}
      onClick={(e) => {
        e.stopPropagation();
        // first-person play accuses through the locked centre cursor; the unlocked
        // click just takes the pass
        if (useGame.getState().firstPerson && document.pointerLockElement == null) return;
        flagGuest(id);
      }}
      onPointerOver={(e) => {
        e.stopPropagation();
        document.body.style.cursor = "pointer";
      }}
      onPointerOut={() => (document.body.style.cursor = "default")}
    >
      {/* Collage scale: these people are drawn slightly too big, which is
          the only way a face reads from the far side of the pass. */}
      <group ref={body} scale={scale * 1.45} visible={visible}>
        {/* fat invisible hit proxy — a head is a hard target from this camera */}
        <mesh position={[0, 0.95, 0]} visible={false}>
          <sphereGeometry args={[0.5, 8, 8]} />
          <meshBasicMaterial />
        </mesh>
        {/* seated diner: you see shoulders and head over the table edge */}
        <mesh position={[0, 0.95, 0]} castShadow>
          <boxGeometry args={[shape.shoulder, 0.16, 0.3]} />
          <meshStandardMaterial color={coat} emissive="#0d0b12" roughness={0.9} />
        </mesh>
        <mesh position={[0, 0.78, 0]}>
          <capsuleGeometry args={[shape.torsoR, shape.torsoL, 6, 10]} />
          <meshStandardMaterial color={coat} emissive="#0d0b12" roughness={0.9} />
        </mesh>
        {[-1, 1].map((s) => (
          <mesh key={s} position={[s * (shape.shoulder / 2 + 0.01), 0.72, 0.14]} rotation={[0.7, 0, s * 0.16]}>
            <capsuleGeometry args={[shape.armR, 0.24, 4, 8]} />
            <meshStandardMaterial color={coat} emissive="#0d0b12" roughness={0.9} />
          </mesh>
        ))}
        <mesh position={[0, 1.18, 0]}>
          <sphereGeometry args={[shape.head, 14, 14]} />
          <meshStandardMaterial color="#cf9d7c" emissive="#2a1c16" roughness={0.8} />
        </mesh>
        {/* hair — a dark cap so heads separate from the brigade toques;
            one guest wears a hat: the only unmistakable head in the row */}
        {shape.hat ? (
          <group position={[0, 1.26, -0.01]}>
            <mesh>
              <cylinderGeometry args={[shape.head * 1.5, shape.head * 1.6, 0.015, 14]} />
              <meshStandardMaterial color="#2a2018" roughness={0.9} />
            </mesh>
            <mesh position={[0, 0.05, 0]}>
              <cylinderGeometry args={[shape.head * 0.75, shape.head * 0.85, 0.09, 12]} />
              <meshStandardMaterial color="#33261c" roughness={0.9} />
            </mesh>
          </group>
        ) : (
          <mesh position={[0, 1.24, -0.02]}>
            <sphereGeometry args={[shape.head * 0.97, 12, 10, 0, Math.PI * 2, 0, Math.PI * shape.hairH]} />
            <meshStandardMaterial color={id % 2 ? "#241a18" : "#4a3424"} roughness={0.95} />
          </mesh>
        )}
        {/* the tell: phone raised to face, screen lit — only while a phone tell is live */}
        <group ref={phone} position={[0.17, 1.05, 0.22]} visible={false}>
          <mesh>
            <boxGeometry args={[0.07, 0.12, 0.015]} />
            <meshStandardMaterial color="#111" roughness={0.4} />
          </mesh>
          <mesh ref={flash} position={[0, 0, 0.012]}>
            <boxGeometry args={[0.055, 0.1, 0.004]} />
            <meshStandardMaterial
              color="#bcd0ff"
              emissive="#bcd0ff"
              emissiveIntensity={0}
            />
          </mesh>
        </group>
        {/* the other tell: a cream notebook raised over the table, pen out */}
        <group ref={notebook} position={[-0.12, 0.98, 0.26]} rotation={[-0.55, 0, 0.12]} visible={false}>
          <mesh>
            <boxGeometry args={[0.24, 0.018, 0.17]} />
            <meshStandardMaterial color="#2e2016" roughness={0.9} />
          </mesh>
          <mesh position={[0, 0.014, 0]}>
            <boxGeometry args={[0.21, 0.008, 0.145]} />
            <meshStandardMaterial color="#efe6d0" roughness={0.95} />
          </mesh>
          <mesh position={[0, 0.019, 0]}>
            <boxGeometry args={[0.005, 0.002, 0.145]} />
            <meshStandardMaterial color="#7a6a50" roughness={0.9} />
          </mesh>
          <mesh position={[0.15, 0.026, 0.02]} rotation={[0.5, 0, 0.5]}>
            <cylinderGeometry args={[0.006, 0.006, 0.1, 6]} />
            <meshStandardMaterial color="#1c1610" roughness={0.6} />
          </mesh>
        </group>
      </group>

      {/* the second chair — pair tables get a body with its own idle
          life; gestures ride this guest's tell clock in useFrame */}
      {paired && LIVING_PASS && (
        <group position={[-0.605, 0, 0.015]} rotation={[0, 0.52, 0]} scale={1.1}>
          <Companion
            regular={g.kind === "regulars"}
            glanceRef={glanceRef}
            floor={-y / 1.1}
            guestId={id}
            arrival={() => {
              const s = useGame.getState();
              const gg = s.guests.find((x) => x.id === id);
              return gg ? arrivalFor(s, id, gg.table) : null;
            }}
          />
        </group>
      )}
      {paired && cp && (
        <group ref={companion} position={[-0.62, 0, -0.14]} scale={scale * 1.32}>
          <mesh geometry={cp.mass} material={crewClothMat()} castShadow />
          <mesh geometry={cp.head} material={crewClothMat()} />
          <mesh geometry={cp.face} material={crewFaceMat()} />
          {/* the reach arm — the one that passes the salt */}
          <group ref={saltArm} position={[0.24, 1.01, 0.06]} rotation={[0.7, 0, 0]}>
            <mesh geometry={cp.arm} material={crewClothMat()} />
            <mesh position={[0, -0.56, 0.03]}>
              <cylinderGeometry args={[0.018, 0.022, 0.06, 8]} />
              <meshStandardMaterial color="#c9ccd2" metalness={0.6} roughness={0.4} />
            </mesh>
          </group>
          {/* the resting arm */}
          <mesh
            geometry={cp.arm}
            material={crewClothMat()}
            position={[-0.24, 1.01, 0.06]}
            rotation={[0.55, 0, -0.12]}
          />
        </group>
      )}

      {/* the actual round top now lives INSIDE the named table group so the
          ray probe hits the surface the plates claim — not a sibling */}
      {!LIVING_PASS && (
        <mesh position={[0, 0.62, 0.62]}>
          <cylinderGeometry args={[0.5, 0.5, 0.34, 18, 1, true]} />
          {/* the flagship starches 101's cloth — white, pressed, no excuses */}
          <meshStandardMaterial color={g?.table === hundredOne && venue >= 2 ? "#f7f2e6" : "#efe6d2"} roughness={1} side={2} />
        </mesh>
      )}
      {/* the bentwood chair under this diner — LP only, behind the body,
          legs on the seat's own floor trim */}
      {LIVING_PASS && <Seat floor={-y} seat={[0.44, 0.53, 0.46, 0.5, 0.54][id % 5]} z={[-0.18, 0.21, 0.0, 0.18, 0.02][id % 5]} />}
      {/* candle = visibility anchor; under LP the supper table dresses its
          own brass stick and only the live wick stays here */}
      {!LIVING_PASS && (
        <mesh position={[0.2, 0.86, 0.62]}>
          <cylinderGeometry args={[0.022, 0.026, 0.12, 8]} />
          <meshStandardMaterial color="#f0e4c8" roughness={0.9} />
        </mesh>
      )}
      <mesh ref={flame} position={LIVING_PASS ? [0.399, 1.016, 0.775] : [0.2, 0.955, 0.62]}>
        <sphereGeometry args={[0.02, 8, 8]} />
        <meshStandardMaterial color="#ffd9a0" emissive="#ffb04a" emissiveIntensity={3} />
      </mesh>
      {/* 101 wobbles: table 14 sits a degree off — until the flagship fixes it */}
      {g?.table === hundredOne && venue < 2 && (
        <mesh position={[0, 0.44, 0.62]} rotation={[0, 0, 0.06]}>
          <boxGeometry args={[0.1, 0.02, 0.1]} />
          <meshStandardMaterial color="#7a2a1a" roughness={0.9} />
        </mesh>
      )}
      {/* the table top: cover, and whatever the runner has actually set
          down — one named owner of the surface */}
      <group name={`Table-${g.table}`} position={[0, 0.825, 0.62]}>
        {/* the round surface itself — inside the named group at -.025 so
            the ray test lands on the cloth the plates claim */}
        {LIVING_PASS ? (
          <SupperTable id={g.table} floor={-y - 0.825} flagship={g?.table === hundredOne && venue >= 2} />
        ) : (
          <mesh position={[0, -0.025, 0]} castShadow>
            <cylinderGeometry args={[0.52, 0.52, 0.05, 18]} />
            <meshStandardMaterial color="#d9cdb6" roughness={0.85} />
          </mesh>
        )}
        {/* the setting: a real generated cover — plate, cutlery, bottle —
            laid on the cloth where the flat circle + dark stub used to be.
            When a course lands the cover gives way — one owner of the top */}
        {!(LIVING_PASS && (servedAtTable || settingDown || previewAtTable)) && (
          <PropBoundary fallback={null}>
            <Suspense fallback={null}>
              <RodinProp url={modelUrl("tablesetting.glb")} size={0.55} position={[0, 0, 0]} rotation={id * 1.7} flat />
            </Suspense>
          </PropBoundary>
        )}
        {LIVING_PASS && <LandedPlates guestId={id} settingDown={settingDown} />}
      </group>
    </group>
  );
}

/** Something on the far wall, so the window has depth rather than a void. */
const VENUE_DRESS = [
  { wall: "#4a3548", floor: "#221a22", wash: "#6a7ab8" as const, washI: 34, sconce: 9, sconceC: "#ffab5e" as const },
  { wall: "#54404a", floor: "#2a2024", wash: "#b08a5a" as const, washI: 40, sconce: 13, sconceC: "#ffab5e" as const },
  { wall: "#5f4a3a", floor: "#33262a", wash: "#ffd9a0" as const, washI: 46, sconce: 17, sconceC: "#ffd9a0" as const },
];

const WALK_CLIP = "human_000089";
const SERVE_CLIP = "human_000025";

/** The waiter's own playback. The shared crossfader can't pin the hips, and
 *  the generated serve clip carries root drift that walks the body off its
 *  tray path until it reads as disappearing. Own mixer, strict order every
 *  frame (update, then pin), hips locked to the bind pose, culling off — the
 *  body stays where the tray says it is. */
function WaiterBody({
  moving,
  trayRef,
  bend,
  servingRef,
  handling,
}: {
  moving: boolean;
  /** relay only: the carried board — the reach rig aims both hands at it */
  trayRef?: { current: Group | null };
  /** relay only: hip bow — written by the owner each frame, applied to the
   *  Spine bone so the feet stay planted */
  bend?: { current: number };
  /** relay only, paired loads: the row currently sliding to the cloth —
   *  the right hand rides it while the left keeps the board */
  servingRef?: { current: Group | null };
  /** relay only, paired loads: written by the owner before the visibility
   *  gate — `paired` widens the grip to the board's edges, `placing` puts
   *  the right hand on the row gliding to the cloth */
  handling?: { current: { paired: boolean; placing: boolean } };
}) {
  const { scene, animations } = useGLTF(modelUrl("characters/waiter.glb"));
  useDiningBounds(scene);
  const rig = useMemo(() => {
    const mixer = new AnimationMixer(scene);
    const actions = new Map<string, AnimationAction>();
    for (const clip of animations) {
      const a = mixer.clipAction(clip);
      a.setLoop(LoopRepeat, Infinity);
      actions.set(clip.name, a);
    }
    const found: { hips: Bone | null } = { hips: null };
    scene.traverse((o) => {
      if (!found.hips && (o as Bone).isBone && /hips/i.test(o.name)) found.hips = o as Bone;
      if ((o as SkinnedMesh).isSkinnedMesh || (o as Mesh).isMesh) o.frustumCulled = false;
    });
    const hips = found.hips;
    const bind = hips ? hips.position.clone() : null;
    const first = actions.get(WALK_CLIP) ?? (animations[0] ? actions.get(animations[0].name) : undefined);
    first?.reset().fadeIn(0.35).play();
    // Rodin bodies arrive centred on the origin (feet at −H/2), so placed at
    // y=0 half the body renders under the floor — the shipped v2 showed only
    // a torso on a sculpted cloth blade. Stand him on the floor from his own
    // bind-pose bounds, and normalise height to the crew (the raw gen runs
    // 1.84 m tall).
    const box = new Box3().setFromObject(scene);
    const h = Math.max(0.01, box.max.y - box.min.y);
    // relay only: a reach rig per arm, aimed at the carried board — created
    // on the bind pose, before any mixer write
    const hands = HATCH_RELAY
      ? ["Left", "Right"].flatMap((side) => {
          const arm = scene.getObjectByName(`${side}Arm`);
          const fore = scene.getObjectByName(`${side}ForeArm`);
          const hand = scene.getObjectByName(`${side}Hand`);
          return arm && fore && hand
            ? [
                {
                  reach: createReach(arm, fore, hand),
                  side: side === "Left" ? 1 : -1,
                  target: new Vector3(),
                },
              ]
            : [];
        })
      : [];
    const spine = HATCH_RELAY ? scene.getObjectByName("Spine") : null;
    return { mixer, actions, hips, bind, hands, spine, rawSpine: spine?.quaternion.clone(), scale: 1.72 / h, lift: -box.min.y * (1.72 / h) };
  }, [scene, animations]);
  const current = useRef<string | null>(WALK_CLIP);
  useEffect(() => {
    const name = moving ? WALK_CLIP : SERVE_CLIP;
    if (name === current.current) return;
    rig.actions.get(current.current ?? "")?.fadeOut(0.35);
    rig.actions.get(name)?.reset().fadeIn(0.35).play();
    current.current = name;
  }, [moving, rig]);
  useEffect(() => () => { rig.mixer.stopAllAction(); }, [rig]);
  useFrame((_, dt) => {
    const st = useGame.getState();
    if (st.paused || st.phase !== "service") return;
    // rewind the reaches before the mixer writes this frame — a paused
    // frame keeps the last aimed pose
    for (const { reach } of rig.hands) reach.restore();
    if (rig.spine && rig.rawSpine) rig.spine.quaternion.copy(rig.rawSpine);
    rig.mixer.update(Math.min(dt, 0.05));
    // pin AFTER the mixer writes: the clip's root drift stays in the file
    if (rig.hips && rig.bind) rig.hips.position.copy(rig.bind);
    // relay bow: pitch the spine above the pinned hips — the feet never
    // leave the floor, only the shoulders come to the board
    if (rig.spine && rig.rawSpine) {
      rig.rawSpine.copy(rig.spine.quaternion);
      rig.spine.rotateX(bend?.current ?? 0);
    }
    // aim both hands under the board — the tray cancels the root's yaw, so
    // the hand targets ride its local ±x at tray height. During the place
    // slide the wrists aim at the kitchen-facing edge of the board instead
    // of through the dishes.
    const tray = trayRef?.current;
    if (tray?.visible && tray.parent) {
      const yaw = tray.parent.rotation.y;
      // paired set-down: during the place slide the right hand rides the
      // row gliding to the cloth; the left stays under the board
      const row = handling?.current.placing ? servingRef?.current : null;
      const paired = handling?.current.paired ?? false;
      for (const { reach, side, target } of rig.hands) {
        if (row && side === -1) {
          row.getWorldPosition(target);
          target.x -= 0.09 * Math.cos(yaw);
          target.z += 0.09 * Math.sin(yaw);
          target.y -= 0.04;
          reach.aim(target, 1);
          continue;
        }
        // a paired board is wider — hold its edges lower and farther out,
        // clear of the plates instead of between them
        const grip = paired ? 0.235 : 0.145;
        tray.getWorldPosition(target);
        target.x += side * grip * Math.cos(yaw);
        target.z -= side * grip * Math.sin(yaw);
        const slide =
          tray.position.z > 0.42 ? Math.min(0.15, (tray.position.z - 0.42) * 0.4) : 0;
        target.x -= slide * Math.sin(yaw);
        target.z -= slide * Math.cos(yaw);
        target.y -= paired ? 0.09 : 0.06;
        reach.aim(target, 1);
      }
    }
  });
  return (
    <group scale={rig.scale} position={[0, rig.lift, 0]}>
      <primitive object={scene} />
    </group>
  );
}

/** The one body in the room that *moves through* space: a waiter crossing
 *  the floor between the tables and the far wall, tray up, pausing at
 *  tables. Guests breathe — but at 8 m their stillness is the read; a
 *  crossing body is the proof the room is inhabited. Render clock, so it
 *  never desyncs; pause-gated like every other ambient mover. */
function Waiter() {
  const g = useRef<Group>(null);
  const tray = useRef<Group>(null);
  const clock = useRef(0);
  const reduced = useReducedMotion();
  // motion state: walk clip between tables, standing idle during the serve
  // dwell. Flips are edge-detected so setState fires twice per loop, not
  // every frame.
  const [moving, setMoving] = useState(true);
  const movingRef = useRef(true);
  // waypoint walk: sweep the floor behind the seated row, pausing to serve
  // at whatever x the guests actually sit. The path returns on itself so
  // the loop wraps on the far side, never teleports across the window.
  //
  // Lane z = -8.7 is the aisle behind the tables. Measured with the posed
  // bounds() probe, not the placed transforms: the walk clip's stride reaches
  // ~0.55 m behind the centre, so the body's rear edge hits -9.25, and the
  // wall's dado rail fronts at -9.39 — 14 cm of air. On the guest side the
  // pinned diners reach about -7.8, leaving ~0.3 m. The old lane at -8.4 left
  // none: the waiter's drawn body reached -7.84 while guest-b's seat back sat
  // at -7.81 and guest-d's drifting clip at -8.03, so he clipped the row.
  // Anything that moves the seat row back has to move this with it.
  // seat x's from the shared layout; the walk returns on itself so the
  // loop wraps on the far side, never teleports across the window.
  const stops = [...SEAT_ANCHORS.map(([x]) => x), ...SEAT_ANCHORS.map(([x]) => x).slice(1, -1).reverse()];
  useFrame((_, dt) => {
    const st = useGame.getState();
    if (st.paused || st.phase !== "service" || !g.current) return;
    if (!reduced) clock.current += Math.min(dt, 0.05);
    const t = clock.current;
    // ~45s loop across the whole floor: a walk leg, then a short serve
    const SEG = 45 / (stops.length - 1);
    const pos = (t % 45) / SEG;
    const leg = Math.min(stops.length - 2, Math.floor(pos));
    const frac = pos - leg;
    // ease each leg, and dwell ~20% of it standing at the table
    const move = Math.min(1, frac / 0.8);
    const e = move * move * (3 - 2 * move);
    const x = stops[leg] + (stops[leg + 1] - stops[leg]) * e;
    const walking = frac < 0.8 && e > 0.02 && e < 0.98;
    if (walking !== movingRef.current) {
      movingRef.current = walking;
      setMoving(walking);
    }
    g.current.position.x = x;
    g.current.position.y = reduced ? 0 : Math.abs(Math.sin(t * 7)) * 0.035 * (walking ? 1 : 0);
    g.current.rotation.y = walking ? (stops[leg + 1] > stops[leg] ? Math.PI / 2 : -Math.PI / 2) * 0.9 : Math.PI;
    // tray rides steady: high and level while walking, dips on the serve
    if (tray.current) {
      const serve = walking ? 0 : Math.sin(Math.min(1, (frac - 0.8) / 0.2) * Math.PI);
      tray.current.rotation.x = reduced ? 0 : -serve * 0.4;
      tray.current.position.y = reduced ? 1.18 : 1.18 - serve * 0.12;
    }
  });
  return (
    <group ref={g} position={[SEAT_ANCHORS[0][0], 0, WAITER_LANE_Z]}>
      {/* Pinned-hips body: walk clip between tables, standing serve during
          the dwell. The tray arm and code-driven path stay — the body can
          no longer drift off them. */}
      <WaiterBody moving={moving} />
      {/* tray arm: raised, flat, carrying the room's proof of service */}
      <group ref={tray} position={[0.26, 1.18, 0.1]}>
        <mesh position={[0, -0.14, 0]} rotation={[0.9, 0, 0]}>
          <capsuleGeometry args={[0.04, 0.22, 4, 8]} />
          <meshStandardMaterial color="#e8e2d4" roughness={0.9} />
        </mesh>
        <mesh position={[0, 0.02, 0.06]}>
          <cylinderGeometry args={[0.16, 0.16, 0.018, 16]} />
          <meshStandardMaterial color="#3a3630" metalness={0.5} roughness={0.4} />
        </mesh>
        <mesh position={[0.05, 0.06, 0.06]}>
          <cylinderGeometry args={[0.02, 0.015, 0.07, 8]} />
          <meshStandardMaterial color="#7a2a3a" roughness={0.4} />
        </mesh>
      </group>
      <mesh position={[-0.24, 0.95, 0]} rotation={[0.4, 0, 0.2]}>
        <capsuleGeometry args={[0.04, 0.26, 4, 8]} />
        <meshStandardMaterial color="#e8e2d4" roughness={0.9} />
      </mesh>
    </group>
  );
}

/** The relay's room leg: the same waiter body, now carrying the real
 *  payload — the tray that staged on the hatch shelf. He lifts at his
 *  aisle stand, walks the sampled room leg, glides the board down onto
 *  the table top and returns empty. The board cancels the root's yaw so
 *  the payload stays square to the room; the reach rig aims both hands
 *  under it. Reduced motion: hidden like the commis — the arrival still
 *  lands, there is just no carrier to watch. */
function RelayWaiter() {
  const g = useRef<Group>(null), tray = useRef<Group>(null);
  const bend = useRef(0);
  const serving = useRef<Group>(null);
  // paired-load flags for the arm solver — written every frame before the
  // board's visibility gate so the grip never lags the payload
  const handling = useRef({ paired: false, placing: false });
  const reduced = useReducedMotion();
  const trip = useGame((s) => {
    const w = s.delivery.relay?.waiter;
    return w && (w.nextStop || w.id !== s.delivery.arrivals.at(-1)?.trip.id) ? w : null;
  });
  // a paired load: true once the first stop's own row has landed — the
  // serving row leaves the board, the onward row stays
  const unloaded = useGame(
    (s) =>
      !!s.delivery.relay?.waiter &&
      s.delivery.relay.waiter.id === s.delivery.arrivals.at(-1)?.trip.id,
  );
  const target = useMemo(() => new Vector3(), []);
  const [moving, setMoving] = useState(false);
  const walking = useRef(false);
  useFrame((_, dt) => {
    const s = useGame.getState(), root = g.current, board = tray.current;
    if (!root || !board || s.paused) return;
    root.visible = s.phase === "service";
    const w = s.delivery.relay?.waiter;
    const sm = w ? sampleTrip(w, s.serviceTime) : null;
    const paired = !!w && (!!w.nextStop || w.fromTable != null);
    handling.current.paired = paired;
    handling.current.placing = sm?.phase === "place";
    const pos = sm?.pos ?? RELAY_WAITER;
    // the deck's +0.26 lives on the parent group — apply it exactly once
    root.position.set(pos[0], pos[1] - 0.26, pos[2]);
    // Step in on the room side of the sill. The hands alone can't span
    // the metre from the aisle to the board, so bow from the hips first.
    const incoming = s.delivery.relay?.shelf;
    const settling =
      sm?.phase === "return" ? MathUtils.smoothstep(sm.progress, 0.75, 1) : sm ? 0 : 1;
    const liftWeight =
      sm?.phase === "lift" ? 1 - MathUtils.smoothstep(sm.progress, 0, 1) : 0;
    const ready = incoming
      ? MathUtils.smoothstep(s.serviceTime - incoming.handedAt!, 0, SHELF_DWELL)
      : 0;
    root.position.z += 0.27 * (settling + liftWeight);
    const place =
      sm?.phase === "place"
        ? MathUtils.smoothstep(sm.progress, 0, 1)
        : sm?.phase === "release"
          ? 1 - MathUtils.smoothstep(sm.progress, 0, 1)
          : 0;
    bend.current = 0.92 * (settling * ready + liftWeight) + 1.24 * place;
    const turn = (sm?.yaw ?? 0) - root.rotation.y;
    root.rotation.y +=
      Math.atan2(Math.sin(turn), Math.cos(turn)) * (1 - Math.exp(-10 * Math.min(dt, 0.05)));
    const walk = sm?.phase === "carry" || sm?.phase === "return";
    if (walk !== walking.current) { walking.current = walk; setMoving(walk); }
    // a paired board stays put through the first release — it still holds
    // the onward row; it only leaves the frame at the final set-down
    board.visible =
      !!w &&
      !!sm &&
      (!!w.nextStop ||
        (sm.phase !== "release" &&
          sm.phase !== "return" &&
          s.delivery.arrivals.at(-1)?.trip.id !== w.id));
    if (!board.visible || !w || !sm) return;
    // level board: local yaw cancels the root's, so the payload reads
    // square to the room wherever he turns
    board.rotation.y = -root.rotation.y;
    board.position.set(0, 1.12, 0.42);
    if (sm.phase === "lift" || (sm.phase === "place" && !paired)) {
      const lift = sm.phase === "lift";
      const dest = lift ? RELAY_SHELF : tableTop(w.table - 10);
      target.set(...dest);
      if (!lift) {
        target.y += 0.012;
        if (w.kind === "bread") { target.x += 0.3; target.z -= 0.24; }
      }
      root.worldToLocal(target);
      const t = lift ? 1 - sm.progress : sm.progress;
      board.position.lerp(target, t * t * (3 - 2 * t));
    }
    // paired set-down: the board stays level at carry height — only the
    // stop's own row glides to the cloth, with a small rise-and-settle
    if (paired && serving.current) {
      const row = serving.current;
      row.position.set(0, 0, w.nextStop ? -TRAY_ROW : TRAY_ROW);
      if (sm.phase === "place") {
        target.set(...tableTop(w.table - 10));
        target.y += 0.012;
        board.worldToLocal(target);
        const t = MathUtils.smoothstep(sm.progress, 0, 1);
        row.position.lerp(target, t);
        row.position.y += 0.1 * Math.sin(Math.PI * t);
      }
    }
  }, -1);
  if (reduced) return null;
  return (
    <group name="RelayWaiter" ref={g} position={[RELAY_WAITER[0], 0, RELAY_WAITER[2]]} visible={false}>
      <PropBoundary fallback={null}>
        <Suspense fallback={null}>
          <WaiterBody
            moving={moving}
            trayRef={tray}
            bend={bend}
            servingRef={serving}
            handling={handling}
          />
        </Suspense>
      </PropBoundary>
      <group name="WaiterTray" ref={tray} visible={false}>
        {trip &&
          (trip.nextStop || trip.fromTable != null ? (
            <>
              <TrayCarry n={4} />
              {!unloaded && (
                <group
                  ref={serving}
                  position={[0, 0, trip.nextStop ? -TRAY_ROW : TRAY_ROW]}
                >
                  <TripPlates trip={trip} />
                </group>
              )}
              {trip.nextStop && (
                <group position={[0, 0, TRAY_ROW]}>
                  <TripPlates trip={trip.nextStop} />
                </group>
              )}
            </>
          ) : (
            <LoadedTray trip={trip} />
          ))}
      </group>
    </group>
  );
}

function FarWall({ venue = 0 }: { venue?: number }) {
  const d = VENUE_DRESS[Math.min(2, venue)];
  const sconces = useRef<(Group | null)[]>([]);
  useFrame(({ clock }) => {
    // ambient scheduler: each sconce breathes on its own slow timer with an
    // occasional dip — candle-grade flicker, never strobe. Urgent channel
    // (phone flash, fire, dying tickets) stays fast + bright by contrast.
    const t = clock.elapsedTime;
    sconces.current.forEach((g, i) => {
      if (!g) return;
      const dipCycle = (t * 0.05 + i * 0.61) % 1;
      const dip = dipCycle > 0.92 ? Math.sin((dipCycle - 0.92) / 0.08 * Math.PI) * 0.25 : 0;
      g.scale.setScalar(1 + Math.sin(t * 1.3 + i * 2.4) * 0.02 - dip * 0.06);
    });
  });
  return (
    <group position={[0, 0, DINING_FAR_WALL_Z]}>
      <StaticMerge>
      <mesh position={[0, 2.4, 0]} receiveShadow>
        <boxGeometry args={[17, 5, 0.3]} />
        <meshStandardMaterial color={d.wall} roughness={0.92} />
      </mesh>
      {/* a dado rail carries the room at eye height */}
      <mesh position={[0, 1.05, 0.18]}>
        <boxGeometry args={[17, 0.08, 0.06]} />
        <meshStandardMaterial color="#2a1d28" roughness={0.9} />
      </mesh>
      {/* sconces: warm points that tell you the room continues. Living
          Pass: the windows take ±4.2, so the sconces move outboard into
          the new bays beside the prints */}
      {(LIVING_PASS ? [-6.2, 6.2] : [-4.2, 4.2]).map((x, i) => (
        <group key={x} position={[x, 2.5, 0.25]} ref={(g) => { sconces.current[i] = g; }} userData={{ staticMerge: false }}> 
          <mesh>
            <cylinderGeometry args={[0.04, 0.05, 0.24, 8]} />
            <meshStandardMaterial color="#c9a24a" metalness={0.5} roughness={0.35} />
          </mesh>
          <mesh position={[0, 0.16, 0]}>
            <sphereGeometry args={[0.07, 10, 10]} />
            <meshStandardMaterial color="#ffd9a0" emissive="#ffb04a" emissiveIntensity={2.4} />
          </mesh>
        </group>
      ))}
      </StaticMerge>
    </group>
  );
}

/** Rodin-pipeline guest body with state-driven clips: the base clip loops
 *  normally; while this guest's tell is live the reaction clip crossfades in
 *  (restless jiggle, nervous foot, dejected slump — whatever the cast sheet
 *  picked for them). Reads the same guest state the capsule body uses. */
export function GuestGLB({
  id, file, base, tell, fight, makeup, ...props
}: { id: number; file: string; base: string; tell: string; fight?: string; makeup?: string } & Omit<React.ComponentProps<typeof CharacterGLB>, "url" | "clip">) {
  const guest = useGameEq(
    (s) => s.guests.find((g) => g.id === id),
    (a, b) =>
      a === b ||
      (!a && !b) ||
      (!!a &&
        !!b &&
        a.table === b.table &&
        a.tellAt === b.tellAt &&
        a.tellKind === b.tellKind),
  );
  const feed = useGame((s) => s.feed);
  // a derived boolean: it flips exactly when the staged tell starts and ends
  const telling = useGame((s) => {
    const g = s.guests.find((x) => x.id === id);
    if (!g) return false;
    if (tellShowing(s.serviceTime - g.tellAt)) return true;
    // the room glances at a plate being tasted — the table, then its neighbours
    const e = s.tasteEcho;
    if (!e) return false;
    const age = s.serviceTime - e.at;
    return age >= 0.4 && age < 3.2 && Math.abs(e.table - g.table) <= 1;
  });
  // the couple's arc, read off their own beat lines like the capsule body
  // does: a fight pulls the sad clip, making up pulls the warm one
  let clip = telling ? tell : base;
  if (telling && guest && (fight || makeup)) {
    for (let i = feed.length - 1; i >= 0; i--) {
      const f = feed[i].text;
      if (!f.startsWith(`Table ${guest.table} `)) continue;
      if (f.includes("fighting") || f.includes("crying")) {
        if (fight) clip = fight;
        break;
      }
      if (f.includes("made up")) {
        if (makeup) clip = makeup;
        break;
      }
    }
  }
  return (
    <CharacterGLB
      url={modelUrl(`characters/${file}.glb`)}
      clip={clip}
      fade={0.45}
      pinRoot
      detail={file === "guest-a" ? undefined : file}
      {...props}
    />
  );
}

/** One signature prop per tier, mounted where the eye lands on the far wall:
 *  the charger says street trade, the sconce says a bistro trying, the cloche
 *  under nothing says flagship. A promotion reads as an object arriving,
 *  not a light changing. */
const VENUE_PROP = [
  { url: "venue/venue-stall-charger.glb", size: 0.9, position: [-5.4, 0.02, -8.9], rotation: 0.4 },
  { url: "venue/venue-sconce.glb", size: 0.5, position: [-5.4, 2.35, -9.35], rotation: 0 },
  { url: "venue/venue-flagship-cloche.glb", size: 0.55, position: [-5.4, 0.78, -8.9], rotation: -0.3 },
] as const;

function VenueSignatureProp({ venue }: { venue: number }) {
  const prop = VENUE_PROP[Math.min(2, venue)];
  return (
    <RodinProp
      url={modelUrl(prop.url)}
      size={prop.size}
      position={[...prop.position]}
      rotation={prop.rotation}
    />
  );
}

/** one glance channel per seat — DinerFX writes it, the hidden Guest's
 *  companion figure reads it in its own useFrame */
const seatGlance = Array.from({ length: 5 }, () => ({ current: 0 }));
const HIP_PIVOT_Y = [0.75, 0.774, 0.75, 0.657, 0.989];

/** the latest set-down for this guest at their own table — matched on the
 *  resolved recipient AND the table number, or it is someone else's plate */
function arrivalFor(s: ReturnType<typeof useGame.getState>, guestId: number, table: number): Arrival | null {
  for (let i = s.delivery.arrivals.length - 1; i >= 0; i--) {
    const a = s.delivery.arrivals[i];
    if (a.trip.guestId === guestId && a.trip.table === table) return a;
  }
  return null;
}

/** Living Pass: the seat's own response to food landing — the visible body
 *  leans in to examine, and a real fork in his actual hand reaches the plate
 *  and meets his face ~1.5 s after setdown: a nod for nectar/delight, a
 *  closer inspect for fine, a recoil for horror, and a second bite only
 *  when the food earns it. A live tell always owns the body first. Every
 *  transform restores when the beat is over or service ends. */
function DinerFX({
  seat,
  guestId,
  children,
}: {
  seat: number;
  guestId: number;
  children: React.ReactNode;
}) {
  const g = useRef<Group>(null);
  const reduced = useReducedMotion();
  useFrame((_, dt) => {
    if (!LIVING_PASS) return;
    const st = useGame.getState();
    const root = g.current;
    if (!root) return;
    const preview =
      SIGNATURE_SERVICE && st.taste?.guestId === guestId ? st.taste : null;
    // a paused frame holds the pose — except the optional first-bite preview,
    // which is a wall-clock vignette while service itself remains frozen
    if (st.paused && !preview) return;
    const step = Math.min(dt, 0.05);
    const damp = 1 - Math.exp(-6 * step);
    // the diner's actual table — guests migrate between venues
    const table = st.guests.find((x) => x.id === guestId)?.table ?? -1;
    const a = table >= 0 ? arrivalFor(st, guestId, table) : null;
    let lean = 0;
    let recoil = 0;
    let nod = 0;
    if (preview) {
      const age = Math.max(0, (performance.now() - preview.startedAt) / 1000);
      const band = preview.band;
      if (reduced) {
        // reduced motion keeps the same legible attitudes as held poses
        lean = band === "horror" ? 0 : age < 2.15 ? 0.16 : 0.2;
        recoil = band === "horror" && age >= 2.15 ? 0.24 : 0;
      } else {
        const examine = MathUtils.smoothstep(age, 0.12, 0.8) * 0.18;
        const verdictW = MathUtils.smoothstep(age, 2.1, 2.75);
        if (band === "nectar" || band === "delight") {
          // sit back with the answer — delight is a release, not a continued hunch
          lean = examine * (1 - 0.58 * verdictW);
        } else if (band === "horror") {
          lean = examine * (1 - 0.75 * verdictW);
        } else {
          lean = examine;
        }
        if (age >= 2.15) {
          if (band === "nectar" || band === "delight") {
            nod = Math.sin(Math.min(1, (age - 2.15) / 1.1) * Math.PI * 2) * 0.08;
          } else if (band === "fine") {
            lean += Math.sin(Math.min(1, (age - 2.15) / 1.0) * Math.PI) * 0.09;
          } else {
            recoil = Math.min(1, (age - 2.15) / 0.4) * 0.32;
          }
        }
      }
    } else if (
      !reduced &&
      st.phase === "service" &&
      a &&
      a.trip.kind === "course" &&
      // the reaction is a bounded beat, not a held lean
      st.serviceTime - a.at < 4.5 &&
      // a live tell owns the body — the reaction never fights the 3.5 s beat
      !tellShowing(st.serviceTime - (st.guests.find((x) => x.id === guestId)?.tellAt ?? -99))
    ) {
      const age = st.serviceTime - a.at;
      const band = bandOf(a.trip.plates[0]?.quality ?? 0);
      // lean in to examine over the first 1.5 s
      lean = Math.min(1, age / 1.5) * 0.2;
      if (age >= 1.5) {
        if (band === "nectar" || band === "delight") {
          nod = Math.sin(Math.min(1, (age - 1.5) / 1.1) * Math.PI * 2) * 0.07;
        } else if (band === "fine") {
          lean += Math.sin(Math.min(1, (age - 1.5) / 1.0) * Math.PI) * 0.09;
        } else {
          recoil = Math.min(1, (age - 1.5) / 0.4) * 0.32;
        }
      }
    }
    // the companion's delayed glance at a plate that just landed — or at the
    // exact preview plate while the room is paused for the tasting
    seatGlance[seat].current = preview
      ? reduced
        ? 0.24
        : Math.sin(Math.min(1, Math.max(0, (performance.now() - preview.startedAt) / 1000 - 0.45) / 0.8) * Math.PI) * 0.34
      : !st.paused && !reduced && a && a.trip.kind === "course"
        ? Math.sin(Math.min(1, Math.max(0, st.serviceTime - a.at - 0.8) / 0.8) * Math.PI) * 0.3
        : 0;
    // transforms always damp back to rest — nothing sticks after the beat
    const pitch = lean - recoil;
    root.rotation.x += (pitch - root.rotation.x) * damp;
    const hipPivotZ = pitch > 0 ? -Math.sin(pitch) * (HIP_PIVOT_Y[seat] ?? 0.75) : -recoil * 0.06;
    root.position.z += (hipPivotZ - root.position.z) * damp;
    root.rotation.y += (nod * 0.6 - root.rotation.y) * damp;
  });
  if (!LIVING_PASS) return <>{children}</>;
  return (
    <group>
      <group ref={g}>{children}</group>
      {/* the bite rig runs after the GLB's own useFrame so the bone reads
          are this frame's pose, not last frame's */}
      <ForkFX root={g} guestId={guestId} />
    </group>
  );
}

/** Drive the fork from the moving palm. Restore the sampled pose before each mixer update. */
// measured head-local lip seams per rig guestId, a fixed world fork grip and
// an elbow pole that keeps the forearm off the face
const LIPS = [
  new Vector3(0, 0.03, 0.18),
  new Vector3(0, 0.044, 0.146),
  new Vector3(0, 0.064, 0.165),
  new Vector3(0, 0.012, 0.28),
  new Vector3(0, 0.115, 0.12),
];
const FORK_LENGTH = 0.158;
const ELBOW_POLE = new Vector3(-1, -0.6, -0.15);
const TASTING_HEAD = new Quaternion().setFromEuler(new Euler(0.22, -0.075, 0, "YXZ"));

function ForkFX({
  root,
  guestId,
}: {
  root: { current: Group | null };
  guestId: number;
}) {
  const fork = useRef<Group>(null);
  const morsel = useRef<Mesh>(null);
  const reduced = useReducedMotion();
  const rig = useRef<{
    searched: boolean;
    hand: Object3D | null;
    head: Object3D | null;
    arm: Object3D | null;
    fore: Object3D | null;
    finger: Object3D | null;
    reach: ReturnType<typeof createReach> | null;
  }>({ searched: false, hand: null, head: null, arm: null, fore: null, finger: null, reach: null });
  const w = useRef({
    hand: new Vector3(),
    mouth: new Vector3(),
    plate: new Vector3(),
    target: new Vector3(),
    wrist: new Vector3(),
    dir: new Vector3(),
    palm: new Vector3(),
    finger: new Vector3(),
    scale: new Vector3(),
    headQ: new Quaternion(),
    handQ: new Quaternion(),
    parentQ: new Quaternion(),
    delta: new Quaternion(),
    applied: false,
  });

  // rewind the arm BEFORE the GLB's mixer writes this frame — priority -1
  // runs ahead of the model's own hooks; a paused frame keeps the last pose
  useFrame(() => {
    const st = useGame.getState();
    if (st.paused && !(SIGNATURE_SERVICE && st.taste?.guestId === guestId)) return;
    rig.current.reach?.restore();
    const u = w.current,
      r = rig.current;
    if (u.applied && r.head && r.hand) {
      r.head.quaternion.copy(u.headQ);
      r.hand.quaternion.copy(u.handQ);
      u.applied = false;
    }
  }, -1);

  useFrame(({ scene }) => {
    const s = useGame.getState();
    const host = root.current;
    const f = fork.current;
    if (!host || !f) return;
    const r = rig.current;
    const preview =
      SIGNATURE_SERVICE && s.taste?.guestId === guestId ? s.taste : null;
    // a paused frame keeps the last pose — except this guest's preview bite,
    // which is explicitly presentation-only while service is frozen
    if (s.paused && !preview) return;
    if ((reduced && !preview) || s.phase !== "service") {
      f.visible = false;
      return;
    }
    if (!r.searched) {
      host.traverse((o: Object3D) => {
        if (o.name === "RightHand") r.hand = o;
        else if (o.name === "Head") r.head = o;
        else if (o.name === "RightArm") r.arm = o;
        else if (o.name === "RightForeArm") r.fore = o;
        else if (o.name === "RightHandIndex1") r.finger = o;
      });
      // settled only once the rig is really loaded; until then keep
      // searching — a guest that loads late still gets its fork
      if (r.hand && r.head && r.arm && r.fore) {
        r.reach = createReach(r.arm, r.fore, r.hand);
        r.searched = true;
      }
    }
    if (!r.reach || !r.hand || !r.head || !r.finger) {
      f.visible = false;
      return;
    }
    const gstate = s.guests.find((x) => x.id === guestId);
    let t: number;
    let dish: Object3D | null | undefined;
    if (preview) {
      // the preview plate is the immutable dispatch plate, rendered by name;
      // service-time arrivals and lastDelivery play no part in this bite
      dish = scene.getObjectByName(`PreviewPlate-${preview.ticketId}`);
      if (!dish) {
        f.visible = false;
        return;
      }
      // pickup begins inside the bite beat; the crest is at the table by ~1.9 s
      t = Math.max(0, (performance.now() - preview.startedAt) / 1000) - 1.56;
    } else {
      const a = gstate ? arrivalFor(s, guestId, gstate.table) : null;
      const tellLive = gstate ? tellShowing(s.serviceTime - gstate.tellAt) : false;
      if (!a || a.trip.kind !== "course" || tellLive || !gstate) {
        f.visible = false;
        return;
      }
      const age = s.serviceTime - a.at;
      const band = bandOf(a.trip.plates[0]?.quality ?? 0);
      // bite ~1.5 s after setdown; good food earns a second at ~3.4 s
      const again = (band === "nectar" || band === "delight") && age >= 2.86;
      t = age - (again ? 3.4 : 1.5);
      // the rendered first plate owns the bite — the named group carries the
      // linked-chunk offset and scale already
      const first = a.trip.plates[0];
      dish = first && scene.getObjectByName(`ServedPlate-${first.ticketId}`);
      if (!dish) {
        f.visible = false;
        return;
      }
    }
    if (t < -0.48 || t > 0.8 || !r.head.parent || !r.hand.parent) {
      f.visible = false;
      return;
    }
    const u = w.current;
    dish.getWorldPosition(u.plate);
    if (reduced && preview) {
      // reduced motion keeps a stable table-setting pose: the fork lies
      // across the finished plate and no arm bones are re-posed
      u.plate.y += 0.028;
      u.plate.x -= 0.025;
      u.plate.z += 0.01;
      f.visible = true;
      f.position.copy(u.plate);
      f.parent!.worldToLocal(f.position);
      u.target.set(u.plate.x + 0.1, u.plate.y + 0.002, u.plate.z + 0.12);
      f.lookAt(u.target);
      if (morsel.current) morsel.current.visible = false;
      return;
    }
    const engage = MathUtils.smoothstep(t, -0.48, -0.1) * (1 - MathUtils.smoothstep(t, 0.7, 0.8));
    const bite = MathUtils.smoothstep(t, 0, 0.37) * (1 - MathUtils.smoothstep(t, 0.47, 0.7));
    u.plate.y += 0.022;
    u.headQ.copy(r.head.quaternion);
    u.handQ.copy(r.hand.quaternion);
    u.applied = true;
    // only the recurring hero at seat 3 has this extreme idle slump — bring
    // his eyes over the plate at the peak; other rigs keep the authored clip
    if (guestId === 3) {
      r.head.parent.getWorldQuaternion(u.parentQ).invert().multiply(TASTING_HEAD);
      r.head.quaternion.slerp(u.parentQ, engage * (0.52 + 0.4 * bite));
    }
    r.head.localToWorld(u.mouth.copy(LIPS[guestId]));
    u.target.copy(u.plate).lerp(u.mouth, bite);
    u.target.y += 0.16 * bite * (1 - bite);
    // direction from the grip towards the tines — tilt down to the dish, then
    // approach the lips from the side; forearm and palm stay below the eyes
    u.dir.set(0.79, -0.5 + 0.83 * bite, -0.55).normalize();
    u.palm.set(0.88, 0.08 + 0.3 * bite, 0.32).normalize();
    r.hand.getWorldPosition(u.hand);
    r.finger.getWorldPosition(u.finger);
    const span = u.hand.distanceTo(u.finger) * 0.82;
    u.wrist.copy(u.target).addScaledVector(u.dir, -FORK_LENGTH).addScaledVector(u.palm, -span);
    r.reach.aim(u.wrist, engage, ELBOW_POLE);
    r.hand.getWorldPosition(u.hand);
    r.finger.getWorldPosition(u.finger);
    u.delta.setFromUnitVectors(u.finger.sub(u.hand).normalize(), u.palm);
    r.hand.parent.getWorldQuaternion(u.parentQ);
    u.delta.multiply(u.parentQ).premultiply(u.parentQ.invert());
    r.hand.quaternion.slerp(u.parentQ.copy(r.hand.quaternion).premultiply(u.delta), engage);
    r.finger.getWorldPosition(u.finger);
    f.visible = t >= -0.1 && t <= 0.7;
    f.position.copy(u.hand).lerp(u.finger, 0.82);
    f.parent!.worldToLocal(f.position);
    f.lookAt(u.target);
    f.parent!.getWorldScale(u.scale);
    f.scale.setScalar(1 / u.scale.x);
    // the morsel rides the upswing only — eaten at the peak
    if (morsel.current) morsel.current.visible = t >= 0 && t < 0.4;
  });
  const silverware = useMemo(() => {
    const k = new Kit();
    k.oval("#625449", [0, 0, -0.004], [0.009, 0.006, 0.043]);
    k.add(new BoxGeometry(0.008, 0.005, 0.1), "#e1d6bf", [0, 0, 0.067]);
    k.add(new BoxGeometry(0.026, 0.005, 0.021), "#e1d6bf", [0, 0, 0.115]);
    for (let i = 0; i < 4; i++)
      k.add(new BoxGeometry(0.0035, 0.004, 0.034), "#efe6d2", [(i - 1.5) * 0.007, 0, FORK_LENGTH - 0.017]);
    return k.finish();
  }, []);
  return (
    <group ref={fork} name={`DinerFork-${guestId}`} visible={false}>
      <mesh geometry={silverware} material={supperMetal()} />
      <group name="ForkTip" position={[0, 0, FORK_LENGTH]} />
      <mesh ref={morsel} position={[0, 0.012, 0.145]}>
        <sphereGeometry args={[0.016, 8, 6]} />
        <meshStandardMaterial color="#a4552e" roughness={0.8} />
      </mesh>
    </group>
  );
}

/** The plates that have landed at this guest's own table — inside the
 *  Guest's unscaled table frame, on the named top. A bread basket joins at
 *  the side without clearing the course; linked trips of one course share
 *  the top with offsets rather than overwriting each other. */
function LandedPlates({ guestId, settingDown }: { guestId: number; settingDown: boolean }) {
  const arrivals = useGame((s) => s.delivery.arrivals);
  const inService = useGame((s) => s.phase === "service");
  const table = useGame((s) => s.guests.find((x) => x.id === guestId)?.table ?? -1);
  // grouped loads only: while any new course's row slides onto this cloth
  // (the Guest's own set-down read — never a second sampleTrip) the
  // previous course steps aside; bread and linked chunks are preserved
  const replacing = useGame((s) => {
    const w = s.delivery.relay?.waiter;
    return !!(s.delivery.grouped && settingDown && w && !w.linked);
  });
  const previewTicket = useGame((s) =>
    SIGNATURE_SERVICE && s.taste ? s.taste.ticketId : -1,
  );
  const { course, bread } = useMemo(() => {
    const course: Trip[] = [];
    let bread: Trip | null = null;
    for (let i = arrivals.length - 1; i >= 0; i--) {
      const a = arrivals[i];
      if (a.trip.guestId !== guestId || a.trip.table !== table) continue;
      if (a.trip.kind === "bread") {
        if (!bread) bread = a.trip;
        continue;
      }
      // newest course batch first; stop at the previous course's id
      if (course.length && a.trip.courseId !== course[0].courseId) break;
      course.unshift(a.trip);
    }
    // If the real tray landed before the optional preview was opened, the
    // landed copy visually yields to the immutable preview plate. State is
    // untouched; when the vignette closes the same physical plate returns.
    return {
      course: course.map((trip) =>
        previewTicket >= 0 && trip.plates.some((p) => p.ticketId === previewTicket)
          ? { ...trip, plates: trip.plates.filter((p) => p.ticketId !== previewTicket) }
          : trip,
      ).filter((trip) => trip.plates.length > 0),
      bread,
    };
  }, [arrivals, guestId, table, previewTicket]);
  if (!inService || table < 0) return null;
  const n = course.length;
  return (
    <group>
      {!replacing && course.map((t, i) => (
        <group
          key={t.id}
          position={[i * 0.36 - (n - 1) * 0.18, 0.012, 0]}
          scale={n > 1 ? 0.82 : 1}
        >
          <TripPlates trip={t} />
        </group>
      ))}
      {bread && (
        <group position={[0.3, 0.012, -0.24]}>
          <TripPlates trip={bread} />
        </group>
      )}
    </group>
  );
}

export default function DiningRoom() {
  const venue = useGame((s) => s.career.venue);
  const d = VENUE_DRESS[Math.min(2, venue)];
  // LP: dark plank floor, one texture for the whole deck, per-venue tint
  const wood = useMemo(() => {
    if (!LIVING_PASS) return null;
    const t = woodFloorTexture();
    t.repeat.set(4.2, 2.4);
    return t;
  }, []);
  useEffect(() => () => wood?.dispose(), [wood]);
  return (
    <group position={[0, 0.26, 0]}>
      <VenueSignatureProp venue={venue} />
      {/* dining room floor: the stars repaint it — stall concrete to flagship boards.
          Living Pass: real planks, worn traffic lanes, covering the deck
          wall-to-wall (the wall is 17 wide, the deck ends at its face) */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, LIVING_PASS ? -8.3 : -8.4]} receiveShadow>
        <planeGeometry args={[LIVING_PASS ? 17 : 16, LIVING_PASS ? 6.9 : 9]} />
        {LIVING_PASS && wood ? (
          <meshStandardMaterial map={wood} color={LP_DRESS[Math.min(2, venue)].floor} roughness={0.9} />
        ) : (
          <meshStandardMaterial color={d.floor} roughness={0.95} />
        )}
      </mesh>
      {LIVING_PASS && <DiningShell venue={venue} />}
      {LIVING_PASS && <DiningLightDecals />}
      <FarWall venue={venue} />
      <BackdropBar />
      <DiningDressing />
      {/* relay only: the room leg's real waiter replaces the ambient
          crossing loop — he serves what actually landed on the shelf */}
      {HATCH_RELAY ? <RelayWaiter /> : <Waiter />}
      {/* ceiling wash warms as the room moves up — gold by the flagship */}
      <pointLight position={[0, 4.2, -8.2 + ROOM_SHIFT]} color={d.wash} intensity={d.washI} distance={14} />
      {/* window-side wash: the pass needs faces to read at 10m — it rides
          the shifted room so it stays over the seated row */}
      <pointLight position={[0, 2.4, -6.2 + ROOM_SHIFT]} color="#ffc08a" intensity={18} distance={6} />
      {/* Seated at different heights, not on one shelf. Five heads level to
          within a few centimetres is a row of staff; the eye reads a line, not
          a room. Each body gets its own seat height so the silhouette has a
          rhythm and the pass window stops looking like a second brigade. */}
      {/* Evenly spaced and evenly deep is the whole reason five guests still
          read as a brigade row: the eye gets a grid and a grid is staff. The
          tables are now set at intervals that do not repeat and at depths from
          6.0 to 7.5 m, so perspective alone gives three apparent sizes and the
          window stops looking like a second line-up.
          The back of the row is where the waiter walks (lane z = -8.7, see
          Waiter). Nothing seated may reach into it. The guest clips used to
          drift the posed body up to 0.9 m backward — CharacterGLB now pins
          the hips' x/z — so the diner's drawn rear edge stays near the group
          it was placed at. Keep the deepest body no further back than about
          -7.8, or the waiter walks through the diners again. */}
      {/* Rodin-pipeline cast: generated → rigged → decimated (scripts/rodin/).
          Each guest plays a distinct clip set so the row reads as people, not
          a chorus line, and crossfades to a reaction clip while their tell is
          live. Capsule bodies stay mounted (hidden) for hit proxies and
          per-guest state; only the visible body is swapped.
          Rodin meshes face +z at rest — same as the capsule guest whose
          phone/notebook sit at +z — so no yaw: the row faces the house and
          its own tables. The old π mounts turned the whole row back-to-front,
          which is what the pass and room cameras actually saw. */}
      <group position={[SEAT_ANCHORS[0][0], 0, SEAT_ANCHORS[0][1]]} scale={1.02}>
        <DinerFX seat={0} guestId={0}>
          <GuestGLB id={0} file="guest-a" base="human_000025" tell="human_000056" position={[0, LIVING_PASS ? 0.75 : 0.26, 0]} scale={0.9} />
        </DinerFX>
      </group>
      <group position={[SEAT_ANCHORS[1][0], 0, SEAT_ANCHORS[1][1]]} scale={0.9}>
        <DinerFX seat={1} guestId={1}>
          <GuestGLB id={1} file="guest-b" base="human_000085" tell="human_000080" position={[0, LIVING_PASS ? 0.774 : 0.26, 0.3]} scale={0.9} />
        </DinerFX>
      </group>
      <group position={[SEAT_ANCHORS[2][0], 0, SEAT_ANCHORS[2][1]]} scale={1.1}>
        <DinerFX seat={2} guestId={2}>
          {/* Under Living Pass the seat drops until the posed skirt clears
              the cloth: 1.053 m minus 0.191 x 1.1, against a 0.885 m table. */}
          <GuestGLB id={2} file="guest-c" base="human_000085" tell="human_000080" fight="human_000050" makeup="human_000025" position={[0, LIVING_PASS ? 0.75 : 0.26, -0.06]} scale={0.9} />
        </DinerFX>
      </group>
      <group position={[SEAT_ANCHORS[3][0], 0, SEAT_ANCHORS[3][1]]} scale={0.86}>
        <DinerFX seat={3} guestId={3}>
          <GuestGLB id={3} file="guest-d" base="human_000041" tell="human_000025" fight="human_000050" makeup="human_000085" position={[0, LIVING_PASS ? 0.657 : 0.26, 0.34]} scale={0.9} />
        </DinerFX>
      </group>
      <group position={[SEAT_ANCHORS[4][0], 0, SEAT_ANCHORS[4][1]]} scale={1.05}>
        <DinerFX seat={4} guestId={4}>
          <GuestGLB id={4} file="guest-e" base="human_000085" tell="human_000050" position={[0, LIVING_PASS ? 0.989 : 0.26, 0.12]} scale={0.9} />
        </DinerFX>
      </group>
      {LIVING_PASS && <SignatureBitePlate />}
      <Guest id={0} x={SEAT_ANCHORS[0][0]} z={SEAT_ANCHORS[0][1]} y={0} scale={1.02} venue={venue} visible={false} glanceRef={seatGlance[0]} />
      <Guest id={1} x={SEAT_ANCHORS[1][0]} z={SEAT_ANCHORS[1][1]} y={-0.3} scale={0.9} venue={venue} visible={false} glanceRef={seatGlance[1]} />
      <Guest id={2} x={SEAT_ANCHORS[2][0]} z={SEAT_ANCHORS[2][1]} y={0.06} scale={1.1} venue={venue} visible={false} glanceRef={seatGlance[2]} />
      <Guest id={3} x={SEAT_ANCHORS[3][0]} z={SEAT_ANCHORS[3][1]} y={-0.34} scale={0.86} venue={venue} visible={false} glanceRef={seatGlance[3]} />
      <Guest id={4} x={SEAT_ANCHORS[4][0]} z={SEAT_ANCHORS[4][1]} y={-0.12} scale={1.05} venue={venue} visible={false} glanceRef={seatGlance[4]} />
    </group>
  );
}
