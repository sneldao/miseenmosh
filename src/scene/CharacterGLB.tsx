import { useEffect, useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { useGLTF, useAnimations } from "@react-three/drei";
import { Bone, Group, Mesh, SkinnedMesh } from "three";
import { useGame } from "../game/state";
import { LIVING_PASS } from "./livingPass";
import { useDiningBounds } from "./useDiningBounds";

/** Drop-in for generated rigged models (Rodin / Meshy GLBs).
 *  Plays the first clip found; override `clip` to pick one.
 *  `clip` may change at runtime: the old action fades out while the new
 *  fades in, so state-driven crossfades (walk → serve → idle) are smooth.
 *
 *  `pinRoot` holds the hips' horizontal position at the bind pose. The
 *  generated clips carry root drift that slides the whole body sideways by
 *  up to 0.9 m over a loop (measured with the diagnostics `bounds()` probe:
 *  guest-d reached z = −8.03 against a placed −7.15). In the dining room that
 *  drift pushed seated guests into the waiter's aisle, where the waiter was
 *  seen walking through their tables. Vertical motion is left alone: that is
 *  the pose (seat height), not drift. */
export default function CharacterGLB({
  url,
  clip,
  fade = 0.3,
  pinRoot = false,
  detail,
  ...props
}: { url: string; clip?: string; fade?: number; pinRoot?: boolean; detail?: string } & React.ComponentProps<"group">) {
  const group = useRef<Group>(null);
  const { scene, animations } = useGLTF(url);
  useDiningBounds(scene, detail);
  const { actions, mixer } = useAnimations(animations, group);
  const invalidate = useThree((s) => s.invalidate);
  // skinned bodies at dining distance pop when the bind-pose bounds leave
  // the frustum mid-clip — culling stays off, same as the brigade bodies;
  // living pass restores culling via pose-driven bounds instead
  useEffect(() => {
    scene.traverse((o) => {
      if (LIVING_PASS && (o as SkinnedMesh).isSkinnedMesh) return;
      if ((o as SkinnedMesh).isSkinnedMesh || (o as Mesh).isMesh) o.frustumCulled = false;
    });
  }, [scene]);
  const pin = useMemo(() => {
    if (!pinRoot) return null;
    const found: { hips: Bone | null } = { hips: null };
    scene.traverse((o) => {
      if (!found.hips && (o as Bone).isBone && /hips/i.test(o.name)) found.hips = o as Bone;
    });
    const hips = found.hips;
    return hips ? { hips, x: hips.position.x, z: hips.position.z } : null;
  }, [scene, pinRoot]);
  const current = useRef<string | null>(null);
  useEffect(() => {
    const name = clip ?? animations[0]?.name ?? null;
    const prev = current.current;
    if (name === prev) return;
    if (prev && actions[prev]) actions[prev].fadeOut(fade);
    if (name && actions[name]) actions[name].reset().fadeIn(fade).play();
    current.current = name;
    return () => {
      // only fade out on unmount, not on clip change (the next effect owns it)
      if (name && current.current === name) {
        actions[name]?.fadeOut(0.2);
        current.current = null;
      }
    };
  }, [actions, animations, clip, fade]);
  // a paused service holds the pose: stop the mixer before drei's own
  // update runs (priority -1), resume it the frame the pause lifts
  useFrame(() => {
    mixer.timeScale = useGame.getState().paused ? 0 : 1;
  }, -1);
  // drei's own mixer update subscribes from useAnimations (called above), so
  // this frame callback runs after the clip has written its hips position
  useFrame(() => {
    if (!pin) return;
    if (pin.hips.position.x !== pin.x || pin.hips.position.z !== pin.z) {
      pin.hips.position.x = pin.x;
      pin.hips.position.z = pin.z;
      invalidate();
    }
  });
  return (
    <group ref={group} {...props}>
      <primitive object={scene} />
    </group>
  );
}
