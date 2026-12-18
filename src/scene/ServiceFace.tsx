import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import {
  BufferGeometry,
  CylinderGeometry,
  Group,
  LatheGeometry,
  TorusGeometry,
  Vector2,
} from "three";
import { useGame } from "../game/state";
import { sampleTrip } from "../game/delivery";
import { useReducedMotion } from "./artDirection";
import { Kit, SUPPER, supperSkin, tintGeo } from "./SupperKit";
import { SIGNATURE_SERVICE } from "./livingPass";

/** Living Pass Packet H: the bespoke service head — Meshy bodies get a
 *  dimensional face in Dimitri's hand-hewn editorial register: ochre skin
 *  shaded warm, pink cheeks and ears, ink brows, asymmetric worry. Origin
 *  is the neck socket, y=0 at the collar cut, +z faces out; eyes at .193. */

type Role = "commis" | "regular" | "couple" | "petra" | "anwar";

export interface Look {
  current: { down: number; turn: number; worry: number };
}

/** the shared skull — lathe then hand-push: jaw forward, cheek planes
 *  flush, sockets and the under-hair forehead shaded into the vertex AO */
function skullGeo(role: Role): BufferGeometry {
  const skull = new LatheGeometry(
    [
      [0.002, 0.024], [0.056, 0.03], [0.085, 0.061], [0.102, 0.107],
      [0.122, 0.145], [0.125, 0.17], [0.127, 0.192], [0.13, 0.215],
      [0.132, 0.245], [0.114, 0.28], [0.076, 0.3], [0.001, 0.308],
    ].map(([r, y]) => new Vector2(r, y)),
    28,
  ).scale(1, 1, 0.91);
  const pos = skull.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    // jaw forward — the chin leads, the neck follows
    if (z > 0 && y < 0.13) z += 0.02 * Math.max(0, (0.13 - y) / 0.13) * (z / 0.13);
    // flush cheek planes — a faceted plane, not a balloon
    if (Math.abs(x) > 0.06 && y > 0.1 && y < 0.19 && z > 0.03)
      z -= Math.min(0.008, (Math.abs(x) - 0.06) * 0.12);
    // eye sockets press back a whisper
    if (z > 0.08 && y > 0.17 && y < 0.215 && Math.abs(x) > 0.02 && Math.abs(x) < 0.085)
      z -= 0.006;
    // mature regulars: a slightly broader jowl
    if (role === "regular" && y < 0.15 && Math.abs(x) > 0.08) x *= 1.05;
    // couple: a finer jaw
    if (role === "couple" && y < 0.14) x *= 0.95;
    // Petra: fierce tapered jaw leading to a set chin, cheekbones pushed
    // forward so the planes of the face catch the pass lights
    if (role === "petra") {
      if (y < 0.16) x *= 0.9;
      if (y > 0.12 && y < 0.19 && Math.abs(x) > 0.05 && z > 0.03) z += 0.006;
      if (y < 0.06 && z > 0.04) z += 0.004;
    }
    // Anwar: a long worried face — stretched skull, hollowed cheeks and a
    // delicate angular chin
    if (role === "anwar") {
      y *= 1.055;
      if (y > 0.1 && y < 0.2 && Math.abs(x) > 0.07) x *= 0.94;
      if (y < 0.08 && z > 0.05) {
        x *= 0.85;
        z += 0.004;
      }
    }
    pos.setXYZ(i, x, y, z);
  }
  skull.computeVertexNormals();
  // ochre shading: sockets, under-hair forehead and jaw shade darker,
  // cheeks and the plane of the face catch the room
  return tintGeo(skull, (x, y, z) => {
    let s = 1;
    if (y > 0.24) s -= 0.18 * Math.min(1, (y - 0.24) / 0.07); // under hair
    if (z > 0.08 && y > 0.17 && y < 0.215 && Math.abs(x) > 0.02 && Math.abs(x) < 0.085) s -= 0.14; // sockets
    if (y < 0.1) s -= 0.16; // jaw and throat in shade
    if (z < 0.02) s -= 0.1;
    return [s, s * 0.96, s * 0.9];
  });
}

function noseGeo(role: Role): BufferGeometry {
  const k = new Kit();
  const w = role === "regular" ? 1.12 : role === "anwar" ? 0.88 : 1;
  const shade = role === "couple" ? "#8f5a44" : role === "petra" ? "#9c6248" : role === "anwar" ? "#6f4530" : SUPPER.skinShade;
  const skin = role === "couple" ? "#b0765a" : role === "petra" ? "#a86a4e" : role === "anwar" ? "#9c6544" : SUPPER.skin;
  // bridge seated on the skull, tip proud — Anwar's runs higher and finer
  k.oval(shade, [0, role === "anwar" ? 0.175 : 0.166, 0.112], [0.015 * w, role === "anwar" ? 0.044 : 0.036, 0.016]);
  k.oval(skin, [0, 0.144, 0.126], [0.023 * w, 0.016, 0.024]);
  k.line(SUPPER.ink, 0.0035, [[-0.016 * w, 0.136, 0.124], [-0.012 * w, 0.132, 0.13]]);
  k.line(SUPPER.ink, 0.0035, [[0.016 * w, 0.136, 0.124], [0.012 * w, 0.132, 0.13]]);
  return k.finish();
}

function earsGeo(role: Role): BufferGeometry {
  const k = new Kit();
  for (const s of [-1, 1] as const) {
    k.oval(SUPPER.blush, [s * 0.128, 0.175, 0.005], [0.018, 0.032, 0.012], [0, s * -0.2, s * 0.15]);
    k.oval(SUPPER.skinShade, [s * 0.127, 0.175, 0.012], [0.008, 0.016, 0.007]);
    if (role === "couple") {
      // gold earrings, one small drop each side
      const e = new TorusGeometry(0.012, 0.003, 5, 12);
      k.add(e, SUPPER.gold, [s * 0.133, 0.14, 0.005], [0, s * -0.2, 0]);
    }
    if (role === "petra") {
      // small gold studs — the only jewellery she tolerates on the line
      k.oval(SUPPER.gold, [s * 0.133, 0.142, 0.008], [0.005, 0.005, 0.004], [0, s * -0.2, 0], 8);
    }
  }
  return k.finish();
}

function hairGeo(role: Role): BufferGeometry {
  const k = new Kit();
  const hair = role === "regular" ? SUPPER.grey : role === "couple" ? SUPPER.chestnut : SUPPER.auburn;
  // solid rear cap for every role — no bald band behind the skull
  k.oval(hair, [0, 0.212, -0.047], [0.135, 0.108, 0.107], [0, 0, 0], 18);
  for (const s of [-1, 1] as const)
    // sculpted side hair sweeping down from crown to sideburn
    k.oval(hair, [s * 0.104, 0.227, -0.01], [0.045, 0.05, 0.075], [0, s * -0.25, s * 0.1], 12);
  if (role === "commis") {
    // dark auburn curls wrap the rear skull; slightly overlapping broad
    // curled masses at the sides; one stray curl in front of the toque
    for (let i = 0; i < 9; i++) {
      const a = -0.06 + (i / 8) * (Math.PI + 0.12);
      k.oval(SUPPER.auburn, [Math.cos(a) * 0.111, 0.204 + 0.013 * Math.sin(i * 2.2), -Math.sin(a) * 0.107 - 0.016], [0.043, 0.045, 0.038]);
    }
    for (const s of [-1, 1] as const)
      k.line(SUPPER.auburn, 0.008, [[s * 0.1, 0.21, 0.05], [s * 0.104, 0.16, 0.07]], 4);
    k.line(SUPPER.auburn, 0.009, [[0.052, 0.267, 0.1], [0.058, 0.25, 0.115], [0.05, 0.232, 0.118]], 5);
  } else if (role === "regular") {
    // iron grey, brushed up into a short quiff — swept planes, not a cap
    const q = new LatheGeometry(
      [[0.01, 0.27], [0.1, 0.275], [0.128, 0.29], [0.11, 0.315], [0.055, 0.343], [0.0, 0.349]].map(
        ([r, y]) => new Vector2(r, y),
      ),
      20,
    ).scale(1, 1, 0.92);
    tintGeo(q, (x) => [1, 1, 1].map(() => 0.9 + 0.1 * Math.min(1, Math.max(0, (x + 0.13) / 0.26))) as [number, number, number]);
    k.add(q, SUPPER.grey);
    // diagonal sweep across the front — the quiff's actual brush
    k.oval(SUPPER.grey, [-0.046, 0.296, 0.064], [0.078, 0.038, 0.055], [0.13, 0.22, 0.29], 14);
    k.oval(SUPPER.grey, [0.055, 0.288, 0.045], [0.068, 0.035, 0.068], [0, 0.1, -0.3], 14);
    for (let i = 0; i < 5; i++)
      k.line(SUPPER.grey, 0.006, [[-0.05 + i * 0.025, 0.315, 0.06], [-0.05 + i * 0.025, 0.33, 0.02]], 3);
  } else if (role === "couple") {
    // chestnut side wave swept up into a bun at the back crown
    const wave = new LatheGeometry(
      [[0.01, 0.25], [0.12, 0.255], [0.133, 0.285], [0.11, 0.32], [0.03, 0.34], [0.01, 0.34]].map(
        ([r, y]) => new Vector2(r, y),
      ),
      20,
    ).scale(1, 1, 0.92);
    const pos = wave.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      let x = pos.getX(i), z = pos.getZ(i);
      x += 0.022 * Math.max(0, (pos.getY(i) - 0.25) / 0.09); // swept off-centre
      pos.setXYZ(i, x, pos.getY(i), z);
    }
    wave.computeVertexNormals();
    k.add(tintGeo(wave, (x, y) => {
      const s = 0.85 + 0.15 * Math.min(1, Math.max(0, (y - 0.25) / 0.09));
      return [s, s, s];
    }), SUPPER.chestnut);
    k.oval(SUPPER.chestnut, [0.045, 0.33, -0.07], [0.038, 0.036, 0.038]);
    k.line(SUPPER.chestnut, 0.007, [[-0.08, 0.26, 0.09], [-0.06, 0.29, 0.1], [-0.03, 0.31, 0.09]], 5);
  } else if (role === "petra") {
    // swept raven hair pulled tight into a sculpted high topknot, the
    // brass band that ties it reading at silhouette range
    const raven = "#1c1410";
    // smooth scalp cap swept back, faint sheen toward the crown
    const cap = new LatheGeometry(
      [[0.01, 0.22], [0.115, 0.235], [0.133, 0.27], [0.12, 0.31], [0.07, 0.335], [0.01, 0.34]].map(
        ([r, y]) => new Vector2(r, y),
      ),
      20,
    ).scale(1, 1, 0.9);
    const pos = cap.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      let x = pos.getX(i), z = pos.getZ(i);
      z -= 0.02 * Math.max(0, (pos.getY(i) - 0.22) / 0.12); // pulled back
      pos.setXYZ(i, x, pos.getY(i), z);
    }
    cap.computeVertexNormals();
    k.add(tintGeo(cap, (x, y) => [1, 1, 1].map(() => 0.85 + 0.15 * Math.min(1, (y - 0.22) / 0.12)) as [number, number, number]), raven);
    // the topknot itself — an off-axis gathered mass, not a sphere
    k.oval(raven, [0.012, 0.345, -0.045], [0.045, 0.055, 0.042], [0.3, 0, 0.15], 14);
    k.oval(raven, [-0.008, 0.352, -0.035], [0.03, 0.045, 0.03], [-0.2, 0, -0.3], 12);
    // brass band binding the knot
    const band = new TorusGeometry(0.033, 0.006, 6, 18);
    k.add(band, SUPPER.brass, [0.002, 0.318, -0.042], [Math.PI / 2, 0, 0]);
    // two escaping wisps at the temples — the line wears her down too
    for (const s of [-1, 1] as const)
      k.line(raven, 0.005, [[s * 0.075, 0.25, 0.08], [s * 0.082, 0.21, 0.075], [s * 0.078, 0.175, 0.062]], 5);
  } else {
    // Anwar: short dark curls swept back, the separate wires of his
    // spectacles handled in buildFace
    const dark = "#241a12";
    for (let i = 0; i < 11; i++) {
      const a = -0.1 + (i / 10) * (Math.PI + 0.2);
      k.oval(dark, [Math.cos(a) * 0.113, 0.235 + 0.012 * Math.sin(i * 2.7), -Math.sin(a) * 0.104 - 0.018], [0.038, 0.042, 0.036]);
    }
    // a short swept fringe — curls combed off his worried forehead
    for (let i = 0; i < 5; i++)
      k.oval(dark, [-0.05 + i * 0.026, 0.262 + 0.004 * Math.sin(i * 1.9), 0.085 - Math.abs(i - 2) * 0.008], [0.024, 0.03, 0.026]);
  }
  return k.finish();
}

/** Anwar's spectacles: narrow brass wire circles meeting at a bridge,
 *  arms hooked over the ears — real geometry, not a tint */
function spectaclesGeo(): BufferGeometry {
  const k = new Kit();
  for (const s of [-1, 1] as const) {
    const rim = new TorusGeometry(0.028, 0.0018, 5, 18);
    k.add(rim, SUPPER.brass, [s * 0.043, 0.196, 0.122]);
    k.line(SUPPER.brass, 0.0016, [[s * 0.069, 0.196, 0.115], [s * 0.115, 0.2, 0.03], [s * 0.124, 0.19, -0.01]], 5);
  }
  k.line(SUPPER.brass, 0.0018, [[-0.015, 0.198, 0.123], [0, 0.202, 0.126], [0.015, 0.198, 0.123]], 4);
  return k.finish();
}

function toqueGeo(): BufferGeometry {
  const k = new Kit();
  // the portrait's rakish tall toque: a broad band meeting the forehead,
  // a high gathered puff fluted and leaning to one side — 52 segments so
  // the 13-fold gather actually resolves, troughs shaded into the cloth
  const puff = new LatheGeometry(
    [[0.14, 0.261], [0.148, 0.29], [0.15, 0.33], [0.136, 0.37], [0.105, 0.41], [0.05, 0.432], [0.001, 0.44]].map(
      ([r, y]) => new Vector2(r, y),
    ),
    52,
  );
  const pos = puff.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    const a = Math.atan2(z, x);
    const g = 1 + 0.1 * Math.cos(13 * a) * Math.min(1, (y - 0.26) / 0.17);
    pos.setXYZ(i, x * g + 0.02 * Math.min(1, (y - 0.26) / 0.17), y, z * g - 0.008);
  }
  puff.computeVertexNormals();
  k.add(
    tintGeo(puff, (x, y, z) => {
      const a = Math.atan2(z, x);
      const trough = 0.78 + 0.22 * (0.5 + 0.5 * Math.cos(13 * a));
      const tip = 0.88 + 0.12 * Math.min(1, (y - 0.26) / 0.17);
      return [trough * tip, trough * tip * 0.98, trough * tip * 0.92];
    }),
    SUPPER.linen,
    [0, 0, 0],
    [0.05, 0, -0.07], // the portrait's tilt
  );
  // deep teal ribbon banding the brow, with a saffron piping ring riding it
  const band = new CylinderGeometry(0.136, 0.142, 0.034, 40);
  k.add(band, SUPPER.petrol, [0.006, 0.243, -0.002], [0.05, 0, -0.07]);
  const piping = new TorusGeometry(0.142, 0.0035, 5, 40);
  piping.rotateX(Math.PI / 2);
  k.add(piping, SUPPER.gold, [0.006, 0.26, -0.002], [0.05, 0, -0.07]);
  return k.finish();
}

function glassesGeo(): BufferGeometry {
  const k = new Kit();
  // tortoise rims on the bridge — thin warm-brown frames
  for (const s of [-1, 1] as const) {
    const rim = new TorusGeometry(0.032, 0.0035, 5, 16);
    k.add(rim, "#5a3a22", [s * 0.05, 0.193, 0.122]);
    k.line("#5a3a22", 0.0035, [[s * 0.082, 0.198, 0.12], [s * 0.11, 0.2, 0.06], [s * 0.124, 0.198, 0.005]], 4);
  }
  k.line("#5a3a22", 0.0035, [[-0.018, 0.196, 0.122], [0, 0.2, 0.126], [0.018, 0.196, 0.122]], 4);
  return k.finish();
}

function moustacheGeo(): BufferGeometry {
  const k = new Kit();
  for (const s of [-1, 1] as const)
    k.line(SUPPER.grey, 0.007, [[0, 0.112, 0.122], [s * 0.028, 0.112, 0.122], [s * 0.045, 0.105, 0.11]], 5);
  return k.finish();
}

/** eyes as TWO merged meshes — whites + lid line stay grounded on the
 *  cornea; iris + ink + catchlights live in their own pupil mesh so the
 *  glance moves them a few millimetres without sliding the whites */
function eyesGeo(): BufferGeometry {
  const k = new Kit();
  for (const s of [-1, 1] as const) {
    k.oval(SUPPER.eyeWhite, [s * 0.05, 0, 0.103], [0.033, 0.022, 0.014], [0, s * -0.12, 0]);
    // the dark upper lash line — a curved stroke, never a flat bar
    k.line(SUPPER.ink, 0.004, [
      [s * 0.05 - 0.026, 0.012, 0.112],
      [s * 0.05, 0.02, 0.116],
      [s * 0.05 + 0.026, 0.012, 0.112],
    ], 5);
  }
  const g = k.finish();
  g.translate(0, 0.193, 0);
  return g;
}

function pupilsGeo(): BufferGeometry {
  const k = new Kit();
  for (const s of [-1, 1] as const) {
    k.oval(SUPPER.iris, [s * 0.05, 0, 0.117], [0.012, 0.013, 0.006]);
    k.oval(SUPPER.ink, [s * 0.05, 0, 0.121], [0.005, 0.006, 0.003]);
    k.oval("#fff8ea", [s * 0.054, 0.006, 0.129], [0.0035, 0.0035, 0.002]);
  }
  const g = k.finish();
  g.translate(0, 0.193, 0);
  return g;
}

function browsGeo(role: Role): BufferGeometry {
  const k = new Kit();
  // arched ink brows sweeping ~.026 above the eye line; the commis's worry
  // already reads in the sculpt — inner corner lifted higher on his right
  const lift = role === "commis" ? 0.004 : role === "anwar" ? 0.007 : 0;
  // Petra's brows are strong and level — a line, not a plea; Anwar's are
  // fine and arch high at the inner corner where the worry sits
  const r = role === "petra" ? 0.0085 : role === "anwar" ? 0.0055 : 0.007;
  const innerLift = role === "petra" ? -0.006 : role === "anwar" ? 0.007 : 0;
  for (const s of [-1, 1] as const) {
    const inner = s * 0.018, outer = s * 0.082;
    const y = 0.232 + (s === 1 ? lift : 0);
    k.line(SUPPER.brow, r, [
      [inner, y + 0.004 + innerLift, 0.115],
      [s * 0.05, y + 0.01, 0.118],
      [outer, y - 0.004, 0.1],
    ], 6);
  }
  const g = k.finish();
  g.translate(0, -0.232, 0); // pivot at brow line for worry raise
  return g;
}

function mouthGeo(role: Role): BufferGeometry {
  const k = new Kit();
  const lip = role === "couple" ? SUPPER.lipRed : SUPPER.lip;
  if (role === "commis") {
    // narrow oval grimace — dark interior behind a short ivory tooth band
    k.oval(SUPPER.ink, [0, 0.097, 0.119], [0.024, 0.012, 0.008]);
    k.oval("#efe6d0", [0, 0.101, 0.124], [0.018, 0.004, 0.004]);
    k.line(lip, 0.004, [[-0.026, 0.097, 0.118], [0, 0.091, 0.122], [0.026, 0.097, 0.118]], 5);
  } else if (role === "regular") {
    // a smile under the moustache — the corner strokes do the work
    k.line(lip, 0.0045, [[-0.028, 0.098, 0.12], [0, 0.094, 0.124], [0.028, 0.098, 0.12]], 5);
    k.line(lip, 0.003, [[-0.03, 0.101, 0.118], [-0.036, 0.106, 0.112]], 3);
    k.line(lip, 0.003, [[0.03, 0.101, 0.118], [0.036, 0.106, 0.112]], 3);
  } else if (role === "petra") {
    // set lips — a firm level line, no performative smile on the line
    k.oval(lip, [0, 0.099, 0.121], [0.024, 0.006, 0.005]);
    k.line(lip, 0.003, [[-0.024, 0.099, 0.12], [0, 0.098, 0.123], [0.024, 0.099, 0.12]], 5);
  } else if (role === "anwar") {
    // a tentative mouth — corners held a whisper lower than the centre
    k.oval(lip, [0, 0.1, 0.12], [0.022, 0.007, 0.005]);
    k.line(lip, 0.003, [[-0.022, 0.096, 0.118], [0, 0.1, 0.122], [0.022, 0.096, 0.118]], 5);
  } else {
    k.oval(lip, [0, 0.1, 0.121], [0.026, 0.008, 0.006]);
    k.line(lip, 0.0035, [[-0.028, 0.098, 0.12], [0, 0.093, 0.124], [0.028, 0.098, 0.12]], 5);
  }
  const g = k.finish();
  g.translate(0, 0, -0.017); // seat the mouth back into the jaw, not floating
  return g;
}

interface FaceParts {
  head: BufferGeometry;
  eyes: BufferGeometry;
  pupils: BufferGeometry;
  brows: BufferGeometry;
  mouth: BufferGeometry;
}

function buildFace(role: Role): FaceParts {
  const k = new Kit();
  const skin =
    role === "couple" ? "#b0765a" : role === "petra" ? "#a86a4e" : role === "anwar" ? "#9c6544" : SUPPER.skin;
  // neck — radius .058 from -.045 to .10
  k.cyl(skin === SUPPER.skin ? SUPPER.skinShade : "#96604a", [0, 0.028, 0], 0.058, 0.058, 0.145);
  k.add(skullGeo(role), skin);
  // these arrive already vertex-coloured — add at white so the kit
  // multiply passes their palette straight through instead of blackening
  k.add(noseGeo(role), "#ffffff");
  k.add(earsGeo(role), "#ffffff");
  k.add(hairGeo(role), "#ffffff");
  if (role === "commis") k.add(toqueGeo(), "#ffffff");
  if (role === "regular") {
    k.add(glassesGeo(), "#ffffff");
    k.add(moustacheGeo(), "#ffffff", [0, 0, -0.012]);
  }
  if (role === "anwar") k.add(spectaclesGeo(), "#ffffff");
  return {
    head: k.finish(),
    eyes: eyesGeo(),
    pupils: pupilsGeo(),
    brows: browsGeo(role),
    mouth: mouthGeo(role),
  };
}

/** a quick lid closure every few seconds — phase-offset per role so the
 *  room never blinks in unison */
function blinkAt(t: number, phase: number) {
  const p = (t + phase) % 3.9;
  return p < 0.14 ? Math.sin((p / 0.14) * Math.PI) : 0;
}

/** The movable head: static skull/accessories in one draw, plus eyes,
 *  brows and mouth as three movable merged meshes. look.current drives
 *  the quiet attitude — down nods at the neck, turn yaws it, worry lifts
 *  the arched brows and tightens the mouth. Reduced motion holds neutral. */
const NEUTRAL = { down: 0, turn: 0, worry: 0 };

export function ServiceFace({ role, look }: { role: Role; look: Look }) {
  const parts = useMemo(() => buildFace(role), [role]);
  const reduced = useReducedMotion();
  const nod = useRef<Group>(null);
  const eyes = useRef<Group>(null);
  const pupils = useRef<Group>(null);
  const brows = useRef<Group>(null);
  const mouth = useRef<Group>(null);
  const cur = useRef({ down: 0, turn: 0, worry: 0 });
  const rolePhase =
    role === "commis" ? 0 : role === "regular" ? 1.3 : role === "petra" ? 0.9 : role === "anwar" ? 2.1 : 2.6;
  useFrame((_, dt) => {
    const st = useGame.getState();
    // service pauses hold the face; the optional first bite is a wall-clock
    // vignette, and its companion reaction is allowed to reach the face
    if (st.paused && !(SIGNATURE_SERVICE && st.taste)) return;
    const step = Math.min(dt, 0.05);
    const damp = reduced ? 1 : 1 - Math.exp(-8 * step);
    const l = cur.current;
    const target = reduced && !(SIGNATURE_SERVICE && st.taste) ? NEUTRAL : look.current;
    l.down += (target.down - l.down) * damp;
    l.turn += (target.turn - l.turn) * damp;
    l.worry += (target.worry - l.worry) * damp;
    if (nod.current) {
      nod.current.rotation.x = l.down;
      nod.current.rotation.y = l.turn;
      nod.current.rotation.z = l.worry * 0.04;
    }
    const blink = reduced ? 0 : blinkAt(st.serviceTime, rolePhase);
    if (eyes.current) {
      const s = 1 - 0.85 * blink;
      eyes.current.scale.y = s;
      eyes.current.position.y = 0.193 * (1 - s);
    }
    if (pupils.current) {
      // only the pupils travel on a glance — whites stay on the cornea;
      // the parent eye group already compresses them on a blink
      pupils.current.position.y = -l.down * 0.02;
      pupils.current.position.x = Math.max(-0.009, Math.min(0.009, l.turn * 0.02));
    }
    if (brows.current) {
      // worry lifts the inner corners — the sculpt already favours his
      // right, so a roll reads as asymmetry, not a semaphore
      brows.current.position.y = 0.232 + l.worry * 0.009;
      brows.current.rotation.z = l.worry * -0.06;
    }
    if (mouth.current) {
      mouth.current.scale.set(1 - l.worry * 0.12, 1 - l.worry * 0.25, 1);
      mouth.current.rotation.x = l.worry * 0.1;
    }
  });
  return (
    <group ref={nod} name={`ServiceFace-${role}`} position={[0, 0.02, 0]}>
      <group position={[0, -0.02, 0]}>
        <mesh geometry={parts.head} material={supperSkin()} />
        <group ref={mouth} position={[0, 0.097, 0]}>
          <mesh geometry={parts.mouth} material={supperSkin()} position={[0, -0.097, 0]} />
        </group>
        <group ref={eyes}>
          <mesh geometry={parts.eyes} material={supperSkin()} />
          <group ref={pupils}>
            <mesh geometry={parts.pupils} material={supperSkin()} />
          </group>
        </group>
        <group ref={brows} position={[0, 0.232, 0]}>
          <mesh geometry={parts.brows} material={supperSkin()} />
        </group>
      </group>
    </group>
  );
}

/** The commis's own face in the portal socket — reads the kitchen leg
 *  live (no subscription): he watches the lift and the set-down, looks
 *  ahead on the carry, and the queue at the pass is his worry. */
export default function CommisHead() {
  const look = useRef({ down: 0, turn: 0, worry: 0 });
  useFrame(() => {
    const s = useGame.getState();
    if (s.paused) return;
    const trip = s.delivery.active;
    const ph = trip ? sampleTrip(trip, s.serviceTime).phase : null;
    look.current.down = ph === "lift" || ph === "place" ? 0.26 : ph === "carry" ? 0.035 : 0;
    look.current.turn = ph === "carry" ? -0.14 : 0; // favours the aisle out
    look.current.worry = s.delivery.pending.length ? 1 : trip?.nextStop ? 0.7 : 0;
  });
  return <ServiceFace role="commis" look={look} />;
}

/** Packet J — the brigade's real heads in the portrait sockets (Petra at
 *  station 0, Anwar at station 2). Same socket contract as PortraitHead:
 *  the group is scaled to the .4–.48 m line height. Reads the store live —
 *  Petra darts back to judge on a plate-up and narrows her brows when the
 *  fire wins; Anwar keeps checking his bowl while he works and glances up
 *  tentatively, one brow raised, when a plate actually goes out. */
export function LineHead({ cookId }: { cookId: 0 | 2 }) {
  const look = useRef({ down: 0, turn: 0, worry: 0 });
  useFrame(() => {
    const s = useGame.getState();
    if (s.paused) return;
    const t = s.serviceTime;
    const station = cookId === 0 ? 0 : 2;
    const cook = s.cooks.find((c) => c.station === station);
    const working = s.tickets.some(
      (x) => x.station === station && x.state === "plating",
    );
    const ready = s.tickets.some(
      (x) => x.station === station && x.state === "ready",
    );
    const justServed = s.events.some(
      (e) => e.kind === "plate" && e.verdict === "serve" && t - e.at < 1.4 && t - e.at >= 0,
    );
    if (cookId === 0) {
      look.current.turn = ready ? 0.22 : 0;
      look.current.down = ready ? 0.06 : 0;
      look.current.worry = cook?.burning ? 0.55 : ready ? 0.3 : 0.1;
    } else {
      look.current.down = working ? 0.3 : justServed ? -0.04 : 0.08;
      look.current.turn = justServed ? 0.28 : working ? -0.05 : 0;
      look.current.worry = cook?.burning ? 0.9 : justServed ? 0.5 : 0.35;
    }
  });
  return (
    <group scale={cookId === 0 ? 1.35 : 1.32}>
      <ServiceFace role={cookId === 0 ? "petra" : "anwar"} look={look} />
    </group>
  );
}
