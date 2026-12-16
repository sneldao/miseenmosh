export type TakeoverKind = "catch" | "whisk" | "stay";

/** how long the keepsake invitation waits on the bottom-centre slot */
export const TAKEOVER_OFFER_SECONDS = 2.5;
/** the beat itself: warp, line, return */
export const TAKEOVER_BEAT_SECONDS = 2.2;

export interface TakeoverOffer {
  cookId: number;
  cookName: string;
  kind: TakeoverKind;
  dish: string;
  at: number;
}

export interface TakeoverSession extends TakeoverOffer {
  startedAt: number;
  resumePaused: boolean;
}

export const TAKEOVER_LINE: Record<TakeoverKind, string> = {
  catch: "Caught it.",
  whisk: "I saw it split.",
  stay: "I'm staying.",
};

export const TAKEOVER_VERB: Record<TakeoverKind, string> = {
  catch: "CAUGHT IT",
  whisk: "SAVED THE SAUCE",
  stay: "STAYED",
};

export const TAKEOVER_VOICE_FILE: Record<TakeoverKind, string> = {
  catch: "voice/takeover-petra.mp3",
  whisk: "voice/takeover-dimitri.mp3",
  stay: "voice/takeover-anwar.mp3",
};

export function takeoverDisabled(search: string): boolean {
  try {
    return new URLSearchParams(search).get("takeover") === "0";
  } catch {
    return false;
  }
}

export function takeoverDisabledByUrl(): boolean {
  return typeof location !== "undefined" && takeoverDisabled(location.search);
}

/** "PETRA" → "Petra" — the invite reads like a sentence, the card like a stamp */
export function cookDisplayName(cookName: string): string {
  if (!cookName) return cookName;
  return cookName[0] + cookName.slice(1).toLowerCase();
}
