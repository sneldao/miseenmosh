import { useEffect, useMemo, useRef, useState } from "react";
import {
  useGame,
  useGameEq,
  tierName,
  BOARD,
  Ticket,
  VENUES,
  loadLegends,
  Cook,
  petraOpeningReply,
  consumeBriefingBookRequest,
  shiftIntroPending,
  markShiftIntroSeen,
  Stance,
  STANCE_ORDER,
  SERVICE_LEN,
} from "../game/state";
import { resolveSauceAction } from "../game/actionGuard";
import { deriveMood, spikeStrengths } from "../game/mood";
import { stageOfCook } from "../game/brigadeBT";
import { morningCards } from "../game/beats";
import {
  dishProfile,
  plateObservations,
  correctionNeeded,
  CORRECTION_LABEL,
  currentWellingtonRecipe,
  WELLINGTON_FINISHES,
  type RecipeFinish,
} from "../game/culinary";
import { readyOg, ogHandleNow, onOgHandle } from "../game/og";
import { petraCoachingNote, reviewNarration } from "../game/serviceReview";
import { namedMoments, receiptText } from "../game/receipt";
import { nightContract, lowestMoraleCook } from "../game/nightArc";
import {
  CUISINES,
  SEASON,
  THEMES,
  themeForNight,
  type SeasonTheme,
} from "../game/season";
import { sideOrderFor, nearMissLine, formatReceiptStars } from "../game/serviceScore";
import { buildEnding } from "../game/ending";
import { ticketVisualSig, sameTickets } from "../game/ticketSig";
import { speakBaked, speakReview, voiceEnabled, setVoiceEnabled } from "../game/voice";
import { sfx } from "../game/sound";
import { preloadKitchenModels } from "../scene/preloadModels";
import { LIVING_PASS, SIGNATURE_SERVICE } from "../scene/livingPass";
import { INTRO } from "../game/introCopy";
import stampServe from "../../assets/recraft/vector/stamp-serve.svg";
import stampBack from "../../assets/recraft/vector/stamp-send-back.svg";
import stampSmash from "../../assets/recraft/vector/stamp-smash.svg";
import lineupArt from "../../assets/recraft/cast-gilliam/title-lineup-1k.webp";
import castPetra from "../../assets/recraft/cast-gilliam/petra-512.webp";
import castDimitri from "../../assets/recraft/cast-gilliam/dimitri-512.webp";
import castAnwar from "../../assets/recraft/cast-gilliam/anwar-512.webp";
import castBeefcakes from "../../assets/recraft/cast-gilliam/beefcakes-512.webp";
import castCritic from "../../assets/recraft/cast-gilliam/critic-512.webp";
import castFishmonger from "../../assets/recraft/cast-gilliam/fishmonger-512.webp";
import castCommis from "../../assets/recraft/cast-gilliam/commis-512.webp";
import marketSign from "../../assets/recraft/paper-cookery/market-sign-512.webp";
import wellingtonPrint from "../../assets/recraft/food-lino/wellington-q80.webp";
import { CRITIC_CARDS } from "../game/criticCards";
import { CRITICS } from "../game/critics";
import { tellStage } from "../game/attention";
import { TASTE_CLOSE_GUARD_MS, previewPlate } from "../game/taste";
import { statedRequirements } from "../game/docketGoals";
import { TasteAxes, TasteInvite, TasteVignette, TASTE_BAND_LABEL } from "./TasteVignette";
import { TakeoverInvite, TakeoverVignette, TAKEOVER_CLOSE_GUARD_MS } from "./TakeoverVignette";
import receiptPaper from "../../assets/fal/artifacts/receipt-slice.webp";

const CAST_IMG: Record<string, string> = {
  PETRA: castPetra,
  DIMITRI: castDimitri,
  ANWAR: castAnwar,
};
const FEUD_ART: Record<string, string> = {
  beefcakes: castBeefcakes,
  critic: castCritic,
  fishmonger: castFishmonger,
};
const FEUD_ALT: Record<string, string> = {
  beefcakes: "BEEFCAKES — protein dealer",
  critic: "THE PRESS — hungry for the best",
  fishmonger: "THE FISH VAN — still cold",
};
const CAST_INTRO: Record<string, string> = {
  PETRA: "runs grill. Do not touch her tongs.",
  DIMITRI: "runs sauté. He's seen things.",
  ANWAR: "runs pastry. Fragile. Handle with care.",
};
const moodOf = (c: Cook) =>
  c.walkedOut
    ? "walked out"
    : (c.mood ?? deriveMood({ ...c, working: false })).toLowerCase();
/** Inspectable-agent tooltip: names the BT stage + reason without changing the visible word. */
const stageTip = (c: Cook) => {
  try {
    const r = stageOfCook({
      morale: c.morale,
      overloadT: c.overloadT,
      grudge: c.grudge,
      burning: c.burning,
      trauma: c.trauma,
      walkedOut: c.walkedOut,
      working: false,
      spikes: spikeStrengths(c.spikes, useGame.getState().serviceTime),
    });
    return `${r.stage} — ${r.reason}`;
  } catch {
    return moodOf(c);
  }
};

/** A stat that earns its number: counts up once on mount, then holds.
 *  Reduced motion reads the number straight away. */
function CountUp({ value }: { value: number }) {
  const [shown, setShown] = useState(() =>
    typeof window !== "undefined" &&
    window.matchMedia?.("(prefers-reduced-motion: reduce)").matches
      ? value
      : 0,
  );
  const raf = useRef(0);
  useEffect(() => {
    const reduced = window.matchMedia?.(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    if (reduced || value === 0) {
      setShown(value);
      return;
    }
    const t0 = performance.now();
    const dur = 700;
    const step = (t: number) => {
      const k = Math.min(1, (t - t0) / dur);
      setShown(Math.round(value * (1 - Math.pow(1 - k, 3))));
      if (k < 1) raf.current = requestAnimationFrame(step);
    };
    raf.current = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf.current);
  }, [value]);
  return <>{shown}</>;
}

/** Charge-and-release scream: hold Space, the meter fills, let go. */
function useScreamCharge() {
  const [charge, setCharge] = useState(0);
  const start = useRef(0);
  const on = useRef(false);
  useEffect(() => {
    let raf = 0;
    const loop = () => {
      if (!on.current) return;
      setCharge(Math.min(1.4, (performance.now() - start.current) / 900));
      raf = requestAnimationFrame(loop);
    };
    const down = (e: KeyboardEvent) => {
      if (e.key !== " " || e.repeat) return;
      const s = useGame.getState();
      if (s.phase !== "service" || s.paused || s.openingStep || s.glossary)
        return;
      e.preventDefault();
      if (on.current) return;
      on.current = true;
      start.current = performance.now();
      setCharge(0.02);
      raf = requestAnimationFrame(loop);
    };
    const release = () => {
      if (!on.current) return;
      on.current = false;
      cancelAnimationFrame(raf);
      const s = useGame.getState();
      const p = Math.max(
        0.2,
        Math.min(1.4, (performance.now() - start.current) / 900),
      );
      setCharge(0);
      if (s.phase === "service" && !s.paused && !s.glossary) s.scream(p);
    };
    const up = (e: KeyboardEvent) => {
      if (e.key !== " ") return;
      e.preventDefault();
      release();
    };
    const blur = () => {
      on.current = false;
      cancelAnimationFrame(raf);
      setCharge(0);
    };
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    window.addEventListener("blur", blur);
    return () => {
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
      window.removeEventListener("blur", blur);
      cancelAnimationFrame(raf);
    };
  }, []);
  return charge;
}

/** The meter is its own component on purpose: useScreamCharge setStates every
 *  frame the key is held, and a meter living in the HUD root re-rendered the
 *  whole overlay at 60 Hz — the exact motion a mid-service scream used to
 *  cost, coming out as judder precisely when the room is busiest.
 *
 *  It is always mounted (the hook owns the Space listeners), and only the
 *  visible half is gated — so a scream still charges during the opening step,
 *  which it could before this moved out of the root. */
function ScreamMeter({ visible }: { visible: boolean }) {
  const charge = useScreamCharge();
  if (!visible || charge <= 0) return null;
  return (
    <div className={`charge ${charge > 1.05 ? "over" : ""}`}>
      <div
        className="chargefill"
        style={{ width: `${Math.min(100, (charge / 1.4) * 100)}%` }}
      />
      <span className="chargelabel">
        {charge > 1.05 ? "TOO LONG" : charge > 0.75 ? "ROAR" : "INHALE"}
      </span>
    </div>
  );
}

function usePointerLocked() {
  const [locked, setLocked] = useState(false);
  useEffect(() => {
    const h = () => setLocked(!!document.pointerLockElement);
    document.addEventListener("pointerlockchange", h);
    h();
    return () => document.removeEventListener("pointerlockchange", h);
  }, []);
  return locked;
}

const STAMP_IMG: Record<string, string> = {
  SERVED: stampServe,
  "SENT BACK": stampBack,
  SMASHED: stampSmash,
};

const STATION_COLOR = ["#a8322a", "#b07a2a", "#3a6a9a"];
const STATION_NAME = ["GRILL", "SAUTÉ", "PASTRY"];

/** The held plate: physical evidence + the calls on it. No tier labels —
 *  observations come from the plate's actual condition. */
function PassPanel({
  plate,
  firstPerson,
}: {
  plate: Ticket;
  firstPerson: boolean;
}) {
  const judge = useGame((s) => s.judge);
  const runTable = useGame((s) => s.runTable);
  const correctPlate = useGame((s) => s.correctPlate);
  const turnPlate = useGame((s) => s.turnPlate);
  const setInspecting = useGame((s) => s.setInspecting);
  const inspecting = useGame((s) => s.inspecting);
  const correction = useGame((s) => s.correction);
  const request = useGame((s) => s.request);
  const night = useGame((s) => s.career.night);
  const vow = useGame((s) => s.career.vow ?? null);
  const goalPin = useGame((s) => s.goalPin);
  const requestMod = request?.ticketId === plate.id ? request.mod : null;
  const requirements = statedRequirements({
    dish: plate.dish,
    table: plate.table,
    requestMod,
    night,
    vow,
  });
  // count and whisk progress as derived values: the raw ticket list and the
  // running clock repaint ten times a second otherwise
  const peers = useGame(
    (s) =>
      s.tickets.filter((t) => t.state === "ready" && t.table === plate.table)
        .length,
  );
  const correcting = correction?.ticketId === plate.id ? correction : null;
  const whiskProgress = useGame((s) => {
    if (!correcting) return 0;
    const f = Math.max(
      0,
      Math.min(
        1,
        (s.serviceTime - correcting.startedAt) /
          Math.max(0.01, correcting.endsAt - correcting.startedAt),
      ),
    );
    return Math.round(f * 20) / 20;
  });
  const progress = whiskProgress;
  const condition = plate.condition;
  const observations = condition
    ? plateObservations(plate.dish, condition)
    : [];
  const split = condition?.sauce === "split";
  const contributor = plate.recipeContributor;
  const finish = condition?.recipeFinish ?? plate.recipeFinish;
  const needed = condition ? correctionNeeded(plate.dish, condition) : null;
  return (
    <div
      className={`pass-actions pass-panel${inspecting ? " inspecting" : ""}${firstPerson ? " fp" : ""}`}
    >
      <div className="pp-info">
        {goalPin && (
          <div className="goal-pin" title="First committed goal of the night">
            PINNED · {goalPin.label}
          </div>
        )}
        <div className="plate-note">
          {plate.dish}
          {finish === "herb" ? " · herb finish" : ""}
          {contributor ? ` — ${contributor}'s recipe` : ""}
        </div>
        {/* the defect is what inspection buys: a blind pass sees a plate,
            not a diagnosis — the +3 bravado on nerve is the trade */}
        {inspecting && observations[0] && (
          <div className="plate-obs">{observations[0]}</div>
        )}
      </div>
      {inspecting && (
        <div className="plate-inspect">
          {(() => {
            if (!plate.condition) return null;
            const pv = previewPlate(plate.dish, plate.condition);
            return (
              <div className={`taste-preview is-${pv.band}`}>
                <div className="taste-preview-head">
                  <span className="taste-preview-label">THE TABLE WILL SAY</span>
                  <span className="taste-band">{TASTE_BAND_LABEL[pv.band]}</span>
                </div>
                <div className="taste-preview-line">{pv.verdict}</div>
                <TasteAxes axes={pv.axes} />
              </div>
            );
          })()}
          {observations.slice(1).map((o) => (
            <div key={o} className="plate-obs">
              {o}
            </div>
          ))}
          <div className="docket-reqs">
            {requirements.map((r) => (
              <span key={r.id} className={`goal-chip is-${r.id}`}>
                {r.text}
              </span>
            ))}
          </div>
          <button
            className="btn ghost sm"
            onClick={() => turnPlate(Math.PI / 4)}
          >
            TURN
          </button>
        </div>
      )}
      <div className="plate-verbs">
        {peers > 0 && (
          <button
            className="btn serve big"
            onClick={() => runTable(true)}
            disabled={!!correcting}
          >
            COMMIT TABLE {plate.table} · {peers + 1} PLATES
          </button>
        )}
        {split && (
          <button
            className="btn whisk"
            onClick={correctPlate}
            disabled={!!correcting}
          >
            {correcting ? (
              <>
                WHISKING…{" "}
                <span className="corrbar">
                  <span
                    className="corrfill"
                    style={{ width: `${progress * 100}%` }}
                  />
                </span>
              </>
            ) : (
              "BRING SAUCE TOGETHER"
            )}
          </button>
        )}
        <button className="btn" onClick={() => setInspecting(!inspecting)}>
          {inspecting ? "CLOSE" : "INSPECT"} <span className="kbd">I</span>
        </button>
        <button
          className="btn serve"
          onClick={() => judge("serve")}
          disabled={!!correcting}
        >
          SERVE <span className="kbd">S</span>
        </button>
        <button
          className="btn back"
          onClick={() => judge("sendback")}
          disabled={!!correcting}
          title={
            needed
              ? `Names the fault: ${CORRECTION_LABEL[needed]}. The table keeps waiting; the remake must be cooked again.`
              : "Nothing wrong with it — the table keeps waiting and the kitchen will remember."
          }
        >
          SEND BACK <span className="kbd">B</span>
        </button>
        <button
          className="btn smash"
          onClick={() => judge("smash")}
          disabled={!!correcting}
        >
          SMASH <span className="kbd">X</span>
        </button>
      </div>
    </div>
  );
}

function TicketCard({ t, hotkey }: { t: Ticket; hotkey?: number }) {
  const plateToPass = useGame((s) => s.plateToPass);
  const firePlate = useGame((s) => s.firePlate);
  const collectPlate = useGame((s) => s.collectPlate);
  const selectTicket = useGame((s) => s.selectTicket);
  const selectedTicketId = useGame((s) => s.selectedTicketId);
  // capacity gates as booleans: their tickets change identity every tick,
  // the gate itself flips rarely, and a card should not repaint for the clock
  const stationBusy = useGame(
    (s) =>
      t.state === "rail" &&
      s.tickets.some(
        (x) =>
          x.station === t.station &&
          (x.state === "plating" || x.state === "ready"),
      ),
  );
  const handsBusy = useGame(
    (s) => t.state === "ready" && s.tickets.some((x) => x.state === "pass"),
  );
  const cookName = useGame(
    (s) => s.cooks.find((c) => c.station === t.station)?.name ?? null,
  );
  const request = useGame((s) => s.request);
  const sauce = useGame((s) => s.sauce);
  const frac = Math.min(1, t.age / 55);
  const plating = t.state === "plating";
  const ready = t.state === "ready";
  // the sear: the last 30% of the cook glows gold — fire inside it (F or click).
  // The bar steps in twelfths (CSS smooths between steps) instead of following
  // every 0.1 s commit, and gold is its own boolean so the label flips exactly.
  const searFrac = useGame((s) => {
    if (!(plating && t.plateDur > 0)) return 0;
    const f = Math.max(0, Math.min(1, 1 - (t.plateAt - s.serviceTime) / t.plateDur));
    return Math.round(f * 12) / 12;
  });
  const golden = useGame((s) => {
    if (!(plating && t.plateDur > 0)) return false;
    return 1 - (t.plateAt - s.serviceTime) / t.plateDur >= 0.7;
  });
  const myReq = request?.ticketId === t.id ? request : null;
  const splitting = plating && sauce?.ticketId === t.id;
  const action = ready
    ? "COLLECT"
    : plating
      ? golden
        ? "FIRE — SEAR"
        : "FIRE EARLY"
      : "CALL";
  const disabled = stationBusy || handsBusy;
  const temp =
    ready && t.condition?.temperature && dishProfile(t.dish).servedHot
      ? t.condition.temperature
      : null;
  return (
    <button
      type="button"
      className={`ticket ${frac > 0.45 ? "aging" : ""} ${frac > 0.72 ? "dying" : ""} ${plating ? "plating" : ""} ${ready ? "ready" : ""} ${golden ? "golden" : ""} ${splitting ? "sauced" : ""} ${t.beat ? "beat" : ""} ${selectedTicketId === t.id ? "selected" : ""}`}
      disabled={disabled}
      onFocus={() => selectTicket(t.id)}
      onClick={() => {
        selectTicket(t.id);
        if (ready) collectPlate(t.id);
        else if (plating) firePlate(t.id);
        else plateToPass(t.id);
      }}
    >
      <div className="tno">
        TABLE {t.table} · #{t.id}
        {t.course ? <span className="tcourse">N°{t.course}</span> : null}
        {hotkey && <span className="kbd">{hotkey}</span>}
      </div>
      <div className="dish">{t.dish}</div>
      {myReq && (
        <div className="modline">
          {myReq.mod} T{myReq.table} ·{" "}
          {myReq.mod === "FAST" ? "<30s" : "GOLDEN"}
        </div>
      )}
      <div className="trow">
        <span className="chip" style={{ background: STATION_COLOR[t.station] }}>
          {STATION_NAME[t.station]}
          {cookName ? ` · ${cookName}` : ""}
        </span>
        <span className="tstate">
          {plating
            ? splitting
              ? "SPLIT [M]"
              : golden
                ? "SEAR [F]"
                : `PLATING…${t.sauce === "saved" ? " ✓" : ""}`
            : ready
              ? temp === "warm"
                ? "COOLING"
                : temp === "cold"
                  ? "COLD"
                  : "READY"
              : `${Math.floor(t.age)}s`}
        </span>
      </div>
      {plating ? (
        <div className="searbar">
          <div className="sear-goldzone" />
          <div
            className={`searfill${golden ? " gold" : ""}`}
            style={{ width: `${searFrac * 100}%` }}
          />
        </div>
      ) : (
        <div className="agebar" style={{ width: `${frac * 100}%` }} />
      )}
      <div className="taction">{action}</div>
    </button>
  );
}

function Milestone() {
  const milestoneAt = useGame((s) => s.milestoneAt);
  const milestoneText = useGame((s) => s.milestoneText);
  const [shown, setShown] = useState(0);
  useEffect(() => {
    if (milestoneAt) setShown(milestoneAt);
  }, [milestoneAt]);
  if (!shown || !milestoneText) return null;
  return (
    <div className="milestone" key={shown}>
      {milestoneText}
    </div>
  );
}

function Chorus() {
  const screamAt = useGame((s) => s.screamAt);
  const chorusText = useGame((s) => s.chorusText);
  const [shown, setShown] = useState(0);
  useEffect(() => {
    if (screamAt) setShown(screamAt);
  }, [screamAt]);
  if (!shown) return null;
  return (
    <div className="chorus" key={shown}>
      {chorusText}
    </div>
  );
}

function Stamp() {
  const stampText = useGame((s) => s.stampText);
  const stampAt = useGame((s) => s.stampAt);
  if (!stampAt || !stampText) return null;
  const cls =
    stampText === "SERVED"
      ? "ok"
      : stampText === "SENT BACK"
        ? "warn"
        : "violent";
  return (
    <div className={`stamp ${cls}`} key={stampAt}>
      {STAMP_IMG[stampText] ? (
        <img src={STAMP_IMG[stampText]} alt={stampText} />
      ) : (
        stampText
      )}
    </div>
  );
}

const VERB_RE =
  /(\([A-Z]\)|\bCORNER\b|\bFIRE\w*|\bWHISK\w*|\bSHOO\w*|\bSMASH\w*|\bJUDG\w*|\bCLOCK\w*|\bSPOT\w*|\bHANDS\b|\bREFUS\w*|\bCOMP\w*|(?<!STALL )86\w*)/i;
function rich(text: string) {
  return text.split(VERB_RE).map((part, i) => {
    if (/^\([A-Z]\)$/.test(part))
      return (
        <span key={i} className="kbd">
          {part}
        </span>
      );
    if (VERB_RE.test(part))
      return (
        <b key={i} className="verb">
          {part}
        </b>
      );
    return <span key={i}>{part}</span>;
  });
}
/** One flash per interrupt, at the screen edge, in the interrupt's own
 *  colour: the eye catches a change peripherally before any line is read.
 *  Sound per interrupt already exists (hiss, gasp, flash, sting) — this is
 *  the visual half of the same channel contract. */
const EDGE_COLORS: Record<string, string> = {
  sauce: "#5aa0dc",
  request: "#dcaa50",
  runner: "#d25032",
  folklore: "#c0392b",
  fire: "#ff5a28",
};
function EdgePulse() {
  const sauce = useGame((s) => s.sauce);
  const request = useGame((s) => s.request);
  const runner = useGame((s) => s.runner);
  const folklore = useGame((s) => s.folklore);
  const fire = useGame((s) => !!s.sideFlags && s.sideFlags.fire);
  const [color, setColor] = useState<string | null>(null);
  const last = useRef<string[]>([]);
  useEffect(() => {
    const cur = [
      String(!!sauce),
      `r:${request?.ticketId ?? "-"}`,
      `r:${runner?.at ?? "-"}`,
      String(!!folklore),
      String(!!fire),
    ];
    const kinds = ["sauce", "request", "runner", "folklore", "fire"];
    const hit = cur.findIndex(
      (v, i) => v !== last.current[i] && !/^(false|r:-)$/.test(v),
    );
    last.current = cur;
    if (hit < 0) return;
    setColor(EDGE_COLORS[kinds[hit]]);
    const t = setTimeout(() => setColor(null), 260);
    return () => clearTimeout(t);
  }, [sauce, request, runner, folklore, fire]);
  if (!color) return null;
  return (
    <div
      className="edge-pulse"
      style={{ boxShadow: `inset 0 0 90px ${color}66, inset 0 0 24px ${color}99` }}
    />
  );
}

function Ticker() {
  const feed = useGame((s) => s.feed);
  return (
    <div className="ticker">
      {feed.slice(-3).map((f) => (
        <div key={f.id} className={`line ${f.kind}`}>
          {rich(f.text)}
        </div>
      ))}
    </div>
  );
}

const MENU_DISHES = [
  "Scallop, one",
  "Beef Wellington",
  "Red mullet, crying",
  "Risotto (stood up)",
  "Lamb sauce (missing)",
  "Pommes purée",
  "Foie torchon",
  "Soufflé (weeping)",
  "Tart of the day",
];

function MenuPicker({
  onPick,
}: {
  featured?: string | null;
  onPick: (f: string, r: string) => void;
}) {
  const [f, setF] = useState(MENU_DISHES[1]);
  const [r, setR] = useState(MENU_DISHES[4]);
  return (
    <div className="lot">
      <span className="lname">FEATURE</span>
      <select value={f} onChange={(e) => setF(e.target.value)}>
        {MENU_DISHES.map((d) => (
          <option key={d} value={d}>
            {d}
          </option>
        ))}
      </select>
      <span className="lname">REST</span>
      <select value={r} onChange={(e) => setR(e.target.value)}>
        {MENU_DISHES.map((d) => (
          <option key={d} value={d}>
            {d}
          </option>
        ))}
      </select>
      <button
        className="btn lbtn"
        disabled={f === r}
        onClick={() => onPick(f, r)}
      >
        SET MENU <span className="cost">feature +6 · rest off rail</span>
      </button>
    </div>
  );
}

function CriticCam() {
  const guests = useGame((s) => s.guests);
  const serviceTime = useGame((s) => s.serviceTime);
  const criticFlagged = useGame((s) => s.criticFlagged);
  const criticSpotted = useGame((s) => s.criticSpotted);
  const criticServed = useGame((s) => s.criticServed);
  const criticLeft = useGame((s) => s.criticLeft);
  const kidNoticed = useGame((s) => s.kidNoticed);
  const cg = guests.find((g) => g.isCritic);
  if (!cg) return null;
  const ago =
    cg.tellAt >= 0 ? Math.max(0, Math.round(serviceTime - cg.tellAt)) : -1;
  const stage = cg.tellAt >= 0 ? tellStage(serviceTime - cg.tellAt) : "quiet";
  const tellWord =
    stage === "eyes"
      ? "LOOKING"
      : stage === "turn"
        ? "TURNING"
        : stage === "body"
          ? "TELL!"
          : ago < 0
            ? "QUIET"
            : `LAST TELL ${ago}s`;
  const status = criticLeft ? "GONE" : criticServed > 0 ? "FED" : "EATING";
  return (
    <div
      className="critic-cam"
      title="A little red eye above the pass. Tell no one."
    >
      <span className="cam-dot" />
      CAM 3{kidNoticed ? " · NOTICED" : ""} · TABLE{" "}
      {criticFlagged && criticSpotted ? cg.table : "???"} · {cg.tells} TELL
      {cg.tells === 1 ? "" : "S"} · {tellWord} · {status}
    </div>
  );
}

function VowRibbon() {
  const vow = useGame((s) => s.career.vow);
  const turns101 = useGame((s) => s.table101Turns);
  if (!vow) return null;
  return (
    <div className="vow-ribbon">
      {vow === "star"
        ? "STAR VOW — no walks, clock them"
        : vow === "house"
          ? `HOUSE VOW — 101 turns ${turns101}/2`
          : "BRIGADE VOW — nobody walks"}
    </div>
  );
}

function FolkloreBar() {
  const folklore = useGame((s) => s.folklore);
  const answer = useGame((s) => s.answerFolklore);
  const move101 = useGame((s) => s.move101);
  const moved101 = useGame((s) => s.moved101);
  if (!folklore) return null;
  const label =
    folklore.kind === "return"
      ? "REFUSE WITH GRACE (D) / RE-FIRE (F)"
      : folklore.kind === "flash"
        ? "LET THEM POST — do nothing"
        : "FIX IT (R)";
  return (
    <div className="folklore-bar">
      <span>
        TABLE {folklore.table} — {label}
      </span>
      {folklore.kind !== "flash" && (
        <button className="btn" onClick={() => answer(true)}>
          ANSWER
        </button>
      )}
      {!moved101 && (
        <button className="btn ghost" onClick={move101}>
          MOVE 101 (T)
        </button>
      )}
    </div>
  );
}

function Brigade() {
  // morale eases every tick but prints as a bar and one threshold
  const cooks = useGameEq(
    (s) => s.cooks,
    (a, b) => {
      if (a === b) return true;
      if (a.length !== b.length) return false;
      for (let i = 0; i < a.length; i++) {
        const x = a[i];
        const y = b[i];
        if (
          x.id !== y.id ||
          x.name !== y.name ||
          x.walkedOut !== y.walkedOut ||
          x.burning !== y.burning ||
          x.grudge !== y.grudge ||
          Math.round(x.morale) !== Math.round(y.morale)
        ) {
          return false;
        }
      }
      return true;
    },
  );
  return (
    <div className="brigade">
      {cooks.map((c) => (
        <div
          key={c.id}
          className={`cook ${c.walkedOut ? "out" : ""} ${!c.walkedOut && c.morale < 25 ? "low" : ""} ${c.burning ? "burning" : ""}`}
        >
          <img
            className="cook-thumb"
            src={CAST_IMG[c.name] ?? castCommis}
            alt=""
            aria-hidden
          />
          <span className="cname">{c.name}</span>
          <div className="mbar">
            <div
              className="mfill"
              style={{
                width: `${c.morale}%`,
                background: c.morale > 45 ? "#c9a44a" : "#a8322a",
              }}
            />
          </div>
          {c.walkedOut && <span className="out-tag">WALKED</span>}
          {c.burning && <span className="out-tag fire">FIRE</span>}
          {!c.walkedOut && c.grudge && (
            <span className="out-tag grudge" title={c.grudge}>
              HOLDING ONE
            </span>
          )}
        </div>
      ))}
    </div>
  );
}

const STANCE_LABEL: Record<Stance, string> = {
  sinks: "SINKS",
  sauce: "SAUCE",
  pass: "PASS",
  room: "ROOM",
};

/** Walk the line: where the chef's body is. Night 1 the pass holds you. */
function StanceBar() {
  const stance = useGame((s) => s.stance);
  const setStance = useGame((s) => s.setStance);
  const night = useGame((s) => s.career.night);
  const openingStep = useGame((s) => s.openingStep);
  const guide = useGame((s) => s.guideTicketId != null);
  const locked = night < 2 || !!openingStep || guide;
  return (
    <div
      className="stancebar"
      title="Q / W walks the line · 0 back to the pass"
    >
      <span className="slabel">CHEF</span>
      {STANCE_ORDER.map((id) => (
        <button
          key={id}
          className={`btn sm ${stance === id ? "picked" : ""}`}
          disabled={locked || stance === id}
          onClick={() => setStance(id)}
          title={
            locked
              ? night < 2
                ? "the pass holds you tonight — from night 2, you walk"
                : "serve the first plate before you leave the pass"
              : id === "pass"
                ? "back to the pass (0)"
                : `walk to ${id} (Q / W)`
          }
        >
          {STANCE_LABEL[id]}
        </button>
      ))}
      {night < 2 && locked && <span className="scost">NIGHT 2</span>}
    </div>
  );
}

function ReviewCard() {
  const review = useGame((s) => s.review);
  const career = useGame((s) => s.career);
  const arcade = useGame((s) => s.arcade);
  const dailyKey = useGame((s) => s.dailyKey);
  const dayStreak = useGame((s) => s.dayStreak);
  const continueNext = useGame((s) => s.continueNext);
  const retryArcade = useGame((s) => s.retryArcade);
  const bookSeasonTour = useGame((s) => s.bookSeasonTour);
  const [copied, setCopied] = useState(false);
  const [copyFailed, setCopyFailed] = useState(false);
  if (!review) return null;
  const narration = reviewNarration(review);
  const moments = namedMoments(review);
  const card = receiptText(review, {
    arcade,
    dailyKey,
    night: career.night,
    venue: VENUES[career.venue].name,
    narration,
    signature: career.featuredDish ?? "Beef Wellington",
    dayStreak,
  });
  const copy = async () => {
    try {
      if (!navigator.clipboard) throw new Error("unavailable");
      await navigator.clipboard.writeText(card);
      setCopied(true);
      setCopyFailed(false);
    } catch {
      setCopied(false);
      setCopyFailed(true);
    }
  };
  return (
    <div className="review-wrap">
      <div className="review service-review receipt">
        {(() => {
          // stamp-first: the verdict lands as a stamp and fades, the way a
          // till slip gets marked — the eye gets the verdict before the words
          const tier =
            review.stars >= 4 ? "ok" : review.stars >= 1 ? "warn" : "violent";
          const word =
            review.stars >= 4
              ? "ACCLAIMED"
              : review.stars >= 3
                ? "NOTICED"
                : review.stars >= 1
                  ? "SEEN"
                  : "REJECTED";
          return (
            <div className={`stamp ${tier}`} aria-hidden>
              {word}
            </div>
          );
        })()}
        <div className="receipt-hero">
          <img
            className="receipt-dish"
            src={wellingtonPrint}
            alt=""
            aria-hidden
          />
          <div className="receipt-hero-text">
            <div className="rhead">
              {dailyKey
                ? `TODAY'S SERVICE — ${dailyKey} · ${VENUES[career.venue].name}`
                : arcade
                  ? `ARCADE SLICE — ${VENUES[career.venue].name}`
                  : `TONIGHT'S REVIEW — ${VENUES[career.venue].name}, NIGHT ${career.night}`}
            </div>
            <div className="stars">
              {"★".repeat(review.stars)}
              <span className="dim">{"☆".repeat(5 - review.stars)}</span>
            </div>
          </div>
        </div>
        {moments.length > 0 && (
          <div className="receipt-moments">
            {moments.map((m) => (
              <span key={m} className="receipt-moment">
                {m}
              </span>
            ))}
          </div>
        )}
        {(() => {
          // till-roll lines: label, dotted leader, number — the same shape a
          // receipt uses, so the arithmetic reads as arithmetic
          const lines: [string, string][] = [
            ["FOOD", `${Math.round(review.avgQuality)} · ${review.foodStars}/3`],
            [
              "SERVICE",
              `${Math.round(review.avgHospitality)} · ${review.hospitalityStars}/1`,
            ],
            ["BRIGADE", `${review.brigadeStars}/1`],
          ];
          if (review.penalties > 0) lines.push(["LOSSES", `−${review.penalties}`]);
          if (review.tasted && review.tasted.taken > 0) {
            const t = review.tasted;
            const beats = [
              t.nectar ? `${t.nectar} nectar` : "",
              t.delight ? `${t.delight} delight` : "",
              t.fine ? `${t.fine} fine` : "",
              t.horror ? `${t.horror} horror` : "",
            ].filter(Boolean);
            lines.push(["FIRST BITES", `${t.taken} taken${beats.length ? ` · ${beats.join(" · ")}` : ""}`]);
          }
          return (
            <div className="score-lines">
              {lines.map(([k, v]) => (
                <div className="rline" key={k}>
                  <span>{k}</span>
                  <span className="leader" />
                  <span>{v}</span>
                </div>
              ))}
              <div className="rline total">
                <span>STARS</span>
                <span className="leader" />
                <span>{formatReceiptStars(review)}</span>
              </div>
            </div>
          );
        })()}
        {(() => {
          const nm = nearMissLine(
            {
              served: review.covers,
              avgQuality: review.avgQuality,
              avgHospitality: review.avgHospitality,
              misses: review.misses,
              complaints: review.complaints,
              walkouts: review.walkouts,
            },
            review,
          );
          const l = loadLegends();
          const record =
            review.bestStreak > 0 &&
            l.bestStreak > review.bestStreak &&
            l.bestStreak - review.bestStreak <= 2
              ? `Your record ×${l.bestStreak} stands. Tonight ×${review.bestStreak}.`
              : null;
          if (!nm && !record) return null;
          return (
            <>
              {nm && <div className="nearmiss">{nm}</div>}
              {record && <div className="nearmiss record">{record}</div>}
            </>
          );
        })()}
        {review.headline && <div className="headline">{review.headline}</div>}
        {review.chefNod && (
          <div className="receipt-moments">
            <span className="receipt-moment gc-nod-badge">THE NOD</span>
          </div>
        )}
        {(() => {
          const note = petraCoachingNote({
            stars: review.stars,
            walkouts: review.walkouts,
            misses: review.misses,
            smashed: review.smashed,
            served: review.covers,
          });
          if (!note) return null;
          return (
            <button
              type="button"
              className="petra-chip"
              title="Click to hear Petra's note"
              onClick={() => speakBaked(note)}
            >
              <img className="petra-chip-face" src={castPetra} alt="PETRA" />
              <div className="petra-chip-word">
                <div className="ir-label">
                  PETRA <span className="petra-play" aria-hidden>♪</span>
                </div>
                <div className="petra-chip-line">&ldquo;{note}&rdquo;</div>
              </div>
            </button>
          );
        })()}
        {(() => {
          // the inspector payoff: the whole tell system resolves here, so it
          // stands on the card instead of hiding inside "Service details"
          const persona = career.criticPersona;
          if (!persona) return null;
          const spotted = review.spotted;
          return (
            <div className={`inspector-reveal${spotted ? " spotted" : ""}`}>
              <img
                className="inspector-face"
                src={CRITIC_CARDS[persona]}
                alt={spotted ? CRITICS[persona].name : "unidentified guest"}
              />
              <div className="inspector-word">
                <div className="ir-label">
                  {spotted ? "YOU CLOCKED THEM" : "THEY LEFT UNSEEN"}
                </div>
                <div className="ir-name">
                  {spotted ? CRITICS[persona].name : "UNIDENTIFIED"}
                </div>
                <div className="ir-note">
                  {spotted
                    ? `Wanted ${CRITICS[persona].preference.toLowerCase()}.`
                    : `They wanted ${CRITICS[persona].preference.toLowerCase()} — watch the tells next service.`}
                </div>
              </div>
            </div>
          );
        })()}
        <div className="rbtns main-action">
          {arcade ? (
            <button className="btn serve" onClick={bookSeasonTour}>
              BEGIN THE NINE NIGHTS <span className="kbd">↵</span>
            </button>
          ) : (
            <button className="btn serve" onClick={continueNext}>
              NEXT MORNING <span className="kbd">↵</span>
            </button>
          )}
        </div>
        {arcade && (
          <div className="rbtns">
            <button className="btn" onClick={retryArcade}>
              RUN IT AGAIN
            </button>
            <button className="btn ghost" onClick={continueNext}>
              BACK TO TITLE
            </button>
          </div>
        )}
        {arcade && <SeasonTeaser />}
        <details className="review-details">
          <summary>Service details</summary>
          <p className="incident">{review.incident}</p>
          {review.themeLine && (
            <p
              className={`incident guest-chef-note${review.chefNod ? " nod" : ""}`}
            >
              {review.chefNod && (
                <span className="gc-nod-mark">THE NOD · </span>
              )}
              {review.themeLine}
            </p>
          )}
          <div className="rlabel">WHAT FOLLOWS</div>
          <p className="consequence">{review.consequence}</p>
          <div className="critic-line">{review.criticVerdict}</div>
          {review.folkloreLine && (
            <div className="critic-line">{review.folkloreLine}</div>
          )}
          {review.sideLine && (
            <div className="board-line">{review.sideLine}</div>
          )}
          {review.vowLine && <div className="board-line">{review.vowLine}</div>}
          {review.betLine && <div className="board-line">{review.betLine}</div>}
          {review.cover && <div className="cover-line">{review.cover}</div>}
          <div className="rstats">
            <span>{review.covers} covers</span>
            <span>{review.misses} orders expired</span>
            <span>{review.sentBack} sent back</span>
            <span>{review.complaints} complaints</span>
            <span>{review.smashed} smashed</span>
            <span>{review.walkouts} walkouts</span>
            <span>{review.screams} screams</span>
            <span>streak ×{review.bestStreak}</span>
            {review.silent && <span>SILENT SERVICE ACCOLADE</span>}
            <span>inspector {review.spotted ? "CLOCKED" : "missed"}</span>
          </div>
          <div className="rfoot">
            EGO {Math.round(review.ego)} · {tierName(review.ego)}
          </div>
        </details>
        <div className="rbtns">
          <button className="btn" onClick={copy}>
            {copied ? "COPIED" : "COPY RECEIPT"}
          </button>
          <button
            className="btn"
            onClick={() => speakReview(review.stars, narration)}
            title="The critic reads it back"
          >
            READ IT ALOUD
          </button>
        </div>
        {copyFailed && (
          <div className="bwarn">Clipboard unavailable — copy failed.</div>
        )}
      </div>
    </div>
  );
}

function ServiceTools() {
  const toggleGlossary = useGame((s) => s.toggleGlossary);
  const togglePause = useGame((s) => s.togglePause);
  const paused = useGame((s) => s.paused);
  return (
    <div className="opening-tools">
      <button
        className="btn ghost"
        aria-label="Controls"
        onClick={toggleGlossary}
      >
        ?
      </button>
      <button
        className="btn ghost"
        aria-label={paused ? "Resume" : "Pause"}
        onClick={togglePause}
      >
        {paused ? "RESUME" : "PAUSE"}
      </button>
    </div>
  );
}

/** offered once the first plate is served: the pass is one click away */
function PassOffer({ onTake }: { onTake: () => void }) {
  return (
    <div className="pass-offer">
      <button className="btn serve big" onClick={onTake}>
        TAKE THE PASS
      </button>
      <div className="po-sub">
        The mouse looks around the room — the reticle names what a click does.
      </div>
    </div>
  );
}

/** the quiet night-1 lesson: the action itself is the prompt — no tutorial text */
function OpeningService() {
  const career = useGame((s) => s.career);
  const openingStep = useGame((s) => s.openingStep);
  const tickets = useGame((s) => s.tickets);
  const serviceTime = useGame((s) => s.serviceTime);
  const judge = useGame((s) => s.judge);
  const plateToPass = useGame((s) => s.plateToPass);
  const paused = useGame((s) => s.paused);
  const inspecting = useGame((s) => s.inspecting);
  const openingTurned = useGame((s) => s.openingTurned);
  const setInspecting = useGame((s) => s.setInspecting);
  const turnPlate = useGame((s) => s.turnPlate);
  const acknowledgeOpeningDefect = useGame((s) => s.acknowledgeOpeningDefect);
  const pass = tickets.find((t) => t.state === "pass");
  const rail = tickets.find((t) => t.state === "rail");
  const plating = tickets.find((t) => t.state === "plating");
  const observations = pass?.condition
    ? plateObservations(pass.dish, pass.condition)
    : [];
  const fault = pass?.condition
    ? correctionNeeded(pass.dish, pass.condition)
    : null;
  const openingReply =
    career.openingMemory?.night === 1
      ? petraOpeningReply(career.openingMemory.firstVerdict)
      : null;
  return (
    <>
      {openingStep === "serve" && pass && (
        <div className="pass-actions opening-actions">
          <button
            className="btn serve big"
            autoFocus
            onClick={() => judge("serve")}
          >
            SERVE → TABLE {pass.table}
          </button>
        </div>
      )}
      {openingStep === "call" && rail && (
        <div className="pass-actions opening-actions">
          <button
            className="btn docket-call"
            autoFocus
            onClick={() => plateToPass(rail.id)}
          >
            <span className="dtable">TABLE {rail.table}</span>
            <span className="ddish">{rail.dish}</span>
            <span className="daction">CALL</span>
          </button>
        </div>
      )}
      {openingStep === "judge" && plating && (
        <div className="opening-cooking">
          <span className="ocname">PETRA</span>
          <div className="ocbar">
            <div
              className="ocfill"
              style={{
                width: `${plating.plateDur > 0 ? Math.min(100, Math.max(0, (1 - (plating.plateAt - serviceTime) / plating.plateDur) * 100)) : 0}%`,
              }}
            />
          </div>
          <span className="oclabel">Cooking</span>
        </div>
      )}
      {openingStep === "inspect" && pass && (
        <div className="pass-actions opening-actions opening-inspect">
          <div className="mhead">TURN IT. NAME IT.</div>
          {!inspecting ? (
            <button
              className="btn serve big"
              autoFocus
              onClick={() => setInspecting(true)}
            >
              INSPECT IT <span className="kbd">I</span>
            </button>
          ) : (
            <>
              <div className="plate-std">{observations[0]}</div>
              <div className="plate-std">
                House standard: {dishProfile(pass.dish).standard}
              </div>
              <button
                className="btn"
                autoFocus
                onClick={() => turnPlate(Math.PI / 4)}
              >
                TURN THE PLATE
              </button>
              {openingTurned && fault && (
                <button className="btn back" onClick={acknowledgeOpeningDefect}>
                  NAME IT: {CORRECTION_LABEL[fault].toUpperCase()}
                </button>
              )}
            </>
          )}
        </div>
      )}
      {openingStep === "judge" && pass && !plating && (
        <div className="pass-actions opening-actions">
          <button
            className="btn serve"
            autoFocus
            onClick={() => judge("serve")}
          >
            SERVE <span className="kbd">S</span>
          </button>
          <button className="btn back" onClick={() => judge("sendback")}>
            SEND BACK <span className="kbd">B</span>
          </button>
          <button className="btn smash" onClick={() => judge("smash")}>
            SMASH <span className="kbd">X</span>
          </button>
        </div>
      )}
      {openingStep === "call" && openingReply && (
        <div className="opening-response" role="status">
          <span>PETRA</span>
          {openingReply}
        </div>
      )}
      {openingStep && !paused && (
        <div className="opening-keys">
          buttons first — hotkeys after your verdict
        </div>
      )}
      <Stamp />
      {paused && <div className="paused">PAUSED — P to resume</div>}
    </>
  );
}

/** First shift — the short introduction to the job, the loop and the hands.
 *  Three text cards once per device, before the first briefing: the title's
 *  one door used to drop a newcomer straight into a 150-second service with
 *  nobody having named the verbs. Skippable on every card, never shown again
 *  once finished or skipped. `?intro=0` is the take-back, `?intro=1` QA. */
function FirstShift({ onDone }: { onDone: () => void }) {
  const arcade = useGame((s) => s.arcade);
  const cooks = useGame((s) => s.cooks);
  const startService = useGame((s) => s.startService);
  const [step, setStep] = useState(0);
  const cards = INTRO.firstShift;
  const card = cards[step];
  const rows: readonly (readonly [string, string])[] = card.rows;
  const last = step === cards.length - 1;
  const finish = () => {
    markShiftIntroSeen();
    // the arcade intro ends on the door itself — no second card, no second click
    if (last && arcade) startService();
    else if (last) onDone();
    else setStep(step + 1);
  };
  const skip = () => {
    markShiftIntroSeen();
    onDone();
  };
  return (
    <div className="brief-wrap">
      <div
        key={step}
        className="brief quick-brief first-shift"
        role="dialog"
        aria-modal="true"
        aria-label={card.kicker}
      >
        <button className="fs-skip" onClick={skip}>
          SKIP INTRO
        </button>
        <div className="arcade-kicker">{card.kicker}</div>
        {step === 0 && (
          <div className="arcade-cast" aria-hidden>
            {cooks.map((c) => (
              <span key={c.id} className="arcade-cook">
                <img src={CAST_IMG[c.name] ?? castCommis} alt="" />
                <span>{c.name}</span>
              </span>
            ))}
          </div>
        )}
        <div className="fs-head">{card.head}</div>
        {card.lines.map((l) => (
          <div className="fs-line" key={l}>
            {l}
          </div>
        ))}
        {rows.length > 0 && (
          <div className="fs-rows">
            {rows.map(([k, v]) => (
              <div className="fs-row" key={k}>
                <span className="fs-keys">{k}</span>
                <span className="fs-val">{v}</span>
              </div>
            ))}
          </div>
        )}
        <div className="fs-dots" aria-hidden>
          {cards.map((_, i) => (
            <span key={i} className={i === step ? "on" : ""} />
          ))}
        </div>
        <button
          key={`go-${step}`}
          className="btn serve big"
          autoFocus
          onClick={finish}
        >
          {last && !arcade ? "CONTINUE" : card.cta} <span className="kbd">↵</span>
        </button>
      </div>
    </div>
  );
}

function Briefing() {
  const career = useGame((s) => s.career);
  const cooks = useGame((s) => s.cooks);
  const arcade = useGame((s) => s.arcade);
  // Night 1 has its own staged intro — the brigade, the contract, the house
  // rule — before the doors. The arcade slice is one service, so it earns
  // one screen: art, three facts, one button. After night 1, an unread
  // morning of confessionals auto-opens the book too — beats hidden in a
  // closed book are beats nobody sees.
  const sauceMemory = useGame((s) => s.sauceMemory);
  const [shiftIntro, setShiftIntro] = useState(() => shiftIntroPending());
  const [bookOpen, setBookOpen] = useState(
    (career.bookSeenNight ?? 0) < career.night &&
      morningCards(career, cooks, sauceMemory).length > 0,
  );
  if (shiftIntro) return <FirstShift onDone={() => setShiftIntro(false)} />;
  if (career.night === 1) return <NightOneBrief />;
  if (arcade) return <ArcadeBrief />;
  if (bookOpen) return <PrepBook onBack={() => setBookOpen(false)} />;
  return <QuickBrief onBook={() => setBookOpen(true)} />;
}

/** The 3-minute slice: the whole promise as a card you read in four seconds.
 *  No book, no beats, no decisions — the service itself is the tutorial. */
function ArcadeBrief() {
  const startService = useGame((s) => s.startService);
  const cooks = useGame((s) => s.cooks);
  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      if (e.key !== "Enter") return;
      if (
        e.target instanceof Element &&
        e.target.closest("button, summary, input, select, textarea, a")
      )
        return;
      e.preventDefault();
      startService();
    };
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, [startService]);
  return (
    <div className="brief-wrap">
      <div className="brief quick-brief arcade-brief">
        <div className="arcade-kicker">{INTRO.arcadeKicker}</div>
        <div className="arcade-cast" aria-hidden>
          {cooks.map((c) => (
            <span key={c.id} className="arcade-cook">
              <img src={CAST_IMG[c.name] ?? castCommis} alt="" />
              <span>{c.name}</span>
            </span>
          ))}
        </div>
        <div className="arcade-line">
          Read the plate. Call it. Keep the brigade.
        </div>
        <button className="btn serve big" autoFocus onClick={() => startService()}>
          OPEN THE DOORS <span className="kbd">↵</span>
        </button>
      </div>
    </div>
  );
}

/** Night 1 cold open: one scrollable card, one button, no decisions.
 *  The title, the brigade, the contract and the room read top-to-bottom;
 *  the house rule and the family meal now wait until a service has been seen. */
function NightOneBrief() {
  const cooks = useGame((s) => s.cooks);
  const startService = useGame((s) => s.startService);
  const canSave = useGame((s) => s.canSave);
  const [bookOpen, setBookOpen] = useState(() => consumeBriefingBookRequest());
  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      if (e.key !== "Enter") return;
      // a focused button/summary owns its activation — don't steal it
      if (
        e.target instanceof Element &&
        e.target.closest("button, summary, input, select, textarea, a")
      )
        return;
      e.preventDefault();
      startService();
    };
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, [startService]);
  if (bookOpen) return <PrepBook onBack={() => setBookOpen(false)} />;
  return (
    <div className="brief-wrap">
      <div className="brief quick-brief n1-single">
        <div className="bhead">{INTRO.n1Head}</div>
        <div className="bsub">{INTRO.n1Why}</div>
        <div className="cast row qcast">
          {cooks.map((c) => (
            <div
              key={c.id}
              className={`ccard qcook ${c.walkedOut ? "gone" : ""}`}
              title={`${c.name} — ${moodOf(c)} · skill ${Math.round(c.skill * 100)}`}
            >
              <img src={CAST_IMG[c.name] ?? castCommis} alt={c.name} />
              <span className="cname">{c.name}</span>
              {CAST_INTRO[c.name] && (
                <span className="intro">{CAST_INTRO[c.name]}</span>
              )}
            </div>
          ))}
        </div>
        <NightContractCard />
        {!canSave && (
          <div className="bwarn">
            Progress won&apos;t persist — this browser blocks storage.
          </div>
        )}
        <div className="qbtns">
          <button className="btn serve big" autoFocus onClick={() => startService()}>
            OPEN THE DOORS <span className="kbd">↵</span>
          </button>
          <button className="btn ghost" onClick={() => setBookOpen(true)}>
            KITCHEN BOOK
          </button>
        </div>
      </div>
    </div>
  );
}

/** one screen, one decision, one big button — the reading lives in the book */
/** Morning recipe call: one revision a night, with N3's credit decision explicit. */
function RecipeRow() {
  const career = useGame((s) => s.career);
  const cooks = useGame((s) => s.cooks);
  const developWellington = useGame((s) => s.developWellington);
  const current = currentWellingtonRecipe(career.recipeHistory);
  const tonight = career.recipeHistory?.find(
    (entry) => entry.night === career.night,
  );
  const stationCook = cooks.find((c) => c.station === 0 && !c.walkedOut);
  const [credit, setCredit] = useState<"shared" | "house">("shared");
  const pick = (finish: RecipeFinish) => developWellington(finish, credit);
  return (
    <div className="qrecipe">
      <div className="qrecipe-head">
        <img
          className="qrecipe-dish"
          src={wellingtonPrint}
          alt=""
          aria-hidden
        />
        <div className="qrecipe-main">
          <div className="mhead">
            {career.night === 3
              ? "THE WELLINGTON — WHOSE VOICE?"
              : `${stationCook?.name ?? "THE HOUSE"}'S WELLINGTON`}
          </div>
          {career.night === 3 && !tonight && (
            <div className="credit-choice">
              <button
                className={`btn lbtn ${credit === "shared" ? "picked" : ""}`}
                disabled={!stationCook}
                onClick={() => setCredit("shared")}
              >
                SHARE WITH {stationCook?.name ?? "THE GRILL"}
                <span className="cost">+8 morale · grudge cleared</span>
              </button>
              <button
                className={`btn lbtn ${credit === "house" ? "picked" : ""}`}
                onClick={() => setCredit("house")}
              >
                THE HOUSE TAKES IT
                <span className="cost">−10 morale · “credit taken”</span>
              </button>
            </div>
          )}
          <div className="qmeal-row">
            {(Object.keys(WELLINGTON_FINISHES) as RecipeFinish[]).map((finish) => (
              <button
                key={finish}
                className={`btn lbtn ${tonight?.finish === finish ? "picked" : ""}`}
                disabled={
                  !!tonight ||
                  (career.night === 3 && credit === "shared" && !stationCook)
                }
                onClick={() => pick(finish)}
              >
                {WELLINGTON_FINISHES[finish].name.toUpperCase()}
              </button>
            ))}
          </div>
          <div className="qrecipe-tags">
            {tonight ? (
              <span
                className="recipe-chip picked"
                title={WELLINGTON_FINISHES[tonight.finish].note}
              >
                {tonight.contributor} ·{" "}
                {WELLINGTON_FINISHES[tonight.finish].name.toUpperCase()}
              </span>
            ) : current ? (
              <span
                className="recipe-chip"
                title={WELLINGTON_FINISHES[current.finish].note}
              >
                ON PASS · {current.contributor} ·{" "}
                {WELLINGTON_FINISHES[current.finish].name.toUpperCase()}
              </span>
            ) : (
              <span className="recipe-chip">HOUSE STANDARD</span>
            )}
            {(career.lastSauceHelp?.night ?? -1) === career.night - 1 && (
              <span
                className="recipe-chip saved"
                title={`You brought ${career.lastSauceHelp!.cookName}'s ${career.lastSauceHelp!.dish} back together last night.`}
              >
                SAUCE SAVED · {career.lastSauceHelp!.cookName}
              </span>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

function NightContractCard() {
  const career = useGame((s) => s.career);
  const cooks = useGame((s) => s.cooks);
  const chooseAttention = useGame((s) => s.chooseAttention);
  const chooseRecovery = useGame((s) => s.chooseRecovery);
  const chooseSeating = useGame((s) => s.chooseSeating);
  const contract = nightContract(career.night);
  const weakest = lowestMoraleCook(cooks);
  const recoveryTarget =
    career.recovery?.night === 6 ? career.recovery.cookName : weakest?.name;
  return (
    <div className="night-contract">
      <div className="mhead">{contract.name.toUpperCase()}</div>
      <div className="ndilemma">{contract.dilemma}</div>
      <details className="ncond-fold">
        <summary>Terms</summary>
        <div className="ncondition">{contract.condition}</div>
      </details>
      {career.night === 4 && (
        <div className="night-choice">
          {career.attentionNight === 4 ? (
            <div className="ltaken">
              Attention spent on {career.attention?.toUpperCase()}.
            </div>
          ) : (
            <>
              <button
                className="btn lbtn"
                onClick={() => chooseAttention("regulars")}
              >
                THE REGULARS
                <span className="cost">their request comes first</span>
              </button>
              <button
                className="btn lbtn"
                onClick={() => chooseAttention("critic")}
              >
                THE CRITIC
                <span className="cost">their request comes first</span>
              </button>
              <button
                className="btn lbtn"
                onClick={() => chooseAttention("brigade")}
              >
                THE BRIGADE
                <span className="cost">
                  {weakest?.name ?? "the weakest cook"} steadies · +12 morale ·
                  trauma −1
                </span>
              </button>
            </>
          )}
        </div>
      )}
      {career.night === 6 && (
        <div className="night-choice">
          {career.recovery?.night === 6 ? (
            <div className="ltaken">
              {career.recovery.cookName}:{" "}
              {career.recovery.choice === "push"
                ? "pushed for skill, at a cost to morale"
                : "protected for morale and correction reliability"}
              .
            </div>
          ) : (
            <>
              <div className="ncondition">
                {recoveryTarget ?? "The weakest cook"} is running on empty.
              </div>
              <button
                className="btn lbtn"
                onClick={() => chooseRecovery("push")}
              >
                PUSH {recoveryTarget ?? "THEM"}
                <span className="cost">+4% skill · −12 morale</span>
              </button>
              <button
                className="btn lbtn"
                onClick={() => chooseRecovery("protect")}
              >
                PROTECT {recoveryTarget ?? "THEM"}
                <span className="cost">
                  +18 morale · trauma −1 · grudge cleared
                </span>
              </button>
            </>
          )}
        </div>
      )}
      {career.night === 7 && (
        <div className="night-choice">
          {career.seating101 ? (
            <div className="ltaken">
              101: {career.seating101.toUpperCase()}.
            </div>
          ) : (
            <>
              <button
                className="btn lbtn"
                onClick={() => chooseSeating("regulars")}
              >
                REGULARS TO 101
                <span className="cost">keep the ritual · 50s fuse</span>
              </button>
              <button
                className="btn lbtn"
                onClick={() => chooseSeating("press")}
              >
                PRESS TO 101
                <span className="cost">fast company · 40s fuse</span>
              </button>
              <button
                className="btn lbtn"
                onClick={() => chooseSeating("walkin")}
              >
                WALK-INS TO 101
                <span className="cost">big spend · 42s fuse</span>
              </button>
            </>
          )}
        </div>
      )}
    </div>
  );
}

function FeudPanel() {
  const career = useGame((s) => s.career);
  const feud = useGame((s) => s.feud);
  const feudChoice = useGame((s) => s.feudChoice);
  if (!feud) return null;
  return (
    <div className="night-feud">
      <img
        className="feudface"
        src={FEUD_ART[feud.actor] ?? castBeefcakes}
        alt={FEUD_ALT[feud.actor] ?? "BEEFCAKES"}
      />
      <div>
        <div className="mhead">TONIGHT&rsquo;S PROBLEM</div>
        <div className="ftext">{feud.text}</div>
        {feud.resolved ? (
          <div className="fout">{feud.outcome}</div>
        ) : (
          <div className="fbtns">
            {feud.options.map((option, i) => (
              <button
                key={i}
                className="btn fbtn"
                disabled={i === 0 && career.cash < (feud.cost ?? 0)}
                onClick={() => feudChoice(i)}
              >
                {option}
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

/** The house rule is a strategic commitment, so it waits until night 2 —
 *  after the player has actually run one service. One choice, no take-backs. */
function HouseRuleChoice() {
  const career = useGame((s) => s.career);
  const chooseMutator = useGame((s) => s.chooseMutator);
  return (
    <div className="market house-rule">
      <div className="mhead">HOUSE RULE — one twist, all residency</div>
      {career.mutator ? (
        <div className="ltaken">
          rule set:{" "}
          {career.mutator === "double_runners"
            ? "DOUBLE SHIFT"
            : career.mutator === "no_bin"
              ? "NO BIN"
              : career.mutator === "short_fuse"
                ? "SHORT FUSE"
                : "NONE"}
          . no take-backs.
        </div>
      ) : (
        <div className="house-rule-grid">
          <button
            className="btn lbtn"
            onClick={() => chooseMutator("double_runners")}
          >
            DOUBLE SHIFT
            <span className="cost">2× runners · all 9 nights</span>
          </button>
          <button className="btn lbtn" onClick={() => chooseMutator("no_bin")}>
            NO BIN
            <span className="cost">86 off · cook everything</span>
          </button>
          <button
            className="btn lbtn dim"
            onClick={() => chooseMutator("short_fuse")}
          >
            SHORT FUSE
            <span className="cost">20% faster walkouts</span>
          </button>
          <button className="btn lbtn" onClick={() => chooseMutator("none")}>
            NO HOUSE RULE
            <span className="cost">play it straight</span>
          </button>
        </div>
      )}
    </div>
  );
}

/** The family meal is one beat among several — it owns its own pick so the
 *  briefing doesn't carry state for a panel that may be closed. */
function FamilyMeal() {
  const career = useGame((s) => s.career);
  const meal = useGame((s) => s.meal);
  const [picked, setPicked] = useState<number | null>(null);
  const mealDone = (career.mealNight ?? -1) >= career.night;
  return (
    <div className="qmeal">
      <div className="mhead">FAMILY MEAL — after last night</div>
      {mealDone ? (
        <div className="ltaken">
          bowls licked. yesterday stays yesterday.
        </div>
      ) : (
        <div className="qmeal-row">
          {[
            { label: "RAISE A TOAST", i: 0 },
            { label: "SHARE THE CRISPY BIT", i: 1 },
            { label: "EAT QUIETLY", i: 2 },
            ...((career.lastReview?.avgQuality ?? 100) < 58 &&
            (career.lastReview?.walkoutNames?.length ?? 0) === 0
              ? [
                  {
                    label: "EAT THE CRISPY BIT YOURSELF",
                    i: 3,
                    chefEatsFirst: true,
                  },
                ]
              : []),
          ].map(
            ({
              label,
              i,
              chefEatsFirst,
            }: {
              label: string;
              i: number;
              chefEatsFirst?: boolean;
            }) => (
              <button
                key={i}
                className={`btn lbtn ${picked === i ? "picked" : ""}${chefEatsFirst ? " chef-eats" : ""}`}
                disabled={picked !== null}
                onClick={() => {
                  meal(i);
                  setPicked(i);
                }}
              >
                {label}
              </button>
            ),
          )}
        </div>
      )}
    </div>
  );
}

/** the Order Book, as a strip: nine nights, four of them booked by a visitor */
function SeasonStrip({ night }: { night: number }) {
  return (
    <ol className="season-strip" aria-label="The Order Book — the nine-night season">
      {SEASON.map((b) => (
        <li
          key={b.night}
          className={`season-cell${b.theme ? " themed" : ""}${b.night === night ? " now" : ""}${b.night < night ? " done" : ""}`}
          aria-current={b.night === night ? "step" : undefined}
          title={`Night ${b.night} — ${b.label}${b.theme ? " · guest chef" : ""}`}
        >
          <span className="sn">{b.night}</span>
          <span className="sl">{b.short}</span>
        </li>
      ))}
    </ol>
  );
}

function ThemeBanner({ theme }: { theme: SeasonTheme }) {
  return (
    <div className="guest-chef">
      <div className="gc-kicker">
        GUEST CHEF · {theme.label} · {theme.twist.toUpperCase()}
      </div>
      <div className="gc-name">
        {theme.chef.name}
        <span> — {theme.chef.origin}</span>
      </div>
      <div className="gc-demand">
        “{theme.chef.demandNative}”
        <span className="gc-sub">{theme.chef.demandSub}</span>
      </div>
      <div className="gc-blurb">{theme.blurb}</div>
    </div>
  );
}

/** the receipt's pitch for the season: four visiting chefs, their exams, and
 *  the nine-night book — the depth the arcade player hasn't met yet */
const EXAM_LINE: Record<SeasonTheme["nodRule"], string> = {
  tapas: "Twelve warm, nothing cold",
  sauce: "Eighty on every sauce",
  together: "All four at once",
  precision: "Every course, in order",
};

function SeasonTeaser() {
  return (
    <div className="season-teaser">
      <div className="st-kicker">AFTER THE SLICE — THE SEASON TOUR</div>
      <div className="st-line">
        Four visiting chefs. Four exams at the pass.
      </div>
      <div className="st-chefs">
        {CUISINES.map((id) => {
          const t = THEMES[id];
          return (
            <div
              key={id}
              className={`st-chef ${id}`}
              title={`${t.chef.name} — ${t.twist}`}
            >
              <span className="st-cuisine">{t.label}</span>
              <span className="st-name">{t.chef.name}</span>
              <span className="st-exam">{EXAM_LINE[t.nodRule]}</span>
            </div>
          );
        })}
      </div>
      <SeasonStrip night={3} />
    </div>
  );
}

/** the visiting chef's exam, live on the pass: called, counted, kept or missed */
function ThemeMoment() {
  const tp = useGame((s) => s.themePlay);
  const night = useGame((s) => s.career.night);
  const stance = useGame((s) => s.stance);
  const now = useGame((s) => Math.floor(s.serviceTime));
  const tickets = useGame((s) => s.tickets);
  const tendSauce = useGame((s) => s.tendSauce);
  const theme = themeForNight(night);
  if (!tp || !theme || tp.state === "armed") return null;
  const done = tp.state !== "open";
  // the result stays up long enough to be read, then the pass clears
  if (done && now - (tp.resolvedAt ?? 0) > 6) return null;
  const left = Math.max(0, Math.ceil(tp.until - now));
  // the call card is news; after a few seconds it folds down to the counter and
  // the hint, so the pass stays visible for the rest of the window
  const compact = tp.state === "open" && now - tp.at >= 8;
  // served dockets are pruned from the rail each tick, so what has gone out
  // is counted from the exam's own receipts; tickets only say what is live
  const servedN = tp.served.length;
  const liveBeat = tickets.filter(
    (t) => tp.ids.includes(t.id) && t.state !== "done",
  );
  return (
    <div
      className={`theme-moment ${theme.id} ${tp.state}${compact ? " compact" : ""}`}
      role="status"
    >
      <div className="tm-kicker">
        {theme.chef.name} · {theme.label} — THE EXAM
      </div>
      {tp.state === "open" ? (
        <>
          <div className="tm-call">
            “{theme.beat.callNative}”
            <span className="tm-sub">{theme.beat.callSub}</span>
          </div>
          <div className="tm-foot">
            {tp.beat === "reduction" ? (
              stance === "sauce" ? (
                <button
                  type="button"
                  className="btn tm-tend"
                  onClick={tendSauce}
                >
                  TEND THE SAUCE — R
                </button>
              ) : (
                <span className="tm-hint">WALK TO THE SAUCE STATION — Q</span>
              )
            ) : tp.beat === "course" ? (
              <span className="tm-courses">
                {[1, 2, 3].map((n) => {
                  const served = tp.served.some((r) => r.course === n);
                  const live = liveBeat.some((t) => t.course === n);
                  return (
                    <b
                      key={n}
                      className={served ? "done" : live ? "live" : "pending"}
                    >
                      N°{n}
                    </b>
                  );
                })}
              </span>
            ) : (
              <span className="tm-progress">
                {servedN}/3 served
                {tp.beat === "table" && tp.tables.length > 0
                  ? ` · table ${tp.tables[0]}`
                  : ""}
              </span>
            )}
            <span className="tm-clock">{left}s</span>
          </div>
        </>
      ) : (
        <div className={`tm-result ${tp.state}`}>
          “{tp.state === "kept" ? theme.beat.keptNative : theme.beat.lostNative}”{" "}
          {tp.state === "kept" ? theme.beat.keptSub : theme.beat.lostSub}
        </div>
      )}
    </div>
  );
}

/** Returning nights: one goal on the card — the contract — and the book for
 *  everything else (recipe, house rule, feud, market, side order, meal). */
function QuickBrief({ onBook }: { onBook: () => void }) {
  const career = useGame((s) => s.career);
  const sauceMemory = useGame((s) => s.sauceMemory);
  const theme = themeForNight(career.night);
  const cooks = useGame((s) => s.cooks);
  const startService = useGame((s) => s.startService);
  const canSave = useGame((s) => s.canSave);
  const v = VENUES[career.venue];
  return (
    <div className="brief-wrap">
      <div className="brief quick-brief">
        <div className="bhead">
          NIGHT {career.night} — {v.name}
          {theme ? ` · ${theme.label}` : ""}
        </div>
        {theme && <ThemeBanner theme={theme} />}
        <NightContractCard />
        {!canSave && (
          <div className="bwarn">
            Progress won't persist — this browser blocks storage.
          </div>
        )}
        <div className="qbtns">
          <button className="btn serve big" autoFocus onClick={() => startService()}>
            OPEN THE DOORS
          </button>
          <button className="btn ghost" onClick={onBook}>
            KITCHEN BOOK
            {(career.bookSeenNight ?? 0) < career.night &&
              morningCards(career, cooks, sauceMemory).length > 0 && (
                <span className="bnew">new entry</span>
              )}
          </button>
        </div>
      </div>
    </div>
  );
}

/** the old full prep: brigade detail, meal, market, accounts, feuds, vows */
function PrepBook({ onBack }: { onBack: () => void }) {
  const career = useGame((s) => s.career);
  const cooks = useGame((s) => s.cooks);
  const feud = useGame((s) => s.feud);
  const nightTake = useGame((s) => s.nightTake);
  const briefAction = useGame((s) => s.briefAction);
  const clout = useGame((s) => s.clout);
  const bet = useGame((s) => s.bet);
  const borrow = useGame((s) => s.borrow);
  const repay = useGame((s) => s.repay);
  const ego = useGame((s) => s.ego);
  const lots = useGame((s) => s.lots);
  const buyLot = useGame((s) => s.buyLot);
  const coach = useGame((s) => s.coach);
  const setMenu = useGame((s) => s.setMenu);
  const chooseVow = useGame((s) => s.chooseVow);
  const feed = useGame((s) => s.feed);
  const startService = useGame((s) => s.startService);
  const canSave = useGame((s) => s.canSave);
  const markBookSeen = useGame((s) => s.markBookSeen);
  const sauceMemory = useGame((s) => s.sauceMemory);
  const v = VENUES[career.venue];
  const [beat, setBeat] = useState(0);
  // this morning's confessionals — the reason the book carries the badge
  const cards = morningCards(career, cooks, sauceMemory);
  useEffect(() => {
    markBookSeen();
  }, [markBookSeen]);
  // N1 cold open: one beat (brigade + house rule), then doors. Market N2+, shop N3+, feud N4+.
  const lastBeat = career.night === 1 ? 0 : feud ? 2 : 1;
  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      if (e.key !== "Enter") return;
      // a focused button/summary owns its activation — don't steal it
      if (
        e.target instanceof Element &&
        e.target.closest("button, summary, input, select, textarea, a")
      )
        return;
      e.preventDefault();
      if (beat < lastBeat) setBeat(beat + 1);
      else startService();
    };
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, [beat, lastBeat, startService]);
  const fwdLabel =
    beat < lastBeat
      ? beat === 0
        ? "TO THE MARKET →"
        : "TONIGHT'S PROBLEM →"
      : career.night === 1
        ? "OPEN THE DOORS ↵"
        : "RUN SERVICE ↵";
  const go = () => {
    if (beat < lastBeat) {
      setBeat(beat + 1);
      return;
    }
    startService();
    // the click is the gesture, so the pass can be taken immediately
    if (useGame.getState().firstPerson) {
      const c = document.querySelector("canvas") as HTMLCanvasElement | null;
      try {
        const lock = c?.requestPointerLock?.() as unknown as
          Promise<void> | undefined;
        lock?.catch?.(() => {
          // pointer lock blocked (e.g. sandboxed iframe) — stay playable
          const g = useGame.getState();
          if (g.firstPerson) g.toggleFirstPerson();
        });
      } catch {
        useGame.getState().toggleFirstPerson();
      }
    }
  };
  return (
    <div className="brief-wrap">
      <div className="brief prepbook">
        <div className="bhead">
          NIGHT {career.night} — {v.name}
          <div className="bsub">{v.sub}</div>
          <button className="btn ghost bookback" onClick={onBack}>
            ← BACK TO THE DOORS
          </button>
        </div>
        <div className="bstats">
          <span>
            £<CountUp value={career.cash} />
          </span>
          <span>
            {"★".repeat(Math.min(12, career.stars)) || "☆"} {career.stars}★
            total
          </span>
          <span>{9 - career.night + 1} services left</span>
        </div>
        {(career.lastReview || nightTake) && (
          <details className="blast-fold">
            <summary>
              LAST NIGHT
              {career.lastReview ? ` · ${career.lastReview.headline}` : ""}
              {nightTake && (
                <b className={nightTake.net >= 0 ? "up" : "down"}>
                  {" · "}
                  {nightTake.net >= 0 ? "+" : ""}£{nightTake.net}
                </b>
              )}
            </summary>
            {career.lastReview && (
              <div className="blast">
                <div className="bincident">{career.lastReview.incident}</div>
                <div className="bconsequence">
                  {career.lastReview.consequence}
                </div>
              </div>
            )}
            {nightTake && (
              <div className="btake">
                £{nightTake.covers} covers − £{nightTake.food} food − £
                {nightTake.wages} wages − £{nightTake.rent} rent − £
                {nightTake.breakage} breakage ={" "}
                <b className={nightTake.net >= 0 ? "up" : "down"}>
                  {nightTake.net >= 0 ? "+" : ""}£{nightTake.net}
                </b>
              </div>
            )}
          </details>
        )}
        <NightContractCard />
        {(() => {
          const side = sideOrderFor(career.night);
          return side ? (
            <div className="side-order-pill">
              <span className="sop-k">SIDE</span>
              <span className="sop-v">{side.text}</span>
              <span className="sop-pay">+{side.pay} ego</span>
            </div>
          ) : null;
        })()}
        {career.venueUpNight === career.night && (
          <div className="venue-up">
            {career.venue >= 2
              ? "MOSH & SON — the flagship. They fixed 14's wobble. Behave."
              : "LE MOSH — white paint, same rats. Tablecloths (mostly clean)."}
          </div>
        )}
        {cards.length > 0 && (
          <div className="confess">
            {cards.map((c) => (
              <div key={c.cookId} className="confess-card">
                <img src={CAST_IMG[c.speaker] ?? castCommis} alt={c.speaker} />
                {/* the bubble clamps to two lines; the full line is one hover
                    away — the portrait carries who, the bubble carries what */}
                <span className="cline" title={c.line}>
                  &ldquo;{c.line}&rdquo;
                </span>
                <span className="cwho">— {c.speaker}</span>
              </div>
            ))}
          </div>
        )}
        {lastBeat > 0 && (
          <div className="beat-tabs" role="tablist" aria-label="Kitchen book sections">
            {[
              { id: 0, label: "BRIGADE", done: (career.mealNight ?? -1) >= career.night },
              { id: 1, label: "MARKET", done: lots.some((l) => l.bought) || (career.menuNight ?? -1) >= career.night },
              ...(feud
                ? [{ id: 2, label: "PROBLEM", done: !!feud.resolved }]
                : []),
            ].map((t) => (
              <button
                key={t.id}
                type="button"
                role="tab"
                aria-selected={beat === t.id}
                className={`beat-tab${beat === t.id ? " active" : ""}${t.done ? " done" : ""}`}
                onClick={() => setBeat(t.id)}
              >
                {t.done && <span className="bt-check" aria-hidden>✓</span>}
                {t.label}
              </button>
            ))}
          </div>
        )}
        {beat === 0 && (
          <div className="beat">
            <div className="mhead">
              THE BRIGADE
              {career.night === 1 ? " — first night, so: introductions" : ""}
            </div>
            <div className="cast row">
              {cooks.map((c) => (
                <div
                  key={c.id}
                  className={`ccard tall ${c.walkedOut ? "gone" : ""}`}
                >
                  <img src={CAST_IMG[c.name] ?? castCommis} alt={c.name} />
                  {!CAST_IMG[c.name] && (
                    <span className="freshmeat">FRESH MEAT — first night</span>
                  )}
                  <span className="cname">
                    {c.name}
                    {c.trauma > 0 && (
                      <span className="scar">
                        {" ✕".repeat(Math.min(3, c.trauma))}
                      </span>
                    )}
                  </span>
                  <span className="mood" title={stageTip(c)}>
                    {moodOf(c)} · skill {Math.round(c.skill * 100)}
                  </span>
                  {career.night === 1 && CAST_INTRO[c.name] && (
                    <span className="intro">{CAST_INTRO[c.name]}</span>
                  )}
                </div>
              ))}
            </div>
            {career.night >= 2 && <RecipeRow />}
            {career.night === 2 && <HouseRuleChoice />}
            {/* family meal: eaten standing up, before doors — the heart before the shouting */}
            <FamilyMeal />
            {career.night >= 2 && (
              <div className="market">
                <div className="mhead">COACHING — one session a night</div>
                {(career.coachNight ?? -1) >= career.night ? (
                  <div className="ltaken">session done. let it simmer.</div>
                ) : (
                  <>
                    {cooks.map((c) => (
                      <div key={c.id} className="lot">
                        <span className="lname">{c.name}</span>
                        <span className="ldesc">
                          skill {Math.round(c.skill * 100)}
                          {c.grudge ? ` · holding: ${c.grudge}` : ""}
                          {c.honored ? " · ✦ keepsake" : ""}
                        </span>
                        <span className="lbtns">
                          <button
                            className="btn lbtn"
                            disabled={c.walkedOut}
                            onClick={() => coach(c.id, "praise")}
                          >
                            PRAISE
                          </button>
                          <button
                            className="btn lbtn"
                            disabled={c.walkedOut}
                            onClick={() => coach(c.id, "drill")}
                          >
                            DRILL{" "}
                            <span className="cost">+3 skill, −8 morale</span>
                          </button>
                          <button
                            className="btn lbtn dim"
                            disabled={c.walkedOut}
                            onClick={() => coach(c.id, "rest")}
                          >
                            REST <span className="cost">−1 trauma</span>
                          </button>
                        </span>
                      </div>
                    ))}
                  </>
                )}
              </div>
            )}
          </div>
        )}
        {beat === 1 && (
          <div className="beat">
            <div className="market-head">
              <img
                className="fishmonger"
                src={castFishmonger}
                alt="The fishmonger — what the sea surrendered"
              />
              <img
                className="market-sign"
                src={marketSign}
                alt="MORNING MARKET — what the sea surrendered"
              />
            </div>
            {career.night >= 3 && (
              <div className="market">
                <div className="mhead">MENU — feature one, rest one</div>
                {(career.menuNight ?? -1) >= career.night ? (
                  <div className="ltaken">
                    feature: {career.featuredDish} · resting:{" "}
                    {career.restedDish}
                  </div>
                ) : (
                  <MenuPicker
                    featured={career.featuredDish}
                    onPick={(f, r) => setMenu(f, r)}
                  />
                )}
              </div>
            )}
            {career.night >= 2 && lots.length > 0 && (
              <div className="market">
                <div className="mhead">
                  MORNING MARKET — what the sea surrendered
                </div>
                <div className="lots-row">
                {lots.map((l, i) => (
                  <div key={i} className={`lot ${l.bought ? "gone" : ""}`} title={l.note ? `${l.note} — ${l.voice}` : l.desc}>
                    <span className="lname">{l.name}</span>
                    <span className="ldesc">
                      {l.desc}
                      {l.note && (
                        <em className="lnote">
                          {l.note} — {l.voice}
                        </em>
                      )}
                    </span>
                    {l.bought ? (
                      <span className="ltaken">in the walk-in</span>
                    ) : l.contested ? (
                      <span className="lbtns">
                        <span className="lwants">BEEFCAKES wants it too.</span>
                        <button
                          className="btn lbtn"
                          disabled={career.cash < l.cost + 20}
                          onClick={() => buyLot(i, true)}
                        >
                          OUTBID HIM £{l.cost + 20}
                        </button>
                        <button
                          className="btn lbtn dim"
                          onClick={() => buyLot(i, false)}
                        >
                          LET HIM HAVE IT
                        </button>
                      </span>
                    ) : (
                      <button
                        className="btn lbtn"
                        disabled={career.cash < l.cost}
                        onClick={() => buyLot(i, true)}
                      >
                        £{l.cost}
                      </button>
                    )}
                  </div>
                ))}
                </div>
              </div>
            )}
            {career.night >= 3 && (
              <div className="bshop slim">
                <div className="mhead">BACK OFFICE</div>
                <button
                  className="btn shop"
                  disabled={career.cash < 40}
                  onClick={() => briefAction("drinks")}
                >
                  TAKE THEM FOR DRINKS{" "}
                  <span className="cost">£40 · +25 morale</span>
                </button>
                <button
                  className="btn shop"
                  disabled={career.cash < 80 || career.gear >= 3}
                  onClick={() => briefAction("gear")}
                >
                  BETTER PANS{" "}
                  <span className="cost">
                    £80 · quality floor {career.gear}/3
                  </span>
                </button>
                <button
                  className="btn shop"
                  disabled={career.cash < 60}
                  onClick={() => briefAction("press")}
                >
                  COMP THE FOOD PRESS{" "}
                  <span className="cost">£60 · −heat, +5 morale</span>
                </button>
              </div>
            )}
            {career.night >= 4 && (
              <div className="bshop slim">
                <div className="mhead">
                  CLOUT — EGO {Math.round(ego)} · spend it tonight
                </div>
                {(career.champagneNight ?? -1) >= career.night ? (
                  <div className="ltaken">
                    champagne on ice for the inspector
                  </div>
                ) : (
                  <button
                    className="btn shop"
                    disabled={ego < 15}
                    onClick={() => clout("champagne")}
                  >
                    COMP CHAMPAGNE FOR THE INSPECTOR{" "}
                    <span className="cost">15 ego · +10 on their plates</span>
                  </button>
                )}
                {(career.dessertNight ?? -1) >= career.night ? (
                  <div className="ltaken">
                    dessert on the house for the regulars
                  </div>
                ) : (
                  <button
                    className="btn shop"
                    disabled={ego < 20}
                    onClick={() => clout("dessert")}
                  >
                    DESSERT ON THE HOUSE{" "}
                    <span className="cost">
                      20 ego · regulars forgive twice
                    </span>
                  </button>
                )}
                {career.doorNamed ? (
                  <div className="ltaken">your name is above the door</div>
                ) : (
                  <button
                    className="btn shop"
                    disabled={ego < 40}
                    onClick={() => clout("door")}
                  >
                    NAME ABOVE THE DOOR{" "}
                    <span className="cost">
                      40 ego to ask · 30 to buy · accolade, no star
                    </span>
                  </button>
                )}
              </div>
            )}
            {career.night >= 8 && (
              <>
                <div className="bshop slim">
                  <div className="mhead">CALL THE BOARD — one wager</div>
                  {career.bet ? (
                    <div className="ltaken">
                      board called: {BOARD[career.bet.kind].label}
                    </div>
                  ) : (
                    <>
                      <button
                        className="btn shop"
                        disabled={career.cash < BOARD.covers.stake}
                        onClick={() => bet("covers")}
                      >
                        8+ COVERS{" "}
                        <span className="cost">{BOARD.covers.blurb}</span>
                      </button>
                      <button
                        className="btn shop"
                        disabled={career.cash < BOARD.walks.stake}
                        onClick={() => bet("walks")}
                      >
                        NO WALKS{" "}
                        <span className="cost">{BOARD.walks.blurb}</span>
                      </button>
                      <button
                        className="btn shop"
                        disabled={ego < BOARD.spot.stakeEgo}
                        onClick={() => bet("spot")}
                      >
                        CLOCK THE INSPECTOR{" "}
                        <span className="cost">{BOARD.spot.blurb}</span>
                      </button>
                    </>
                  )}
                </div>
                <div className="bshop slim">
                  <div className="mhead">
                    TONIGHT'S VOW — judged first on the card
                  </div>
                  {career.vow ? (
                    <div className="ltaken">
                      vowed: {career.vow.toUpperCase()}
                    </div>
                  ) : (
                    <>
                      <button
                        className="btn shop"
                        onClick={() => chooseVow("star")}
                      >
                        STAR VOW{" "}
                        <span className="cost">
                          no walks + clocked = +15 lifetime ego
                        </span>
                      </button>
                      <button
                        className="btn shop"
                        onClick={() => chooseVow("house")}
                      >
                        HOUSE VOW <span className="cost">101 turns twice</span>
                      </button>
                      <button
                        className="btn shop"
                        onClick={() => chooseVow("brigade")}
                      >
                        BRIGADE VOW{" "}
                        <span className="cost">zero walkouts, trauma −1</span>
                      </button>
                    </>
                  )}
                </div>
              </>
            )}
            <div className="bshop slim">
              <div className="mhead">A MAN WITH A VAN</div>
              {(career.debt ?? 0) > 0 ? (
                <button
                  className="btn shop"
                  disabled={career.cash < (career.debt ?? 0) + 30}
                  onClick={repay}
                >
                  PAY THE MAN £{(career.debt ?? 0) + 30}{" "}
                  <span className="cost">before the residency ends</span>
                </button>
              ) : (
                <button className="btn shop" onClick={borrow}>
                  BORROW £100{" "}
                  <span className="cost">he&apos;ll want £130 back</span>
                </button>
              )}
            </div>
          </div>
        )}
        {beat === 2 && <FeudPanel />}
        {feed.length > 0 && (
          <div className="bfeed">{feed[feed.length - 1].text}</div>
        )}
        {!canSave && (
          <div className="bwarn">
            Progress won't persist — this browser blocks storage.
          </div>
        )}
        <button className="btn serve big" onClick={go}>
          {fwdLabel}
        </button>
      </div>
    </div>
  );
}

function Ending() {
  const career = useGame((s) => s.career);
  const cooks = useGame((s) => s.cooks);
  const enterResidency = useGame((s) => s.enterResidency);
  const curtain = useGame((s) => s.endingCurtain);
  const dismissEndingCurtain = useGame((s) => s.dismissEndingCurtain);
  const ending = buildEnding(career, cooks);
  // the graduation plays in two moments: the brigade faces the room (curtain
  // call, one fate per cook), then the verdict lands like a stamped review
  return (
    <div className="review-wrap">
      <div className="review ending">
        <div className="rhead">THE RESIDENCY ENDS</div>
        {curtain ? (
          <>
            <div className="ending-title">CURTAIN CALL</div>
            <div className="rollcall">
              {ending.rollCall.map((entry, i) => (
                <div
                  key={`${entry.name}-${i}`}
                  className={`roll-line ${entry.gone ? "gone" : ""}`}
                  style={{ animationDelay: `${0.12 + i * 0.35}s` }}
                >
                  <img
                    className="roll-face"
                    src={CAST_IMG[entry.name] ?? castCommis}
                    alt={entry.name}
                  />
                  <div className="roll-body">
                    <span className="roll-name">{entry.name}</span>
                    <span className="roll-fate">{entry.line}</span>
                  </div>
                </div>
              ))}
            </div>
            <div className="rbtns main-action">
              <button
                className="btn serve"
                autoFocus
                onClick={dismissEndingCurtain}
              >
                THE VERDICT <span className="kbd">↵</span>
              </button>
            </div>
          </>
        ) : (
          <>
            <div className={`ending-result ${ending.won ? "won" : ""}`}>
              {ending.broke
                ? "THE HOUSE CLOSED"
                : ending.won
                  ? "RESIDENCY WON"
                  : "RESIDENCY UNFINISHED"}
            </div>
            <div className="ending-title">{ending.title}</div>
            <div className="quote">{ending.quote}</div>
            <div className="ending-ledger">
              <div className="ledger-row">
                <span className="ledger-key">SIGNATURE</span>
                <span className="ledger-val">{ending.signature}</span>
              </div>
              <div className="ledger-row">
                <span className="ledger-key">BRIGADE</span>
                <span className="ledger-val">{ending.brigade}</span>
              </div>
              {ending.memory && (
                <div className="ledger-row">
                  <span className="ledger-key">MEMORY</span>
                  <span className="ledger-val">{ending.memory}</span>
                </div>
              )}
              <div className="ledger-row">
                <span className="ledger-key">COSTS</span>
                <span className="ledger-val">{ending.costs}</span>
              </div>
            </div>
            <div className="rstats">
              <span>{career.stars}★ earned</span>
              <span>food {Math.round(ending.avgCulinary)}/100</span>
              <span>hospitality {Math.round(ending.avgHospitality)}/100</span>
              <span>{career.defections} defections</span>
              <span>{career.totalWalkouts ?? 0} walkouts</span>
              <span>{Math.round(career.totalEgo ?? 0)} lifetime ego</span>
              {(career.covers ?? []).length > 0 && (
                <span>covers: {(career.covers ?? []).join(" · ")}</span>
              )}
            </div>
            <div className="rbtns">
              <button
                className="btn serve"
                onClick={() => enterResidency({ fresh: true })}
              >
                NEW RESIDENCY <span className="kbd">↵</span>
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

function useHotkeys() {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.repeat || e.metaKey || e.ctrlKey || e.altKey) return;
      const s = useGame.getState();
      // the takeover beat owns input while open: any key closes it after the guard
      if (s.takeover) {
        if (e.key === "Escape" || e.key === " " || e.key === "Enter" || e.key.length === 1) {
          e.preventDefault();
          if (performance.now() - s.takeover.startedAt >= TAKEOVER_CLOSE_GUARD_MS)
            s.closeTakeover();
        }
        return;
      }
      // the taste card owns input while it is open: closes on Escape, Space or
      // Enter once the 500 ms guard has passed; L is hold-to-savour (vignette)
      if (s.taste) {
        if (e.key === "Escape" || e.key === " " || e.key === "Enter") {
          e.preventDefault();
          if (performance.now() - s.taste.startedAt >= TASTE_CLOSE_GUARD_MS)
            s.closeTaste();
        }
        return;
      }
      // the controls modal owns input entirely — Escape/? close it, nothing else passes
      if (s.glossary) {
        if (e.key === "Escape" || e.key === "?") {
          e.preventDefault();
          s.toggleGlossary();
        }
        return;
      }
      if (e.key === "?") {
        e.preventDefault();
        s.toggleGlossary();
        return;
      }
      if (s.phase === "title" && (e.key === " " || e.key === "Enter")) {
        // buttons, the Menu summary and links own their own activation
        if (
          e.target instanceof Element &&
          e.target.closest("button, summary, input, select, textarea, a")
        )
          return;
        e.preventDefault();
        // the keyboard opens the same single door as the title button
        s.enterResidency(s.hasSave ? {} : { arcade: true });
        return;
      }
      if (s.phase === "briefing" && e.key === "Enter") return; // briefing components own Enter
      if (s.phase === "ending" && (e.key === " " || e.key === "Enter")) {
        if (
          e.target instanceof Element &&
          e.target.closest("button, summary, input, select, textarea, a")
        )
          return;
        e.preventDefault();
        if (s.endingCurtain) {
          s.dismissEndingCurtain();
          return;
        }
        s.enterResidency({ fresh: true });
        return;
      }
      if (s.phase === "review" && (e.key === " " || e.key === "Enter")) {
        // a focused button, summary or link owns its own activation — don't
        // let the global advance steal it (details must be keyboard-expandable)
        if (
          e.target instanceof Element &&
          e.target.closest("button, summary, input, select, textarea, a")
        )
          return;
        e.preventDefault();
        // Enter follows the printed primary action: the tour on an arcade
        // receipt, the next morning in the residency
        if (s.arcade) s.bookSeasonTour();
        else s.continueNext();
        return;
      }
      if (s.phase !== "service") return;
      if (e.key.toLowerCase() === "v") {
        if (document.pointerLockElement) document.exitPointerLock();
        s.toggleFirstPerson();
        return;
      }
      if (e.key.toLowerCase() === "u") {
        setVoiceEnabled(!voiceEnabled());
        return;
      }
      if (e.key === "Escape") {
        // inspection closes before the pause overlay takes the key
        if (s.inspecting) {
          s.setInspecting(false);
          return;
        }
        s.togglePause();
        return;
      }
      if (e.key.toLowerCase() === "p") {
        s.togglePause();
        return;
      }
      if (s.paused) return;
      const k = e.key.toLowerCase();
      // lean in: L opens the offered plate's taste card (the invitation drains)
      // — a live takeover offer claims L first
      if (k === "l") {
        if (s.takeoverOffer) {
          s.openTakeover();
          return;
        }
        if (s.tasteOffer) {
          s.openTaste();
          return;
        }
      }
      // walk the line: Q toward the sinks, W toward the room, 0 back to the pass
      if (k === "0") {
        s.setStance("pass");
        return;
      }
      if (k === "q") {
        s.stepStance(-1);
        return;
      }
      if (k === "w") {
        s.stepStance(1);
        return;
      }
      if (k === "s") return s.smartServe();
      if (e.key === "Enter") {
        // the commit key: same call, muscle memory from the review card
        if (
          e.target instanceof Element &&
          e.target.closest("button, summary, input, select, textarea, a")
        )
          return;
        return s.smartServe();
      }
      if (k === "b") return s.judge("sendback");
      if (k === "x") return s.judge("smash");
      if (k === "f") {
        if (s.folklore?.kind === "return") return s.answerFolklore(false);
        // F aims at the selected ticket: ready → collect, cooking → fire
        const sel =
          s.selectedTicketId != null
            ? s.tickets.find((t) => t.id === s.selectedTicketId)
            : null;
        if (sel?.state === "ready") return s.collectPlate(sel.id);
        return s.firePlate(sel?.id);
      }
      if (k === "i") return s.setInspecting(!s.inspecting);
      if (k === "e") return s.eightySix();
      if (k === "m") {
        // held split sauce → the pass correction; otherwise the live whisk.
        // Same guard as the raycast pan click (actionGuard): a running
        // correction owns the hands and advertises nothing.
        const r = resolveSauceAction({
          held: s.tickets.find((t) => t.state === "pass") ?? null,
          sauce: s.sauce,
          tickets: s.tickets,
          correction: s.correction,
          serviceTime: s.serviceTime,
        });
        if (r?.verb === "correctPlate") return s.correctPlate();
        if (r?.verb === "whisk") return s.whisk();
        return;
      }
      if (k === "t") return s.move101();
      if (
        k === "r" &&
        s.folklore &&
        s.folklore.kind !== "flash" &&
        s.folklore.kind !== "return"
      )
        return s.answerFolklore(true);
      if (k === "d" && s.folklore?.kind === "return")
        return s.answerFolklore(true);
      // R in the clear: Laurent's reduction. The action no-ops off-menu.
      if (k === "r") return s.tendSauce();
      if (k === "h") return s.shooRunner();
      if (k === "k") return s.smotherFire();
      if (k === "d") return s.declineRequest();
      if (k === "c") return s.compTable();
      if (k === "g") return s.sendBread();
      if (k === "n") return s.expedite();
      const n = Number(e.key);
      if (n >= 1 && n <= 9) {
        const rail = s.tickets.filter((t) => t.state === "rail");
        const t = rail[n - 1];
        if (t) s.plateToPass(t.id);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
}

/** Six-key opening: the manual only lists the verbs tonight actually asks
 *  for. Mechanics are never gated — future verbs stay live on the keyboard
 *  and join the manual on the night they first matter. From the title (not
 *  in a service) the whole manual shows so returning players can find a key. */
function glossaryGroups(
  night: number,
  inService: boolean,
): { title: string; rows: [string, string][] }[] {
  const all = !inService;
  const pass: [string, string][] = [
    ["1–9", "Call docket"],
    ["Click", "Fire · collect · flag"],
    ["F", "Fire / collect"],
    ["S / B / X", "Serve · back · smash"],
    ["I", "Inspect plate"],
  ];
  if (all || night >= 2) pass.push(["L", "Taste first bite"]);
  if (all || night >= 5) pass.push(["E", "86 dish"]);

  const saves: [string, string][] = [
    ["H", "Shoo runner"],
    ["G", "Bread (£3)"],
  ];
  if (all || night >= 2) {
    saves.push(
      ["M", "Whisk sauce"],
      ["K", "Smother fire"],
      ["C", "Comp (£20)"],
      ["N", "Next ticket"],
    );
  }
  if (all || night >= 5) saves.push(["D", "Refuse request"]);
  if (all || night >= 6) saves.push(["R", "Fix lore · tend"]);
  else if (themeForNight(night)) saves.push(["R", "Tend reduction"]);
  if (all || night >= 7) saves.push(["T", "Move 101"]);

  const view: [string, string][] = [];
  if (all || night >= 2) {
    view.push(["Q / W · 0", "Walk line · pass"], ["V", "First-person view"]);
  }
  view.push(
    ["U", "Voices on / off"],
    ["P / Esc", "Pause"],
    ["?", "This manual"],
  );

  return [
    { title: "PASS", rows: pass },
    { title: "SAVES", rows: saves },
    { title: "VIEW & ROOM", rows: view },
  ];
}

function Glossary() {
  const toggleGlossary = useGame((s) => s.toggleGlossary);
  const night = useGame((s) => s.career.night);
  const inService = useGame((s) => s.phase === "service");
  const groups = glossaryGroups(night, inService);
  const closeBtn = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    const prev = document.activeElement as HTMLElement | null;
    closeBtn.current?.focus();
    // single focusable control: keep Tab cycling inside the dialog
    const trap = (e: KeyboardEvent) => {
      if (e.key !== "Tab") return;
      e.preventDefault();
      closeBtn.current?.focus();
    };
    window.addEventListener("keydown", trap, true);
    return () => {
      window.removeEventListener("keydown", trap, true);
      if (prev?.isConnected) prev.focus();
    };
  }, []);
  return (
    <div className="glossary" onClick={toggleGlossary}>
      <div
        className="gcard"
        role="dialog"
        aria-modal="true"
        aria-labelledby="controls-title"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="ghead" id="controls-title">
          HOUSE MANUAL
        </div>
        <div className="ggrid">
          {groups.map((g) => (
            <div key={g.title} className="ggroup">
              <div className="ggroup-head">{g.title}</div>
              {g.rows.map(([k, v]) => (
                <div key={k} className="grow">
                  <span className="gkey">{k}</span>
                  <span className="gval">{v}</span>
                </div>
              ))}
            </div>
          ))}
        </div>
        <button className="btn" ref={closeBtn} onClick={toggleGlossary}>
          BACK TO WORK
        </button>
      </div>
    </div>
  );
}

export default function HUD() {
  useHotkeys();
  const phase = useGame((s) => s.phase);
  const stance = useGame((s) => s.stance);
  const inspecting = useGame((s) => s.inspecting);
  const glossary = useGame((s) => s.glossary);
  const initPlatform = useGame((s) => s.initPlatform);
  const [ogHandle, setOgHandle] = useState<string | null>(() => ogHandleNow());
  useEffect(() => {
    initPlatform();
    readyOg(); // first frame the player can act in — the title card
    return onOgHandle(setOgHandle);
  }, [initPlatform]);
  const enterResidency = useGame((s) => s.enterResidency);
  const hasSave = useGame((s) => s.hasSave);
  const dayStreak = useGame((s) => s.dayStreak);
  const dayPlaque = useGame((s) => s.dayPlaque);
  const saveIssue = useGame((s) => s.saveIssue);
  const career = useGame((s) => s.career);
  // the ghost target: the house best lives in legends, refreshed per night —
  // a record is only a target when the number is on the wall during service
  const legendsBest = useMemo(() => loadLegends().bestStreak, [career.night]);
  // the clock and the rail move every simulation tick; subscribe to what the
  // overlay actually draws so the whole HUD does not re-render at 10 Hz
  const tickets = useGameEq(
    (s) => s.tickets,
    (a, b) => sameTickets(a, b, ticketVisualSig),
  );
  const judge = useGame((s) => s.judge);
  const scream = useGame((s) => s.scream);
  const served = useGame((s) => s.served);
  const misses = useGame((s) => s.misses);
  const ego = useGame((s) => s.ego);
  // whole seconds: every gate below (bread cooldown, hints, the clock) reads
  // at second precision, so the tenth-of-a-second commits must not repaint
  const serviceTime = useGame((s) => Math.floor(s.serviceTime));
  // never a number the player has to interpret: how long until the doors shut
  const closesIn = Math.max(0, SERVICE_LEN - serviceTime);
  const runner = useGame((s) => s.runner);
  const request = useGame((s) => s.request);
  const comped = useGame((s) => s.comped);
  const compTable = useGame((s) => s.compTable);
  const sauce = useGame((s) => s.sauce);
  const themePlay = useGame((s) => s.themePlay);
  const breadAt = useGame((s) => s.breadAt);
  const sendBread = useGame((s) => s.sendBread);
  // the countdown only ever changes a label and a disabled state, so watch
  // the boolean and the whole second instead of the running float
  const nextTicketReady = useGame((s) => s.nextTicketIn <= 0.5);
  const nextTicketIn = useGame((s) => Math.ceil(s.nextTicketIn));
  const expedite = useGame((s) => s.expedite);
  const adrenalineTil = useGame((s) => s.adrenalineTil);
  const criticFlagged = useGame((s) => s.criticFlagged);
  const criticSpotted = useGame((s) => s.criticSpotted);
  const streak = useGame((s) => s.streak);
  const qualitySum = useGame((s) => s.qualitySum);
  const paused = useGame((s) => s.paused);
  const taste = useGame((s) => s.taste);
  const takeover = useGame((s) => s.takeover);
  const openingStep = useGame((s) => s.openingStep);
  const guideTicketId = useGame((s) => s.guideTicketId);
  const guide = guideTicketId != null;
  // the gold window opens on the last 30% of the cook — same rule firePlate uses
  const guideGolden = useGame((s) => {
    const g =
      s.guideTicketId != null
        ? s.tickets.find((t) => t.id === s.guideTicketId)
        : undefined;
    return (
      !!g &&
      g.state === "plating" &&
      g.plateDur > 0 &&
      1 - (g.plateAt - s.serviceTime) / g.plateDur >= 0.7
    );
  });
  const passOffer = useGame(
    (s) =>
      s.passOfferAt != null &&
      !s.firstPerson &&
      !s.paused &&
      s.serviceTime - s.passOfferAt < 24,
  );
  const toggleGlossary = useGame((s) => s.toggleGlossary);
  const togglePause = useGame((s) => s.togglePause);
  const firstPerson = useGame((s) => s.firstPerson);
  const arcade = useGame((s) => s.arcade);
  const aim = useGame((s) => s.aim);
  const locked = usePointerLocked();
  // tonight's live food average — the star thresholds made visible
  const avg = served > 0 ? qualitySum / served : 0;

  useEffect(() => {
    if (phase !== "service" || paused) {
      if (document.pointerLockElement) document.exitPointerLock();
    }
  }, [phase, paused]);

  const unlockCriticCam = useGame((s) => s.unlockCriticCam);
  const theBackDoor = useGame((s) => s.theBackDoor);
  const matDrop = useGame((s) => s.matDrop);
  const [matVisible, setMatVisible] = useState(false);
  const [pokes, setPokes] = useState(0);
  // the back door: type 8-6 at the title and sixty quid sits under the mat
  const knockBuffer = useRef("");
  useEffect(() => {
    if (phase !== "title") {
      knockBuffer.current = "";
      return;
    }
    const h = (e: KeyboardEvent) => {
      if (e.repeat || e.metaKey || e.ctrlKey || e.altKey) return;
      if (!/^[0-9]$/.test(e.key)) return;
      knockBuffer.current = (knockBuffer.current + e.key).slice(-2);
      if (knockBuffer.current === "86") {
        knockBuffer.current = "";
        theBackDoor();
        setMatVisible(true);
        window.setTimeout(() => setMatVisible(false), 3600);
      }
    };
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, [phase, theBackDoor]);
  const [voiceOn, setVoiceOn] = useState(voiceEnabled());
  const pokeBeefcakes = () => {
    if (career.criticCam) return;
    const n = pokes + 1;
    setPokes(n);
    if (n >= 3) {
      unlockCriticCam();
      setPokes(0);
    }
  };
  const atPass = tickets.find((t) => t.state === "pass");
  const live = tickets.filter(
    (t) => t.state === "rail" || t.state === "plating" || t.state === "ready",
  );
  const railAll = live.filter((t) => t.state === "rail");
  // first arcade run: one hand-held order, the coach says the one move
  const guideTicket = guide
    ? tickets.find((t) => t.id === guideTicketId)
    : undefined;
  const guideStage = guideTicket?.state;
  const coachOn = guide && !!guideTicket;
  const coachKicker =
    guideStage === "rail"
      ? "FIRST ORDER · THE CLOCK WAITS"
      : guideStage === "plating"
        ? guideGolden
          ? "FIRST ORDER · SEARING"
          : "FIRST ORDER · ON THE FIRE"
        : guideStage === "ready"
          ? "FIRST ORDER · PLATED"
          : "FIRST ORDER · ON THE PASS";
  const coachLine =
    guideStage === "rail"
      ? "Click the docket to call it — or press 1."
      : guideStage === "plating"
        ? guideGolden
          ? "GOLD — click the docket to FIRE it now (or press F)."
          : "Wait for the gold on the bar, then click the docket to FIRE — or press F."
        : guideStage === "ready"
          ? "Click the docket to COLLECT it — or press F."
          : "Click SERVE — or press S.";
  const takeThePass = () => {
    const g = useGame.getState();
    if (g.firstPerson || g.guideTicketId != null) return;
    g.toggleFirstPerson();
    const c = document.querySelector("canvas") as HTMLCanvasElement | null;
    try {
      const lock = c?.requestPointerLock?.() as unknown as
        | Promise<void>
        | undefined;
      lock?.catch?.(() => {
        // pointer lock blocked (e.g. sandboxed iframe) — stay playable
        const next = useGame.getState();
        if (next.firstPerson) next.toggleFirstPerson();
      });
    } catch {
      if (useGame.getState().firstPerson) useGame.getState().toggleFirstPerson();
    }
  };
  const amped = serviceTime < adrenalineTil;
  // one rail, one keyed card per order — rendered from the first ticket of
  // the night, opening included, so the rail is there from the start.
  // Active plates first so a ready is never clipped away, then the queued
  // dockets. In first person the world's dockets hold the queue.
  const railCards = (() => {
    const active = live.filter((t) => t.state !== "rail");
    const cards = firstPerson ? active : [...active, ...railAll];
    const shown = cards.slice(0, 9);
    if (shown.length === 0) return null;
    return (
      <div className="order-rail">
        {shown.map((t) => (
          <TicketCard
            key={t.id}
            t={t}
            hotkey={t.state === "rail" ? railAll.indexOf(t) + 1 : undefined}
          />
        ))}
      </div>
    );
  })();

  // first person shows the queue as physical dockets in the room, which
  // leaves the 1–9 keys invisible — a strip keeps the mapping on screen
  const railStrip =
    firstPerson && railAll.length > 0 ? (
      <div className="rail-strip" aria-label="rail keys — press a number to call that docket">
        {railAll.slice(0, 9).map((t, i) => (
          <span key={t.id} className={`rail-key${t.beat ? " beat" : ""}`}>
            <b>{i + 1}</b> T{t.table}
            {t.course ? ` · N°${t.course}` : ""}
          </span>
        ))}
      </div>
    ) : null;

  return (
    <div className={`hud${LIVING_PASS && stance !== "pass" ? " at-station" : ""}${LIVING_PASS && stance === "room" ? " at-room" : ""}${LIVING_PASS && stance === "sauce" ? " at-pan" : ""}${SIGNATURE_SERVICE && inspecting ? " signature" : ""}${SIGNATURE_SERVICE && taste ? " taste-open" : ""}`}>
      {glossary && <Glossary />}
      {phase === "title" && (
        <div className="title-card title-simple">
          <img
            className="hero-lineup"
            src={lineupArt}
            alt="MISE EN MOSH — the brigade at the pass"
            {...{ fetchpriority: "high" }}
            loading="eager"
            decoding="async"
          />
          <div className="title-promise">{INTRO.titleSub}</div>
          {dayStreak > 0 && (
            <div className="title-days">
              DAY {dayStreak} — KEEP IT{dayPlaque ? " · PLAQUE UP" : ""}
            </div>
          )}
          {hasSave ? (
            <button
              className="btn title-play"
              autoFocus
              disabled={!!saveIssue}
              onClick={() => {
                preloadKitchenModels();
                enterResidency();
              }}
            >
              CONTINUE — NIGHT {career.night}
            </button>
          ) : (
            <>
              <button
                className="btn title-play"
                autoFocus
                title="Today's 150-second service, no save — same kitchen for every player"
                onClick={() => {
                  preloadKitchenModels();
                  enterResidency({ arcade: true });
                }}
              >
                {INTRO.arcadeCta}
              </button>
              <div className="title-hint">{INTRO.arcadeNote}</div>
            </>
          )}
          {matVisible && (
            <div className="mat-drop" role="status">
              {useGame.getState().matDropKind === "empty"
                ? "THE BACK DOOR — the mat is empty. Sixty quid was the whole kindness."
                : `THE BACK DOOR — sixty quid under the mat. £${useGame.getState().career.cash} in the pocket.`}
            </div>
          )}
          <details className="title-menu">
            <summary>Menu</summary>
            <div className="title-menu-panel">
              {!hasSave && (
                <>
                  <button
                    className="btn ghost title-secondary"
                    disabled={!!saveIssue}
                    title="Nine nights, a career, and a save"
                    onClick={() => {
                      preloadKitchenModels();
                      enterResidency();
                    }}
                  >
                    {INTRO.residencyCta}
                  </button>
                  <div className="title-residency">{INTRO.residencyLine}</div>
                  <div className="title-season">{INTRO.seasonLine}</div>
                </>
              )}
              {!hasSave && <div className="title-hint">{INTRO.titleHint}</div>}
              <button className="btn" onClick={toggleGlossary}>
                CONTROLS
              </button>
              <button
                className="btn"
                onClick={() => {
                  const next = !voiceOn;
                  setVoiceEnabled(next);
                  setVoiceOn(next);
                }}
              >
                VOICE {voiceOn ? "ON" : "OFF"}
              </button>
              <button
                className="btn"
                disabled={!!saveIssue}
                onClick={() => {
                  preloadKitchenModels();
                  enterResidency({ prep: true });
                }}
              >
                HOW IT WORKS (PREP)
              </button>
              {hasSave && (
                <>
                  <button
                    className="btn ghost"
                    disabled={!!saveIssue}
                    title="One 150s service, no save — today's seed, everyone gets the same kitchen"
                    onClick={() => {
                      preloadKitchenModels();
                      enterResidency({ arcade: true });
                    }}
                  >
                    TODAY'S SERVICE (150s)
                  </button>
                  <button
                    className="btn ghost"
                    disabled={!!saveIssue}
                    onClick={() => {
                      preloadKitchenModels();
                      enterResidency({ fresh: true });
                    }}
                  >
                    NEW RESIDENCY
                  </button>
                </>
              )}
              <details className="cast-menu">
                <summary>The brigade</summary>
                <div className="cast">
                  <div className="ccard">
                    <img src={castPetra} alt="PETRA" />
                    <span>
                      PETRA — grill.
                      <br />
                      Do not touch her tongs.
                    </span>
                  </div>
                  <div className="ccard">
                    <img src={castDimitri} alt="DIMITRI" />
                    <span>
                      DIMITRI — sauté.
                      <br />
                      He's seen things.
                    </span>
                  </div>
                  <div className="ccard">
                    <img src={castAnwar} alt="ANWAR" />
                    <span>
                      ANWAR — pastry.
                      <br />
                      Fragile. Handle with care.
                    </span>
                  </div>
                  <button
                    type="button"
                    className={`ccard wanted${pokes > 0 && !career.criticCam ? " poked" : ""}`}
                    onClick={pokeBeefcakes}
                    title="WANTED for ticket theft."
                  >
                    <img src={castBeefcakes} alt="BEEFCAKES" />
                    <span>
                      BEEFCAKES
                      <br />
                      WANTED for ticket theft.
                    </span>
                    {pokes === 1 && !career.criticCam && (
                      <span className="poke">BEEFCAKES eyes your tickets.</span>
                    )}
                    {pokes >= 2 && !career.criticCam && (
                      <span className="poke">
                        BEEFCAKES mouths: “nice pass. shame if—”
                      </span>
                    )}
                    {career.criticCam && (
                      <span className="poke wired">
                        CRITIC CAM WIRED — a red eye blinks above the pass. Tell
                        no one.
                      </span>
                    )}
                  </button>
                </div>
              </details>
              {(() => {
                const l = loadLegends();
                if (!l.residencies && !l.bestStreak) return null;
                return (
                  <div className="legends-line">
                    HOUSE LEGENDS — best streak ×{l.bestStreak} · silent fives{" "}
                    {l.silentFives} · covers {l.covers.length} · residencies{" "}
                    {l.residencies}
                  </div>
                );
              })()}
              {ogHandle && (
                <div className="legends-line">
                  CHEF {ogHandle.toUpperCase()} IS ON THE PASS.
                </div>
              )}
            </div>
          </details>
        </div>
      )}
      {/* rendered outside the overflowing title panel so the warning is always visible */}
      {phase === "title" && (
        <div className="title-sponsors">{INTRO.sponsorLine}</div>
      )}
      {phase === "title" && saveIssue && (
        <p className="save-issue" role="alert">
          {saveIssue}
        </p>
      )}
      {phase === "briefing" && <Briefing />}
      {phase === "service" && <EdgePulse />}
      {phase === "service" && <ScreamMeter visible={!openingStep && !guide} />}
      {phase === "service" && openingStep && (
        <>
          {railCards}
      {railStrip}
          <OpeningService />
        </>
      )}
      {phase === "service" && !openingStep && (
        <>
          <ServiceTools />
          {career.criticCam && <CriticCam />}
          {firstPerson && (
            <div className={`reticle${aim ? ` aim-${aim}` : ""}`} aria-hidden />
          )}
          {firstPerson && aim && aim !== "station" && (
            <div className={`aimtag ${aim}`}>
              {aim === "fire"
                ? "SMOTHER"
                : aim === "ticket"
                  ? "CALL"
                  : aim === "ready"
                    ? "COLLECT"
                    : aim === "held"
                      ? "INSPECT"
                      : aim === "cooking"
                        ? "FIRE"
                        : aim === "whisk"
                          ? "WHISK"
                          : aim === "correct"
                            ? "FIX IT"
                            : "FLAG THEM"}
            </div>
          )}
          {firstPerson && !locked && !paused && (
            <div className="lockhint">CLICK TO TAKE THE PASS</div>
          )}
          {railCards}
          {atPass && <PassPanel plate={atPass} firstPerson={firstPerson} />}
          {!firstPerson && passOffer && !atPass && !guide && (
            <PassOffer onTake={takeThePass} />
          )}
          <ThemeMoment />
          <div className="house-left">
            {firstPerson ? (
              <div className="hint">
                {atPass
                  ? "Hold right mouse to look at the plate."
                  : sauce
                    ? SIGNATURE_SERVICE
                      ? stance === "sauce"
                        ? "Stir in a circle · M to whisk."
                        : "Sauce splitting — Q to stir or M to whisk."
                      : "The sauce is splitting — M whisks it."
                    : runner && !runner.fled
                      ? "Runner on the floor — H shoos them."
                      : request
                        ? `Table ${request.table} wants it ${request.mod} — D refuses.`
                        : live.some((t) => t.state === "ready")
                          ? LIVING_PASS && stance !== "pass"
                            ? "0 to return to the pass, F to collect."
                            : "A plate is up — aim at it and click."
                          : live.some((t) => t.state === "plating")
                            ? "Let it cook to the gold, then click to fire."
                            : railAll.length > 0
                              ? `Orders on the rail — aim at a docket, or press 1–${Math.min(9, railAll.length)}.`
                              : serviceTime - breadAt >= 18
                                ? "G — bread service settles a hanging table."
                                : career.night >= 2 && nextTicketIn > 6
                                  ? "N — call the next order in early."
                                  : !criticFlagged && serviceTime < 100
                                    ? "Spot the inspector — aim and click."
                                    : null}
              </div>
            ) : coachOn ? (
              <div className="hints guide-coach">
                <div className="hint gc-kicker">{coachKicker}</div>
                <div className={`hint${guideGolden ? " urgent" : ""}`}>
                  {rich(coachLine)}
                </div>
              </div>
            ) : (
              (() => {
                // two hands, two problems: the top two live hints stack instead of
                // one evicting the other mid-rush
                const hints: { text: string; urgent?: boolean }[] = [
                  runner &&
                    !runner.fled && {
                      text: "Runner on the floor — SHOO HIM (H)!",
                      urgent: true,
                    },
                  request && {
                    text: `Table ${request.table} wants it ${request.mod} — D to refuse.`,
                    urgent: true,
                  },
                  sauce && {
                    text: SIGNATURE_SERVICE
                      ? stance === "sauce"
                        ? "Stir in a circle · M to whisk."
                        : "Sauce splitting — Q to stir or M to whisk."
                      : "The sauce is splitting — M whisks it.",
                    urgent: true,
                  },
                  themePlay?.state === "open" &&
                    themePlay.beat === "reduction" && {
                      text: "The reduction's breaking — TEND it at sauce (R)!",
                      urgent: true,
                    },
                  !atPass &&
                    live.some((t) => t.state === "ready") && {
                      text: "A plate is up — F collects it.",
                    },
                  live.some((t) => t.state === "plating") && {
                    text: "Plating… F fires it early — wait for the gold.",
                  },
                  railAll.length > 0 && {
                    text: `Orders on the rail — keys 1–${Math.min(9, railAll.length)} call them in.`,
                  },
                  serviceTime - breadAt >= 18 && {
                    text: "G — bread service settles a hanging table.",
                  },
                  career.night >= 2 &&
                    nextTicketIn > 6 && {
                      text: "N — call the next order in early.",
                    },
                  !criticFlagged &&
                    serviceTime < 100 && {
                      text: "Spot the inspector — click them.",
                    },
                ].filter((h): h is { text: string; urgent?: boolean } => !!h);
                return (
                  <div className="hints">
                    {hints.slice(0, 2).map((h) => (
                      <div key={h.text} className={`hint${h.urgent ? " urgent" : ""}`}>
                        {rich(h.text)}
                      </div>
                    ))}
                  </div>
                );
              })()
            )}
            <div className="status">
              <span className="stat">
                <span className="slabel">NIGHT</span>
                <span className="sval">{career.night}</span>
              </span>
              <span className="stat">
                <span className="slabel">SERVED</span>
                <span className="sval">{served}</span>
              </span>
              <span className="stat">
                <span className="slabel">EGO</span>
                <span className="sval">{Math.round(ego)}</span>
              </span>
              <span className="stat">
                <span className="slabel">
                  {closesIn <= 40 ? "LAST ORDERS" : "CLOSES IN"}
                </span>
                <span className={`sval${closesIn <= 40 ? " closing" : ""}`}>
                  {Math.floor(closesIn / 60)}:
                  {String(Math.floor(closesIn % 60)).padStart(2, "0")}
                </span>
              </span>
              <span className="stat">
                <span className="slabel">WALKED</span>
                <span className="sval">{misses}</span>
              </span>
            </div>
            {/* outside the two-column grid: a full-width span inside a
                column-flow grid collapses the stat columns on narrow screens */}
            <span className="status-extra">
              <span>{tierName(ego)}</span>
              {amped && <span className="amped">FIRED UP</span>}
              {streak >= 3 && <span className="amped">×{streak}</span>}
              {(() => {
                if (streak < 3) return null;
                const best = legendsBest;
                if (best > 0 && streak > best)
                  return <span className="amped">NEW HOUSE BEST</span>;
                if (best >= 3)
                  return <span className="ghost-target">best ×{best}</span>;
                return null;
              })()}
            </span>
            {served > 0 && (
              <div
                className="qmeter"
                title="Tonight's food average — 72 earns the second food star, 85 the third"
              >
                <span className="qmeter-label">FOOD</span>
                <div className="qmeter-track">
                  <div
                    className={`qmeter-fill ${avg >= 72 ? "good" : avg >= 58 ? "mid" : "low"}`}
                    style={{ width: `${Math.min(100, (avg / 100) * 100)}%` }}
                  />
                  <div className="qmeter-mark m58" />
                  <div className="qmeter-mark m72" />
                  <div className="qmeter-mark m85" />
                </div>
                <span className="qmeter-num">{Math.round(avg)}</span>
                <span className="qmeter-next">
                  {avg >= 85
                    ? "3rd ★"
                    : `${Math.ceil((avg >= 72 ? 85 : 72) - avg)} to ${
                        avg >= 72 ? "3rd" : "2nd"
                      } ★`}
                </span>
              </div>
            )}
            <Brigade />
            {/* first person shouts the newest line into the room instead */}
            {!firstPerson && <Ticker />}
          </div>
          <div className="house-actions">
            {career.night >= 2 && <StanceBar />}
            <button
              className="btn scream"
              title="Hold Space to charge; costs morale"
              disabled={!!guide}
              onClick={() => scream(1)}
            >
              SCREAM <span className="kbd">SPACE</span>{" "}
              <span className="cost">hold to charge</span>
            </button>
            <button
              className="btn voice"
              title="Brigade voices + review read-out (U)"
              onClick={() => {
                const next = !voiceOn;
                setVoiceEnabled(next);
                setVoiceOn(next);
              }}
            >
              VOICE {voiceOn ? "ON" : "OFF"} <span className="kbd">U</span>
            </button>
            <button
              className="btn bread"
              title="£3 · the commis walks a basket to the hanging table"
              disabled={
                !!openingStep ||
                !!guide ||
                career.cash < 3 ||
                serviceTime - breadAt < 18
              }
              onClick={() => sendBread()}
            >
              BREAD <span className="kbd">G</span>{" "}
              <span className="cost">
                {career.cash < 3
                  ? "need £3"
                  : serviceTime - breadAt < 18
                    ? `out · ${Math.ceil(18 - (serviceTime - breadAt))}s`
                    : "£3"}
              </span>
            </button>
            {career.night >= 2 && (
              <>
                <button
                  className="btn expedite"
                  title="Wave the next order through — +2 station pressure"
                  disabled={
                    !!openingStep ||
                    !!guide ||
                    nextTicketReady ||
                    live.length >= 9
                  }
                  onClick={() => expedite()}
                >
                  NEXT <span className="kbd">N</span>{" "}
                  <span className="cost">
                    {nextTicketReady ? "printing…" : "wave in"}
                  </span>
                </button>
                <button
                  className="btn comp"
                  title="£20 · the room exhales"
                  disabled={comped || !!guide || career.cash < 20}
                  onClick={() => compTable()}
                >
                  COMP <span className="kbd">C</span>{" "}
                  <span className="cost">£20</span>
                </button>
              </>
            )}
          </div>
          <VowRibbon />
          <FolkloreBar />
          <Chorus />
          <Stamp />
          <Milestone />
          <TasteInvite />
          <TakeoverInvite />
          {paused && !taste && !takeover && (
            <div
              className="paused"
              role="button"
              tabIndex={0}
              aria-label="Resume service"
              // the host can pause on focus loss, and a phone has no P key —
              // without a tap target the overlay swallows every press
              onClick={() => togglePause()}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  togglePause();
                }
              }}
            >
              PAUSED — TAP OR PRESS P TO RESUME
            </div>
          )}
          <TasteVignette />
          <TakeoverVignette />
        </>
      )}
      {phase === "review" && <ReviewCard />}
      {phase === "ending" && <Ending />}
    </div>
  );
}
