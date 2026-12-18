import { Suspense, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { useGame, useGameEq } from "../game/state";
import Stations, { Station } from "./Stations";
import DiningRoom from "./DiningRoom";
import Cloche from "./Cloche";
import BackgroundCrew from "./BackgroundCrew";
import Steam from "./Steam";
import HangingPans from "./HangingPans";
import RoomUpgrades from "./RoomUpgrades";
import MeshyProp from "./MeshyProp";
import RodinProp from "./RodinProp";
import { useTexture } from "@react-three/drei";
import { PMREMGenerator, Vector3 } from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { tileTexture, floorTexture } from "./tex";
import { tileTextureV2 } from "./roomtex";
import KitchenTrim from "./KitchenTrim";
import { KitchenLightDecals } from "./LightDecals";
import { buildServiceEnvironment, disposeEnvironmentScene } from "./serviceEnvironment";
import { CanvasTexture, Group, Mesh, MeshBasicMaterial, MeshStandardMaterial, PointLight, SRGBColorSpace } from "three";
import chefPoster from "../../assets/recraft/raster/chef-pistols-poster-1k.webp";
import wellingtonPrint from "../../assets/recraft/food-lino/wellington-q80.webp";
import seaBassPrint from "../../assets/recraft/food-lino/sea-bass-q80.webp";
import quenellePrint from "../../assets/recraft/food-lino/quenelle-q80.webp";
import FirstPerson from "./FirstPerson";
import RailDockets from "./RailDockets";
import SpeechBubble from "./SpeechBubble";
import Ambience from "./Ambience";
import PropBoundary from "./PropBoundary";
import { modelUrl } from "./modelUrl";
import FoodModel from "./FoodModel";
import IllustratedCook from "./IllustratedCook";
import PetraKitchen from "./PetraKitchen";
import BrigadeKitchen from "./BrigadeKitchen";
import CommisRunner, { HatchShelf, LoadedTray, TicketMark } from "./CommisRunner";
import { sampleTrip } from "../game/delivery";
import PorterRunner from "./PorterRunner";
import PlateCorrection from "./PlateCorrection";
import PassPrinter from "./PassPrinter";
import KitchenEquipment from "./equipment/KitchenEquipment";
import StaticMerge from "./StaticMerge";
import { COPPER, INK, LINE_SHIFT, LOOK, MUSTARD, PASS_Z, PETROL, STATION_X, VERMILION, signTexture, useReducedMotion } from "./artDirection";
import { HATCH_RELAY, LIVING_PASS, SIGNATURE_SERVICE } from "./livingPass";
import { RELAY_SHELF, RELAY_X, SAUCE_STAGE, tableTop } from "./restaurantLayout";
import { type DishCondition, correctionNeeded, dishProfile } from "../game/culinary";
import { advanceSimulation } from "../game/timing";
import { ticketPlateSig, sameTickets } from "../game/ticketSig";

const STEEL_DARK = "#4a4d52";
const IVORY = "#f2ead6";
const STONE = "#e8dcbe";

/** Packet J: the physical dockets mount only at the pass — the DOM strip
 *  carries the 1–9 mapping off-pass, and a hanging docket would block the
 *  framed saucepan and its clicks. Outside J they stay always mounted. */
function JMount({ children }: { children: ReactNode }) {
  const show = useGameEq(
    (s) => !SIGNATURE_SERVICE || (s.stance === "pass" && !s.inspecting),
    (a, b) => a === b,
  );
  return show ? <>{children}</> : null;
}

/** The 1MB gig poster loads on its own so the room shell paints first
 *  and the title card never waits on wall art. */
function PosterMesh() {
  const poster = useTexture(chefPoster);
  return (
    <group>
      <mesh position={[-8.82, 2.9, 1.2]} rotation={[0, Math.PI / 2, 0]}>
        <planeGeometry args={[1.35, 1.8]} />
        <meshStandardMaterial map={poster} roughness={0.85} />
      </mesh>
      {/* ink frame lip */}
      <mesh position={[-8.86, 2.9, 1.2]} rotation={[0, Math.PI / 2, 0]}>
        <planeGeometry args={[1.5, 1.95]} />
        <meshStandardMaterial color={INK} roughness={0.95} />
      </mesh>
    </group>
  );
}

/** The fascia's middle panels carry the night's specials — the food prints
 *  pasted onto the cream like old menu cards, hairline border and all. The
 *  print's own paper tone sits a shade lighter than the enamel, so the ink
 *  rule around each card reads as a deliberate paste-up, not a seam. */
const SPECIALS_PRINTS: [number, string][] = [
  [-2.2, wellingtonPrint],
  [0, seaBassPrint],
  [2.2, quenellePrint],
];

function SpecialsCard({ x, url }: { x: number; url: string }) {
  const print = useTexture(url);
  const card = useMemo(() => {
    const c = document.createElement("canvas");
    c.width = 640;
    c.height = 280;
    const g = c.getContext("2d");
    if (!g) return print;
    g.fillStyle = IVORY;
    g.fillRect(0, 0, 640, 280);
    const s = 236;
    const px = (640 - s) / 2;
    const py = (280 - s) / 2;
    g.drawImage(print.image as CanvasImageSource, px, py, s, s);
    g.strokeStyle = "#3c2e20";
    g.lineWidth = 2;
    g.strokeRect(px - 1.5, py - 1.5, s + 3, s + 3);
    const t = new CanvasTexture(c);
    t.colorSpace = SRGBColorSpace;
    t.anisotropy = 4;
    return t;
  }, [print]);
  return (
    <mesh position={[x, 0.55, 0.52]}>
      <planeGeometry args={[1.56, 0.66]} />
      <meshStandardMaterial map={card} roughness={0.85} />
    </mesh>
  );
}

function PassCounter() {
  const bell = useRef<Group>(null);
  const lastServed = useRef(0);
  const rungAt = useRef(-10);
  useFrame(({ clock }) => {
    const s = useGame.getState();
    if (s.served !== lastServed.current) {
      lastServed.current = s.served;
      rungAt.current = clock.elapsedTime;
    }
    if (bell.current) {
      const t = clock.elapsedTime;
      const since = t - rungAt.current;
      // idle: barely-there sway; rung: one quick ding-swing that decays.
      // small angles only — the smash/scream keep the urgent channel.
      const rung = since < 1.2 ? Math.sin(since * 18) * 0.3 * (1 - since / 1.2) : 0;
      bell.current.rotation.z = Math.sin(t * 0.9) * 0.02 + rung;
    }
  });
  return (
    <group position={[0, 0, PASS_Z]}>
      <StaticMerge>
      {/* petrol enamel fascia with cream inset panels */}
      <mesh position={[0, 0.55, 0]} castShadow receiveShadow>
        <boxGeometry args={[11, 1.1, 0.9]} />
        <meshStandardMaterial color={PETROL} roughness={0.7} />
      </mesh>
      {[-4.4, -2.2, 0, 2.2, 4.4].map((x) => (
        <group key={x} position={[x, 0.55, 0.46]}>
          {/* ink/gold inset border — largest ink behind, cream panel in front */}
          <mesh position={[0, 0, 0.002]}>
            <boxGeometry args={[1.72, 0.82, 0.004]} />
            <meshStandardMaterial color={INK} roughness={0.85} />
          </mesh>
          <mesh position={[0, 0, 0.008]}>
            <boxGeometry args={[1.66, 0.76, 0.006]} />
            <meshStandardMaterial color="#b8913e" metalness={0.5} roughness={0.35} />
          </mesh>
          <mesh position={[0, 0, 0.016]}>
            <boxGeometry args={[1.6, 0.7, 0.02]} />
            <meshStandardMaterial color={IVORY} roughness={0.8} />
          </mesh>
        </group>
      ))}
      {SPECIALS_PRINTS.map(([x, url]) => (
        <SpecialsCard key={x} x={x} url={url} />
      ))}
      {/* ink kick + rounded corners */}
      <mesh position={[0, 0.09, 0.46]}>
        <boxGeometry args={[11, 0.18, 0.03]} />
        <meshStandardMaterial color={INK} roughness={0.9} />
      </mesh>
      {[-5.47, 5.47].map((x) => (
        <mesh key={x} position={[x, 0.55, 0.45]} castShadow>
          <cylinderGeometry args={[0.07, 0.07, 1.1, 10]} />
          <meshStandardMaterial color={PETROL} roughness={0.7} />
        </mesh>
      ))}
      {/* warm ivory top with a copper lip */}
      <mesh position={[0, 1.12, 0]} castShadow receiveShadow>
        <boxGeometry args={[11.3, 0.06, 1.1]} />
        <meshStandardMaterial color={IVORY} roughness={0.5} />
      </mesh>
      <mesh position={[0, 1.1, 0.55]}>
        <boxGeometry args={[11.3, 0.05, 0.05]} />
        <meshStandardMaterial color={COPPER} metalness={0.7} roughness={0.3} />
      </mesh>
      {/* order spike + dockets */}
      <group position={[-1.7, 1.16, 0.12]}>
        <mesh position={[0, 0.012, 0]}>
          <cylinderGeometry args={[0.04, 0.055, 0.025, 12]} />
          <meshStandardMaterial color={STEEL_DARK} metalness={0.5} roughness={0.4} />
        </mesh>
        <mesh position={[0, 0.11, 0]}>
          <cylinderGeometry args={[0.0045, 0.0045, 0.2, 6]} />
          <meshStandardMaterial color="#c2c6ca" metalness={0.6} roughness={0.3} />
        </mesh>
        {[0, 1, 2].map((i) => (
          <mesh
            key={i}
            position={[0.006 * i, 0.1 + i * 0.014, 0.004 * i]}
            rotation={[-0.18 + i * 0.1, 0.5 + i * 0.7, 0.1 - i * 0.08]}
          >
            <boxGeometry args={[0.11, 0.0016, 0.15]} />
            <meshStandardMaterial color="#efe6cf" roughness={0.95} />
          </mesh>
        ))}
      </group>
      {/* folded towel */}
      <group position={[1.34, 1.16, 0.18]} rotation={[0, 0.42, 0]}>
        <mesh position={[0, 0.012, 0]}>
          <boxGeometry args={[0.26, 0.024, 0.2]} />
          <meshStandardMaterial color="#efe9dd" roughness={1} />
        </mesh>
        <mesh position={[0, 0.033, 0]}>
          <boxGeometry args={[0.24, 0.018, 0.18]} />
          <meshStandardMaterial color="#f0e9db" roughness={1} />
        </mesh>
        <mesh position={[0, 0.043, 0.055]}>
          <boxGeometry args={[0.24, 0.002, 0.03]} />
          <meshStandardMaterial color={VERMILION} roughness={1} />
        </mesh>
      </group>
      {/* service bell — sways on every serve, idles otherwise */}
      <group position={[-0.72, 1.16, 0.24]} ref={bell} userData={{ staticMerge: false }}>
        <mesh position={[0, 0.006, 0]}>
          <cylinderGeometry args={[0.055, 0.062, 0.012, 16]} />
          <meshStandardMaterial color={STEEL_DARK} metalness={0.5} roughness={0.35} />
        </mesh>
        <mesh position={[0, 0.03, 0]}>
          <sphereGeometry args={[0.046, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2]} />
          <meshStandardMaterial color="#c9a24a" metalness={0.5} roughness={0.3} />
        </mesh>
        <mesh position={[0, 0.078, 0]}>
          <sphereGeometry args={[0.012, 8, 8]} />
          <meshStandardMaterial color="#e0bd63" metalness={0.5} roughness={0.3} />
        </mesh>
      </group>
      {/* two end pendants only — the cooks' faces stay clear of the shade */}
      {[-4.8, 4.8].map((x) => (
        <group key={x} position={[x, 3.95, -0.45]}>
          <mesh position={[0, 1.1, 0]}>
            <cylinderGeometry args={[0.02, 0.02, 2.2]} />
            <meshStandardMaterial color={INK} />
          </mesh>
          <mesh position={[0, -0.3, 0]}>
            <coneGeometry args={[0.2, 0.24, 16, 1, true]} />
            <meshStandardMaterial color={VERMILION} emissive="#d98a4a" emissiveIntensity={0.4} side={2} />
          </mesh>
        </group>
      ))}
      </StaticMerge>
    </group>
  );
}

/** A plate: big, banded, and carrying real food now. */

/** the glance tell: the plate answers one question before you touch it —
 *  is anything wrong here? A faulted plate wears a breathing red halo; a
 *  solid one holds a faint gold one. WHAT is wrong still needs your eyes
 *  (I) — the halo buys the confident player their gamble, nothing more.
 *  It rides slightly above the rim as an emissive glow, because a flat
 *  ring under the plate is invisible from the diorama's high angle. */
function TellRing({ dish, condition, quality, small, pr }: {
  dish?: string;
  condition?: DishCondition;
  quality: number;
  small?: boolean;
  pr: number;
}) {
  const mat = useRef<MeshStandardMaterial>(null);
  const faulted = !!dish && (!!condition
    ? correctionNeeded(dish, condition) != null
    : quality < 45);
  const solid = !!dish && !faulted && quality >= 72;
  const color = faulted ? "#ff4a1a" : solid ? "#ffc83a" : null;
  useFrame(({ clock }) => {
    if (!mat.current) return;
    const t = clock.elapsedTime;
    if (faulted) mat.current.emissiveIntensity = 2.2 + Math.sin(t * 2.4) * 1.4;
    else if (solid) mat.current.emissiveIntensity = 0.9;
  });
  if (!color) return null;
  return (
    <mesh position={[0, 0.055 * (small ? 0.7 : 1), 0]} rotation={[Math.PI / 2, 0, 0]}>
      <torusGeometry args={[pr * 1.16, small ? 0.012 : 0.022, 8, 44]} />
      <meshStandardMaterial
        ref={mat}
        color={color}
        emissive={color}
        emissiveIntensity={faulted ? 2.2 : 0.9}
        toneMapped={false}
        roughness={0.3}
      />
    </mesh>
  );
}

function Plate({
  quality,
  position,
  slideFrom,
  dish,
  sauce,
  condition,
  small,
  onClick,
  correcting,
  turn,
  plateId,
  suppressSauce,
}: {
  quality: number;
  position: [number, number, number];
  slideFrom?: [number, number, number];
  dish?: string;
  sauce?: "saved" | "split" | null;
  condition?: DishCondition;
  small?: boolean;
  onClick?: () => void;
  /** 0..1 correction progress while the chef whisks this sauce back */
  correcting?: number | null;
  turn?: number;
  /** ticket id for the first-person raycast — plates are actionable */
  plateId?: number;
  /** a live/unresolved sauce has no decal yet — show nothing, not "smooth" */
  suppressSauce?: boolean;
}) {
  const root = useRef<Group>(null);
  const steam = useRef<Group>(null);
  const born = useRef(0);
  const reduced = useReducedMotion();
  const pr = small ? 0.26 : 0.475;
  useFrame((_, dt) => {
    if (!root.current || !slideFrom) return;
    if (reduced) {
      root.current.position.set(position[0], position[1], position[2]);
      return;
    }
    if (!useGame.getState().paused) born.current = Math.min(0.25, born.current + Math.min(dt, 0.05));
    const p = Math.min(1, born.current / 0.25);
    const ease = 1 - (1 - p) * (1 - p);
    root.current.position.x = slideFrom[0] + (position[0] - slideFrom[0]) * ease;
    root.current.position.y = slideFrom[1] + (position[1] - slideFrom[1]) * ease;
    root.current.position.z = slideFrom[2] + (position[2] - slideFrom[2]) * ease;
  });
  useFrame(({ clock }) => {
    if (!steam.current || reduced) return;
    const t = clock.elapsedTime;
    steam.current.children.forEach((m, i) => {
      m.position.y = 0.12 + ((t * 0.35 + i * 0.4) % 0.5);
      m.scale.setScalar(1 - ((t * 0.35 + i * 0.4) % 0.5));
    });
  });
  return (
    <group
      ref={root}
      position={slideFrom ?? position}
      name={plateId != null ? `PlateTarget-${plateId}` : undefined}
      userData={plateId != null ? { interact: { kind: "plate", id: plateId } } : undefined}
      onClick={onClick ? (e) => { e.stopPropagation(); if (document.pointerLockElement) return; onClick(); } : undefined}
    >
      <mesh castShadow>
        <cylinderGeometry args={[pr, pr * 0.82, 0.045 * (small ? 0.7 : 1), 28]} />
        <meshStandardMaterial color="#f2ead6" roughness={0.45} />
      </mesh>
      {/* hand-painted petrol bands on the rim */}
      <mesh position={[0, 0.026 * (small ? 0.7 : 1), 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[pr * 0.88, small ? 0.008 : 0.014, 6, 36]} />
        <meshStandardMaterial color={PETROL} roughness={0.55} />
      </mesh>
      <mesh position={[0, 0.027 * (small ? 0.7 : 1), 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[pr * 0.7, small ? 0.005 : 0.009, 6, 32]} />
        <meshStandardMaterial color={PETROL} roughness={0.55} />
      </mesh>
      <TellRing dish={dish} condition={condition} quality={quality} small={small} pr={pr} />
      {dish && (
        <group position={[0, 0.03 * (small ? 0.7 : 1), 0]} rotation={[0, turn ?? 0, 0]}>
          {LIVING_PASS && plateId != null && <TicketMark ticketId={plateId} radius={pr * 0.8} height={0.005} />}
          <FoodModel dish={dish} quality={quality} sauce={sauce} condition={condition} suppressSauce={suppressSauce} scale={small ? 0.55 : 0.9} />
          {correcting != null && <PlateCorrection foodScale={small ? 0.55 : 0.9} />}
        </group>
      )}
      {/* steam = heat evidence: only genuinely hot dishes steam */}
      {dish && dishProfile(dish).servedHot && (condition ? condition.temperature === "hot" : quality >= 72) && !reduced && (
        <group ref={steam}>
          {[0, 1, 2].map((i) => (
            <mesh key={i} position={[(i - 1) * 0.09, 0.12, 0]}>
              <sphereGeometry args={[small ? 0.03 : 0.05, 8, 8]} />
              <meshStandardMaterial color="#ffffff" transparent opacity={0.28} />
            </mesh>
          ))}
        </group>
      )}
    </group>
  );
}

/** Plates on the pass (judging) and at stations (plating). */
function Plates({ petraReady }: { petraReady: boolean }) {
  // the 10 Hz commit must not repaint the whole plate set: tickets compare by
  // the fields a plate draws, and the sear ring animates itself below
  const tickets = useGameEq(
    (s) => s.tickets,
    (a, b) => sameTickets(a, b, ticketPlateSig),
  );
  const phase = useGame((s) => s.phase);
  const firstPerson = useGame((s) => s.firstPerson);
  const correction = useGame((s) => s.correction);
  const inspecting = useGame((s) => s.inspecting);
  const inspectionTurn = useGame((s) => s.inspectionTurn);
  const collectPlate = useGame((s) => s.collectPlate);
  const openingStep = useGame((s) => s.openingStep);
  const setInspecting = useGame((s) => s.setInspecting);
  const atPass = tickets.filter((t) => t.state === "pass");
  const ready = tickets.filter((t) => t.state === "ready");
  const plating = tickets.filter((t) => t.state === "plating" && (t.station !== 0 || !petraReady));
  const handTicket = atPass[0];
  // in first person the pass plate lives in your hands (see FirstPerson)
  const inHand = phase === "service" && firstPerson;
  const lanes: readonly number[] = [-1.25, 0, 1.25];
  return (
    <group>
      {/* pass plates sit on the counter, not the line — cancel LINE_SHIFT
          like the wash-up bay does, or they render at z=3.8: behind the
          first-person camera and floating over open floor in the diorama */}
      <group position={[0, 0, -LINE_SHIFT]}>
        {atPass.map((t, i) => {
          if (inHand && t.id === handTicket?.id) return null;
          const laneX = atPass.length > 1 ? lanes[Math.min(i, 2)] : 0;
          // PlateCorrection strokes the whisk off service time itself, so this
          // only has to say whether the hand is here
          const corr = correction?.ticketId === t.id ? 1 : null;
          return (
            <Plate
              key={t.id}
              quality={t.quality}
              position={[laneX, 1.18, PASS_Z]}
              // a collected plate only slides a handspan along the pass top —
              // it never flies in from the station across the room; during the
              // opening the tutorial plate is already on the pass
              slideFrom={openingStep ? undefined : [laneX - 0.35, 1.18, PASS_Z]}
              dish={t.dish}
              sauce={t.sauce}
              condition={t.condition}
              correcting={corr}
              turn={inspecting ? inspectionTurn : 0}
              plateId={t.id}
              onClick={() => setInspecting(!useGame.getState().inspecting)}
            />
          );
        })}
      </group>
      {/* ready plates wait at their stations — clickable by ticket id.
          Living Pass: Dimitri's plates come off the working pan, staged on
          the counter beside it ([x-.72,.953,-2.96]), not the old centre */}
      {ready.map((t) => (
        <Plate
          key={t.id}
          small
          quality={t.quality}
          position={t.station === 0 && petraReady
            ? [STATION_X[0] + 1.05, 0.936, -3.0]
            : LIVING_PASS && t.station === 1
              ? [...SAUCE_STAGE.ready]
              : [STATION_X[t.station] ?? 0, 1.2, -3.0]}
          // the ready plate slides up from the staging slot it cooked on —
          // a short walk, not a teleport across the counter
          slideFrom={LIVING_PASS && t.station === 1 ? [...SAUCE_STAGE.plating] : undefined}
          dish={t.dish}
          sauce={t.sauce}
          // the judged truth: the condition the serve actually recorded
          condition={t.condition}
          plateId={t.id}
          onClick={() => collectPlate(t.id)}
        />
      ))}
      {plating.map((t) => (
        <Plate
          key={t.id}
          small
          quality={60}
          // LP station 1: the working job stages FORWARD of the pan, clear
          // of the ready slot beside it — no overlapping props
          position={LIVING_PASS && t.station === 1
            ? [...SAUCE_STAGE.plating]
            : [STATION_X[t.station] ?? 0, 1.2, -3.0]}
          dish={t.dish}
          sauce={t.sauce}
          // while the sauce is live or still being made the staged lamb
          // carries no finished sauce decal — the judged outcome arrives
          // with the ticket's own sauce when it resolves
          suppressSauce={LIVING_PASS && t.station === 1 && t.sauce == null}
          plateId={t.id}
        />
      ))}
      <SearRing petraReady={petraReady} />
    </group>
  );
}

/** The sear reads in 3D too: a ring under the plating dish runs white-hot and
 *  turns gold in the fire window. Driven straight off the live store each
 *  frame — the fraction moves every tick and must not re-render the scene. */
function SearRing({ petraReady }: { petraReady: boolean }) {
  const ring = useRef<Mesh>(null);
  const mat = useRef<MeshBasicMaterial>(null);
  useFrame(() => {
    const m = ring.current;
    const mt = mat.current;
    if (!m || !mt) return;
    const s = useGame.getState();
    const t = s.tickets.find((x) => x.state === "plating" && (x.station !== 0 || !petraReady));
    if (!t) {
      m.visible = false;
      return;
    }
    // the ring under the pan work goes dark while the sauce warns — the cue
    // itself owns the moment
    if (
      LIVING_PASS &&
      t.station === 1 &&
      s.sauce &&
      s.sauce.ticketId === t.id &&
      s.serviceTime < s.sauce.until
    ) {
      m.visible = false;
      return;
    }
    m.visible = true;
    if (LIVING_PASS && t.station === 1)
      m.position.set(SAUCE_STAGE.plating[0], 0.93, SAUCE_STAGE.plating[2]);
    else m.position.set(STATION_X[t.station] ?? 0, 1.13, -3.0);
    const f = t.plateDur > 0
      ? Math.max(0, Math.min(1, 1 - (t.plateAt - s.serviceTime) / t.plateDur))
      : 0;
    const golden = f >= 0.7;
    mt.color.set(golden ? "#ffd76a" : "#ff5a2a");
    mt.opacity = golden ? 0.95 : 0.25 + f * 0.3;
  });
  return (
    <mesh ref={ring} rotation={[-Math.PI / 2, 0, 0]} visible={false}>
      <ringGeometry args={[0.26, 0.32, 24]} />
      <meshBasicMaterial ref={mat} color="#ff5a2a" transparent opacity={0.25} />
    </mesh>
  );
}

/** Crockery shrapnel on SMASH. */
function SmashBurst() {
  const smashAt = useGame((s) => s.smashAt);
  const group = useRef<Group>(null);
  const born = useRef(0);
  const shards = useRef<{ v: [number, number, number]; r: [number, number, number] }[]>([]);
  if (smashAt && born.current !== smashAt) {
    born.current = smashAt;
    shards.current = Array.from({ length: 7 }, (_, i) => ({
      v: [Math.sin(i * 2.7) * 2.2, 2.5 + (i % 3), Math.cos(i * 1.9) * 1.6],
      r: [i * 1.3, i * 0.7, i * 2.1],
    }));
  }
  useFrame(({ clock }) => {
    const g = group.current;
    if (!g || !born.current) return;
    const t = clock.elapsedTime;
    const dt = Math.min(2, (performance.now() - born.current) / 1000);
    g.children.forEach((m, i) => {
      const s = shards.current[i];
      if (!s) return;
      m.position.set(s.v[0] * dt, Math.max(0, 1.15 + s.v[1] * dt - 4.5 * dt * dt), PASS_Z + s.v[2] * dt);
      m.rotation.set(s.r[0] * t * 2, s.r[1] * t * 2, s.r[2] * t * 2);
      m.visible = dt < 0.9;
    });
  });
  return (
    <group ref={group}>
      {Array.from({ length: 7 }, (_, i) => (
        <mesh key={i} visible={false}>
          <tetrahedronGeometry args={[0.05 + (i % 3) * 0.02]} />
          <meshStandardMaterial color="#f2ead6" roughness={0.5} />
        </mesh>
      ))}
    </group>
  );
}

function Room() {
  // Living Pass wears the v2 tile — recessed grout, tonal variance, cracked
  // tiles — while the frozen build keeps v1 byte-identical
  const tile = useMemo(() => {
    const t = LIVING_PASS ? tileTextureV2() : tileTexture();
    t.repeat.set(8, 3);
    return t;
  }, []);
  const floor = useMemo(() => {
    const t = floorTexture();
    t.repeat.set(5, 4);
    return t;
  }, []);
  const sign = useMemo(() => signTexture("MISE EN MOSH", { w: 1024, h: 160, bg: INK, fg: "#f3e6c8", size: 96 }), []);
  useEffect(() => () => { tile.dispose(); floor.dispose(); sign.dispose(); }, [tile, floor, sign]);
  return (
    <group>
      <StaticMerge>
      {/* floor: cream/petrol checker */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0]} receiveShadow>
        <planeGeometry args={[20, 14]} />
        <meshStandardMaterial map={floor} roughness={0.95} />
      </mesh>
      {/* back wall with pass-through window hole (two segments). Living
          Pass: the service door pierces it at x 6.25 ± .87 — the low wall
          splits around the opening so the runner's route is honest */}
      {LIVING_PASS ? (
        <>
          <mesh position={[-2.31, 0.5, -5]}>
            <boxGeometry args={[15.38, 1.0, 0.3]} />
            <meshStandardMaterial map={tile} roughness={0.9} />
          </mesh>
          <mesh position={[8.56, 0.5, -5]}>
            <boxGeometry args={[2.88, 1.0, 0.3]} />
            <meshStandardMaterial map={tile} roughness={0.9} />
          </mesh>
          {/* the door jamb: petrol enamel posts, copper reveal, rounded
              head — set into the window band the wall already leaves open */}
          {[5.38, 7.12].map((jx) => (
            <group key={jx} position={[jx, 0, -5]}>
              <mesh position={[0, 1.7, 0]} castShadow>
                <boxGeometry args={[0.14, 2.2, 0.36]} />
                <meshStandardMaterial color={PETROL} roughness={0.6} />
              </mesh>
              <mesh position={[jx === 5.38 ? 0.09 : -0.09, 1.7, 0]}>
                <boxGeometry args={[0.035, 2.1, 0.38]} />
                <meshStandardMaterial color={COPPER} metalness={0.6} roughness={0.35} />
              </mesh>
            </group>
          ))}
          {/* rounded header over the leaf */}
          <mesh position={[6.25, 2.78, -5]} rotation={[0, 0, Math.PI / 2]} castShadow>
            <cylinderGeometry args={[0.09, 0.09, 1.86, 14]} />
            <meshStandardMaterial color={PETROL} roughness={0.6} />
          </mesh>
          <mesh position={[6.25, 2.72, -5]} rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.035, 0.035, 1.78, 10]} />
            <meshStandardMaterial color={COPPER} metalness={0.6} roughness={0.35} />
          </mesh>
          {/* threshold: the kitchen floor ramps up to the dining room's
              +0.26 deck across z -4.3..-5.55 */}
          <mesh position={[6.25, 0.13, -4.925]} rotation={[0.2079, 0, 0]} receiveShadow>
            <boxGeometry args={[1.74, 0.02, 1.32]} />
            <meshStandardMaterial color="#8a6a3a" roughness={0.85} />
          </mesh>
          {/* copper nosing on the step */}
          <mesh position={[6.25, 0.015, -4.36]}>
            <boxGeometry args={[1.74, 0.03, 0.05]} />
            <meshStandardMaterial color={COPPER} metalness={0.6} roughness={0.35} />
          </mesh>
        </>
      ) : (
        <mesh position={[0, 0.5, -5]}>
          <boxGeometry args={[20, 1.0, 0.3]} />
          <meshStandardMaterial map={tile} roughness={0.9} />
        </mesh>
      )}
      <mesh position={[0, 4.65, -5]}>
        <boxGeometry args={[20, 2.9, 0.3]} />
        <meshStandardMaterial map={tile} roughness={0.9} />
      </mesh>
      {/* window sill / pass shelf — warm stone */}
      <mesh position={[0, 1.02, -4.9]}>
        <boxGeometry args={[8.4, 0.1, 0.6]} />
        <meshStandardMaterial color={STONE} roughness={0.65} />
      </mesh>
      {/* copper lip on the sill */}
      <mesh position={[0, 1.075, -4.62]}>
        <boxGeometry args={[8.44, 0.022, 0.06]} />
        <meshStandardMaterial color={COPPER} metalness={0.6} roughness={0.3} />
      </mesh>
      {/* illustrated cream/ochre arch frame */}
      {[-4.28, 4.28].map((x) => (
        <mesh key={x} position={[x, 2.15, -5]} castShadow>
          <boxGeometry args={[0.3, 2.3, 0.42]} />
          <meshStandardMaterial color="#e2c98e" roughness={0.8} />
        </mesh>
      ))}
      <mesh position={[0, 3.31, -5]} castShadow>
        <boxGeometry args={[8.86, 0.3, 0.42]} />
        <meshStandardMaterial color="#e2c98e" roughness={0.8} />
      </mesh>
      {/* ink edge inside the arch so the opening still reads as a hole */}
      <mesh position={[0, 3.14, -4.99]}>
        <boxGeometry args={[8.56, 0.05, 0.42]} />
        <meshStandardMaterial color={INK} roughness={0.9} />
      </mesh>
      {[-4.11, 4.11].map((x) => (
        <mesh key={x} position={[x, 2.15, -4.99]}>
          <boxGeometry args={[0.05, 2.0, 0.42]} />
          <meshStandardMaterial color={INK} roughness={0.9} />
        </mesh>
      ))}
      {/* the house sign, hung on the wall *above* the pan rail: at pan height
          the silhouettes cut the letters in every wide frame, so it takes the
          clear band of tile between the hooks and the ceiling */}
      <mesh position={[0, 5.62, -4.88]}>
        <boxGeometry args={[4.32, 0.78, 0.06]} />
        <meshStandardMaterial color={INK} roughness={0.85} />
      </mesh>
      <mesh position={[0, 5.62, -4.84]}>
        <planeGeometry args={[4.2, 0.66]} />
        <meshStandardMaterial map={sign} roughness={0.8} />
      </mesh>
      {/* side walls */}
      <mesh position={[-9, 3, 0]} rotation={[0, Math.PI / 2, 0]}>
        <boxGeometry args={[14, 6, 0.3]} />
        <meshStandardMaterial map={tile} roughness={0.9} />
      </mesh>
      <mesh position={[9, 3, 0]} rotation={[0, -Math.PI / 2, 0]}>
        <boxGeometry args={[14, 6, 0.3]} />
        <meshStandardMaterial map={tile} roughness={0.9} />
      </mesh>
      {/* the gig poster — streams in behind its own boundary so the
          room shell (and title card) never waits on wall art */}
      <Suspense fallback={null}>
        <PosterMesh />
      </Suspense>
      </StaticMerge>
      {/* Living Pass: skirting, the perimeter soffit and the wear of twenty
          years — skirting/soffit merge inside its own StaticMerge, the
          transparent wear overlays ride as four merged draws */}
      {LIVING_PASS && <KitchenTrim />}
    </group>
  );
}

/** BEEFCAKES leans through the pass window during his events. */
function RivalSilhouette() {
  const g = useRef<Group>(null);
  useFrame(({ clock }) => {
    const s = useGame.getState();
    const g2 = g.current;
    if (!g2) return;
    const p = s.serviceTime - s.rivalAt;
    if (p < 0 || p > 4.2) {
      g2.visible = false;
      return;
    }
    g2.visible = true;
    const in_ = Math.min(1, p / 0.5); // shoulder-checks in fast
    const out = p > 3.4 ? Math.max(0, 1 - (p - 3.4) / 0.8) : 1;
    g2.position.z = -4.35 - (1 - in_) * 1.2 - (1 - out) * 1.2;
    g2.position.y = Math.sin(clock.elapsedTime * 1.7) * 0.03;
    g2.rotation.y = Math.sin(clock.elapsedTime * 0.9) * 0.08;
  });
  return (
    <group ref={g} position={[1.4, 0, -5.5]} visible={false}>
      {/* a silhouette with shoulders — unmistakably him */}
      <mesh position={[0, 1.05, 0]} castShadow>
        <capsuleGeometry args={[0.34, 0.95, 6, 14]} />
        <meshStandardMaterial color="#241c16" roughness={0.95} />
      </mesh>
      {/* absurd delts */}
      <mesh position={[0, 1.42, 0]}>
        <boxGeometry args={[1.05, 0.3, 0.42]} />
        <meshStandardMaterial color="#241c16" roughness={0.95} />
      </mesh>
      <mesh position={[0, 1.82, 0]}>
        <sphereGeometry args={[0.19, 14, 14]} />
        <meshStandardMaterial color="#2a2018" roughness={0.9} />
      </mesh>
      {/* backward cap */}
      <mesh position={[0, 1.95, -0.02]} rotation={[0.15, 0, 0]}>
        <cylinderGeometry args={[0.19, 0.21, 0.09, 12]} />
        <meshStandardMaterial color="#33261c" roughness={0.9} />
      </mesh>
    </group>
  );
}

/** BEEFCAKES' runner: a body on the floor, not just a feed line. He
 * stretches in from the bins (right) during the warning, reaches the rail
 * at the beat, and scurries back — shooed, scored, or merely menacing. */
function Runner() {
  const g = useRef<Group>(null);
  useFrame(({ clock }) => {
    const s = useGame.getState();
    const g2 = g.current;
    if (!g2) return;
    const r = s.runner;
    const t = clock.elapsedTime;
    if (!r || s.serviceTime < r.at - 6 || s.serviceTime > r.at + 4) {
      g2.visible = false;
      return;
    }
    g2.visible = true;
    const since = s.serviceTime - (r.at - 6); // 0..10 across approach + beat + flee
    const reach = Math.min(1, since / 6); // approach over the warning window
    const flee = s.serviceTime > r.at ? Math.min(1, (s.serviceTime - r.at) / 3) : 0;
    const ease = 1 - (1 - reach) * (1 - reach);
    g2.position.x = (5.2 - ease * 3.0) + flee * 3.2;
    g2.position.y = Math.abs(Math.sin(t * (r.fled ? 14 : 9))) * (r.fled ? 0.09 : 0.05);
    g2.rotation.y = -0.5 + Math.sin(t * 2) * 0.05;
  });
  return (
    <group ref={g} position={[5.2, 0, 1.4]} visible={false}>
      {/* protein-bro in a tank top — the wrong kind of regular */}
      <mesh position={[0, 0.8, 0]} castShadow>
        <capsuleGeometry args={[0.2, 0.7, 6, 12]} />
        <meshStandardMaterial color={VERMILION} roughness={0.9} />
      </mesh>
      {[-1, 1].map((side) => (
        <mesh key={side} position={[side * 0.3, 1.05, 0.1]} rotation={[0.5, 0, side * -0.3]}>
          <capsuleGeometry args={[0.07, 0.4, 4, 8]} />
          <meshStandardMaterial color="#d9a877" roughness={0.9} />
        </mesh>
      ))}
      {/* the bowl he eats out of, held out front like an offering */}
      <mesh position={[0, 0.95, 0.35]}>
        <cylinderGeometry args={[0.16, 0.1, 0.12, 12]} />
        <meshStandardMaterial color="#e8e4dc" roughness={0.5} />
      </mesh>
      <mesh position={[0, 1.48, 0]}>
        <sphereGeometry args={[0.15, 14, 14]} />
        <meshStandardMaterial color="#c9906a" roughness={0.9} />
      </mesh>
      {/* backwards cap */}
      <mesh position={[0, 1.6, 0.03]} rotation={[-0.15, 0, 0]}>
        <cylinderGeometry args={[0.16, 0.17, 0.08, 12]} />
        <meshStandardMaterial color={PETROL} roughness={0.9} />
      </mesh>
      <mesh position={[0, 1.6, -0.2]} rotation={[0.1, 0, 0]}>
        <boxGeometry args={[0.14, 0.02, 0.16]} />
        <meshStandardMaterial color={PETROL} roughness={0.9} />
      </mesh>
    </group>
  );
}

/** The scream pulses the whole kitchen red for a beat. */
function HeatPulse() {
  const l = useRef<PointLight>(null);
  const reduced = useReducedMotion();
  useFrame(() => {
    const s = useGame.getState();
    const el = l.current;
    if (!el) return;
    const p = s.screamAt && !reduced ? (performance.now() - s.screamAt) / 1200 : Infinity;
    el.intensity = p < 1 ? (1 - p) * 8 : 0;
  });
  return <pointLight ref={l} position={[0, 3.2, 0]} color="#ff2a14" intensity={0} distance={14} />;
}


/** The runner's tray: the ACTIVE trip's actual plates carried off on the
 *  sampled route — under Living Pass this is the same sampleTrip the
 *  commis body reads, so the fallback and the GLB agree on where the food
 *  is. One pooled group; the delivery state stays the sole authority. */
function DeliveryTray() {
  // one owner of the moment: the delivery FIFO's active trip — the legacy
  // flyover and the LP route both read it, no lastDelivery fallback
  const trip = useGame((s) =>
    s.delivery.active?.handedAt == null ? s.delivery.active : null,
  );
  const group = useRef<Group>(null);
  const elapsed = useRef(0);
  const lastTripId = useRef(-1);
  const reduced = useReducedMotion();
  const tp = useRef(new Vector3());
  const from = useRef(new Vector3());
  useFrame((_, dt) => {
    const s = useGame.getState();
    if (!group.current) return;
    if (!trip || s.phase !== "service" || reduced) {
      group.current.visible = false;
      return;
    }
    const sm = sampleTrip(trip, s.serviceTime);
    if (LIVING_PASS) {
      // ride the shared trip sample: same path, same phases as the runner —
      // the mitten tray simply follows where the route says the food is
      const carrying =
        sm.phase === "lift" || sm.phase === "carry" || sm.phase === "door";
      group.current.visible = carrying || sm.phase === "place";
      // a relay tray stays level — the shelf is square to the runner and
      // the payload never spins against it
      group.current.rotation.y = trip.leg ? 0 : sm.yaw;
      if (sm.phase === "place") {
        // the setdown glide: carry height down onto the actual top — the
        // hatch shelf for a kitchen leg, the table for everything else —
        // ending where the landed TripPlates will stay
        const seat = trip.table - 10;
        const top =
          trip.leg === "kitchen"
            ? RELAY_SHELF
            : seat >= 0 && seat <= 4
              ? tableTop(seat)
              : null;
        if (top) {
          from.current.set(sm.pos[0], 1.45, sm.pos[2]);
          tp.current.set(top[0], top[1] + (trip.leg === "kitchen" ? 0 : 0.01), top[2]);
          group.current.position.copy(from.current).lerp(tp.current, sm.progress);
        } else {
          group.current.position.set(sm.pos[0], 1.45, sm.pos[2]);
        }
      } else if (trip.leg && sm.phase === "lift") {
        // relay lift: the tray slides off the pass edge onto the runner —
        // the same pickup slide the GLB body does, on the bench lane
        from.current.set(RELAY_X, 1.18, PASS_Z - 0.25);
        tp.current.set(sm.pos[0], 1.45, sm.pos[2]);
        group.current.position.copy(from.current).lerp(tp.current, sm.progress);
      } else {
        group.current.position.set(sm.pos[0], 1.45, sm.pos[2]);
      }
      return;
    }
    // legacy flyover: the same tray ride, now keyed off the trip's own
    // activation so it can never ghost an older delivery
    if (trip.id !== lastTripId.current) {
      lastTripId.current = trip.id;
      elapsed.current = 0;
    }
    if (!s.paused) elapsed.current += Math.min(dt, 0.05);
    const p = Math.min(1, elapsed.current / 1.3);
    const ease = 1 - (1 - p) * (1 - p);
    group.current.visible = p < 1 && sm.phase !== "return";
    group.current.position.x = 0.6 + 7.5 * ease;
  });
  if (!trip) return null;
  if (reduced) return null;
  return (
    <group ref={group} position={[0.6, 1.45, 2.7]} visible={false}>
      {/* mittens under the tray, cuffed forearms trailing down toward the
          camera — the body stays below the bottom of frame */}
      {[-1, 1].map((side) => (
        <group key={side}>
          <mesh position={[side * 0.32, -0.1, 0.1]}>
            <sphereGeometry args={[0.055, 10, 8]} />
            <meshStandardMaterial color="#c99772" roughness={0.85} />
          </mesh>
          <mesh position={[side * 0.37, -0.4, 0.35]} rotation={[-0.62, 0, side * 0.12]}>
            <cylinderGeometry args={[0.045, 0.055, 0.72, 10]} />
            <meshStandardMaterial color={IVORY} roughness={0.85} />
          </mesh>
          <mesh position={[side * 0.335, -0.16, 0.14]} rotation={[-0.62, 0, side * 0.12]}>
            <cylinderGeometry args={[0.056, 0.056, 0.08, 10]} />
            <meshStandardMaterial color={INK} roughness={0.85} />
          </mesh>
        </group>
      ))}
      {/* the same plates the runner carries and the table keeps — one
          TripPlates component, one copper board, no duplicate payload */}
      <group key={trip.id} scale={LIVING_PASS ? 1 : 0.8}>
        <LoadedTray trip={trip} />
      </group>
    </group>
  );
}

/** Boot-only PBR support: a cheap indoor environment for the real
 *  equipment — generated once per mount, never a remote HDRI. */
function KitchenReflections() {
  const gl = useThree((s) => s.gl);
  const scene = useThree((s) => s.scene);
  useEffect(() => {
    const pmrem = new PMREMGenerator(gl);
    // Frozen keeps the generic studio room byte-for-byte. Living Pass uses a
    // tiny authored reflection room: warm overhead/pass cards, cool dining
    // windows, muted floor bounce — still one boot-time PMREM, never a
    // per-frame cube capture.
    const env = LIVING_PASS ? buildServiceEnvironment() : new RoomEnvironment();
    const target = pmrem.fromScene(env, 0.04);
    disposeEnvironmentScene(env);
    pmrem.dispose();
    const prevEnv = scene.environment;
    const prevIntensity = scene.environmentIntensity;
    scene.environment = target.texture;
    scene.environmentIntensity = LIVING_PASS ? 0.43 : 0.35;
    return () => {
      if (scene.environment === target.texture) {
        scene.environment = prevEnv;
        scene.environmentIntensity = prevIntensity;
      }
      target.dispose();
    };
  }, [gl, scene]);
  return null;
}

export default function KitchenScene() {
  const tick = useGame((s) => s.tick);
  // Title-first boot: the title card is DOM and must never wait on GLBs.
  // Props stream in once the player commits (briefing+), during the beats.
  const booted = useGame((s) => s.phase !== "title");
  const [petraReady, setPetraReady] = useState(false);
  const [brigadeIdx, setBrigadeIdx] = useState<number[]>([]);
  // stable per-station callbacks + a bail-out updater: a fresh inline
  // callback would re-run the child's layout effect on every render, and a
  // naïve updater (new array each call) loops re-renders until #185
  const brigadeReady = useMemo(() => {
    const fns = [0, 1, 2].map(
      (index) => (ready: boolean) =>
        setBrigadeIdx((cur) => {
          const has = cur.includes(index);
          if (ready === has) return cur;
          return ready ? [...cur, index] : cur.filter((i) => i !== index);
        })
    );
    return (index: number) => fns[index];
  }, []);
  const simAccum = useRef(0);
  useFrame((_, dt) => {
    // film/replay harness (dev only, stripped from production builds): the
    // replay stepper owns tick() while the hold is set
    if (import.meta.env.DEV && (window as unknown as { __replayHold?: boolean }).__replayHold) return;
    simAccum.current = advanceSimulation(simAccum.current, dt, tick);
  });
  return (
    <>
      <color attach="background" args={[LOOK.background]} />
      <fog attach="fog" args={[LOOK.background, LOOK.fogNear, LOOK.fogFar]} />
      {/* Living Pass: a darker kitchen under one warm pendant — the line
          reads lit, not flattened */}
      <hemisphereLight args={[LOOK.sky, LOOK.ground, LIVING_PASS ? 0.87 : LOOK.hemi]} />
      {/* illustrated key: one shadow light, warm paper sun */}
      <directionalLight
        position={[-4, 8, 5]}
        intensity={LIVING_PASS ? 2.1 : LOOK.keyIntensity}
        color={LOOK.key}
        castShadow
        shadow-mapSize={[LOOK.shadowSize, LOOK.shadowSize]}
        shadow-camera-left={-LOOK.shadowExtent}
        shadow-camera-right={LOOK.shadowExtent}
        shadow-camera-top={LOOK.shadowExtent * 0.85}
        shadow-camera-bottom={-LOOK.shadowExtent * 0.85}
        shadow-camera-near={0.1}
        shadow-camera-far={24}
        shadow-normalBias={0.025}
      />
      {/* cool fill so shaded sides stay petrol, not black */}
      <directionalLight position={[6, 5, -1]} intensity={LOOK.fillIntensity} color={LOOK.fill} />
      {LIVING_PASS && (
        <pointLight position={[-0.7, 2.6, -1.25]} color="#ffcc8e" intensity={2.2} distance={3.7} />
      )}
      <Room />
      {LIVING_PASS && <KitchenLightDecals />}
      {/* EVERYTHING ON THE LINE rides one constant. The stations, the cooks,
          the plates and the line equipment are built at their own local z
          (±1.6 m of the line); this group is the single place the line's
          staging lives, so the pass counter (PASS_Z) and the camera can be
          moved against it without hunting hard-coded numbers through ten
          files. The room, the back bar, the window and the dining room stay
          outside it — that gap is the back-of-house strip now. */}
      <group name="line" position={[0, 0, LINE_SHIFT]}>
        <Stations skipPetra={booted} squashIdx={brigadeIdx} />
        {/* living equipment — hood, pilot flame, oven, stockpot, crates.
            Procedural, nothing to suspend; animations gate on service
            inside each piece. The wash-up bay stays back (see its own
            offset) because it is the pot-wash corner, not the line. */}
        <KitchenEquipment />
        {/* brigade: three illustrated cooks behind their stations */}
        {booted ? (
          <PropBoundary
            fallback={
              <>
                <Station x={STATION_X[0]} index={0} />
                <IllustratedCook cookId={0} x={STATION_X[0]} />
              </>
            }
          >
            <Suspense
              fallback={
                <>
                  <Station x={STATION_X[0]} index={0} />
                  <IllustratedCook cookId={0} x={STATION_X[0]} />
                </>
              }
            >
              <PetraKitchen x={STATION_X[0]} onReady={setPetraReady} />
            </Suspense>
          </PropBoundary>
        ) : (
          <IllustratedCook cookId={0} x={STATION_X[0]} />
        )}
        {([1, 2] as const).map((i) =>
          booted ? (
            <PropBoundary key={i} fallback={<IllustratedCook cookId={i} x={STATION_X[i]} />}>
              <Suspense fallback={<IllustratedCook cookId={i} x={STATION_X[i]} />}>
                <BrigadeKitchen index={i} x={STATION_X[i]} onReady={brigadeReady(i)} />
              </Suspense>
            </PropBoundary>
          ) : (
            <IllustratedCook key={i} cookId={i} x={STATION_X[i]} />
          )
        )}
        <Plates petraReady={booted && petraReady} />
      </group>
      {/* these live on the room, not the line: the rail hangs over the pass,
          the dining room is through the window, and the room itself never
          moves when the line does */}
      {/* the pass counter is the player's own edge of the room: it carries its
          own PASS_Z, so it stays outside the line group and closes the gap from
          the camera's side while the line closes it from the far side */}
      <PassCounter />
      {/* the rest of the brigade: pot-wash, prep bench, crate corner — they
          stand in the back-of-house strip, so they read between and behind
          the three cooks at every yaw the player can turn */}
      <BackgroundCrew />
      {/* the room is hot: one draw call of vapour over the line and the
          pot-wash, and the pan rail that fills the empty band above the arch */}
      <Steam />
      <HangingPans />
      {/* the room remembers: one upgrade per visiting-chef night, kept for
          the rest of the career (career.decor) — azulejo, copper, kente,
          noren. Mounted outside the line group: decor is the room's, not
          the staging's. */}
      <RoomUpgrades />
      <JMount><RailDockets /></JMount>
      <PassPrinter />
      <SpeechBubble />
      <Ambience />
      <DiningRoom />
      {HATCH_RELAY && <HatchShelf />}
      {booted ? (
        <PropBoundary fallback={<DeliveryTray />}>
          <Suspense fallback={<DeliveryTray />}>
            <CommisRunner />
          </Suspense>
        </PropBoundary>
      ) : (
        <DeliveryTray />
      )}
      {booted && (
        <PropBoundary fallback={null}>
          <Suspense fallback={null}>
            <PorterRunner />
          </Suspense>
        </PropBoundary>
      )}
      {booted && (
        <>
          <KitchenReflections />
          <PropBoundary>
            <Suspense fallback={null}>
              <Cloche />
            </Suspense>
          </PropBoundary>
          {/* tonight's signature under no cloche: the Wellington display
              plate on the pass, the dish the whole residency is about */}
          <PropBoundary fallback={null}>
            <Suspense fallback={null}>
              <RodinProp url={modelUrl("wellington.glb")} size={0.34} position={[HATCH_RELAY ? 3 : 1.85, 1.15, PASS_Z]} rotation={0.5} />
            </Suspense>
          </PropBoundary>
          {/* Meshy prop batch — sill + pass (see docs/meshy-pipeline.md) */}
          <PropBoundary>
            <Suspense fallback={null}>
              <MeshyProp url={modelUrl("platestack.glb")} height={0.42} position={[-4.5, 1.16, PASS_Z - 0.05]} tint={{ color: "#f2ead6", metalness: 0.05, roughness: 0.55 }} wobble="scream" />
          <MeshyProp url={modelUrl("panstack.glb")} height={0.45} position={[-3.8, 1.07, -4.85]} tint={{ color: COPPER, metalness: 0.7, roughness: 0.4 }} />
          <MeshyProp url={modelUrl("seabass.glb")} height={0.3} position={[-1.9, 1.07, -4.85]} rotation={0.5} tint={{ color: "#d8b8b0", metalness: 0.2, roughness: 0.5 }} />
          {/* under the relay the sill lamb's spot is the drop shelf — the
              staged tray owns that footprint now, so it steps aside */}
          {!HATCH_RELAY && <MeshyProp url={modelUrl("lamb.glb")} height={0.5} position={[1.8, 1.07, -4.85]} tint={{ color: "#c96a5a", metalness: 0.05, roughness: 0.7 }} />}
              <MeshyProp url={modelUrl("shaker.glb")} height={0.5} position={[3.8, 1.07, -4.85]} rotation={-0.4} tint={{ color: MUSTARD, metalness: 0.4, roughness: 0.5 }} />
            </Suspense>
          </PropBoundary>
        </>
      )}
      <SmashBurst />
      <RivalSilhouette />
      <Runner />
      <HeatPulse />
      <FirstPerson />
    </>
  );
}
