import { Suspense, useMemo } from "react";
import { Canvas } from "@react-three/fiber";
import { Html } from "@react-three/drei";
import CharacterGLB from "./CharacterGLB";
import { Guest, GuestGLB } from "./DiningRoom";
import { modelUrl } from "./modelUrl";
import porterURL from "../../assets/meshy/porter-pilot/runtime-porter.glb?url";
import commisURL from "../../assets/meshy/commis-pilot/runtime-commis.glb?url";

/** Dev-only cast viewer (`?debug=cast`): every secondary body at one scale,
 *  one light, against the game's own backdrop — the honest way to compare a
 *  Rodin diner with a Meshy porter instead of squinting at them 8 m out.
 *  `?debug=cast&focus=<name>` isolates one body. Never mounted in play. */

interface CastEntry {
  name: string;
  url: string;
  clip?: string;
  scale: number;
  y?: number;
}

const CAST: CastEntry[] = [
  // y lifts a Rodin body out of its origin-centred bind pose so it stands on
  // the floor, as WaiterBody does in play.
  { name: "waiter", url: modelUrl("characters/waiter.glb"), clip: "human_000089", scale: 1, y: 0.92 },
  { name: "guest-a", url: modelUrl("characters/guest-a.glb"), clip: "human_000025", scale: 0.9 },
  { name: "guest-b", url: modelUrl("characters/guest-b.glb"), clip: "human_000085", scale: 0.9 },
  { name: "guest-c", url: modelUrl("characters/guest-c.glb"), clip: "human_000085", scale: 0.9 },
  { name: "guest-d", url: modelUrl("characters/guest-d.glb"), clip: "human_000041", scale: 0.9 },
  { name: "guest-e", url: modelUrl("characters/guest-e.glb"), clip: "human_000085", scale: 0.9 },
  { name: "second-row", url: modelUrl("characters/second-row.glb"), clip: undefined, scale: 1 },
  { name: "porter", url: porterURL, clip: undefined, scale: 1 },
  { name: "commis", url: commisURL, clip: undefined, scale: 1 },
];

function Slot({ entry, x, z, yaw }: { entry: CastEntry; x: number; z: number; yaw: number }) {
  return (
    <group position={[x, 0, z]}>
      <Suspense fallback={null}>
        <CharacterGLB
          url={entry.url}
          clip={entry.clip}
          scale={entry.scale}
          position={[0, entry.y ?? 0, 0]}
          rotation={[0, yaw, 0]}
        />
      </Suspense>
      <Html center distanceFactor={9} position={[0, 2.15, 0]}>
        <div
          style={{
            fontFamily: "monospace",
            fontSize: 12,
            color: "#efe6d2",
            background: "rgba(8,10,12,.7)",
            padding: "2px 6px",
            borderRadius: 3,
            whiteSpace: "nowrap",
          }}
        >
          {entry.name}
        </div>
      </Html>
    </group>
  );
}

/** The dining row exactly as DiningRoom mounts it (same groups, sinks,
 *  scales and scene tables) — `?debug=cast&row` frames it from the room, the
 *  vantage player cameras use, without needing a critic tell in live play. */
function GuestRow() {
  const venue = 0;
  return (
    <group>
      <group position={[-4.25, 0, -6.5]} scale={1.02}>
        <GuestGLB id={0} file="guest-a" base="human_000025" tell="human_000056" position={[0, 0.26, 0]} scale={0.9} />
      </group>
      <group position={[-1.7, 0, -7.05]} scale={0.9}>
        <GuestGLB id={1} file="guest-b" base="human_000085" tell="human_000080" position={[0, 0.26, 0.3]} scale={0.9} />
      </group>
      <group position={[0.45, 0, -6.05]} scale={1.1}>
        <GuestGLB id={2} file="guest-c" base="human_000085" tell="human_000080" fight="human_000050" makeup="human_000025" position={[0, 0.26, -0.06]} scale={0.9} />
      </group>
      <group position={[2.65, 0, -7.0]} scale={0.86}>
        <GuestGLB id={3} file="guest-d" base="human_000041" tell="human_000025" fight="human_000050" makeup="human_000085" position={[0, 0.26, 0.34]} scale={0.9} />
      </group>
      <group position={[4.35, 0, -6.6]} scale={1.05}>
        <GuestGLB id={4} file="guest-e" base="human_000085" tell="human_000050" position={[0, 0.26, 0.12]} scale={0.9} />
      </group>
      <Guest id={0} x={-4.25} z={-6.5} y={0} scale={1.02} venue={venue} visible={false} />
      <Guest id={1} x={-1.7} z={-7.05} y={-0.3} scale={0.9} venue={venue} visible={false} />
      <Guest id={2} x={0.45} z={-6.05} y={0.06} scale={1.1} venue={venue} visible={false} />
      <Guest id={3} x={2.65} z={-7.0} y={-0.34} scale={0.86} venue={venue} visible={false} />
      <Guest id={4} x={4.35} z={-6.6} y={-0.12} scale={1.05} venue={venue} visible={false} />
    </group>
  );
}

export default function CastViewer() {
  const [focus, yaw, row] = useMemo(() => {
    try {
      const q = new URLSearchParams(location.search);
      return [q.get("focus"), Number(q.get("yaw") ?? 0), q.get("row") === "1"];
    } catch {
      return [null, 0, false];
    }
  }, []);
  if (row) {
    // the room stance the player uses: inside the line, looking across the row
    const tight = focus !== null;
    return (
      <Canvas
        shadows
        dpr={1}
        camera={
          tight
            ? { position: [-1.7 + yaw * 2, 1.55, -3.6], fov: 42 }
            : { position: [0, 2.6, -2.2], fov: 55 }
        }
        onCreated={({ camera }) =>
          tight ? camera.lookAt(-1.7, 0.95, -7.0) : camera.lookAt(0, 1.0, -6.8)
        }
      >
        <color attach="background" args={["#1a1418"]} />
        <ambientLight intensity={0.55} color="#ffe6c8" />
        <directionalLight position={[3, 6, 5]} intensity={2.2} color="#ffd9a0" castShadow />
        <directionalLight position={[-4, 3, -3]} intensity={0.7} color="#8fa8d8" />
        <pointLight position={[0, 2.6, 3]} intensity={22} color="#ffc08a" distance={10} />
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.01, 0]} receiveShadow>
          <planeGeometry args={[20, 12]} />
          <meshStandardMaterial color="#241c20" roughness={0.95} />
        </mesh>
        <Suspense fallback={null}>
          <GuestRow />
        </Suspense>
      </Canvas>
    );
  }
  const list = focus ? CAST.filter((c) => c.name === focus) : CAST;
  const cols = focus ? 1 : 4;
  const spacing = focus ? 0 : 1.55;
  return (
    <Canvas
      shadows
      dpr={1}
      camera={{ position: focus ? [0, 1.15, 4.6] : [0, 1.9, 9.8], fov: 42 }}
      onCreated={({ camera }) => camera.lookAt(0, 0.95, 0)}
    >
      <color attach="background" args={["#1a1418"]} />
      <ambientLight intensity={0.55} color="#ffe6c8" />
      <directionalLight position={[3, 6, 5]} intensity={2.2} color="#ffd9a0" castShadow />
      <directionalLight position={[-4, 3, -3]} intensity={0.7} color="#8fa8d8" />
      <pointLight position={[0, 2.6, 3]} intensity={22} color="#ffc08a" distance={10} />
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.01, 0]} receiveShadow>
        <planeGeometry args={[20, 12]} />
        <meshStandardMaterial color="#241c20" roughness={0.95} />
      </mesh>
      {list.map((entry, i) => (
        <Slot
          key={entry.name}
          entry={entry}
          yaw={yaw}
          x={(i % cols) * spacing - ((cols - 1) * spacing) / 2}
          z={Math.floor(i / cols) * -2.6}
        />
      ))}
    </Canvas>
  );
}
