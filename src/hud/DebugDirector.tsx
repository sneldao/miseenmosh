import { useEffect, useState } from "react";
import { useGame } from "../game/state";
import { selectShot } from "../game/cameraDirector";
import { buildBoard, debugNodeFor } from "../game/blackboard";
import { stageOfCook } from "../game/brigadeBT";
import { spikeStrengths } from "../game/mood";

/** DEV/query-only viewfinder + BT debugger (phantom viewfinder + limbo debugger).
 *  Gated by `?debug=director` — hidden in normal play, zero sim impact.
 *  Shows the desired camera shot, the shared board, and each cook's live
 *  BT branch so a playtest can read intent, not stats. */
export default function DebugDirector() {
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    try {
      setVisible(
        new URLSearchParams(location.search).get("debug") === "director",
      );
    } catch {
      setVisible(false);
    }
  }, []);
  const phase = useGame((s) => s.phase);
  const firstPerson = useGame((s) => s.firstPerson);
  const paused = useGame((s) => s.paused);
  const openingStep = useGame((s) => s.openingStep);
  const inspecting = useGame((s) => s.inspecting);
  const stance = useGame((s) => s.stance);
  const guests = useGame((s) => s.guests);
  const cooks = useGame((s) => s.cooks);
  const serviceTime = useGame((s) => s.serviceTime);
  const sauce = useGame((s) => s.sauce);
  const runner = useGame((s) => s.runner);
  const tickets = useGame((s) => s.tickets);
  if (!visible) return null;

  const critic = guests.find((g) => g.isCritic);
  const edgeStations = cooks
    .filter(
      (c) => !c.walkedOut && (c.burning || c.morale < 25 || c.overloadT > 5),
    )
    .map((c) => c.station);
  const shot = selectShot({
    phase,
    firstPerson,
    paused,
    openingStep,
    inspecting,
    stance,
    criticTell: !!critic?.tellKind,
    criticTable: critic?.table ?? null,
    brigadeEdge: edgeStations.length > 0,
    edgeStations,
  });
  const board = buildBoard({ tickets, sauce, runner, guests, serviceTime });

  return (
    <div
      className="director-debug"
      style={{
        position: "fixed",
        left: 8,
        top: 8,
        zIndex: 80,
        fontSize: 11,
        lineHeight: 1.4,
        background: "rgba(8,10,12,.88)",
        color: "#cfe3d8",
        border: "1px solid rgba(120,200,160,.35)",
        borderRadius: 4,
        padding: "6px 8px",
        maxWidth: 340,
        pointerEvents: "none",
        fontFamily: "monospace",
        whiteSpace: "pre-wrap",
      }}
    >
      <div>
        CAM {shot.name} p{shot.priority} pos[
        {shot.pos.map((n) => n.toFixed(1)).join(",")}] look[
        {shot.look.map((n) => n.toFixed(1)).join(",")}] fov{shot.fov}
      </div>
      <div>
        BOARD st[{board.ticketsByStation.join("/")}] sauce
        {board.sauceActive ? "Y" : "-"} run
        {board.runnerActive ? "Y" : "-"} crit
        {board.criticTell ? `T${board.criticTable}` : "-"}
      </div>
      {cooks.map((c) => {
        const bb = {
          morale: c.morale,
          overloadT: c.overloadT,
          grudge: c.grudge,
          burning: c.burning,
          trauma: c.trauma,
          walkedOut: c.walkedOut,
          working: false,
          spikes: spikeStrengths(c.spikes, serviceTime),
        };
        const st = stageOfCook(bb);
        const node = debugNodeFor({
          walkedOut: c.walkedOut,
          burning: c.burning,
          morale: c.morale,
          overloadT: c.overloadT,
          grudge: c.grudge,
          spikes: {
            anger: bb.spikes.anger,
            panic: bb.spikes.panic,
            strain: bb.spikes.strain,
          },
        });
        return (
          <div key={c.id}>
            {c.name} {st.stage}({st.reason}) :: {node}
          </div>
        );
      })}
    </div>
  );
}
