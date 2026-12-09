// Retarget a kimodo BVH (Motion Swift) onto a cook's mixamorig rig.
// The BVH rests in a zero-rotation T-pose (Offsets only), i.e. every source
// rest world quaternion is identity, so the world-delta transfer from
// retarget-motion.mjs reduces to: tgtWorldQ(t) = srcWorldQ(t) * tgtRestQ,
// baked to local quaternions at the BVH frame rate. Hips also get a scaled
// position delta track (delta from frame 0, scaled by standing hip height).
// Usage: node retarget-bvh.mjs <cook.glb> <clip.bvh> <ClipName> <out.json>
import { readFileSync, writeFileSync } from "node:fs";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js";
import {
  AnimationClip, Quaternion, Vector3,
  QuaternionKeyframeTrack, VectorKeyframeTrack,
} from "three";

globalThis.self = globalThis;
globalThis.document = { createElementNS: () => new Proxy({}, { get: () => () => {}, set: () => true }) };
globalThis.window = globalThis;

const [glbPath, bvhPath, clipName, outPath] = process.argv.slice(2);
if (!glbPath || !bvhPath || !clipName || !outPath)
  throw new Error("usage: retarget-bvh.mjs <glb> <bvh> <ClipName> <out.json>");

const NAMES = {
  Hips: "mixamorigHips",
  Spine1: "mixamorigSpine",
  Spine2: "mixamorigSpine1",
  Chest: "mixamorigSpine2",
  Neck2: "mixamorigNeck",
  Head: "mixamorigHead",
  LeftShoulder: "mixamorigLeftShoulder",
  LeftArm: "mixamorigLeftArm",
  LeftForeArm: "mixamorigLeftForeArm",
  LeftHand: "mixamorigLeftHand",
  RightShoulder: "mixamorigRightShoulder",
  RightArm: "mixamorigRightArm",
  RightForeArm: "mixamorigRightForeArm",
  RightHand: "mixamorigRightHand",
  LeftLeg: "mixamorigLeftUpLeg",
  LeftShin: "mixamorigLeftLeg",
  LeftFoot: "mixamorigLeftFoot",
  LeftToeBase: "mixamorigLeftToeBase",
  RightLeg: "mixamorigRightUpLeg",
  RightShin: "mixamorigRightLeg",
  RightFoot: "mixamorigRightFoot",
  RightToeBase: "mixamorigRightToeBase",
};
for (const [side, m] of [["Left", "Left"], ["Right", "Right"]])
  for (const f of ["Thumb", "Index", "Middle", "Ring", "Pinky"])
    for (let n = 1; n <= 3; n++)
      NAMES[`${side}Hand${f}${n}`] = `mixamorig${m}Hand${f}${n}`;

function stripGlb(path) {
  const buf = readFileSync(path);
  let off = 12, json = null, bin = null;
  while (off < buf.length) {
    const len = buf.readUInt32LE(off), type = buf.readUInt32LE(off + 4);
    const body = buf.subarray(off + 8, off + 8 + len);
    if (type === 0x4e4f534a) json = body; else if (type === 0x004e4942) bin = body;
    off += 8 + len + ((4 - (len % 4)) % 4);
  }
  const g = JSON.parse(new TextDecoder().decode(json));
  delete g.images; delete g.textures; delete g.samplers;
  for (const m of g.materials ?? []) { delete m.pbrMetallicRoughness; delete m.normalTexture; delete m.occlusionTexture; delete m.emissiveTexture; }
  const j = new TextEncoder().encode(JSON.stringify(g));
  const jpad = new Uint8Array(j.length + ((4 - (j.length % 4)) % 4)); jpad.set(j); jpad.fill(0x20, j.length);
  const bpad = new Uint8Array(bin.length + ((4 - (bin.length % 4)) % 4)); bpad.set(bin);
  const out = new ArrayBuffer(12 + 8 + jpad.length + 8 + bpad.length);
  const dv = new DataView(out);
  dv.setUint32(0, 0x46546c67, true); dv.setUint32(4, 2, true); dv.setUint32(8, out.byteLength, true);
  dv.setUint32(12, jpad.length, true); dv.setUint32(16, 0x4e4f534a, true);
  new Uint8Array(out).set(jpad, 20);
  dv.setUint32(20 + jpad.length, bpad.length, true); dv.setUint32(24 + jpad.length, 0x004e4942, true);
  new Uint8Array(out).set(bpad, 28 + jpad.length);
  return out;
}

// --- BVH parse: joints in file order (parents before children), channels
function parseBvh(text) {
  const lines = text.split(/\r?\n/);
  const joints = [];
  const stack = [];
  let root = null;
  let chIndex = 0;
  for (const raw of lines) {
    const line = raw.trim();
    if (line.startsWith("ROOT") || line.startsWith("JOINT")) {
      const node = { name: line.split(/\s+/)[1], offset: [0, 0, 0], channels: [], chStart: 0, parent: null };
      if (stack.length) { node.parent = stack[stack.length - 1]; } else root = node;
      stack.push(node);
      joints.push(node);
    } else if (line === "}") {
      stack.pop();
    } else if (line.startsWith("OFFSET")) {
      const [, x, y, z] = line.split(/\s+/);
      stack[stack.length - 1].offset = [Number(x), Number(y), Number(z)];
    } else if (line.startsWith("CHANNELS")) {
      const parts = line.split(/\s+/);
      const n = Number(parts[1]);
      const node = stack[stack.length - 1];
      node.channels = parts.slice(2, 2 + n);
      if (node.channels.length !== n) throw new Error(`CHANNELS parse: ${line}`);
    } else if (line.startsWith("MOTION")) break;
    else if (line.startsWith("End Site")) { /* none in kimodo exports */ }
  }
  // channel offsets within a frame: file order, joints in declaration order
  let acc = 0;
  for (const j of joints) { j.chStart = acc; acc += j.channels.length; }
  return { joints, root, channelsPerFrame: acc };
}

const bvhText = readFileSync(bvhPath, "utf8");
const { joints, channelsPerFrame } = parseBvh(bvhText);
const m = bvhText.match(/Frames:\s*(\d+)\s*\nFrame Time:\s*([0-9.eE+-]+)/);
if (!m) throw new Error("MOTION header not found");
const frameCount = Number(m[1]);
const frameTime = Number(m[2]);
const motionLine = bvhText.slice(bvhText.indexOf("MOTION"));
const nums = motionLine.slice(motionLine.indexOf("\n", motionLine.indexOf("Frame Time")) + 1)
  .trim().split(/\s+/).map(Number);
if (nums.length < frameCount * channelsPerFrame)
  throw new Error(`motion data short: ${nums.length} < ${frameCount * channelsPerFrame}`);

// --- target rig: rest = the GLB's authored node TRS (T-pose). NOT
// skeleton.pose(): the meshopt runtime variants carry stale inverse-bind
// matrices (hips bind ~0.23) that do not match the authored rest the
// animation clips are written against.
const gltf = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(stripGlb(glbPath), "");
gltf.scene.updateMatrixWorld(true);
const tgtBones = {};
gltf.scene.traverse(o => { if (o.isBone) tgtBones[o.name] = o; });
const tgtRestQ = {}, tgtRestLocalQ = {}, tgtRestLocalP = {};
for (const n in tgtBones) {
  tgtRestQ[n] = tgtBones[n].getWorldQuaternion(new Quaternion());
  tgtRestLocalQ[n] = tgtBones[n].quaternion.clone();
  tgtRestLocalP[n] = tgtBones[n].position.clone();
}
const restHipWorld = tgtBones.mixamorigHips.getWorldPosition(new Vector3());

// --- source world quats + hips world pos per frame (rest = identity)
const AXIS_X = new Vector3(1, 0, 0), AXIS_Y = new Vector3(0, 1, 0), AXIS_Z = new Vector3(0, 0, 1);
const DEG = Math.PI / 180;
const IDENT_Q = new Quaternion();
const ZERO_V = new Vector3();
const srcQ = new Map(); // joint -> Quaternion[frameCount]
const hipP = new Float32Array(frameCount * 3);
const qx = new Quaternion(), qy = new Quaternion(), qz = new Quaternion();
const acc = new Quaternion(), wq = new Quaternion(), pc = new Vector3(), off = new Vector3(), wp = new Vector3();
const hipJoint = joints.find(j => j.name === "Hips");
for (let f = 0; f < frameCount; f++) {
  const base = f * channelsPerFrame;
  const worldQ = new Map(), worldP = new Map();
  for (const j of joints) {
    acc.identity();
    off.set(j.offset[0], j.offset[1], j.offset[2]);
    for (let c = 0; c < j.channels.length; c++) {
      const ch = j.channels[c], v = nums[base + j.chStart + c];
      if (ch === "Xrotation") acc.multiply(qx.setFromAxisAngle(AXIS_X, v * DEG));
      else if (ch === "Yrotation") acc.multiply(qy.setFromAxisAngle(AXIS_Y, v * DEG));
      else if (ch === "Zrotation") acc.multiply(qz.setFromAxisAngle(AXIS_Z, v * DEG));
      // BVH translation channels replace the OFFSET for that axis (three's
      // BVHLoader does the same); only pure-rotation joints keep the offset
      else if (ch === "Xposition") off.x = v;
      else if (ch === "Yposition") off.y = v;
      else if (ch === "Zposition") off.z = v;
    }
    const pq = j.parent ? worldQ.get(j.parent) : null;
    const pp = j.parent ? worldP.get(j.parent) : null;
    wq.copy(pq ?? IDENT_Q).multiply(acc);
    wp.copy(pp ?? ZERO_V).add(pc.copy(off).applyQuaternion(pq ?? IDENT_Q));
    worldQ.set(j, wq.clone());
    worldP.set(j, wp.clone());
    if (!srcQ.has(j)) srcQ.set(j, []);
    srcQ.get(j)[f] = wq.clone();
  }
  const hp = worldP.get(hipJoint);
  hipP[f * 3] = hp.x; hipP[f * 3 + 1] = hp.y; hipP[f * 3 + 2] = hp.z;
}

const hipPosScale = restHipWorld.y / hipP[1]; // standing hip height ratio (cm -> rig)

// --- bake: pose target top-down each frame so parent worlds are current
const mapped = Object.entries(NAMES).filter(([s, t]) => tgtBones[t] && srcQ.has(joints.find(j => j.name === s)));
const byName = Object.fromEntries(joints.map(j => [j.name, j]));
const mappedJoints = mapped.map(([s, t]) => [byName[s], t]);
const boneDepth = n => { let d = 0, b = tgtBones[n]; while (b.parent?.isBone) { d++; b = b.parent; } return d; };
const order = mappedJoints.slice().sort((a, b) => boneDepth(a[1]) - boneDepth(b[1]));

const times = new Float32Array(frameCount);
const quatValues = new Map(order.map(([, t]) => [t, new Float32Array(frameCount * 4)]));
const hipPos = new Float32Array(frameCount * 3);
const lq = new Quaternion(), wq2 = new Quaternion(), dq = new Quaternion();

for (let f = 0; f < frameCount; f++) {
  times[f] = f * frameTime;
  for (const n in tgtBones) { tgtBones[n].quaternion.copy(tgtRestLocalQ[n]); tgtBones[n].position.copy(tgtRestLocalP[n]); }
  gltf.scene.updateMatrixWorld(true);
  for (const [sj, tn] of order) {
    const bone = tgtBones[tn];
    dq.copy(srcQ.get(sj)[f]);          // world delta (src rest = identity)
    wq2.copy(dq).multiply(tgtRestQ[tn]);
    bone.parent.getWorldQuaternion(lq).invert().multiply(wq2);
    bone.quaternion.copy(lq);
    bone.updateMatrixWorld(true);
    lq.toArray(quatValues.get(tn), f * 4);
  }
  const hp = tgtRestLocalP.mixamorigHips;
  hipPos[f * 3] = hp.x + (hipP[f * 3] - hipP[0]) * hipPosScale;
  hipPos[f * 3 + 1] = hp.y + (hipP[f * 3 + 1] - hipP[1]) * hipPosScale;
  hipPos[f * 3 + 2] = hp.z + (hipP[f * 3 + 2] - hipP[2]) * hipPosScale;
}

const tracks = [];
for (const [, tn] of order) tracks.push(new QuaternionKeyframeTrack(`${tn}.quaternion`, times, quatValues.get(tn)));
tracks.push(new VectorKeyframeTrack("mixamorigHips.position", times, hipPos));
const duration = frameCount * frameTime;
const out = new AnimationClip(clipName, duration, tracks);
writeFileSync(outPath, JSON.stringify(AnimationClip.toJSON(out)));
console.log(`${clipName}: ${duration.toFixed(2)}s, ${frameCount} frames @${(1 / frameTime).toFixed(2)}fps, ${tracks.length} tracks (${order.length} bones mapped) -> ${outPath}`);
