import { dishProfile, qualityOfCondition, type DishCondition, type RecipeFinish } from "./culinary";

export type TasteBand = "nectar" | "delight" | "fine" | "horror";

export const TASTE_SECONDS = 5.4;
export const TASTE_FINE_SECONDS = 3.6;
export const TASTE_OFFER_SECONDS = 4.0;
export const TASTE_CLOSE_GUARD_MS = 500;
export const TASTE_HOLD_MAX = 2.6;
export const MAX_TASTES_PER_SERVICE = 3;
export const NECTAR_AT = 85;

export const FLAVOUR_AXES = ["salt", "butter", "acid", "fire", "garden"] as const;
export type FlavourAxis = (typeof FLAVOUR_AXES)[number];
export type FlavourProfile = Record<FlavourAxis, number>;

export interface TasteOffer {
  ticketId: number;
  dish: string;
  table: number;
  /** the recipient resolved when this exact plate was dispatched */
  guestId: number;
  at: number;
  critic: boolean;
  cookName: string;
  quality: number;
  condition: DishCondition;
  recipeFinish?: RecipeFinish;
  signatureNoticed: boolean;
  chips: string[];
}

export interface TasteSession extends TasteOffer {
  band: TasteBand;
  startedAt: number;
  duration: number;
  resumePaused: boolean;
}

export interface TasteTally {
  offered: number;
  taken: number;
  nectar: number;
  delight: number;
  fine: number;
  horror: number;
  signature: number;
}

export function emptyTally(): TasteTally {
  return { offered: 0, taken: 0, nectar: 0, delight: 0, fine: 0, horror: 0, signature: 0 };
}

export function bandOf(quality: number): TasteBand {
  if (quality >= NECTAR_AT) return "nectar";
  if (quality >= 72) return "delight";
  if (quality >= 45) return "fine";
  return "horror";
}

export function tasteDisabled(search: string): boolean {
  try {
    return new URLSearchParams(search).get("taste") === "0";
  } catch {
    return false;
  }
}

export function tasteDisabledByUrl(): boolean {
  return typeof location !== "undefined" && tasteDisabled(location.search);
}

interface DishTaste {
  flavour: FlavourProfile;
  nectar: string;
  delight: string;
  fine: string;
  horror: string;
}

const FALLBACK_TASTE: DishTaste = {
  flavour: { salt: 0.55, butter: 0.65, acid: 0.35, fire: 0.1, garden: 0.35 },
  nectar: "Everything in balance. Nothing out of place.",
  delight: "A clean, generous plate.",
  fine: "A decent plate. It does what it says.",
  horror: "It tastes of the moment it stopped being cared for.",
};

export const DISH_TASTE: Record<string, DishTaste> = {
  "Beef Wellington": {
    flavour: { salt: 0.55, butter: 0.85, acid: 0.25, fire: 0.1, garden: 0.45 },
    nectar: "The pastry gives like a held breath. Perfect.",
    delight: "Butter, beef, a whisper of thyme. That is the dish.",
    fine: "The beef is right. The room is not on its feet.",
    horror: "Pastry, beef, and something that has stopped trying.",
  },
  "Scallop, one": {
    flavour: { salt: 0.8, butter: 0.6, acid: 0.55, fire: 0.05, garden: 0.2 },
    nectar: "One bite. Salt, sweet, and then nothing — gone too soon.",
    delight: "It tastes of the sea, briefly and kindly.",
    fine: "A decent scallop. It asked for nothing more.",
    horror: "It tastes of the pan, and of a mistake.",
  },
  "Red mullet, crying": {
    flavour: { salt: 0.6, butter: 0.55, acid: 0.65, fire: 0.05, garden: 0.7 },
    nectar: "The skin is crisp and the fish is barely done. Beautiful.",
    delight: "Herbs, lemon, a clean line of flavour.",
    fine: "The fish is fine. The sauce is the one weeping.",
    horror: "It tastes tired. The sauce has given up.",
  },
  "Risotto (stood up)": {
    flavour: { salt: 0.75, butter: 0.8, acid: 0.3, fire: 0.05, garden: 0.4 },
    nectar: "It stands. It trembles. It is exactly right.",
    delight: "Creamy, salted, with a bite at the centre.",
    fine: "It holds. The rice has lost a little wonder.",
    horror: "It does not stand. It sits there, defeated.",
  },
  "Lamb sauce (missing)": {
    flavour: { salt: 0.65, butter: 0.8, acid: 0.35, fire: 0.05, garden: 0.55 },
    nectar: "The sauce is here, and it is everything. Lamb and patience.",
    delight: "Deep, glossy, reduced to the right whisper.",
    fine: "The lamb is good. The sauce is on trial.",
    horror: "Where is the sauce? It tastes of absence.",
  },
  "Pommes purée": {
    flavour: { salt: 0.6, butter: 0.95, acid: 0.1, fire: 0.0, garden: 0.2 },
    nectar: "Like eating a cloud that was trained in butter.",
    delight: "Butter and salt. Dimitri's whisk is in this.",
    fine: "Smooth. Forgiving. It asks nothing of you.",
    horror: "Cold, grainy, and it tastes of hurry.",
  },
  "Foie torchon": {
    flavour: { salt: 0.55, butter: 0.9, acid: 0.35, fire: 0.0, garden: 0.3 },
    nectar: "It melts before you can decide about it. Extraordinary.",
    delight: "Rich, clean, and quiet. Leave it alone.",
    fine: "It is fine. It is not the one you remember.",
    horror: "Heavy, grey, wrong at the edges.",
  },
  "Soufflé (weeping)": {
    flavour: { salt: 0.35, butter: 0.85, acid: 0.1, fire: 0.0, garden: 0.25 },
    nectar: "It rises past the rim and holds. Perfect.",
    delight: "Light as a lie and twice as sweet.",
    fine: "It rose. It did not fall. It did not soar.",
    horror: "It weeps. It tastes of egg and apology.",
  },
  "Tart of the day": {
    flavour: { salt: 0.5, butter: 0.8, acid: 0.55, fire: 0.0, garden: 0.45 },
    nectar: "Sharp fruit, sweet butter, a base that shatters just so.",
    delight: "The fruit sings and the pastry listens.",
    fine: "Sweet and neat. A safe plate.",
    horror: "The pastry is a rumour of itself. It tastes of wet sand.",
  },
};

export function tasteFor(dish: string): DishTaste {
  return DISH_TASTE[dish] ?? FALLBACK_TASTE;
}

export function verdictLine(dish: string, band: TasteBand): string {
  return tasteFor(dish)[band];
}

const DEFECT_NOTES = {
  collapsed: "The shape has given up.",
  under: "Raw at the centre.",
  over: "The edges taste of the pan's heat.",
  split: "Oil and butter are no longer speaking.",
  cold: "Cold where it should be hot.",
  warm: "Lukewarm.",
  hurried: "Thrown down, not finished.",
} as const;

export const IDEAL_NOTE = "Not a thing out of place.";

export function defectNotes(dish: string, condition: DishCondition): string[] {
  const notes: string[] = [];
  if (condition.structure === "collapsed") notes.push(DEFECT_NOTES.collapsed);
  if (condition.technique === "under") notes.push(DEFECT_NOTES.under);
  else if (condition.technique === "over") notes.push(DEFECT_NOTES.over);
  if (condition.sauce === "split") notes.push(DEFECT_NOTES.split);
  if (dishProfile(dish).servedHot) {
    if (condition.temperature === "cold") notes.push(DEFECT_NOTES.cold);
    else if (condition.temperature === "warm") notes.push(DEFECT_NOTES.warm);
  }
  if (condition.plating === "hurried") notes.push(DEFECT_NOTES.hurried);
  return notes;
}

const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
const round2 = (v: number) => Math.round(v * 100) / 100;

export function tasteAxes(dish: string, condition: DishCondition, band: TasteBand): FlavourProfile {
  const base = tasteFor(dish).flavour;
  const out: FlavourProfile = { ...base };
  if (band === "nectar" || band === "delight") {
    FLAVOUR_AXES.forEach((axis, i) => {
      const j = (((i + 1) * 37 + dish.length * 13) % 9) / 8 - 0.5;
      out[axis] = clamp01(base[axis] + j * 0.08);
    });
    return out;
  }
  if (band === "fine") {
    const mean = FLAVOUR_AXES.reduce((t, k) => t + base[k], 0) / FLAVOUR_AXES.length;
    FLAVOUR_AXES.forEach((axis) => {
      out[axis] = base[axis] + (mean - base[axis]) * 0.2;
    });
    return out;
  }
  const multiplyAll = (f: number) => {
    FLAVOUR_AXES.forEach((axis) => (out[axis] *= f));
  };
  if (condition.structure === "collapsed") multiplyAll(0.45);
  if (condition.technique === "under") out.garden = Math.max(out.garden, 0.9);
  else if (condition.technique === "over") {
    out.fire = Math.max(out.fire, 0.85);
    out.butter *= 0.55;
  }
  if (condition.sauce === "split") {
    out.butter = Math.min(1, out.butter + 0.4);
    out.acid *= 0.35;
  }
  if (dishProfile(dish).servedHot) {
    if (condition.temperature === "cold") multiplyAll(0.5);
    else if (condition.temperature === "warm") multiplyAll(0.8);
  }
  if (condition.plating === "hurried") {
    FLAVOUR_AXES.forEach((axis, i) => {
      out[axis] = clamp01(out[axis] + (i % 2 ? 0.15 : -0.15));
    });
  }
  FLAVOUR_AXES.forEach((axis) => (out[axis] = round2(clamp01(out[axis]))));
  return out;
}

export interface PlatePreview {
  quality: number;
  band: TasteBand;
  verdict: string;
  axes: FlavourProfile;
  notes: string[];
}

export function previewPlate(dish: string, condition: DishCondition): PlatePreview {
  const quality = qualityOfCondition(dish, condition);
  const band = bandOf(quality);
  return {
    quality,
    band,
    verdict: verdictLine(dish, band),
    axes: tasteAxes(dish, condition, band),
    notes: defectNotes(dish, condition),
  };
}

export interface OfferRulesInput {
  phase: string;
  openingStep: string | null;
  paused: boolean;
  glossary: boolean;
  tasteOpen: boolean;
  tastedDishes: readonly string[];
  tasteCount: number;
  disabled: boolean;
}

export function canOfferTaste(
  s: OfferRulesInput,
  plate: { dish: string; critic: boolean },
): boolean {
  if (s.phase !== "service" || s.openingStep || s.paused || s.glossary || s.tasteOpen || s.disabled) return false;
  if (plate.critic) return true;
  return !s.tastedDishes.includes(plate.dish) && s.tasteCount < MAX_TASTES_PER_SERVICE;
}

export type TasteStage = "lift" | "bite" | "verdict" | "after";

export function tasteStage(elapsed: number, duration: number): TasteStage {
  if (elapsed < 0.4) return "lift";
  if (elapsed < 2.4) return "bite";
  if (elapsed < Math.max(2.4, duration - 1.0)) return "verdict";
  return "after";
}

export interface LingerState {
  remainingMs: number;
  extraMs: number;
}

export function stepLinger(
  state: LingerState,
  dtMs: number,
  holding: boolean,
  maxExtraMs = TASTE_HOLD_MAX * 1000,
): LingerState {
  if (!holding) {
    return { remainingMs: Math.max(0, state.remainingMs - dtMs), extraMs: state.extraMs };
  }
  const grant = Math.min(dtMs, Math.max(0, maxExtraMs - state.extraMs));
  const drain = Math.max(0, dtMs - grant);
  return {
    remainingMs: Math.max(0, state.remainingMs - drain),
    extraMs: state.extraMs + grant,
  };
}
