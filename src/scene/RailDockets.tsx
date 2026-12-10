import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import {
  CanvasTexture,
  Color,
  DoubleSide,
  Group,
  Mesh,
  MeshBasicMaterial,
  SRGBColorSpace,
} from "three";
import { MAX_LIVE_DOCKETS, useGame, useGameEq, type Ticket } from "../game/state";
import { ticketRailSig, sameTickets } from "../game/ticketSig";
import { PASS_Z } from "./artDirection";
import { stubFrame, wrap } from "./docketPaper";
import { digitTexture, docketTexture, releaseDocketTexture } from "./docketTexture";
import {
  CARD_CENTRE,
  CARD_H,
  CARD_W,
  docketDigitPlacement,
} from "./docketLayout";

/**
 * Phase 2 — the rail is a rail.
 *
 * Dockets are physical cards hanging above the pass: table number, dish,
 * station stripe, hotkey digit, and an age bar that fills as the ticket
 * dies. They are the click target in first person (centre raycast), so
 * the DOM rail can retire once the pointer is locked.
 */
// pitch, not card width: nine cards have to fit the bar, and the hold reaches
// nine by night 6. Cards hang close together like paper on a real rail.
const SLOT = 0.34;
const HANG_Y = 1.70;
// Compact rail, left of the held plate. The row is laid out from slot 0, so a
// short rail used to hang at the bar's far-left end: with three cards that put
// them at x -2.66…-1.98, i.e. 51–55° off the gaze — outside the 16:9 half-frame
// (~49°) and under the status panel (its edge sits at ~32°) — so the teaching
// hint pointed at cards the player could not see without turning. The row now
// centres on the live count (see RailDockets below) around -0.55 m: three
// cards span -0.89…-0.21, ~26°…6° left of the reticle — clear of the panel,
// in the frame at rest, and a short turn centres any of them by aiming.
const RAIL_X = -0.55;
const HANG_Z = PASS_Z; // the rail hangs over the pass, so it rides the pass

/** One soft stain texture, shared by every docket. */
let stainTex: CanvasTexture | null = null;
function useStain() {
  return useMemo(() => {
    if (stainTex) return stainTex;
    const c = document.createElement("canvas");
    c.width = c.height = 128;
    const g = c.getContext("2d")!;
    const grad = g.createRadialGradient(64, 58, 6, 64, 58, 62);
    grad.addColorStop(0, "rgba(112, 66, 26, 0.72)");
    grad.addColorStop(0.55, "rgba(126, 79, 34, 0.34)");
    grad.addColorStop(1, "rgba(126, 79, 34, 0)");
    g.fillStyle = grad;
    g.fillRect(0, 0, 128, 128);
    stainTex = new CanvasTexture(c);
    stainTex.colorSpace = SRGBColorSpace;
    return stainTex;
  }, []);
}

/**
 * The digit box, as a plane a hair in front of the paper. Keys are positional,
 * so serving the front docket changes every remaining card's digit; keeping it
 * off the paper is what stops a serve from re-rasterising nine 240×330 cards.
 */
function DocketDigit({ hotkey }: { hotkey: number }) {
  const { position, size } = docketDigitPlacement();
  return (
    <mesh position={position} renderOrder={1}>
      <planeGeometry args={size} />
      <meshBasicMaterial
        map={digitTexture(hotkey)}
        toneMapped={false}
        transparent
      />
    </mesh>
  );
}

function Docket({ t, hotkey }: { t: Ticket; hotkey: number }) {
  const stain = useStain();
  const swing = useRef<Group>(null);
  const card = useRef<Mesh>(null);
  const ageBar = useRef<Mesh>(null);
  const stainMesh = useRef<Mesh>(null);

  // the paper is shared and the canvas is recycled; the ink is per ticket, and
  // the positional digit is a separate overlay, so a serve never repaints a card
  const tex = useMemo(
    () => docketTexture(t),
    [t.id, t.dish, t.table, t.station, t.beat, t.course]
  );
  useEffect(() => () => releaseDocketTexture(tex), [tex]);

  const tint = useMemo(() => new Color("#ffffff"), []);

  useFrame(({ clock }) => {
    const live = useGame.getState().tickets.find((x) => x.id === t.id);
    const frac = live ? Math.min(1, live.age / 55) : 0;
    const time = clock.elapsedTime;

    if (swing.current) {
      // a card on a clip: barely moves, but never perfectly still
      swing.current.rotation.z = Math.sin(time * 1.5 + t.id * 1.9) * 0.022;
      swing.current.rotation.x = -frac * 0.1;
    }
    if (card.current) {
      const m = card.current.material as MeshBasicMaterial;
      // paper yellows and grimes as the ticket dies
      tint.setRGB(1, 0.95 - frac * 0.2, 0.82 - frac * 0.34);
      m.color.copy(tint);
    }
    if (stainMesh.current) {
      (stainMesh.current.material as MeshBasicMaterial).opacity = frac * 0.85;
      stainMesh.current.visible = frac > 0.18;
    }
    if (ageBar.current) {
      const w = Math.max(0.0001, frac * (CARD_W - 0.028));
      ageBar.current.scale.x = w / 0.1;
      ageBar.current.position.x = -(CARD_W - 0.028) / 2 + w / 2;
      const m = ageBar.current.material as MeshBasicMaterial;
      m.color.setRGB(0.35 + frac * 0.6, 0.3 - frac * 0.18, 0.18 - frac * 0.1);
    }
  });

  return (
    <group position={[0, HANG_Y, HANG_Z]} userData={{ interact: { kind: "ticket", id: t.id } }}>
      <group ref={swing}>
        {/* the clip over the rail */}
        <mesh position={[0, -0.012, 0]}>
          <boxGeometry args={[0.038, 0.03, 0.016]} />
          <meshStandardMaterial color="#b9bec4" metalness={0.5} roughness={0.35} />
        </mesh>
        {/* the docket itself, hung from its top edge */}
        <mesh
          ref={card}
          position={CARD_CENTRE}
          castShadow
        >
          <planeGeometry args={[CARD_W, CARD_H]} />
          <meshBasicMaterial map={tex} toneMapped={false} side={DoubleSide} />
        </mesh>
        {/* the positional key, its own texture so shifts never re-raster paper */}
        <DocketDigit hotkey={hotkey} />
        {/* a forgiving hit pad — you should not have to thread a needle */}
        <mesh position={[0, -0.019 - CARD_H / 2, 0.006]}>
          <planeGeometry args={[CARD_W * 1.4, CARD_H * 1.18]} />
          <meshBasicMaterial transparent opacity={0} depthWrite={false} />
        </mesh>
        {/* grime blooms on old paper */}
        <mesh
          ref={stainMesh}
          position={[0, -0.019 - CARD_H / 2, 0.0015]}
          visible={false}
        >
          <planeGeometry args={[CARD_W * 0.9, CARD_H * 0.75]} />
          <meshBasicMaterial
            map={stain}
            transparent
            opacity={0}
            depthWrite={false}
          />
        </mesh>
        {/* printed rule fills left to right as the ticket ages */}
        <mesh ref={ageBar} position={[0, -0.019 - CARD_H + 0.012, 0.0016]}>
          <planeGeometry args={[0.1, 0.0055]} />
          <meshBasicMaterial color="#5a3a1c" />
        </mesh>
      </group>
    </group>
  );
}

/** What Beefcakes leaves behind: half a docket, still swinging. */
function stubTexture(table: number, dish: string) {
  const c = document.createElement("canvas");
  c.width = 240;
  c.height = 160;
  const g = c.getContext("2d")!;
  g.fillStyle = "#efe0c2";
  g.fillRect(0, 0, 240, 160);
  g.fillStyle = "rgba(96, 72, 44, 0.14)";
  for (let i = 0; i < 90; i++) g.fillRect((i * 97.3) % 240, (i * 61.7) % 160, 1.3, 1.3);
  g.fillStyle = "#22160c";
  g.textBaseline = "top";
  g.font = "600 17px 'Courier New', monospace";
  g.fillText("TABLE", 18, 46);
  g.font = "700 44px 'Courier New', monospace";
  g.fillText(String(table), 17, 64);
  g.font = "700 22px 'Courier New', monospace";
  g.fillStyle = "#6a1a1a";
  g.fillText("RIPPED", 150, 66);
  g.font = "700 20px 'Courier New', monospace";
  g.fillStyle = "#22160c";
  const words = wrap(g, dish, 202);
  words.slice(0, 2).forEach((w, i) => g.fillText(w, 18, 112 + i * 24));
  // the tear across the top — the other half is across the street
  g.fillStyle = "#0d0b09";
  for (let x = 0; x < 240; x += 16) {
    g.beginPath();
    g.moveTo(x, 0);
    g.lineTo(x + 8, 18 + ((x / 16) % 3) * 6);
    g.lineTo(x + 16, 0);
    g.fill();
  }
  const tex = new CanvasTexture(c);
  tex.colorSpace = SRGBColorSpace;
  return tex;
}

function TornStub({ table, dish, slot, x, at }: { table: number; dish: string; slot: number; x: number; at: number }) {
  const root = useRef<Group>(null);
  const swing = useRef<Group>(null);
  const fade = useRef<Mesh>(null);
  const tex = useMemo(() => stubTexture(table, dish), [table, dish]);
  useEffect(() => () => tex.dispose(), [tex]);
  useFrame(({ clock }) => {
    // read the clock here, not through a subscription: this prop expiring used
    // to re-render the whole rail ten times a second
    const { visible, wild, opacity } = stubFrame(useGame.getState().serviceTime - at);
    if (root.current) root.current.visible = visible;
    if (!visible) return;
    if (swing.current) {
      // ripped paper swings wilder, then settles into shame
      swing.current.rotation.z = Math.sin(clock.elapsedTime * 6 + slot) * 0.16 * wild
        + Math.sin(clock.elapsedTime * 1.5 + slot) * 0.022;
    }
    if (fade.current) {
      (fade.current.material as MeshBasicMaterial).opacity = opacity;
    }
  });
  return (
    // hangs slightly forward of the rail — the live dockets close ranks
    // over the victim's slot, so the stub must sit proud to be seen
    <group ref={root} position={[x, HANG_Y, HANG_Z + 0.06]}>
      <group ref={swing}>
        <mesh position={[0, -0.012, 0]}>
          <boxGeometry args={[0.038, 0.03, 0.016]} />
          <meshStandardMaterial color="#b9bec4" metalness={0.5} roughness={0.35} />
        </mesh>
        <mesh ref={fade} position={[0, -0.019 - 0.08, 0]}>
          <planeGeometry args={[CARD_W, 0.16]} />
          <meshBasicMaterial map={tex} toneMapped={false} side={DoubleSide} transparent />
        </mesh>
      </group>
    </group>
  );
}

export default function RailDockets() {
  const firstPerson = useGame((s) => s.firstPerson);
  const phase = useGame((s) => s.phase);
  // the card draws id/table/dish/station; the age bar and grime run off the
  // live store in Docket's own frame loop, so the 10 Hz commit must not re-render
  const tickets = useGameEq(
    (s) => s.tickets,
    (a, b) => sameTickets(a, b, ticketRailSig),
  );
  const lastSteal = useGame((s) => s.lastSteal);

  // every rail docket is drawn: digit keys call rail[n-1], so a card the rail
  // hides is an order the player can key but never see
  const rail = tickets
    .filter((t) => t.state === "rail")
    .slice(0, MAX_LIVE_DOCKETS);
  if (!firstPerson || phase !== "service") return null;
  // the row hangs around the gaze, not around the nine-slot bar: the player
  // reads the front dockets without turning, and a serve re-centres the rest
  const rowMid = (rail.length - 1) / 2;
  // the stub hangs where the stolen front card hung: the row at theft held one
  // more card than the rail does now, so its mid sat at rail.length / 2
  const stubX = (lastSteal ? lastSteal.slot - rail.length / 2 : 0) * SLOT + RAIL_X;

  return (
    <group>
      {/* the rail the dockets actually hang on — a short bar left of the
          plate, supported from the pass top instead of dropped from the dark */}
      <mesh position={[RAIL_X, HANG_Y + 0.022, HANG_Z]} castShadow>
        <boxGeometry args={[3.0, 0.025, 0.025]} />
        <meshStandardMaterial color="#4a4d52" metalness={0.7} roughness={0.42} />
      </mesh>
      {[-2.0, 0.9].map((x) => (
        <mesh key={x} position={[x, (HANG_Y + 1.15) / 2, HANG_Z]}>
          <cylinderGeometry args={[0.011, 0.011, HANG_Y - 1.15, 6]} />
          <meshStandardMaterial color="#3c3f44" metalness={0.6} roughness={0.5} />
        </mesh>
      ))}
      {rail.map((t, i) => (
        <group key={t.id} position={[(i - rowMid) * SLOT + RAIL_X, 0, 0]}>
          <Docket t={t} hotkey={i + 1} />
        </group>
      ))}
      {/* mounted once per theft and hidden by its own frame loop, so the rail
          never re-renders to expire it */}
      {lastSteal && (
        <TornStub
          table={lastSteal.table}
          dish={lastSteal.dish}
          slot={lastSteal.slot}
          x={stubX}
          at={lastSteal.at}
        />
      )}
    </group>
  );
}
