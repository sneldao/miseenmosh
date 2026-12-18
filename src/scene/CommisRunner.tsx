/** The commis — our plate runner. Real Meshy body (slight build, oversized
 *  jacket, petrol waist apron) carrying the pass' finished plates out toward
 *  the dining room and coming back empty-handed. Replaces the floating
 *  mitten tray that stayed below frame.
 *
 *  Route: stands by the pass' near end, walks to the pickup point on a new
 *  delivery, lifts the tray (Work clip's present gesture), carries it right
 *  at chest height (carry subclip), steps out of frame, returns empty
 *  (Walking clip) and stands ready again. Game position is code-driven —
 *  the GLB's root X/Z is pinned in prep so the mixer never fights the route. */

import { useMemo, useRef } from "react";
import { useFrame, createPortal } from "@react-three/fiber";
import { useGLTF } from "@react-three/drei";
import {
  AnimationMixer,
  AnimationUtils,
  Group,
  Quaternion,
  Vector3,
  LoopOnce,
  LoopRepeat,
  MathUtils,
  SkinnedMesh,
  type AnimationAction,
  type AnimationClip,
  type Bone,
  type Material,
  type MeshStandardMaterial,
  type Object3D,
} from "three";
import { clone as skeletonClone } from "three/examples/jsm/utils/SkeletonUtils.js";
import { useGame } from "../game/state";
import { sfx } from "../game/sound";
import { useReducedMotion, COPPER, PASS_Z, PETROL } from "./artDirection";
import {
  COMMIS_RUN,
  PICKUP_Z,
  RELAY_PICKUP,
  RELAY_SHELF,
  RELAY_X,
  tableTop,
} from "./restaurantLayout";
import { HATCH_RELAY, LIVING_PASS } from "./livingPass";
import { sampleTrip, type Trip } from "../game/delivery";
import { applyStandbySway } from "./idleLoops";
import { createReach } from "./reach";
import { PortraitHead } from "./IllustratedCook";
import CommisHead from "./ServiceFace";
import FoodModel from "./FoodModel";
import commisURL from "../../assets/meshy/commis-pilot/runtime-commis.glb?url";

const IVORY = "#f2ead6";

/** The pass run: pickup end near the kitchen line, exit toward the dining
 *  room's right edge, standby spot just inside frame. */
const { pickupX: PICKUP_X, standbyX: STANDBY_X, exitX: EXIT_X } = COMMIS_RUN;
/** Traffic lanes — the run is a path through the room, not a rail at one
 *  depth. He crosses BEHIND the line (0.6 m back of the cooks, where the
 *  back-of-house strip is), steps forward to the pass to lift the plate —
 *  which is where the plate actually is — and carries it out on the diagonal
 *  toward the room's right edge. Visible the whole way: the old lane at z
 *  +3.05 ran behind the player's back, which is why the room read static. */
const LANE: Record<Phase, number> = COMMIS_RUN.lane;

type Phase = "idle" | "toPickup" | "lift" | "out" | "through" | "back";

function findBone(root: Object3D, ...names: string[]): Bone | null {
  const want = names.map((n) => n.replace(/:/g, ""));
  let hit: Bone | null = null;
  root.traverse((o) => {
    if (!hit && (o as Bone).isBone && want.includes(o.name.replace(/:/g, ""))) hit = o as Bone;
  });
  return hit;
}

/** half the board's row pitch — a stop's plates sit in their own row so
 *  one row can leave at a table while the onward row stays; the same pitch
 *  spaces the 2×2 grid on a single stop */
export const TRAY_ROW = 0.15;

/** A plate's identity mark: a short herb stroke on the rim at an angle from
 *  the ticket id alone — same plate, same mark, wherever it renders
 *  (plating, ready, held, tray, table). No RNG, no quality tell. */
export function TicketMark({
  ticketId,
  radius = 0.105,
  height = 0.012,
}: {
  ticketId: number;
  radius?: number;
  /** rim height in the caller's frame — lower it when the mark rides inside
   *  the food group, above the ceramic */
  height?: number;
}) {
  const a = (((ticketId * 31) % 97) / 97) * Math.PI * 2;
  return (
    <group>
      <mesh position={[Math.cos(a) * radius, height, Math.sin(a) * radius]} rotation={[0, a + 0.6, 0]}>
        <boxGeometry args={[0.03, 0.004, 0.01]} />
        <meshStandardMaterial color="#3f5f3a" roughness={0.8} />
      </mesh>
      <mesh position={[Math.cos(a + 0.5) * radius * 0.92, height - 0.001, Math.sin(a + 0.5) * radius * 0.92]} rotation={[0, a, 0]}>
        <boxGeometry args={[0.018, 0.0035, 0.007]} />
        <meshStandardMaterial color="#4c7047" roughness={0.8} />
      </mesh>
    </group>
  );
}

/** One trip's food, drawn identically on the tray and on the table it lands
 *  on: real FoodModels at .27 scale on small cream plates with the same
 *  petrol band the pass uses, in a 2×2 that fits the .45 m tray envelope.
 *  The herb/rim brush mark is derived from each plate's ticketId —
 *  deterministic, never RNG. Bread rides in its own basket, never plated
 *  as a course. */
export function TripPlates({ trip }: { trip: Trip }) {
  if (trip.kind === "bread") {
    return (
      <group>
        {/* the bread basket — wicker bowl, folded cloth, the loaf */}
        <mesh>
          <cylinderGeometry args={[0.13, 0.1, 0.07, 12]} />
          <meshStandardMaterial color="#8a6a3a" roughness={0.9} />
        </mesh>
        <mesh position={[0, 0.04, 0]}>
          <cylinderGeometry args={[0.115, 0.115, 0.012, 12]} />
          <meshStandardMaterial color="#f2ead6" roughness={0.95} />
        </mesh>
        {[0, 1].map((i) => (
          <mesh key={i} position={[(i - 0.5) * 0.07, 0.075, i * 0.03 - 0.015]} rotation={[0.2, i * 0.7, 1.2]}>
            <capsuleGeometry args={[0.028, 0.09, 4, 8]} />
            <meshStandardMaterial color="#c8955a" roughness={0.8} />
          </mesh>
        ))}
      </group>
    );
  }
  return (
    <group>
      {trip.plates.slice(0, 4).map((p, i, arr) => {
        // a lone plate rides centred; a table's worth spreads on the 2x2
        const px = arr.length === 1 ? 0 : (i % 2 - 0.5) * 2 * TRAY_ROW;
        // under the relay a pair rides as one row centred in z — the shelf
        // and the waiter's board present plates across, not as a 2x2
        const pz =
          arr.length === 1 || (HATCH_RELAY && arr.length === 2)
            ? 0
            : (Math.floor(i / 2) - 0.5) * 2 * TRAY_ROW;
        return (
          <group key={p.ticketId} position={[px, 0, pz]}>
            {/* small cream ceramic, gold band — reads as service, not prep */}
            <mesh>
              <cylinderGeometry args={[0.13, 0.11, 0.014, 18]} />
              <meshStandardMaterial color="#f2ead6" roughness={0.55} />
            </mesh>
            <mesh position={[0, 0.008, 0]} rotation={[-Math.PI / 2, 0, 0]}>
              <ringGeometry args={[0.105, 0.118, 18]} />
              <meshStandardMaterial color={PETROL} metalness={0.3} roughness={0.5} />
            </mesh>
            {LIVING_PASS && <TicketMark ticketId={p.ticketId} radius={0.095} />}
            <group name={`ServedPlate-${p.ticketId}`} position={[0, 0.014, 0]}>
              <FoodModel
                dish={p.dish}
                quality={p.quality}
                condition={p.condition}
                finish={p.recipeFinish as "classic" | "herb" | undefined}
                scale={0.27}
              />
            </group>
          </group>
        );
      })}
    </group>
  );
}

/** The copper board the plates actually ride on while he carries them —
 *  hidden again once the table owns the plates. */
export function TrayCarry({ n }: { n: number }) {
  const w = n > 1 ? 0.55 : 0.34;
  const d = n > 2 ? 0.55 : 0.34;
  return (
    <mesh position={[0, -0.018, 0]} castShadow>
      <boxGeometry args={[w, 0.024, d]} />
      <meshStandardMaterial color={COPPER} roughness={0.4} metalness={0.5} />
    </mesh>
  );
}

/** Whatever is physically on one tray: a single stop's plates centred, or
 *  a paired load's two rows — the same TripPlates, never duplicated. */
export function LoadedTray({ trip }: { trip: Trip }) {
  if (!trip.nextStop)
    return (
      <>
        <TrayCarry n={trip.plates.length} />
        <TripPlates trip={trip} />
      </>
    );
  return (
    <>
      <TrayCarry n={4} />
      <group position={[0, 0, -TRAY_ROW]}>
        <TripPlates trip={trip} />
      </group>
      <group position={[0, 0, TRAY_ROW]}>
        <TripPlates trip={trip.nextStop} />
      </group>
    </>
  );
}

/** A clean-plate stack back from the wash-up — his one event-driven job: every
 *  third delivery he returns loaded instead of empty. */
function CleanPlateStack() {
  return (
    <group>
      <mesh castShadow>
        <boxGeometry args={[0.36, 0.022, 0.3]} />
        <meshStandardMaterial color={COPPER} roughness={0.4} metalness={0.5} />
      </mesh>
      {[0, 1, 2, 3, 4, 5, 6].map((i) => (
        <mesh key={i} position={[0, 0.028 + i * 0.021, 0]}>
          <cylinderGeometry args={[0.135, 0.125, 0.012, 18]} />
          <meshStandardMaterial color={IVORY} roughness={0.5} />
        </mesh>
      ))}
    </group>
  );
}

export default function CommisRunner() {
  const gltf = useGLTF(commisURL);
  // the carried payload is the ACTIVE trip in the delivery FIFO — the only
  // source in both build modes; a newer serve or the bread basket can never
  // swap what is visibly in his hands. Under the relay the handed-off trip
  // stays active through his return walk — but its plates belong to the
  // shelf now, so they leave his tray at the handoff.
  const trip = useGame((s) =>
    s.delivery.active?.handedAt == null ? s.delivery.active : null,
  );
  const reduced = useReducedMotion();
  const root = useRef<Group>(null);

  const rig = useMemo(() => {
    const scene = skeletonClone(gltf.scene);
    const socket = scene.getObjectByName("PortraitSocket") ?? null;
    const spine1 = findBone(scene, "mixamorig:Spine1", "mixamorigSpine1");
    const spine2 = findBone(scene, "mixamorig:Spine2", "mixamorigSpine2");
    if (!socket) throw new Error("commis: PortraitSocket node missing");
    if (!spine2) throw new Error("commis: spine2 bone missing");

    const clips = new Map<string, AnimationClip>();
    for (const c of gltf.animations) clips.set(c.name, c);
    const work = clips.get("Work");
    const walking = clips.get("Walking");
    if (!work || !walking) throw new Error("commis: required clips missing");
    clips.set("Ready", AnimationUtils.subclip(work, "Ready", 0, 1, 30));
    // carry subclip = the steady walking-with-tray stretch; lift = the
    // closing present gesture, played once at the pass
    clips.set("Carry", AnimationUtils.subclip(work, "Carry", 0, 54, 30));
    clips.set("Lift", AnimationUtils.subclip(work, "Lift", 58, Math.round(work.duration * 30), 30));

    // tray socket: measured in spine2 space at Work frame 0 — chest height,
    // just ahead of the sternum where both hands sit under the tray
    const tray = new Group();
    tray.name = "TraySocket";
    tray.position.set(0.007, -0.204, 0.17);
    spine2.add(tray);

    const owned: Material[] = [];
    scene.traverse((o) => {
      const m = o as SkinnedMesh;
      if (!m.isSkinnedMesh && !m.isMesh) return;
      m.castShadow = true;
      m.receiveShadow = true;
      m.frustumCulled = false;
      const mats = Array.isArray(m.material) ? m.material : [m.material];
      const clones = mats.map((mm) => {
        const c = (mm as MeshStandardMaterial).clone();
        c.metalness = 0;
        c.roughness = 0.92;
        owned.push(c);
        return c;
      });
      m.material = Array.isArray(m.material) ? clones : clones[0];
    });

    const mixer = new AnimationMixer(scene);
    const actions = new Map<string, AnimationAction>();
    for (const name of ["Ready", "Walking", "Carry", "Lift"]) {
      const a = mixer.clipAction(clips.get(name)!);
      a.setLoop(name === "Lift" ? LoopOnce : LoopRepeat, Infinity);
      a.clampWhenFinished = true;
      actions.set(name, a);
    }
    actions.get("Ready")!.reset().play();
    mixer.update(0);
    scene.updateMatrixWorld(true);
    // relay only: a reach rig per arm, aimed at the tray's real payload —
    // the stock carry pose leaves both hands in the air either side of it
    const hands = HATCH_RELAY
      ? ["Left", "Right"].flatMap((side) => {
          const arm = findBone(scene, `mixamorig${side}Arm`);
          const fore = findBone(scene, `mixamorig${side}ForeArm`);
          const hand = findBone(scene, `mixamorig${side}Hand`);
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
    return { scene, socket, spine1, spine2, tray, mixer, actions, hands, ownedMaterials: owned };
  }, [gltf]);

  const st = useRef<{
    x: number;
    /** lane depth: damped toward the lane for the current beat */
    z: number;
    clip: string;
    /** the trip currently being served — the fetch job's trigger */
    tripId: number;
    /** the lift clatter fires once per trip */
    lifted: boolean;
    stepT: number;
    /** standby life: seconds of his own clock, never the service clock */
    life: number;
    /** deliveries he has carried out — the fetch job's trigger */
    deliveries: number;
    /** the stack is on the tray on the way back */
    carrying: boolean;
    /** a fetch is banked and taken at the next off-frame beat */
    fetch: boolean;
  }>({
    x: STANDBY_X,
    z: LANE.idle,
    clip: "Ready",
    tripId: -1,
    lifted: false,
    stepT: 0,
    life: 0,
    deliveries: 0,
    carrying: false,
    fetch: false,
  });
  const foodRef = useRef<Group>(null);
  const cleanRef = useRef<Group>(null);
  const qq = useRef(new Quaternion());
  const tp = useRef(new Vector3());

  useFrame((_, dt) => {
    const s = useGame.getState();
    const g = root.current;
    if (!g) return;
    const R = st.current;
    const step = s.paused ? 0 : Math.min(dt, 0.05);
    // rewind the reaches before the mixer writes this frame
    for (const { reach } of rig.hands) reach.restore();
    rig.mixer.update(step);

    const play = (name: string) => {
      if (R.clip === name) return;
      rig.actions.get(R.clip)?.fadeOut(0.22);
      rig.actions.get(name)!.reset().fadeIn(0.22).play();
      R.clip = name;
    };

    // footfalls ride his live x so the stereo field sweeps with the route
    const stride = (interval: number, vol: number) => {
      R.stepT += step;
      if (R.stepT >= interval) {
        R.stepT = 0;
        sfx("step", { pan: MathUtils.clamp(R.x / 8, -1, 1), vol });
      }
    };

    // out of service or reduced motion: park him out of frame
    if (s.phase !== "service" || reduced) {
      g.visible = false;
      R.x = STANDBY_X;
      R.carrying = false;
      R.fetch = false;
      R.tripId = -1;
      play("Ready");
      return;
    }

    // one phase machine for both builds: the shared trip sampler reads the
    // delivery FIFO's active trip and says where the food is; flag-off only
    // reprojects that progress onto the old standby/pickup/out lane.
    const trip = s.delivery.active;
    const sm = trip ? sampleTrip(trip, s.serviceTime) : null;
    // a fresh trip activating is the only delivery event he knows
    if (trip && trip.id !== R.tripId) {
      R.tripId = trip.id;
      R.deliveries += 1;
      // every third run he banks a fetch: never empty-handed twice
      if (R.deliveries % 3 === 0) R.fetch = true;
      R.lifted = false;
      R.carrying = false; // a stale fetch can never outlive its trip
    }
    // yaw eases by the shortest angular distance — no long-way spins at ±PI
    const dampYaw = (want: number) => {
      let d = want - g.rotation.y;
      d = ((((d + Math.PI) % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2)) - Math.PI;
      g.rotation.y += d * (1 - Math.exp(-8 * step));
    };

    if (!trip || !sm || sm.missingSocket) {
      // at rest he holds at his spot, facing the pass — never off-frame
      g.visible = true;
      if (LIVING_PASS) {
        // under the relay his stand is the relay pickup on the bench lane
        if (HATCH_RELAY) g.position.set(RELAY_PICKUP[0], 0, RELAY_PICKUP[2]);
        else g.position.set(PICKUP_X, 0, PICKUP_Z);
        dampYaw(0);
      } else {
        R.life += step;
        applyStandbySway(rig, R.life, 3.1);
        R.z += (LANE.idle - R.z) * (1 - Math.exp(-5 * step));
        R.x = STANDBY_X + Math.sin(R.life * 0.52) * 0.03;
        g.position.set(R.x, Math.sin(R.life * 1.15) * 0.008, R.z);
        dampYaw(0); // faces the dining room — his portrait reads while waiting
      }
      play("Ready");
      rig.tray.visible = false;
      rig.tray.position.set(0.007, -0.204, 0.17);
      if (foodRef.current) foodRef.current.position.set(0, 0, 0);
      return;
    }

    g.visible = true;
    // clip vocabulary: Ready waits, Lift raises/sets, Carry is the tray
    // walk, Walking is the empty return — blended, never teleported
    const want =
      sm.phase === "lift" || sm.phase === "place"
        ? "Lift"
        : sm.phase === "carry" || sm.phase === "door"
          ? "Carry"
          : sm.phase === "return"
            ? R.carrying
              ? "Carry"
              : "Walking"
            : "Ready";
    play(want);
    if (sm.phase === "lift" && !R.lifted) {
      R.lifted = true;
      sfx("clatter", { pan: (HATCH_RELAY ? RELAY_X : PICKUP_X) / 8, vol: 0.8 });
    }
    if (want === "Carry" || want === "Walking")
      stride(0.42, want === "Carry" ? 0.7 : 0.45);

    if (LIVING_PASS) {
      // the measured service-door route owns position outright; R.x tracks
      // it so the stride panners still sweep with the actual route
      g.position.set(sm.pos[0], sm.pos[1], sm.pos[2]);
      R.x = sm.pos[0];
      dampYaw(sm.yaw);
    } else {
      // the same progress reprojected onto the old lane: standby -> pickup
      // over the lift, out along x over the carry, offscreen for the
      // place/release beat, the return leg walking back to standby
      let laneZ = LANE.idle;
      let yaw = 0;
      if (sm.phase === "lift") {
        R.x = MathUtils.lerp(STANDBY_X, PICKUP_X, sm.progress);
        laneZ = MathUtils.lerp(LANE.idle, LANE.lift, sm.progress);
        yaw = MathUtils.lerp(-Math.PI / 2, Math.PI, sm.progress);
      } else if (sm.phase === "carry" || sm.phase === "door") {
        R.x = PICKUP_X + sm.progress * (EXIT_X - PICKUP_X);
        laneZ = LANE.out;
        yaw = Math.PI / 2 - 0.55; // angled toward the room — his face reads
      } else if (sm.phase === "place" || sm.phase === "release") {
        // off frame: the only honest place to pick up the clean stack
        R.x = EXIT_X + 1.2 + sm.progress * 0.5;
        g.visible = false;
        if (R.fetch) {
          R.fetch = false;
          R.carrying = true;
        }
        laneZ = LANE.out;
        yaw = Math.PI / 2 - 0.55;
      } else {
        // return: empty walk back to standby (loaded if a fetch was banked)
        R.x = EXIT_X + 1.2 - sm.progress * (EXIT_X + 1.2 - STANDBY_X);
        laneZ = LANE.back;
        yaw = -Math.PI / 2;
        if (sm.progress >= 0.98) R.carrying = false; // stack lands on the pass
      }
      R.z += (laneZ - R.z) * (1 - Math.exp(-5 * step));
      g.position.set(R.x, 0, R.z);
      dampYaw(yaw);
    }

    // the tray exists only while the plates are in his hands: lift to place
    const carrying =
      sm.phase === "lift" || sm.phase === "carry" || sm.phase === "door" || sm.phase === "place" ||
      (sm.phase === "return" && R.carrying);
    rig.tray.visible = carrying;
    // tray stays world-horizontal and keeps the runner's yaw despite the
    // clip's spine sway
    if (rig.tray.parent) {
      rig.tray.parent.getWorldQuaternion(qq.current);
      rig.tray.quaternion.copy(qq.current.invert());
    }
    // through the place beat the tray eases onto the table's real top —
    // the plates the room keeps are the same TripPlates, no pop
    if (LIVING_PASS && (sm.phase === "place" || sm.phase === "release")) {
      const seat = trip.table - 10;
      if (trip.leg === "kitchen" || (seat >= 0 && seat <= 4)) {
        // the kitchen leg sets down on the hatch shelf, not a table
        const top = trip.leg === "kitchen" ? RELAY_SHELF : tableTop(seat);
        tp.current.set(top[0], top[1] + (trip.leg === "kitchen" ? 0 : 0.01), top[2]);
        rig.tray.parent?.worldToLocal(tp.current);
        rig.tray.position
          .set(0.007, -0.204, 0.17)
          .lerp(tp.current, sm.phase === "place" ? sm.progress : 1);
      }
    } else {
      rig.tray.position.set(0.007, -0.204, 0.17);
    }
    // at pickup the payload slides onto the tray from the pass — not up
    // through the floor
    if (foodRef.current) {
      if (sm.phase === "lift") {
        tp.current.set(HATCH_RELAY ? RELAY_X : PICKUP_X, 1.18, PASS_Z - 0.25);
        rig.tray.worldToLocal(tp.current);
        foodRef.current.position.copy(tp.current).multiplyScalar(1 - sm.progress);
      } else {
        foodRef.current.position.set(0, 0, 0);
      }
    }
    if (foodRef.current) foodRef.current.visible = !R.carrying;
    if (cleanRef.current) cleanRef.current.visible = R.carrying;
    // relay kitchen leg: keep his hands on the tray edges — the stock
    // carry pose leaves them wide of a single board
    if (carrying && foodRef.current && trip.leg === "kitchen") {
      const yaw = g.rotation.y;
      // a paired board is wider — hold its edges, not a single tray's
      const grip = trip.nextStop ? 0.235 : 0.15;
      for (const { reach, side, target } of rig.hands) {
        foodRef.current.getWorldPosition(target);
        target.x += side * grip * Math.cos(yaw);
        target.z -= side * grip * Math.sin(yaw);
        target.y -= trip.nextStop ? 0.09 : 0.055;
        reach.aim(target, 1);
      }
    }
  });

  if (reduced) return null;
  return (
    <group ref={root} position={[STANDBY_X, 0, LANE.idle]} visible={false}>
      <primitive object={rig.scene} dispose={null} />
      {createPortal(
        LIVING_PASS ? (
          <CommisHead />
        ) : (
          <group scale={0.7}>
            <PortraitHead cookId={3} />
          </group>
        ),
        rig.socket
      )}
      {createPortal(
        <>
          <group ref={foodRef}>
            {trip && <LoadedTray trip={trip} />}
          </group>
          <group ref={cleanRef} visible={false}>
            <CleanPlateStack />
          </group>
        </>,
        rig.tray
      )}
    </group>
  );
}

/** The drop shelf under the hatch: a fixed bench slab where the kitchen leg
 *  stages the real trip for the waiter's pickup — the staged tray is the
 *  same TripPlates, so the payload never teleports or duplicates. Relay
 *  only; mounted as a world sibling, not merged into the static bench. */
export function HatchShelf() {
  const trip = useGame((s) =>
    s.phase === "service" ? s.delivery.relay?.shelf : null,
  );
  return (
    <group name="HatchShelf" position={RELAY_SHELF}>
      <mesh position={[0, -0.05, 0]} receiveShadow>
        <boxGeometry args={[0.84, 0.04, 0.71]} />
        <meshStandardMaterial color={PETROL} roughness={0.65} />
      </mesh>
      <mesh position={[0, -0.05, 0.355]}>
        <boxGeometry args={[0.84, 0.027, 0.012]} />
        <meshStandardMaterial color={COPPER} metalness={0.6} roughness={0.38} />
      </mesh>
      {trip && (
        <group name="StagedTray">
          <LoadedTray trip={trip} />
        </group>
      )}
    </group>
  );
}
