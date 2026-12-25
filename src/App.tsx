import {
  Component,
  Suspense,
  lazy,
  useCallback,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import {
  PerformanceMonitor,
  type PerformanceMonitorApi,
} from "@react-three/drei";
import KitchenScene from "./scene/KitchenScene";
import { LOOK } from "./scene/artDirection";
import { initialRatchet, nextDpr } from "./scene/adaptiveDpr";
import { createGovernor } from "./scene/frameQuality";
import { liteMode, probeRenderer } from "./scene/renderProbe";
import { useGame } from "./game/state";
import HUD from "./hud/HUD";
import BootOverlay from "./hud/BootOverlay";

const Telemetry =
  import.meta.env.DEV || import.meta.env.VITE_DIAGNOSTICS === "1"
    ? lazy(() => import("./scene/Telemetry"))
    : null;
const DebugDirector = lazy(() => import("./hud/DebugDirector"));
const CastViewer = lazy(() => import("./scene/CastViewer"));

function castMode(): boolean {
  try {
    return new URLSearchParams(location.search).get("debug") === "cast";
  } catch {
    return false;
  }
}

function dismissBootShell() {
  try {
    window.__booted = true;
    const el = document.getElementById("boot");
    if (el) {
      el.classList.add("done");
      setTimeout(() => el.remove(), 500);
    }
  } catch {
    /* never load-bearing */
  }
}

function liteParam(): string | null {
  try {
    return new URLSearchParams(location.search).get("lite");
  } catch {
    return null;
  }
}

/** A failed frame must read as a message with a retry, never a black void. */
class FrameBoundary extends Component<
  { children: ReactNode },
  { failed: boolean; message: string }
> {
  state = { failed: false, message: "" };
  static getDerivedStateFromError(err: unknown) {
    return {
      failed: true,
      message: err instanceof Error ? err.message : String(err),
    };
  }
  componentDidCatch(err: unknown) {
    console.error("[frame]", err);
  }
  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <div className="frame-fallback" role="alert">
        <div className="ff-card">
          <div className="ff-head">THE PASS WENT DARK</div>
          <div className="ff-body">
            The 3D pass failed to start
            {this.state.message ? ` (${this.state.message.slice(0, 120)})` : ""}
            . Your residency is safe — the brigade is holding.
          </div>
          <button className="btn" onClick={() => location.reload()}>
            RELIGHT THE PASS
          </button>
        </div>
      </div>
    );
  }
}


// 0.5 instead of 0.85: a machine that stalls even at 0.85 (37–43 fps reported
// on a laptop import — 4.4 M px at DPR 1.5) only had one rung left to fall.
// The ratchet still only steps down on a sustained stretch under the band and
// only renders this low when 0.75 was not enough.
const ADAPTIVE_DPR_FLOOR = 0.5;
// software renderers start on the lite pass: cheaper from the first frame,
// never a mid-service light toggle (which recompiles every shader)
const LITE_DPR_FLOOR = 0.4;
const LITE_DPR_START = 0.6;
const adaptiveBounds = (): [number, number] => [50, 59];

/**
 * Resolution only ratchets down within a night — see `adaptiveDpr.ts`. The
 * monitor is remounted per night (`key={night}`), so the next service starts
 * from full resolution and a fresh sample window.
 */
function qualityMode(): "hysteresis" | "ratchet" {
  try {
    return new URLSearchParams(location.search).get("quality") === "hysteresis"
      ? "hysteresis"
      : "ratchet";
  } catch {
    return "ratchet";
  }
}

function HysteresisGovernor({ floor }: { floor: number }) {
  const setDpr = useThree((state) => state.setDpr);
  const initialDpr = useThree((state) => state.viewport.initialDpr);
  const governor = useRef(createGovernor());
  useFrame((_, dt) => {
    const decision = governor.current.push(dt);
    if (!decision) return;
    setDpr(Math.max(floor, initialDpr * governor.current.applied));
  });
  return null;
}

function AdaptiveResolution({ floor }: { floor: number }) {
  const setDpr = useThree((state) => state.setDpr);
  const initialDpr = useThree((state) => state.viewport.initialDpr);
  const ratchet = useRef(initialRatchet(initialDpr));
  // ?quality=hysteresis opts into the governor; the ratchet stays the default
  // and the take-back until a measured comparison says otherwise
  if (qualityMode() === "hysteresis") return <HysteresisGovernor floor={floor} />;
  const onChange = useCallback(
    (api: PerformanceMonitorApi) => {
      const next = nextDpr(
        ratchet.current,
        api.factor,
        initialDpr,
        floor,
      );
      if (next === ratchet.current) return;
      ratchet.current = next;
      setDpr(next.applied);
    },
    [initialDpr, setDpr, floor],
  );
  return (
    <PerformanceMonitor
      factor={1}
      bounds={adaptiveBounds}
      // 9 of 10 windows, not drei's 0.75 default: a downshift needs a sustained
      // stretch below the band, so a single hitch never resizes the canvas
      threshold={0.85}
      // one decision per sustained stretch, not a 0.1 walk with five resizes
      step={0.25}
      onChange={onChange}
    />
  );
}

function captureDpr(): number | null {
  try {
    const q = new URLSearchParams(location.search);
    if (!q.has("capture")) return null;
    const requested = Number(q.get("capture"));
    const dpr = requested > 0 ? requested : 1;
    return Math.min(LOOK.maxDpr, Math.max(ADAPTIVE_DPR_FLOOR, dpr));
  } catch {
    return null;
  }
}

function DebugProps() {
  const [errors, setErrors] = useState<string[] | null>(null);
  useEffect(() => {
    try {
      const q = new URLSearchParams(location.search);
      if (q.get("debug") !== "props") return;
      setErrors(
        (window as unknown as { __propErrors?: string[] }).__propErrors ?? [
          "no prop errors recorded",
        ],
      );
    } catch {
      /* ignore */
    }
  }, []);
  if (!errors) return null;
  return (
    <div className="prop-debug">
      PROP DEBUG — {errors.length} skipped: {errors.join(" · ").slice(0, 400)}
    </div>
  );
}

export default function App() {
  const [probe] = useState(probeRenderer);
  const [fixedCaptureDpr] = useState(captureDpr);
  const [lite] = useState(() => liteMode(liteParam(), probe.renderer));
  const [cast] = useState(castMode);
  const night = useGame((s) => s.career.night);
  useEffect(() => {
    dismissBootShell();
  }, []);
  // film harness (dev only, stripped from production builds): the capture
  // script drives the real store rather than synthesising events
  useEffect(() => {
    if (!import.meta.env.DEV) return;
    (window as unknown as { __game?: typeof useGame }).__game = useGame;
  }, []);
  // deterministic replay stepper (dev only, stripped from production builds)
  useEffect(() => {
    if (!import.meta.env.DEV) return;
    let alive = true;
    let dispose: (() => void) | undefined;
    import("./game/replay").then((m) => {
      if (alive) dispose = m.installReplay(useGame);
    });
    return () => {
      alive = false;
      dispose?.();
    };
  }, []);

  if (!probe.gl) {
    dismissBootShell();
    return (
      <div className="frame-fallback" role="alert">
        <div className="ff-card">
          <div className="ff-head">THIS KITCHEN NEEDS WEBGL</div>
          <div className="ff-body">
            Your browser blocked the 3D pass (private mode, old device, or
            disabled hardware acceleration). The game can't plate without it.
          </div>
          <button className="btn" onClick={() => location.reload()}>
            TRY AGAIN
          </button>
        </div>
      </div>
    );
  }

  if (cast) {
    dismissBootShell();
    return (
      <FrameBoundary>
        <Suspense fallback={null}>
          <CastViewer />
        </Suspense>
      </FrameBoundary>
    );
  }

  return (
    <FrameBoundary>
      <Canvas
        // "percentage" is PCF shadow mapping. The bare `shadows` flag asks for
        // PCFSoftShadowMap, which three r187 removed: it fell back to PCF at
        // startup and logged a warning, so the type now says what actually runs.
        // software-rendered machines boot with no shadow pass and no MSAA
        shadows={lite ? false : "percentage"}
        dpr={
          fixedCaptureDpr ??
          (lite
            ? ([LITE_DPR_FLOOR, LITE_DPR_START] as [number, number])
            : ([ADAPTIVE_DPR_FLOOR, LOOK.maxDpr] as [number, number]))
        }
        camera={{ position: [0, 3.6, 7.3], fov: 40, near: 0.1, far: 60 }}
        gl={{ antialias: !lite, powerPreference: "high-performance" }}
      >
        {!fixedCaptureDpr && (
          <AdaptiveResolution
            key={night}
            floor={lite ? LITE_DPR_FLOOR : ADAPTIVE_DPR_FLOOR}
          />
        )}
        <Suspense fallback={null}>
          <KitchenScene />
        </Suspense>
        {Telemetry && (
          <Suspense fallback={null}>
            <Telemetry />
          </Suspense>
        )}
      </Canvas>
      <HUD />
      <BootOverlay />
      <DebugProps />
      <Suspense fallback={null}>
        <DebugDirector />
      </Suspense>
    </FrameBoundary>
  );
}

declare global {
  interface Window {
    __booted?: boolean;
    __propErrors?: string[];
  }
}
