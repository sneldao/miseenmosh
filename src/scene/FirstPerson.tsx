import { useEffect, useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import {
  BufferGeometry,
  CapsuleGeometry,
  CylinderGeometry,
  Euler,
  Group,
  Object3D,
  PerspectiveCamera,
  Quaternion,
  Raycaster,
  Vector2,
  Vector3,
} from "three";
import { useGame, useGameEq, type Ticket } from "../game/state";
import { ticketPlateSig } from "../game/ticketSig";
import {
  selectShot,
  shouldCut,
  DEAD_ZONE,
  type Shot,
} from "../game/cameraDirector";
import { impulseAmp } from "../game/cameraImpulse";
import { gestureAt, gestureWeight } from "../game/gestures";
import FoodModel from "./FoodModel";
import { interactRoots } from "./interactPick";
import { TicketMark } from "./CommisRunner";
import PlateCorrection from "./PlateCorrection";
import { INK, PASS_Z, useReducedMotion } from "./artDirection";
import { canStartOrder } from "../game/culinary";
import { stationAction } from "../game/actionGuard";
import { nudgeWhiskSteer, setWhiskSteer } from "../game/whiskSteer";
import { takeoverCamera } from "./stationCameras";
import {
  INSPECT_CAM,
  OPENING_FOCUS,
  PASS_CAM,
  PASS_EYE,
  STANCE_VIEWS,
  SEAT_ANCHORS,
  tableTop,
} from "./restaurantLayout";
import { LIVING_PASS, SIGNATURE_SERVICE } from "./livingPass";
import { SAUCE_PAN } from "./restaurantLayout";
import { panStroke } from "../game/panStroke";
import { signatureBiteShot } from "./biteCamera";
import { stirArmed } from "./PanWhisk";
import { Kit, supperSkin } from "./SupperKit";
import { MathUtils } from "three";
import { nextDelivery } from "../game/delivery";

/**
 * Phase 1 — the first-person pass.
 *
 * The chef stands behind the pass at eye level. Mouse-look is constrained
 * to a working arc, arrows shimmy along the line, the plate lives in your
 * hands, and clicks raycast from the centre of the screen instead of the
 * cursor. Menus keep the cinematic camera; service dollies in.
 */
const EYE = PASS_EYE[1];
/** The player's stance, and with it the whole service composition. The pass
 *  moved back and the line came forward (artDirection.LINE_SHIFT / PASS_Z),
 *  so the eye steps in from 3.6 to keep the counter a hand's reach away while
 *  the cooks grow from 94 px to ~131 px of a 520 px frame. Measured, not
 *  nudged: at 3.0 the outer station edges land at 87% of the frame width —
 *  the brigade fills the frame without clipping the end counters. */
const STAND_Z = PASS_EYE[2];
const MENU_Y = 3.6;
const MENU_Z = 7.3;
const YAW_MAX = 1.15; // ~66° each way — the room, not a free-look camera
const ROOM_YAW_MAX = 2.8; // in the room you can turn and see the pass burning
const PITCH_MIN = -0.82;
const PITCH_MAX = 0.55;
const FOV_MENU = 40;
const FOV_FP = 66;

const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

type Interact =
  | { kind: "station"; index: number }
  | { kind: "guest"; id: number }
  | { kind: "ticket"; id: number }
  | { kind: "plate"; id: number };

/** A docket can only be started when its own station slot is free —
 *  a held pass plate doesn't block a fresh call. */
const canPullTicket = (
  g: { tickets: Pick<Ticket, "id" | "station" | "state">[] },
  id: number,
) => canStartOrder(g.tickets, id);

const SKIN = "#c99772";
const SLEEVE = "#2a2320";
const CUFF = "#f2ead6";

/** Packet J — the framed saucepan: down over the hero pot's rim, the cook
 *  above it kept in shot. */
const POT_CAM = {
  pos: [-0.4, 1.82, SAUCE_PAN.z + 0.87] as [number, number, number],
  look: [-0.15, 1.27, SAUCE_PAN.z - 0.12] as [number, number, number],
  fov: 44,
};

export default function FirstPerson() {
  const { camera, scene, gl } = useThree();
  const hands = useRef<Group>(null);
  const plate = useRef<Group>(null);
  const leftHand = useRef<Group>(null);
  const rightHand = useRef<Group>(null);
  /** ambient hand life: a slow counter that earns a fidget on its own */
  const fidget = useRef({ t: 0, next: 38, at: 0 });

  const yaw = useRef(0);
  const pitch = useRef(0);
  const strafe = useRef(0);
  const lean = useRef(0);
  const blend = useRef(0);
  const inspBlend = useRef(0);
  const stanceW = useRef(0);
  const introFocus = useRef(0);
  // the diorama leans toward the held plate while it is inspected — the room
  // turns its attention where the player's is
  const inspectFocus = useRef(0);
  const lift = useRef(0);
  // Packet J: damped weight of the over-the-pot frame at the sauce stance
  const potW = useRef(0);
  // Packet J: the serve gesture ends in a small forward release of the hands
  const releaseAt = useRef(0);
  const hadPlate = useRef(false);
  const directorShot = useRef<Shot | null>(null);
  const directorHeldFor = useRef(0);
  const directorW = useRef(0);
  const locked = useRef(false);
  const skipMove = useRef(false);
  const aimTick = useRef(0);
  const keys = useRef({ left: false, right: false, fwd: false, back: false });
  const reduced = useReducedMotion();
  const prevStance = useRef<string | null>(null);
  // the look the player had before the room's auto-aim — handed back on exit
  const roomLook = useRef<{ yaw: number; pitch: number } | null>(null);

  const scratch = useRef({
    inspPos: new Vector3(0, 2.6, 3.7),
    qInsp: new Quaternion(),
    stancePos: new Vector3(),
    qStance: new Quaternion(),
    menuPos: new Vector3(),
    fpPos: new Vector3(),
    camPos: new Vector3(),
    qMenu: new Quaternion(),
    focusPos: new Vector3(...OPENING_FOCUS.pos),
    qFocus: new Quaternion(),
    inspectPos: new Vector3(0.55, 2.05, PASS_Z + 2.35),
    qInspect: new Quaternion(),
    qFp: new Quaternion(),
    qFpStance: new Quaternion(),
    qFpFinal: new Quaternion(),
    qTmp: new Quaternion(),
    euler: new Euler(0, 0, 0, "YXZ"),
    // a camera dummy: Object3D.lookAt points +Z at the target, cameras look -Z
    dummy: new PerspectiveCamera(),
    ray: new Raycaster(),
    centre: new Vector2(0, 0),
    target: new Vector3(),
  });

  useEffect(() => {
    const canvas = gl.domElement;
    const s = scratch.current;
    s.dummy.up.set(0, 1, 0);

    const onLock = () => {
      locked.current = document.pointerLockElement === canvas;
      document.body.classList.toggle("pointer-locked", locked.current);
      // capturing the cursor re-centres it, and the browser reports that warp
      // as the first mousemove's delta — up to a full screen of movement in
      // one event, which slammed the view at the ceiling the moment a player
      // took the pass. The first event after capture is the warp, never a look.
      if (locked.current) skipMove.current = true;
      if (!locked.current) setWhiskSteer(null); // lost capture: authored stroke resumes
    };

    const onMouse = (e: MouseEvent) => {
      if (document.pointerLockElement !== canvas) return;
      if (skipMove.current) {
        skipMove.current = false;
        return;
      }
      const g = useGame.getState();
      // Packet J: a held stir owns the motion — PanWhisk's own listener
      // consumes it; the yaw stays parked while the circle is drawn
      if (SIGNATURE_SERVICE && panStroke.hold) return;
      // LP2.4: during a committed correction the pointer steers the whisk
      // within the pool (food-space, clamped to the rim by the holder) —
      // ahead of inspection, and the camera stays put while hands work
      if (g.correction) {
        if (!g.paused && g.firstPerson)
          nudgeWhiskSteer(e.movementX * 0.00045, e.movementY * 0.00045);
        return;
      }
      if (g.inspecting) {
        g.turnPlate(e.movementX * 0.015);
        return;
      }
      // in the room the head turns all the way — check on the pass you left
      const yawMax = g.stance === "room" ? ROOM_YAW_MAX : YAW_MAX;
      yaw.current = clamp(yaw.current - e.movementX * 0.0022, -yawMax, yawMax);
      pitch.current = clamp(
        pitch.current - e.movementY * 0.002,
        PITCH_MIN,
        PITCH_MAX,
      );
    };

    const fireAtCentre = () => {
      s.ray.setFromCamera(s.centre, camera);
      const hits = s.ray.intersectObjects(interactRoots(scene), true);
      for (const h of hits) {
        let o: Object3D | null = h.object;
        while (o) {
          const it = o.userData?.interact as Interact | undefined;
          if (it) {
            const g = useGame.getState();
            if (it.kind === "station") {
              // one guarded resolution: fire smothers first, a live split on
              // THIS pan whisks, a held split at its own station starts the
              // correction, a running correction owns the hands — otherwise
              // ordinary collect then fire
              const act = stationAction(it.index, {
                held: g.tickets.find((t) => t.state === "pass") ?? null,
                sauce: g.sauce,
                tickets: g.tickets,
                correction: g.correction,
                serviceTime: g.serviceTime,
                burning: !!g.cooks[it.index]?.burning,
              });
              if (act === "fire") g.smotherFire(it.index);
              else if (act === "whisk") {
                g.whisk();
                return;
              } else if (act === "correct") g.correctPlate();
              else if (act === "ready") {
                const ready = g.tickets.find(
                  (t) => t.station === it.index && t.state === "ready",
                );
                if (ready) g.collectPlate(ready.id);
              } else if (act === "cooking") {
                const cooking = g.tickets.find(
                  (t) => t.station === it.index && t.state === "plating",
                );
                if (cooking) {
                  g.selectTicket(cooking.id);
                  g.firePlate(cooking.id);
                }
              }
            } else if (it.kind === "guest") g.flagGuest(it.id);
            else if (it.kind === "plate") {
              const pt = g.tickets.find((t) => t.id === it.id);
              if (pt?.state === "ready") g.collectPlate(it.id);
              else if (pt?.state === "pass") g.setInspecting(!g.inspecting);
            } else if (it.kind === "ticket") g.plateToPass(it.id);
            return;
          }
          o = o.parent;
        }
      }
    };

    const onDown = (e: MouseEvent) => {
      if (e.button === 2) {
        useGame.getState().setInspecting(true);
        e.preventDefault();
        return;
      }
      if (e.button !== 0) return;
      const g = useGame.getState();
      if (g.phase !== "service" || g.paused || !g.firstPerson) return;
      // Packet J: at the sauce stance with a live split, the click starts
      // the stir gesture — no pointer lock, no centre-fire; PanWhisk owns it
      if (SIGNATURE_SERVICE && stirArmed(g)) return;
      if (document.pointerLockElement !== canvas) {
        try {
          const lock = canvas.requestPointerLock?.() as unknown as
            Promise<void> | undefined;
          lock?.catch?.(() => {
            const g = useGame.getState();
            if (g.firstPerson) g.toggleFirstPerson();
          });
        } catch {
          const g = useGame.getState();
          if (g.firstPerson) g.toggleFirstPerson();
        }
        return;
      }
      fireAtCentre();
    };
    const onUp = (e: MouseEvent) => {
      if (e.button === 2) useGame.getState().setInspecting(false);
      if (e.button === 0) setWhiskSteer(null); // pointer release: authored stroke resumes
    };
    const onContext = (e: MouseEvent) => e.preventDefault();

    const onKey = (e: KeyboardEvent, down: boolean) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const k = e.key;
      if (k === "ArrowLeft") keys.current.left = down;
      else if (k === "ArrowRight") keys.current.right = down;
      else if (k === "ArrowUp") keys.current.fwd = down;
      else if (k === "ArrowDown") keys.current.back = down;
      else return;
      e.preventDefault();
    };
    const onBlur = () => {
      useGame.getState().setInspecting(false);
      setWhiskSteer(null);
    };
    const kd = (e: KeyboardEvent) => onKey(e, true);
    const ku = (e: KeyboardEvent) => onKey(e, false);

    document.addEventListener("pointerlockchange", onLock);
    document.addEventListener("mousemove", onMouse);
    canvas.addEventListener("mousedown", onDown);
    window.addEventListener("mouseup", onUp);
    canvas.addEventListener("contextmenu", onContext);
    window.addEventListener("keydown", kd);
    window.addEventListener("keyup", ku);
    window.addEventListener("blur", onBlur);

    return () => {
      document.removeEventListener("pointerlockchange", onLock);
      document.removeEventListener("mousemove", onMouse);
      canvas.removeEventListener("mousedown", onDown);
      window.removeEventListener("mouseup", onUp);
      canvas.removeEventListener("contextmenu", onContext);
      window.removeEventListener("keydown", kd);
      window.removeEventListener("keyup", ku);
      window.removeEventListener("blur", onBlur);
      document.body.classList.remove("pointer-locked");
      setWhiskSteer(null);
    };
  }, [camera, gl, scene]);

  // LP2.4: when the correction ends, hand control back to the authored stroke
  useFrame(() => {
    if (!useGame.getState().correction) setWhiskSteer(null);
  });

  useFrame(({ clock }, dt) => {
    const s = useGame.getState();
    const d = Math.min(dt, 0.05);
    const t = clock.elapsedTime;
    const sc = scratch.current;

    // --- shimmy along the pass; arrows only, so S/B/X stay verbs
    const k = keys.current;
    strafe.current = clamp(
      strafe.current + ((k.right ? 1 : 0) - (k.left ? 1 : 0)) * d * 1.25,
      -1.5,
      1.5,
    );
    lean.current = clamp(
      lean.current + ((k.back ? 1 : 0) - (k.fwd ? 1 : 0)) * d * 0.6,
      -0.35,
      0.55,
    );

    // --- blend: dolly in on service, back out on the review card
    const want = s.phase === "service" && s.firstPerson ? 1 : 0;
    blend.current += (want - blend.current) * (1 - Math.exp(-d * 4.5));
    if (blend.current < 0.002) blend.current = 0;
    if (blend.current > 0.998) blend.current = 1; // --- impulse reads in both cameras (one feel: scream rings, smash thuds)
    const shake = reduced
      ? 0
      : impulseAmp(performance.now(), s.screamAt ?? null, s.smashAt ?? null);

    // --- menu camera: the old diorama shot
    sc.menuPos.set(0, MENU_Y, MENU_Z + shake * 0.4);
    sc.menuPos.x = Math.sin(t * 55) * shake;
    sc.menuPos.y = MENU_Y + Math.cos(t * 47) * shake * 0.6;
    sc.dummy.position.copy(sc.menuPos);
    sc.dummy.lookAt(0, 1.35, -1.4);
    sc.qMenu.copy(sc.dummy.quaternion);

    // --- opening close view: the first called order leans the menu camera
    // into Petra's workspace so the action teaches itself; collect /
    // send-back / endintro / manual FP all release it. Mouse stays free.
    const focusWanted =
      s.phase === "service" &&
      !s.firstPerson &&
      s.openingStep === "judge" &&
      s.tickets.some(
        (t) =>
          t.station === 0 && (t.state === "plating" || t.state === "ready"),
      ) &&
      !!scene.getObjectByName("PetraWorkspace");
    if (!s.paused)
      introFocus.current = reduced
        ? focusWanted
          ? 1
          : 0
        : introFocus.current +
          ((focusWanted ? 1 : 0) - introFocus.current) *
            (1 - Math.exp(-d * 3.5));
    sc.dummy.position.copy(sc.focusPos);
    // ...and it has to aim at where she stands now, not where she was built
    sc.dummy.lookAt(...OPENING_FOCUS.look);
    sc.qFocus.copy(sc.dummy.quaternion);
    sc.menuPos.lerp(sc.focusPos, introFocus.current);
    sc.qMenu.slerp(sc.qFocus, introFocus.current);

    // --- inspect lean: eyes on the held plate — a quiet push, not a cut
    const inspectWanted =
      s.phase === "service" && !s.firstPerson && s.inspecting && !s.paused;
    inspectFocus.current = reduced
      ? inspectWanted
        ? 1
        : 0
      : inspectFocus.current +
        ((inspectWanted ? 1 : 0) - inspectFocus.current) *
          (1 - Math.exp(-d * 4));
    if (inspectFocus.current > 0.001) {
      sc.dummy.position.copy(sc.inspectPos);
      sc.dummy.lookAt(0, 1.28, PASS_Z);
      sc.qInspect.copy(sc.dummy.quaternion);
      sc.menuPos.lerp(sc.inspectPos, inspectFocus.current);
      sc.qMenu.slerp(sc.qInspect, inspectFocus.current);
    }

    // --- first-person camera: eye level at the pass, breathing + bob
    const live = s.tickets.filter((x) => x.state !== "done").length;
    const amped = s.serviceTime < s.adrenalineTil;
    const bobSpeed = 2.1 + (amped ? 2.2 : 0) + Math.min(2.4, live * 0.22);
    const bobAmt = 0.006 + Math.min(0.012, live * 0.0014);
    const bob = reduced
      ? 0
      : Math.sin(t * bobSpeed) * bobAmt +
        Math.sin(t * bobSpeed * 2.13) * bobAmt * 0.4;
    sc.fpPos.set(
      strafe.current + Math.sin(t * 55) * shake * 0.5,
      EYE + bob + Math.cos(t * 47) * shake * 0.35,
      STAND_Z + lean.current + shake * 0.2,
    );
    const roll = Math.sin(t * 61) * shake * 0.5;
    sc.euler.set(pitch.current, yaw.current, roll);
    sc.qFp.setFromEuler(sc.euler);

    // --- stance: the body walks the line; the pass loop only runs at home.
    // World-space anchors come from restaurantLayout — the sauce stance
    // frames the centre cook (station 1), not the left station.
    const STANCE_VIEW = {
      sauce: { p: STANCE_VIEWS.sauce.pos, l: STANCE_VIEWS.sauce.look, s: STANCE_VIEWS.sauce.body },
      sinks: { p: STANCE_VIEWS.sinks.pos, l: STANCE_VIEWS.sinks.look, s: STANCE_VIEWS.sinks.body },
      room: { p: STANCE_VIEWS.room.pos, l: STANCE_VIEWS.room.look, s: STANCE_VIEWS.room.body },
      pass: { p: PASS_CAM.pos, l: PASS_CAM.look, s: [0, 0] as [number, number] },
    };
    const stanceOn = s.phase === "service" && s.stance !== "pass" ? 1 : 0;
    stanceW.current = reduced
      ? stanceOn
      : stanceW.current +
        (stanceOn - stanceW.current) * (1 - Math.exp(-d * 3.2));
    if (Math.abs(stanceW.current) < 0.002) stanceW.current = 0;
    const sw = stanceW.current;
    const sv = STANCE_VIEW[s.stance];
    sc.dummy.position.set(sv.p[0], sv.p[1], sv.p[2]);
    sc.dummy.lookAt(sv.l[0], sv.l[1], sv.l[2]);
    sc.qStance.copy(sc.dummy.quaternion);
    sc.stancePos.copy(sc.dummy.position);
    // Living Pass: entering the room from the pass aims once at the guest a
    // delivery is running to — then the look controls are the player's again
    if (
      LIVING_PASS &&
      s.firstPerson &&
      s.phase === "service" &&
      s.stance === "room" &&
      prevStance.current === "pass"
    ) {
      const guestId = nextDelivery(s.delivery)?.guestId ?? -1;
      const guest = s.guests.find((gg) => gg.id === guestId);
      const seat = guest ? SEAT_ANCHORS[guest.table - 10] : null;
      if (seat) {
        // keep the look they came in with — leaving the room hands it back
        roomLook.current = { yaw: yaw.current, pitch: pitch.current };
        const top = tableTop(guest!.table - 10);
        sc.dummy.position.set(sv.p[0], sv.p[1], sv.p[2]);
        sc.dummy.lookAt(seat[0] - 0.12, top[1] + 0.24, seat[1] + 0.36);
        sc.qTmp.copy(sc.qStance).invert().multiply(sc.dummy.quaternion);
        sc.euler.setFromQuaternion(sc.qTmp, "YXZ");
        yaw.current = clamp(sc.euler.y, -ROOM_YAW_MAX, ROOM_YAW_MAX);
        pitch.current = clamp(sc.euler.x, PITCH_MIN, PITCH_MAX);
        sc.qFp.setFromEuler(sc.euler);
      }
    }
    // back at the pass the player faces where they faced before — the
    // room's auto-aim is a guest of the room stance, not a new home yaw
    if (
      LIVING_PASS &&
      prevStance.current === "room" &&
      s.stance !== "room" &&
      roomLook.current
    ) {
      yaw.current = roomLook.current.yaw;
      pitch.current = roomLook.current.pitch;
      sc.qFp.setFromEuler(sc.euler.set(pitch.current, yaw.current, 0));
      roomLook.current = null;
    }
    prevStance.current = s.stance;
    // the player's mouse offset is a delta from wherever the stance puts the
    // head — premultiplying keeps it relative instead of snapping back
    sc.qFpStance.copy(sc.qFp).premultiply(sc.qStance);
    sc.qFpFinal.copy(sc.qFp).slerp(sc.qFpStance, LIVING_PASS ? sw : 0);
    // the stand moves with the stance; the head still looks where it looks
    sc.fpPos.x += sv.s[0] * sw;
    sc.fpPos.z += sv.s[1] * sw;
    sc.menuPos.lerp(sc.stancePos, sw);
    sc.qMenu.slerp(sc.qStance, sw);

    // --- director: priority-stack narrator for the cinematic camera.
    // Only owns the diorama (!firstPerson). FP keeps the eye; stance,
    // opening and inspect keep their measured framing — the director only
    // cuts to the critic tell and the burning/EDGE line, with a hold so
    // tells don't flicker the frame.
    if (s.phase === "service" && !s.firstPerson && !s.paused) {
      const critic = s.guests.find((g) => g.isCritic);
      const edgeStations = s.cooks
        .filter(
          (c) =>
            !c.walkedOut && (c.burning || c.morale < 25 || c.overloadT > 5),
        )
        .map((c) => c.station);
      const snap = {
        phase: s.phase,
        firstPerson: s.firstPerson,
        paused: s.paused,
        openingStep: s.openingStep,
        inspecting: s.inspecting,
        stance: s.stance,
        criticTell: !!critic?.tellKind,
        criticTable: critic?.table ?? null,
        brigadeEdge: edgeStations.length > 0,
        edgeStations,
      };
      const want = selectShot(snap);
      const cur = directorShot.current;
      directorHeldFor.current += d;
      if (!cur || shouldCut(cur, want, directorHeldFor.current)) {
        directorShot.current = want;
        directorHeldFor.current = 0;
      }
      const active = directorShot.current;
      const wWant =
        active && (active.name === "critic" || active.name === "brigade")
          ? 1
          : 0;
      const dk = active?.tween ?? 2.2;
      directorW.current +=
        (wWant - directorW.current) * (1 - Math.exp(-d * dk));
      if (Math.abs(directorW.current) < 0.002)
        directorW.current = wWant === 1 ? directorW.current : 0;
      if (directorW.current > 0.001 && active) {
        sc.dummy.position.set(active.pos[0], active.pos[1], active.pos[2]);
        sc.dummy.lookAt(active.look[0], active.look[1], active.look[2]);
        // dead zone: the frame breathes — no micro-drift inside 35cm
        if (sc.menuPos.distanceTo(sc.dummy.position) > DEAD_ZONE) {
          const dblend = directorW.current * (1 - Math.exp(-d * dk));
          sc.menuPos.lerp(sc.dummy.position, dblend);
          sc.qMenu.slerp(sc.dummy.quaternion, dblend);
        }
      }
    } else {
      directorShot.current = null;
      directorW.current = 0;
      directorHeldFor.current = 0;
    }

    // --- inspection framing: over the shoulder, down at the held plate
    inspBlend.current +=
      ((s.inspecting ? 1 : 0) - inspBlend.current) * (1 - Math.exp(-d * 6));
    const ib = inspBlend.current;
    sc.dummy.position.copy(sc.inspPos);
    sc.dummy.lookAt(0, 1.25, 2.2);
    sc.qInsp.copy(sc.dummy.quaternion);

    // --- commit
    sc.camPos
      .copy(sc.menuPos)
      .lerp(sc.fpPos, blend.current)
      .lerp(sc.inspPos, ib);
    camera.position.copy(sc.camPos);
    camera.quaternion
      .copy(sc.qMenu)
      .slerp(sc.qFpFinal, blend.current)
      .slerp(sc.qInsp, ib);

    const pc = camera as PerspectiveCamera;
    let fovMenu =
      FOV_MENU +
      (50 - FOV_MENU) * introFocus.current -
      9 * inspectFocus.current;
    // diorama takes its fov from the stance it has leant into
    const svFov =
      s.stance === "pass"
        ? PASS_CAM.fov
        : (STANCE_VIEWS[s.stance as "sauce" | "sinks" | "room"]?.fov ??
          PASS_CAM.fov);
    if (LIVING_PASS) fovMenu += (svFov - fovMenu) * sw;
    // first person closes the lens at the pan, opens it in the room
    const fpStanceFov = LIVING_PASS
      ? s.stance === "sauce"
        ? 44
        : s.stance === "room"
          ? 40
          : FOV_FP
      : FOV_FP;
    const fovFp = FOV_FP + (fpStanceFov - FOV_FP) * sw;
    const fov =
      (fovMenu + (fovFp - fovMenu) * blend.current) * (1 - ib) + 40 * ib;
    if (Math.abs(pc.fov - fov) > 0.01) {
      pc.fov = fov;
      pc.updateProjectionMatrix();
    }

    // Packet J: at the sauce stance with the hero split live, lean over the
    // pan — the player looks down into the work, the face above it stays in
    // frame. Damps in on entering Q, out when the cue resolves; applied
    // before filmCam and the takeover so both keep priority.
    const potOn =
      SIGNATURE_SERVICE &&
      s.phase === "service" &&
      s.stance === "sauce" &&
      !s.paused &&
      !s.inspecting &&
      !!s.sauce &&
      (s.tickets.find((x) => x.id === s.sauce!.ticketId)?.station ?? -1) === 1;
    potW.current = MathUtils.damp(potW.current, potOn ? 1 : 0, 4, d);
    if (potW.current > 0.003) {
      sc.dummy.position.set(POT_CAM.pos[0], POT_CAM.pos[1], POT_CAM.pos[2]);
      sc.dummy.up.set(0, 1, 0);
      sc.dummy.lookAt(POT_CAM.look[0], POT_CAM.look[1], POT_CAM.look[2]);
      camera.position.lerp(sc.dummy.position, potW.current);
      camera.quaternion.slerp(sc.dummy.quaternion, potW.current);
      const pf = MathUtils.lerp(pc.fov, POT_CAM.fov, potW.current);
      if (Math.abs(pc.fov - pf) > 0.01) {
        pc.fov = pf;
        pc.updateProjectionMatrix();
      }
    }

    // film harness (dev only, dead-code eliminated in production builds):
    // a fixed pose set by the capture script, applied after the rig commits
    if (import.meta.env.DEV) {
      const ov = (
        window as unknown as {
          __filmCam?: {
            pos: [number, number, number];
            look: [number, number, number];
            fov: number;
          };
        }
      ).__filmCam;
      if (ov) {
        sc.dummy.position.set(ov.pos[0], ov.pos[1], ov.pos[2]);
        sc.dummy.up.set(0, 1, 0);
        sc.dummy.lookAt(ov.look[0], ov.look[1], ov.look[2]);
        camera.position.copy(sc.dummy.position);
        camera.quaternion.copy(sc.dummy.quaternion);
        if (Math.abs(pc.fov - ov.fov) > 0.01) {
          pc.fov = ov.fov;
          pc.updateProjectionMatrix();
        }
      }
    }

    // Z1 station takeover: one beat in the cook's hands. Applied after the
    // pass rig commits, inside the same frame — the moment the beat closes
    // the pass rig owns the lens again.
    if (s.takeover) {
      const view = takeoverCamera(s.takeover.kind);
      sc.dummy.position.set(view.pos[0], view.pos[1], view.pos[2]);
      sc.dummy.up.set(0, 1, 0);
      sc.dummy.lookAt(view.look[0], view.look[1], view.look[2]);
      camera.position.copy(sc.dummy.position);
      camera.quaternion.copy(sc.dummy.quaternion);
      if (Math.abs(pc.fov - view.fov) > 0.01) {
        pc.fov = view.fov;
        pc.updateProjectionMatrix();
      }
    }

    // Packet J first bite: plate → bite → table → Dimitri. These are hard
    // cuts inside a paused, optional vignette. No service state is rewound;
    // when taste closes this override simply stops and the already-computed
    // pass/stance camera below returns unchanged.
    const bite =
      SIGNATURE_SERVICE && s.taste && s.taste.guestId >= 0 ? s.taste : null;
    if (bite) {
      const elapsed = Math.max(0, (performance.now() - bite.startedAt) / 1000);
      const shot = signatureBiteShot(bite.table, bite.cookName, elapsed, bite.duration);
      if (shot) {
        sc.dummy.position.set(shot.pos[0], shot.pos[1], shot.pos[2]);
        sc.dummy.up.set(0, 1, 0);
        sc.dummy.lookAt(shot.look[0], shot.look[1], shot.look[2]);
        camera.position.copy(sc.dummy.position);
        camera.quaternion.copy(sc.dummy.quaternion);
        if (!reduced) {
          // a whisper of handheld life inside the cut — millimetres, not a move
          camera.position.x += Math.sin(elapsed * 1.7) * 0.006;
          camera.position.y += Math.sin(elapsed * 1.13 + 0.7) * 0.004;
        }
        if (Math.abs(pc.fov - shot.fov) > 0.01) {
          pc.fov = shot.fov;
          pc.updateProjectionMatrix();
        }
      }
    }

    // --- hands ride the camera, always slightly below the eyeline
    lift.current +=
      ((s.inspecting ? 1 : 0) - lift.current) * (1 - Math.exp(-d * 9));
    const lv = lift.current;
    const h = hands.current;
    if (h) {
      h.visible =
        blend.current > 0.15 && !s.takeover && !(SIGNATURE_SERVICE && s.taste) && !(LIVING_PASS && sw > 0.5);
      h.position.copy(camera.position);
      h.quaternion.copy(camera.quaternion);
      h.translateY(-0.26 + lv * 0.05 - (1 - blend.current) * 0.5);
      h.translateZ(-0.55);
      h.rotateX(-0.04 + (reduced ? 0 : Math.sin(t * bobSpeed) * 0.008));
      h.rotateZ(reduced ? 0 : Math.sin(t * 1.7) * 0.006);
    }

    // --- the chef's hands have a vocabulary: clap the run, slam the smash,
    // point the fault, salute the tip. Timestamps come from the sim; when no
    // verdict is fresh the hands keep themselves busy — knuckles, a wrist
    // roll — without ever asking the player to trigger it.
    const nowMs = performance.now();
    if (h && !reduced) {
      const sinceScream = s.screamAt ? nowMs - s.screamAt : 1e9;
      if (sinceScream >= 0 && sinceScream < 1100) {
        const sp = sinceScream / 1100;
        const bang = Math.max(0, Math.sin(sp * Math.PI * 3)) * (1 - sp);
        h.translateY(-0.04 * bang);
        h.translateZ(0.02 * bang);
      }
      const handFree =
        blend.current > 0.5 &&
        !s.inspecting &&
        !s.correction &&
        !s.tickets.some((x) => x.state === "pass");
      const gest = gestureAt(s, nowMs, handFree);
      const f = fidget.current;
      if (gest || !handFree || s.paused) {
        f.t = 0;
      } else {
        f.t += d;
        if (f.t > f.next) {
          f.t = 0;
          f.at = nowMs;
          f.next = 34 + Math.random() * 30;
        }
      }
      let fidgetP = f.at ? (nowMs - f.at) / 900 : 1;
      if (fidgetP >= 1) {
        f.at = 0;
        fidgetP = 1;
      }
      const w = gest ? gestureWeight(gest.p) : 0;
      // targets for the hand wrappers, in hands-group space
      let lx = 0,
        ly = 0,
        lz = 0,
        lrx = 0,
        lrz = 0;
      let rx = 0,
        ry = 0,
        rz = 0,
        rrx = 0,
        rrz = 0;
      if (gest?.kind === "clap") {
        const beat = Math.max(0, Math.sin(gest.p * Math.PI * 6));
        lx = 0.15 * w;
        rx = -0.15 * w;
        ly = ry = 0.14 * w + beat * 0.012;
        lz = rz = 0.05 * w;
        lrx = rrx = -0.55 * w;
        lrz = 0.4 * w;
        rrz = -0.4 * w;
      } else if (gest?.kind === "fist") {
        ry = -0.17 * w;
        rz = 0.1 * w;
        rrx = -1.35 * w;
        rrz = -0.1 * w;
      } else if (gest?.kind === "point") {
        rx = -0.07 * w;
        ry = 0.15 * w;
        rz = -0.18 * w;
        rrx = -1.3 * w;
      } else if (gest?.kind === "salute") {
        ry = 0.17 * w;
        rz = -0.02 * w;
        rrx = -1.15 * w;
        rrz = -0.2 * w;
      } else if (fidgetP < 1) {
        // idle: knuckles crack one hand at a time, then a wrist roll
        const fw = gestureWeight(fidgetP) * 0.55;
        const roll = Math.sin(fidgetP * Math.PI * 2);
        lrx = roll * 0.3 * fw;
        rrx = -roll * 0.22 * fw;
        ly = 0.015 * fw;
        ry = 0.015 * fw;
      }
      const gp = 1 - Math.exp(-16 * d);
      const pose = (
        node: Group | null,
        px: number,
        py: number,
        pz: number,
        erx: number,
        erz: number,
      ) => {
        if (!node) return;
        node.position.x += (px - node.position.x) * gp;
        node.position.y += (py - node.position.y) * gp;
        node.position.z += (pz - node.position.z) * gp;
        node.rotation.x += (erx - node.rotation.x) * gp;
        node.rotation.z += (erz - node.rotation.z) * gp;
      };
      pose(leftHand.current, lx, ly, lz, lrx, lrz);
      pose(rightHand.current, rx, ry, rz, rrx, rrz);
    }

    // --- the plate in hand: hold RMB to raise it and turn it to your eye
    const pg = plate.current;
    if (pg) {
      const has =
        s.phase === "service" && s.tickets.some((x) => x.state === "pass");
      pg.visible = has;
      // Packet J: the serve ends in a small forward release — the hands
      // push on for a beat after the plate leaves
      const nowMs2 = performance.now();
      if (SIGNATURE_SERVICE && !has && hadPlate.current && s.phase === "service" && !s.paused)
        releaseAt.current = nowMs2;
      hadPlate.current = has;
      const relP = SIGNATURE_SERVICE
        ? Math.max(0, 1 - (nowMs2 - releaseAt.current) / 450)
        : 0;
      // frame-time ease: the lift moves at the same speed at any fps, and a
      // paused frame (d=0) stops the plate dead instead of creeping
      const poseEase = 1 - Math.exp(-18 * d);
      const ty = 0.04 + lv * 0.11;
      const tz = -0.3 + lv * 0.04;
      pg.position.y += (ty - pg.position.y) * poseEase;
      pg.position.z += (tz - pg.position.z) * poseEase;
      pg.rotation.x += (0.12 + lv * 0.72 - pg.rotation.x) * poseEase;
      pg.rotation.y +=
        ((s.inspecting ? s.inspectionTurn : 0) - pg.rotation.y) * poseEase;
      const sc2 = pg.scale.x + (1 + lv * 0.18 - pg.scale.x) * poseEase;
      pg.scale.setScalar(sc2);
      // palms ride up with the rim as the plate lifts — a small fixed offset,
      // not a stretched hand
      supportHands.current?.position.set(
        0,
        Math.max(0, pg.position.y - 0.04) * (0.065 / 0.11),
        Math.max(0, pg.position.z + 0.3) * 0.5 - relP * 0.07 * Math.sin(Math.min(1, 1 - relP + 0.3) * Math.PI),
      );
    }

    // --- what the reticle is on: fires, guests, or plain counter
    aimTick.current += d;
    if (aimTick.current >= 0.08) {
      aimTick.current = 0;
      let kind:
        | "fire"
        | "guest"
        | "ticket"
        | "station"
        | "ready"
        | "held"
        | "cooking"
        | "whisk"
        | "correct"
        | null = null;
      if (s.phase === "service" && s.firstPerson && !s.paused) {
        camera.updateMatrixWorld();
        sc.ray.setFromCamera(sc.centre, camera);
        const hits = sc.ray.intersectObjects(interactRoots(scene), true);

        search: for (const hit of hits) {
          let o: Object3D | null = hit.object;
          while (o) {
            const it = o.userData?.interact as Interact | undefined;
            if (it) {
              if (it.kind === "station") {
                kind = stationAction(it.index, {
                  held: s.tickets.find((x) => x.state === "pass") ?? null,
                  sauce: s.sauce,
                  tickets: s.tickets,
                  correction: s.correction,
                  serviceTime: s.serviceTime,
                  burning: !!s.cooks[it.index]?.burning,
                });
              } else if (it.kind === "guest") {
                if (!s.criticFlagged) kind = "guest";
              } else if (it.kind === "plate") {
                const pt = s.tickets.find((x) => x.id === it.id);
                kind =
                  pt?.state === "ready"
                    ? "ready"
                    : pt?.state === "pass"
                      ? "held"
                      : null;
              } else if (it.kind === "ticket") {
                // a docket is only actionable while its own station slot is free
                kind = canPullTicket(s, it.id) ? "ticket" : "station";
              }
              break search;
            }
            o = o.parent;
          }
        }
      }
      s.setAim(kind);
    }
  });

  // The dish on the hand plate follows the current pass ticket — compared by
  // what the plate draws, so the ageing clock never re-renders the hands.
  const pass = useGameEq(
    (s) => s.tickets.find((x) => x.state === "pass"),
    (a, b) => (!a && !b) || (!!a && !!b && ticketPlateSig(a) === ticketPlateSig(b)),
  );
  const correction = useGame((s) => s.correction);
  const correcting = !!pass && correction?.ticketId === pass.id;
  const supportHands = useRef<Group>(null);

  return (
    <group ref={hands} visible={false}>
      <group ref={supportHands}>
        <group ref={leftHand}>
          {SIGNATURE_SERVICE && pass ? <CradleHand side={-1} /> : <Hand side={-1} />}
        </group>
        <group ref={rightHand}>{!correcting && (SIGNATURE_SERVICE && pass ? <CradleHand side={1} /> : <Hand side={1} />)}</group>
      </group>

      {/* the pass plate, held level until you raise it */}
      <group
        ref={plate}
        position={[0, 0.04, -0.3]}
        rotation={[0.12, 0, 0]}
        visible={false}
      >
        <mesh castShadow>
          <cylinderGeometry args={[0.148, 0.13, 0.016, 26]} />
          <meshStandardMaterial color="#f2ead6" roughness={0.5} />
        </mesh>
        <mesh position={[0, 0.011, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.128, 0.005, 6, 28]} />
          <meshStandardMaterial color="#286e70" roughness={0.55} />
        </mesh>
        <mesh position={[0, 0.009, 0]}>
          <cylinderGeometry args={[0.112, 0.112, 0.006, 26]} />
          <meshStandardMaterial color="#f8f0dc" roughness={0.65} />
        </mesh>
        {pass && (
          <group
            position={[0, 0.014, 0]}
            userData={{ interact: { kind: "plate", id: pass.id } }}
            onClick={(e) => {
              e.stopPropagation();
              if (document.pointerLockElement) return; // centre-ray already handled it
              useGame.getState().setInspecting(!useGame.getState().inspecting);
            }}
          >
            {LIVING_PASS && <TicketMark ticketId={pass.id} radius={0.105} />}
            <FoodModel
              dish={pass.dish}
              quality={pass.quality}
              sauce={pass.sauce}
              condition={pass.condition}
              scale={0.27}
            />
            {correcting && (
              <PlateCorrection foodScale={0.27} toolScale={0.55} />
            )}
          </group>
        )}
      </group>
    </group>
  );
}

/** A hand and forearm coming up from the bottom of frame, under the plate.
 *  Mitten palm + separate thumb + shaped cuff — closed surfaces, ink cuffs. */
function Hand({ side }: { side: -1 | 1 }) {
  return (
    <group
      position={[side * 0.17, -0.05, -0.1]}
      rotation={[-1.15, 0, side * 0.22]}
    >
      {/* sleeve, off the bottom of the frame */}
      <mesh position={[0, -0.21, 0]} castShadow>
        <capsuleGeometry args={[0.05, 0.26, 4, 10]} />
        <meshStandardMaterial color={SLEEVE} roughness={0.95} />
      </mesh>
      {/* shaped cuff: ink band inside folded cream */}
      <mesh position={[0, -0.055, 0]} scale={[1.1, 1, 1.05]}>
        <cylinderGeometry args={[0.058, 0.062, 0.055, 12]} />
        <meshStandardMaterial color={CUFF} roughness={0.9} />
      </mesh>
      <mesh position={[0, -0.028, 0]}>
        <cylinderGeometry args={[0.05, 0.055, 0.012, 12]} />
        <meshStandardMaterial color={INK} roughness={0.8} />
      </mesh>
      {/* forearm */}
      <mesh position={[0, 0.045, 0]} castShadow>
        <capsuleGeometry args={[0.041, 0.1, 4, 10]} />
        <meshStandardMaterial color={SKIN} roughness={0.8} />
      </mesh>
      {/* mitten palm: a curved pad under the rim, thumb separate */}
      <group position={[0, 0.12, -0.01]} rotation={[0.3, 0, side * -0.1]}>
        <mesh scale={[1, 0.42, 1.2]} castShadow>
          <sphereGeometry args={[0.055, 12, 10]} />
          <meshStandardMaterial color={SKIN} roughness={0.8} />
        </mesh>
        {/* finger pad folded over the rim — one curved mass, no blocks */}
        <mesh
          position={[side * -0.01, 0.008, -0.06]}
          rotation={[0.9, 0, 0]}
          scale={[1.05, 0.5, 0.9]}
        >
          <sphereGeometry args={[0.042, 10, 8]} />
          <meshStandardMaterial color={SKIN} roughness={0.8} />
        </mesh>
      </group>
      {/* separate thumb, wrapped */}
      <mesh
        position={[side * -0.05, 0.125, -0.02]}
        rotation={[0.4, side * 0.5, side * 1.05]}
        scale={[1, 1, 1.15]}
      >
        <capsuleGeometry args={[0.016, 0.05, 4, 8]} />
        <meshStandardMaterial color={SKIN} roughness={0.8} />
      </mesh>
    </group>
  );
}

/** Packet J — the cradle: fingers and thumbs read while carrying or
 *  inspecting the plate. One merged Kit draw per hand: a palm under the
 *  rim, four distinctly curved fingers over it with split-tone nail caps,
 *  a side-anchored thumb, fitted cuff and sleeve out of frame. */
function cradleGeo(side: -1 | 1): BufferGeometry {
  const k = new Kit();
  const nail = "#e8c9a8";
  // sleeve drops out of the frame below
  k.add(new CapsuleGeometry(0.05, 0.24, 4, 10), SLEEVE, [0, -0.22, 0]);
  // fitted cuff: cream fold over an ink band
  k.add(new CylinderGeometry(0.058, 0.062, 0.05, 12), CUFF, [0, -0.055, 0]);
  k.add(new CylinderGeometry(0.05, 0.055, 0.012, 12), INK, [0, -0.028, 0]);
  // forearm up to the heel of the hand
  k.add(new CapsuleGeometry(0.041, 0.08, 4, 10), SKIN, [0, 0.04, 0]);
  // palm pad tucked under the rim's edge
  k.oval(SKIN, [side * -0.005, 0.115, -0.035], [0.05, 0.026, 0.055], [0.2, 0, side * -0.08], 12);
  // four fingers, each its own curl over the rim toward the plate centre —
  // side-anchored from the outer edge, tips turning inward
  const fz = [-0.055, -0.02, 0.015, 0.05];
  fz.forEach((z, i) => {
    const r = 0.0095 - i * 0.0008;
    k.line(SKIN, r, [
      [0, 0.125, z],
      [side * -0.028, 0.142, z * 0.92],
      [side * -0.052, 0.138, z * 0.85],
      [side * -0.06, 0.118, z * 0.8],
      [side * -0.055, 0.1, z * 0.78],
    ], 10);
    k.oval(nail, [side * -0.056, 0.122, z * 0.81], [0.008, 0.0045, 0.007], [0.5, 0, side * 0.7], 8);
    // knuckle shading where the curl starts
    k.oval("#a87550", [side * -0.018, 0.134, z * 0.95], [0.008, 0.005, 0.008], [0, 0, 0], 8);
  });
  // thumb anchored along the rim's side, pad wrapping the edge
  k.line(SKIN, 0.011, [
    [side * 0.01, 0.11, 0.062],
    [side * -0.02, 0.126, 0.07],
    [side * -0.045, 0.125, 0.062],
    [side * -0.055, 0.112, 0.05],
  ], 10);
  k.oval(nail, [side * -0.052, 0.117, 0.054], [0.009, 0.005, 0.007], [0.4, 0, side * 0.6], 8);
  return k.finish();
}

function CradleHand({ side }: { side: -1 | 1 }) {
  const geo = useMemo(() => cradleGeo(side), [side]);
  useEffect(() => () => geo.dispose(), [geo]);
  return (
    <group position={[side * 0.155, -0.045, -0.26]} rotation={[-0.35, 0, side * 0.1]}>
      <mesh geometry={geo} material={supperSkin()} castShadow />
    </group>
  );
}
