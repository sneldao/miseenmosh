import { Suspense, useMemo } from "react";
import { Canvas } from "@react-three/fiber";
import { Html } from "@react-three/drei";
import CharacterGLB from "./CharacterGLB";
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

export default function CastViewer() {
  const [focus, yaw] = useMemo(() => {
    try {
      const q = new URLSearchParams(location.search);
      return [q.get("focus"), Number(q.get("yaw") ?? 0)];
    } catch {
      return [null, 0];
    }
  }, []);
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
