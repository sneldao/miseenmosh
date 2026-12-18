import { useLayoutEffect } from "react";
import { useThree } from "@react-three/fiber";
import type { Camera, Object3D, Scene, SkinnedMesh } from "three";
import { poseBounds } from "./poseBounds";
import { LIVING_PASS } from "./livingPass";

// After animation, IK and matrix propagation, before Three collects draws.
const registries = new WeakMap<Scene, { updates: Set<(camera: Camera) => void>; release: () => void }>();
function registry(scene: Scene) {
  const existing = registries.get(scene);
  if (existing) return existing;
  const previous = scene.onBeforeRender;
  const updates = new Set<(camera: Camera) => void>();
  const before: Scene["onBeforeRender"] = function (...args) {
    previous.apply(scene, args);
    for (const update of updates) update(args[2]);
  };
  scene.onBeforeRender = before;
  const entry = {
    updates,
    release: () => {
      if (updates.size) return;
      if (scene.onBeforeRender === before) scene.onBeforeRender = previous;
      registries.delete(scene);
    },
  };
  registries.set(scene, entry);
  return entry;
}
export function useDiningBounds(root: Object3D, detail?: string) {
  const scene = useThree((s) => s.scene);
  useLayoutEffect(() => {
    if (!LIVING_PASS) return;
    const entry = registry(scene),
      resets: Array<() => void> = [];
    root.traverse((o) => {
      const m = o as SkinnedMesh;
      if (!m.isSkinnedMesh) return;
      const update = poseBounds(m);
      const { boundingBox, boundingSphere, frustumCulled } = m;
      m.frustumCulled = false;
      if (update) entry.updates.add(update);
      if (import.meta.env.VITE_LIVING_PASS === "1" && detail && update) {
        let active = true;
        let release: (() => void) | undefined;
        resets.push(() => {
          active = false;
          release?.();
        });
        void import("./diningDetail")
          .then((module) => (active ? module.diningDetail(m, detail) : undefined))
          .then((lod) => {
            if (!lod) return;
            if (!active) {
              lod.dispose();
              return;
            }
            entry.updates.add(lod.update);
            release = () => {
              entry.updates.delete(lod.update);
              lod.dispose();
            };
          })
          .catch((error) => console.warn("Keeping original diner geometry", error));
      }
      resets.push(() => {
        if (update) entry.updates.delete(update);
        Object.assign(m, { boundingBox, boundingSphere, frustumCulled });
      });
    });
    return () => {
      for (const reset of resets) reset();
      entry.release();
    };
  }, [root, scene, detail]);
}
