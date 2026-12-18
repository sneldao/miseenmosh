/** Packet J — the player's own hand in the hero saucepan. Mounted inside
 *  the working pot's local space at [0, SAUCE_PAN.y, 0]; only renders under
 *  SIGNATURE_SERVICE.
 *
 *  Gesture: when a station-1 split is live and the player stands at the
 *  sauce stance, holding the left button and circling the mouse emulsifies
 *  — arc crosses STIR_ARC once and g.whisk() fires, the same call M makes.
 *  No scoring, no rescue: an idle pan still splits. Pointer lock is never
 *  requested from this stance (FirstPerson yields via panStroke.hold /
 *  stirArmed); a drag-release is suppressed from re-firing the station
 *  click via panStroke.justDragged, while a short click still whisks.
 *
 *  Visual: one merged Kit hand gripping a wire balloon whisk; the whisk
 *  tip (SignatureWhiskTip) follows the stirred x/z in the pool plane,
 *  shared with SauceSurface through panContact — no world readback. On a
 *  real player whisk (intervention event matching lastSauceCue) it plays a
 *  1.15 s three-stroke-and-recover, then rests on the rim. */
import { useEffect, useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import {
  endPanStroke,
  panContact,
  panStroke,
  signatureWhisk,
  STIR_ARC,
  stirStep,
  type Stir,
} from "../game/panStroke";
import { stationAction } from "../game/actionGuard";
import { MathUtils } from "three";
import { useGame } from "../game/state";

type GameState = ReturnType<typeof useGame.getState>;
import { Kit, supperSkin } from "./SupperKit";
import { useReducedMotion } from "./artDirection";

const SKIN = "#d8a077";
const SKIN_SHADE = "#b5764f";
const NAIL = "#ecc39e";
const CREAM = "#f2ead6";
const PETROL = "#286e70";
const BRASS = "#a8803c";
const STEEL = "#b8bcc0";
const WOOD = "#3a2418";
const COPPER = "#c9732a";
const SLEEVE = "#2a2320";

/** one balloon loop: from the ferrule out and back, in whisk-local xz */
function balloonLoop(a: number): [number, number, number][] {
  const pts: [number, number, number][] = [];
  for (let i = 0; i <= 6; i++) {
    const t = i / 6; // 0 at ferrule, 1 back at ferrule
    const r = 0.032 * Math.sin(Math.PI * t);
    const y = 0.008 + 0.078 * t;
    pts.push([Math.cos(a) * r, y, Math.sin(a) * r]);
  }
  return pts;
}

/** Hand + whisk, merged to a single vertex-tinted draw. The geometry is
 *  anchored so the whisk's basket-bottom contact point sits at the group
 *  origin — the useFrame can park that point straight onto the sauce. */
function buildWhiskHand(): THREE.BufferGeometry {
  const k = new Kit();
  // ---- the whisk: turned wood handle, copper collars, wire basket ----
  // basket wires rise from the contact point (origin) to the ferrule
  for (let i = 0; i < 5; i++) k.line(STEEL, 0.0016, balloonLoop((i / 5) * Math.PI * 2), 10);
  k.cyl(COPPER, [0, 0.088, 0], 0.0085, 0.0095, 0.016); // ferrule
  k.cyl(COPPER, [0, 0.152, 0], 0.0095, 0.0095, 0.008); // top collar
  k.cyl(WOOD, [0, 0.126, 0], 0.0105, 0.009, 0.056); // turned handle
  k.oval(WOOD, [0, 0.162, 0], [0.011, 0.014, 0.011], [0, 0, 0], 10); // knob
  // ---- four fingers curled around the handle, individually tapered ----
  // finger roots at the front of the handle, tips curling under
  const fingerZ = [-0.008, -0.003, 0.002, 0.007];
  fingerZ.forEach((z, i) => {
    const y = 0.148 - i * 0.011; // stacked down the grip
    const r = 0.0075 - i * 0.0004; // tapering toward the pinky
    k.line(SKIN, r, [
      [0.012, y, z],
      [0.02, y - 0.004, z],
      [0.02, y - 0.012, z],
      [0.008, y - 0.017, z],
      [-0.004, y - 0.015, z],
    ], 10);
    // pale nail cap peeking over the top of each curl
    k.oval(NAIL, [0.019, y - 0.001, z], [0.006, 0.003, 0.005], [0.5, 0, 0], 8);
  });
  // knuckle ridge across the finger bases
  k.oval(SKIN_SHADE, [0.013, 0.146, 0], [0.007, 0.005, 0.015], [0, 0, 0], 10);
  // thumb across the far side of the grip
  k.line(SKIN, 0.0085, [
    [-0.012, 0.104, -0.01],
    [-0.016, 0.116, 0],
    [-0.01, 0.126, 0.012],
    [0.004, 0.13, 0.014],
  ], 10);
  k.oval(NAIL, [0.002, 0.129, 0.014], [0.006, 0.0035, 0.005], [0.2, 0, -0.6], 8);
  // heel of the hand behind the grip
  k.oval(SKIN, [-0.004, 0.128, -0.004], [0.018, 0.03, 0.017], [0, 0, 0.35], 12);
  // ---- cuff and sleeve, receding to bottom-right toward the camera ----
  k.cyl(CREAM, [0.028, 0.182, 0.02], 0.026, 0.03, 0.026, [0, 0, 0], 12); // double cuff fold
  k.cyl(CREAM, [0.033, 0.196, 0.024], 0.031, 0.033, 0.012, [0, 0, 0], 12);
  k.cyl(PETROL, [0.031, 0.189, 0.022], 0.0285, 0.0305, 0.004, [0, 0, 0], 12); // piping
  k.oval(BRASS, [0.052, 0.184, 0.033], [0.004, 0.004, 0.002], [0, 0, 0], 8); // button
  k.line(SLEEVE, 0.03, [
    [0.038, 0.2, 0.026],
    [0.075, 0.225, 0.07],
    [0.12, 0.245, 0.14],
  ], 8);
  return k.finish();
}

const REST = new THREE.Vector3(0.155, 0.012, 0.125);
const REST_TILT = -0.5;

/** is the stir gesture live for this snapshot? — same guard for input and
 *  for FirstPerson's lock/fire deferral (imported there) */
export function stirArmed(g: GameState): boolean {
  return (
    g.phase === "service" &&
    !g.paused &&
    g.stance === "sauce" &&
    !!g.sauce &&
    !g.correction &&
    !g.inspecting &&
    !g.takeover &&
    !g.tasteOffer &&
    !g.glossary &&
    !g.tickets.some((t) => t.state === "pass") &&
    stationAction(1, {
      held: g.tickets.find((t) => t.state === "pass") ?? null,
      sauce: g.sauce,
      tickets: g.tickets,
      correction: g.correction,
      serviceTime: g.serviceTime,
      burning: !!g.cooks[1]?.burning,
    }) === "whisk"
  );
}

const sauceKey = (g: GameState) =>
  g.sauce ? `${g.sauce.ticketId}:${g.sauce.until}` : null;

export default function PanWhisk() {
  const { gl } = useThree();
  const reduced = useReducedMotion();
  const held = useRef<THREE.Group>(null);
  const geo = useMemo(() => buildWhiskHand(), []);
  useEffect(() => () => geo.dispose(), [geo]);
  const last = useRef({ x: 0, y: 0 });
  const playedKey = useRef(-1);

  // ---- input: canvas-held left drag, never a pointer-lock request ----
  useEffect(() => {
    const canvas = gl.domElement;
    const down = (e: MouseEvent) => {
      if (e.button !== 0) return;
      const g = useGame.getState();
      if (!stirArmed(g)) return;
      panStroke.key = sauceKey(g);
      panStroke.hold = true;
      panStroke.moved = 0;
      panStroke.justDragged = false;
      panStroke.stir = { x: 0.07, z: 0, arc: 0 } as Stir;
      last.current = { x: e.clientX, y: e.clientY };
    };
    const move = (e: MouseEvent) => {
      if (!panStroke.hold) return;
      const g = useGame.getState();
      if (!stirArmed(g) || g.paused || sauceKey(g) !== panStroke.key) {
        endPanStroke();
        return;
      }
      const dx = e.movementX || e.clientX - last.current.x;
      const dz = e.movementY || e.clientY - last.current.y;
      last.current = { x: e.clientX, y: e.clientY };
      panStroke.moved += Math.hypot(dx, dz);
      const next = stirStep(panStroke.stir, dx * 0.00095, dz * 0.00095);
      panStroke.stir = next;
      panContact.x = next.x;
      panContact.z = next.z;
      panContact.hot = 1;
      panContact.swirl = Math.min(1, Math.abs(next.arc) / STIR_ARC);
      if (Math.abs(next.arc) >= STIR_ARC) {
        // the arc is full — the same guarded call M makes, exactly once
        if (stirArmed(g)) g.whisk();
        panStroke.hold = false;
        panStroke.justDragged = true;
      }
    };
    const up = (e: MouseEvent) => {
      if (e.button !== 0) return;
      if (panStroke.hold) {
        const g = useGame.getState();
        // whether the gesture drew a circle or was only a click, the release
        // must not fall through into the station's own click handler
        panStroke.justDragged = true;
        if (panStroke.moved < 7 && stirArmed(g)) g.whisk();
        panStroke.hold = false;
      }
    };
    const blur = () => endPanStroke();
    canvas.addEventListener("mousedown", down);
    document.addEventListener("mousemove", move);
    window.addEventListener("mouseup", up);
    window.addEventListener("blur", blur);
    return () => {
      canvas.removeEventListener("mousedown", down);
      document.removeEventListener("mousemove", move);
      window.removeEventListener("mouseup", up);
      window.removeEventListener("blur", blur);
      endPanStroke();
    };
  }, [gl]);

  useFrame((_, d) => {
    const g = held.current;
    if (!g) return;
    const s = useGame.getState();
    if (s.paused) return;
    const step = Math.min(d, 0.05);

    // a real player whisk stamps the authored recovery — intervention
    // events carry ticketId/at, and only the one matching the fresh saved
    // stamp counts (the keepsake's rescue event is another kind)
    const stamp = s.lastSauceCue;
    if (
      stamp &&
      stamp.station === 1 &&
      stamp.phase === "saved" &&
      signatureWhisk.at !== stamp.at &&
      s.events.some(
        (e) =>
          e.kind === "intervention" &&
          e.action === "whisk" &&
          e.ticketId === stamp.ticketId &&
          e.at === stamp.at,
      )
    ) {
      signatureWhisk.ticketId = stamp.ticketId;
      signatureWhisk.at = stamp.at;
    }

    // if the armed state evaporated mid-gesture (stance changed, the cue
    // resolved elsewhere) drop it — never stir a dead split
    if (panStroke.hold && (!stirArmed(s) || sauceKey(s) !== panStroke.key))
      endPanStroke();

    // target tip: the live stir, the authored recovery, or the rim rest
    const tx = panStroke.stir.x;
    const tz = panStroke.stir.z;
    let px = REST.x,
      pz = REST.z,
      dip = 0,
      tilt = REST_TILT;
    const recAge = s.serviceTime - signatureWhisk.at;
    if (panStroke.hold) {
      px = tx;
      pz = tz;
      dip = 0.004;
      tilt = -0.9;
    } else if (recAge >= 0 && recAge <= 1.15) {
      // three quick strokes closing to centre, then the hand lifts away
      const p = recAge / 1.15;
      const a = p * Math.PI * 6;
      const r = 0.075 * (1 - p * 0.55);
      px = Math.cos(a) * r;
      pz = Math.sin(a) * r;
      dip = 0.004 * (1 - MathUtils.smoothstep(p, 0.85, 1));
      tilt = -0.9 + REST_TILT * MathUtils.smoothstep(p, 0.8, 1);
      panContact.x = px;
      panContact.z = pz;
      panContact.swirl = 1 - p;
      panContact.hot = p < 0.9 ? 1 : 0;
    }
    if (!panStroke.hold && recAge > 1.15) panContact.hot = 0;

    const ease = reduced ? 1 : 1 - Math.exp(-14 * step);
    g.position.x += (px - g.position.x) * ease;
    g.position.y += (dip - g.position.y) * ease;
    g.position.z += (pz - g.position.z) * ease;
    g.rotation.x += (tilt - g.rotation.x) * ease;
    // the whisk stays on a vertical spindle: position follows the stroke,
    // rotation keeps the basket spinning with the hand around its own axis
    g.rotation.y += (Math.atan2(-g.position.x, -g.position.z + 0.001) * 0.25 - g.rotation.y) * ease;
  });

  return (
    <group ref={held} position={REST.toArray()} rotation={[REST_TILT, 0, 0]}>
      <mesh name="SignatureWhiskTip" geometry={geo} material={supperSkin()} castShadow />
    </group>
  );
}
