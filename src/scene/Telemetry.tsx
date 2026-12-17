import { useEffect, useRef } from "react";
import { useThree } from "@react-three/fiber";
import { Raycaster, Vector2, Vector3, type Camera, type Object3D } from "three";
import { useGame } from "../game/state";

/**
 * Opt-in local diagnostics. Observes the renderer's real render calls; it never
 * steps the game, changes quality, fakes input, reads pixels or skips a frame.
 * App excludes this module from ordinary production builds.
 */
export interface FrameObservation {
  frame: number;
  startedAt: number;
  intervalMs: number;
  submitCpuMs: number;
  calls: number;
  triangles: number;
  geometries: number;
  textures: number;
  phase: string;
  paused: boolean;
  firstPerson: boolean;
  serviceTime: number;
  rail: number;
  cooking: number;
  ready: number;
  held: number;
}

interface LongTaskObservation { startedAt: number; durationMs: number }
interface Capture {
  profile: Record<string, unknown>;
  startedAt: number;
  endedAt: number;
  reason: "frame-target" | "timeout" | "hidden" | "unmounted" | "context-lost" | "renderer-did-not-submit";
  requestedFrames: number;
  longTasksSupported: boolean;
  longTasks: LongTaskObservation[];
  frames: FrameObservation[];
}

interface Diagnostics {
  snapshot: () => unknown;
  profile: () => Record<string, unknown>;
  capture: (frames?: number) => Promise<Capture>;
  /** DIAGNOSTICS BUILDS ONLY — several capture windows with a gap between them, and
   *  every metric reported as a spread rather than a point.
   *
   *  This exists because of a mistake worth engineering against: a single
   *  180-frame window on a shared machine produced a CPU number, that number
   *  went into a devlog as a cause ("eight more useFrame callbacks"), and an
   *  hour later it did not reproduce. One sample is not evidence of anything,
   *  and the fix is an instrument that refuses to hand you one. `unstable`
   *  is true when the windows disagree by more than a millisecond — treat a
   *  figure from an unstable run as a rumour. */
  bench?: (windows?: number, frames?: number) => Promise<{
    windows: number;
    framesPerWindow: number;
    interval: { min: number; median: number; p95: number; max: number };
    cpu: { min: number; median: number; p95: number; max: number };
    calls: { min: number; max: number };
    perWindow: Array<{ mean: number; p95: number; cpuMean: number; calls: number }>;
    /** max window median minus min window median, in ms */
    spreadMs: number;
    unstable: boolean;
    longTasks: number;
    state: { phase: string; firstPerson: boolean; paused: boolean; serviceTime: number } | null;
  }>;
  /** DIAGNOSTICS BUILDS ONLY — steps the store so a person or an agent can stage an
   *  exact state for a screenshot (first person, a ticket mid-plate, a mood)
   *  instead of fishing for it through clicks. Absent from production builds. */
  act?: (patch: Record<string, unknown>) => string[];
  /** DIAGNOSTICS BUILDS ONLY — counts the live scene graph so draw-call work starts
   *  from evidence rather than a guess. Read-only; absent from production. */
  sceneStats?: () => {
    totals: Record<string, number>;
    geometries: Array<{ type: string; count: number; castShadow: number }>;
    materials: { count: number; textured: number };
    shadowCasters: Array<{ type: string; count: number }>;
    clusters: Array<{ at: [number, number]; count: number; types: string[] }>;
  };
  /** DIAGNOSTICS BUILDS ONLY — projects world points through the live camera and
   *  returns CSS-pixel coordinates. This is how "it feels far away" becomes a
   *  number that can be argued with: where a cook's head sits, how many pixels
   *  of floor are bare, what a hand moves by at 7 m. Absent from production
   *  builds, like `act`. */
  probe?: (points: Array<[number, number, number]>) => Array<{
    at: [number, number, number];
    x: number; y: number; depth: number; covered: boolean;
  }>;
  /** DIAGNOSTICS BUILDS ONLY — the live camera's world position and orientation. */
  eye?: () => { x: number; y: number; z: number; look: [number, number, number] } | null;
  /** DIAGNOSTICS BUILDS ONLY — raycasts the live scene at a CSS pixel and reports what
   *  is actually drawn there, nearest first. This is the answer to "is that
   *  figure hidden by the counter or standing in the open?", which no projection
   *  can settle on its own. */
  pick?: (x: number, y: number) => Array<{
    at: string; distance: number; hitAt: [number, number, number]; world: [number, number, number];
  }>;
  /** DIAGNOSTICS BUILDS ONLY — every object in the scene whose world matrix holds a
   *  NaN. Such an object either vanishes or draws garbage, and a NaN breaks
   *  every raycast through it, so it poisons any measurement taken nearby. */
  bad?: () => Array<{ at: string; count: number }>;
  /** DIAGNOSTICS BUILDS ONLY — the first broken node on each NaN branch, with its local
   *  transform, so the writer is identifiable rather than its victims. */
  badRoots?: () => Array<Record<string, unknown>>;
  /** DIAGNOSTICS BUILDS ONLY — world position of a named node (probes key on
   *  named anchors: "DimitriFace", "SpoonTip", "WorkingSauce", "Table-12"). */
  anchor?: (name: string) => [number, number, number] | null;
  /** DIAGNOSTICS BUILDS ONLY — real posed world bounds of every skinned body,
   *  read from the skinning pose rather than the bind box, so a clearance claim
   *  ("the waiter has 0.9 m") is checked against the body that is actually
   *  drawn — coat, arm and tray included. */
  bounds?: () => Array<{
    at: string;
    min: [number, number, number];
    max: [number, number, number];
  }>;
}

declare global {
  interface Window { __miseReadOnly?: Diagnostics }
}

export default function Telemetry() {
  const { gl, camera, size, scene } = useThree();
  // the probe/pick instruments read the current camera, canvas size and scene
  // even though the effect below is keyed on the renderer alone, so a resize or
  // camera swap cannot stale them
  const live = useRef({ camera, size, scene });
  live.current = { camera, size, scene };
  useEffect(() => {
    const context = gl.getContext();
    const debug = context.getExtension("WEBGL_debug_renderer_info");
    const profile = () => ({
      renderer: "WebGLRenderer",
      gpu: debug ? context.getParameter(debug.UNMASKED_RENDERER_WEBGL) : context.getParameter(context.RENDERER),
      userAgent: navigator.userAgent,
      width: gl.domElement.clientWidth,
      height: gl.domElement.clientHeight,
      drawingWidth: gl.domElement.width,
      drawingHeight: gl.domElement.height,
      pixelRatio: gl.getPixelRatio(),
      shadows: gl.shadowMap.enabled,
      visibility: document.visibilityState,
      timeSource: "performance.now around real WebGLRenderer.render",
      intervalMeaning: "interval between renderer submissions; not a GPU completion or display-presentation measurement",
      cpuMeaning: "synchronous renderer submission, including shadow pass; excludes game/React work before render",
      countMeaning: "renderer.info after render, including shadow draws in this Three.js version",
      diagnostics: true,
      buildScript: document.querySelector<HTMLScriptElement>('script[type="module"][src]')?.src ?? null,
    });
    const snapshot = () => {
      const s = useGame.getState();
      // Serialization detaches every returned object from the live Zustand store.
      return JSON.parse(JSON.stringify({
        phase: s.phase, night: s.career.night, serviceTime: s.serviceTime,
        paused: s.paused, openingStep: s.openingStep, firstPerson: s.firstPerson,
        served: s.served, missed: s.misses, sentBack: s.sentBack, smashed: s.smashed,
        selectedTicketId: "selectedTicketId" in s ? s.selectedTicketId : null,
        inspecting: "inspecting" in s ? s.inspecting : false,
        correction: "correction" in s ? s.correction : null,
        recipeHistory: "recipeHistory" in s.career ? s.career.recipeHistory : [],
        lastSauceHelp: "lastSauceHelp" in s.career ? s.career.lastSauceHelp : null,
        tickets: s.tickets.map((t) => ({
          id: t.id, dish: t.dish, table: t.table, station: t.station,
          state: t.state, age: t.age, quality: t.quality, sear: t.sear,
          plateAt: t.plateAt, plateDur: t.plateDur,
          condition: "condition" in t ? t.condition : null,
          recipeFinish: "recipeFinish" in t ? t.recipeFinish : null,
          recipeContributor: "recipeContributor" in t ? t.recipeContributor : null,
        })),
        cooks: s.cooks.map((c) => ({
          name: c.name, station: c.station, morale: c.morale,
          walkedOut: c.walkedOut, burning: c.burning, grudge: c.grudge,
        })),
        events: s.events,
        review: s.review,
        propErrors: window.__propErrors ?? [],
        render: { ...gl.info.render }, memory: { ...gl.info.memory },
      }));
    };
    let active: {
      data: Capture;
      resolve: (capture: Capture) => void;
      timer: ReturnType<typeof setTimeout>;
      observer: PerformanceObserver | null;
    } | null = null;
    const finish = (reason: Capture["reason"]) => {
      if (!active) return;
      const capture = active;
      active = null;
      clearTimeout(capture.timer);
      const endedAt = performance.now();
      for (const task of capture.observer?.takeRecords() ?? []) {
        if (task.startTime >= capture.data.startedAt && task.startTime + task.duration <= endedAt) {
          capture.data.longTasks.push({ startedAt: task.startTime, durationMs: task.duration });
        }
      }
      capture.observer?.disconnect();
      capture.data.reason = reason;
      capture.data.endedAt = endedAt;
      capture.resolve(capture.data);
    };
    let previousStart: number | null = null;
    const originalRender = gl.render;
    const measuredRender = (scene: Object3D, camera: Camera) => {
      const startedAt = performance.now();
      const frameBefore = gl.info.render.frame;
      originalRender.call(gl, scene, camera);
      const submittedAt = performance.now();
      if (gl.info.render.frame === frameBefore) {
        previousStart = null;
        finish("renderer-did-not-submit");
        return;
      }
      const intervalMs = previousStart === null ? 0 : startedAt - previousStart;
      previousStart = startedAt;
      if (!active || intervalMs <= 0) return;
      const s = useGame.getState();
      const counts = { rail: 0, plating: 0, ready: 0, pass: 0, done: 0 };
      for (const ticket of s.tickets) counts[ticket.state]++;
      active.data.frames.push({
        frame: gl.info.render.frame, startedAt, intervalMs,
        submitCpuMs: submittedAt - startedAt,
        calls: gl.info.render.calls, triangles: gl.info.render.triangles,
        geometries: gl.info.memory.geometries, textures: gl.info.memory.textures,
        phase: s.phase, paused: s.paused, firstPerson: s.firstPerson, serviceTime: s.serviceTime,
        rail: counts.rail, cooking: counts.plating, ready: counts.ready, held: counts.pass,
      });
      if (active.data.frames.length >= active.data.requestedFrames) finish("frame-target");
    };
    const api: Diagnostics = Object.freeze({
      snapshot,
      profile,
      // diagnostics-only store hook (absent from ordinary production): the honest way to
      // photograph a state rather than hunting for it with synthetic clicks
      ...(import.meta.env?.DEV || import.meta.env?.VITE_DIAGNOSTICS === "1"
        ? {
            act: (patch: Record<string, unknown>) => {
              const current = useGame.getState() as unknown as Record<string, unknown>;
              const next: Record<string, unknown> = {};
              for (const [key, value] of Object.entries(patch)) {
                const previous = current[key];
                // A staged entity array is a patch, not a replacement: feeding
                // cooks back as the trimmed objects `snapshot()` prints once
                // stripped `walkoutAt`, and a component that read it wrote NaN
                // into six world matrices. Merge per item by index instead.
                if (
                  Array.isArray(value) &&
                  Array.isArray(previous) &&
                  value.every((item) => item !== null && typeof item === "object")
                ) {
                  next[key] = value.map((item, i) => ({ ...(previous[i] as object), ...(item as object) }));
                } else {
                  next[key] = value;
                }
              }
              useGame.setState(next as never);
              return Object.keys(patch);
            },
            sceneStats: () => {
              const { scene } = live.current;
              const totals: Record<string, number> = {
                objects: 0, meshes: 0, skinnedMeshes: 0, instancedMeshes: 0,
                visibleMeshes: 0, castShadow: 0, receiveShadow: 0, lights: 0,
                points: 0, lines: 0, sprites: 0,
              };
              const geo = new Map<string, { type: string; count: number; castShadow: number }>();
              const castType = new Map<string, number>();
              const materials = new Set<string>();
              const textured = new Set<string>();
              const clusters = new Map<string, { at: [number, number]; count: number; types: Map<string, number> }>();
              const world = new Vector3();
              const effectivelyVisible = (node: unknown) => {
                let n = node as { visible?: boolean; parent?: unknown } | null | undefined;
                while (n) {
                  if (n.visible === false) return false;
                  n = n.parent as never;
                }
                return true;
              };
              scene.updateMatrixWorld(true);
              scene.traverse((node) => {
                totals.objects++;
                const n = node as unknown as {
                  isMesh?: boolean; isSkinnedMesh?: boolean; isInstancedMesh?: boolean;
                  isPoints?: boolean; isLine?: boolean; isSprite?: boolean; isLight?: boolean;
                  visible?: boolean; castShadow?: boolean; receiveShadow?: boolean;
                  geometry?: { type?: string; uuid?: string };
                  material?: unknown;
                };
                if (n.isLight) totals.lights++;
                if (n.isPoints) totals.points++;
                if (n.isLine) totals.lines++;
                if (n.isSprite) totals.sprites++;
                if (!n.isMesh) return;
                totals.meshes++;
                if ((node as unknown as { userData?: { staticMerged?: boolean } }).userData?.staticMerged) totals.mergedMeshes = (totals.mergedMeshes ?? 0) + 1;
                if (n.isSkinnedMesh) totals.skinnedMeshes++;
                if (n.isInstancedMesh) totals.instancedMeshes++;
                const shown = effectivelyVisible(node);
                if (shown) totals.visibleMeshes++;
                if (n.castShadow) totals.castShadow++;
                if (n.receiveShadow) totals.receiveShadow++;
                const type = n.geometry?.type ?? "unknown";
                const row = geo.get(type) ?? { type, count: 0, castShadow: 0 };
                row.count++;
                if (n.castShadow) row.castShadow++;
                geo.set(type, row);
                if (n.castShadow) castType.set(type, (castType.get(type) ?? 0) + 1);
                if (shown) {
                  node.getWorldPosition(world);
                  const cx = Math.round(world.x);
                  const cz = Math.round(world.z);
                  const ck = `${cx},${cz}`;
                  const cluster = clusters.get(ck) ?? { at: [cx, cz], count: 0, types: new Map<string, number>() };
                  cluster.count++;
                  cluster.types.set(type, (cluster.types.get(type) ?? 0) + 1);
                  clusters.set(ck, cluster);
                }
                const mats = Array.isArray(n.material) ? n.material : [n.material];
                for (const mat of mats) {
                  const m = mat as { uuid?: string; map?: unknown } | null | undefined;
                  if (!m?.uuid) continue;
                  materials.add(m.uuid);
                  if (m.map) textured.add(m.uuid);
                }
              });
              return {
                totals,
                geometries: [...geo.values()].sort((a, b) => b.count - a.count),
                materials: { count: materials.size, textured: textured.size },
                shadowCasters: [...castType.entries()]
                  .map(([type, count]) => ({ type, count }))
                  .sort((a, b) => b.count - a.count),
                clusters: [...clusters.values()]
                  .map((cluster) => ({
                    at: cluster.at,
                    count: cluster.count,
                    types: [...cluster.types.entries()].sort((a, b) => b[1] - a[1]).slice(0, 4).map(([type]) => type),
                  }))
                  .sort((a, b) => b.count - a.count)
                  .slice(0, 20),
              };
            },
            probe: (points: Array<[number, number, number]>) => {
              const { camera: cam } = live.current;
              cam.updateMatrixWorld();
              const v = new Vector3();
              return points.map((p) => {
                v.set(p[0], p[1], p[2]).project(cam);
                const depth = -v.z;
                return {
                  at: p,
                  x: Math.round(((v.x + 1) / 2) * gl.domElement.clientWidth),
                  y: Math.round(((1 - v.y) / 2) * gl.domElement.clientHeight),
                  depth: Math.round(depth * 100) / 100,
                  // behind the camera or outside the frustum: not visible
                  covered: !(v.x > -1 && v.x < 1 && v.y > -1 && v.y < 1 && v.z < 1),
                };
              });
            },
            eye: () => {
              const { camera: cam } = live.current;
              const d = new Vector3();
              cam.getWorldDirection(d);
              return {
                x: Math.round(cam.position.x * 100) / 100,
                y: Math.round(cam.position.y * 100) / 100,
                z: Math.round(cam.position.z * 100) / 100,
                look: [+d.x.toFixed(3), +d.y.toFixed(3), +d.z.toFixed(3)] as [number, number, number],
              };
            },
            bad: () => {
              const { scene } = live.current;
              const found = new Map<string, number>();
              scene.updateMatrixWorld(true);
              scene.traverse((node) => {
                const m = node.matrixWorld.elements;
                if (m.some((v) => !Number.isFinite(v))) {
                  const parts: string[] = [];
                  let n: Object3D | null = node;
                  while (n && parts.length < 6) {
                    parts.unshift(n.name || n.type);
                    n = n.parent;
                  }
                  const key = `${parts.join("/")} (${(node as unknown as { geometry?: { type?: string } }).geometry?.type ?? "-"})`;
                  found.set(key, (found.get(key) ?? 0) + 1);
                }
              });
              return [...found.entries()].map(([at, count]) => ({ at, count }));
            },
            /** DIAGNOSTICS BUILDS ONLY — the first node on each broken branch, with its
             *  own local transform, so a NaN is traced to the writer, not the
             *  six meshes it spreads to. */
            badRoots: () => {
              const { scene } = live.current;
              scene.updateMatrixWorld(true);
              const rows: Array<Record<string, unknown>> = [];
              scene.traverse((node) => {
                const m = node.matrixWorld.elements;
                const bad = m.some((v) => !Number.isFinite(v));
                if (!bad) return;
                const pm = node.parent?.matrixWorld.elements;
                const parentBad = !!pm && pm.some((v) => !Number.isFinite(v));
                if (parentBad) return; // only the first broken node on the branch
                const parts: string[] = [];
                let n: Object3D | null = node;
                while (n) { parts.unshift(n.name || n.type); n = n.parent; }
                rows.push({
                  path: parts.join("/"),
                  geo: (node as unknown as { geometry?: { type?: string } }).geometry?.type ?? "-",
                  pos: node.position.toArray().map((v) => +v.toFixed(3)),
                  rot: [node.rotation.x, node.rotation.y, node.rotation.z].map((v) => +v.toFixed(3)),
                  scale: node.scale.toArray().map((v) => +v.toFixed(3)),
                });
              });
              return rows;
            },
            anchor: (name: string) =>
              live.current.scene
                .getObjectByName(name)
                ?.getWorldPosition(new Vector3())
                .toArray() ?? null,
            bounds: () => {
              const { scene } = live.current;
              scene.updateMatrixWorld(true);
              const round = (v: number) => Math.round(v * 100) / 100;
              const rows: Array<{ at: string; min: [number, number, number]; max: [number, number, number] }> = [];
              scene.traverse((node) => {
                const m = node as unknown as {
                  isSkinnedMesh?: boolean;
                  boundingBox?: { min: Vector3; max: Vector3; clone: () => { applyMatrix4: (m: unknown) => unknown; min: Vector3; max: Vector3 } };
                  geometry?: { boundingBox?: unknown };
                  computeBoundingBox?: () => void;
                  matrixWorld: unknown;
                };
                if (!m.isSkinnedMesh) return;
                // skinned pose, not the bind box: the drawn body
                m.computeBoundingBox?.();
                const box = m.boundingBox;
                if (!box) return;
                const world = box.clone();
                (world as { applyMatrix4: (mm: unknown) => void }).applyMatrix4(m.matrixWorld);
                const parts: string[] = [];
                let n: Object3D | null = node;
                while (n && parts.length < 4) { parts.unshift(n.name || n.type); n = n.parent; }
                rows.push({
                  at: parts.join("/"),
                  min: [round(world.min.x), round(world.min.y), round(world.min.z)],
                  max: [round(world.max.x), round(world.max.y), round(world.max.z)],
                });
              });
              return rows;
            },
            pick: (x: number, y: number) => {
              const { camera: cam, scene } = live.current;
              const el = gl.domElement;
              const ray = new Raycaster();
              const ndc = new Vector2(
                (x / el.clientWidth) * 2 - 1,
                -((y / el.clientHeight) * 2 - 1),
              );
              cam.updateMatrixWorld();
              ray.setFromCamera(ndc, cam);
              // a hit only counts when the mesh is genuinely drawn: any hidden
              // ancestor, a material marked invisible, a transparent surface
              // under 10% opacity, or a zero-opacity hitbox proxy are all
              // things the probe should see through, not report as occluders
              const drawn = (o: Object3D) => {
                for (let n: Object3D | null = o; n; n = n.parent) {
                  if (!n.visible) return false;
                }
                const mats = (o as unknown as { material?: unknown }).material;
                const list = Array.isArray(mats) ? mats : mats ? [mats] : [];
                for (const m of list) {
                  const mm = m as {
                    visible?: boolean;
                    transparent?: boolean;
                    opacity?: number;
                  };
                  if (mm.visible === false) return false;
                  if ((mm.transparent ?? false) && (mm.opacity ?? 1) < 0.1)
                    return false;
                  if (!mm.transparent && (mm.opacity ?? 1) < 0.1) return false;
                }
                return true;
              };
              return ray
                .intersectObjects(scene.children, true)
                .filter((hit) => drawn(hit.object))
                .slice(0, 6)
                .map((hit) => {
                  const parts: string[] = [];
                  let node: Object3D | null = hit.object;
                  while (node && parts.length < 8) {
                    // keep geometry type on the leaves, container type above, so
                    // an unnamed mesh is at least identifiable as one
                    parts.unshift(
                      node.name ||
                        (node === hit.object ? `${node.type}:${(node as unknown as { geometry?: { type?: string } }).geometry?.type ?? "?"}` : node.type),
                    );
                    node = node.parent;
                  }
                  const w = hit.object.getWorldPosition(new Vector3());
                  return {
                    at: parts.join("/"),
                    distance: Math.round(hit.distance * 100) / 100,
                    // where the ray actually touched it — an object's origin
                    // says nothing about which pixel it covers
                    hitAt: [+hit.point.x.toFixed(2), +hit.point.y.toFixed(2), +hit.point.z.toFixed(2)] as [number, number, number],
                    world: [+w.x.toFixed(2), +w.y.toFixed(2), +w.z.toFixed(2)] as [number, number, number],
                  };
                });
            },
          }
        : {}),
      capture: (frames = 1200) => {
        if (active) return Promise.reject(new Error("A capture is already running."));
        if (!Number.isInteger(frames) || frames < 2 || frames > 3600) {
          return Promise.reject(new Error("Request 2–3600 rendered frames."));
        }
        if (document.hidden) return Promise.reject(new Error("Bring the game to the foreground before measuring."));
        if (context.isContextLost()) return Promise.reject(new Error("The WebGL context is lost."));
        return new Promise<Capture>((resolve) => {
          const startedAt = performance.now();
          const data: Capture = {
            profile: profile(), startedAt, endedAt: startedAt, reason: "timeout",
            requestedFrames: frames, longTasksSupported: false, longTasks: [], frames: [],
          };
          let observer: PerformanceObserver | null = null;
          if (typeof PerformanceObserver !== "undefined" && PerformanceObserver.supportedEntryTypes.includes("longtask")) {
            observer = new PerformanceObserver((list) => {
              for (const task of list.getEntries()) {
                if (task.startTime >= startedAt) data.longTasks.push({ startedAt: task.startTime, durationMs: task.duration });
              }
            });
            observer.observe({ entryTypes: ["longtask"] });
            data.longTasksSupported = true;
          }
          // A stalled/slow run returns its partial evidence and an explicit failure reason.
          active = {
            data, resolve, observer,
            timer: setTimeout(() => finish("timeout"), Math.max(10000, Math.min(120000, frames * 100))),
          };
          previousStart = null; // exclude the boundary interval before sampling began
        });
      },
      bench: async (windows = 3, frames = 90) => {
        const runs: Capture[] = [];
        for (let i = 0; i < windows; i++) {
          runs.push(await api.capture(frames));
          // a gap, so the windows are not adjacent samples of the same warm-up
          if (i < windows - 1) await new Promise((r) => setTimeout(r, 320));
        }
        const q = (a: number[], f: number) => (a.length ? a[Math.min(a.length - 1, Math.floor(a.length * f))] : 0);
        const median = (a: number[]) => (a.length ? a[Math.floor(a.length / 2)] : 0);
        const mean = (a: number[]) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0);
        const summarise = (a: number[]) => {
          const sorted = [...a].sort((x, y) => x - y);
          return {
            min: Math.round(sorted[0] * 100) / 100,
            median: Math.round(median(sorted) * 100) / 100,
            p95: Math.round(q(sorted, 0.95) * 100) / 100,
            max: Math.round(sorted[sorted.length - 1] * 100) / 100,
          };
        };
        const intervals = runs.flatMap((r) => r.frames.map((f) => f.intervalMs));
        const cpus = runs.flatMap((r) => r.frames.map((f) => f.submitCpuMs));
        const calls = runs.flatMap((r) => r.frames.map((f) => f.calls));
        const perWindow = runs.map((r) => {
          const iv = r.frames.map((f) => f.intervalMs).sort((a, b) => a - b);
          return {
            mean: Math.round(mean(iv) * 100) / 100,
            p95: Math.round(q(iv, 0.95) * 100) / 100,
            cpuMean: Math.round(mean(r.frames.map((f) => f.submitCpuMs)) * 100) / 100,
            calls: calls.length ? r.frames[r.frames.length - 1].calls : 0,
          };
        });
        const means = perWindow.map((w) => w.mean);
        const spreadMs = Math.round((Math.max(...means) - Math.min(...means)) * 100) / 100;
        const last = runs[runs.length - 1].frames;
        const tail = last[last.length - 1];
        return {
          windows: runs.length,
          framesPerWindow: frames,
          interval: summarise(intervals),
          cpu: summarise(cpus),
          calls: { min: Math.min(...calls), max: Math.max(...calls) },
          perWindow,
          spreadMs,
          // the guard that would have caught the claim this instrument was
          // built for: windows that disagree by more than a millisecond
          unstable: spreadMs > 1,
          longTasks: runs.reduce((n, r) => n + r.longTasks.length, 0),
          state: tail
            ? {
                phase: String(tail.phase),
                firstPerson: Boolean(tail.firstPerson),
                paused: Boolean(tail.paused),
                serviceTime: Math.round(Number(tail.serviceTime) * 10) / 10,
              }
            : null,
        };
      },
    });
    const visibility = () => { if (document.hidden) finish("hidden"); };
    const contextLost = () => finish("context-lost");
    gl.render = measuredRender;
    window.__miseReadOnly = api;
    // diagnostics builds can benchmark the same artifact they ship: the game
    // only loads this module when dev mode or VITE_DIAGNOSTICS explicitly asks
    const params = new URLSearchParams(location.search);
    const timers: Array<ReturnType<typeof setTimeout>> = [];
    if (params.get("stats")) {
      const delay = Number(params.get("stats")) || 6;
      timers.push(setTimeout(() => {
        console.log("[sceneStats]", JSON.stringify(api.sceneStats?.() ?? null));
      }, delay * 1000));
    }
    if (params.get("bench")) {
      const delay = Number(params.get("bench")) || 3;
      timers.push(setTimeout(() => {
        api.bench?.(3, 120).then((r) => console.log("[bench]", JSON.stringify(r)));
      }, delay * 1000));
    }
    document.addEventListener("visibilitychange", visibility);
    gl.domElement.addEventListener("webglcontextlost", contextLost);
    return () => {
      finish("unmounted");
      for (const timer of timers) clearTimeout(timer);
      if (gl.render === measuredRender) gl.render = originalRender;
      if (window.__miseReadOnly === api) delete window.__miseReadOnly;
      document.removeEventListener("visibilitychange", visibility);
      gl.domElement.removeEventListener("webglcontextlost", contextLost);
    };
  }, [gl]);
  return null;
}
