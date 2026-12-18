/** Packet J — the optional first-bite preview's physical plate. This is
 *  presentation-only: it is built from the immutable TasteOffer recorded
 *  when the plate was dispatched, never from lastDelivery, never written
 *  back into delivery state, and it disappears when the preview closes. */
import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { CanvasTexture, MathUtils } from "three";
import type { Group } from "three";
import { useGame } from "../game/state";
import { PETROL, useReducedMotion } from "./artDirection";
import { SIGNATURE_SERVICE } from "./livingPass";
import { tableTop } from "./restaurantLayout";
import { TicketMark } from "./CommisRunner";
import FoodModel from "./FoodModel";


function steamSpriteTexture() {
  const c = document.createElement("canvas");
  c.width = 64;
  c.height = 64;
  const ctx = c.getContext("2d")!;
  const g = ctx.createRadialGradient(32, 32, 2, 32, 32, 30);
  g.addColorStop(0, "rgba(255,244,220,.55)");
  g.addColorStop(0.45, "rgba(255,244,220,.22)");
  g.addColorStop(1, "rgba(255,244,220,0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  return new CanvasTexture(c);
}

export default function SignatureBitePlate() {
  const taste = useGame((s) => s.taste);
  const reduced = useReducedMotion();
  const steamTex = useMemo(() => steamSpriteTexture(), []);
  useEffect(() => () => steamTex.dispose(), [steamTex]);
  const root = useRef<Group>(null);
  const steam = useRef<Group>(null);
  const baseY = useRef(0);

  useFrame(({ clock }) => {
    const g = root.current;
    if (!g || !taste) return;
    const elapsed = Math.max(0, (performance.now() - taste.startedAt) / 1000);
    const settle = reduced ? 1 : MathUtils.smoothstep(elapsed, 0, 0.42);
    // a small presentation settle, not a second delivery: the real tray
    // remains wherever service left it
    g.position.y = baseY.current + (1 - settle) * 0.13;
    g.rotation.z = (1 - settle) * 0.035;
    if (steam.current) {
      steam.current.children.forEach((m, i) => {
        if (reduced) {
          m.position.y = 0.1 + i * 0.035;
          return;
        }
        const p = (clock.elapsedTime * 0.32 + i * 0.33) % 1;
        m.position.y = 0.08 + p * 0.17;
        m.position.x = (i - 1) * 0.026 + Math.sin(clock.elapsedTime * 1.1 + i) * 0.008 * p;
        m.scale.set(0.025 + p * 0.022, 0.07 + p * 0.075, 1);
      });
    }
  });

  if (!SIGNATURE_SERVICE || !taste || taste.guestId < 0) return null;
  const guest = useGame
    .getState()
    .guests.find((g) => g.id === taste.guestId && g.table === taste.table);
  if (!guest) return null;
  const idx = guest.table - 10;
  if (idx < 0 || idx > 4) return null;
  const top = tableTop(idx);
  // DiningRoom itself is mounted at y +0.26; this component lives inside it
  const y = top[1] - 0.26;
  baseY.current = y;

  return (
    <group
      key={taste.ticketId}
      ref={root}
      position={[top[0], y, top[2]]}
      name={`PreviewTable-${taste.ticketId}`}
    >
      <mesh castShadow receiveShadow>
        <cylinderGeometry args={[0.13, 0.11, 0.014, 24]} />
        <meshStandardMaterial color="#f2ead6" roughness={0.55} />
      </mesh>
      <mesh position={[0, 0.008, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.105, 0.118, 24]} />
        <meshStandardMaterial color={PETROL} metalness={0.3} roughness={0.5} />
      </mesh>
      <TicketMark ticketId={taste.ticketId} radius={0.095} />
      <group name={`PreviewPlate-${taste.ticketId}`} position={[0, 0.014, 0]}>
        <FoodModel
          dish={taste.dish}
          quality={taste.quality}
          condition={taste.condition}
          finish={taste.recipeFinish as "classic" | "herb" | undefined}
          scale={0.27}
        />
      </group>
      {taste.condition.temperature === "hot" && (
        <group ref={steam} position={[0.018, 0.035, -0.01]}>
          {[0, 1, 2].map((i) => (
            <sprite key={i} position={[(i - 1) * 0.026, 0.1 + i * 0.035, 0]} scale={[0.03, 0.08, 1]}>
              <spriteMaterial map={steamTex} transparent opacity={0.2} depthWrite={false} />
            </sprite>
          ))}
        </group>
      )}
      {/* a low candle-warm lift over this cover only — the plate is the
          subject, the room keeps its own lighting state */}
      <pointLight position={[0.12, 0.42, 0.18]} color="#ffc58f" intensity={1.7} distance={1.35} />
    </group>
  );
}
