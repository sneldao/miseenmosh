/** A real brigade body: Meshy T2.5/N1 pilot mesh with the approved collage
 *  portrait socketed on the head bone — the same runtime pattern as Petra,
 *  parameterised per cook. Tool props are procedural and ride bone-local
 *  sockets measured against the Work clip (assets/meshy/probe-sockets.mjs).
 *
 *  All body motion comes from the GLB clips — the service clock drives the
 *  mixer, so pause, out-of-service and reduced-motion all behave like the
 *  rest of the kitchen. Gaze/reaction are small additive offsets on top.
 *
 *  Between tickets the body does not freeze on Work's first frame: it plays a
 *  neutral window cut from that same clip (see `idleLoops.ts`), slowed and
 *  staggered, with its board/knife beats fired from here — the beat timing
 *  lives in the loop, so the calls live with the loop. `Cook.mood` (Dev 3)
 *  drives the slump/brace/tremble offsets and the tempo, so the body is the
 *  gauge, not a second reading of the simulation. */

import { Fragment, useEffect, useMemo, useRef } from "react";
import { useFrame, createPortal } from "@react-three/fiber";
import {
  AnimationMixer,
  AnimationUtils,
  Group,
  MathUtils,
  Vector3,
  Bone,
  Object3D,
  Quaternion,
  SkinnedMesh,
  LoopOnce,
  LoopRepeat,
  type AnimationAction,
  type AnimationClip,
  type Material,
  type MeshStandardMaterial,
} from "three";
import { clone as skeletonClone } from "three/examples/jsm/utils/SkeletonUtils.js";
import { useGame } from "../game/state";
import { sfx } from "../game/sound";
import { useReducedMotion, INK } from "./artDirection";

import { PortraitHead } from "./IllustratedCook";
import DimitriHead from "./DimitriHead";
import { LIVING_PASS, SIGNATURE_SERVICE } from "./livingPass";
import { signatureWhisk } from "../game/panStroke";
import { LineHead } from "./ServiceFace";
import { createReach } from "./reach";
import { seatForTable } from "../game/delivery";
import { SAUCE_PAN } from "./restaurantLayout";
import {
  applyMoodPose,
  applyStandbySway,
  breathAt,
  buildIdleClips,
  idleRate,
  makeIdleDrive,
  moodPose,
  workTimeScale,
  type IdleDrive,
} from "./idleLoops";
import type { GLTF } from "three/examples/jsm/loaders/GLTFLoader.js";

/** brass ferrule on the spoon — the toolkit's one metal accent */
const GOLD = "#c9a24a";

// Local joint rotations (MCP to fingertip), fitted on runtime-dimitri's Work clip.
// The handle passes through (-25, 85, 26) mm in RightHand space.
const SPOON_GRIP = {
  Index: [
    [0.4387, -0.4768, 0.339, 0.6821], [0.3568, -0.1217, 0.0068, 0.9262], [0.1616, 0.0303, 0.0387, 0.9856],
  ],
  Middle: [
    [0.2452, -0.4517, 0.3321, 0.7909], [0.4859, -0.0475, 0.1687, 0.8563], [0.2764, -0.0332, 0.0717, 0.9578],
  ],
  Ring: [
    [0.2241, -0.4168, 0.0797, 0.8773], [0.56, -0.0457, 0.2949, 0.7729], [0.4073, 0.0335, -0.0244, 0.9124],
  ],
  Pinky: [
    [0.6867, -0.3032, 0.3488, 0.5612], [-0.0121, 0.133, -0.1553, 0.9788], [0.3238, 0.1398, -0.1949, 0.9152],
  ],
  Thumb: [
    [0.2734, -0.6629, 0.0748, 0.693], [0.0441, 0.2003, 0.0545, 0.9772], [0.2437, -0.2088, 0.4315, 0.8431],
  ],
} as const;

// per-frame gaze scratch: three quaternions and three axes, allocated once
// for the whole page rather than nine objects per cook per frame
const SCRATCH = new Vector3();
const SCRATCH2 = new Vector3();
const SCRATCH3 = new Vector3();
const SCRATCH4 = new Vector3();
const SCRATCH_GOAL = new Vector3();
const GRIP_OFF = new Vector3();
const SCRATCH_Q = new Quaternion();
const SCRATCH2_Q = new Quaternion();
const SCRATCH3_Q = new Quaternion();
/** wrist->tip offset while tasting: mostly horizontal, bowl toward the mouth */
const TASTE_OFFSET = new Vector3(0.19, -0.025, -0.13);
/** wrist->tip offset while pouring over the plate: bowl hanging just above */
const POUR_OFFSET = new Vector3(0.04, -0.22, 0.105);
const PLATE_ABOVE = new Vector3(0, 0.12, 0);
const GAZE_Y = new Quaternion();
const GAZE_P = new Quaternion();
const GAZE_R = new Quaternion();
const AXIS_X = new Vector3(1, 0, 0);
const AXIS_Y = new Vector3(0, 1, 0);
const AXIS_Z = new Vector3(0, 0, 1);


const REQUIRED_CLIPS = ["Work", "Walking", "Running"] as const;

/** generated one-shot reactions: fired from state stamps, never a timeline */
const ONE_SHOT = new Set(["Walkout", "Flinch", "Smug", "Smash", "Relief", "Panic"]);
/** the generated apron-rip reads at the station, then the scripted slide runs the exit */
const WALK_SLIDE_AT = 2.3;
/** blend into the Running clip before the Walkout tail clamps */
const WALK_RUN_AT = 4.2;
/** scream flinch reads for most of the 1.97s clip, then the idle loop resumes */
const FLINCH_DUR = 1.9;

/** Bone-local socket spec: position + euler on the named bone, measured so
 *  the tool's working end reaches its target mid-clip. */
interface SocketSpec {
  bone: string;
  position: [number, number, number];
  rotation: [number, number, number];
  prop: "spoon" | "whisk" | "bowl";
}

export interface BrigadeConfig {
  cookId: number;
  /** world x of the station centre */
  x: number;
  sockets: SocketSpec[];
  /** PortraitHead is tuned for the illustrated bodies; the real bodies need
   *  per-cook scale so the collage face reads at head size */
  portraitScale: number;
}

export const BRIGADE: Record<number, { glb: string; config: Omit<BrigadeConfig, "cookId" | "x"> }> = {
  1: {
    glb: "runtime-dimitri",
    config: {
      portraitScale: 0.52,
      sockets: [
        { bone: "mixamorigRightHand", position: [0, 0, 0.058], rotation: [-1.384, -0.115, 0.202], prop: "spoon" },
      ],
    },
  },
  2: {
    glb: "runtime-anwar",
    config: {
      portraitScale: 0.82,
      sockets: [
        { bone: "mixamorigRightHand", position: [0, 0, 0.04], rotation: [-2.302, -0.462, 0.845], prop: "whisk" },
        { bone: "mixamorigLeftForeArm", position: [0.036, 0.364, 0.096], rotation: [-1.815, -0.525, 1.682], prop: "bowl" },
      ],
    },
  },
};

function findBone(root: Object3D, ...names: string[]): Bone | null {
  const want = names.map((n) => n.replace(/:/g, ""));
  let hit: Bone | null = null;
  root.traverse((o) => {
    if (!hit && (o as Bone).isBone && want.includes(o.name.replace(/:/g, ""))) hit = o as Bone;
  });
  return hit;
}

/** Procedural station tools, modelled on the illustrated cook's toolkit:
 *  ink handles, wood spoon, steel whisk wires, cream bowl. Built along -Y
 *  from the socket origin so the probe-measured sockets aim the working
 *  end, not the grip. */
function ToolProp({
  kind,
  tip,
}: {
  kind: SocketSpec["prop"];
  /** Living Pass: the probe-measured spoon-bowl centre, shared with the
   *  working pan so the sauce wake follows the real spoon */
  tip?: React.MutableRefObject<Group | null>;
}) {
  if (kind === "spoon") {
    const metal = (
      <meshStandardMaterial color={INK} metalness={0.5} roughness={0.5} />
    );
    return (
      <group>
        {/* handle and ferrule aimed through the palm — the group carries the
            measured palm-space transform so the shaft runs through the fist
            without moving the tip contact */}
        <group
          position={LIVING_PASS ? [0, -0.245, 0.004] : [0, 0, 0]}
          rotation={LIVING_PASS ? [0.252324, 0.002558, 0.020167] : [0, 0, 0]}
        >
          <mesh position={[0, LIVING_PASS ? 0.196675 : -0.0775, 0]} castShadow>
            <cylinderGeometry args={[LIVING_PASS ? 0.0095 : 0.011, LIVING_PASS ? 0.0095 : 0.011, LIVING_PASS ? 0.39335 : 0.285, 8]} />
            {metal}
          </mesh>
          <mesh position={[0, LIVING_PASS ? 0.036 : -0.212, 0]}>
            <cylinderGeometry args={[0.014, 0.011, 0.03, 8]} />
            <meshStandardMaterial color={GOLD} metalness={0.7} roughness={0.35} />
          </mesh>
        </group>
        {/* the scooped oval bowl, tipped so the rim reads open — the probe
            anchors on this mesh, the bead group below is just the sauce */}
        <mesh name="SpoonTip" position={[0, -0.245, 0.004]} rotation={[0.35, 0, 0]} scale={[0.85, 1.35, 0.5]} castShadow>
          <sphereGeometry args={[0.035, 12, 9]} />
          <meshStandardMaterial color="#6a4a30" roughness={0.6} />
        </mesh>
        {/* spoon tip socket: the bowl's measured centre [0,-.245,0] — the
            sauce wake feeds from this node */}
        <group ref={tip} position={[0, -0.245, 0]}>
          {/* a bead of sauce clinging to the lift — what he just drew up */}
          <mesh position={[0, -0.004, 0.014]}>
            <sphereGeometry args={[0.011, 8, 6]} />
            <meshStandardMaterial color="#7a4a22" roughness={0.3} />
          </mesh>
          <mesh position={[0, -0.012, 0.012]} scale={[0.5, 1.6, 0.5]}>
            <sphereGeometry args={[0.006, 6, 5]} />
            <meshStandardMaterial color="#7a4a22" roughness={0.3} />
          </mesh>
        </group>
      </group>
    );
  }
  if (kind === "whisk") {
    return (
      <group>
        <mesh position={[0, -0.05, 0]} castShadow>
          <cylinderGeometry args={[0.015, 0.015, 0.1, 8]} />
          <meshStandardMaterial color="#6a4a30" roughness={0.7} />
        </mesh>
        {[0, 1, 2, 3].map((i) => (
          <mesh key={i} rotation={[0.28 * (i % 2 === 0 ? 1 : -1), (i >> 1) * Math.PI, 0]} position={[0, -0.19, 0]}>
            <cylinderGeometry args={[0.0035, 0.002, 0.2, 4]} />
            <meshStandardMaterial color={INK} metalness={0.6} roughness={0.4} />
          </mesh>
        ))}
      </group>
    );
  }
  return (
    <group>
      <mesh scale={[1, 0.62, 1]} castShadow>
        <sphereGeometry args={[0.15, 16, 10]} />
        <meshStandardMaterial color="#e8ddc4" roughness={0.7} />
      </mesh>
      {/* batter surface inside the cradled bowl */}
      <mesh position={[0, 0.045, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[0.115, 16]} />
        <meshStandardMaterial color="#efe0b8" roughness={0.9} />
      </mesh>
    </group>
  );
}

export default function BrigadeCook({ x, cookId, gltf, config, tip }: { x: number; cookId: number; gltf: GLTF; config: Omit<BrigadeConfig, "cookId" | "x">; tip?: React.MutableRefObject<Group | null> }): JSX.Element {
  const root = useRef<Group>(null);
  const reduced = useReducedMotion();

  const rig = useMemo(() => {
    const scene = skeletonClone(gltf.scene);
    const socket = scene.getObjectByName("PortraitSocket") ?? null;
    const head = findBone(scene, "mixamorig:Head", "mixamorigHead");
    const spine1 = findBone(scene, "mixamorig:Spine1", "mixamorigSpine1");
    const spine2 = findBone(scene, "mixamorig:Spine2", "mixamorigSpine2");
    const leftArm = findBone(scene, "mixamorig:LeftArm", "mixamorigLeftArm");
    const rightArm = findBone(scene, "mixamorig:RightArm", "mixamorigRightArm");
    const rightFore = findBone(scene, "mixamorig:RightForeArm", "mixamorigRightForeArm");
    const rightHand = findBone(scene, "mixamorig:RightHand", "mixamorigRightHand");
    const leftFore = findBone(scene, "mixamorig:LeftForeArm", "mixamorigLeftForeArm");
    const leftHand = findBone(scene, "mixamorig:LeftHand", "mixamorigLeftHand");
    if (!socket) throw new Error(`${BRIGADE[cookId].glb}.glb: PortraitSocket node missing`);
    if (!head) throw new Error(`${BRIGADE[cookId].glb}.glb: head bone missing`);

    const clips = new Map<string, AnimationClip>();
    for (const c of gltf.animations) clips.set(c.name, c);
    for (const name of REQUIRED_CLIPS) {
      if (!clips.has(name)) throw new Error(`${BRIGADE[cookId].glb}.glb: clip ${name} missing`);
    }
    // the pilot ships no idle clip — Ready is the Work clip's settled frame
    // (reduced motion and the pre-first-ticket hold park on it), and the idle
    // loops are measured neutral windows of the same clip
    clips.set("Ready", AnimationUtils.subclip(clips.get("Work")!, "Ready", 0, 1, 30));
    if (cookId === 1 && LIVING_PASS) {
      // the measured stir window: Work frames 27..72 keep the spoon inside
      // the actual pot — the clip's first and last frames pierce the worktop
      clips.set("Stir", AnimationUtils.subclip(clips.get("Work")!, "Stir", 27, 73, 30));
    }
    for (const idleClip of buildIdleClips(clips, cookId)) clips.set(idleClip.name, idleClip);

    // tool sockets: Groups hard-parented to bones at the measured local
    // transforms so the props ride the hands through the whole clip
    const sockets = config.sockets.map((spec) => {
      const bone = findBone(scene, `mixamorig:${spec.bone.replace("mixamorig", "")}`, spec.bone);
      if (!bone) throw new Error(`${BRIGADE[cookId].glb}.glb: bone ${spec.bone} missing`);
      const g = new Group();
      g.name = `Socket_${spec.prop}`;
      g.position.set(...spec.position);
      g.rotation.set(...spec.rotation);
      bone.add(g);
      return g;
    });

    const owned: Material[] = [];
    scene.traverse((o) => {
      if ((o as SkinnedMesh).isSkinnedMesh || (o as SkinnedMesh).isMesh) {
        const m = o as SkinnedMesh;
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
      }
    });

    // PropertyMixer skips writes on held frames. Undo additive pose layers
    // even when the clip does not advance.
    const poseBones = [spine1, spine2, leftArm].flatMap((bone) =>
      bone ? [{ bone, raw: bone.quaternion.clone() }] : [],
    );
    const restorePose = () => {
      for (const { bone, raw } of poseBones) bone.quaternion.copy(raw);
    };
    const grip = LIVING_PASS && cookId === 1
      ? Object.entries(SPOON_GRIP).flatMap(([digit, joints]) =>
        joints.map((values, i) => {
          const name = `RightHand${digit}${i + 1}`;
          const bone = findBone(scene, `mixamorig:${name}`, `mixamorig${name}`);
          if (!bone) throw new Error(`Dimitri grip: missing ${name}`);
          return { bone, pose: new Quaternion().fromArray(values).normalize() };
        }))
      : [];
    const capturePose = () => {
      for (const { bone, raw } of poseBones) raw.copy(bone.quaternion);
      // the spoon is always attached — re-pin the fitted grip after the clip writes
      for (const { bone, pose } of grip) bone.quaternion.copy(pose);
    };
    const mixer = new AnimationMixer(scene);
    const actions = new Map<string, AnimationAction>();
    for (const [name, clip] of clips) {
      const a = mixer.clipAction(clip);
      a.setLoop(ONE_SHOT.has(name) ? LoopOnce : LoopRepeat, Infinity);
      a.clampWhenFinished = true;
      actions.set(name, a);
    }
    const ready = actions.get("Ready")!;
    ready.reset().play();
    mixer.update(0);
    capturePose();
    scene.updateMatrixWorld(true);

    const spineBind = spine2 ? spine2.scale.clone() : null;
    // two-bone IK on each arm: overrides are captured after the mixer writes
    // and restored before it runs again, so clip poses are never eaten
    const reachR = rightArm && rightFore && rightHand ? createReach(rightArm, rightFore, rightHand) : null;
    const reachL = leftArm && leftFore && leftHand ? createReach(leftArm, leftFore, leftHand) : null;
    return { scene, socket, head, spine1, spine2, spineBind, leftArm, rightArm, rightFore, rightHand, leftFore, leftHand, reachR, reachL, restorePose, capturePose, clips, mixer, actions, ownedMaterials: owned, sockets };
  }, [gltf, cookId, config]);

  useEffect(() => {
    for (const [name, clip] of rig.clips) {
      const a = rig.mixer.clipAction(clip);
      a.reset();
      a.setLoop(ONE_SHOT.has(name) ? LoopOnce : LoopRepeat, Infinity);
      a.clampWhenFinished = true;
      rig.actions.set(name, a);
    }
    const ready = rig.actions.get("Ready")!;
    ready.reset().play();
    rig.mixer.update(0);
    rig.capturePose();
    current.current = ready;
    headRaw.current.copy(rig.head.quaternion);
    return () => {
      rig.mixer.stopAllAction();
      rig.mixer.uncacheRoot(rig.scene);
      rig.ownedMaterials.forEach((m) => m.dispose());
      const skeletons = new Set<SkinnedMesh["skeleton"]>();
      rig.scene.traverse((o) => {
        if ((o as SkinnedMesh).isSkinnedMesh) skeletons.add((o as SkinnedMesh).skeleton);
      });
      skeletons.forEach((sk) => sk.dispose());
    };
  }, [rig]);

  const previousServiceTime = useRef(0);
  const lastNight = useRef<number | null>(null);
  const lastEvent = useRef<unknown>(undefined);
  const react = useRef<{ kind: string; at: number } | null>(null);
  const outAt = useRef<number | null>(null);
  const wasService = useRef(false);
  const current = useRef<AnimationAction | null>(null);
  const headRaw = useRef(rig.head.quaternion.clone());
  const gaze = useRef({ yaw: 0, pitch: 0, roll: 0 });
  const time = useRef(0);
  const outElapsed = useRef(0);
  /** last strain-spike stamp consumed: a new one fires the flinch once */
  const lastStrain = useRef<number | null>(null);
  const flinchAt = useRef<number | null>(null);
  /** relief/panic spike stamps: new ones fire their one-shot reaction once */
  const lastRelief = useRef<number | null>(null);
  const lastPanic = useRef<number | null>(null);
  /** the brigade's ×3 clap: each cook takes it once, then back to the bench */
  const lastClap = useRef<number | null>(null);
  /** the newest state-driven reaction (plate verdict or spike), one at a time */
  const overlay = useRef<{ kind: "Smug" | "Smash" | "Relief" | "Panic"; at: number } | null>(null);
  /** reactions that land mid-ticket wait for the next idle window; a
   *  send-back re-fires the plate in the same tick, so playing it at the
   *  stamp would never be seen */
  const queued = useRef<{ kind: "Smug" | "Relief"; until: number; readyAt?: number } | null>(null);
  /** the idle loop state for this body: window, phase, beats */
  const idle = useRef<IdleDrive | null>(null);
  /** Dimitri's sauce arc: which beat the face/spoon are playing and when it
   *  opened on the service clock (capture ties to serviceTime - startedAt) */
  const sauceMood = useRef<"warn" | "saved" | "split" | null>(null);
  const sauceAt = useRef(0);
  /** wrist overrides ride beside the arm reaches: capture the clip-written
   *  pose each frame, rotate the grip so wrist->tip points at the target */
  const wristPose = useRef({ applied: false, saved: new Quaternion() });

  const crossfade = (next: AnimationAction) => {
    if (current.current === next) return;
    next.reset();
    next.setEffectiveTimeScale(1);
    next.setEffectiveWeight(1);
    next.play();
    if (current.current) {
      next.crossFadeFrom(current.current, 0.28, false);
    }
    current.current = next;
  };

  useFrame((rs, frameDelta) => {
    const g = root.current;
    if (!g) return;
    const s = useGame.getState();
    const cook = s.cooks[cookId];

    // --- new night, retry or a backwards clock: reset everything local
    if (s.career.night !== lastNight.current || s.serviceTime < previousServiceTime.current) {
      lastNight.current = s.career.night;
      previousServiceTime.current = s.serviceTime;
      lastEvent.current = undefined;
      react.current = null;
      outAt.current = null;
      outElapsed.current = 0;
      lastStrain.current = null;
      flinchAt.current = null;
      lastRelief.current = null;
      lastPanic.current = null;
      overlay.current = null;
      queued.current = null;
      wasService.current = false;
      time.current = 0;
      idle.current = null;
      sauceMood.current = null;
      sauceAt.current = 0;
      wristPose.current.applied = false;
      rig.reachR?.restore();
      rig.reachL?.restore();
      gaze.current.yaw = 0;
      gaze.current.pitch = 0;
      gaze.current.roll = 0;
      g.visible = true;
      g.position.set(x, 0, -3.95);
      g.rotation.set(0, 0, 0);
      rig.restorePose();
      rig.mixer.stopAllAction();
      const ready = rig.actions.get("Ready")!;
      ready.reset().play();
      rig.mixer.update(0);
      rig.capturePose();
      current.current = ready;
      headRaw.current.copy(rig.head.quaternion);
      if (rig.spine2 && rig.spineBind) rig.spine2.scale.copy(rig.spineBind);
      rig.scene.updateMatrixWorld(true);
    }

    // --- exit tail: a walked-out cook still gets their leave during
    // review/ending; nobody else animates off the service clock
    const exitTail = !!cook?.walkedOut && (s.phase === "review" || s.phase === "ending");

    if (s.phase !== "service" && !exitTail) {
      if (wasService.current) {
        wasService.current = false;
        react.current = null;
      }
      return;
    }
    wasService.current = true;
    // the first bite freezes service, not the answer to it: when Dimitri's
    // plate is being tasted he leaves the stir on wall-clock time for the
    // verdict reaction, so the final cutaway is a person watching rather
    // than a frozen work frame
    const watchingBite =
      SIGNATURE_SERVICE &&
      cookId === 1 &&
      !!s.taste &&
      s.taste.cookName === cook?.name;
    if (s.paused) {
      if (!watchingBite) return;
      rig.reachR?.restore();
      rig.reachL?.restore();
      if (wristPose.current.applied && rig.rightHand) {
        rig.rightHand.quaternion.copy(wristPose.current.saved);
        wristPose.current.applied = false;
      }
      const delta = Math.max(0, Math.min(0.1, frameDelta));
      const biteAge = Math.max(0, (performance.now() - (s.taste?.startedAt ?? 0)) / 1000);
      if (biteAge >= 2.35) {
        const band = s.taste?.band;
        const reaction = band === "nectar" || band === "delight"
          ? "Relief"
          : band === "horror"
            ? "Flinch"
            : "Ready";
        const action = rig.actions.get(reaction) ?? rig.actions.get("Ready")!;
        crossfade(action);
        if (reduced) {
          action.time = Math.min(action.getClip().duration * 0.68, Math.max(0, action.getClip().duration - 0.01));
          action.setEffectiveTimeScale(0);
        }
      }
      rig.restorePose();
      rig.head.quaternion.copy(headRaw.current);
      rig.mixer.update(reduced && biteAge < 2.35 ? 0 : delta);
      rig.capturePose();
      headRaw.current.copy(rig.head.quaternion);
      return;
    }

    // rewind last frame's arm/wrist overrides before the mixer rewrites the
    // clip pose — a no-op when none were applied
    rig.reachR?.restore();
    rig.reachL?.restore();
    if (wristPose.current.applied && rig.rightHand) {
      rig.rightHand.quaternion.copy(wristPose.current.saved);
      wristPose.current.applied = false;
    }

    // animation runs on real frame delta only — warning/taste/reach read the
    // real serviceTime separately; adding service steps here nearly doubled
    // the hero pan's speed
    const delta = Math.max(0, Math.min(0.1, frameDelta));
    previousServiceTime.current = s.serviceTime;
    time.current += delta;
    const t = time.current;

    // --- event tail: plate verdicts and whisk help aimed at this cook
    const tail = s.events[s.events.length - 1] ?? null;
    if (lastEvent.current === undefined) {
      lastEvent.current = tail;
    } else if (tail !== lastEvent.current) {
      const idx = lastEvent.current === null ? -1 : s.events.indexOf(lastEvent.current as never);
      const start = lastEvent.current === null ? 0 : idx >= 0 ? idx + 1 : Math.max(0, s.events.length - 1);
      for (let i = start; i < s.events.length; i++) {
        const e = s.events[i];
        if (e.kind === "plate" && cook && e.cookName === cook.name) {
          react.current = { kind: e.verdict, at: t };
          if (e.verdict === "sendback") queued.current = { kind: "Smug", until: t + 12 };
          else if (e.verdict === "smash") overlay.current = { kind: "Smash", at: t };
        }
        if (e.kind === "intervention" && e.action === "whisk" && cook && e.cookName === cook.name) {
          react.current = { kind: "serve", at: t };
        }
      }
      lastEvent.current = tail;
    }
    const rp = react.current ? Math.min(1, (t - react.current.at) / 1.4) : 1;
    if (rp >= 1) react.current = null;
    const reacting = react.current;

    // --- relief and panic spikes fire their one-shot once: relief when a
    // save/rescue or praise lands, panic when their own station ignites
    const reliefAt = cook?.spikes?.reliefAt ?? 0;
    if (lastRelief.current === null) lastRelief.current = reliefAt;
    else if (reliefAt > lastRelief.current) {
      lastRelief.current = reliefAt;
      queued.current = { kind: "Relief", until: t + 12 };
    }
    const panicAt = cook?.spikes?.panicAt ?? 0;
    if (lastPanic.current === null) lastPanic.current = panicAt;
    else if (panicAt > lastPanic.current) {
      lastPanic.current = panicAt;
      overlay.current = { kind: "Panic", at: t };
    }
    // the room's one happy stamp: a clean run gets a clap out of the bench
    const clapAt = s.clapAt ?? 0;
    if (lastClap.current === null) lastClap.current = clapAt;
    else if (clapAt > lastClap.current) {
      lastClap.current = clapAt;
      if (!cook?.walkedOut) queued.current = { kind: "Smug", until: t + 12 };
    }

    // --- walkout: the generated clip plays the apron rip at the station,
    // then the same wall-hugging exit as before under the Running clip
    if (cook?.walkedOut) {
      const leave = rig.actions.get("Walkout") ?? rig.actions.get("Running")!;
      if (outAt.current === null) {
        outAt.current = s.serviceTime;
        crossfade(leave);
        outElapsed.current = Math.max(0, s.serviceTime - (cook.walkoutAt ?? s.serviceTime));
      }
      outElapsed.current += delta;
      const elapsed = outElapsed.current;
      if (elapsed >= WALK_RUN_AT && current.current === leave && leave !== rig.actions.get("Running")) {
        crossfade(rig.actions.get("Running")!);
      }
      if (rig.spine2 && rig.spineBind) rig.spine2.scale.copy(rig.spineBind);
      g.rotation.y = MathUtils.damp(g.rotation.y, elapsed >= WALK_SLIDE_AT ? -Math.PI / 2 : 0, 12, delta);
      g.position.x = x - 2.8 * Math.max(0, Math.min(elapsed, WALK_SLIDE_AT + 2.0) - WALK_SLIDE_AT);
      g.position.z = -3.95;
      g.visible = g.position.x > -8.5;
      if (!g.visible && elapsed >= WALK_SLIDE_AT + 2.0) return;
      rig.restorePose();
      rig.head.quaternion.copy(headRaw.current);
      rig.mixer.update(delta);
      rig.capturePose();
      headRaw.current.copy(rig.head.quaternion);
      return;
    }
    outAt.current = null;
    g.visible = true;
    g.position.x = x;
    g.position.z = -3.95;
    // the only time these bodies leave the floor: a small hop on the clap,
    // frame-timed so it lands even while the service clock waits on the chef
    const clapSince = s.clapAt ? (performance.now() - s.clapAt) / 1000 : 99;
    g.position.y =
      !reduced && clapSince < 2.0
        ? Math.abs(Math.sin(clapSince * Math.PI * 3.2)) *
          0.035 *
          Math.exp(-clapSince * 2.4)
        : 0;
    // the hop is a clap; the roll is the dance — phase-offset per station so
    // the bench moves as a room, not a chorus line
    g.rotation.z =
      !reduced && clapSince < 2.6
        ? Math.sin(clapSince * Math.PI * 3.2 + (cook?.station ?? 0) * 1.1) *
          0.05 *
          Math.exp(-clapSince * 1.8)
        : 0;

    // --- work vs idle: one whole performance per active ticket, sped to fit
    // the ticket's real plating duration — and between tickets the idle prep
    // loop, never a frozen frame
    const active = s.tickets.find((tk) => tk.station === cook?.station && tk.state === "plating");
    const readyTicket = s.tickets.some((tk) => tk.station === cook?.station && (tk.state === "ready" || tk.state === "pass"));
    const working = !!active;
    const mood = cook?.mood;
    const pose = moodPose(mood);
    // Dimitri's work IS the stir — the measured 27..72 window of Work where
    // the spoon stays inside the actual pot
    const workName = cookId === 1 && LIVING_PASS ? "Stir" : "Work";
    const work = rig.actions.get(workName) ?? rig.actions.get("Work")!;

    // --- Dimitri's sauce arc: the live warn beats a countdown on the real
    // service clock; its end resolves to the save or the miss
    // the warn is THIS ticket's panic — another station's (or another
    // job's) sauce never trips Dimitri's alarm
    const liveWarn =
      cookId === 1 &&
      LIVING_PASS &&
      !!s.sauce &&
      active != null &&
      s.sauce.ticketId === active.id &&
      s.serviceTime + 1e-6 < s.sauce.until;
    const warnAge = s.sauce?.startedAt != null ? s.serviceTime - s.sauce.startedAt : 0;
    const resolvedPhase =
      !s.sauce && s.lastSauceCue && s.lastSauceCue.station === 1
        ? s.lastSauceCue.phase
        : null;
    const sauceNow = liveWarn
      ? "warn"
      : resolvedPhase === "saved"
        ? "saved"
        : resolvedPhase === "split"
          ? "split"
          : null;
    if (sauceNow && sauceNow !== sauceMood.current) {
      sauceMood.current = sauceNow;
      sauceAt.current = s.serviceTime;
    } else if (!sauceNow && sauceMood.current && s.serviceTime - sauceAt.current > 4) {
      sauceMood.current = null;
    }

    // the Living Pass hero beat: Night 2's first five seconds, while the
    // first-sauce lamb is still on the rail and nothing is cooking, Dimitri
    // stirs the pot, lifts, tastes and checks the range — real service
    // clock, so pause and new-night both hold
    const hero =
      cookId === 1 &&
      LIVING_PASS &&
      !reduced &&
      s.career.night === 2 &&
      s.serviceTime < 5 &&
      !working &&
      s.tickets.some((tk) => tk.lesson === "first-sauce" && tk.state === "rail");

    if (hero) {
      crossfade(rig.actions.get("Stir") ?? rig.actions.get("Work")!);
      idle.current = null;
    } else if (!working && !reduced) {
      // the loop is the body's whole idle life: its own tempo, its own
      // window per loop, its own beats — and the beats are what Dev 3
      // published the SFX names for
      if (!idle.current) idle.current = makeIdleDrive(cookId, mood);
      const d = idle.current;
      if (d) {
        // a new scream strain-spike fires the flinch once — the loop keeps
        // stepping underneath so it resumes the same window on the way out
        const strainAt = cook?.spikes?.strainAt ?? 0;
        if (lastStrain.current === null) lastStrain.current = strainAt;
        else if (strainAt > lastStrain.current) {
          lastStrain.current = strainAt;
          flinchAt.current = t;
        }
        const flinch = flinchAt.current !== null && t - flinchAt.current < FLINCH_DUR
          ? rig.actions.get("Flinch") ?? null
          : null;
        // the newest reaction wins over the flinch; each plays once for its
        // own clip length, then the idle loop resumes where it was
        const q = queued.current;
        if (q) {
          if (q.readyAt === undefined) q.readyAt = t + 0.4;
          else if (t >= q.readyAt) {
            queued.current = null;
            if (t <= q.until) overlay.current = { kind: q.kind, at: t };
          }
        }
        const ov = overlay.current;
        const ovAction = ov ? rig.actions.get(ov.kind) ?? null : null;
        const ovLive = ovAction && t - ov!.at < ovAction.getClip().duration ? ovAction : null;
        if (!ovLive) overlay.current = null;
        const beats = d.step(cookId, delta, mood, true);
        if (!flinch && !ovLive) for (const b of beats) sfx(b.sound, { pan: MathUtils.clamp(x / 8, -1, 1), vol: b.vol });
        // the watch stands the Ready pose — a different silhouette from the
        // bench windows, so "between tickets" reads at a glance
        const next = ovLive ?? flinch ?? rig.actions.get(d.watching ? "Ready" : d.variant.id);
        if (next) {
          if (current.current !== next) {
            // resume the window where the loop actually is, so swapping
            // variants never restarts a gesture from its first frame
            crossfade(next);
            if (!flinch && !ovLive && !d.watching) next.time = Math.min(d.t, Math.max(0, next.getClip().duration - 1e-3));
          }
          if (flinch || ovLive) next.setEffectiveTimeScale(1);
          else if (!d.watching) next.setEffectiveTimeScale(idleRate(cookId, d.variant, d.loop, mood));
        } else {
          crossfade(rig.actions.get("Ready")!);
        }
      } else {
        crossfade(rig.actions.get("Ready")!);
      }
    } else {
      if (queued.current) queued.current.readyAt = undefined;
      crossfade(working ? work : rig.actions.get("Ready")!);
      if (working) {
        const base = workTimeScale(active!.plateDur, work.getClip().duration, mood);
        if (liveWarn) {
          // the warn: he keeps stirring, then the spoon eases onto the
          // check-lift pose (Work frame 67 = Stir frame 40) inside 1.6 s
          const arrest = Math.min(1, Math.max(0, warnAge) / 1.6);
          work.setEffectiveTimeScale(base * (1 - arrest));
          const liftT = 40 / 30; // frame 67 of Work inside the 27..72 subclip
          work.time += (liftT - work.time) * Math.min(1, Math.max(0, warnAge) / 1.6) * 0.9;
        } else {
          work.setEffectiveTimeScale(base);
        }
        // the next idle stretch starts on a fresh window and phase
        idle.current = null;
      }
    }

    // --- head: restore last raw pose, let the clip write, gaze on top.
    // restorePose runs AFTER the arm-reach rewind and BEFORE the mixer so
    // additive spine/arm offsets never accumulate on held frames
    rig.restorePose();
    rig.head.quaternion.copy(headRaw.current);
    rig.mixer.update(delta);
    rig.capturePose();
    headRaw.current.copy(rig.head.quaternion);

    const damp = 1 - Math.exp(-delta / 0.12);
    let wantYaw = 0;
    let wantPitch = 0;
    let wantRoll = 0;
    if (!reduced) {
      // a ready/pass plate pulls the cook's attention toward the chef
      if (readyTicket && !working) wantYaw = MathUtils.clamp(-x * 0.05, -0.2, 0.2);
      if (!working && !readyTicket) {
        if (idle.current?.watching) {
          wantYaw = Math.sin(t * 0.21 + cookId * 2.3) * 0.3; // on the watch: a slow scan of the rail
          wantPitch -= 0.07; // head up toward the pass
        } else {
          // the old wiggle: the head never sits straight — a slow wander
          // with a wobble on top and a lazy tilt, so the brigade reads
          // funny and alive instead of serious
          wantYaw = Math.sin(t * 0.33 + cookId * 1.7) * 0.09 + Math.sin(t * 0.93 + cookId * 2.9) * 0.06;
          wantPitch += Math.sin(t * 1.07 + cookId) * 0.035;
          wantRoll = Math.sin(t * 0.71 + cookId * 1.3) * 0.05;
        }
      }
      if (reacting?.kind === "serve" || reacting?.kind === "whisk") {
        wantPitch += 0.12 * Math.sin(rp * Math.PI);
      }
      if (reacting?.kind === "sendback") wantPitch += 0.14 * (1 - rp);
      if (reacting?.kind === "smash") wantYaw += (cookId % 2 ? -1 : 1) * 0.18 * (1 - rp);
      // Dimitri's sauce arc rides the head too: raised to the chef at the
      // warn, a nod-and-exhale on the save, a held slump on the miss
      if (cookId === 1 && LIVING_PASS && sauceMood.current) {
        const smAge = s.serviceTime - sauceAt.current;
        if (liveWarn) wantPitch -= 0.3 * Math.min(1, Math.max(0, warnAge) / 1.6);
        else if (sauceMood.current === "saved" && smAge < 1.4)
          wantPitch += 0.16 * Math.sin(Math.min(1, smAge / 1.4) * Math.PI);
        else if (sauceMood.current === "split" && smAge < 2.6)
          wantPitch += 0.3 * Math.sin(Math.min(1, smAge / 2.6) * Math.PI * 0.5);
      }
    }
    gaze.current.yaw += (wantYaw - gaze.current.yaw) * damp;
    gaze.current.pitch += (wantPitch - gaze.current.pitch) * damp;
    gaze.current.roll += (wantRoll - gaze.current.roll) * damp;
    const gy = GAZE_Y.setFromAxisAngle(AXIS_Y, gaze.current.yaw);
    const gp = GAZE_P.setFromAxisAngle(AXIS_X, gaze.current.pitch);
    const gr = GAZE_R.setFromAxisAngle(AXIS_Z, gaze.current.roll);
    rig.head.quaternion.multiply(gy).multiply(gp).multiply(gr);

    // --- the body carries the mood: additive offsets on top of the clip's
    // own pose, dropped entirely under reduced motion
    applyMoodPose({ spine1: rig.spine1, spine2: rig.spine2, leftArm: rig.leftArm }, pose, t, reduced);

    // standing the watch keeps the same sway the runners get — tall and
    // settled, still breathing, not a mannequin
    if (idle.current?.watching) applyStandbySway(rig, t, (cookId + 1) * 3.1, reduced);

    // --- breathing while not plating: absolute from bind scale, never accrues
    if (rig.spine2 && rig.spineBind) {
      const b = breathAt(t, cookId, pose, working, reduced);
      rig.spine2.scale.set(
        rig.spineBind.x * (1 + b),
        rig.spineBind.y,
        rig.spineBind.z * (1 + b)
      );
    }

    // --- arm overrides: written after the mixer, rewound before the next
    // update. The wrist grip rotates so the attached spoon's bowl centre
    // lands on the target while the reach drives the wrist position.
    const spoonTip = cookId === 1 && LIVING_PASS ? tip?.current : null;
    let wristWeight = 0;
    let wristGoal: Vector3 | null = null;
    let gripDir: Vector3 | null = null;
    if (hero && rig.rightHand && spoonTip) {
      const mouthNode = rig.socket?.getObjectByName("DimitriMouth") ?? null;
      // 1.5-2.2 lift to the mouth, 2.2-2.7 taste, 2.7-3.4 ease back down
      const liftW =
        MathUtils.smoothstep(s.serviceTime, 1.5, 2.2) *
        (1 - MathUtils.smoothstep(s.serviceTime, 2.7, 3.4));
      if (liftW > 0 && mouthNode) {
        mouthNode.getWorldPosition(SCRATCH);
        // the offset's direction is fixed, but its length is the actual
        // wrist->bowl-centre distance this frame — no dead-reckoning
        rig.rightHand.getWorldPosition(SCRATCH2);
        spoonTip.getWorldPosition(SCRATCH3);
        GRIP_OFF.copy(TASTE_OFFSET).setLength(SCRATCH2.distanceTo(SCRATCH3));
        wristGoal = SCRATCH_GOAL.copy(SCRATCH).sub(GRIP_OFF);
        gripDir = SCRATCH4.copy(TASTE_OFFSET).normalize();
        wristWeight = liftW;
      }
      // 3.4-4.6 the left hand reaches the range's brass control, then backs off
      const ctrlW =
        MathUtils.smoothstep(s.serviceTime, 3.4, 3.8) *
        (1 - MathUtils.smoothstep(s.serviceTime, 4.2, 4.6));
      if (ctrlW > 0 && rig.reachL) {
        SCRATCH.set(SAUCE_PAN.x + 0.3, SAUCE_PAN.y - 0.16, SAUCE_PAN.z + 0.26);
        rig.reachL.aim(SCRATCH, ctrlW);
      }
    }
    // the real resolution arc: while the stamp is fresh the same technique
    // carries the spoon over the ticket's actual plate — the ribbon's
    // 0.22..0.55 window is when the bowl is held above it
    if (
      cookId === 1 &&
      LIVING_PASS &&
      !reduced &&
      !hero &&
      rig.rightHand &&
      spoonTip &&
      s.lastSauceCue &&
      s.lastSauceCue.station === 1 &&
      !s.sauce &&
      s.tickets.some(
        (tk) =>
          tk.id === s.lastSauceCue!.ticketId &&
          (tk.state === "ready" || tk.state === "plating"),
      )
    ) {
      // Packet J: the player's signature whisk holds the spoon aside for its
      // 1.15 s of strokes — the wrist arc starts after it, timing untouched
      const stampAge =
        s.serviceTime -
        s.lastSauceCue.at -
        (SIGNATURE_SERVICE &&
        signatureWhisk.ticketId === s.lastSauceCue.ticketId &&
        signatureWhisk.at === s.lastSauceCue.at
          ? 1.15
          : 0);
      const pourW =
        stampAge >= 0 && stampAge <= 0.7
          ? MathUtils.smoothstep(stampAge, 0, 0.22) *
            (1 - MathUtils.smoothstep(stampAge, 0.55, 0.7))
          : 0;
      if (pourW > 0) {
        const plateNode = rs.scene.getObjectByName(`PlateTarget-${s.lastSauceCue.ticketId}`);
        if (plateNode && rig.rightHand && spoonTip) {
          plateNode.getWorldPosition(SCRATCH).add(PLATE_ABOVE);
          rig.rightHand.getWorldPosition(SCRATCH2);
          spoonTip.getWorldPosition(SCRATCH3);
          GRIP_OFF.copy(POUR_OFFSET).setLength(SCRATCH2.distanceTo(SCRATCH3));
          wristGoal = SCRATCH_GOAL.copy(SCRATCH).sub(GRIP_OFF);
          gripDir = SCRATCH4.copy(POUR_OFFSET).normalize();
          wristWeight = Math.max(wristWeight, pourW);
        }
      }
    }
    if (wristGoal && wristWeight > 0 && rig.reachR && rig.rightHand && spoonTip) {
      rig.reachR.aim(wristGoal, wristWeight);
      wristPose.current.saved.copy(rig.rightHand.quaternion);
      wristPose.current.applied = true;
      rig.rightHand.getWorldPosition(SCRATCH);
      spoonTip.getWorldPosition(SCRATCH2).sub(SCRATCH).normalize();
      if (gripDir && SCRATCH2.lengthSq() > 1e-6) {
        SCRATCH_Q.setFromUnitVectors(SCRATCH2, gripDir); // world-space align
        SCRATCH2_Q.identity().slerp(SCRATCH_Q, wristWeight); // blended delta
        rig.rightHand.parent?.getWorldQuaternion(SCRATCH_Q);
        rig.rightHand.getWorldQuaternion(SCRATCH3_Q).premultiply(SCRATCH2_Q);
        rig.rightHand.quaternion.copy(SCRATCH_Q.invert().multiply(SCRATCH3_Q));
      }
    } else {
      wristPose.current.applied = false;
    }

    // --- shoulder turn: the whole body eases toward the table his own plate
    // just landed on, but only while the bench is idle — work, the warn and
    // walkouts own the body; it damps back the moment they claim him
    let wantTurn = 0;
    if (cookId === 1 && LIVING_PASS && !reduced && !working && !liveWarn) {
      const arrs = s.delivery.arrivals;
      const lastA = arrs[arrs.length - 1];
      if (lastA && lastA.trip.plates.some((pp) => pp.cookName === "DIMITRI")) {
        const aAge = s.serviceTime - lastA.at;
        if (aAge >= 0.4 && aAge < 3.4) {
          const seat = seatForTable(lastA.trip.table);
          wantTurn = Math.sign((seat?.[0] ?? 0) || 1) * 1.65;
        }
      }
    }
    g.rotation.y = MathUtils.damp(g.rotation.y, wantTurn, 7, delta);
  });

  return (
    <group ref={root} position={[x, 0, -3.95]}>
      <primitive object={rig.scene} dispose={null} />
      {createPortal(
        LIVING_PASS && cookId === 1 ? (
          <DimitriHead />
        ) : SIGNATURE_SERVICE && (cookId === 0 || cookId === 2) ? (
          <LineHead cookId={cookId} />
        ) : (
          <group scale={config.portraitScale}>
            <PortraitHead cookId={cookId} />
          </group>
        ),
        rig.socket
      )}
      {rig.sockets.map((sock, i) => (
        <Fragment key={i}>
          {createPortal(
            <ToolProp
              kind={config.sockets[i].prop}
              tip={cookId === 1 && config.sockets[i].prop === "spoon" ? tip : undefined}
            />,
            sock
          )}
        </Fragment>
      ))}
    </group>
  );
}
