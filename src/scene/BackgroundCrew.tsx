/**
 * The rest of the brigade.
 *
 * The three cooks were the only movers in a kitchen built for a dozen: the
 * commis and the porter ran BEHIND the player's back, and the two runners'
 * event jobs fire on deliveries, so mid-service the room read as three
 * bodies and a wall. This is the background cast that fills the back-of-house
 * strip the restage opened up behind the line — the pot-wash bay on the left
 * flank, the prep bench behind the plates, the crate corner on the right.
 *
 * These six were the last capsule mannequins in the room, and standing 2 m
 * from a fully illustrated cook they read as unfinished dolls: bowling-pin
 * torsos, ball heads, mitten hands. They now use the paper-cast kit
 * (crewkit.ts) — shaped torso, apron with crossed ties, booted legs, rolled
 * cuffs over bare forearms, and a printed face cut onto each head — the same
 * grammar as the heroes, procedurally, at no asset cost.
 *
 * Rules, all of them consequences of where these bodies stand:
 *
 *  1. Amplitude is set by distance, not by taste. A figure at 7 m is 0.0022
 *     rad per pixel, so a gesture under ~0.15 m of travel lands under 8 px and
 *     reads as a still. Guests do ±0.12 rad on a 0.3 m shoulder at 10 m —
 *     about 1.6 px, which is why they were reported as "completely static".
 *     Every motion here moves a hand or a shoulder by 0.15–0.45 m.
 *  2. No shared metronome. Periods are deliberately coprime (2.6 s scrub,
 *     3.4 s shelf, 5.1 s carry, 7.3 s crate) and each body starts at its own
 *     phase, so the room never pulses together — a room breathing in unison is
 *     more obviously fake than a still one.
 *  3. They are life, not state. Nothing here reads the game; they freeze with
 *     a pause, freeze under reduced motion, and never jump on resume. Their
 *     own clocks advance on frame delta, so they keep working while the
 *     service clock waits on the player. The one exception is the pass bell:
 *     a body looking up when a plate leaves the pass costs one number and buys
 *     a room that notices the player.
 *  4. Five meshes and a prop per body. Each figure's static mass is merged into
 *     one vertex-coloured geometry (one draw call) on one shared cloth
 *     material; the head, face card and the two arms stay separate because
 *     they move, and nothing here casts a shadow — these bodies stand behind
 *     the line, where their shadows would land on the backs of counters and
 *     cost 40 more draws a frame to not be seen.
 */

import { useCallback, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import {
  CylinderGeometry,
  Group,
  MeshStandardMaterial,
} from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { useGame } from "../game/state";
import { useReducedMotion } from "./artDirection";
import { HATCH_RELAY, LIVING_PASS } from "./livingPass";
import { hash01 } from "./idleLoops";
import {
  buildCrewArm,
  buildCrewHead,
  buildCrewMass,
  crewClothMat,
  crewFaceMat,
  facePlaneGeo,
  type CrewLook,
} from "./crewkit";

type Kind = "wash" | "stock" | "crate" | "carry";

interface WorkerSpec {
  kind: Kind;
  x: number;
  z: number;
  /** A body's front is its local +z, so yaw 0 faces the player and yaw PI has
   *  it working with its back to the room — which is how you stand at a sink. */
  yaw: number;
  seed: number;
  look: CrewLook;
}

/**
 * Where a body can actually be seen is a measured question, not a taste one.
 * This strip is 5.3 m deep to the line's backs and its visibility is cut up by
 * three station counters, a pan rack, the pass rail's dockets and the three
 * cooks themselves. Each spot below was picked by sampling a 3×6 grid of points
 * up the body (0.55 m to 1.55 m) and raycasting the live scene: a spot counts
 * as open only where nothing sits between the camera and the body. The centres
 * of the three stations score ~11% (the cooks block them, correctly); the two
 * gaps at x ≈ ±1 and the two flanks score 83–100%. That is why these bodies
 * stand where they do.
 */

const WORKERS: WorkerSpec[] = [
  // the pot-wash bay, left flank. The sink table centre is (-6.0, -4.3), so he
  // stands in front of it facing it: back to the room, hands in the basin.
  {
    kind: "wash", x: -6.0, z: -3.55, yaw: Math.PI, seed: 11,
    look: {
      height: 1.64, build: 1.16, shirt: "#cdd6cf", apron: "#8f9c92", trouser: "#2f3338",
      hair: "cap", hairColor: "#4a3a2e", hatColor: "#e8dfca", rolled: true, towel: true, face: 0,
    },
  },
  // the gap left of centre, at the back bench — carrying a stack of pans in
  // profile, which is the one silhouette the three cooks never make
  {
    kind: "carry", x: -2.6, z: -4.2, yaw: 1.4, seed: 41,
    look: {
      height: 1.78, build: 0.94, shirt: "#dccfb2", apron: "#3f5f63", trouser: "#33302c",
      hair: "bun", hairColor: "#3d2f24", rolled: false, face: 1,
    },
  },
  // the back-bar shelf on the right: reach up, set a bottle down, straighten.
  // The shelf is real geometry, so these hands have something to work on.
  {
    kind: "stock", x: 3.3, z: -3.55, yaw: Math.PI - 0.15, seed: 67,
    look: {
      height: 1.70, build: 1.0, shirt: "#e3d7bd", apron: "#9aa2a8", trouser: "#2b2e33",
      hair: "bandana", hairColor: "#3c4d3e", rolled: true, face: 4,
    },
  },
  // the crate corner, right flank — slow lift, set down, straighten.
  // Living Pass moves him clear of the service-door corridor (x ~6.25).
  {
    kind: "crate",
    x: LIVING_PASS ? 7.55 : 6.05,
    z: LIVING_PASS ? -3.0 : -3.25,
    yaw: -0.6,
    seed: 37,
    look: {
      height: 1.84, build: 1.1, shirt: "#c9c3b4", apron: "#7c6a52", trouser: "#33302a",
      hair: "cap", hairColor: "#6b4a30", rolled: false, face: 2,
    },
  },
];

/** one body carrying something across the back strip */
interface WalkerSpec {
  /** metres of half-sweep */
  reach: number;
  /** radians per second; sign is direction of travel */
  rate: number;
  /** starting phase, so they do not launch together */
  offset: number;
  z: number;
  seed: number;
  look: CrewLook;
  /** what is in their hands — the silhouette has to differ from a cook's */
  load: "tub" | "plates" | "none";
}

const WALKERS: WalkerSpec[] = [
  {
    reach: 4.15, rate: 0.222, offset: 0.4, z: -4.58, seed: 23,
    look: {
      height: 1.66, build: 0.92, shirt: "#e7dcc4", apron: "#3f4d55", trouser: "#2b2f34",
      hair: "bun", hairColor: "#4a3a2e", rolled: true, face: 5,
    },
    load: "tub",
  },
  {
    reach: 3.9, rate: -0.163, offset: 2.1, z: -4.58, seed: 59,
    look: {
      height: 1.80, build: 1.12, shirt: "#cbbfa6", apron: "#6d5a3f", trouser: "#302c28",
      hair: "bandana", hairColor: "#b8483c", rolled: false, face: 7,
    },
    load: "plates",
  },
];

/** the whole background crew: four working in place, two crossing the room,
 *  six cadences and no shared clock */
export default function BackgroundCrew() {
  return (
    <group name="background-crew">
      {WORKERS.map((w, i) => (
        <Worker key={i} spec={w} />
      ))}
      {WALKERS.map((w, i) => (
        <Walker key={i} spec={w} />
      ))}
    </group>
  );
}

function Worker({ spec }: { spec: WorkerSpec }) {
  const reduced = useReducedMotion();
  const s = spec.look.height / 1.72;
  const b = spec.look.build;
  const bodyGeo = useMemo(() => buildCrewMass(spec.look), [spec.look]);
  const armGeo = useMemo(() => buildCrewArm(spec.look, s), [spec.look, s]);
  const headGeo = useMemo(() => buildCrewHead(spec.look, s), [spec.look, s]);
  const faceGeo = useMemo(() => facePlaneGeo(spec.look.face), [spec.look.face]);
  const cloth = crewClothMat();
  const face = crewFaceMat();

  const root = useRef<Group>(null);
  const head = useRef<Group>(null);
  const armR = useRef<Group | null>(null);
  const armL = useRef<Group | null>(null);
  const prop = useRef<Group>(null);
  const life = useRef(0);
  const lastServed = useRef(-1);
  const glanceAt = useRef(-10);
  /** start each body somewhere else in its own cycle */
  const phase0 = useMemo(() => hash01(spec.seed, 7, 13) * 6.283, [spec.seed]);

  const setArmR = useCallback((g: Group | null) => { armR.current = g; }, []);
  const setArmL = useCallback((g: Group | null) => { armL.current = g; }, []);

  useFrame((_, dt) => {
    const st = useGame.getState();
    const g = root.current;
    if (!g) return;
    // their own clock: the service clock stops in the opening hold, these
    // bodies do not. They do freeze with a pause, like the guests.
    if (!st.paused && st.phase !== "title" && !reduced) life.current += Math.min(dt, 0.05);
    const t = life.current + phase0;

    // the bell: a plate left the pass, and every body notices for a moment.
    // One number off the store, no simulation — the room acknowledging the
    // player is worth more than the two lines it costs.
    if (st.served !== lastServed.current) {
      if (lastServed.current >= 0) glanceAt.current = life.current;
      lastServed.current = st.served;
    }
    const sinceBell = life.current - glanceAt.current;
    const look = !reduced && sinceBell >= 0 && sinceBell < 1.6
      ? Math.sin((sinceBell / 1.6) * Math.PI)
      : 0;
    // each body's own slow scan of the room, so they are not staring at a wall
    const scan = reduced ? 0 : Math.sin(t * 0.37 + spec.seed) * 0.16;
    if (head.current) {
      // head lags the body a little: secondary motion is most of what makes a
      // still figure look alive at this distance
      const targetY = scan + look * 0.3;
      const targetX = -look * 0.16 - 0.04;
      head.current.rotation.y += (targetY - head.current.rotation.y) * (1 - Math.exp(-7 * dt));
      head.current.rotation.x += (targetX - head.current.rotation.x) * (1 - Math.exp(-7 * dt));
    }
    const a1 = armR.current;
    const a2 = armL.current;
    if (!a1 || !a2) return;
    const damp = 1 - Math.exp(-6 * dt);
    const ease = (node: Group, rx: number, rz: number) => {
      node.rotation.x += (rx - node.rotation.x) * damp;
      node.rotation.z += (rz - node.rotation.z) * damp;
    };

    if (spec.kind === "wash") {
      // 2.6 s scrub: shoulders drive, forearms follow, torso pumps with it
      const c = Math.sin(t * 2.42);
      const c2 = Math.sin(t * 2.42 + 1.1);
      ease(a1, -1.18 + c * 0.34, -0.2 + c * 0.1);
      ease(a2, -1.05 + c2 * 0.3, 0.16 - c2 * 0.08);
      g.rotation.x = 0.06 + Math.max(0, c) * 0.05;
      g.position.y = Math.abs(c) * 0.012;
    } else if (spec.kind === "stock") {
      // 3.4 s stock: reach to the shelf, set the bottle down, come back down.
      // The reach is a whole-body move — heels up, shoulder up, elbow last.
      const cyc = (t / 3.4) % 1;
      const reach =
        cyc < 0.35 ? Math.sin((cyc / 0.35) * Math.PI * 0.5)
        : cyc < 0.55 ? 1
        : cyc < 0.9 ? Math.cos(((cyc - 0.55) / 0.35) * Math.PI * 0.5)
        : 0;
      const elbow = Math.sin(Math.min(1, Math.max(0, (cyc - 0.15) / 0.5)) * Math.PI);
      ease(a1, -0.35 - reach * 1.55, -0.16 - elbow * 0.08);
      ease(a2, -0.3 - reach * 1.42, 0.14 + elbow * 0.06);
      g.position.y = reach * 0.035;
      g.rotation.x = 0.04 - reach * 0.05;
    } else if (spec.kind === "carry") {
      // 5.1 s carry: both hands under a stack of pans, weight shifting from
      // one foot to the other, the stack taking the sway a beat later
      const sway = Math.sin(t * 1.23);
      const lag = Math.sin(t * 1.23 - 0.5);
      ease(a1, -0.72 + lag * 0.05, -0.3 + sway * 0.06);
      ease(a2, -0.72 + lag * 0.05, 0.3 - sway * 0.06);
      g.rotation.z = sway * 0.03;
      g.position.y = Math.abs(sway) * -0.012;
      if (prop.current) {
        prop.current.position.y = 1.0 + lag * 0.014;
        prop.current.rotation.z = -sway * 0.05;
      }
    } else {
      // 7.3 s crate cycle: stoop, lift, hold, set down, straighten
      const cyc = (t / 7.3) % 1;
      const stoop =
        cyc < 0.28 ? Math.sin((cyc / 0.28) * Math.PI * 0.5)
        : cyc < 0.62 ? 1
        : Math.max(0, 1 - (cyc - 0.62) / 0.3);
      g.rotation.x = 0.05 + stoop * 0.42;
      g.position.y = -stoop * 0.16;
      ease(a1, -0.5 - stoop * 0.75, -0.18 + stoop * 0.06);
      ease(a2, -0.5 - stoop * 0.75, 0.18 - stoop * 0.06);
      if (prop.current) {
        // the crate rides his hands
        prop.current.position.y = 0.62 + stoop * 0.34;
        prop.current.position.z = 0.22 + stoop * 0.08;
        prop.current.rotation.x = stoop * 0.2;
      }
    }
  });

  return (
    <group ref={root} position={[spec.x, 0, spec.z]} rotation={[0, spec.yaw, 0]}>
      <mesh geometry={bodyGeo} material={cloth} />
      <group ref={head} position={[0, 1.46 * s, 0]}>
        <mesh geometry={headGeo} material={cloth} />
        <mesh geometry={faceGeo} material={face} position={[0, 0.075 * s, 0.118 * s]} />
      </group>
      <group ref={setArmL} position={[-0.25 * b * s, 1.29 * s, 0]}>
        <mesh geometry={armGeo} material={cloth} />
      </group>
      <group ref={setArmR} position={[0.25 * b * s, 1.29 * s, 0]}>
        <mesh geometry={armGeo} material={cloth} />
      </group>
      {spec.kind === "crate" && (
        <group ref={prop} position={[0, 0.62, 0.22]}>
          <mesh>
            <boxGeometry args={[0.42, 0.3, 0.34]} />
            <meshStandardMaterial color="#8a6a3a" roughness={0.95} />
          </mesh>
        </group>
      )}
      {spec.kind === "carry" && (
        // a stack of two pans held out in front, riding the sway
        <group ref={prop} position={[0, 1.0, 0.3]}>
          {[0, 0.07].map((y, i) => (
            <mesh key={i} position={[0, y, 0]} rotation={[0, i * 0.4, 0]}>
              <cylinderGeometry args={[0.17, 0.15, 0.06, 14]} />
              <meshStandardMaterial color="#6a6f74" metalness={0.5} roughness={0.4} />
            </mesh>
          ))}
        </group>
      )}
      {spec.kind === "wash" && (
        // a pan in the basin, tilted — reads as "there is work in his hands".
        // Local +z is the way he faces, so it sits in the sink in front of him.
        <mesh position={[0.06, 0.9, 0.34]} rotation={[0.4, 0.2, 0.1]}>
          <cylinderGeometry args={[0.13, 0.11, 0.06, 14]} />
          <meshStandardMaterial color="#6a6f74" metalness={0.5} roughness={0.42} />
        </mesh>
      )}
    </group>
  );
}

/**
 * The two bodies that cross the room.
 *
 * Everything above is a body working in place, which is what a kitchen is
 * most of the time — but "in place" at 8 m is a 60-pixel figure whose arms
 * move 4 px, and four of those in a row read as a still photograph. What the
 * eye is looking for is TRANSIT: something that arrives on one side of the
 * frame and leaves on the other. That is a change of 500+ px, two orders of
 * magnitude past any gesture, and it costs one body.
 *
 * The lane is z -4.58, picked by the same raycast sampling as the standing
 * spots: at head height 24 of 33 sample points across the strip have nothing
 * in front of them, so a walker surfaces in the gaps between the three cooks
 * and disappears behind the counters and the standing crew. The occlusions are
 * the point — a body that is never hidden reads as a sticker, a body that
 * slips behind the line and comes out the other side reads as a room.
 *
 * They sweep opposite ways on periods that do not divide (28.3 s and 38.5 s),
 * so the two of them are never in step and the corridor is never empty twice
 * the same way. Feet are omitted: the counters hide the lane below y ≈ 0.70,
 * measured, so a leg is 6 draws a frame on pixels nobody owns.
 */
function Walker({ spec }: { spec: WalkerSpec }) {
  const reduced = useReducedMotion();
  const s = spec.look.height / 1.72;
  const b = spec.look.build;
  // a walker is crossing the room with intent, so it does not scan — the whole
  // body turns instead, and skull + hair merge into the walking mass
  const mass = useMemo(() => {
    const body = buildCrewMass(spec.look, { legs: false });
    const head = buildCrewHead(spec.look, s);
    head.translate(0, 1.46 * s, 0);
    return mergeGeometries([body, head])!;
  }, [spec.look, s]);
  const armGeo = useMemo(() => buildCrewArm(spec.look, s), [spec.look, s]);
  const faceGeo = useMemo(() => facePlaneGeo(spec.look.face), [spec.look.face]);
  const cloth = crewClothMat();
  const face = crewFaceMat();
  // the plate stack is one merged geometry, not three draws: three discs at
  // 8 m are one object, and they should cost one object
  const stack = useMemo(
    () =>
      mergeGeometries(
        [0, 0.035, 0.07].map((y, i) => {
          const g = new CylinderGeometry(0.132, 0.122, 0.022, 16);
          g.rotateY(i * 0.5);
          g.translate(0, y, 0);
          return g;
        }),
      )!,
    [],
  );

  const root = useRef<Group>(null);
  const body = useRef<Group>(null);
  const armR = useRef<Group | null>(null);
  const armL = useRef<Group | null>(null);
  const prop = useRef<Group>(null);
  const life = useRef(0);
  const lastServed = useRef(-1);
  const greetAt = useRef(-10);
  const yaw = useRef(spec.rate > 0 ? Math.PI / 2 : -Math.PI / 2);
  const setArmR = useCallback((g: Group | null) => { armR.current = g; }, []);
  const setArmL = useCallback((g: Group | null) => { armL.current = g; }, []);

  useFrame((_, dt) => {
    const g = root.current;
    const bd = body.current;
    if (!g || !bd) return;
    const st = useGame.getState();
    if (!st.paused && st.phase !== "title" && st.phase !== "review" && !reduced) {
      life.current += Math.min(dt, 0.05);
    }
    const raw = life.current + spec.offset;
    const t = Math.min(dt, 0.05);

    // x is a sine, not a loop with a teleport: a body that turns round at the
    // end of the room slows, pivots and walks back. The turn is free.
    // Under the relay the hatch corridor owns the right side — walkers keep
    // to the left portion of the floor.
    const sweep = HATCH_RELAY ? 2.4 : spec.reach;
    const x = sweep * Math.sin(raw * spec.rate) - (HATCH_RELAY ? 1.9 : 0);
    const vx = sweep * spec.rate * Math.cos(raw * spec.rate);
    g.position.x = x;

    // face the way you are going, eased — the pivot happens where you are
    // already nearly stopped, which is exactly where a person pivots
    const want = vx >= 0 ? Math.PI / 2 : -Math.PI / 2;
    let d = want - yaw.current;
    while (d > Math.PI) d -= Math.PI * 2;
    while (d < -Math.PI) d += Math.PI * 2;
    yaw.current += d * (1 - Math.exp(-5 * dt));
    bd.rotation.y = yaw.current;

    // step phase from distance travelled, so the gait never slides
    const speed = Math.abs(vx);
    const step = (x / 0.72) * Math.PI;
    const bounce = Math.abs(Math.sin(step)) * 0.026 * Math.min(1, speed * 1.4);
    g.position.y = bounce;
    // lean into the walk: more speed, more lean, and a roll on each step
    bd.rotation.x = 0.03 + Math.min(0.1, speed * 0.05);
    bd.rotation.z = Math.sin(step * 2) * 0.016 * Math.min(1, speed * 1.4);

    // the pass bell: a walker turns its head-and-shoulders toward the plate
    if (st.served !== lastServed.current) {
      if (lastServed.current >= 0) greetAt.current = life.current;
      lastServed.current = st.served;
    }
    const since = life.current - greetAt.current;
    const greet = !reduced && since >= 0 && since < 1.4 ? Math.sin((since / 1.4) * Math.PI) : 0;
    bd.rotation.y += greet * 0.5 * (x > 0 ? -1 : 1);

    const a1 = armR.current;
    const a2 = armL.current;
    if (!a1 || !a2) return;
    const damp = 1 - Math.exp(-8 * dt);
    const ease = (n: Group, rx: number, rz: number) => {
      n.rotation.x += (rx - n.rotation.x) * damp;
      n.rotation.z += (rz - n.rotation.z) * damp;
    };

    if (spec.load === "tub") {
      // both hands under a bus tub, out front. The tub takes the step a beat
      // late — that lag is the whole weight of it.
      ease(a1, -1.02 + Math.sin(step - 0.6) * 0.03, -0.26);
      ease(a2, -1.02 + Math.sin(step - 0.6) * 0.03, 0.26);
      if (prop.current) {
        prop.current.position.y = 0.95 + Math.sin(step - 0.6) * 0.012;
        prop.current.rotation.z = Math.sin(step * 2 - 0.4) * 0.03;
      }
    } else {
      // a stack of plates on the left hand, right arm swinging free
      ease(a2, -0.95 + Math.sin(step - 0.5) * 0.04, 0.24);
      ease(a1, -0.28 - Math.sin(step) * 0.34, -0.16);
      if (prop.current) {
        prop.current.position.y = 0.98 + Math.sin(step - 0.5) * 0.01;
        prop.current.rotation.z = Math.sin(step * 2 - 0.3) * 0.02;
      }
    }
  });

  return (
    <group ref={root} position={[0, 0, spec.z]}>
      <group ref={body}>
        <mesh geometry={mass} material={cloth} />
        <mesh geometry={faceGeo} material={face} position={[0, 1.535 * s, 0.118 * s]} />
        <group ref={setArmL} position={[-0.25 * b * s, 1.29 * s, 0]}>
          <mesh geometry={armGeo} material={cloth} />
        </group>
        <group ref={setArmR} position={[0.25 * b * s, 1.29 * s, 0]}>
          <mesh geometry={armGeo} material={cloth} />
        </group>
        {spec.load === "tub" && (
          <group ref={prop} position={[0, 0.95, 0.34]}>
            <mesh>
              <boxGeometry args={[0.44, 0.2, 0.32]} />
              <meshStandardMaterial color="#86a0a4" roughness={0.7} metalness={0.1} />
            </mesh>
          </group>
        )}
        {spec.load === "plates" && (
          <group ref={prop} position={[0, 0.98, 0.3]}>
            <mesh geometry={stack}>
              <meshStandardMaterial color="#f0e8d8" roughness={0.45} />
            </mesh>
          </group>
        )}
      </group>
    </group>
  );
}
