import { useEffect, useState } from "react";
import { useGame } from "../game/state";
import {
  TAKEOVER_BEAT_SECONDS,
  TAKEOVER_OFFER_SECONDS,
  TAKEOVER_VERB,
  cookDisplayName,
} from "../game/takeover";
import { CAST_PORTRAIT } from "./TasteVignette";

export const TAKEOVER_CLOSE_GUARD_MS = 350;

/** the offer: 2.5 s of service time after a keepsake rescue, draining */
export function TakeoverInvite() {
  const offer = useGame((s) => s.takeoverOffer);
  const serviceTime = useGame((s) => s.serviceTime);
  const openTakeover = useGame((s) => s.openTakeover);
  if (!offer) return null;
  const left = Math.max(0, 1 - (serviceTime - offer.at) / TAKEOVER_OFFER_SECONDS);
  const name = cookDisplayName(offer.cookName);
  return (
    <div className={`takeover-invite is-${offer.kind}`} role="status">
      <button className="takeover-prompt" onClick={() => openTakeover()}>
        <span className="takeover-where">
          {offer.cookName} · {TAKEOVER_VERB[offer.kind]}
        </span>
        <span className="takeover-act">
          <span className="kbd">L</span> take {name}'s hands
        </span>
      </button>
      <div className="takeover-drain">
        <span style={{ transform: `scaleX(${left})` }} />
      </div>
    </div>
  );
}

/** Z1: step into the cook's hands for one beat — service frozen behind it */
export function TakeoverVignette() {
  const takeover = useGame((s) => s.takeover);
  const closeTakeover = useGame((s) => s.closeTakeover);
  const [elapsed, setElapsed] = useState(0);

  useEffect(() => {
    if (!takeover) return;
    const startedAt = takeover.startedAt;
    setElapsed(Math.max(0, performance.now() - startedAt));
    let raf = 0;
    let lastPaint = 0;
    const loop = (now: number) => {
      const ms = now - startedAt;
      if (now - lastPaint >= 50) {
        lastPaint = now;
        setElapsed(ms);
      }
      if (ms >= TAKEOVER_BEAT_SECONDS * 1000) {
        closeTakeover();
        return;
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [takeover, closeTakeover]);

  if (!takeover) return null;
  const durationMs = TAKEOVER_BEAT_SECONDS * 1000;
  const ms = Math.min(Math.max(0, elapsed), durationMs);
  const left = Math.max(0, 1 - ms / durationMs);
  const portrait = CAST_PORTRAIT[takeover.cookName];
  const name = takeover.cookName;
  const tryClose = () => {
    if (performance.now() - takeover.startedAt < TAKEOVER_CLOSE_GUARD_MS) return;
    closeTakeover();
  };
  const sub =
    takeover.kind === "catch"
      ? `${name} caught the split before the pass did. The plate is whole because of these hands.`
      : takeover.kind === "whisk"
        ? `${name} saw the sauce break and pulled it back. This is what that save looks like.`
        : `${name} is staying. The station held because someone chose it.`;
  const quote =
    takeover.kind === "catch"
      ? "Caught it."
      : takeover.kind === "whisk"
        ? "I saw it split."
        : "I'm staying.";
  return (
    <div
      className={`takeover is-${takeover.kind}`}
      role="dialog"
      aria-label={`${name}'s hands`}
      onClick={tryClose}
    >
      <div className="takeover-bar top" />
      <div className="takeover-bar bottom" />
      <div className="takeover-card" onClick={(e) => e.stopPropagation()}>
        <div className="takeover-eyebrow">
          {portrait ? (
            <img className="takeover-medallion" src={portrait} alt={name} />
          ) : (
            <span className="takeover-medallion" />
          )}
          <span>
            {name}'S HANDS{takeover.dish ? ` · ${takeover.dish.toUpperCase()}` : ""}
          </span>
        </div>
        <div className="takeover-line">“{quote}”</div>
        <div className="takeover-sub">{sub}</div>
        <div className="takeover-hint">
          any key or click for the pass
        </div>
        <div className="takeover-timer">
          <span style={{ transform: `scaleX(${left})` }} />
        </div>
      </div>
    </div>
  );
}
