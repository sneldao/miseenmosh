import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import {
  BufferGeometry,
  CylinderGeometry,
  Float32BufferAttribute,
  Group,
  LatheGeometry,
  PlaneGeometry,
  Vector2,
  Color,
  MathUtils,
} from "three";
import { useGame } from "../game/state";
import { tellShowing } from "../game/attention";
import { bandOf } from "../game/taste";
import type { Arrival } from "../game/delivery";
import { useReducedMotion } from "./artDirection";
import { SIGNATURE_SERVICE } from "./livingPass";
import { ServiceFace } from "./ServiceFace";
import { Kit, SUPPER, supperCloth, supperMetal, supperSkin, tintGeo } from "./SupperKit";

/** Living Pass Packet H: the 1930s supper club under the hatch — grand
 *  draped cloths on turned walnut pedestals, bentwood chairs, brass
 *  candlesticks, and full seated companions where the room used to paint
 *  a bust on the guest proxy. Everything is merged Kit geometry: <=3
 *  static draws per table, vertex tints carry the tailoring. */

/** the couple's freshest actual line — fighting/crying vs made up. Falls
 *  back to tell parity when the feed line was suppressed; shared by the
 *  legacy companion path and the LP figure. */
export function coupleFighting(st: ReturnType<typeof useGame.getState>, table: number, tells: number): boolean {
  let fight = tells % 2 === 1;
  const feed = st.feed;
  for (let i = feed.length - 1; i >= 0; i--) {
    const f = feed[i].text;
    if (!f.startsWith(`Table ${table} `)) continue;
    if (f.includes("fighting") || f.includes("crying")) fight = true;
    else if (f.includes("made up")) fight = false;
    else continue; // walk-outs/photo lines share the Table-T prefix
    break;
  }
  return fight;
}

/* ------------------------------------------------------------------ */
/* SupperTable                                                         */
/* ------------------------------------------------------------------ */

/** the draped skirt — a radial grid reprojected per vertex: 96 around,
 *  rings denser through the hem bands so the gold inset is sampled, not
 *  skipped between rows */
function skirtGeo(id: number, floor: number, linen: string): BufferGeometry {
  const AROUND = 96;
  const levels = [0, 0.06, 0.17, 0.35, 0.55, 0.74, 0.83, 0.84, 0.855, 0.86, 0.874, 0.88, 0.908, 0.914, 0.927, 0.933, 0.94, 0.95, 0.982, 1];
  const RINGS = levels.length - 1;
  const drop = Math.min(0.405, -floor - 0.12);
  const n = AROUND * (RINGS + 1);
  const pos = new Float32Array(n * 3);
  const uv = new Float32Array(n * 2);
  const col = new Float32Array(n * 3);
  const base = new Color(linen);
  const gold = new Color(SUPPER.gold);
  const border = new Color(SUPPER.petrol);
  for (let j = 0; j <= RINGS; j++) {
    const t = levels[j];
    for (let i = 0; i < AROUND; i++) {
      const a = (i / AROUND) * Math.PI * 2;
      const fold = Math.cos(14 * a + 0.17 * id + 0.28 * t) + 0.4 * Math.sin(23 * a - 0.5 * t);
      const r = Math.min(
        0.52,
        0.52 - 0.005 * Math.min(1, t * 10) - 0.032 * t + (0.003 + 0.019 * t) * fold * t,
      );
      const h = -drop * t + (0.017 * Math.cos(7 * a + id) + 0.01 * fold) * t * t;
      const idx = j * AROUND + i;
      pos[idx * 3] = Math.cos(a) * r;
      pos[idx * 3 + 1] = h;
      pos[idx * 3 + 2] = Math.sin(a) * r;
      uv[idx * 2] = i / 8;
      uv[idx * 2 + 1] = t;
      const shade = (1 - 0.33 * t) * (0.87 + 0.13 * fold * t);
      const pin = (t >= 0.86 && t <= 0.874) || (t >= 0.914 && t <= 0.927);
      const tint = pin || t === 1 ? gold : t >= 0.84 && t <= 0.94 ? border : base;
      col[idx * 3] = tint.r * shade;
      col[idx * 3 + 1] = tint.g * shade;
      col[idx * 3 + 2] = tint.b * shade;
    }
  }
  const index: number[] = [];
  for (let j = 0; j < RINGS; j++)
    for (let i = 0; i < AROUND; i++) {
      const a = j * AROUND + i, b = j * AROUND + ((i + 1) % AROUND);
      const c = (j + 1) * AROUND + i, d = (j + 1) * AROUND + ((i + 1) % AROUND);
      index.push(a, b, c, b, d, c);
    }
  const g = new BufferGeometry();
  g.setAttribute("position", new Float32BufferAttribute(pos, 3));
  g.setAttribute("uv", new Float32BufferAttribute(uv, 2));
  g.setIndex(index);
  g.computeVertexNormals();
  // the skirt carries its own band colours — kit.add them with white so
  // the tint multiply passes them straight through
  g.setAttribute("color", new Float32BufferAttribute(col, 3));
  return g;
}

/** tapered petrol runner across the top — barely above the cloth, with
 *  fine ochre selvedges and an embroidered lozenge at each end */
function runnerGeo(): BufferGeometry {
  const k = new Kit();
  k.add(new PlaneGeometry(0.96, 0.178), SUPPER.petrol, [0, 0.002, 0], [-Math.PI / 2, 0, 0]);
  for (const s of [-1, 1] as const)
    k.add(new PlaneGeometry(0.96, 0.008), SUPPER.gold, [0, 0.0035, s * 0.067], [-Math.PI / 2, 0, 0]);
  for (const s of [-1, 1] as const)
    // embroidered diamond — flat first, then the lozenge turn about Y
    k.add(new PlaneGeometry(0.05, 0.05), SUPPER.gold, [s * 0.43, 0.004, 0], [-Math.PI / 2, Math.PI / 4, 0]);
  return k.finish();
}

/** one table: linen + wood/ceramic + metal, three static meshes inside
 *  the named Table-xx group. floor is the room floor in table-local y. */
export function SupperTable({
  id,
  floor,
  flagship,
}: {
  id: number;
  floor: number;
  flagship: boolean;
}) {
  const geo = useMemo(() => {
    const linenC = flagship ? "#f7f2e6" : "#efe6d2";
    const F = -floor;
    const cloth = new Kit();
    // flat solid top the ray probe lands on — bottom trimmed to .507 so
    // no opaque collar ring shows through the skirt
    cloth.add(new CylinderGeometry(0.52, 0.507, 0.021, 96), linenC, [0, -0.0105, 0]);
    cloth.add(skirtGeo(id, floor, linenC), "#ffffff");
    cloth.add(runnerGeo(), "#ffffff");
    // folded claret napkin — two overlapping shaped layers, laid flat then
    // turned about Y, tucked left of the place
    cloth.add(new PlaneGeometry(0.11, 0.13), SUPPER.claret, [-0.38, 0.006, 0.132], [-Math.PI / 2, 0.5, 0]);
    cloth.add(new PlaneGeometry(0.09, 0.1), "#8a3040", [-0.385, 0.0085, 0.135], [-Math.PI / 2, 0.32, 0]);
    const wood = new Kit();
    // turned walnut pedestal — fractional profile so the boss always
    // meets the top whatever the seat's own floor trim
    wood.lathe(SUPPER.walnut, [0, floor, 0], [
      [0.001, 0.001], [0.17, 0.001], [0.185, 0.018], [0.15, 0.05],
      [0.08, 0.12 * F], [0.055, 0.34 * F], [0.075, 0.62 * F], [0.05, 0.78 * F],
      [0.09, 0.93 * F], [0.11, 0.975 * F], [0.001, 0.995 * F],
    ]);
    // green bistro goblet with a rolled lip and a dark inset wine surface
    wood.lathe(SUPPER.goblet, [-0.36, 0, -0.18], [
      [0.001, 0.002], [0.042, 0.002], [0.02, 0.008], [0.008, 0.05],
      [0.03, 0.09], [0.034, 0.125], [0.036, 0.138], [0.033, 0.142],
    ]);
    wood.cyl("#2a1214", [-0.36, 0.132, -0.18], 0.032, 0.032, 0.002);
    const metal = new Kit();
    // copper collar rings conform to the fractional stem
    for (const f of [0.12, 0.62]) {
      const ring = new CylinderGeometry(0.082, 0.082, 0.012, 14);
      metal.add(ring, SUPPER.copper, [0, floor + f * F, 0]);
    }
    // brass candlestick on a turned polished base, ivory taper, dark wick
    metal.lathe(SUPPER.brass, [0.399, 0, 0.155], [
      [0.001, 0.002], [0.055, 0.002], [0.05, 0.012], [0.018, 0.03], [0.012, 0.075], [0.02, 0.085], [0.016, 0.092], [0.001, 0.095],
    ]);
    metal.add(new CylinderGeometry(0.008, 0.01, 0.076, 8), "#f0e4c8", [0.399, 0.13, 0.155]);
    metal.add(new CylinderGeometry(0.0015, 0.002, 0.012, 5), SUPPER.ink, [0.399, 0.172, 0.155]);
    // knife inboard of the candle — blade and handle read as two pieces
    metal.add(new PlaneGeometry(0.014, 0.075).rotateX(-Math.PI / 2), SUPPER.steel, [0.312, 0.004, 0.045]);
    metal.add(new CylinderGeometry(0.004, 0.005, 0.075, 6).rotateX(Math.PI / 2), SUPPER.walnutDark, [0.312, 0.006, 0.14]);
    // fork: handle then tines, riding above the cloth at .012
    metal.add(new CylinderGeometry(0.003, 0.003, 0.13, 6).rotateX(Math.PI / 2), SUPPER.steel, [-0.4, 0.012, 0.11]);
    for (let i = 0; i < 4; i++)
      metal.add(new CylinderGeometry(0.0015, 0.0015, 0.05, 4).rotateX(Math.PI / 2), SUPPER.steel, [-0.405 + i * 0.006, 0.012, 0.2]);
    return { cloth: cloth.finish(), wood: wood.finish(), metal: metal.finish() };
  }, [id, floor, flagship]);
  return (
    <>
      <mesh geometry={geo.cloth} material={supperCloth()} castShadow receiveShadow />
      <mesh geometry={geo.wood} material={supperSkin()} />
      <mesh geometry={geo.metal} material={supperMetal()} />
    </>
  );
}

/* ------------------------------------------------------------------ */
/* Seat                                                                */
/* ------------------------------------------------------------------ */

function chairGeo(floor: number, seatH: number, companion: boolean): BufferGeometry {
  const k = new Kit();
  const w = companion ? 1.08 : 1;
  // splayed slim legs, firmly on the floor
  for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]] as const) {
    const lx = sx * 0.16 * w, lz = sz * 0.15;
    k.line(SUPPER.walnut, 0.014, [
      [lx * 1.18, floor + 0.01, lz * 1.18],
      [lx * 1.05, floor + (seatH - floor) * 0.55, lz * 1.05],
      [lx, seatH, lz],
    ], 6);
  }
  // burgundy upholstered pad
  const pad = new CylinderGeometry(0.19 * w, 0.2 * w, 0.035, 12);
  k.add(tintGeo(pad, (x, y) => {
    const s = 0.8 + 0.2 * Math.max(0, y / 0.02 + 0.5);
    return [s, s * 0.85, s * 0.85];
  }), SUPPER.claret, [0, seatH + 0.018, 0]);
  // open hoop bentwood back: rear stiles rise into a curved crest rail
  for (const s of [-1, 1] as const)
    k.line(SUPPER.walnut, 0.013, [
      [s * 0.16 * w, seatH + 0.02, -0.14],
      [s * 0.17 * w, seatH + 0.22, -0.175],
      [s * 0.15 * w, seatH + 0.42, -0.185],
    ], 6);
  k.line(SUPPER.walnut, 0.015, [
    [-0.15 * w, seatH + 0.42, -0.185],
    [0, seatH + 0.475, -0.2],
    [0.15 * w, seatH + 0.42, -0.185],
  ], 8);
  for (const s of [-0.5, 0, 0.5])
    k.line(SUPPER.walnut, 0.008, [
      [s * 0.24 * w, seatH + 0.03, -0.15],
      [s * 0.26 * w, seatH + 0.4, -0.19],
    ], 4);
  // brass nail heads around the pad rim
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2;
    k.oval(SUPPER.brass, [Math.cos(a) * 0.185 * w, seatH + 0.005, Math.sin(a) * 0.185 * w], [0.006, 0.006, 0.006], [0, 0, 0], 5);
  }
  return k.finish();
}

/** a bentwood chair under the diner — anchored to the guest root, back
 *  hoop behind the body, legs on the real floor */
export function Seat({
  floor,
  seat,
  companion = false,
  z = 0,
}: {
  floor: number;
  seat: number;
  companion?: boolean;
  z?: number;
}) {
  const geo = useMemo(() => chairGeo(floor, seat, companion), [floor, seat, companion]);
  return <mesh geometry={geo} material={supperSkin()} position={[0, 0, z]} castShadow />;
}

/* ------------------------------------------------------------------ */
/* Companion                                                           */
/* ------------------------------------------------------------------ */

/** the seated figure — chair, legs to the floor, tapered suit torso on a
 *  hip pivot, one arm that can lift a resting hand to the collar */
function companionBodyGeo(regular: boolean, floor: number): { lower: BufferGeometry; upper: BufferGeometry } {
  const jacket = regular ? SUPPER.oxblood : "#1e3d42";
  const lower = new Kit();
  lower.add(chairGeo(floor, 0.39, true), "#ffffff");
  // dark trouser thighs to the knees, calves shortened to the real floor,
  // polished shoes — all below the hip pivot at .47
  for (const s of [-1, 1] as const) {
    lower.oval("#241d18", [s * 0.09, 0.47, 0.14], [0.075, 0.07, 0.17], [-0.15, 0, 0]);
    lower.line("#241d18", 0.045, [[s * 0.1, 0.45, 0.26], [s * 0.11, floor + 0.1, 0.28]], 4);
    lower.oval("#181210", [s * 0.11, floor + 0.03, 0.31], [0.045, 0.03, 0.09]);
  }
  const upper = new Kit();
  // broad tapered suit torso — elliptical lathe authored hip-local so the
  // pivot at .47 turns the chest, not the chair
  upper.add(
    tintGeo(
      new LatheGeometry(
        [[0.001, 0], [0.15, 0.0], [0.185, 0.1], [0.17, 0.22], [0.19, 0.3], [0.16, 0.38], [0.05, 0.42], [0.001, 0.43]].map(
          ([r, y]) => new Vector2(r, y),
        ),
        18,
      ).scale(1, 1, 0.72),
      (x, y, z) => {
        let s = 0.85 + 0.15 * Math.min(1, y / 0.43);
        if (z < -0.05) s -= 0.12;
        return [s, s * 0.92, s * 0.9];
      },
    ),
    jacket,
  );
  // shoulder volume where the arms actually hang
  for (const s of [-1, 1] as const)
    upper.oval(jacket, [s * 0.158, 0.322, 0.018], [0.066, 0.072, 0.078]);
  if (regular) {
    // ivory shirt V — a tapered lathe dome, not a card
    upper.lathe(SUPPER.linen, [0, 0, 0.123], [[0.003, 0.155], [0.036, 0.241], [0.073, 0.356], [0.052, 0.396], [0.001, 0.399]], 0.29, 12);
    // dark silk notch lapels following the torso curve around the V
    for (const s of [-1, 1] as const)
      upper.line("#4a1a1e", 0.017, [[s * 0.05, 0.395, 0.11], [s * 0.1, 0.32, 0.125], [s * 0.115, 0.2, 0.128]], 5);
    // standing collar .393–.435 and the full petrol bow on the front
    upper.lathe(SUPPER.linen, [0, 0, 0.1], [[0.052, 0.393], [0.055, 0.415], [0.045, 0.435]], 0.75, 12);
    upper.oval(SUPPER.petrol, [-0.024, 0.386, 0.14], [0.045, 0.014, 0.01]);
    upper.oval(SUPPER.petrol, [0.024, 0.386, 0.14], [0.045, 0.014, 0.01]);
    upper.oval(SUPPER.ink, [0, 0.386, 0.142], [0.01, 0.01, 0.008]);
  } else {
    // blouse variation: a softer rounded collar and the golden scarf
    // tucked loose at the neck, same figure different dress
    upper.lathe("#e8dcc4", [0, 0, 0.115], [[0.004, 0.19], [0.045, 0.27], [0.082, 0.36], [0.06, 0.4], [0.001, 0.403]], 0.3, 12);
    upper.lathe(SUPPER.linen, [0, 0, 0.09], [[0.058, 0.385], [0.062, 0.41], [0.05, 0.428]], 0.8, 12);
    upper.line(SUPPER.gold, 0.016, [[-0.055, 0.4, 0.115], [0, 0.37, 0.135], [0.055, 0.4, 0.115]], 5);
    upper.line(SUPPER.gold, 0.012, [[0.01, 0.37, 0.135], [0.02, 0.32, 0.145]], 3);
  }
  // brass buttons below the V and a pocket square seated into the welt
  for (const y of [0.1, 0.16, 0.22])
    upper.oval(SUPPER.brass, [0, y, 0.142], [0.008, 0.008, 0.005], [0, 0, 0], 5);
  upper.add(new PlaneGeometry(0.035, 0.032).rotateZ(Math.PI / 4), SUPPER.gold, [0.095, 0.335, 0.132], [-0.35, 0, 0]);
  upper.line(jacket, 0.01, [[0.07, 0.325, 0.13], [0.12, 0.32, 0.13]], 2);
  // the resting arm — left, bent over the lap with a sculpted hand; the
  // right upper arm ends at the elbow where the moving forearm mounts
  upper.line(jacket, 0.047, [[-0.167, 0.35, 0.038], [-0.19, 0.18, 0.16], [-0.09, 0.02, 0.24]], 6);
  upper.oval(SUPPER.skin, [-0.07, 0.0, 0.25], [0.028, 0.02, 0.04]);
  for (let i = 0; i < 3; i++)
    upper.line(SUPPER.skinShade, 0.007, [[-0.07 + i * 0.012, -0.005, 0.27], [-0.07 + i * 0.012, -0.02, 0.29]], 2);
  upper.oval(SUPPER.skinShade, [-0.045, 0.005, 0.235], [0.012, 0.012, 0.022]);
  upper.line(jacket, 0.046, [[0.167, 0.35, 0.038], [0.198, 0.15, 0.075]], 4);
  const coat = upper.finish();
  // diagnostic anchor: the collar marker sits on the real geometry's top —
  // a double translation shows up here as a measurable gap
  coat.computeBoundingBox();
  return { lower: lower.finish(), upper: coat };
}

/** forearm geometry — local at the elbow pivot: sleeve cuff, hand, and
 *  fingers that reach inward across the lap when raised */
function companionArmGeo(jacket: string): BufferGeometry {
  const k = new Kit();
  k.line(jacket, 0.039, [[0, 0, 0], [-0.082, -0.075, 0.138]], 4);
  k.oval(jacket, [-0.085, -0.078, 0.142], [0.045, 0.04, 0.05]);
  k.oval(SUPPER.skin, [-0.103, -0.088, 0.176], [0.028, 0.02, 0.04]);
  for (let i = 0; i < 3; i++)
    k.line(SUPPER.skinShade, 0.007, [[-0.105 + i * 0.012, -0.09, 0.195], [-0.105 + i * 0.012 - 0.012, -0.085, 0.22]], 2);
  k.oval(SUPPER.skinShade, [-0.08, -0.085, 0.185], [0.012, 0.012, 0.022]);
  return k.finish();
}

/** A full seated second diner at a two-top. Reads the same glance
 *  channel DinerFX writes and the table's own tell/feed beats — quiet
 *  posture, a glance down at the plate, a look across to the partner,
 *  and the resting hand drawing up to the collar on a strong reaction. */
export function Companion({
  regular,
  glanceRef,
  floor,
  guestId,
  arrival,
}: {
  regular: boolean;
  glanceRef?: { current: number };
  floor: number;
  guestId: number;
  arrival: () => Arrival | null;
}) {
  const jacket = regular ? SUPPER.oxblood : "#1e3d42";
  const parts = useMemo(() => companionBodyGeo(regular, floor), [regular, floor]);
  const arm = useMemo(() => companionArmGeo(jacket), [jacket]);
  const reduced = useReducedMotion();
  const hip = useRef<Group>(null);
  const elbow = useRef<Group>(null);
  const look = useRef({ down: 0, turn: 0, worry: 0 });
  useFrame((_, dt) => {
    const st = useGame.getState();
    const h = hip.current;
    if (!h) return;
    const step = Math.min(dt, 0.05);
    const damp = reduced ? 1 : 1 - Math.exp(-5 * step);
    const gst = st.guests.find((x) => x.id === guestId);
    const preview =
      SIGNATURE_SERVICE && st.taste && gst?.table === st.taste.table ? st.taste : null;
    // service pauses freeze the room; the preview is a wall-clock vignette
    // and may still give this table's companion a legible social reaction
    if (st.paused && !preview) return;
    const telling = gst ? tellShowing(st.serviceTime - gst.tellAt) : false;
    const t = st.serviceTime;
    // the social beat: fight pulls apart, made-up draws back in; the
    // regulars trade a small nod
    const age = gst ? t - gst.tellAt : -1;
    const b = !reduced && gst && age >= 0 && age < 5
      ? Math.sin(Math.min(1, age / 0.9) * Math.PI * 0.5) * Math.min(1, Math.max(0, (5 - age) / 0.9))
      : 0;
    const a = arrival();
    const aAge = st.phase === "service" && a?.trip.kind === "course" && !reduced && !telling && b === 0 ? t - a.at : -1;
    let reaction = aAge >= 1.5 && aAge < 4.4 ? Math.sin((Math.PI * (aAge - 1.5)) / 2.9) : 0;
    let band = reaction && a ? bandOf(a.trip.plates[0].quality) : null;
    let glance = aAge < 0 ? 0 : glanceRef?.current ?? 0;
    if (preview) {
      const age = Math.max(0, (performance.now() - preview.startedAt) / 1000);
      reaction = reduced
        ? age >= 2.15
          ? 0.65
          : 0
        : MathUtils.smoothstep(age, 2.1, 2.65) *
          (1 - MathUtils.smoothstep(age, preview.duration - 0.35, preview.duration));
      band = preview.band;
      glance = reduced
        ? 0.25
        : MathUtils.smoothstep(age, 0.45, 1.05) *
          (1 - MathUtils.smoothstep(age, preview.duration - 0.35, preview.duration)) *
          0.34;
    }
    const delighted = band === "nectar" || band === "delight";
    let partnerTurn = 0, nod = 0, torsoY = 0, torsoX = 0;
    h.rotation.z = 0;
    if (gst && b > 0) {
      if (gst.kind === "couple") {
        if (coupleFighting(st, gst.table, gst.tells)) {
          torsoY = -0.55 * b;
          h.rotation.z = Math.sin(t * 8.5) * 0.05 * b;
        } else {
          torsoY = 0.4 * b;
          torsoX = 0.12 * b;
          partnerTurn = 0.55 * b;
        }
      } else {
        torsoY = 0.22 * b;
        torsoX = 0.1 * b;
        partnerTurn = 0.3 * b;
        nod = Math.sin(Math.min(1, age / 1.2) * Math.PI * 2) * 0.1 * b;
      }
    }
    // idle life: quiet sway, no old swivel
    torsoY += reduced ? 0 : Math.sin(t * 0.4 + guestId * 1.7) * 0.05;
    torsoX += reduced ? 0 : Math.sin(t * 0.58 + guestId) * 0.02;
    // lean toward a landing like the rest of the room
    if (!reduced && aAge >= 0 && aAge < 2.6)
      torsoX += Math.sin(Math.min(1, aAge / 0.5) * Math.PI * 0.5) * Math.min(1, Math.max(0, 2.6 - aAge)) * 0.14;
    h.rotation.y += (torsoY + glance * 0.5 - h.rotation.y) * damp;
    h.rotation.x += (torsoX - h.rotation.x) * damp;
    look.current.down = glance * 0.32 + nod + (delighted ? 0.14 * Math.sin((aAge - 1.5) * 5) * reaction : 0);
    look.current.turn = glance * 0.52 + partnerTurn + 0.64 * reaction;
    look.current.worry = band === "horror" ? 0.8 * reaction : !reduced && telling ? 0.25 : 0;
    // the resting forearm lifts to the collar on a strong verdict —
    // elbow pivot, YXZ so it reaches the lapel, damped both ways and
    // snapped neutral under reduced motion
    if (elbow.current) {
      const pull = reduced ? 0 : delighted || band === "horror" ? reaction : 0;
      if (reduced) {
        elbow.current.rotation.set(0, 0, 0);
      } else {
        const e = elbow.current.rotation;
        e.x += (-1.48 * pull - e.x) * damp;
        e.y += (-0.35 * pull - e.y) * damp;
      }
    }
  });
  return (
    <group>
      <mesh geometry={parts.lower} material={supperSkin()} castShadow />
      <group ref={hip} position={[0, 0.47, 0]}>
        <mesh name="CompanionCoat" geometry={parts.upper} material={supperCloth()} castShadow />
        {regular && <group name="RegularCollar" position={[0, parts.upper.boundingBox!.max.y, 0.014]} />}
        <group ref={elbow} position={[0.198, 0.15, 0.075]} rotation={[0, 0, 0, "YXZ"]}>
          <mesh geometry={arm} material={supperCloth()} />
        </group>
        <group position={[0, 0.431, 0.014]} scale={1.01}>
          <ServiceFace role={regular ? "regular" : "couple"} look={look} />
        </group>
      </group>
    </group>
  );
}

/* ------------------------------------------------------------------ */
/* planterPair                                                         */
/* ------------------------------------------------------------------ */

/** a lance-shaped leaf: tapered at BOTH ends, bent along its length,
 *  green deepening to amber — authored as a small indexed grid */
function leafGeo(len: number, width: number, curl: number): BufferGeometry {
  const SEG = 7;
  const pos = new Float32Array((SEG + 1) * 2 * 3);
  const col = new Float32Array((SEG + 1) * 2 * 3);
  const idx: number[] = [];
  for (let i = 0; i <= SEG; i++) {
    const t = i / SEG;
    const w = width * Math.sin(Math.PI * (0.15 + 0.85 * t)) + 0.002;
    const y = t * len * Math.cos(curl * t);
    const z = t * len * Math.sin(curl * t);
    for (const s of [0, 1]) {
      const v = (i * 2 + s) * 3;
      pos[v] = (s - 0.5) * 2 * w;
      pos[v + 1] = y;
      pos[v + 2] = z - curl * t * t * len * 0.2;
      // linear greens — base deep, tip ambered
      col[v] = 0.035 + 0.105 * t;
      col[v + 1] = 0.115 + 0.17 * t;
      col[v + 2] = 0.052 + 0.032 * t;
    }
  }
  for (let i = 0; i < SEG; i++) {
    const a = i * 2;
    idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
  }
  const g = new BufferGeometry();
  g.setAttribute("position", new Float32BufferAttribute(pos, 3));
  g.setAttribute("uv", new Float32BufferAttribute(new Float32Array((SEG + 1) * 2 * 2), 2));
  g.setAttribute("color", new Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/** a leaf's underside — same strip wound the other way so the back face
 *  carries real normals, not a global double-side */
function leafBackGeo(leaf: BufferGeometry): BufferGeometry {
  const g = leaf.clone();
  const idx = g.getIndex()!;
  const arr = idx.array.slice();
  for (let i = 0; i < arr.length; i += 3) {
    const t = arr[i + 1];
    arr[i + 1] = arr[i + 2];
    arr[i + 2] = t;
  }
  g.setIndex([...arr]);
  const n = g.attributes.normal;
  for (let i = 0; i < n.count; i++) n.setXYZ(i, -n.getX(i), -n.getY(i), -n.getZ(i));
  g.translate(0, -0.0015, 0);
  return g;
}

/** LP planters: a fluted petrol bowl on a scalloped base with brass rim,
 *  soil and a terracotta pot, and tiered lance-leaf fans — same centres
 *  and within the same radius/height as the old column sprouts. */
export function planterPair(dividers: readonly { x: number; z: number }[]): BufferGeometry {
  const k = new Kit();
  for (const { x, z } of dividers) {
    // scalloped base — fluted low drum
    k.lathe("#2a2018", [x, 0, z], [[0.001, 0.001], [0.37, 0.001], [0.38, 0.04], [0.36, 0.09], [0.33, 0.12], [0.3, 0.13]]);
    // dark petrol vertically fluted low bowl — 48 segments so the
    // 16-fold flute resolves instead of aliasing
    const bowl = new LatheGeometry(
      [[0.3, 0.12], [0.34, 0.18], [0.35, 0.3], [0.33, 0.42], [0.31, 0.46], [0.3, 0.47]].map(
        ([r, y]) => new Vector2(r, y),
      ),
      48,
    );
    const bp = bowl.attributes.position;
    for (let i = 0; i < bp.count; i++) {
      const px = bp.getX(i), py = bp.getY(i), pz = bp.getZ(i);
      const a = Math.atan2(pz, px);
      const g = 1 + 0.045 * Math.cos(16 * a);
      bp.setXYZ(i, px * g, py, pz * g);
    }
    bowl.computeVertexNormals();
    k.add(
      tintGeo(bowl, (px, py, pz) => {
        const a = Math.atan2(pz, px);
        const s = 0.82 + 0.18 * (0.5 + 0.5 * Math.cos(16 * a));
        return [s, s, s];
      }),
      SUPPER.petrol,
      [x, 0, z],
    );
    // brass rim line and a terracotta tapered pot nested inside, filled
    // with real soil the sprays rise out of
    k.lathe(SUPPER.brass, [x, 0.455, z], [[0.3, 0], [0.315, 0.012], [0.3, 0.024]]);
    k.lathe("#a65a3a", [x, 0.42, z], [[0.001, 0], [0.16, 0], [0.2, 0.16], [0.24, 0.24]]);
    k.cyl("#321e16", [x, 0.635, z], 0.231, 0.224, 0.025);
    // fourteen tiered sprays — alternating tall fans and short lances
    for (let i = 0; i < 14; i++) {
      const a = i * 0.45 + 0.3;
      const len = i % 2 ? 0.42 + 0.045 * Math.sin(i) : 0.632 + 0.096 * Math.sin(i * 2.4);
      const curl = i % 2 ? 0.86 : 0.3 + 0.19 * Math.sin(i * 1.7);
      const leaf = leafGeo(len, 0.04, curl);
      leaf.rotateY(a);
      leaf.translate(x + Math.cos(a) * 0.05, 0.62, z + Math.sin(a) * 0.05);
      k.add(leaf, "#ffffff");
      const back = leafBackGeo(leafGeo(len, 0.04, curl));
      back.rotateY(a);
      back.translate(x + Math.cos(a) * 0.05, 0.62, z + Math.sin(a) * 0.05);
      k.add(back, "#ffffff");
    }
    k.oval(SUPPER.leaf, [x, 0.62, z], [0.07, 0.045, 0.07], [0, 0, 0], 8);
  }
  return k.finish();
}
