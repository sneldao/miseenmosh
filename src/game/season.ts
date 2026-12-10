// The Order Book — the residency's nine nights, four of them booked out to a
// visiting chef. A theme is never a reskin: it remaps the pressure of the pass
// (printer pace, docket fuse, rail width, quality floor) and sets its own
// condition for the chef's nod at the review.
//
// Pure data and pure rules — no game state, no audio, no rendering.

export type CuisineId = "spanish" | "french" | "west-african" | "japanese";

export const CUISINES: readonly CuisineId[] = [
  "spanish",
  "french",
  "west-african",
  "japanese",
];

export function isCuisine(v: unknown): v is CuisineId {
  return typeof v === "string" && (CUISINES as readonly string[]).includes(v);
}

/** how a themed night bends the service — multipliers on the pass, not props */
export interface ThemePass {
  /** printer pace multiplier (higher = more dockets) */
  spawnMul: number;
  /** docket fuse multiplier (lower = shorter windows) */
  ttlMul: number;
  /** extra dockets the rail holds, before the scene's ceiling */
  liveCapDelta: number;
  /** quality floor nudge added to every plate's raw score */
  qualityBonus: number;
}

export interface VisitingChef {
  name: string;
  origin: string;
  /** bake key for the voice pass — unused until the audio milestone */
  voice: string;
  demandNative: string;
  demandSub: string;
  nodNative: string;
  nodSub: string;
  missNative: string;
  missSub: string;
}

export type NodRule = "tapas" | "sauce" | "together" | "precision";

/** the one authored mid-service beat — the visiting chef's exam */
export type BeatKind = "wave" | "reduction" | "table" | "course";

export interface ThemeBeat {
  kind: BeatKind;
  /** seconds into service the chef calls the beat */
  at: number;
  /** seconds from the call until it closes; expiry is a miss */
  window: number;
  callNative: string;
  callSub: string;
  keptNative: string;
  keptSub: string;
  lostNative: string;
  lostSub: string;
}

export interface SeasonTheme {
  id: CuisineId;
  label: string;
  cuisine: string;
  /** the booking name for tonight, in the house's voice */
  booking: string;
  /** one line on what the night demands of the pass */
  twist: string;
  blurb: string;
  pass: ThemePass;
  chef: VisitingChef;
  nodRule: NodRule;
  beat: ThemeBeat;
  decor: { id: string; label: string };
  /** dishes the theme will bring once its art lands — not drawn yet */
  signature: string[];
}

export const THEMES: Record<CuisineId, SeasonTheme> = {
  spanish: {
    id: "spanish",
    label: "SPAIN",
    cuisine: "Spanish",
    booking: "The First Guest Chef",
    twist: "small plates, short fuses",
    blurb:
      "Carmen wants the room eating at once: more dockets, tighter windows, nothing cold on the way out.",
    pass: { spawnMul: 1.15, ttlMul: 0.9, liveCapDelta: 1, qualityBonus: 0 },
    chef: {
      name: "CARMEN ALCALÁ",
      origin: "Sevilla",
      voice: "carmen",
      demandNative: "Doce platos, calientes, toda la noche.",
      demandSub: "Twelve plates, warm, all night.",
      nodNative: "Doce calientes, nada devuelto. Así se cocina.",
      nodSub: "Twelve warm, nothing sent back. That is how it is done.",
      missNative: "La sala comió frío. En Sevilla eso no se sirve.",
      missSub: "The room ate cold. In Sevilla that is not served.",
    },
    nodRule: "tapas",
    beat: {
      kind: "wave",
      at: 62,
      window: 36,
      callNative: "¡Una ronda para toda la sala!",
      callSub: "A round for the whole room — all three, before they cool.",
      keptNative: "¡Así! La sala entera, caliente.",
      keptSub: "There — the whole room, warm.",
      lostNative: "La ronda se enfrió.",
      lostSub: "The round went cold.",
    },
    decor: { id: "azulejo", label: "Painted azulejo tiles" },
    signature: ["Tortilla de patatas", "Gambas al ajillo", "Pulpo a la gallega"],
  },
  french: {
    id: "french",
    label: "FRANCE",
    cuisine: "French",
    booking: "Sauce Night",
    twist: "longer fuses, a higher floor",
    blurb:
      "Laurent slows the rail and raises the bar: every plate must clear eighty, or the sauce goes home to Lyon.",
    pass: { spawnMul: 0.95, ttlMul: 1.15, liveCapDelta: 0, qualityBonus: 4 },
    chef: {
      name: "LAURENT VASSEUR",
      origin: "Lyon",
      voice: "laurent",
      demandNative: "La sauce d'abord. Toujours.",
      demandSub: "The sauce first. Always.",
      nodNative: "Voilà. La sauce a parlé.",
      nodSub: "There. The sauce spoke.",
      missNative: "On ne bouscule pas une sauce.",
      missSub: "A sauce is not to be rushed.",
    },
    nodRule: "sauce",
    beat: {
      kind: "reduction",
      at: 70,
      window: 22,
      callNative: "La réduction. Elle a besoin d'une main.",
      callSub: "The reduction needs a hand. Now.",
      keptNative: "Bien. La sauce est sauvée.",
      keptSub: "Good. The sauce is saved.",
      lostNative: "La réduction est morte.",
      lostSub: "The reduction died.",
    },
    decor: { id: "copper", label: "Copper pans on the wall" },
    signature: ["Sole meunière", "Sauce béarnaise", "Île flottante"],
  },
  "west-african": {
    id: "west-african",
    label: "WEST AFRICA",
    cuisine: "West African",
    booking: "The Long Table",
    twist: "fewer tickets, one table",
    blurb:
      "Adaeze brings fewer, bigger dockets and one rule: the table eats together. Nobody waits, nobody leaves hungry.",
    pass: { spawnMul: 0.82, ttlMul: 1.2, liveCapDelta: -1, qualityBonus: 0 },
    chef: {
      name: "ADAEZE OKAFOR",
      origin: "Lagos",
      voice: "adaeze",
      demandNative: "Make una chop together — one table, one pot.",
      demandSub: "Eat together — one table, one pot.",
      nodNative: "Correct. Everybody chop. Nobody leave hungry.",
      nodSub: "Good. Everyone ate. Nobody left hungry.",
      missNative: "The table scatter. That is not how we eat.",
      missSub: "The table scattered. That is not how we eat.",
    },
    nodRule: "together",
    beat: {
      kind: "table",
      at: 64,
      window: 36,
      callNative: "One table, one pot. Make una chop together.",
      callSub: "One table, one pot. Everyone eats together.",
      keptNative: "Correct. Everybody chop, nobody wait.",
      keptSub: "Good. Everyone ate, nobody waited.",
      lostNative: "The table scatter. Nobody chop together.",
      lostSub: "The table scattered. Nobody ate together.",
    },
    decor: { id: "kente", label: "Kente cloth on the wall" },
    signature: ["Jollof rice", "Egusi", "Suya skewers"],
  },
  japanese: {
    id: "japanese",
    label: "JAPAN",
    cuisine: "Japanese",
    booking: "The Quiet Order",
    twist: "tight windows, no mistakes",
    blurb:
      "Chef Sato asks for precision without noise: short fuses, no walkouts, nothing sent back.",
    pass: { spawnMul: 1.0, ttlMul: 0.9, liveCapDelta: 0, qualityBonus: 0 },
    chef: {
      name: "KENJI SATO",
      origin: "Kyoto",
      voice: "kenji",
      demandNative: "冷めた皿は出しません。",
      demandSub: "Nothing goes out cold.",
      nodNative: "静かでした。いい仕事です。",
      nodSub: "It was quiet. Good work.",
      missNative: "音が多すぎます。",
      missSub: "Too much noise.",
    },
    nodRule: "precision",
    beat: {
      kind: "course",
      at: 66,
      window: 36,
      callNative: "コースは順に。一から三まで。",
      callSub: "The courses, in order. One to three.",
      keptNative: "順番通り。静かでした。",
      keptSub: "In order. It was quiet.",
      lostNative: "順番が崩れました。",
      lostSub: "The order broke.",
    },
    decor: { id: "noren", label: "Indigo noren in the doorway" },
    signature: ["Omakase nigiri", "Chawanmushi", "Miso black cod"],
  },
};

/** the nine-night season as the Order Book shows it */
export interface Booking {
  night: number;
  label: string;
  short: string;
  theme: CuisineId | null;
}

export const SEASON: readonly Booking[] = [
  { night: 1, label: "First Service", short: "FIRST", theme: null },
  { night: 2, label: "House Rules", short: "RULES", theme: null },
  { night: 3, label: "The First Guest Chef", short: "SPAIN", theme: "spanish" },
  { night: 4, label: "Sauce Night", short: "FRANCE", theme: "french" },
  { night: 5, label: "The Rival's War", short: "RIVAL", theme: null },
  { night: 6, label: "The Long Table", short: "W. AFRICA", theme: "west-african" },
  { night: 7, label: "Table 101", short: "101", theme: null },
  { night: 8, label: "The Quiet Order", short: "JAPAN", theme: "japanese" },
  { night: 9, label: "The Review", short: "REVIEW", theme: null },
];

export function themeForNight(night: number): SeasonTheme | null {
  const booking = SEASON.find((b) => b.night === night);
  return booking?.theme ? THEMES[booking.theme] : null;
}

/** what the review knows about the night, for judging the chef's nod */
export interface NightFacts {
  stars: number;
  served: number;
  misses: number;
  complaints: number;
  walkouts: number;
  sentBack: number;
  avgQuality: number;
  /** the visiting chef's mid-service exam was kept, not missed */
  beatKept: boolean;
}

// the exam is the booking: a night that ignores the chef's one demand has not
// given them what they came for, however clean the numbers look
export function earnsNod(theme: SeasonTheme, f: NightFacts): boolean {
  if (!f.beatKept) return false;
  switch (theme.nodRule) {
    case "tapas":
      return f.stars >= 4 && f.misses === 0 && f.served >= 12;
    case "sauce":
      return f.stars >= 4 && f.avgQuality >= 78;
    case "together":
      return f.stars >= 3 && f.walkouts === 0 && f.complaints === 0;
    case "precision":
      return f.misses === 0 && f.complaints === 0 && f.served >= 8;
  }
}
