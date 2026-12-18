/** Living Pass — Dimitri's face, authored, not a portrait card.
 *
 *  Canon is `assets/recraft/playable/dimitri.webp`: warm textured paper, a
 *  long arched nose, black eyebrow arches, a dramatic brown moustache whose
 *  tips sweep up, and a tall toque crossed by two petrol bands. Everything
 *  here is built from primitives and one lathe + two bezier extrusions —
 *  no flat rectangle, and the pivot sits at the MIDDLE of the face so the
 *  probe reads the head's centre, not its chin.
 *
 *  Expressions are ref-driven in useFrame (no per-frame React): pupils that
 *  rest on the pan and lift to the chef, a blink, brows that alarm at the
 *  live cue, an asymmetric high brow on a save, droop and a slack jaw on a
 *  split, moustache tips that ride the mood, and the head turning to the
 *  table when his own delivery lands.
 */
import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { useGame } from "../game/state";
import { clothTexture, useReducedMotion } from "./artDirection";
import { useSauceCue } from "./SauceSurface";
import { bandOf } from "../game/taste";
import { seatForTable } from "../game/delivery";
import { SIGNATURE_SERVICE } from "./livingPass";

/* canon palette — warm ochre paper, dark ink, petrol bands, brass */
const SKIN = "#cf955c"; // richer ochre, closer to the card's warm paper
const SKIN_DARK = "#b07748";
const INK = "#241a14";
const HAIR = "#2a1d16";
const MOUSTACHE = "#673719";
const PETROL = "#22676b";
const TOQUE = "#edc47e";
const MOUTH = "#5a2e22";

/** The Work socket's pitch runs .43–.77 down; this tips the face back up so
 *  the eyes actually meet the chef instead of studying the floor. */
const SOCKET_PITCH_COMP = -0.38;

/** tapered jaw -> cheek -> cranium: a real lathe profile, not a sphere.
 *  The card's angular planes — cheekbones, eye recesses, jaw — are sculpted
 *  and shaded into the vertices instead of bolted-on spheres. */
function craniumGeometry() {
  const profile = [
    [0.001, 0], [0.056, 0.009], [0.093, 0.028], [0.113, 0.06],
    [0.12, 0.095], [0.132, 0.122], [0.144, 0.15], [0.148, 0.17],
    [0.149, 0.19], [0.151, 0.215], [0.153, 0.24], [0.152, 0.27],
    [0.14, 0.302], [0.12, 0.315], [0.06, 0.335], [0.001, 0.34],
  ];
  const g = new THREE.LatheGeometry(
    profile.map(([r, y]) => new THREE.Vector2(r, y)),
    40,
  );
  const p = g.getAttribute("position");
  const colors = [] as number[];
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), a = Math.abs(x);
    const plane = (cx: number, cy: number, w: number, h: number) =>
      Math.max(0, Math.min(1, z / 0.065)) *
      Math.exp(-(((a - cx) / w) ** 2 + ((y - cy) / h) ** 2));
    const cheek = plane(0.09, 0.151, 0.043, 0.034),
      socket = plane(0.065, 0.215, 0.045, 0.028),
      jaw = plane(0, 0.055, 0.089, 0.06);
    p.setXYZ(i, x * (1 + 0.038 * cheek), y, z + 0.024 * cheek - 0.012 * socket + 0.019 * jaw);
    const shade = 1 - 0.26 * socket - 0.16 * plane(0.11, 0.105, 0.035, 0.043) - 0.14 * plane(0.06, 0.295, 0.14, 0.022);
    colors.push(shade, shade * (1 - 0.23 * cheek), shade * (1 - 0.32 * cheek));
  }
  g.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
  g.computeVertexNormals();
  return g;
}

/** the long curved nose: profile lathe too — bridge, the arch, the bulb */
function noseGeometry() {
  const pts = [
    new THREE.Vector2(0.001, 0.0),
    new THREE.Vector2(0.017, 0.008),
    new THREE.Vector2(0.03, 0.028), // bulb swells
    new THREE.Vector2(0.02, 0.05),
    new THREE.Vector2(0.017, 0.075),
    new THREE.Vector2(0.011, 0.1), // bridge runs up
    new THREE.Vector2(0.014, 0.13),
    new THREE.Vector2(0.001, 0.145),
  ];
  return new THREE.LatheGeometry(pts, 16);
}

/** one moustache wing: a single closed tapered blade — out along the lip,
 *  curling up at the tip, back along the underside. Mirrored for the left
 *  side; an open or doubled contour used to read as four blades. */
function moustacheWingGeometry() {
  const shape = new THREE.Shape();
  shape.moveTo(0, 0.01);
  shape.bezierCurveTo(0.043, 0.06, 0.105, -0.025, 0.171, 0.056);
  shape.bezierCurveTo(0.19, 0.088, 0.184, 0.092, 0.18, 0.102); // the upturned tip
  shape.bezierCurveTo(0.21, 0.042, 0.17, -0.03, 0.1, -0.034);
  shape.bezierCurveTo(0.055, -0.045, 0.024, -0.006, 0, 0.01);
  const g = new THREE.ExtrudeGeometry(shape, {
    depth: 0.02,
    bevelEnabled: true,
    bevelThickness: 0.008,
    bevelSize: 0.008,
    bevelSegments: 2,
    curveSegments: 14,
  });
  return g;
}

/** a slight inky hair stroke tracing each wing's upper sweep */
function moustacheStrokeGeometry() {
  const pts = [
    new THREE.Vector3(0.012, 0.012, 0.028),
    new THREE.Vector3(0.055, 0.001, 0.028),
    new THREE.Vector3(0.106, -0.009, 0.028),
    new THREE.Vector3(0.155, 0.013, 0.028),
    new THREE.Vector3(0.181, 0.055, 0.028),
  ];
  return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 16, 0.0026, 5);
}

/** the tall flared toque: two broad petrol bands, ink crown piping, pleats */
function toqueGeometry() {
  const pts = [
    new THREE.Vector2(0.155, 0.0), // brim sits on the cranium
    new THREE.Vector2(0.15, 0.05),
    new THREE.Vector2(0.142, 0.11), // band one
    new THREE.Vector2(0.15, 0.19), // band two
    new THREE.Vector2(0.158, 0.25), // flare begins
    new THREE.Vector2(0.194, 0.3),
    new THREE.Vector2(0.2, 0.33), // the flare lip
    new THREE.Vector2(0.17, 0.345),
    new THREE.Vector2(0.1, 0.35),
    new THREE.Vector2(0.001, 0.35),
  ];
  const g = new THREE.LatheGeometry(pts, 56);
  // gentle pleats: the profile radius breathes around the crown, so the
  // folds are woven into the surface instead of bolted-on boxes. They start
  // above the petrol bands so nothing pokes through them.
  const pos = g.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i);
    if (y < 0.233) continue;
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const r = Math.hypot(x, z);
    if (r < 1e-4) continue;
    const theta = Math.atan2(z, x);
    const env = Math.min(1, (y - 0.233) / 0.06) * (1 - Math.max(0, y - 0.31) / 0.04);
    const k = 1 + 0.045 * Math.sin(theta * 12) * Math.max(0, env);
    pos.setX(i, x * k);
    pos.setZ(i, z * k);
  }
  pos.needsUpdate = true;
  g.computeVertexNormals();
  return g;
}

function eyebrowGeometry() {
  // the card's emphatic black arch: a fat curved stroke
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.042, -0.004, 0),
    new THREE.Vector3(-0.015, 0.018, 0.002),
    new THREE.Vector3(0.02, 0.022, 0.002),
    new THREE.Vector3(0.045, 0.002, 0),
  ]);
  return new THREE.TubeGeometry(curve, 12, 0.0085, 6);
}

export default function DimitriHead() {
  const reduced = useReducedMotion();
  const cue = useSauceCue();
  const root = useRef<THREE.Group>(null);
  const head = useRef<THREE.Group>(null);
  const eyeL = useRef<THREE.Group>(null);
  const eyeR = useRef<THREE.Group>(null);
  const pupilL = useRef<THREE.Mesh>(null);
  const pupilR = useRef<THREE.Mesh>(null);
  const lidL = useRef<THREE.Mesh>(null);
  const lidR = useRef<THREE.Mesh>(null);
  const browL = useRef<THREE.Group>(null);
  const browR = useRef<THREE.Group>(null);
  const jaw = useRef<THREE.Group>(null);
  const tipL = useRef<THREE.Group>(null);
  const tipR = useRef<THREE.Group>(null);
  const blink = useRef({ next: 2.2, t: 0.16 });
  const elapsed = useRef(0);
  const gaze = useRef({ x: 0, y: 0 });
  const chef = useMemo(() => new THREE.Vector3(), []);
  const mood = useRef({ alarm: 0, relief: 0, droop: 0, tableYaw: 0, bodyYaw: 0 });

  // the toque is warm cloth, not a slice of the card — sampling the
  // artwork's green bands used to drag a black stripe across the crown
  const mats = useMemo(
    () => ({
      skin: new THREE.MeshStandardMaterial({ color: SKIN, roughness: 0.75 }),
      skinDark: new THREE.MeshStandardMaterial({ color: SKIN_DARK, roughness: 0.8 }),
      ink: new THREE.MeshStandardMaterial({ color: INK, roughness: 0.55 }),
      hair: new THREE.MeshStandardMaterial({ color: HAIR, roughness: 0.9 }),
      moustache: new THREE.MeshStandardMaterial({
        color: MOUSTACHE,
        roughness: 0.85,
        side: THREE.DoubleSide,
      }),
      face: new THREE.MeshStandardMaterial({ color: SKIN, roughness: 0.83, vertexColors: true }),
      petrol: new THREE.MeshStandardMaterial({ color: PETROL, roughness: 0.7 }),
      toque: new THREE.MeshStandardMaterial({
        color: TOQUE,
        map: clothTexture(),
        roughness: 0.9,
      }),
      eyeWhite: new THREE.MeshStandardMaterial({ color: "#f2ead6", roughness: 0.4 }),
      mouth: new THREE.MeshStandardMaterial({ color: MOUTH, roughness: 0.9 }),
    }),
    [],
  );
  const geos = useMemo(
    () => ({
      cranium: craniumGeometry(),
      nose: noseGeometry(),
      wing: moustacheWingGeometry(),
      stroke: moustacheStrokeGeometry(),
      toque: toqueGeometry(),
      brow: eyebrowGeometry(),
    }),
    [],
  );

  useFrame(({ camera }, dt) => {
    const s = useGame.getState();
    const tasteReact =
      SIGNATURE_SERVICE && s.taste?.cookName === "DIMITRI" ? s.taste : null;
    if (s.paused && !tasteReact) return;
    const step = reduced ? 0 : Math.min(dt, 0.05);
    const t = (elapsed.current += step);
    const m = mood.current;

    // --- what the face is doing: the live cue drives alarm; the landing of
    // a plate he cooked turns the head to the table it went to
    const warn = cue && cue.phase === "warn";
    // resolved outcomes arrive as the cue's own phase; "saved" covers a
    // whisk rescue too — the relief read is the same either way
    const resolved = cue && cue.ticketId != null && !warn ? cue.phase : null;
    const saved = resolved === "saved";
    const split = resolved === "split";

    // a plate HE cooked landing: read the FIFO's latest arrival while
    // service runs — derived fresh each frame, never latched stale
    const arrivals = s.delivery.arrivals;
    const last = arrivals[arrivals.length - 1];
    let landX: number | null = null;
    let landRelief = 0;
    let landHesit = 0;
    const own = !warn && s.phase === "service" ? last?.trip.plates.find((plate) => plate.cookName === "DIMITRI") : undefined;
    if (last && own) {
      const age = s.serviceTime - last.at;
      if (age >= 0.4 && age < 3.4) {
        const seat = seatForTable(last.trip.table);
        landX = seat ? seat[0] : 0;
        if (age >= 1.5) {
          const band = bandOf(own.quality);
          if (band === "nectar" || band === "delight") landRelief = 1;
          else if (band === "horror") landHesit = 1;
        }
      }
    }
    // last night's actual sauce verdict follows him in: the first beats of
    // the next service — and the briefing that follows a review — carry
    // the nod of a save or the droop of a miss
    const prev = s.career.lastSauceOutcome;
    let prevRelief = 0;
    let prevDroop = 0;
    if (
      prev &&
      prev.cookName === "DIMITRI" &&
      prev.night === s.career.night - 1 &&
      ((s.phase === "service" && s.serviceTime < 3) || s.phase === "briefing")
    ) {
      if (prev.result === "saved") prevRelief = 1;
      else if (prev.result === "split" || prev.result === "remade") prevDroop = 1;
    }

    // Packet J: while the optional first bite plays, Dimitri watches the
    // table it belongs to. The verdict lands on his face even though the
    // service clock — and therefore the real delivery — is still frozen.
    let tasteRelief = 0;
    let tasteDroop = 0;
    if (tasteReact) {
      const age = Math.max(0, (performance.now() - tasteReact.startedAt) / 1000);
      const seat = seatForTable(tasteReact.table);
      landX = seat ? seat[0] : 0;
      const verdictW = reduced
        ? age >= 2.1
          ? 1
          : 0
        : THREE.MathUtils.smoothstep(age, 2.1, 2.65);
      if (tasteReact.band === "nectar" || tasteReact.band === "delight") tasteRelief = verdictW;
      else if (tasteReact.band === "horror") tasteDroop = verdictW;
    }

    const wantAlarm = warn ? 1 : 0;
    const wantRelief = warn ? 0 : Math.max(saved ? 1 : 0, landRelief, prevRelief, tasteRelief);
    const wantDroop = warn ? 0 : Math.max(split ? 1 : 0, landHesit * 0.7, prevDroop, tasteDroop);
    // reduced motion freezes the animation but keeps the expression — damp
    // snaps instead of easing so the pose is never eaten by a zero step
    const damp = reduced ? 1 : 1 - Math.exp(-step / 0.14);
    m.alarm += (wantAlarm - m.alarm) * damp;
    m.relief += (wantRelief - m.relief) * damp;
    m.droop += (wantDroop - m.droop) * damp;
    const wantYaw = landX != null ? Math.max(-0.55, Math.min(0.55, landX * 0.11)) : 0;
    m.tableYaw += (wantYaw - m.tableYaw) * (reduced ? 1 : damp * 0.7);
    // the shoulders follow the gaze when nothing else owns the body —
    // a real turn, damps back the moment work or a warn claims him
    const wantBody = landX != null && !warn ? wantYaw * 0.45 : 0;
    m.bodyYaw += (wantBody - m.bodyYaw) * (reduced ? 1 : damp * 0.6);

    // --- the eyes: rest on the pan below; the live cue lifts them to the
    // chef (the card's "you saw" moment); a landing follows the runner out
    const g = gaze.current;
    // ageing the warning: first his eyes check the pot, then they find the
    // chef as the spoon arrests
    let wantX = landX != null ? THREE.MathUtils.clamp(landX * 0.08, -0.4, 0.4) : 0;
    let wantY = saved ? 0.08 : -0.46;
    if (warn && head.current) {
      const age = s.serviceTime - (cue?.startedAt ?? s.serviceTime - 2);
      const lookUp = reduced ? 1 : THREE.MathUtils.smoothstep(age, 0.35, 1.2);
      // Aim from the midpoint of the eyes in face space, not world up:
      // the socket pitches back as he stops stirring.
      camera.getWorldPosition(chef);
      head.current.worldToLocal(chef);
      chef.y -= 0.214;
      chef.z -= 0.135;
      chef.normalize();
      wantX = lookUp * THREE.MathUtils.clamp(chef.x * 0.85, -0.52, 0.52);
      wantY = THREE.MathUtils.lerp(-0.48, THREE.MathUtils.clamp(chef.y * 1.1, -0.48, 0.48), lookUp);
    }
    g.x += (wantX - g.x) * damp;
    g.y += (wantY - g.y) * damp;
    if (pupilL.current && pupilR.current) {
      pupilL.current.position.set(g.x * 0.022, g.y * 0.02, 0.025);
      pupilR.current.position.set(g.x * 0.022, g.y * 0.02, 0.025);
    }

    // --- blink: both lids sweep down and release; a droop half-masts them
    blink.current.t += step;
    if (blink.current.t > blink.current.next) {
      blink.current.t = 0;
      blink.current.next = 2.4 + (Math.sin(t * 3.7) * 0.5 + 0.5) * 2.6;
    }
    const blinkP = reduced ? 0 : (blink.current.t < 0.16 ? Math.sin((blink.current.t / 0.16) * Math.PI) : 0);
    const openness = 0.78 + 0.22 * m.alarm - 0.11 * m.droop - 0.055 * m.relief;
    const eyeHeight = Math.max(0.065, openness * (1 - 0.94 * blinkP));
    if (eyeL.current) eyeL.current.scale.y = eyeHeight;
    if (eyeR.current) eyeR.current.scale.y = eyeHeight;
    const lidAngle = -0.25 - 0.42 * m.alarm + 0.19 * m.droop;
    if (lidL.current) lidL.current.rotation.x = lidAngle;
    if (lidR.current) lidR.current.rotation.x = lidAngle;

    // --- brows: alarm lifts both arches; relief lifts the LEFT one alone
    // (the card's asymmetry); a split flattens the pair toward the nose
    if (browL.current && browR.current) {
      browL.current.position.y = 0.25 + 0.023 * m.alarm + 0.031 * m.relief - 0.005 * m.droop;
      browR.current.position.y = 0.25 + 0.023 * m.alarm + 0.003 * m.relief - 0.005 * m.droop;
      browL.current.rotation.z = -0.23 + 0.52 * m.alarm + 0.39 * m.relief + 0.44 * m.droop;
      browR.current.rotation.z = 0.23 - 0.52 * m.alarm - 0.44 * m.droop;
    }

    // --- jaw and moustache: a split drops the jaw and drags the tips down;
    // a save rolls them back up, higher than neutral
    if (jaw.current) {
      jaw.current.rotation.x = m.droop * 0.045 + blinkP * 0.015;
      jaw.current.position.y = -m.droop * 0.004;
    }
    const tipRot = -0.3 * m.droop + 0.18 * m.relief + 0.08 * m.alarm;
    if (tipL.current) tipL.current.rotation.z = -tipRot;
    if (tipR.current) tipR.current.rotation.z = tipRot;

    // --- the head itself: a slow breathe, the table turn, the small alarm
    // tilt the card carries
    if (root.current) root.current.rotation.y = m.bodyYaw;
    if (head.current) {
      head.current.rotation.y = m.tableYaw - m.bodyYaw * 0.4 + (reduced ? 0 : Math.sin(t * 0.5) * 0.02);
      head.current.rotation.x =
        m.alarm * -0.14 + m.droop * 0.16 + (reduced ? 0 : Math.sin(t * 1.1) * 0.012);
      head.current.rotation.z = m.relief * 0.06 - m.droop * 0.05;
    }
  });

  return (
    <group ref={root} name="DimitriFace" rotation={[SOCKET_PITCH_COMP, 0, 0]}>
      {/* pivot at face middle: content is built with the chin at y=-0.17 so
          y=0 lands between the eyes and the mouth */}
      <group ref={head} position={[0, -0.17, 0]}>
        {/* cranium — tapered jaw to domed skull, ochre skin */}
        <mesh geometry={geos.cranium} material={mats.face} castShadow />
        {/* ears */}
        {[-1, 1].map((sd) => (
          <group key={sd} position={[sd * 0.148, 0.175, 0.012]}>
            <mesh material={mats.skinDark}>
              <sphereGeometry args={[0.032, 10, 8]} />
            </mesh>
            <mesh position={[sd * 0.012, 0, 0.004]} scale={[0.4, 1, 0.6]} material={mats.skin}>
              <sphereGeometry args={[0.02, 8, 6]} />
            </mesh>
          </group>
        ))}
        {/* hair + sideburns framing the face, dark against the toque */}
        <mesh position={[0, 0.285, -0.028]} scale={[1.02, 0.5, 1.02]} material={mats.hair}>
          <sphereGeometry args={[0.15, 18, 12]} />
        </mesh>
        {[-1, 1].map((sd) => (
          <mesh key={sd} position={[sd * 0.136, 0.218, 0.054]} material={mats.hair}>
            <cylinderGeometry args={[0.024, 0.005, 0.106, 6]} />
          </mesh>
        ))}
        {/* the nose — long, arched, bulb and nostrils */}
        <group position={[0, 0.126, 0.198]} rotation={[-0.45, 0, 0]}>
          <mesh geometry={geos.nose} material={mats.skin} castShadow />
          {[-1, 1].map((sd) => (
            <mesh key={sd} position={[sd * 0.022, 0.019, 0.006]} scale={[1, 0.78, 0.85]} material={mats.skinDark}>
              <sphereGeometry args={[0.016, 10, 8]} />
            </mesh>
          ))}
          {[-1, 1].map((sd) => (
            <mesh key={sd} position={[sd * 0.019, 0.009, 0.017]} scale={[1.3, 0.65, 1]} material={mats.ink}>
              <sphereGeometry args={[0.005, 6, 5]} />
            </mesh>
          ))}
        </group>
        {/* eyes — whites, articulated pupils, sweeping lids */}
        {([-1, 1] as const).map((sd) => (
          <group key={sd} ref={sd === -1 ? eyeL : eyeR} position={[sd * 0.062, 0.214, 0.135]} scale={[1.22, 1, 0.9]}>
            <mesh material={mats.eyeWhite}>
              <sphereGeometry args={[0.026, 12, 10]} />
            </mesh>
            <mesh ref={sd === -1 ? pupilL : pupilR} position={[0, 0, 0.025]} scale={[0.92, 1, 0.55]} material={mats.ink}>
              <sphereGeometry args={[0.0125, 8, 8]} />
              {/* catchlight — the live point in each eye */}
              <mesh position={[-0.0035, 0.004, 0.0115]} material={mats.eyeWhite}>
                <sphereGeometry args={[0.0035, 6, 5]} />
              </mesh>
            </mesh>
            <mesh
              ref={sd === -1 ? lidL : lidR}
              position={[0, 0, 0]}
              rotation={[-0.25, 0, 0]}
              material={mats.skin}
            >
              <sphereGeometry args={[0.028, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.5]} />
            </mesh>
          </group>
        ))}
        {/* the emphatic ink arches */}
        <group ref={browL} position={[-0.062, 0.25, 0.143]} rotation={[0, 0, -0.23]}>
          <mesh geometry={geos.brow} material={mats.ink} />
        </group>
        <group ref={browR} position={[0.062, 0.25, 0.143]} rotation={[0, 0, 0.23]} scale={[-1, 1, 1]}>
          <mesh geometry={geos.brow} material={mats.ink} />
        </group>
        {/* jaw: only the mouth rides the hinge — the upper lip stays
            anchored under the nose when the jaw drops */}
        <group ref={jaw} position={[0, 0, 0]}>
          {/* mouth — a small dark line under the moustache */}
          <mesh position={[0, 0.058, 0.136]} rotation={[0.35, 0, Math.PI / 2]} material={mats.mouth}>
            <capsuleGeometry args={[0.008, 0.036, 4, 8]} />
          </mesh>
          {/* the real mouth position the hero spoon sequence aims at */}
          <object3D name="DimitriMouth" position={[0, 0.058, 0.15]} />
        </group>
        {/* The upper lip stays anchored under the nose when the jaw drops.
            Two extruded bezier wings, inky strokes, tips that ride the
            expression */}
        <group position={[0, 0.103, 0.14]}>
          <group ref={tipR}>
            <mesh geometry={geos.wing} material={mats.moustache} castShadow />
            <mesh geometry={geos.stroke} material={mats.ink} />
          </group>
          <group ref={tipL} scale={[-1, 1, 1]}>
            <mesh geometry={geos.wing} material={mats.moustache} castShadow />
            <mesh geometry={geos.stroke} material={mats.ink} />
          </group>
          {/* the centre knot under the nose */}
          <mesh position={[0, 0.005, 0.005]} material={mats.moustache}>
            <sphereGeometry args={[0.03, 10, 8]} />
          </mesh>
        </group>
        {/* the toque: tall, flared, tilted to the right, two broad petrol
            bands on the card's warm paper, ink piping on the crown */}
        <group position={[0, 0.3, -0.01]} rotation={[0.04, 0, -0.14]}>
          <mesh geometry={geos.toque} material={mats.toque} castShadow />
          {/* two broad petrol bands — the card's twin stripes */}
          <mesh position={[0, 0.1, 0]} material={mats.petrol}>
            <cylinderGeometry args={[0.149, 0.151, 0.062, 28, 1, true]} />
          </mesh>
          <mesh position={[0, 0.2, 0]} material={mats.petrol}>
            <cylinderGeometry args={[0.161, 0.157, 0.062, 28, 1, true]} />
          </mesh>
          {/* ink crown piping around the flare lip */}
          <mesh position={[0, 0.33, 0]} rotation={[Math.PI / 2, 0, 0]} material={mats.ink}>
            <torusGeometry args={[0.2, 0.008, 6, 28]} />
          </mesh>

        </group>
      </group>
    </group>
  );
}
