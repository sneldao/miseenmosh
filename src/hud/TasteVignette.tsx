import { useEffect, useRef, useState } from "react";
import { useGame } from "../game/state";
import {
  FLAVOUR_AXES,
  IDEAL_NOTE,
  TASTE_CLOSE_GUARD_MS,
  TASTE_OFFER_SECONDS,
  defectNotes,
  stepLinger,
  tasteAxes,
  tasteStage,
  verdictLine,
  type FlavourProfile,
  type TasteBand,
} from "../game/taste";
import { SIGNATURE_SERVICE } from "../scene/livingPass";
import castPetra from "../../assets/recraft/cast-gilliam/petra-512.webp";
import castDimitri from "../../assets/recraft/cast-gilliam/dimitri-512.webp";
import castAnwar from "../../assets/recraft/cast-gilliam/anwar-512.webp";

export const CAST_PORTRAIT: Record<string, string> = {
  PETRA: castPetra,
  DIMITRI: castDimitri,
  ANWAR: castAnwar,
};

export const TASTE_BAND_LABEL: Record<TasteBand, string> = {
  nectar: "NECTAR",
  delight: "DELIGHT",
  fine: "FINE",
  horror: "HORROR",
};

/** five flavour axes — drawn as a bar, not a number */
export function TasteAxes({ axes }: { axes: FlavourProfile }) {
  return (
    <div className="taste-axes" aria-hidden>
      {FLAVOUR_AXES.map((axis, i) => (
        <div className="taste-axis" key={axis} style={{ ["--i" as string]: i }}>
          <span className="taste-axis-label">{axis}</span>
          <span className="taste-track">
            <span className="taste-fill" style={{ ["--v" as string]: axes[axis] }} />
          </span>
        </div>
      ))}
    </div>
  );
}

/** the invitation: four seconds of service time, draining */
export function TasteInvite() {
  const offer = useGame((s) => s.tasteOffer);
  const takeoverOffer = useGame((s) => s.takeoverOffer);
  const takeover = useGame((s) => s.takeover);
  const serviceTime = useGame((s) => s.serviceTime);
  const openTaste = useGame((s) => s.openTaste);
  if (!offer || takeoverOffer || takeover) return null;
  const left = Math.max(0, 1 - (serviceTime - offer.at) / TASTE_OFFER_SECONDS);
  return (
    <div className="taste-invite" role="status">
      <button className="taste-prompt" onClick={() => openTaste()}>
        <span className="taste-where">
          TABLE {offer.table} · {offer.dish.toUpperCase()}
        </span>
        <span className="taste-act">
          <span className="kbd">L</span> {SIGNATURE_SERVICE ? "preview the first bite" : "taste it with them"}
        </span>
      </button>
      <div className="taste-drain">
        <span style={{ transform: `scaleX(${left})` }} />
      </div>
    </div>
  );
}

/** the first bite: one plate, tasted slowly, service frozen behind it */
export function TasteVignette() {
  const taste = useGame((s) => s.taste);
  const closeTaste = useGame((s) => s.closeTaste);
  const recipeCredit = useGame((s) => s.career.recipeCredit);
  const [elapsed, setElapsed] = useState(0);
  const linger = useRef({ remainingMs: 0, extraMs: 0 });
  const holding = useRef(false);
  const startedRef = useRef(0);

  useEffect(() => {
    if (!taste) return;
    startedRef.current = taste.startedAt;
    linger.current = { remainingMs: taste.duration * 1000, extraMs: 0 };
    holding.current = false;
    setElapsed(Math.max(0, performance.now() - taste.startedAt));
    let raf = 0;
    let last = performance.now();
    let lastPaint = 0;
    const loop = (now: number) => {
      const dt = Math.min(120, Math.max(0, now - last));
      last = now;
      linger.current = stepLinger(linger.current, dt, holding.current);
      if (now - lastPaint >= 50) {
        lastPaint = now;
        setElapsed(now - startedRef.current);
      }
      if (linger.current.remainingMs <= 0) {
        closeTaste();
        return;
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    const down = (e: KeyboardEvent) => {
      if (e.key === "l" || e.key === "L") holding.current = true;
    };
    const up = (e: KeyboardEvent) => {
      if (e.key === "l" || e.key === "L") holding.current = false;
    };
    const blur = () => {
      holding.current = false;
    };
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    window.addEventListener("blur", blur);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
      window.removeEventListener("blur", blur);
    };
  }, [taste, closeTaste]);

  if (!taste) return null;
  const duration = taste.duration;
  const tSec = Math.min(Math.max(0, elapsed / 1000), duration);
  const stage = tasteStage(tSec, duration);
  const axes = tasteAxes(taste.dish, taste.condition, taste.band);
  const notes = defectNotes(taste.dish, taste.condition);
  const line = verdictLine(taste.dish, taste.band);
  const portrait = CAST_PORTRAIT[taste.cookName];
  const creditName =
    recipeCredit && recipeCredit.credit === "shared" ? recipeCredit.contributor : null;
  const aftertaste = taste.signatureNoticed
    ? `They notice the thyme and parsley — ${creditName ? `${creditName}'s finish` : "the house finish"}.`
    : "The pass waits for this answer.";
  const left = Math.max(0, 1 - tSec / duration);
  const live = SIGNATURE_SERVICE && taste.guestId >= 0;
  const tryClose = () => {
    if (performance.now() - taste.startedAt < TASTE_CLOSE_GUARD_MS) return;
    closeTaste();
  };
  return (
    <div
      className={`taste is-${taste.band} stage-${stage}${live ? " signature-bite" : ""}`}
      role="dialog"
      aria-label={`Taste ${taste.dish} with table ${taste.table}`}
      onClick={tryClose}
    >
      <div className="taste-bar top" />
      <div className="taste-bar bottom" />
      {live && (
        <div className="taste-scene-label">
          <span>TABLE {taste.table}</span>
          <em>the first bite</em>
        </div>
      )}
      <div className="taste-card" onClick={(e) => e.stopPropagation()}>
        <div className="taste-eyebrow">
          {portrait ? (
            <img className="taste-medallion" src={portrait} alt={taste.cookName} />
          ) : (
            <span className="taste-medallion" />
          )}
          <span>
            TABLE {taste.table} · {taste.cookName}'S HAND
          </span>
          {taste.critic && <span className="taste-critic">THE INSPECTOR'S PLATE</span>}
        </div>
        <div className="taste-dish">{taste.dish}</div>
        <div className="taste-band">{TASTE_BAND_LABEL[taste.band]}</div>
        {live ? (
          <>
            <div className="taste-verdict">“{line}”</div>
            {(stage === "verdict" || stage === "after") && (
              <div className="taste-after">{aftertaste}</div>
            )}
            <details className="taste-details">
              <summary>the plate, in words</summary>
              <TasteAxes axes={axes} />
              <div className="taste-note">{notes[0] ?? IDEAL_NOTE}</div>
              <div className="taste-chips">
                {taste.chips.map((c) => (
                  <span className="taste-chip" key={c}>
                    {c}
                  </span>
                ))}
              </div>
            </details>
          </>
        ) : (
          <>
            <TasteAxes axes={axes} />
            <div className="taste-note">{notes[0] ?? IDEAL_NOTE}</div>
            <div className="taste-verdict">“{line}”</div>
            {(stage === "verdict" || stage === "after") && (
              <>
                <div className="taste-after">{aftertaste}</div>
                <div className="taste-chips">
                  {taste.chips.map((c) => (
                    <span className="taste-chip" key={c}>
                      {c}
                    </span>
                  ))}
                </div>
              </>
            )}
          </>
        )}
        <div className="taste-hint">
          hold <span className="kbd">L</span> to savour · click or <span className="kbd">ESC</span> for the pass
        </div>
        <div className="taste-timer">
          <span style={{ transform: `scaleX(${left})` }} />
        </div>
      </div>
    </div>
  );
}
