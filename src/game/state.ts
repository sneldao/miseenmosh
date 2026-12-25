import { create } from "zustand";
import { useStoreWithEqualityFn } from "zustand/traditional";
import { mulberry32, daySeed, dayKeySeed, utcDayKey } from "./seed";
import {
  dayKeyFor,
  liveStreak,
  loadDayRecord,
  recordDayPlayed,
  saveDayRecord,
} from "./habit";
import { sfx, unlockAudio, setMasterMuted, duckAmbience, playCookCell } from "./sound";
import { speakBaked, speakChatter, speakChatterAnswer, speakChef, speakChefThen, speakChorus, speakLine, speakReview, speakTaste, speakTakeover } from "./voice";
import { tasteCuePlan } from "./audioPlan";
import {
  TAKEOVER_OFFER_SECONDS,
  takeoverDisabledByUrl,
  type TakeoverOffer,
  type TakeoverSession,
} from "./takeover";
import {
  TASTE_FINE_SECONDS,
  TASTE_OFFER_SECONDS,
  TASTE_SECONDS,
  bandOf,
  canOfferTaste,
  emptyTally,
  tasteDisabledByUrl,
  verdictLine,
  type TasteOffer,
  type TasteSession,
  type TasteTally,
} from "./taste";
import { initOg, submitBoard, unlockAch, trackEvent } from "./og";
import {
  earnsNod,
  isCuisine,
  themeForNight,
  type BeatKind,
  type CuisineId,
} from "./season";
import {
  CHEF_BARKS,
  STATION_BARKS,
  BRIGADE_RESPONSES,
  CHATTER_EXCHANGES,
  CHATTER_GRUMBLES,
  CHATTER_PRAISE,
  NATIVE_ROOM,
  NATIVE_ANGRY,
  NATIVE_TIP,
  NATIVE_CLEAN,
  NATIVE_REMAKE,
  BRAVO_TAKE,
  GUEST_HECKLES,
  RIVAL_LINES,
  pick,
  MEALS,
  FAMILY_LINES,
  FAMILY_CRAFT,
  GRUDGE_BARKS,
  BEEFCAKES_WARN,
  BEEFCAKES_STEAL_LINES,
  PRESS_TELLS,
  COUPLE_FIGHT,
  REGULARS_KIND,
  REGULARS_FORGIVE,
  SMOKE_WARN,
  EXPO_FIRE,
  EXPO_HANDS,
  EXPO_CORNER,
  TRILOGY_WELLY,
  EMPTY_PASS_SCREAM,
  VAN_REMINDER,
  FISH_JOKE,
  OUTBID_BEEFCAKES,
  FOLKLORE_FORK_WARN,
  FOLKLORE_FORK_SAVED,
  FOLKLORE_FORK_IGNORED,
  FOLKLORE_GLASS_WARN,
  FOLKLORE_GLASS_SAVED,
  FOLKLORE_COAT_WARN,
  FOLKLORE_COAT_SAVED,
  FOLKLORE_RETURN_WARN,
  FOLKLORE_FLASH_WARN,
  TABLE101_SEAT,
  TABLE101_MOVE,
  SEATING_LINES,
  VOW_LINES,
  PERMANENT_101,
  TRUCE_LINES,
  BEEFCAKES_PRICEWAR,
  HONOR_LINES,
  MADAME_CAM_NOD,
  GILLIAM_CAM_CRAFT,
  FATIGUE_BARKS,
  FLYING_BARKS,
} from "./barks";
import {
  CRITICS,
  criticForNight,
  criticTell,
  type CriticPersona,
} from "./critics";
import {
  appendServiceEvent,
  type FolkloreOutcome,
  type ServiceEvent,
  type TellKind,
} from "./serviceEvents";
import { SAUCE_CUE_HOLD_SECONDS, selectSauceCue, type SauceCueStamp } from "./sauceCue";
import { GROUPED_LOADS, HATCH_RELAY } from "../scene/livingPass";
import {
  advanceDelivery,
  createBreadDispatch,
  createCourseDispatch,
  emptyDelivery,
  enqueueDelivery,
  resolveRecipient,
  toLastDelivery,
  type DeliveryState,
  type Dispatch,
  type JudgedPlate,
} from "./delivery";
import { deriveMood, spikeStrengths } from "./mood";
import { evidenceBark } from "./evidenceBark";
import { cookDuration } from "./stationTask";
import {
  buildServiceStory,
  nightAccounts,
  petraCoachingNote,
  reviewNarration,
} from "./serviceReview";
import { resolveSideOrder, sideOrderFor } from "./serviceScore";
import {
  commitGoal,
  creditGoal,
  goalFor,
  harmlessMismatch,
  type GoalPin,
} from "./docketGoals";
import { scoreService } from "./serviceScore";
import {
  nightContract,
  lowestMoraleCook,
  retentionTarget,
  chefCoverMultiplier,
  recoveryCorrectionBonus,
} from "./nightArc";
import { buildEnding } from "./ending";
import { INTRO } from "./introCopy";
import {
  type DishCondition,
  type Correction,
  type RecipeFinish,
  type RecipeRevision,
  type OrderState,
  conditionFromCooking,
  qualityOfCondition,
  coolCondition,
  correctionNeeded,
  CORRECTION_LABEL,
  canStartOrder,
  canCollectOrder,
  cleanRecipeHistory,
  currentWellingtonRecipe,
  reviseWellington,
  WELLINGTON_FINISHES,
  SAUCE_CORRECTION_SECONDS,
  dishProfile,
} from "./culinary";

export type Verdict = "serve" | "sendback" | "smash";
export type OpeningStep = "serve" | "call" | "judge" | "inspect";
export type Phase = "title" | "briefing" | "service" | "review" | "ending";
export type PlateTier = "pristine" | "serviceable" | "criminal";

export interface Ticket {
  id: number;
  dish: string;
  table: number;
  station: number;
  age: number;
  state: OrderState;
  /** serviceTime when plating completes */
  plateAt: number;
  plateDur: number;
  /** true when the chef covers a walked-out station */
  byChef: boolean;
  quality: number;
  verdict: Verdict | null;
  /** fire-early call: golden = kissed by the pan, rushed = raw but free */
  sear: "golden" | "rushed" | null;
  /** split-sauce event: whisked back (saved) or gone out broken (split) */
  sauce: "saved" | "split" | null;
  /** canonical food condition, sampled once when cooking finished */
  condition?: DishCondition;
  /** serviceTime the plate became ready — drives cooling */
  readyAt?: number;
  /** a judged send-back told the cook what to fix; the remake honours it */
  requestedCorrection?: Correction;
  /** Wellington revision snapshot at call time */
  recipeFinish?: RecipeFinish;
  recipeContributor?: string;
  /** authored teaching ticket: first sauce or first judgment */
  lesson?: "split-jus" | "first-sauce" | "opening-judgment";
  /** the chef put eyes on this plate before judging — false makes a serve a blind bet */
  inspected?: boolean;
  /** one of the visiting chef's exam dockets — the round, the long table, the omakase */
  beat?: boolean;
  /** omakase course number, 1–3: served in order or the exam is missed */
  course?: number;
}

export interface Cook {
  id: number;
  name: string;
  station: number;
  skill: number; // 0..1
  morale: number; // 0..100
  walkedOut: boolean;
  trauma: number; // nights spent broken — drains faster forever
  overloadT: number; // seconds spent drowning (>3 live tickets)
  burning: boolean; // station is on fire
  walkoutAt: number; // serviceTime of the apron throw, for physics
  fave: string; // the dish they nail when it matters
  grudge: string | null; // what they haven't forgiven — fumbles more, cooks bitter
  honored?: boolean; // twice-praised: a name moment, and a once-a-night keepsake save
  honoredUsed?: boolean; // keepsake spent tonight
  smoked: boolean; // the smoke warning already fired tonight
  mood?: import("./mood").Mood; // transient: derived each tick, reset nightly, never persisted
  spikes?: import("./mood").CookSpikes; // transient: event-spike timestamps, never persisted
}

export type GuestKind = "critic" | "press" | "regulars" | "couple" | "walkin";
/** where the chef's body is — sinks ↔ sauce ↔ pass ↔ room, walked with Q/W */
export type Stance = "sinks" | "sauce" | "pass" | "room";
/** the line, left to right: pot-wash, the pan, the pass, the door */
export const STANCE_ORDER: Stance[] = ["sinks", "sauce", "pass", "room"];

/** the visiting chef's one authored exam: called mid-service, kept or missed */
export interface ThemePlay {
  cuisine: CuisineId;
  beat: BeatKind;
  state: "armed" | "open" | "kept" | "lost";
  /** serviceTime the dockets landed — -1 while armed */
  at: number;
  /** serviceTime the exam closes; expiry is a miss */
  until: number;
  /** the exam's own dockets, in call order */
  ids: number[];
  /** tables the exam sits at: one long table, or three for a round */
  tables: number[];
  /** what has gone out, in serve order — done dockets are pruned at tick, so
   *  the exam keeps its own receipt for the together-window and the sequence */
  served: { id: number; at: number; course?: number }[];
  resolvedAt?: number;
}

export interface Guest {
  id: number;
  table: number;
  isCritic: boolean;
  kind: GuestKind;
  tellClock: number;
  /** how many tells this table has given — the critic escalates */
  tells: number;
  /** the regulars' mercy: walkouts forgiven before they walk (2 on dessert nights) */
  mercy: number;
  /** serviceTime of last tell burst; drives the phone flash */
  tellAt: number;
  /** what the last tell looked like — notebook, phone, or inspection; null = no visible tell */
  tellKind: TellKind | null;
}

export interface FeedItem {
  id: number;
  text: string;
  kind: "info" | "good" | "bad" | "drama";
  /** who said it, when the room knows — a cook's name for the speech bubble */
  who?: string;
}

export interface Review {
  stars: number;
  quote: string;
  covers: number;
  avgQuality: number;
  avgHospitality: number;
  foodStars: number;
  hospitalityStars: number;
  brigadeStars: number;
  penalties: number;
  complaints: number;
  misses: number;
  walkouts: number;
  smashed: number;
  spotted: boolean;
  ego: number;
  bestStreak: number;
  criticVerdict: string;
  /** nobody screamed across a real service — the food shouted instead */
  silent: boolean;
  /** the defining incident of the night, from the recorded events */
  incident: string;
  /** what tonight's facts mean for tomorrow */
  consequence: string;
  sentBack: number;
  screams: number;
  /** call-the-board result line + cash payout (applied next morning) */
  betLine?: string;
  /** the nightly side order, held — ego paid at close */
  sideLine?: string;
  betCash?: number;
  /** 9/10 missions: vow judged first, folklore paid off */
  vowLine?: string;
  folkloreLine?: string;
  /** 4–5★: the magazine cover line */
  cover?: string;
  /** the press headline — names the night, not the numbers */
  headline?: string;
  /** guest-chef night: the visitor's line at close */
  themeLine?: string;
  /** the visitor gave the nod — the night's own win condition */
  chefNod?: boolean;
  /** the first bite tally from tonight's service */
  tasted?: TasteTally;
}

const DISHES: { name: string; station: number }[] = [
  { name: "Scallop, one", station: 0 },
  { name: "Beef Wellington", station: 0 },
  { name: "Red mullet, crying", station: 0 },
  { name: "Risotto (stood up)", station: 1 },
  { name: "Lamb sauce (missing)", station: 1 },
  { name: "Pommes purée", station: 1 },
  { name: "Foie torchon", station: 2 },
  { name: "Soufflé (weeping)", station: 2 },
  { name: "Tart of the day", station: 2 },
];

const COOK_ROSTER: {
  name: string;
  station: number;
  skill: number;
  fave: string;
}[] = [
  { name: "PETRA", station: 0, skill: 0.72, fave: "Beef Wellington" },
  { name: "DIMITRI", station: 1, skill: 0.55, fave: "Pommes purée" },
  { name: "ANWAR", station: 2, skill: 0.64, fave: "Soufflé (weeping)" },
];

const STATION_FAVE = ["Beef Wellington", "Pommes purée", "Soufflé (weeping)"];
const STATION_PAN = [-0.6, 0, 0.6];

/** pan a table's business across the room: tables 10–14, left to right */
function tablePan(table: number): number {
  return Math.max(-1, Math.min(1, ((table - 12) / 2) * 0.7));
}

/** a fair shuffle for the tables a guest chef's round is spread across */
function shuffledTables(tables: number[], rng: () => number): number[] {
  const a = [...tables];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

const NEW_BLOOD = ["RUE", "MAGS", "OTIS", "LEN", "VIV", "COLE", "IDA", "THOM"];

export const VENUES = [
  {
    name: "STALL 86",
    sub: "a street stall with delusions",
    price: 14,
    spawnMul: 1.0,
    tellMul: 1.0,
  },
  {
    name: "LE MOSH",
    sub: "a bistro with a landlord problem",
    price: 22,
    spawnMul: 0.9,
    tellMul: 0.85,
  },
  {
    name: "MOSH & SON",
    sub: "the flagship. behave.",
    price: 32,
    spawnMul: 0.8,
    tellMul: 0.7,
  },
];

export const SERVICE_LEN = 150;
/** how many dockets the room will hold at once, by night — the wall the
 *  player hits when the printer outruns the brigade.
 *
 *  It tracks the night arc (n + 3, capped at 9) rather than jumping to the
 *  ceiling: at a 55 s docket fuse and ~4 inputs a ticket, a full room of nine
 *  is an action every 1.5 s sustained, which is the exact pressure players
 *  called overwhelming. Night 9 is the crescendo and gets the full room; night
 *  3 has not taught requests or the 86 yet, so it does not. */
const LIVE_CAP_BY_NIGHT = [4, 5, 6, 7, 8, 9, 9, 9, 9];
export function liveCapFor(night: number): number {
  const i = Math.min(LIVE_CAP_BY_NIGHT.length - 1, Math.max(0, night - 1));
  return LIVE_CAP_BY_NIGHT[i];
}
/** the rail the visiting chef asks for — capped by what the scene can carry */
export function themedLiveCap(night: number): number {
  const delta = themeForNight(night)?.pass.liveCapDelta ?? 0;
  return Math.max(1, Math.min(MAX_LIVE_DOCKETS, liveCapFor(night) + delta));
}
/** the most dockets the rail can ever carry — the scene lays the rail out for
 *  this many slots, so a change here needs the rail's pitch changed with it */
export const MAX_LIVE_DOCKETS = 9;

/** deep compare used to preserve array identity when a fixed-step tick leaves
 *  an entity collection materially untouched */
function unchanged(a: unknown, b: unknown): boolean {
  if (a === b) return true;
  if (Array.isArray(a) && Array.isArray(b)) {
    if (a.length !== b.length) return false;
    for (let i = 0; i < a.length; i++)
      if (!unchanged(a[i], b[i])) return false;
    return true;
  }
  if (
    a !== null &&
    b !== null &&
    typeof a === "object" &&
    typeof b === "object"
  ) {
    const ka = Object.keys(a as object);
    const kb = Object.keys(b as object);
    if (ka.length !== kb.length) return false;
    for (const k of ka)
      if (
        !unchanged(
          (a as Record<string, unknown>)[k],
          (b as Record<string, unknown>)[k],
        )
      )
        return false;
    return true;
  }
  return false;
}
/** bread round cooldown — long enough that patience is a decision, not a tap */
const BREAD_COOLDOWN = 18;
const DESSERT_AT = 100; // escalation beat + inspector flag deadline
const TICKET_TTL = 55;
const WALKOUT_AT = 12;
const MAX_NIGHTS = 9;

export interface Career {
  night: number;
  cash: number;
  stars: number;
  venue: number;
  gear: number; // quality floor bonus, bought
  defections: number;
  aggro: number; // Beefcakes heat — raises steal count
  feudDone?: number; // night the feud card was answered
  feudOutcome?: string;
  mealNight?: number; // night the family meal was eaten
  /** which family meal was chosen + who got the crispy bit — the N2 morning remembers */
  lastMeal?: { night: number; choice: number; lowName?: string };
  /** where the chef's body went last night — the morning remembers the furthest stop */
  lastWalk?: { night: number; stops: Stance[] };
  champagneNight?: number; // clout: inspector's table comped tonight
  dessertNight?: number; // clout: regulars forgive twice tonight
  doorNamed?: boolean; // clout: name above the door, accolade banked
  totalEgo?: number; // lifetime ego banked at reviews — legends need 200
  /** the 86 knock paid out — one gift a residency, whoever leaves it leaves it once */
  matClaimed?: boolean;
  /** call the board: one wager a night, resolved at review */
  bet?: { kind: "covers" | "walks" | "spot"; stake: number; stakeEgo: number };
  /** the man with the van: £100 now, £130 before the residency ends */
  debt?: number;
  /** cohesion memory: what the kitchen carries between nights */
  lastSmashed?: string | null;
  silentLast?: boolean;
  outbidBeefcakes?: boolean;
  /** 9/10 missions: named critic rotation + grudges */
  criticPersona?: CriticPersona;
  criticGrudge?: number;
  /** cooks remember: praise sessions per cook id (twice praised earns a keepsake) */
  praiseCount?: Record<number, number>;
  /** house vow held: MARA & JUNE are permanent — regulars forgive twice, every night */
  regularsPermanent?: boolean;
  /** BEEFCAKES night (N5): family-meal detente ends the runner war for good */
  beefcakesTruce?: boolean;
  /** BEEFCAKES night (N5): rivalry doubles his runners tonight */
  beefcakesWar?: boolean;
  /** first-time gentling: first sauce gets 7s, first runner warns 10s out */
  sauceGentled?: boolean;
  runnerGentled?: boolean;
  /** run mutator: one twist per residency, chosen N1 — double runners, no bin, short fuse, or none */
  mutator?: "double_runners" | "no_bin" | "short_fuse" | "none";
  /** covers earned this run (4–5★ reviews name the magazine) */
  covers?: string[];
  /** coaching: night a cook was coached (one session a night) */
  coachNight?: number;
  /** menu deck: featured dish (+6 hospitality tonight), rested dish (off the rail tonight) */
  featuredDish?: string | null;
  restedDish?: string | null;
  menuNight?: number;
  /** maitre-d': who sits at wobbly 101 tonight */
  seating101?: "regulars" | "press" | "walkin" | null;
  /** one vow a night: star / house / brigade */
  vow?: "star" | "house" | "brigade";
  vowDone?: boolean;
  /** provenance: story tags of bought lots, carried into service */
  stories?: string[];
  /** hidden unlock: poked BEEFCAKES 3× on the title card — critic telemetry in service */
  criticCam?: boolean;
  /** last night's factual summary — the morning callback in the next briefing */
  lastReview?: {
    night: number;
    headline: string;
    incident: string;
    consequence: string;
    avgQuality?: number;
    avgHospitality?: number;
    misses?: number;
    walkoutNames?: string[];
  };
  /** venue dressing: night the room moved up (briefing banner) */
  venueUpNight?: number;
  /** bounded recipe memory: Wellington revisions, one per night */
  recipeHistory?: RecipeRevision[];
  /** cumulative culinary and hospitality evidence for progression and endings */
  culinaryTotal?: number;
  culinaryCount?: number;
  hospitalityTotal?: number;
  hospitalityCount?: number;
  totalWalkouts?: number;
  /** the cook whose sauce the chef saved — thanked by name next morning */
  lastSauceHelp?: { night: number; cookName: string; dish: string };
  /** the first sauce's real outcome, including a failure the player watched */
  lastSauceOutcome?: {
    night: number;
    cookName: string;
    dish: string;
    result: "saved" | "split" | "remade";
    lesson?: "first-sauce";
  };
  /** N3: the signature was shared with its cook or made the house's alone */
  recipeCredit?: {
    night: number;
    credit: "shared" | "house";
    contributor: string;
  };
  /** N4: one source of attention before the room fills */
  attention?: "regulars" | "critic" | "brigade";
  attentionNight?: number;
  /** N6: the cook pushed or protected before the final stretch */
  recovery?: {
    night: number;
    choice: "push" | "protect";
    cookId: number;
    cookName: string;
  };
  /** permanent departures and the N8 offer that caused the latest one */
  departedCooks?: string[];
  rivalOffer?: { night: number; cookName: string; kept: boolean };
  /** N1: what the first honest verdict taught Petra */
  openingMemory?: {
    night: 1;
    firstVerdict: "serve" | "sendback" | "smash";
    faultUnderstood: boolean;
    quality: number;
  };
  /** N7: the ritual actually kept in the room */
  table101Memory?: {
    night: number;
    seating: "regulars" | "press" | "walkin";
    turns: number;
    moved: boolean;
    featuredDish?: string | null;
  };
  /** last night the kitchen book was opened — unread mornings carry the badge */
  bookSeenNight?: number;
  /** the Order Book: every guest-chef night played, in order — the notebook's spine */
  seasonLog?: {
    night: number;
    cuisine: CuisineId;
    stars: number;
    nod: boolean;
  }[];
  /** the room remembers: themes whose permanent decor upgrade is installed */
  decor?: CuisineId[];
}

export interface Feud {
  text: string;
  options: string[];
  resolved: boolean;
  actor: "beefcakes" | "critic" | "fishmonger";
  outcome?: string;
  cost?: number;
}

export interface Lot {
  name: string;
  desc: string;
  /** one true clause from its voice — gossip, not lessons */
  note?: string;
  voice?: string;
  cost: number;
  station: number; // -1 = whole kitchen
  qBonus: number;
  contested: boolean; // BEEFCAKES wants it too
  bought: boolean;
  /** provenance: who pulled it, where — critics remember names */
  origin?: string;
  storyTag?: string;
  risk?: boolean; // yesterday's fish energy
}

// the morning fish market — what the sea surrendered today
const LOT_DECK: Omit<Lot, "bought">[] = [
  {
    name: "Day-boat scallops",
    desc: "Lorna, Tobermory, in at 4am. sea dishes +7",
    note: "Diver-caught, abductors intact — dry flesh sears instead of weeping.",
    voice: "THE FISHMONGER",
    cost: 45,
    station: -1,
    qBonus: 7,
    contested: false,
    origin: "diver Lorna, Tobermory",
    storyTag: "lorna",
  },
  {
    name: "Dry-aged belted beef",
    desc: "28 days of funk. grill +8",
    note: "Hung 28 days — the enzymes did the tenderizing, you just don't ruin it.",
    voice: "THE BUTCHER",
    cost: 60,
    station: 0,
    qBonus: 8,
    contested: true,
    origin: "dry-aged 28 days",
  },
  {
    name: "Heritage tomatoes",
    desc: "ugly, perfect. sauté +6",
    note: "Never refrigerated — cold kills the aromatics dead.",
    voice: "THE FARM",
    cost: 35,
    station: 1,
    qBonus: 6,
    contested: false,
  },
  {
    name: "Normandy butter",
    desc: "a brick of gold. pastry +6",
    note: "82% fat, cultured — it laminates instead of tearing.",
    voice: "THE FARM",
    cost: 40,
    station: 2,
    qBonus: 6,
    contested: false,
  },
  {
    name: "Layby shrooms",
    desc: "a guy, a layby, no receipt. garnish +5, story +10",
    note: "Brush, never wash — they drink water like a sponge and fry like one.",
    voice: "THE FARM",
    cost: 22,
    station: 2,
    qBonus: 5,
    contested: false,
    origin: "a guy, a layby, no receipt",
    storyTag: "layby",
  },
  {
    name: "Yesterday's fish",
    desc: "technically fish. everything −2, but it's £8",
    note: "On ice since Tuesday. It gets cooked through or it gets binned.",
    voice: "THE FISHMONGER",
    cost: 8,
    station: -1,
    qBonus: -2,
    contested: false,
    risk: true,
  },
  {
    name: "Allen's cod",
    desc: "with the sauce already inside it. £65",
    note: "The sauce is inside it. That's the problem. It will be judged anyway.",
    voice: "THE FISHMONGER",
    cost: 65,
    station: -1,
    qBonus: -6,
    contested: false,
    risk: true,
    origin: "a parcel, no questions",
  },
  {
    name: "A lamb",
    desc: "with the sauce already inside it. grill +9",
    note: "Rest it half its cook or the juices run across the board.",
    voice: "THE BUTCHER",
    cost: 70,
    station: 0,
    qBonus: 9,
    contested: true,
  },
  {
    name: "Saffron threads",
    desc: "worth more than the pans. sauté +8",
    note: "Bloom it in warm stock first — dry threads in the pan are confetti.",
    voice: "THE FARM",
    cost: 65,
    station: 1,
    qBonus: 8,
    contested: true,
  },
  {
    name: "Farm eggs, still warm",
    desc: "the hen glared. pastry +5",
    note: "Room-temp whites whip; cold ones sulk.",
    voice: "THE FARM",
    cost: 28,
    station: 2,
    qBonus: 5,
    contested: false,
  },
];

const FEUD_DECK: {
  actor: Feud["actor"];
  text: (cook: string) => string;
  options: string[];
}[] = [
  {
    actor: "beefcakes",
    text: (c) =>
      `BEEFCAKES slid ${c} a napkin offer. Double your money, says the gym-bro.`,
    options: [
      "Match it. (−£90, keep them)",
      "Let them walk. You don't chase talent.",
    ],
  },
  {
    actor: "critic",
    text: () =>
      "The food press wants your take on BEEFCAKES' protein-only tasting menu.",
    options: [
      `"It's a smoothie with plates." (+ego, +heat)`,
      `"I wish him well." (+brigade morale)`,
    ],
  },
  {
    actor: "fishmonger",
    text: () =>
      "A refrigerated van pulls up. The driver offers you BEEFCAKES' fish order. Still cold.",
    options: [
      "Take it. (−£50, brigade feasts)",
      "Refuse. You're not that kind of kitchen.",
    ],
  },
  {
    actor: "beefcakes",
    text: () =>
      "BEEFCAKES bought every food-truck pitch within a mile of your door.",
    options: ["Outbid him. (−£70)", "Eat it. He can't buy taste. (+heat)"],
  },
];

export function tierOf(q: number): PlateTier {
  return q >= 72 ? "pristine" : q >= 45 ? "serviceable" : "criminal";
}

const REVIEW_QUOTES: Record<number, string[]> = {
  5: [
    "Flawless. Terrifying. Flawless.",
    "The pass ran like a drill sergeant with a palate.",
  ],
  4: [
    "Worth every decibel audible from the dining room.",
    "Chaos, but the kind you pay for.",
  ],
  3: [
    "Competent chaos. The lamb sauce remains missing.",
    "Great plates, occasional screaming, one apology.",
  ],
  2: [
    "The plates flew further than the flavour travelled.",
    "Theatre: ten. Dinner: pending.",
  ],
  1: [
    "An open kitchen should not mean an open wound.",
    "I have seen calmer hostage negotiations.",
  ],
  0: [
    "The chef has been asked to leave his own restaurant.",
    "A crime scene with a wine list.",
  ],
};

const SILENT_TAILS = [
  "The pass never raised its voice — the food shouted instead.",
  "Not one raised voice all night. The plates arrived like apologies that meant it.",
];

/** ego wears a name: the room addresses you by the loudest thing about you */
export const EGO_TIERS: [number, string][] = [
  [55, "LEGEND"],
  [38, "CHEF"],
  [24, "SOUS CHEF"],
  [12, "COOK"],
  [0, "COMMIS"],
];

export function tierName(ego: number): string {
  return EGO_TIERS.find(([floor]) => ego >= floor)?.[1] ?? "COMMIS";
}

const MILESTONES: Record<number, string> = {
  10: "STREAK ×10 — the room leans in.",
  15: "STREAK ×15 — applause, unprompted.",
  20: "STREAK ×20 — they will talk about this service for years.",
};

export const BOARD = {
  covers: {
    label: "8+ COVERS",
    stake: 20,
    stakeEgo: 0,
    pays: 45,
    blurb: "stake £20, pays £45",
  },
  walks: {
    label: "NO WALKS",
    stake: 30,
    stakeEgo: 0,
    pays: 70,
    blurb: "stake £30, pays £70",
  },
  spot: {
    label: "CLOCK THE INSPECTOR",
    stake: 0,
    stakeEgo: 10,
    pays: 25,
    blurb: "stake 10 ego, pays +25",
  },
} as const;

export interface ServiceRequest {
  ticketId: number;
  table: number;
  dish: string;
  mod: "FAST" | "EXTRA CHAR";
  until: number;
}

/** after a tier change the room says the new name out loud */
function tiered(feed: FeedItem[], before: number, after: number): FeedItem[] {
  const a = tierName(before);
  const b = tierName(after);
  return b !== a
    ? pushFeed(feed, `The room calls you ${b} now.`, "drama")
    : feed;
}

interface PlateCtx {
  rng: () => number;
  menuBuffs: number[];
  gear: number;
  career: Career;
  criticTable: number;
  champagne: boolean;
  /** fired off a smouldering station: kissed by the edge (+4, fire comes sooner) */
  simmer: boolean;
  /** the brigade is flying: favourites land harder (+2) */
  flying: boolean;
  /** Laurent's reduction was saved: the night's sauces carry (+4 all night) */
  themeSauceKept?: boolean;
}

/** Shared by the auto-complete in tick() and the early fire in firePlate():
 * fumbles first, then the full quality arithmetic including sear + champagne. */
function finishPlating(
  t: Ticket,
  _age: number,
  cook: Cook | undefined,
  ctx: PlateCtx,
): {
  fumble: boolean;
  quality: number;
  condition: DishCondition;
  edged: boolean;
} {
  const { rng } = ctx;
  // a broken cook fumbles — plate in the bin, ticket back on the rail.
  // one holding a grudge fumbles half as often again.
  if (
    cook &&
    !cook.walkedOut &&
    cook.morale < 30 &&
    rng() < (cook.grudge ? 0.25 : 0.15)
  ) {
    return {
      fumble: true,
      quality: -1,
      condition: conditionFromCooking(t.dish, 45),
      edged: false,
    };
  }
  const chefPenalty = t.byChef ? 12 : 0;
  const burnPenalty = cook?.burning ? 8 : 0;
  const marketBonus = ctx.menuBuffs[t.station] ?? 0;
  // favourites get the good hands; grudges get the bitter ones
  const faveBonus =
    cook && !cook.walkedOut && cook.fave === t.dish
      ? 6 + (ctx.flying ? 2 : 0)
      : 0;
  const grudgePenalty = cook?.grudge ? 4 : 0;
  // fired on the sear: kissed by the pan. rushed off early: raw in the middle.
  // never fired at all: the plate was taken when the timer ran out — no crust,
  // no kiss. Skipping the fire is the one thing the pass never forgives.
  const searBonus = t.sear === "golden" ? 8 : t.sear === "rushed" ? -6 : -14;
  // kissed by the edge: smouldering stations char beautifully and dangerously
  const edgeBonus = ctx.simmer ? 4 : 0;
  // the split sauce: whisked back (+6) or gone out broken (−8)
  const sauceBonus = t.sauce === "saved" ? 6 : t.sauce === "split" ? -8 : 0;
  // a visiting chef's standard lifts the room: the night's quality floor moves,
  // and a reduction saved mid-service lifts every sauce that follows it
  const themeBonus =
    (themeForNight(ctx.career.night)?.pass.qualityBonus ?? 0) +
    (ctx.themeSauceKept ? 4 : 0);
  // authored teaching ticket: the first split sauce arrives broken unless
  // the player has already asked for it to be remade
  const raw =
    (t.lesson === "split-jus" || t.lesson === "first-sauce") &&
    !t.requestedCorrection
      ? 85
      : Math.max(
          5 + ctx.gear * 3,
          Math.min(
            100,
            38 +
              // better pans lift every plate, not just the disasters: a floor
              // below the collapse bucket is money for nothing (gear is a
              // real shop item, so it has to move real plates)
              ctx.gear * 4 +
              (cook?.skill ?? 0.5) * 30 +
              ((cook?.morale ?? 50) - 50) * 0.35 -
              chefPenalty -
              burnPenalty -
              grudgePenalty +
              faveBonus +
              marketBonus +
              searBonus +
              edgeBonus +
              sauceBonus +
              themeBonus +
              (rng() - 0.5) * 30,
          ),
        );
  const workingCook = !t.byChef && cook && !cook.walkedOut ? cook : undefined;
  const correctionOdds = t.byChef
    ? 0.65
    : workingCook
      ? Math.max(
          0.2,
          Math.min(
            0.95,
            0.55 +
              workingCook.skill * 0.3 +
              (workingCook.morale - 50) * 0.003 -
              (workingCook.grudge ? 0.15 : 0) +
              (workingCook.honored ? 0.1 : 0) +
              recoveryCorrectionBonus(ctx.career, workingCook),
          ),
        )
      : 0.35;
  const correction =
    t.requestedCorrection && rng() < correctionOdds
      ? t.requestedCorrection
      : undefined;
  const condition = conditionFromCooking(t.dish, raw, {
    sear: t.sear,
    sauce:
      (t.lesson === "split-jus" || t.lesson === "first-sauce") &&
      !t.requestedCorrection
        ? // the lesson arrives split unless the player actually whisked it back
          t.sauce === "saved"
          ? "saved"
          : "split"
        : t.sauce,
    recipeFinish: t.recipeFinish,
    correction,
  });
  return {
    fumble: false,
    quality: qualityOfCondition(t.dish, condition),
    condition,
    edged: ctx.simmer,
  };
}

let nextId = 1;
let feedId = 1;

/** the pass talks out loud, but never over itself — one shouted line per 4s.
 *  The brigade answers fires and collections; celebration calls ride the
 *  same throttle so a hot streak doesn't turn into a speech jam. */
let lastShoutAt = 0;
function shoutLine(text: string, seed = 1) {
  const now = typeof performance !== "undefined" ? performance.now() : 0;
  if (now - lastShoutAt < 4000) return;
  lastShoutAt = now;
  speakLine(text, seed);
}
/** transient UI intent from enterResidency({ prep: true }) — open the kitchen
 *  book on arrival. Never saved, consumed once by the briefing. */
let briefingBookRequested = false;
export function consumeBriefingBookRequest(): boolean {
  const v = briefingBookRequested;
  briefingBookRequested = false;
  return v;
}
const INTRO_SEEN_KEY = "mem-intro-seen";
/** a finished N1 intro collapses the briefing to one beat for veterans. Best-effort. */
export function introSeen(): boolean {
  try {
    return localStorage.getItem(INTRO_SEEN_KEY) === "1";
  } catch {
    return false;
  }
}
function markIntroSeen() {
  try {
    localStorage.setItem(INTRO_SEEN_KEY, "1");
  } catch {
    /* private mode — veterans just get the full intro again */
  }
}
const SHIFT_INTRO_KEY = "mem-shift-intro";
/** first-shift cards: once per device. `?intro=0` is the take-back,
 *  `?intro=1` forces them again (QA, screenshots). Best-effort like introSeen. */
export function shiftIntroPending(): boolean {
  let mode: string | null = null;
  try {
    mode = new URLSearchParams(location.search).get("intro");
  } catch {
    /* no location — fall through to storage */
  }
  if (mode === "0") return false;
  if (mode === "1") return true;
  try {
    return localStorage.getItem(SHIFT_INTRO_KEY) !== "1";
  } catch {
    return true;
  }
}
export function markShiftIntroSeen() {
  try {
    localStorage.setItem(SHIFT_INTRO_KEY, "1");
  } catch {
    /* private mode — the cards come back next visit, never a block */
  }
}
const FIRST_PLATE_KEY = "mem-first-plate";
/** first arcade run: the clock waits behind one hand-held plate. Once per
 *  device; `?guide=0` is the take-back, `?guide=1` forces it (QA). */
export function firstPlatePending(): boolean {
  let mode: string | null = null;
  try {
    mode = new URLSearchParams(location.search).get("guide");
  } catch {
    /* no location — fall through to storage */
  }
  if (mode === "0") return false;
  if (mode === "1") return true;
  try {
    return localStorage.getItem(FIRST_PLATE_KEY) !== "1";
  } catch {
    return true;
  }
}
export function markFirstPlateSeen() {
  try {
    localStorage.setItem(FIRST_PLATE_KEY, "1");
  } catch {
    /* private mode — the guide comes back next visit, never a block */
  }
}

/** transient per-night record of who saved the sauce — distinct from the
 *  persisted outcome (what happened) and the persisted help flag (that a
 *  whisk intervention happened at all). Service-local, never saved. */
export interface SauceMemory {
  night: number;
  ticketId: number;
  rescuer: "chef" | "dimitri" | "none";
}

interface GameState {
  phase: Phase;
  rng: () => number;
  /** night-1 opening: two actions teach serve → call → judge before pressure starts */
  openingStep: OpeningStep | null;
  openingTurned: boolean;
  /** first arcade run: the one hand-held ticket; the clock waits until it is served */
  guideTicketId: number | null;
  /** service time the first serve landed — starts the "take the pass" offer */
  passOfferAt: number | null;
  tickets: Ticket[];
  guests: Guest[];
  cooks: Cook[];
  feed: FeedItem[];
  nextTicketIn: number;
  serviceTime: number;
  served: number;
  sentBack: number;
  smashed: number;
  complaints: number;
  misses: number;
  qualitySum: number;
  hospitalitySum: number;
  hospitalityCount: number;
  ego: number;
  screams: number;
  adrenalineTil: number;
  criticFlagged: boolean;
  criticSpotted: boolean;
  dessertDone: boolean;
  streak: number;
  bestStreak: number;
  /** streak-ceremony overlay: what the room just witnessed, and when */
  milestoneAt: number;
  milestoneText: string;
  /** serviceTime of the last unscheduled room-stop — cooldown for the variable beat */
  roomStopAt: number;
  /** the one that got away: tonight's near-miss walkout, seconds from done */
  gotAway: { dish: string; table: number } | null;
  /** coursing: last good-serve serviceTime per table — eat together (+6) */
  tableServeAt: Record<number, number>;
  /** BEEFCAKES' runner: approaching the rail until at, stealing unless shooed */
  runner: { at: number; steal: boolean; shooed: boolean; fled: boolean } | null;
  /** one table request at a time: FAST or EXTRA CHAR, D to refuse */
  request: ServiceRequest | null;
  /** split-sauce event on a plating ticket: WHISK (M) it back */
  sauce: { ticketId: number; until: number; startedAt?: number } | null;
  /** transient: last resolved sauce cue (split/saved), retained briefly
   *  across its ticket's removal so the pan can still read the aftermath.
   *  Never persisted. */
  lastSauceCue?: SauceCueStamp | null;
  /** guest-chef night: the visiting chef's one authored exam */
  themePlay: ThemePlay | null;
  /** champagne comped mid-service: once, and the room exhales */
  comped: boolean;
  /** the Kid noticed the red eye (critic cam counterplay, N9) */
  kidNoticed: boolean;
  /** MADAME V nodded at the red eye (cam warmth, once) */
  madameNodded: boolean;
  /** the brigade is flying: announced once, favourites land harder */
  flyingAnnounced: boolean;
  /** on-demand key glossary overlay — modal: owns input and pauses service */
  glossary: boolean;
  /** whether closing the glossary releases the pause it took */
  glossaryResume: boolean;
  /** goofyfish slice: one 150s service, no save, review returns to title */
  arcade: boolean;
  /** the UTC day the arcade service belongs to — the daily board level */
  dailyKey: string | null;
  /** the critic's exit: head high (fed, spotted) or coat on (slipped away) */
  criticLeft: boolean;
  criticServeAt: number;
  screamAt: number;
  smashAt: number;
  /** the brigade's first clap of the night — hands and cooks read this */
  clapAt: number;
  /** a tip left under the glass — hands raise, the room toasts */
  tipAt: number;
  /** a truthful send-back — the pointing hand reads this */
  sendbackAt: number;
  /** night whose ×3 clap already fired (one a night, so it stays earned) */
  clappedNight: number;
  chorusText: string;
  stampText: string;
  stampAt: number;
  paused: boolean;
  /** user preference: embodied first-person pass during service */
  firstPerson: boolean;
  /** what the centre of the screen is aimed at, for the reticle */
  aim:
    | "fire"
    | "guest"
    | "ticket"
    | "station"
    | "ready"
    | "held"
    | "cooking"
    | "whisk"
    | "correct"
    | null;
  rivalIdx: number;
  rivalAt: number; // serviceTime of last Beefcakes appearance
  rivalWarned: number; // rivalTimes index already warned about
  /** torn stub on the rail after a steal: what, from where, when */
  lastSteal: { table: number; dish: string; slot: number; at: number } | null;
  barkAt: number;
  /** next ambient kitchen chatter; voice-only, never feed text */
  chatterAt: number;
  /** a fire call gone out, waiting for the brigade's answer; 0 = none due */
  chatterAnswerAt: number;
  criticAnnounced: boolean;
  /** the rail hit its hold and the printer was refused — said once a night */
  stallAnnounced: boolean;
  criticServed: number;
  criticQ: number;
  criticHospitalityQ: number;
  criticHospitalityCount: number;
  /** cohesion: consecutive pristine Wellingtons — the trilogy the trade whispers about */
  wellingtonRun: number;
  /** platform: the trilogy fired tonight (achievement unlock at review) */
  trilogyTonight: boolean;
  /** folklore: one timed test at a time — fork, glass, coat, return, flash */
  folklore: {
    kind: "fork" | "glass" | "coat" | "return" | "flash";
    table: number;
    until: number;
  } | null;
  folkloreDone: boolean;
  /** the rail card the chef has aimed at: fire/collect target, never auto-picked */
  selectedTicketId: number | null;
  /** serviceTime of the last bread round — the commis walks a basket to
      the most impatient table; +patience on that table, ~18s cooldown */
  breadAt: number;
  /** per-table "looked after" bonus earned by service verbs tonight:
      bread +5, champagne +8 (capped +10) — the plate that lands after
      the gesture reads as service, so the service star has a real path */
  lookedAfter: Record<number, number>;
  /** drowning window: a miss buys slack from the printer, so a bad
      stretch slows the room instead of spiralling */
  drownTil: number;
  /** held-plate inspection: close camera, turn the plate */
  inspecting: boolean;
  /** plate turn angle while inspecting — drives held and world models */
  inspectionTurn: number;
  /** live sauce correction on the held plate; owns that plate until done */
  correction: { ticketId: number; startedAt: number; endsAt: number } | null;
  /** transient: the last dispatch record (LP3 identity: guest, marks).
   *  `lastDelivery` below stays as the compatibility projection. */
  lastDispatch?: Dispatch | null;
  /** transient: the service-local delivery FIFO — the runner, tray, table
   *  and camera all read one payload. Never persisted. */
  delivery: DeliveryState;
  /** transient: who actually saved the night's sauce — chef, Dimitri's
   *  keepsake, or nobody. Written only when rememberSauceOutcome accepts a
   *  new outcome; read by the morning so the card never lies about the
   *  rescue. Never persisted. */
  sauceMemory: SauceMemory | null;
  /** the last table run: what actually went out, for the delivery tray */
  lastDelivery: {
    id: number;
    at: number;
    table: number;
    plates: {
      dish: string;
      quality: number;
      condition?: DishCondition;
      recipeFinish?: RecipeFinish;
    }[];
  } | null;
  /** the first bite: an offered plate waiting for the chef to lean in */
  tasteOffer: TasteOffer | null;
  /** the open taste card — pauses service like the glossary */
  taste: TasteSession | null;
  tastedDishes: string[];
  tasteCount: number;
  tasteTally: TasteTally;
  /** the table the room just watched someone taste from — guests glance over */
  tasteEcho: { table: number; at: number } | null;
  /** Z1 station takeovers: offered when a keepsake resolves, L steps in */
  takeoverOffer: TakeoverOffer | null;
  takeover: TakeoverSession | null;
  /** the night's one pinned goal — the first committed docket of the service */
  goalPin: GoalPin | null;
  /** goals already credited tonight, so a batch cannot pay twice */
  creditedGoals: string[];
  /** bounded narrative history of this service — feeds the factual review */
  events: ServiceEvent[];
  /** how tonight's folklore test actually ended, kept even when history evicts it */
  folkloreOutcome: FolkloreOutcome | null;
  /** 101: turns served from the wobble table, whether it was moved mid-rush */
  table101Turns: number;
  moved101: boolean;
  review: Review | null;
  /** the graduation plays in two moments: curtain call first, verdict second */
  endingCurtain: boolean;
  /** nightly side-order evidence, collected live during service */
  sideFlags: Record<string, boolean>;
  /** the 86 knock on the back door — a timestamp the title card reads */
  matDrop: number;
  /** what the last knock found — the mat pays once a residency, then reads empty */
  matDropKind: "cash" | "empty";
  // --- career layer ---
  career: Career;
  feud: Feud | null;
  spawnMul: number;
  tellMul: number;
  nightTake: {
    covers: number;
    food: number;
    wages: number;
    rent: number;
    breakage: number;
    net: number;
  } | null;
  lots: Lot[];
  menuBuffs: number[]; // per-station quality bonus for tonight
  hasSave: boolean;
  /** consecutive days with a finished service — its own key, not the career */
  dayStreak: number;
  /** the seven-day plaque was earned; it outlives resets */
  dayPlaque: boolean;
  canSave: boolean;
  /** why continuing is blocked (e.g. a save from a newer build) — shown on the title */
  saveIssue: string | null;
  start: () => void;
  /** one route in for mouse and keyboard: start/continue, or straight into night 1 */
  enterResidency: (options?: {
    fresh?: boolean;
    prep?: boolean;
    arcade?: boolean;
  }) => void;
  /** `guide: false` (replay/film scenes) skips the first-plate hold */
  startService: (seed?: number, options?: { guide?: boolean }) => void;
  continueNext: () => void;
  /** arcade receipt → one click back into a fresh service, no briefing */
  retryArcade: () => void;
  /** arcade receipt → open the nine-night residency (the season tour) */
  bookSeasonTour: () => void;
  briefAction: (id: "drinks" | "gear" | "press") => void;
  meal: (i: number) => void;
  /** the kitchen book was opened this morning — the badge clears */
  markBookSeen: () => void;
  clout: (id: "champagne" | "dessert" | "door") => void;
  feudChoice: (i: number) => void;
  buyLot: (i: number, outbid: boolean) => void;
  chooseVow: (v: "star" | "house" | "brigade") => void;
  chooseMutator: (m: NonNullable<Career["mutator"]>) => void;
  coach: (id: number, kind: "praise" | "drill" | "rest") => void;
  setMenu: (featured: string, rested: string) => void;
  unlockCriticCam: () => void;
  chooseSeating: (k: "regulars" | "press" | "walkin") => void;
  chooseAttention: (attention: "regulars" | "critic" | "brigade") => void;
  chooseRecovery: (choice: "push" | "protect") => void;
  answerFolklore: (ok: boolean) => void;
  move101: () => void;
  resetCareer: () => void;
  tick: (dt: number) => void;
  plateToPass: (id: number) => void;
  firePlate: (id?: number) => void;
  selectTicket: (id: number) => void;
  acknowledgeOpeningDefect: () => void;
  collectPlate: (id: number) => void;
  setInspecting: (value: boolean) => void;
  correctPlate: () => void;
  runTable: (includePeers?: boolean) => void;
  developWellington: (
    finish: RecipeFinish,
    credit?: "shared" | "house",
  ) => void;
  turnPlate: (delta: number) => void;
  eightySix: () => void;
  whisk: () => void;
  /** guest-chef exam: walk to the sauce station and save Laurent's reduction */
  tendSauce: () => void;
  shooRunner: () => void;
  declineRequest: () => void;
  compTable: () => void;
  /** bread service: the commis walks a basket to the hangingest table */
  sendBread: () => void;
  /** expedite: wave the next order onto the rail early */
  expedite: () => void;
  bet: (kind: "covers" | "walks" | "spot") => void;
  borrow: () => void;
  repay: () => void;
  judge: (v: Verdict, options?: { batch?: boolean }) => void;
  /** flow assist: S with an empty pass collects the ready plate and serves it
   *  in one press — the kitchen makes the call when the choice is unambiguous;
   *  to inspect first, the chef still collects with F */
  smartServe: () => void;
  scream: (power?: number) => void;
  flagGuest: (id: number) => void;
  togglePause: () => void;
  toggleGlossary: () => void;
  /** lean in: open the offered plate's taste card, freezing service */
  openTaste: () => void;
  closeTaste: () => void;
  /** step into a cook's hands for the keepsake rescue beat, freezing service */
  openTakeover: () => void;
  closeTakeover: () => void;
  /** curtain call → verdict: the graduation's second moment */
  dismissEndingCurtain: () => void;
  /** eight-six, typed at the title: sixty quid under the back door mat */
  theBackDoor: () => void;
  /** platform: handshake, host pause/mute — safe anywhere, game never waits */
  initPlatform: () => void;
  /** where the chef's body is — the pass loop only runs at the pass */
  stance: Stance;
  setStance: (s: Stance) => void;
  /** walk the line one stop, clamping at the ends */
  stepStance: (dir: 1 | -1) => void;
  toggleFirstPerson: () => void;
  setAim: (aim: GameState["aim"]) => void;
  smotherFire: (station?: number) => void;
}

function pushFeed(
  feed: FeedItem[],
  text: string,
  kind: FeedItem["kind"],
  who?: string,
) {
  return [...feed.slice(-23), { id: feedId++, text, kind, who }];
}

const LEGENDS_KEY = "mem-legends";
export interface Legends {
  bestStreak: number;
  silentFives: number;
  covers: string[];
  residencies: number;
}
export function loadLegends(): Legends {
  try {
    const raw = localStorage.getItem(LEGENDS_KEY);
    if (raw) {
      const p = JSON.parse(raw);
      return {
        bestStreak: p.bestStreak ?? 0,
        silentFives: p.silentFives ?? 0,
        covers: Array.isArray(p.covers) ? p.covers : [],
        residencies: p.residencies ?? 0,
      };
    }
  } catch {}
  return { bestStreak: 0, silentFives: 0, covers: [], residencies: 0 };
}
function recordLegends(review: Review): void {
  try {
    const l = loadLegends();
    l.bestStreak = Math.max(l.bestStreak, review.bestStreak);
    if (review.silent && review.stars >= 5) l.silentFives += 1;
    if (review.cover && !l.covers.includes(review.cover))
      l.covers.push(review.cover);
    localStorage.setItem(LEGENDS_KEY, JSON.stringify(l));
  } catch {}
}
/** the morning paper: last night's story, named once — the game says it remembered */
function morningPaperLine(review: Review): string {
  return `${review.headline} — ${review.consequence}`;
}
function spottedProvenance(stories: string[], persona: string): boolean {
  if (persona === "madameV" && stories.includes("lorna")) return true;
  if (persona === "kid" && stories.includes("layby")) return true;
  return false;
}

/** the opening's own ticket: a Wellington, honest and simple — no spawned variance */
function openingTicket(table: number, state: "rail" | "pass"): Ticket {
  const t: Ticket = {
    id: nextId++,
    dish: "Beef Wellington",
    table,
    station: 0,
    age: 0,
    state,
    plateAt: 0,
    plateDur: 0,
    byChef: false,
    quality: -1,
    verdict: null,
    sear: null,
    sauce: null,
    ...(state === "rail" ? { lesson: "opening-judgment" as const } : {}),
  };
  if (state === "pass") {
    // an honest first plate: raw 80 cooks to a pristine condition
    t.condition = conditionFromCooking(t.dish, 80, {});
    t.quality = qualityOfCondition(t.dish, t.condition);
    t.readyAt = 0;
  }
  return t;
}

function rememberOpeningVerdict(
  career: Career,
  plate: Ticket,
  verdict: Verdict,
): Career {
  if (plate.lesson !== "opening-judgment" || career.openingMemory)
    return career;
  return {
    ...career,
    openingMemory: {
      night: 1,
      firstVerdict: verdict,
      faultUnderstood: true,
      quality: plate.quality,
    },
  };
}

export function petraOpeningReply(verdict: Verdict): string {
  if (verdict === "sendback")
    return "Dark pastry. Grey centre. You saw it. Back to me.";
  if (verdict === "smash")
    return "You saw it. Then you chose the tiles. So did I.";
  return "You saw it. You sent it anyway. I heard you.";
}

/** the first real rush after the two teaching plates — authored, not spawned */
function authoredTicket(
  dishName: string,
  table: number,
  lesson?: "split-jus" | "first-sauce" | "opening-judgment",
): Ticket {
  const d = DISHES.find((x) => x.name === dishName)!;
  return {
    id: nextId++,
    dish: d.name,
    table,
    station: d.station,
    age: 0,
    state: "rail",
    plateAt: 0,
    plateDur: 0,
    byChef: false,
    quality: -1,
    verdict: null,
    sear: null,
    sauce: null,
    lesson,
  };
}

/** a judged plate frozen into a dispatch plate — the same condition
 *  fallback the taste session uses, never a second quality roll */
function judgedPlate(plate: Ticket, cooks: Cook[]): JudgedPlate {
  return {
    ticketId: plate.id,
    cookName: plate.byChef
      ? "THE CHEF"
      : (cooks.find((c) => c.station === plate.station)?.name ?? "THE KITCHEN"),
    dish: plate.dish,
    quality: plate.quality,
    condition: plate.condition ?? conditionFromCooking(plate.dish, 60),
    recipeFinish: plate.recipeFinish,
  };
}

/** the night's rescuer fact — written only when rememberSauceOutcome
 *  actually accepted a new outcome (the first lesson stays locked) */
function sauceMemoryIfAccepted(
  before: Career,
  after: Career,
  ticket: Ticket,
  rescuer: SauceMemory["rescuer"],
  fallback: SauceMemory | null,
): SauceMemory | null {
  // whisk & correction spread the career either way (lastSauceHelp rides
  // along); only a newly recorded outcome counts as acceptance
  return after.lastSauceOutcome === before.lastSauceOutcome
    ? fallback
    : { night: after.night, ticketId: ticket.id, rescuer };
}

function rememberSauceOutcome(
  career: Career,
  ticket: Ticket,
  cookName: string,
  result: NonNullable<Career["lastSauceOutcome"]>["result"],
): Career {
  if (
    career.lastSauceOutcome?.night === career.night &&
    career.lastSauceOutcome.lesson === "first-sauce"
  )
    return career;
  return {
    ...career,
    lastSauceOutcome: {
      night: career.night,
      cookName,
      dish: ticket.dish,
      result,
      ...(ticket.lesson === "first-sauce"
        ? { lesson: "first-sauce" as const }
        : {}),
    },
  };
}

function spawnTicket(
  rng: () => number,
  criticTable = -1,
  rested?: string | null,
): Ticket {
  const pool = rested ? DISHES.filter((x) => x.name !== rested) : DISHES;
  let d = pool[Math.floor(rng() * pool.length)];
  let table = 10 + Math.floor(rng() * 5);
  // the inspector always gets the signature dish — the Wellington. Of course.
  if (criticTable >= 0 && rng() < 0.3) {
    table = criticTable;
    d = DISHES.find((x) => x.name === "Beef Wellington")!;
  }
  return {
    id: nextId++,
    dish: d.name,
    table,
    station: d.station,
    age: 0,
    state: "rail",
    plateAt: 0,
    plateDur: 0,
    sear: null,
    sauce: null,
    byChef: false,
    quality: -1,
    verdict: null,
  };
}

/** the visiting chef's own dockets: signature plates, stations spread 0–2,
 *  numbered when the exam is an omakase sequence */
function beatTicket(
  table: number,
  dish: string,
  station: number,
  course?: number,
): Ticket {
  return {
    id: nextId++,
    dish,
    table,
    station: station % 3,
    age: 0,
    state: "rail",
    plateAt: 0,
    plateDur: 0,
    sear: null,
    sauce: null,
    byChef: false,
    quality: -1,
    verdict: null,
    beat: true,
    ...(course ? { course } : {}),
  };
}

function freshCareer(): Career {
  return {
    night: 1,
    cash: 120,
    stars: 0,
    venue: 0,
    gear: 0,
    defections: 0,
    aggro: 0,
  };
}

const SAVE_KEY = "mem-career";
const NEWER_SAVE_MESSAGE =
  "This residency was saved by a newer build. Open that build to continue; your saved progress is untouched.";

/** set when a save from a newer version is found: never overwritten, never downgraded */
let saveBlocked = false;

function saveCareer(career: Career, cooks: Cook[]) {
  if (saveBlocked) return;
  // the daily arcade is a throwaway slice — persisting it turns the title's
  // RUN THE ARCADE into CONTINUE — NIGHT 2 and strands the arcade CTA
  if (useGame.getState().arcade) return;
  try {
    // transient mood/spikes never persist — they're tonight's weather, not history
    const stored = cooks.map(({ mood: _m, spikes: _sp, ...rest }) => rest);
    localStorage.setItem(
      SAVE_KEY,
      JSON.stringify({ version: 2, career, cooks: stored }),
    );
  } catch {
    /* private mode etc. — career simply won't persist */
  }
}

function canPersist(): boolean {
  try {
    localStorage.setItem(SAVE_KEY + "-t", "1");
    localStorage.removeItem(SAVE_KEY + "-t");
    return true;
  } catch {
    return false;
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function isNight(value: unknown): value is number {
  return (
    Number.isInteger(value) && (value as number) >= 1 && (value as number) <= 9
  );
}

function isCookName(value: unknown): value is string {
  return (
    typeof value === "string" && value.trim().length > 0 && value.length <= 24
  );
}

function isScore(value: unknown): value is number {
  return (
    typeof value === "number" &&
    Number.isFinite(value) &&
    value >= 0 &&
    value <= 100
  );
}

function dropOptional<K extends keyof Career>(
  career: Career,
  field: K,
): Career {
  const next = { ...career };
  delete (next as Partial<Career>)[field];
  return next;
}

/** drop only malformed optional fields — the rest of the career is still good */
function cleanCareer(c: Career): Career {
  let out = c;
  const lr = out.lastReview;
  if (
    lr !== undefined &&
    !(
      isRecord(lr) &&
      isNight(lr.night) &&
      typeof lr.headline === "string" &&
      typeof lr.incident === "string" &&
      typeof lr.consequence === "string" &&
      (lr.avgQuality === undefined || isScore(lr.avgQuality)) &&
      (lr.avgHospitality === undefined || isScore(lr.avgHospitality)) &&
      (lr.misses === undefined ||
        (Number.isInteger(lr.misses) && lr.misses >= 0)) &&
      (lr.walkoutNames === undefined ||
        (Array.isArray(lr.walkoutNames) &&
          lr.walkoutNames.length <= 12 &&
          lr.walkoutNames.every(isCookName)))
    )
  ) {
    out = dropOptional(out, "lastReview");
  }
  out = {
    ...out,
    recipeHistory: cleanRecipeHistory(out.recipeHistory).filter(
      (e) => e.night <= out.night,
    ),
  };
  const help = out.lastSauceHelp;
  if (
    help !== undefined &&
    !(
      isRecord(help) &&
      isNight(help.night) &&
      isCookName(help.cookName) &&
      typeof help.dish === "string" &&
      help.dish.trim().length > 0 &&
      help.dish.length <= 40
    )
  ) {
    out = dropOptional(out, "lastSauceHelp");
  }
  const sauce = out.lastSauceOutcome;
  if (
    sauce !== undefined &&
    !(
      isRecord(sauce) &&
      isNight(sauce.night) &&
      isCookName(sauce.cookName) &&
      typeof sauce.dish === "string" &&
      sauce.dish.trim().length > 0 &&
      sauce.dish.length <= 40 &&
      (sauce.result === "saved" ||
        sauce.result === "split" ||
        sauce.result === "remade") &&
      (sauce.lesson === undefined || sauce.lesson === "first-sauce")
    )
  ) {
    out = dropOptional(out, "lastSauceOutcome");
  }
  const credit = out.recipeCredit;
  if (
    credit !== undefined &&
    !(
      isRecord(credit) &&
      credit.night === 3 &&
      (credit.credit === "shared" || credit.credit === "house") &&
      isCookName(credit.contributor)
    )
  ) {
    out = dropOptional(out, "recipeCredit");
  }
  if (
    out.attention !== undefined &&
    out.attention !== "regulars" &&
    out.attention !== "critic" &&
    out.attention !== "brigade"
  ) {
    out = dropOptional(out, "attention");
  }
  if (out.attentionNight !== undefined && !isNight(out.attentionNight))
    out = dropOptional(out, "attentionNight");
  const recovery = out.recovery;
  if (
    recovery !== undefined &&
    !(
      isRecord(recovery) &&
      recovery.night === 6 &&
      (recovery.choice === "push" || recovery.choice === "protect") &&
      Number.isInteger(recovery.cookId) &&
      recovery.cookId >= 0 &&
      isCookName(recovery.cookName)
    )
  ) {
    out = dropOptional(out, "recovery");
  }
  if (
    out.departedCooks !== undefined &&
    !(
      Array.isArray(out.departedCooks) &&
      out.departedCooks.length <= 24 &&
      out.departedCooks.every(isCookName)
    )
  ) {
    out = dropOptional(out, "departedCooks");
  }
  const offer = out.rivalOffer;
  if (
    offer !== undefined &&
    !(
      isRecord(offer) &&
      offer.night === 8 &&
      isCookName(offer.cookName) &&
      typeof offer.kept === "boolean"
    )
  ) {
    out = dropOptional(out, "rivalOffer");
  }
  const opening = out.openingMemory;
  if (
    opening !== undefined &&
    !(
      isRecord(opening) &&
      opening.night === 1 &&
      (opening.firstVerdict === "serve" ||
        opening.firstVerdict === "sendback" ||
        opening.firstVerdict === "smash") &&
      typeof opening.faultUnderstood === "boolean" &&
      isScore(opening.quality)
    )
  ) {
    out = dropOptional(out, "openingMemory");
  }
  const table101 = out.table101Memory;
  if (
    table101 !== undefined &&
    !(
      isRecord(table101) &&
      table101.night === 7 &&
      (table101.seating === "regulars" ||
        table101.seating === "press" ||
        table101.seating === "walkin") &&
      Number.isInteger(table101.turns) &&
      table101.turns >= 0 &&
      table101.turns <= 99 &&
      typeof table101.moved === "boolean" &&
      (table101.featuredDish == null ||
        typeof table101.featuredDish === "string")
    )
  ) {
    out = dropOptional(out, "table101Memory");
  }
  const log = out.seasonLog;
  if (
    log !== undefined &&
    !(
      Array.isArray(log) &&
      log.length <= MAX_NIGHTS &&
      log.every(
        (e) =>
          isRecord(e) &&
          isNight(e.night) &&
          isCuisine(e.cuisine) &&
          isScore(e.stars) &&
          typeof e.nod === "boolean",
      )
    )
  ) {
    out = dropOptional(out, "seasonLog");
  }
  const decor = out.decor;
  if (
    decor !== undefined &&
    !(
      Array.isArray(decor) &&
      decor.length <= 4 &&
      decor.every((d) => isCuisine(d))
    )
  ) {
    out = dropOptional(out, "decor");
  }
  return out;
}

function loadSave(): { career: Career; cooks: Cook[] } | null {
  saveBlocked = false; // re-evaluate: a corrected supported save should load
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return null;
    const p = JSON.parse(raw);
    if (!p || typeof p !== "object") return null;
    // unversioned saves are version 0; anything newer than we wrote is not ours to touch
    const version = typeof p.version === "number" ? p.version : 0;
    if (version > 2) {
      saveBlocked = true;
      return null;
    }
    if (!p.career || !Array.isArray(p.cooks)) return null;
    return { career: cleanCareer(p.career), cooks: p.cooks };
  } catch {
    return null;
  }
}

type NightFields =
  | "walkedOut"
  | "overloadT"
  | "burning"
  | "walkoutAt"
  | "smoked"
  | "mood"
  | "spikes";
export function makeLots(night: number, seed = daySeed()): Lot[] {
  const r = mulberry32(seed + night * 31337);
  const pool = [...LOT_DECK];
  const lots: Lot[] = [];
  for (let i = 0; i < 3; i++) {
    const d = pool.splice(Math.floor(r() * pool.length), 1)[0];
    lots.push({ ...d, bought: false });
  }
  // night 2 is the market's teaching night — the deep cut gets one showcase
  if (night === 2 && !lots.some((l) => l.name === "Allen's cod")) {
    lots[2] = {
      ...LOT_DECK.find((d) => d.name === "Allen's cod")!,
      bought: false,
    };
  }
  // Beefcakes shops the same market — guarantee a contested lot when one fits
  if (!lots.some((l) => l.contested)) {
    const extra = LOT_DECK.find(
      (d) => d.contested && !lots.some((l) => l.name === d.name),
    );
    // never bump the teaching showcase out of the market it was promised to
    const slots = [0, 1, 2].filter((i) => lots[i].name !== "Allen's cod");
    if (extra)
      lots[slots[Math.floor(r() * slots.length)]] = { ...extra, bought: false };
  }
  return lots;
}

function withFreshNight(
  c: Omit<Cook, NightFields> & Partial<Pick<Cook, NightFields>>,
): Cook {
  return {
    ...c,
    walkedOut: false,
    overloadT: 0,
    burning: false,
    walkoutAt: -1,
    smoked: false,
    honoredUsed: false,
    mood: undefined, // tonight's weather, derived fresh each tick
    spikes: undefined,
    // memory persists across nights — grudges and favourites survive;
    // fresh blood arrives with the station default and nothing to forgive
    fave: c.fave ?? STATION_FAVE[c.station] ?? "Beef Wellington",
    grudge: c.grudge ?? null,
  };
}

/** old saves predate memory — teach them to hold a grudge */
function withMemory(c: Cook): Cook {
  const fresh = withFreshNight({
    ...c,
    fave:
      (c as Partial<Cook>).fave ?? STATION_FAVE[c.station] ?? "Beef Wellington",
    grudge: (c as Partial<Cook>).grudge ?? null,
  });
  return {
    ...fresh,
    walkedOut: c.walkedOut ?? false,
    walkoutAt: c.walkoutAt ?? -1,
  };
}

function makeFeud(career: Career, cooks: Cook[]): Feud | null {
  if (career.night <= 1) return null;
  // BEEFCAKES night: the price war across the street — one night, one choice, permanent fallout
  if (career.night === 5 && !career.beefcakesTruce) {
    const resolved = career.feudDone === career.night;
    return {
      text: BEEFCAKES_PRICEWAR,
      options: [
        "Détente: family meal for two kitchens (−£70, his runners stand down for good)",
        "Rivalry: undercut the undercutter (+heat, his runners double tonight)",
      ],
      resolved,
      actor: "beefcakes",
      cost: 70,
      outcome: resolved ? career.feudOutcome : undefined,
    };
  }
  if (career.night === 8) {
    const target = retentionTarget(cooks);
    const resolved = career.feudDone === career.night;
    return {
      text: target
        ? `BEEFCAKES slides ${target.name}'s contract across the table. £60 for you, a warmer kitchen for them. They are your strongest pair of hands.`
        : "BEEFCAKES sends his condolences. There is nobody left to poach.",
      options: [
        "Match it. (−£90, keep them and earn their trust)",
        "Take his £60. A replacement starts tonight.",
      ],
      resolved,
      actor: "beefcakes",
      cost: 90,
      outcome: resolved ? career.feudOutcome : undefined,
    };
  }
  const def = FEUD_DECK[(career.night - 2) % FEUD_DECK.length];
  const weakest = cooks.reduce((a, b) => (a.skill < b.skill ? a : b), cooks[0]);
  const resolved = career.feudDone === career.night;
  return {
    text: def.text(weakest?.name ?? "your sous"),
    options: def.options,
    resolved,
    actor: def.actor,
    cost: [90, 0, 50, 70][(career.night - 2) % FEUD_DECK.length],
    outcome: resolved ? career.feudOutcome : undefined,
  };
}

function venueFor(stars: number) {
  return stars >= 10 ? 2 : stars >= 5 ? 1 : 0;
}

/** 101 migrates up with the room: wobbly corner → window → center stage */
const ONE_OH_ONE_IDX = [4, 2, 0];
export function oneOhOneTable(career: Career): number {
  // N8+: the regulars take 101 without being asked; earlier in the ritual week it is still a choice
  const seat = career.seating101 ?? (career.night >= 7 ? "regulars" : null);
  return seat ? 10 + ONE_OH_ONE_IDX[Math.min(2, career.venue)] : -1;
}

const bootSave = loadSave();
const bootDays = loadDayRecord();

// zustand v5 dropped the equality argument from the bound hook; components
// that select a freshly built array (tickets, cooks) compare it themselves
export function useGameEq<U>(
  selector: (s: GameState) => U,
  equality: (a: U, b: U) => boolean,
): U {
  return useStoreWithEqualityFn(useGame, selector, equality);
}

export const useGame = create<GameState>((set, get) => ({
  phase: "title",
  arcade: false,
  dailyKey: null,
  rng: () => Math.random(),
  tickets: [],
  guests: [],
  cooks: [],
  feed: [],
  openingStep: null,
  openingTurned: false,
  guideTicketId: null,
  passOfferAt: null,
  nextTicketIn: 2,
  serviceTime: 0,
  served: 0,
  sentBack: 0,
  smashed: 0,
  complaints: 0,
  misses: 0,
  qualitySum: 0,
  hospitalitySum: 0,
  hospitalityCount: 0,
  ego: 10,
  screams: 0,
  adrenalineTil: 0,
  criticFlagged: false,
  criticSpotted: false,
  dessertDone: false,
  streak: 0,
  bestStreak: 0,
  milestoneAt: 0,
  milestoneText: "",
  roomStopAt: -999,
  gotAway: null,
  selectedTicketId: null,
  breadAt: -999,
  lookedAfter: {},
  drownTil: -999,
  inspecting: false,
  inspectionTurn: 0,
  correction: null,
  lastDelivery: null,
  lastDispatch: null,
  delivery: emptyDelivery(HATCH_RELAY, GROUPED_LOADS),
  lastSauceCue: null,
  sauceMemory: null,
  tasteOffer: null,
  taste: null,
  tastedDishes: [],
  tasteCount: 0,
  tasteTally: emptyTally(),
  tasteEcho: null,
  takeoverOffer: null,
  takeover: null,
  goalPin: null,
  creditedGoals: [],
  tableServeAt: {},
  runner: null,
  request: null,
  sauce: null,
  themePlay: null,
  comped: false,
  kidNoticed: false,
  madameNodded: false,
  flyingAnnounced: false,
  glossary: false,
  glossaryResume: false,
  criticLeft: false,
  criticServeAt: -1,
  screamAt: 0,
  smashAt: 0,
  clapAt: 0,
  tipAt: 0,
  sendbackAt: 0,
  clappedNight: -1,
  chorusText: `"YES, CHEF!"`,
  stampText: "",
  stampAt: 0,
  paused: false,
  stance: "pass",
  firstPerson: true,
  aim: null,
  rivalIdx: 0,
  rivalAt: -10,
  rivalWarned: -1,
  lastSteal: null,
  barkAt: 16,
  chatterAt: 14,
  chatterAnswerAt: 0,
  criticAnnounced: false,
  stallAnnounced: false,
  criticServed: 0,
  criticQ: 0,
  criticHospitalityQ: 0,
  criticHospitalityCount: 0,
  wellingtonRun: 0,
  trilogyTonight: false,
  folklore: null,
  folkloreDone: false,
  table101Turns: 0,
  moved101: false,
  review: null,
  endingCurtain: true,
  sideFlags: {},
  matDrop: 0,
  matDropKind: "cash" as const,
  career: bootSave?.career ?? freshCareer(),
  events: [],
  folkloreOutcome: null,
  feud: null,
  spawnMul: 1,
  tellMul: 1,
  nightTake: null,
  lots: [],
  menuBuffs: [0, 0, 0],
  hasSave: !!bootSave,
  dayStreak: liveStreak(bootDays, dayKeyFor()),
  dayPlaque: !!bootDays?.plaque,
  canSave: !saveBlocked && canPersist(),
  saveIssue: saveBlocked ? NEWER_SAVE_MESSAGE : null,

  start: () => {
    unlockAudio();
    const saved = loadSave();
    if (!saved && saveBlocked) {
      // a save from a newer version exists — refuse to touch it rather than downgrade
      set({ hasSave: false, canSave: false, saveIssue: NEWER_SAVE_MESSAGE });
      return;
    }
    if (saved) {
      const restored = saved.cooks.map(withMemory);
      const cooks = restored.length > 0 ? restored : COOK_ROSTER.map((c, i) =>
        withFreshNight({
          ...c,
          id: i,
          morale: 70,
          trauma: 0,
          grudge: null,
          smoked: false,
        }),
      );
      if (restored.length === 0) saveCareer(saved.career, cooks);
      const career = saved.career;
      set({
        phase: career.night > MAX_NIGHTS ? "ending" : "briefing",
        arcade: false,
        dailyKey: null,
        rng: () => Math.random(),
        endingCurtain: true,
        career,
        cooks,
        feud: makeFeud(career, cooks),
        lots: makeLots(career.night),
        menuBuffs: [0, 0, 0],
        hasSave: true,
        canSave: canPersist(),
        saveIssue: null,
        selectedTicketId: null,
        breadAt: -999,
        lookedAfter: {},
        drownTil: -999,
        inspecting: false,
        correction: null,
        lastDelivery: null,
        lastDispatch: null,
        delivery: emptyDelivery(HATCH_RELAY, GROUPED_LOADS),
        lastSauceCue: null,
        sauceMemory: null,
        tasteOffer: null,
        taste: null,
        tastedDishes: [],
        tasteCount: 0,
        tasteTally: emptyTally(),
        tasteEcho: null,
        takeoverOffer: null,
        takeover: null,
        goalPin: null,
        creditedGoals: [],
        feed: [],
      });
      return;
    }
    get().resetCareer();
  },

  enterResidency: ({ fresh = false, prep = false, arcade = false } = {}) => {
    const before = get();
    if (before.phase !== "title" && before.phase !== "ending") return;
    briefingBookRequested = prep;
    if (arcade) {
      unlockAudio();
      // one service per UTC day: every player gets the same kitchen
      const key = utcDayKey();
      const career = {
        ...freshCareer(),
        night: 2,
        mutator: "none" as const,
        mealNight: 2,
      };
      const cooks = COOK_ROSTER.map((c, i) =>
        withFreshNight({
          ...c,
          id: i,
          morale: 70,
          trauma: 0,
          grudge: null,
          smoked: false,
        }),
      );
      set({
        phase: "briefing",
        arcade: true,
        dailyKey: key,
        rng: mulberry32(dayKeySeed(key)),
        career,
        cooks,
        feud: null,
        hasSave: false,
        canSave: false,
        saveIssue: null,
        openingStep: null,
        openingTurned: false,
        guideTicketId: null,
        passOfferAt: null,
        selectedTicketId: null,
        breadAt: -999,
        inspecting: false,
        inspectionTurn: 0,
        correction: null,
        lastDelivery: null,
        lastDispatch: null,
        delivery: emptyDelivery(HATCH_RELAY, GROUPED_LOADS),
        lastSauceCue: null,
        sauceMemory: null,
        tasteOffer: null,
        taste: null,
        tastedDishes: [],
        tasteCount: 0,
        tasteTally: emptyTally(),
        tasteEcho: null,
        takeoverOffer: null,
        takeover: null,
        goalPin: null,
        creditedGoals: [],
        glossary: false,
        glossaryResume: false,
        ego: 10,
        screams: 0,
        events: [],
        folkloreOutcome: null,
        feed: [
          {
            id: feedId++,
            text: `TODAY'S SERVICE — ${key}. One pass, under three minutes. Feed the inspector.`,
            kind: "info",
          },
        ],
        review: null,
        nightTake: null,
        lots: [],
        menuBuffs: [0, 0, 0],
      });
      return;
    }
    if (fresh) get().resetCareer();
    else get().start();
  },

  resetCareer: () => {
    unlockAudio();
    // detect a newer-version envelope even if it was written after boot —
    // never delete progress we can't read
    loadSave();
    if (saveBlocked) {
      set({ hasSave: false, canSave: false, saveIssue: NEWER_SAVE_MESSAGE });
      return;
    }
    try {
      localStorage.removeItem(SAVE_KEY);
    } catch {}
    const career = freshCareer();
    const cooks = COOK_ROSTER.map((c, i) =>
      withFreshNight({
        ...c,
        id: i,
        morale: 70,
        trauma: 0,
        grudge: null,
        smoked: false,
      }),
    );
    set({
      phase: "briefing",
      arcade: false,
      dailyKey: null,
      rng: () => Math.random(),
      career,
      cooks,
      feud: null,
      sauceMemory: null,
      hasSave: false,
      canSave: canPersist(),
      saveIssue: null,
      openingStep: null,
      openingTurned: false,
      guideTicketId: null,
      passOfferAt: null,
      selectedTicketId: null,
      breadAt: -999,
      inspecting: false,
      inspectionTurn: 0,
      correction: null,
      lastDelivery: null,
      lastDispatch: null,
      delivery: emptyDelivery(HATCH_RELAY, GROUPED_LOADS),
      lastSauceCue: null,
      tasteOffer: null,
      taste: null,
      tastedDishes: [],
      tasteCount: 0,
      tasteTally: emptyTally(),
      tasteEcho: null,
      takeoverOffer: null,
      takeover: null,
      goalPin: null,
      creditedGoals: [],
      glossary: false,
      glossaryResume: false,
      ego: 10,
      screams: 0,
      events: [],
      folkloreOutcome: null,
      feed: [
        {
          id: feedId++,
          text: `Night 1 — ${VENUES[0].name}. ${VENUES[0].sub}.`,
          kind: "info",
        },
        {
          id: feedId++,
          text: "You're the chef because you're the only one who came back.",
          kind: "drama" as const,
        },
      ],
      review: null,
      nightTake: null,
      lots: makeLots(1),
      menuBuffs: [0, 0, 0],
    });
  },

  startService: (seed?: number, options?: { guide?: boolean }) => {
    unlockAudio();
    const s = get();
    if (s.phase !== "briefing" || s.saveIssue) return;
    const career = s.career;
    // the doors slam every night; night 1 also banks the intro and says it
    sfx("slam");
    if (career.night === 1) {
      markIntroSeen();
      speakLine(INTRO.serviceChyrons[0].text);
    } else if (s.arcade) {
      // the arcade's first plate gets Petra's voice too — less reading at the doors
      speakLine(INTRO.serviceChyrons[0].text);
    }
    const v = VENUES[career.venue];
    // a career that lost its cooks to an older save gets its brigade back —
    // the kitchen heals rather than punishing the player for our schema drift
    const roster =
      s.cooks.length > 0
        ? s.cooks
        : COOK_ROSTER.map((c, i) =>
            withFreshNight({
              ...c,
              id: i,
              morale: 70,
              trauma: 0,
              grudge: null,
              smoked: false,
            }),
          );
    if (s.cooks.length === 0) saveCareer(career, roster);
    const side = sideOrderFor(career.night);
    const rng = mulberry32(seed ?? (daySeed() + career.night * 104729));
    const criticId = Math.floor(rng() * 5);
    // teaching order, not rotation: GILLIAM N1–5 (noise), MADAME V N6–8 (fork), KID N9 (graduation).
    // The night's intended critic always overrides a stale saved persona.
    const persona = criticForNight(career.night);
    // one critic, one press, one regulars, one couple, one walk-in — the
    // dining room reads back at the pass instead of five identical tables
    const kinds: GuestKind[] = ["press", "regulars", "couple", "walkin"];
    for (let i = kinds.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [kinds[i], kinds[j]] = [kinds[j], kinds[i]];
    }
    const guests: Guest[] = [];
    // dessert on the house: the regulars forgive twice tonight
    const sweetNight = (career.dessertNight ?? -1) === career.night;
    // maitre-d': seating101 forces that party to 101 — which migrates up with the room
    const seat101 =
      career.seating101 ?? (career.night >= 7 ? "regulars" : null);
    const hundredOne = seat101 ? ONE_OH_ONE_IDX[Math.min(2, career.venue)] : -1;
    let ki = 0;
    for (let i = 0; i < 5; i++) {
      const isCritic = i === criticId;
      let kind: GuestKind = isCritic ? "critic" : kinds[ki++];
      // 101's table migrates with the venue (unless it's the critic's table)
      if (i === hundredOne && seat101 && !isCritic) kind = seat101;
      const base =
        kind === "critic"
          ? 7 + rng() * 6
          : kind === "press"
            ? 20 + rng() * 15
            : kind === "couple"
              ? 25 + rng() * 30
              : kind === "regulars"
                ? 45 + rng() * 30
                : 60 + rng() * 50;
      guests.push({
        id: i,
        table: 10 + i,
        isCritic,
        kind,
        tellClock: base * v.tellMul,
        tells: 0,
        mercy:
          kind === "regulars"
            ? sweetNight || (career.regularsPermanent ?? false)
              ? 2
              : 1
            : 0,
        tellAt: -1,
        tellKind: null,
      });
    }
    nextId = 1;
    feedId = 1;
    const careerNext: Career = {
      ...career,
      criticPersona: persona,
      ...(career.night === 4
        ? { attention: career.attention ?? "brigade", attentionNight: 4 }
        : {}),
    };
    // N1 opening: one honest plate, one serve, one call — the room waits while you learn
    const coldOpen = career.night === 1;
    // first arcade run: the clock waits behind one hand-held plate — call, fire, collect, serve
    const guide =
      s.arcade &&
      !coldOpen &&
      options?.guide !== false &&
      firstPlatePending();
    const regularsTable =
      guests.find((g) => g.kind === "regulars")?.table ??
      guests.find((g) => !g.isCritic)?.table ??
      10;
    const opening: Ticket[] = coldOpen
      ? [openingTicket(regularsTable, "pass")]
      : [];
    let openingRequest: ServiceRequest | null = null;
    let guideTicketId: number | null = null;
    if (guide) {
      const gt = authoredTicket("Beef Wellington", regularsTable);
      guideTicketId = gt.id;
      opening.push(gt);
    } else if (career.night === 2)
      opening.push(
        authoredTicket("Lamb sauce (missing)", regularsTable, "first-sauce"),
      );
    if (career.night === 4) {
      const attention = careerNext.attention ?? "brigade";
      const requestTable =
        attention === "critic"
          ? (guests.find((guest) => guest.isCritic)?.table ?? regularsTable)
          : regularsTable;
      const requestDish =
        attention === "brigade" ? "Risotto (stood up)" : "Scallop, one";
      const lesson = authoredTicket(requestDish, requestTable);
      opening.push(lesson);
      openingRequest = {
        ticketId: lesson.id,
        table: requestTable,
        dish: requestDish,
        mod: "FAST",
        until: 42,
      };
    }
    // a developed Wellington walks on first: the new recipe is a promise, not a bonus
    const recipe = !coldOpen
      ? currentWellingtonRecipe(career.recipeHistory)
      : null;
    if (recipe) opening.push(authoredTicket("Beef Wellington", regularsTable));
    saveCareer(careerNext, s.cooks);
    const theme = themeForNight(career.night);
    // the booking's demand arrives over the slam, not under it
    if (theme && typeof window !== "undefined")
      window.setTimeout(
        () => speakChef(theme.chef.voice, "demand", theme.chef.demandNative),
        900,
      );
    set({
      phase: "service",
      rng,
      guests,
      career: careerNext,
      sideFlags: {},
      spawnMul: v.spawnMul * (theme?.pass.spawnMul ?? 1),
      tellMul: v.tellMul,
      // cooks persist across nights — they rest a little, they don't forget
      cooks: roster.map((c) =>
        withFreshNight({ ...c, morale: Math.min(85, c.morale + 20) }),
      ),
      tickets: opening,
      feed: coldOpen
        ? [
            {
              id: feedId++,
              text: INTRO.serviceChyrons[0].text,
              kind: "info" as const,
              who: INTRO.serviceChyrons[0].who,
            },
            ...(side
              ? [
                  {
                    id: feedId++,
                    text: `TONIGHT'S SIDE ORDER — ${side.text}. Pays +${side.pay} ego.`,
                    kind: "good" as const,
                  },
                ]
              : []),
          ]
        : [
            {
              id: feedId++,
              text: `Night ${career.night} — ${v.name}. ${v.sub}.`,
              kind: "drama",
            },
            {
              id: feedId++,
              text: `${nightContract(career.night).name}: ${nightContract(career.night).dilemma}`,
              kind: "info",
            },
            {
              id: feedId++,
              text: CRITICS[persona].introduction,
              kind: "drama",
            },
            ...(theme
              ? [
                  {
                    id: feedId++,
                    text: `GUEST CHEF — ${theme.chef.name}, ${theme.chef.origin}. “${theme.chef.demandNative}” ${theme.chef.demandSub} ${theme.twist.toUpperCase()}.`,
                    kind: "drama" as const,
                    who: theme.chef.name,
                  },
                ]
              : []),
            ...(side
              ? [
                  {
                    id: feedId++,
                    text: `TONIGHT'S SIDE ORDER — ${side.text}. Pays +${side.pay} ego.`,
                    kind: "good" as const,
                  },
                ]
              : []),
            ...(career.night === 2 && !guide
              ? [
                  {
                    id: feedId++,
                    text: "DIMITRI's first sauce is on the rail. Watch the pan, not the clock.",
                    kind: "info" as const,
                    who: "DIMITRI",
                  },
                ]
              : []),
            ...(openingRequest
              ? [
                  {
                    id: feedId++,
                    text: `Table ${openingRequest.table} wants the ${openingRequest.dish} FAST. They are already waiting.`,
                    kind: "drama" as const,
                  },
                ]
              : []),
            ...(career.vow
              ? [
                  {
                    id: feedId++,
                    text: VOW_LINES[career.vow],
                    kind: "drama" as const,
                  },
                ]
              : []),
            ...(career.mutator === "double_runners"
              ? [
                  {
                    id: feedId++,
                    text: "HOUSE RULE: DOUBLE SHIFT — his runners come doubled.",
                    kind: "drama" as const,
                  },
                ]
              : []),
            ...(career.mutator === "no_bin"
              ? [
                  {
                    id: feedId++,
                    text: "HOUSE RULE: NO BIN — everything gets cooked.",
                    kind: "info" as const,
                  },
                ]
              : []),
            ...(career.mutator === "short_fuse"
              ? [
                  {
                    id: feedId++,
                    text: "HOUSE RULE: SHORT FUSE — tables walk faster. Move.",
                    kind: "drama" as const,
                  },
                ]
              : []),
            ...(seat101
              ? [
                  {
                    id: feedId++,
                    text: TABLE101_SEAT[Math.min(2, career.venue)],
                    kind: "info" as const,
                  },
                ]
              : []),
            ...(career.regularsPermanent
              ? [{ id: feedId++, text: PERMANENT_101, kind: "good" as const }]
              : []),
            ...(career.beefcakesTruce
              ? [
                  {
                    id: feedId++,
                    text: "Across the street, BEEFCAKES plates quietly. The truce holds.",
                    kind: "info" as const,
                  },
                ]
              : []),
            {
              id: feedId++,
              text: "Doors open. Somewhere out there is the inspector.",
              kind: "info",
            },
            ...((s.career.debt ?? 0) > 0
              ? [
                  {
                    id: feedId++,
                    text: pick(rng, VAN_REMINDER),
                    kind: "drama" as const,
                  },
                ]
              : []),
            ...(s.career.silentLast
              ? [
                  {
                    id: feedId++,
                    text: "The press remembers last night: nobody raised their voice. They're listening for it.",
                    kind: "info" as const,
                    who: "THE PRESS",
                  },
                ]
              : []),
            ...(recipe
              ? [
                  {
                    id: feedId++,
                    text: `${recipe.contributor}'s ${WELLINGTON_FINISHES[recipe.finish].name.toLowerCase()} is on tonight.`,
                    kind: "good" as const,
                  },
                ]
              : []),
          ],
      nextTicketIn: coldOpen ? 4 : 1.5,
      // the body comes home every night — nobody starts service at the sinks
      stance: "pass",
      openingStep: coldOpen ? "serve" : null,
      openingTurned: false,
      guideTicketId,
      passOfferAt: null,
      selectedTicketId: null,
      breadAt: -999,
      lookedAfter: {},
      drownTil: -999,
      inspecting: false,
      inspectionTurn: 0,
      correction: null,
      lastDelivery: null,
      lastDispatch: null,
      delivery: emptyDelivery(HATCH_RELAY, GROUPED_LOADS),
      lastSauceCue: null,
      tasteOffer: null,
      taste: null,
      tastedDishes: [],
      tasteCount: 0,
      tasteTally: emptyTally(),
      tasteEcho: null,
      takeoverOffer: null,
      takeover: null,
      goalPin: null,
      creditedGoals: [],
      firstPerson: coldOpen ? false : guide ? false : s.firstPerson,
      sauceMemory: null,
      serviceTime: 0,
      served: 0,
      sentBack: 0,
      smashed: 0,
      complaints: 0,
      misses: 0,
      qualitySum: 0,
      hospitalitySum: 0,
      hospitalityCount: 0,
      ego: 10,
      screams: 0,
      adrenalineTil: 0,
      criticFlagged: false,
      criticSpotted: false,
      dessertDone: false,
      streak: 0,
      bestStreak: 0,
      milestoneAt: 0,
      milestoneText: "",
      roomStopAt: -999,
      gotAway: null,
      tableServeAt: {},
      runner: null,
      request: openingRequest,
      sauce: null,
      themePlay: theme
        ? {
            cuisine: theme.id,
            beat: theme.beat.kind,
            state: "armed",
            at: -1,
            until: -1,
            ids: [],
            tables: [],
            served: [],
          }
        : null,
      comped: false,
      kidNoticed: false,
      madameNodded: false,
      flyingAnnounced: false,
      glossary: false,
      glossaryResume: false,
      criticLeft: false,
      criticServeAt: -1,
      clapAt: 0,
      tipAt: 0,
      sendbackAt: 0,
      chorusText: `"YES, CHEF!"`,
      stampText: "",
      stampAt: 0,
      paused: false,
      rivalIdx: 0,
      rivalAt: -10,
      rivalWarned: -1,
      lastSteal: null,
      barkAt: coldOpen ? 8 + rng() * 6 : 16 + rng() * 10,
      chatterAt: coldOpen ? 10 + rng() * 6 : 14 + rng() * 8,
      chatterAnswerAt: 0,
      criticAnnounced: false,
      stallAnnounced: false,
      criticServed: 0,
      criticQ: 0,
      criticHospitalityQ: 0,
      criticHospitalityCount: 0,
      wellingtonRun: 0,
      trilogyTonight: false,
      folklore: null,
      folkloreDone: false,
      events: [],
      folkloreOutcome: null,
      table101Turns: 0,
      moved101: false,
      review: null,
    });
  },

  // failure has to be cheap: one click from the receipt and the next slice is
  // already running — no title, no briefing card, the same day's kitchen
  retryArcade: () => {
    const s = get();
    if (s.phase !== "review" || !s.arcade || !s.review) return;
    recordLegends(s.review);
    set({ phase: "title", arcade: false, dailyKey: null });
    get().enterResidency({ arcade: true });
    get().startService();
  },

  // the receipt is the one moment the arcade player has nothing left to win —
  // the season is the next thing to want, so it books from here
  bookSeasonTour: () => {
    const s = get();
    if (s.phase !== "review" || !s.arcade || !s.review) return;
    recordLegends(s.review);
    set({ review: null });
    get().start();
  },

  continueNext: () => {
    const s = get();
    if (s.phase !== "review" || !s.review) return;
    if (s.arcade) {
      recordLegends(s.review);
      set({
        phase: "title",
        arcade: false,
        dailyKey: null,
        rng: () => Math.random(),
        review: s.review,
        delivery: emptyDelivery(HATCH_RELAY, GROUPED_LOADS),
        sauceMemory: null,
      });
      return;
    }
    const v = VENUES[s.career.venue];
    const c = s.career;
    recordLegends(s.review);
    const betCash = s.review.betCash ?? 0;
    // the man with the van collects when the residency ends — off the top, no arguments
    const lastNight = c.night + 1 > MAX_NIGHTS;
    const debtTake = lastNight ? (c.debt ?? 0) : 0;
    const walkoutCount = s.cooks.filter((k) => k.walkedOut).length;
    const acc = nightAccounts({
      covers: s.served,
      price: v.price,
      walkedOut: walkoutCount,
      cooks: s.cooks.length,
      smashed: s.smashed,
      betCash,
      cash: c.cash,
      debtTake,
    });
    const { covers, food, wages, rent, breakage, net } = acc;
    // vow rewards: house regulars permanent, brigade trauma −1; a star vow is an accolade, not a free star
    const vowEgo =
      c.vow === "star" && s.review.vowLine?.includes("HELD") ? 15 : 0;
    const career: Career = {
      ...c,
      night: c.night + 1,
      cash: acc.nextCash,
      stars: c.stars + s.review.stars,
      totalEgo: (c.totalEgo ?? 0) + s.review.ego + vowEgo,
      culinaryTotal:
        (c.culinaryTotal ?? 0) + s.review.avgQuality * s.review.covers,
      culinaryCount: (c.culinaryCount ?? 0) + s.review.covers,
      hospitalityTotal:
        (c.hospitalityTotal ?? 0) + s.review.avgHospitality * s.review.covers,
      hospitalityCount: (c.hospitalityCount ?? 0) + s.review.covers,
      totalWalkouts: (c.totalWalkouts ?? 0) + walkoutCount,
      bet: undefined,
      vow: undefined,
      seating101: undefined,
      featuredDish: undefined,
      restedDish: undefined,
      stories: [],
      regularsPermanent:
        (c.regularsPermanent ?? false) ||
        (c.vow === "house" && (s.review.vowLine?.includes("HELD") ?? false)),
      covers: [
        ...(c.covers ?? []),
        ...(s.review.cover && !(c.covers ?? []).includes(s.review.cover)
          ? [s.review.cover]
          : []),
      ],
      beefcakesWar: undefined,
      criticGrudge: (c.criticGrudge ?? 0) + (s.review.stars <= 2 ? 1 : 0),
      // the press has a memory: last night's silence follows you into the next briefing
      silentLast: s.review.silent,
      // the night, on the record — the next briefing reads it back
      lastReview: {
        night: c.night,
        headline: s.review.headline ?? "SERVICE, ON THE RECORD",
        incident: s.review.incident,
        consequence: s.review.consequence,
        avgQuality: s.review.avgQuality,
        avgHospitality: s.review.avgHospitality,
        misses: s.review.misses,
        walkoutNames: s.cooks.filter((k) => k.walkedOut).map((k) => k.name),
      },
    };
    const oldVenue = c.venue;
    career.venue = venueFor(career.stars);
    if (career.venue > oldVenue) career.venueUpNight = career.night;
    const brigadeHeld =
      c.vow === "brigade" && s.review.vowLine?.includes("HELD");
    const cooks = s.cooks.map((k) => ({
      ...k,
      trauma: Math.max(
        0,
        k.trauma + (k.walkedOut ? 1 : 0) - (brigadeHeld ? 1 : 0),
      ),
    }));
    const nightTake = { covers, food, wages, rent, breakage, net };
    saveCareer(career, cooks);
    const done = career.night > MAX_NIGHTS || career.cash < -60;
    if (done) {
      // platform: the residency's line in the books — best totals, legend, event
      const ending = buildEnding(career, cooks);
      submitBoard("run_stars", career.stars);
      trackEvent("run_completed", {
        score: career.stars,
        result: ending.won
          ? "residency"
          : ending.broke
            ? "broke"
            : "unfinished",
      });
      if (ending.legend) unlockAch("house_legend");
    }
    if (done) {
      try {
        const l = loadLegends();
        localStorage.setItem(
          LEGENDS_KEY,
          JSON.stringify({ ...l, residencies: l.residencies + 1 }),
        );
      } catch {}
    }
    set({
      phase: done ? "ending" : "briefing",
      endingCurtain: true,
      career,
      cooks,
      nightTake,
      feud: done ? null : makeFeud(career, cooks),
      lots: done ? [] : makeLots(career.night),
      menuBuffs: [0, 0, 0],
      feed: pushFeed(s.feed, morningPaperLine(s.review), "info"),
      delivery: emptyDelivery(HATCH_RELAY, GROUPED_LOADS),
    });
  },

  briefAction: (id) => {
    const s = get();
    if (s.phase !== "briefing") return;
    const c = s.career;
    if (id === "drinks" && c.cash >= 40) {
      set({
        career: { ...c, cash: c.cash - 40 },
        cooks: s.cooks.map((k) => ({
          ...k,
          morale: Math.min(100, k.morale + 25),
        })),
      });
    } else if (id === "gear" && c.cash >= 80 && c.gear < 3) {
      set({ career: { ...c, cash: c.cash - 80, gear: c.gear + 1 } });
    } else if (id === "press" && c.cash >= 60) {
      set({
        career: { ...c, cash: c.cash - 60, aggro: Math.max(0, c.aggro - 1) },
        cooks: s.cooks.map((k) => ({
          ...k,
          morale: Math.min(100, k.morale + 5),
        })),
      });
    }
  },

  markBookSeen: () => {
    const s = get();
    if (s.phase !== "briefing") return;
    if ((s.career.bookSeenNight ?? 0) >= s.career.night) return;
    set({ career: { ...s.career, bookSeenNight: s.career.night } });
    saveCareer({ ...s.career, bookSeenNight: s.career.night }, s.cooks);
  },
  meal: (i) => {
    const s = get();
    if (s.phase !== "briefing") return;
    if ((s.career.mealNight ?? -1) >= s.career.night) return; // one meal a night
    unlockAudio();
    // the family meal remembers: last night's smashed dish comes back as hash, eaten over the bin
    const base = MEALS[(s.career.night - 1) % MEALS.length];
    const haunted = s.career.lastSmashed;
    const dish = haunted ? `${base} — mostly ${haunted}, reborn` : base;
    const rng = s.rng;
    let cooks = s.cooks.map((k) => ({ ...k }));
    let line: string;
    let lowName: string | undefined;
    if (i === 0) {
      // praise: everybody stands taller, nobody lets go
      cooks = cooks.map((k) => ({
        ...k,
        morale: Math.min(100, k.morale + 12),
        grudge: null,
      }));
      line = `Family meal — ${dish}. You tell them they're the best kitchen you'll ever run. They almost believe you.`;
    } else if (i === 1) {
      // the crispy bit goes to whoever needs it most
      const low = cooks.reduce(
        (a, b) => (a.morale <= b.morale ? a : b),
        cooks[0],
      );
      lowName = low?.name;
      cooks = cooks.map((k) =>
        k === low
          ? { ...k, morale: Math.min(100, k.morale + 25), grudge: null }
          : { ...k, morale: Math.min(100, k.morale + 6), grudge: null },
      );
      line = `Family meal — ${dish}. The crispy bit goes to ${low?.name ?? "nobody"}. The table forgives everything.`;
    } else if (i === 3) {
      // chef eats first: the night before went badly, nobody walked, and the
      // room needs to see the pass hold its own head up
      cooks = cooks.map((k) => ({
        ...k,
        morale: Math.min(100, k.morale + 10),
      }));
      line =
        "Family meal — you, standing over the bin, eating the crispy bit yourself. Chef eats last. Tonight, chef eats first.";
    } else {
      // silence: yesterday's dead are buried, not discussed
      cooks = cooks.map((k) => ({
        ...k,
        morale: Math.min(100, k.morale + 6),
        trauma: Math.max(0, k.trauma - (k.walkedOut || k.trauma > 0 ? 1 : 0)),
        grudge: null,
      }));
      line = `Family meal — ${dish}. Eaten standing up, in silence. Yesterday stays yesterday.`;
    }
    const witness = cooks[Math.floor(rng() * cooks.length)];
    // the technique inside the joke: one true clause, in a cook's voice
    const craft = FAMILY_CRAFT[(s.career.night - 1) % FAMILY_CRAFT.length];
    sfx("applause", { vol: 0.5 });
    set({
      career: {
        ...s.career,
        mealNight: s.career.night,
        lastMeal: { night: s.career.night, choice: i, lowName },
      },
      cooks,
      feed: pushFeed(
        pushFeed(
          pushFeed(s.feed, line, "good", "THE TABLE"),
          pick(rng, FAMILY_LINES).replace("{N}", witness?.name ?? "The commis"),
          "info",
          witness?.name,
        ),
        craft,
        "info",
        witness?.name,
      ),
    });
  },

  feudChoice: (i) => {
    const s = get();
    if (s.phase !== "briefing" || !s.feud || s.feud.resolved) return;
    const idx = (s.career.night - 2) % FEUD_DECK.length;
    const c = { ...s.career };
    let cooks = s.cooks.map((k) => ({ ...k }));
    let outcome: string;
    if (s.career.night === 8) {
      const target = retentionTarget(s.cooks);
      if (!target) return;
      if (i === 0) {
        if (c.cash < 90) return;
        c.cash -= 90;
        cooks = cooks.map((k) =>
          k.id === target.id
            ? {
                ...k,
                morale: Math.min(100, k.morale + 15),
                honored: true,
                grudge: null,
              }
            : k,
        );
        c.rivalOffer = { night: 8, cookName: target.name, kept: true };
        outcome = `You matched BEEFCAKES for ${target.name}. They stay — and they know what their hands are worth.`;
      } else {
        const j = cooks.findIndex((k) => k.id === target.id);
        const name = NEW_BLOOD[(c.defections + c.night) % NEW_BLOOD.length];
        cooks[j] = withFreshNight({
          ...target,
          name,
          skill: 0.45 + ((c.night + c.defections) % 4) * 0.08,
          morale: 70,
          trauma: 0,
          grudge: null,
          honored: false,
          honoredUsed: false,
          fave: STATION_FAVE[target.station] ?? "Beef Wellington",
        });
        c.cash += 60;
        c.defections += 1;
        c.aggro += 1;
        c.departedCooks = [
          ...new Set([...(c.departedCooks ?? []), target.name]),
        ];
        c.rivalOffer = { night: 8, cookName: target.name, kept: false };
        outcome = `${target.name} takes BEEFCAKES' £60. ${name} starts tonight. The station is staffed; the relationship is not.`;
      }
    } else if (s.career.night === 5) {
      // BEEFCAKES night: détente ends the war, rivalry doubles tonight's runners
      if (i === 0) {
        if (c.cash < 70) return;
        c.cash -= 70;
        c.beefcakesTruce = true;
        outcome =
          "Family meal for two kitchens. His runners stand down — for good. The truce holds.";
      } else {
        c.aggro += 2;
        c.beefcakesWar = true;
        outcome =
          "You undercut the undercutter. Tonight his runners come doubled. Bring a broom.";
      }
    } else if (idx === 0) {
      // poach attempt on the weakest cook
      if (i === 0) {
        if (c.cash < 90) return;
        c.cash -= 90;
        outcome =
          "You matched it, crumpled napkin and all. Nobody leaves tonight.";
      } else {
        const weakest = cooks.reduce((a, b) => (a.skill < b.skill ? a : b));
        const j = cooks.indexOf(weakest);
        const name = NEW_BLOOD[(c.defections + c.night) % NEW_BLOOD.length];
        cooks[j] = withFreshNight({
          ...weakest,
          name,
          skill: 0.35 + Math.random() * 0.3,
          morale: 70,
          trauma: 0,
          grudge: null,
          fave: STATION_FAVE[weakest.station] ?? "Beef Wellington",
        });
        c.defections += 1;
        c.aggro += 1;
        c.departedCooks = [
          ...new Set([...(c.departedCooks ?? []), weakest.name]),
        ];
        outcome = `${weakest.name} defected to the protein people. ${name} starts tonight.`;
      }
    } else if (idx === 1) {
      if (i === 0) {
        c.aggro += 1;
        outcome = "They printed it. He read it twice, then framed it.";
      } else {
        cooks = cooks.map((k) => ({
          ...k,
          morale: Math.min(100, k.morale + 10),
        }));
        outcome = "Classy. The kitchen noticed you took the high road.";
      }
    } else if (idx === 2) {
      if (i === 0) {
        if (c.cash < 50) return;
        c.cash -= 50;
        cooks = cooks.map((k) => ({
          ...k,
          morale: Math.min(100, k.morale + 12),
        }));
        outcome = "Best fish you've served all week. Morally flexible.";
      } else {
        outcome = "Your conscience is fed. Nothing else is.";
      }
    } else {
      if (i === 0) {
        if (c.cash < 70) return;
        c.cash -= 70;
        c.aggro = Math.max(0, c.aggro - 1);
        outcome = "The pitches are yours again. Petty. Effective.";
      } else {
        c.aggro += 2;
        outcome = "He's circling. Two runners spotted near your bins.";
      }
    }
    c.feudDone = c.night;
    c.feudOutcome = outcome;
    saveCareer(c, cooks);
    set({
      career: c,
      cooks,
      feud: { ...s.feud, resolved: true, outcome },
    });
  },

  buyLot: (i, outbid) => {
    const s = get();
    if (s.phase !== "briefing") return;
    const lot = s.lots[i];
    if (!lot || lot.bought) return;
    if (lot.contested && !outbid) {
      set({
        lots: s.lots.map((l, j) => (j === i ? { ...l, bought: true } : l)),
        feed: pushFeed(
          s.feed,
          `BEEFCAKES took the ${lot.name}. His protein bowls get shinier.`,
          "bad",
        ),
      });
      return;
    }
    const price = lot.contested ? lot.cost + 20 : lot.cost;
    if (s.career.cash < price) return;
    const c = {
      ...s.career,
      cash: s.career.cash - price,
      stories: [...(s.career.stories ?? [])],
    };
    if (lot.contested) {
      c.aggro += 1;
      c.outbidBeefcakes = true;
    }
    if (lot.storyTag && !c.stories!.includes(lot.storyTag))
      c.stories!.push(lot.storyTag);
    if (lot.risk && !c.stories!.includes("risky")) c.stories!.push("risky");
    const menuBuffs = [...s.menuBuffs];
    if (lot.station < 0)
      menuBuffs.forEach((_, k) => (menuBuffs[k] += lot.qBonus));
    else menuBuffs[lot.station] += lot.qBonus;
    saveCareer(c, s.cooks);
    set({
      career: c,
      menuBuffs,
      lots: s.lots.map((l, j) => (j === i ? { ...l, bought: true } : l)),
      feed: pushFeed(
        pushFeed(
          s.feed,
          lot.contested
            ? `You outbid BEEFCAKES for the ${lot.name}. He watched you take it home.`
            : `Bought the ${lot.name}. Tonight eats better.`,
          "good",
        ),
        lot.name === "Yesterday's fish"
          ? FISH_JOKE
          : `The walk-in smells like ${lot.name.toLowerCase()}. Money well spent.`,
        "info",
      ),
    });
  },

  chooseVow: (v) => {
    const s = get();
    if (s.phase !== "briefing" || s.career.vow || s.career.night < 8) return;
    const career = { ...s.career, vow: v };
    saveCareer(career, s.cooks);
    set({ career, feed: pushFeed(s.feed, VOW_LINES[v], "drama") });
  },

  chooseMutator: (m) => {
    const s = get();
    // the house rule is the night-2 commitment: after one service, never before
    if (s.phase !== "briefing" || s.career.night !== 2 || s.career.mutator)
      return;
    const career = { ...s.career, mutator: m };
    saveCareer(career, s.cooks);
    const line =
      m === "double_runners"
        ? "HOUSE RULE: DOUBLE SHIFT — BEEFCAKES doubles his runners all residency. Bring a broom."
        : m === "no_bin"
          ? "HOUSE RULE: NO BIN — 86 is off all residency. Cook everything."
          : m === "short_fuse"
            ? "HOUSE RULE: SHORT FUSE — tickets walk 20% faster all residency. Streaks still pay."
            : "HOUSE RULE: none. The food does the talking.";
    set({ career, feed: pushFeed(s.feed, line, "drama") });
    speakLine(
      m === "double_runners"
        ? "Double shift. Bring a broom."
        : m === "no_bin"
          ? "No bin. Cook everything."
          : m === "short_fuse"
            ? "Short fuse. Move."
            : "Play it straight. Good.",
      2,
    );
  },

  unlockCriticCam: () => {
    const s = get();
    if (s.career.criticCam) return;
    const career = { ...s.career, criticCam: true };
    saveCareer(career, s.cooks);
    set({ career });
  },

  setMenu: (featured, rested) => {
    const s = get();
    if (s.phase !== "briefing" || (s.career.menuNight ?? -1) >= s.career.night)
      return;
    if (s.career.night < 3 || featured === rested) return;
    const career = {
      ...s.career,
      featuredDish: featured,
      restedDish: rested,
      menuNight: s.career.night,
    };
    saveCareer(career, s.cooks);
    set({
      career,
      feed: pushFeed(
        pushFeed(
          s.feed,
          `Tonight's feature: ${featured}. It sings (+6).`,
          "good",
        ),
        `${rested} rests. The rail won't see it tonight.`,
        "info",
      ),
    });
  },

  coach: (id, kind) => {
    const s = get();
    if (s.phase !== "briefing" || (s.career.coachNight ?? -1) >= s.career.night)
      return;
    if (s.career.night < 2) return;
    const cooks = s.cooks.map((k) => ({ ...k }));
    const c = cooks.find((k) => k.id === id);
    if (!c || c.walkedOut) return;
    let line: string;
    let pc: Record<number, number> | undefined;
    if (kind === "praise") {
      c.morale = Math.min(100, c.morale + 10);
      c.grudge = null;
      // cooks remember: twice praised earns a name moment and a keepsake
      pc = { ...(s.career.praiseCount ?? {}) };
      pc[c.id] = (pc[c.id] ?? 0) + 1;
      if (pc[c.id] >= 2 && !c.honored) {
        c.honored = true;
        line =
          HONOR_LINES[Math.min(2, c.station)] +
          ` (${c.name} will remember this.)`;
      } else {
        line = `You pull ${c.name} aside: that ${c.fave} last night — cook like that every night. They stand taller.`;
      }
    } else if (kind === "drill") {
      c.skill = Math.min(0.95, c.skill + 0.03);
      c.morale = Math.max(0, c.morale - 8);
      if (s.rng() < 0.25 && !c.grudge) c.grudge = "drilled";
      line = `Drill: ${c.name} runs ${c.fave} three times before doors. Faster. Angrier. Better?`;
    } else {
      c.morale = Math.min(100, c.morale + 5);
      c.trauma = Math.max(0, c.trauma - (c.walkedOut || c.trauma > 0 ? 1 : 0));
      c.skill = Math.max(0.3, c.skill - 0.005);
      line = `${c.name} sits out prep, ices their wrists. Old scars fade a little. The knife stays sharp enough.`;
    }
    const career = {
      ...s.career,
      coachNight: s.career.night,
      ...(pc ? { praiseCount: pc } : null),
    };
    saveCareer(career, cooks);
    set({
      career,
      cooks,
      feed: pushFeed(s.feed, line, kind === "drill" ? "drama" : "good", c.name),
    });
  },

  chooseSeating: (k) => {
    const s = get();
    if (s.phase !== "briefing" || s.career.seating101 || s.career.night < 7)
      return;
    const career = { ...s.career, seating101: k };
    saveCareer(career, s.cooks);
    set({
      career,
      feed: pushFeed(
        pushFeed(s.feed, SEATING_LINES[k], "info"),
        TABLE101_SEAT[Math.min(2, s.career.venue)],
        "drama",
      ),
    });
  },

  chooseAttention: (attention) => {
    const s = get();
    if (
      s.phase !== "briefing" ||
      s.career.night !== 4 ||
      s.career.attentionNight === 4
    )
      return;
    const target =
      attention === "brigade" ? lowestMoraleCook(s.cooks) : undefined;
    const cooks = s.cooks.map((cook) =>
      target && cook.id === target.id
        ? {
            ...cook,
            morale: Math.min(100, cook.morale + 12),
            trauma: Math.max(0, cook.trauma - 1),
          }
        : cook,
    );
    const career = { ...s.career, attention, attentionNight: 4 };
    const line =
      attention === "brigade"
        ? `You stand with ${target?.name ?? "the weakest cook"} before doors. They steady.`
        : attention === "critic"
          ? "You brief the pass on the inspector's table. The room gets your attention before the food does."
          : "You put a hand on the regulars' table before service. They feel seen.";
    saveCareer(career, cooks);
    set({ career, cooks, feed: pushFeed(s.feed, line, "good") });
  },

  chooseRecovery: (choice) => {
    const s = get();
    if (
      s.phase !== "briefing" ||
      s.career.night !== 6 ||
      s.career.recovery?.night === 6
    )
      return;
    const target = lowestMoraleCook(s.cooks);
    if (!target) return;
    const cooks = s.cooks.map((cook) =>
      cook.id !== target.id
        ? cook
        : choice === "push"
          ? {
              ...cook,
              skill: Math.min(0.95, cook.skill + 0.04),
              morale: Math.max(0, cook.morale - 12),
            }
          : {
              ...cook,
              trauma: Math.max(0, cook.trauma - 1),
              morale: Math.min(100, cook.morale + 18),
              grudge: null,
            },
    );
    const career: Career = {
      ...s.career,
      recovery: { night: 6, choice, cookId: target.id, cookName: target.name },
    };
    const line =
      choice === "push"
        ? `${target.name}: one more drill. Sharper hands, shorter temper.`
        : `${target.name} sits out the last drill. You need them tomorrow, not just tonight.`;
    saveCareer(career, cooks);
    set({
      career,
      cooks,
      feed: pushFeed(
        s.feed,
        line,
        choice === "push" ? "drama" : "good",
        target.name,
      ),
    });
  },

  answerFolklore: (ok) => {
    const s = get();
    if (s.phase !== "service" || s.paused || !s.folklore) return;
    const f = s.folklore;
    // the flash test's only right answer is doing nothing — expiry resolves it
    if (f.kind === "flash") return;
    let feed = s.feed;
    let criticHospitalityQ = s.criticHospitalityQ;
    let criticHospitalityCount = s.criticHospitalityCount;
    const criticTable = s.guests.find((g) => g.isCritic)?.table;
    if (f.kind === "fork") {
      if (ok) {
        feed = pushFeed(
          feed,
          FOLKLORE_FORK_SAVED.replace("{T}", String(f.table)),
          "good",
        );
        if (f.table === criticTable) {
          criticHospitalityQ += 15;
          criticHospitalityCount += 1;
        }
        sfx("bell", { pan: tablePan(f.table) });
      } else {
        feed = pushFeed(feed, FOLKLORE_FORK_IGNORED, "bad");
        if (f.table === criticTable) {
          criticHospitalityQ -= 20;
          criticHospitalityCount += 1;
        }
        sfx("gasp", { pan: tablePan(f.table) });
      }
    } else if (f.kind === "glass") {
      if (ok) {
        feed = pushFeed(
          feed,
          FOLKLORE_GLASS_SAVED.replace("{T}", String(f.table)),
          "good",
        );
        if (f.table === criticTable) {
          criticHospitalityQ += 8;
          criticHospitalityCount += 1;
        }
        sfx("bell", { pan: tablePan(f.table) });
      }
    } else if (f.kind === "coat") {
      if (ok) {
        feed = pushFeed(
          feed,
          FOLKLORE_COAT_SAVED.replace("{T}", String(f.table)),
          "good",
        );
        if (f.table === criticTable) {
          criticHospitalityQ += 8;
          criticHospitalityCount += 1;
        }
        sfx("bell", { pan: tablePan(f.table) });
      }
    } else if (f.kind === "return") {
      if (ok) {
        feed = pushFeed(
          feed,
          `Table ${f.table} wanted grace — you gave it. The press writes it down.`,
          "good",
        );
        if (f.table === criticTable) {
          criticHospitalityQ += 12;
          criticHospitalityCount += 1;
        }
      } else {
        feed = pushFeed(
          feed,
          `Table ${f.table} gets re-fired, on the house. The pass eats the cost.`,
          "info",
        );
        if (f.table === criticTable) {
          criticHospitalityQ -= 10;
          criticHospitalityCount += 1;
        }
      }
    }
    // flash: correct answer is nothing — handled by expiry
    const result: FolkloreOutcome["result"] =
      f.kind === "return"
        ? ok
          ? "answered"
          : "refired"
        : ok
          ? "answered"
          : "ignored";
    const outcome: FolkloreOutcome = {
      kind: "folklore",
      at: s.serviceTime,
      test: f.kind,
      result,
      table: f.table,
    };
    set({
      folklore: null,
      folkloreDone: true,
      feed,
      criticHospitalityQ,
      criticHospitalityCount,
      folkloreOutcome: outcome,
      events: appendServiceEvent(s.events, outcome),
    });
  },
  move101: () => {
    const s = get();
    if (s.phase !== "service" || s.moved101 || s.career.night < 7) return;
    sfx("slam");
    const t101 = oneOhOneTable(s.career);
    set({
      moved101: true,
      ego: s.ego + 1,
      feed: pushFeed(s.feed, TABLE101_MOVE, "good"),
      tickets: s.tickets.map((t) =>
        t.state === "rail" && t.table === t101
          ? { ...t, age: Math.max(0, t.age - 12) }
          : t,
      ),
    });
  },

  tick: (dt) => {
    const s = get();
    if (s.phase !== "service" || s.paused) return;
    // the taste card and the takeover beat freeze the whole pass, like the glossary
    if (s.taste || s.takeover) return;
    const serviceTime = s.serviceTime + dt;
    if (s.tasteOffer && serviceTime - s.tasteOffer.at > TASTE_OFFER_SECONDS) {
      set({ tasteOffer: null });
    }
    let takeoverOfferNext: TakeoverOffer | null = s.takeoverOffer;
    if (
      takeoverOfferNext &&
      serviceTime - takeoverOfferNext.at > TAKEOVER_OFFER_SECONDS
    ) {
      takeoverOfferNext = null;
      set({ takeoverOffer: null });
    }
    const rng = s.rng;
    const criticTable = s.guests.find((g) => g.isCritic)?.table ?? -1;
    let {
      feed,
      ego,
      complaints,
      misses,
      served,
      qualitySum,
      streak,
      bestStreak,
      barkAt,
      chatterAt,
      chatterAnswerAt,
      rivalIdx,
      criticAnnounced,
    } = s;
    let stallAnnounced = s.stallAnnounced;
    let flyingAnnounced = s.flyingAnnounced;
    let career = s.career;
    const liveEarly = s.cooks.filter((c) => !c.walkedOut);
    const flying =
      liveEarly.length > 0 &&
      liveEarly.reduce((t, c) => t + c.morale, 0) / liveEarly.length > 80 &&
      streak >= 5;
    let nextTicketIn = s.nextTicketIn - dt;
    let stance = s.stance;
    let dessertDone = s.dessertDone;
    let sauce = s.sauce;
    let sauceMemory = s.sauceMemory;
    let themePlay = s.themePlay;
    let request = s.request;
    let runner = s.runner;
    let events = s.events;
    let folkloreOutcome = s.folkloreOutcome;

    // --- the opening: nothing expires and nothing spawns until both plates teach
    // their lesson; only the cooking clock moves ---
    if (s.openingStep) {
      const t = s.tickets.find((t) => t.state === "plating");
      if (!t) return; // waits for the player's action, without eating service time
      const serviceTime2 = Math.min(s.serviceTime + dt, t.plateAt);
      const elapsed = serviceTime2 - s.serviceTime;
      const ready = serviceTime2 >= t.plateAt;
      // the second plate is observably overdone; a requested remake still has to earn its correction
      const correction =
        ready && t.requestedCorrection && rng() < 0.7
          ? t.requestedCorrection
          : undefined;
      const second = ready
        ? conditionFromCooking(t.dish, 52, {
            correction,
            recipeFinish: t.recipeFinish,
          })
        : undefined;
      set({
        serviceTime: serviceTime2,
        tickets: s.tickets.map((x) =>
          x.id === t.id
            ? {
                ...x,
                age: x.age + elapsed,
                state: ready ? "pass" : "plating",
                quality:
                  ready && second
                    ? qualityOfCondition(t.dish, second)
                    : x.quality,
                condition: ready ? second : x.condition,
                readyAt: ready ? t.plateAt : x.readyAt,
              }
            : x,
        ),
        feed: ready
          ? pushFeed(
              [],
              INTRO.serviceChyrons[1].text,
              "info",
              INTRO.serviceChyrons[1].who,
            )
          : s.feed,
        openingStep: ready ? "inspect" : s.openingStep,
        openingTurned: ready ? false : s.openingTurned,
      });
      if (ready) sfx("bell");
      return;
    }

    // --- first arcade plate: the clock waits behind one hand-held order —
    // nothing expires and nothing spawns until it is served; only the
    // cooking bar moves (its plateAt counts down, so serviceTime stays put
    // and the full 150 s starts at doors open) ---
    if (s.guideTicketId != null) {
      const g = s.tickets.find((t) => t.id === s.guideTicketId);
      if (!g || g.state === "done") {
        const regularsTable =
          s.guests.find((gg) => gg.kind === "regulars")?.table ?? 10;
        markFirstPlateSeen();
        set({
          guideTicketId: null,
          passOfferAt: s.serviceTime,
          nextTicketIn: 4,
          tickets: [
            ...s.tickets.filter((t) => t.state !== "done"),
            authoredTicket("Lamb sauce (missing)", regularsTable, "first-sauce"),
          ],
          feed: pushFeed(
            pushFeed(
              s.feed,
              "Doors open — 150 seconds on the clock.",
              "info",
              "THE PASS",
            ),
            "DIMITRI's first sauce is on the rail. Watch the pan, not the clock.",
            "info",
            "DIMITRI",
          ),
        });
        return;
      }
      if (g.state === "plating") {
        const left = Math.max(0, g.plateAt - s.serviceTime);
        const step = Math.min(dt, left);
        const ready = left - step <= 1e-4;
        const condition = ready
          ? conditionFromCooking(g.dish, 84, {
              sear: "golden",
              recipeFinish: g.recipeFinish,
              sauce: g.sauce,
            })
          : undefined;
        set({
          tickets: s.tickets.map((x) =>
            x.id === g.id
              ? {
                  ...x,
                  age: x.age + step,
                  plateAt: ready ? s.serviceTime : Math.max(s.serviceTime, x.plateAt - step),
                  state: ready ? "ready" : "plating",
                  readyAt: ready ? s.serviceTime : x.readyAt,
                  quality:
                    ready && condition
                      ? qualityOfCondition(g.dish, condition)
                      : x.quality,
                  condition: ready ? condition : x.condition,
                }
              : x,
          ),
        });
        if (ready) sfx("bell");
      }
      return;
    }

    // --- tickets: expire first, then age, finish plating, cool ready food ---
    const tickets: Ticket[] = [];
    const expiredIds = new Set<number>();
    let gotAway = s.gotAway;
    let correction = s.correction;
    let selectedTicketId = s.selectedTicketId;
    let drownTil = s.drownTil;
    let inspecting = s.inspecting;
    const themeTtlMul = themeForNight(s.career.night)?.pass.ttlMul ?? 1;
    for (const t of s.tickets) {
      if (t.state === "done") continue;
      const age = t.age + dt;
      // expiry first: a plate cannot outrun its table by finishing on the tick it dies
      const harsh101 = s.career.night >= 7;
      const t101ttl = oneOhOneTable(s.career);
      const seating = s.career.seating101 ?? "regulars";
      const ritualTtl =
        seating === "regulars" ? 50 : seating === "press" ? 40 : 42;
      const baseTtl =
        t101ttl >= 0 && t.table === t101ttl && harsh101
          ? ritualTtl + (s.moved101 ? 10 : 0)
          : TICKET_TTL;
      const ttl =
        (s.career.mutator === "short_fuse" ? baseTtl * 0.8 : baseTtl) *
        themeTtlMul;
      if (age > ttl) {
        expiredIds.add(t.id);
        // the regulars forgive — twice on dessert-on-the-house nights
        const regular = s.guests.find(
          (gg) =>
            gg.table === t.table && gg.kind === "regulars" && gg.mercy > 0,
        );
        if (regular) {
          regular.mercy -= 1;
          feed = pushFeed(feed, REGULARS_FORGIVE, "good", "THE REGULARS");
          continue;
        }
        feed = pushFeed(
          feed,
          t.table === t101ttl
            ? `Table 101 walks — ${t.dish} never came. The wobble wins.`
            : `Table ${t.table} walks — ${t.dish} never came.`,
          "bad",
        );
        sfx("gasp", { pan: tablePan(t.table) });
        misses += 1;
        streak = 0;
        // a walkout buys slack from the printer — recovery over spiral
        drownTil = serviceTime + 22;
        // the one that got away: a plate that died seconds from the pass is
        // the sting the player remembers — name the gap, let the review carry it
        const secondsFromPass = t.plateAt - serviceTime;
        if (
          t.state === "plating" &&
          t.plateAt > 0 &&
          secondsFromPass > 0 &&
          secondsFromPass <= 8
        ) {
          gotAway = { dish: t.dish, table: t.table };
          const secs = Math.max(1, Math.ceil(secondsFromPass));
          feed = pushFeed(
            feed,
            `The ${t.dish} dies ${secs === 1 ? "a single second" : `${secs} seconds`} from the pass. You know the one.`,
            "bad",
          );
        }
        continue;
      }
      if (t.state === "plating" && !t.byChef && s.cooks[t.station]?.walkedOut) {
        // no ghost cooks: work their station abandoned goes back on the rail
        feed = pushFeed(
          feed,
          `${s.cooks[t.station].name} is gone — the ${t.dish} goes back on the rail.`,
          "info",
        );
        tickets.push({
          ...t,
          state: "rail",
          age,
          quality: -1,
          plateAt: 0,
          plateDur: 0,
          sear: null,
          condition: undefined,
          readyAt: undefined,
        });
        continue;
      }
      // a live split-sauce keeps its plate on the pass until the whisk window
      // closes — the cook clock alone would finish the plate in ~4s and cut
      // the promised 7s/12s window down to whatever was left on it
      if (
        t.state === "plating" &&
        serviceTime >= t.plateAt &&
        sauce?.ticketId !== t.id
      ) {
        // the ready slot is occupied: the plate waits at plating until it frees,
        // keeping its original plateAt so cooling time isn't refunded
        if (
          tickets.some((x) => x.station === t.station && x.state === "ready") ||
          s.tickets.some(
            (x) =>
              x.id !== t.id && x.station === t.station && x.state === "ready",
          )
        ) {
          tickets.push({ ...t, age });
          continue;
        }
        const cook = s.cooks.find((c) => c.station === t.station);
        // a live unrescued sauce interrupt goes out split — plating early does not erase it
        const sauceSplit = sauce?.ticketId === t.id;
        const res = finishPlating(
          sauceSplit ? { ...t, sauce: "split" } : t,
          age,
          cook,
          {
            rng,
            menuBuffs: s.menuBuffs,
            gear: s.career.gear,
            career,
            criticTable,
            champagne: (s.career.champagneNight ?? -1) === s.career.night,
            simmer:
              !!cook && !cook.walkedOut && !cook.burning && cook.overloadT > 5,
            flying,
            themeSauceKept:
              s.themePlay?.beat === "reduction" &&
              s.themePlay.state === "kept",
          },
        );
        if (sauce?.ticketId === t.id) sauce = null; // plated out from under it
        if (res.fumble && cook) {
          if (cook.honored && !cook.honoredUsed && cook.station === 0) {
            // PETRA's keepsake: caught mid-air, bare hands
            cook.honoredUsed = true;
            cook.spikes = { ...cook.spikes, reliefAt: serviceTime };
            feed = pushFeed(
              feed,
              `${cook.name} catches the ${t.dish} mid-air. Bare hands. The pass applauds. (keepsake spent)`,
              "good",
              cook.name,
            );
            events = appendServiceEvent(events, {
              kind: "rescue",
              at: serviceTime,
              cookId: cook.id,
              cookName: cook.name,
              action: "catch",
              dish: t.dish,
              ticketId: t.id,
            });
            sfx("bell");
            if (!takeoverDisabledByUrl())
              takeoverOfferNext = {
                cookId: cook.id,
                cookName: cook.name,
                kind: "catch",
                dish: t.dish,
                at: serviceTime,
              };
            const kept = coolCondition(
              t.dish,
              conditionFromCooking(t.dish, 60, {
                recipeFinish: t.recipeFinish,
                sauce: t.sauce,
              }),
              serviceTime - t.plateAt,
            );
            tickets.push({
              ...t,
              age,
              state: "ready",
              readyAt: t.plateAt,
              quality: qualityOfCondition(t.dish, kept),
              condition: kept,
            });
            continue;
          }
          feed = pushFeed(
            feed,
            `${cook.name} fumbles the ${t.dish} — straight in the bin.`,
            "bad",
            cook.name,
          );
          sfx("shatter");
          cook.morale = Math.max(0, cook.morale - 3);
          tickets.push({
            ...t,
            state: "rail",
            age: age * 0.6,
            quality: -1,
            sear: null,
          });
          continue;
        }
        if (res.edged && cook && !cook.walkedOut) {
          // playing with fire brings the fire sooner
          cook.overloadT += 2;
          feed = pushFeed(
            feed,
            `${cook.name}'s station kisses the ${t.dish} with smoke. Worth it. Probably.`,
            "info",
            cook.name,
          );
        }
        const cooled = coolCondition(
          t.dish,
          res.condition,
          serviceTime - t.plateAt,
        );
        tickets.push({
          ...t,
          age,
          state: "ready",
          readyAt: t.plateAt,
          quality: qualityOfCondition(t.dish, cooled),
          condition: cooled,
        });
        sfx("bell");
        // corner! the kitchen calls the walk so nobody wears the plate
        if (rng() < 0.35) {
          feed = pushFeed(
            feed,
            pick(rng, EXPO_CORNER)
              .replace("{D}", t.dish)
              .replace("{T}", String(t.table)),
            "info",
            cook?.name,
          );
        }
        continue;
      }
      // ready and held food cools on the service clock
      if ((t.state === "ready" || t.state === "pass") && t.condition) {
        const cooled = coolCondition(
          t.dish,
          t.condition,
          serviceTime - (t.readyAt ?? serviceTime),
        );
        if (cooled !== t.condition) {
          tickets.push({
            ...t,
            age,
            condition: cooled,
            quality: qualityOfCondition(t.dish, cooled),
          });
          continue;
        }
      }
      tickets.push({ ...t, age });
    }

    // expiry takes aim away only from the plate that vanished; inspection
    // belongs to the held plate — it closes when no pass plate remains
    if (selectedTicketId !== null && expiredIds.has(selectedTicketId)) {
      selectedTicketId = null;
    }
    let inspectionTurn = s.inspectionTurn;
    if (inspecting && !tickets.some((x) => x.state === "pass")) {
      inspecting = false;
      inspectionTurn = 0;
    }
    if (correction && expiredIds.has(correction.ticketId)) correction = null;
    // a correction lands only if its held plate is still held
    if (correction && serviceTime >= correction.endsAt) {
      const held = tickets.find(
        (t) => t.id === correction!.ticketId && t.state === "pass",
      );
      if (held?.condition?.sauce === "split") {
        const fixed: DishCondition = { ...held.condition, sauce: "smooth" };
        held.condition = fixed;
        held.quality = qualityOfCondition(held.dish, fixed);
        held.sauce = "saved";
        const cook = s.cooks.find((c) => c.station === held.station);
        if (cook && !cook.walkedOut) {
          cook.morale = Math.min(100, cook.morale + 2);
          cook.spikes = { ...cook.spikes, reliefAt: serviceTime };
        }
        events = appendServiceEvent(events, {
          kind: "intervention",
          at: serviceTime,
          action: "whisk",
          cookName: cook?.name,
          dish: held.dish,
          ticketId: held.id,
        });
        feed = pushFeed(
          feed,
          "You gave it a moment. Thank you.",
          "good",
          cook?.name,
        );
        const beforeCorrectionOutcome = career;
        career = {
          ...rememberSauceOutcome(
            career,
            held,
            cook?.name ?? "THE KITCHEN",
            "saved",
          ),
          lastSauceHelp: {
            night: career.night,
            cookName: cook?.name ?? "THE KITCHEN",
            dish: held.dish,
          },
        };
        sauceMemory = sauceMemoryIfAccepted(
          beforeCorrectionOutcome,
          career,
          held,
          "chef",
          sauceMemory,
        );
        saveCareer(career, s.cooks);
      }
      correction = null;
    }

    // --- split sauce + table requests: validate the live ones, maybe start new ones ---
    if (sauce) {
      const st = tickets.find((t) => t.id === sauce!.ticketId);
      if (!st || st.state !== "plating")
        sauce = null; // plated, fired or binned — drama over
      else if (serviceTime + 1e-6 >= sauce.until) {
        const dimi = s.cooks.find((dd) => dd.station === st.station);
        if (
          dimi &&
          !dimi.walkedOut &&
          dimi.honored &&
          !dimi.honoredUsed &&
          dimi.station === 1
        ) {
          // DIMITRI's keepsake: already there, whisk in hand
          dimi.honoredUsed = true;
          dimi.spikes = { ...dimi.spikes, reliefAt: serviceTime };
          sauce = null;
          st.sauce = "saved";
          {
            const before = career;
            career = rememberSauceOutcome(career, st, dimi.name, "saved");
            sauceMemory = sauceMemoryIfAccepted(before, career, st, "dimitri", sauceMemory);
          }
          feed = pushFeed(
            feed,
            `${dimi.name} is already there, whisk in hand. He saw it split before it split. (keepsake spent)`,
            "good",
            dimi.name,
          );
          events = appendServiceEvent(events, {
            kind: "rescue",
            at: serviceTime,
            cookId: dimi.id,
            cookName: dimi.name,
            action: "whisk",
            dish: st.dish,
            ticketId: st.id,
          });
          sfx("whisk", { pan: STATION_PAN[st.station] ?? 0 });
          if (!takeoverDisabledByUrl())
            takeoverOfferNext = {
              cookId: dimi.id,
              cookName: dimi.name,
              kind: "whisk",
              dish: st.dish,
              at: serviceTime,
            };
        } else {
          sauce = null;
          st.sauce = "split";
          {
            const before = career;
            career = rememberSauceOutcome(
              career,
              st,
              dimi?.name ?? "THE KITCHEN",
              "split",
            );
            sauceMemory = sauceMemoryIfAccepted(before, career, st, "none", sauceMemory);
          }
          feed = pushFeed(
            feed,
            `The ${st.dish} split. It goes out broken.`,
            "bad",
          );
          sfx("hiss", { pan: STATION_PAN[st.station] ?? 0, vol: 0.6 });
        }
      }
    }
    // one interrupt at a time: sauce waits if folklore is live; unlocks N2+
    if (!sauce && !s.folklore && serviceTime > 20 && s.career.night >= 2) {
      const plating = tickets.find((t) => t.state === "plating");
      if (plating && rng() < dt / 45) {
        // first split of the run gets a 7s window — establish, then test
        sauce = {
          ticketId: plating.id,
          until: serviceTime + (career.sauceGentled ? 4 : 7),
          startedAt: serviceTime,
        };
        career = { ...career, sauceGentled: true };
        feed = pushFeed(
          feed,
          `The ${plating.dish} is splitting! WHISK it (M) or lose it.`,
          "drama",
        );
        sfx("hiss", { pan: STATION_PAN[plating.station] ?? 0, vol: 0.5 });
      }
    }
    if (request) {
      const rt = tickets.find((t) => t.id === request!.ticketId);
      if (!rt) {
        // walked, stolen or 86ed mid-craving — the room moves on
        feed = pushFeed(
          feed,
          `Table ${request!.table} never mind about the ${request!.dish}.`,
          "info",
        );
        request = null;
      } else if (rt.state === "rail" && serviceTime >= request.until) {
        // still hanging, still ordinary — they stop believing
        feed = pushFeed(
          feed,
          `Table ${request!.table} gives up on the ${request!.dish}.`,
          "info",
        );
        request = null;
      }
      // plating/pass keeps the craving pinned — FAST and EXTRA CHAR are judged at the pass
    }
    // requests unlock N5; never while sauce or folklore holds the room
    if (
      !request &&
      !sauce &&
      !s.folklore &&
      serviceTime > 30 &&
      s.career.night >= 5
    ) {
      const rail = tickets.filter((t) => t.state === "rail");
      if (rail.length > 0 && rng() < dt / 50) {
        const want = rail[Math.floor(rng() * rail.length)];
        const mod = rng() < 0.5 ? "FAST" : ("EXTRA CHAR" as const);
        request = {
          ticketId: want.id,
          table: want.table,
          dish: want.dish,
          mod,
          until: serviceTime + 35,
        };
        feed = pushFeed(
          feed,
          mod === "FAST"
            ? `Table ${want.table} wants the ${want.dish} FAST. Under 30 seconds old or they notice. (D to refuse)`
            : `Table ${want.table} wants the ${want.dish} with EXTRA CHAR. Kiss it with the sear. (D to refuse)`,
          "drama",
        );
        sfx("print", { pan: tablePan(want.table), vol: 0.6 });
      }
    }

    // --- folklore: seeded tests, 1–2 a night max — fork, glass, coat, return, flash ---
    let folklore = s.folklore;
    let folkloreDone = s.folkloreDone;
    let folkloreHospitalityQ = 0;
    let folkloreHospitalityCount = 0;
    if (folklore && serviceTime >= folklore.until) {
      // expired unanswered: fork ignored, flash correctly ignored, rest forgiven
      const outcome: FolkloreOutcome = {
        kind: "folklore",
        at: serviceTime,
        test: folklore.kind,
        result: folklore.kind === "flash" ? "allowed" : "expired",
        table: folklore.table,
      };
      events = appendServiceEvent(events, outcome);
      folkloreOutcome = outcome;
      if (folklore.kind === "fork") {
        feed = pushFeed(feed, FOLKLORE_FORK_IGNORED, "bad");
        if (folklore.table === criticTable) {
          folkloreHospitalityQ = -20;
          folkloreHospitalityCount = 1;
        }
        sfx("gasp", { pan: tablePan(folklore.table) });
      } else if (folklore.kind === "flash") {
        feed = pushFeed(
          feed,
          `Table ${folklore.table} posted. The dining room glows. Let them.`,
          "info",
        );
      }
      folklore = null;
      folkloreDone = true;
    }
    // folklore tests unlock N6; never while sauce or request holds the room
    if (
      !folklore &&
      !folkloreDone &&
      !sauce &&
      !request &&
      serviceTime > 40 &&
      serviceTime < 110 &&
      s.career.night >= 6
    ) {
      const persona = s.career.criticPersona ?? "madameV";
      if (rng() < dt / 60) {
        const table =
          criticTable >= 0 ? criticTable : 10 + Math.floor(rng() * 5);
        const kind =
          persona === "madameV"
            ? "fork"
            : persona === "gilliam"
              ? rng() < 0.5
                ? "coat"
                : "glass"
              : rng() < 0.5
                ? "flash"
                : "return";
        folklore = { kind, table, until: serviceTime + 6 };
        const warn =
          kind === "fork"
            ? FOLKLORE_FORK_WARN.replace("{T}", String(table))
            : kind === "glass"
              ? FOLKLORE_GLASS_WARN.replace("{T}", String(table))
              : kind === "coat"
                ? FOLKLORE_COAT_WARN.replace("{T}", String(table))
                : kind === "return"
                  ? FOLKLORE_RETURN_WARN.replace("{T}", String(table))
                  : FOLKLORE_FLASH_WARN.replace("{T}", String(table));
        feed = pushFeed(feed, warn, "drama");
        sfx("hush");
        setTimeout(() => sfx("gasp", { pan: tablePan(table), vol: 0.5 }), 120);
      }
    }

    // 101 rattle: wobbly table chatters past 30s — you hear the bad table before it walks
    if (s.career.night >= 7 && rng() < dt / 6) {
      const table101 = oneOhOneTable(s.career);
      const old101 = tickets.find(
        (t) => t.table === table101 && t.state === "rail" && t.age > 30,
      );
      if (old101) sfx("rattle", { pan: tablePan(table101), vol: 0.5 });
    }
    // sizzle tells truth: plating near the gold sings a little brighter
    const platingCue = tickets.find(
      (t) => t.state === "plating" && t.plateDur > 0,
    );
    if (platingCue) {
      const frac = 1 - (platingCue.plateAt - serviceTime) / platingCue.plateDur;
      if (frac > 0.55 && frac < 0.8 && rng() < dt / 1.2) {
        sfx("sear", { pan: STATION_PAN[platingCue.station] ?? 0, vol: 0.18 });
      }
    }
    // N9 graduation: second folklore — the room gets its crescendo (flash → return)
    if (
      s.career.night >= 9 &&
      folkloreDone &&
      !folklore &&
      serviceTime > 70 &&
      serviceTime < 72
    ) {
      folkloreDone = false;
    }

    const live = tickets.filter((t) => t.state !== "done").length;
    const liveCap = themedLiveCap(s.career.night);

    // --- dessert course: one-time stampede, then faster printer ---
    if (!dessertDone && serviceTime >= DESSERT_AT) {
      dessertDone = true;
      feed = pushFeed(
        feed,
        "Hands! DESSERT COURSE — fire soufflés, all day. If the inspector's out there, they're on the soufflé now.",
        "drama",
      );
      sfx("sting");
      // the stampede is a beat, not a wall: it never fills past the night's cap
      const room = Math.max(0, liveCap - live);
      for (let i = 0; i < Math.min(3, room); i++)
        tickets.push(spawnTicket(rng, criticTable, s.career.restedDish));
    }

    // --- the visiting chef's exam: one authored beat, called mid-service ---
    // The booking is not just a multiplier. Once a night the guest chef asks
    // for something only hands can answer — a round across three tables, a
    // reduction only the sauce station can save, one long table that eats
    // together, an omakase served in order. Keep it or miss it; the nod waits
    // on it. Dockets land as the rail makes room, so the call never stalls.
    const themeNow = themeForNight(s.career.night);
    if (themeNow && themePlay) {
      if (themePlay.state === "armed" && serviceTime >= themeNow.beat.at) {
        if (themePlay.beat === "reduction") {
          themePlay = {
            ...themePlay,
            state: "open",
            at: serviceTime,
            until: serviceTime + themeNow.beat.window,
          };
          feed = pushFeed(
            feed,
            `“${themeNow.beat.callNative}” ${themeNow.beat.callSub}`,
            "drama",
            themeNow.chef.name,
          );
          speakChef(themeNow.chef.voice, "call", themeNow.beat.callNative);
          sfx("hiss", { pan: STATION_PAN[1] ?? 0, vol: 0.4 });
        } else {
          const guestRoom = Math.max(
            0,
            liveCap - tickets.filter((t) => t.state !== "done").length,
          );
          // the chef calls only when the whole round fits: a wave of two is
          // not the exam they asked for, so the call waits for the rail
          if (guestRoom >= 3) {
            const tables =
              themePlay.tables.length > 0
                ? themePlay.tables
                : themePlay.beat === "wave"
                  ? shuffledTables(
                      [...new Set(s.guests.map((g) => g.table))],
                      rng,
                    )
                  : [s.guests[Math.floor(rng() * s.guests.length)]?.table ?? 10];
            const ids = [...themePlay.ids];
            const start = ids.length;
            const end = start + Math.min(3 - start, guestRoom);
            for (let i = start; i < end; i++) {
              const t = beatTicket(
                tables[i % tables.length],
                themeNow.signature[i] ?? DISHES[i % DISHES.length].name,
                i,
                themePlay.beat === "course" ? i + 1 : undefined,
              );
              ids.push(t.id);
              tickets.push(t);
            }
            const opened = themePlay.at >= 0;
            themePlay = {
              ...themePlay,
              state: "open",
              at: opened ? themePlay.at : serviceTime,
              until: opened
                ? themePlay.until
                : serviceTime + themeNow.beat.window,
              ids,
              tables,
            };
            if (!opened) {
              feed = pushFeed(
                feed,
                `“${themeNow.beat.callNative}” ${themeNow.beat.callSub}`,
                "drama",
                themeNow.chef.name,
              );
              speakChef(themeNow.chef.voice, "call", themeNow.beat.callNative);
              sfx("bell");
            }
          }
        }
      }
      // judge the exam while it is open: served, missed, or expired. Done
      // dockets are pruned from the rails each tick, so the verdict reads the
      // exam's own receipts and treats an id that is neither served nor still
      // in play as binned.
      if (themePlay.state === "open") {
        const tp = themePlay;
        const servedIds = new Set(tp.served.map((r) => r.id));
        const liveIds = new Set(tickets.map((t) => t.id));
        const dead = tp.ids.some((id) => !servedIds.has(id) && !liveIds.has(id));
        let verdict: "kept" | "lost" | null = null;
        if (tp.beat === "reduction") {
          // only the clock can lose a reduction nobody walked over to save
        } else if (dead) {
          verdict = "lost";
        } else if (tp.ids.length > 0 && tp.served.length === tp.ids.length) {
          if (tp.beat === "table") {
            const times = tp.served.map((r) => r.at).sort((a, b) => a - b);
            verdict = times[times.length - 1] - times[0] <= 20 ? "kept" : "lost";
          } else if (tp.beat === "course") {
            const order = [...tp.served]
              .sort((a, b) => a.at - b.at)
              .map((r) => r.course ?? 0)
              .join(",");
            verdict = order === "1,2,3" ? "kept" : "lost";
          } else {
            verdict = "kept";
          }
        }
        if (!verdict && serviceTime >= tp.until) verdict = "lost";
        if (verdict) {
          themePlay = { ...tp, state: verdict, resolvedAt: serviceTime };
          const kept = verdict === "kept";
          feed = pushFeed(
            feed,
            `“${kept ? themeNow.beat.keptNative : themeNow.beat.lostNative}” ${kept ? themeNow.beat.keptSub : themeNow.beat.lostSub}`,
            kept ? "good" : "bad",
            themeNow.chef.name,
          );
          speakChef(
            themeNow.chef.voice,
            kept ? "kept" : "lost",
            kept ? themeNow.beat.keptNative : themeNow.beat.lostNative,
          );
          ego = Math.max(0, ego + (kept ? 5 : -5));
          sfx(kept ? "applause" : "gasp", { vol: 0.55 });
        }
      }
    }

    // --- new tickets --- (recount: the dessert beat may just have filled the room)
    const liveNow = tickets.filter((t) => t.state !== "done").length;
    if (nextTicketIn <= 0 && liveNow < liveCap) {
      const t = spawnTicket(rng, criticTable, s.career.restedDish);
      tickets.push(t);
      // the printer lives at the right of the pass — hear it land there
      sfx("print", { pan: 0.25 + rng() * 0.25 });
      if (t.table === criticTable && !criticAnnounced) {
        criticAnnounced = true;
        feed = pushFeed(
          feed,
          "The inspector ordered the Wellington. Of course.",
          "drama",
        );
      }
      const floor = dessertDone ? 1.8 : s.career.night === 1 ? 3.5 : 2.5;
      // night 1 teaches: the printer runs slower and never reaches full speed
      const pace =
        s.career.night === 1 ? 10.5 - serviceTime / 30 : 7.5 - serviceTime / 25;
      // the room reads the pass: after a walkout the printer gives you room to
      // recover, and when you're flying it leans in. Never in the finale —
      // the last forty seconds are authored and stay honest.
      const finale = serviceTime > SERVICE_LEN - 40;
      const throttle = finale
        ? 1
        : serviceTime < drownTil
          ? 1.4
          : streak >= 6
            ? 0.9
            : 1;
      nextTicketIn =
        Math.max(floor, pace) * s.spawnMul * (0.8 + rng() * 0.5) * throttle;
    } else if (nextTicketIn <= 0 && liveNow >= liveCap && !stallAnnounced) {
      // the hold is the wall, and a full rail used to be the same silence as a
      // quiet night. Say it once — the printer's lamp keeps saying it after.
      stallAnnounced = true;
      feed = pushFeed(
        feed,
        `The printer catches — ${liveCap} dockets on the rail and nowhere to put another. Clear one.`,
        "drama",
        "THE PASS",
      );
      sfx("rattle", { pan: 0.42, vol: 0.4 });
    }

    // --- last orders: the room says the night has a shape, once ---
    if (s.serviceTime < SERVICE_LEN - 30 && serviceTime >= SERVICE_LEN - 30) {
      feed = pushFeed(
        feed,
        "LAST ORDERS — thirty seconds, then the doors close and the receipts print.",
        "info",
      );
      sfx("bell");
    }

    // --- pacing floor: a no-empty guard, not a busyness generator. Only
    // rail + plating count as work-bearing — ready/pass plates are already
    // cooked and idle. The opening early-returns above (inviolate); the
    // finale (last 40 s) stays authored. It spawns pending tickets only —
    // calling them is still the player's verb.
    //
    // It eases in rather than switching on. Coming out of the authored
    // opening, the room went from two plates you are taught to press, to the
    // floor's 1.2 s cadence, in one beat — which is exactly the whiplash
    // players reported: nothing to do, then drowning. The floor now narrows
    // from 7 s to 1.2 s across the first half minute of the night, so the ramp
    // is a slope and not a step. ---
    if (serviceTime <= SERVICE_LEN - 40) {
      const workBearing = tickets.filter(
        (t) => t.state === "rail" || t.state === "plating",
      ).length;
      const warm = Math.min(1, Math.max(0, (serviceTime - 5) / 25));
      const floorGap = 1.2 + (1 - warm) * 5.8;
      if (workBearing < 2) nextTicketIn = Math.min(nextTicketIn, floorGap);
    }

    // --- BEEFCAKES does something unforgivable — and this time he sends a body ---
    const rivalTimes =
      s.career.mutator === "double_runners"
        ? [30, 50, 70, 90, 110, 128]
        : s.career.beefcakesWar
          ? [35, 55, 75, 95, 118]
          : [35, 75, 118];
    let rivalAt = s.rivalAt;
    let rivalWarned = s.rivalWarned;
    let lastSteal = s.lastSteal;
    const willSteal =
      !s.career.beefcakesTruce &&
      (rivalIdx === 1 ||
        (rivalIdx === 2 && s.career.aggro > 0) ||
        !!s.career.beefcakesWar);
    // six seconds out, the runner stretches by your bins. You were warned.
    // SHOO him (H) before he reaches the rail — it costs you a second. Waits if folklore holds the room.
    // the first runner of the run stretches a little longer — 10s out, then 6s
    const warnGap = rivalIdx === 0 && !career.runnerGentled ? 10 : 6;
    if (
      rivalWarned < rivalIdx &&
      rivalIdx < rivalTimes.length &&
      serviceTime >= rivalTimes[rivalIdx] - warnGap &&
      !folklore
    ) {
      rivalWarned = rivalIdx;
      if (rivalIdx === 0) career = { ...career, runnerGentled: true };
      runner = {
        at: rivalTimes[rivalIdx],
        steal: willSteal,
        shooed: false,
        fled: false,
      };
      feed = pushFeed(feed, pick(rng, BEEFCAKES_WARN), "drama", "BEEFCAKES");
      sfx("gasp", { pan: 0.8, vol: 0.6 });
    }
    if (rivalIdx < rivalTimes.length && serviceTime >= rivalTimes[rivalIdx]) {
      rivalAt = serviceTime;
      if (willSteal && !runner?.shooed) {
        const railNow = tickets.filter((t) => t.state === "rail");
        const victim = railNow[0];
        if (victim) {
          victim.state = "done";
          const slot = Math.min(5, railNow.indexOf(victim));
          lastSteal = {
            table: victim.table,
            dish: victim.dish,
            slot,
            at: serviceTime,
          };
          feed = pushFeed(
            feed,
            pick(rng, BEEFCAKES_STEAL_LINES)
              .replace("{T}", String(victim.table))
              .replace("{D}", victim.dish),
            "drama",
            "BEEFCAKES",
          );
          sfx("rip", { pan: 0.8 });
        } else {
          feed = pushFeed(
            feed,
            pick(rng, s.career.beefcakesTruce ? TRUCE_LINES : RIVAL_LINES),
            "drama",
            "BEEFCAKES",
          );
        }
      } else if (willSteal) {
        // shooed: he points at you from the door instead
        feed = pushFeed(
          feed,
          "BEEFCAKES points at you from the door. Noted. The ticket stays.",
          "good",
          "BEEFCAKES",
        );
        sfx("gasp", { pan: 0.8, vol: 0.5 });
      } else {
        feed = pushFeed(
          feed,
          pick(rng, s.career.beefcakesTruce ? TRUCE_LINES : RIVAL_LINES),
          "drama",
          "BEEFCAKES",
        );
        // he remembers the market: outbid him in the morning and the noon post is about you
        if (s.career.outbidBeefcakes && rng() < 0.5) {
          feed = pushFeed(
            feed,
            pick(rng, OUTBID_BEEFCAKES),
            "drama",
            "BEEFCAKES",
          );
        }
      }
      if (runner) runner = { ...runner, fled: true };
      rivalIdx += 1;
    }
    if (runner && serviceTime > runner.at + 4) runner = null; // gone — scored or scattered

    // --- cooks: overload → fires, morale decay under load, walkouts ---
    // a fire is evidence the moment it ignites — smothering it doesn't un-burn the night
    let fireIgnited = false;
    const cooks = s.cooks.map((c) => {
      if (c.walkedOut) return c;
      // a docket still waiting on the rail is pressure, not drowning: the
      // station is only on the hook once the plate is actually on it. Counting
      // rail tickets here made night 2 kill a brigade that night 1 had taught
      // to queue — the same play, a different verdict, no rule the player saw.
      let load = 0;
      for (const t of tickets) {
        if (t.station !== c.station || t.state === "done") continue;
        load += t.state === "plating" || t.state === "ready" || t.state === "pass" ? 1 : 0.5;
      }
      // drowning stations ignite — 3+ live tickets for 8s and the grease goes up.
      // at 5s the fat starts smoking: one warning hiss, then no more excuses.
      // at the sinks you're an extra pair of hands on the wash — overload accrues half as fast
      let overloadT =
        load >= 3
          ? c.overloadT + dt * (s.stance === "sinks" ? 0.5 : 1)
          : Math.max(0, c.overloadT - 2 * dt);
      let smoked = c.smoked;
      if (!c.burning && !smoked && overloadT > 5) {
        smoked = true;
        feed = pushFeed(
          feed,
          SMOKE_WARN.replace("{N}", c.name),
          "drama",
          c.name,
        );
        sfx("hiss", { pan: STATION_PAN[c.station] ?? 0 });
      }
      let burning = c.burning;
      let spikes = c.spikes;
      if (!burning && overloadT > 8) {
        burning = true;
        fireIgnited = true;
        overloadT = 0;
        spikes = { ...spikes, panicAt: serviceTime };
        feed = pushFeed(
          feed,
          `FLAMBÉ NOBODY ORDERED — ${c.name}'s station is ON FIRE. Click it. Smother it.`,
          "drama",
          c.name,
        );
        sfx("sting");
        // smoke in the doorway: a fire drags the chef home from the room —
        // the sauce and sinks stances already face the flames
        if (s.stance === "room") {
          stance = "pass";
          feed = pushFeed(
            feed,
            "Smoke — back to the pass.",
            "drama",
            "THE PASS",
          );
        }
      }
      // idle stations recover; loaded stations drain — drowning is what kills.
      // trauma from past walkouts makes them fragile forever; fire is worse.
      // night 1 forgives: the brigade is learning your rhythm with you
      const drain =
        load === 0
          ? -1.4
          : (0.22 + load * 0.15) *
            (1 + c.trauma * 0.35) *
            (s.career.night === 1 ? 0.7 : 1);
      const morale = Math.min(
        100,
        Math.max(0, c.morale - dt * drain * (burning ? 2 : 1)),
      );
      // the body is the gauge: one derived mood feeds HUD, glyph, pose and barks
      const working = tickets.some(
        (t) => t.station === c.station && t.state === "plating",
      );
      const mood = deriveMood(
        {
          morale,
          overloadT,
          grudge: c.grudge,
          burning,
          trauma: c.trauma,
          walkedOut: false,
          working,
        },
        spikeStrengths(spikes, serviceTime),
      );
      if (morale <= WALKOUT_AT) {
        if (c.station === 2 && c.honored && !c.honoredUsed) {
          // ANWAR's keepsake: looks at the door, looks at the soufflé, stays
          feed = pushFeed(
            feed,
            `${c.name} looks at the door, looks at the soufflé, stays. For you. (keepsake spent)`,
            "good",
            c.name,
          );
          events = appendServiceEvent(events, {
            kind: "rescue",
            at: serviceTime,
            cookId: c.id,
            cookName: c.name,
            action: "stay",
          });
          sfx("bell");
          if (!takeoverDisabledByUrl())
            takeoverOfferNext = {
              cookId: c.id,
              cookName: c.name,
              kind: "stay",
              dish: "",
              at: serviceTime,
            };
          return {
            ...c,
            morale: 15,
            overloadT,
            burning,
            smoked,
            spikes: { ...spikes, reliefAt: serviceTime },
            mood,
            honoredUsed: true,
          };
        }
        feed = pushFeed(
          feed,
          `${c.name} throws their apron. WALKOUT.`,
          "drama",
          c.name,
        );
        events = appendServiceEvent(events, {
          kind: "walkout",
          at: serviceTime,
          cookId: c.id,
          cookName: c.name,
        });
        sfx("sting");
        const egoBeforeWalk = ego;
        ego += 4; // the room watches
        feed = tiered(feed, egoBeforeWalk, ego);
        return {
          ...c,
          morale,
          overloadT,
          burning,
          spikes,
          walkedOut: true,
          walkoutAt: serviceTime,
        };
      }
      return { ...c, morale, overloadT, burning, smoked, spikes, mood };
    });
    // a walked-out cook's half-done work goes back on the rail — the chef can
    // call it explicitly, but no ghost finishes it. Ready plates stay ready.
    for (const t of tickets) {
      if (t.state === "plating" && !t.byChef && cooks[t.station]?.walkedOut) {
        t.state = "rail";
        t.plateAt = 0;
        t.plateDur = 0;
        t.sear = null;
        t.condition = undefined;
        feed = pushFeed(
          feed,
          `${cooks[t.station].name} is gone — the ${t.dish} goes back on the rail.`,
          "info",
        );
      }
    }

    // --- ambient bark: general rage, a station-directed insult, or a
    // personal one — cooks with grudges get barked AT, specifically ---
    // fatigue and flight read straight off morale — no new meters, just names for the states.
    // reads the post-tick cooks so mood, morale and walkouts are this frame's truth
    const liveBrigade = cooks.filter((c) => !c.walkedOut);
    const weakest = liveBrigade.length
      ? liveBrigade.reduce((a, b) => (a.morale < b.morale ? a : b))
      : undefined;
    if (flying && !flyingAnnounced) {
      flyingAnnounced = true;
      feed = pushFeed(
        feed,
        "THE BRIGADE IS FLYING — favourites land harder (+2). Don't mention it. You'll jinx it.",
        "good",
      );
    }
    if (serviceTime >= barkAt) {
      const evidence = evidenceBark({
        cooks: cooks.map((c) => ({
          name: c.name,
          station: c.station,
          burning: c.burning,
          overloadT: c.overloadT,
          morale: c.morale,
        })),
        sauceActive: !!sauce,
        runnerActive: !!runner && !runner.fled,
        criticTell: s.guests.some((g) => g.isCritic && g.tellKind),
      });
      if (evidence) {
        feed = pushFeed(feed, evidence.text, "drama", evidence.who);
        speakBaked(evidence.text);
        barkAt = serviceTime + 16 + rng() * 14;
      } else {
        const target = liveBrigade.find((c) => rng() < 0.4);
        const grudged = target?.grudge && rng() < 0.5;
        let bark: string;
        let who: string | undefined;
        if (target && grudged) {
          bark = pick(rng, GRUDGE_BARKS[target.station]).replace(
            "{N}",
            target.name,
          );
          who = target.name;
        } else if (weakest && weakest.morale < 25 && rng() < 0.6) {
          bark = pick(rng, FATIGUE_BARKS[Math.min(2, weakest.station)]).replace(
            "{N}",
            weakest.name,
          );
          who = weakest.name;
        } else if (
          target &&
          (target.mood === "ANGRY" || target.mood === "EDGE") &&
          rng() < 0.7
        ) {
          // the room talks in the mood: a furious cook gets barked AT,
          // a rattled one hears the fatigue pool — no new banks needed
          bark = pick(
            rng,
            target.mood === "ANGRY"
              ? GRUDGE_BARKS[target.station]
              : FATIGUE_BARKS[Math.min(2, target.station)],
          ).replace("{N}", target.name);
          who = target.name;
        } else if (flying && rng() < 0.6) {
          const f = liveBrigade[Math.floor(rng() * liveBrigade.length)];
          bark = pick(rng, FLYING_BARKS[Math.min(2, f.station)]).replace(
            "{N}",
            f.name,
          );
          who = f.name;
        } else if (target) {
          bark = pick(rng, STATION_BARKS[target.station]).replace(
            "{N}",
            target.name,
          );
          who = target.name;
        } else {
          bark = pick(rng, CHEF_BARKS);
          who = "THE PASS";
        }
        feed = pushFeed(feed, bark, "drama", who);
        speakBaked(bark);
        barkAt = serviceTime + 16 + rng() * 14;
      }
    }

    // --- service chatter: the room's own voice between the pass's barks.
    // Exchanges bake the call and its answer as one take, so an ambient call
    // carries its reply on the model's beat. The brigade answers a player's
    // fire call a beat late, quieter than the chorus — off the same clock the
    // station used to call it back. Voice-only: none of this reaches the feed.
    if (chatterAnswerAt > 0 && serviceTime >= chatterAnswerAt) {
      // chorus take indices that answer a call: Heard (2), On it (3), Yes (0)
      speakChatterAnswer([2, 3, 0][Math.floor(rng() * 3)]);
      chatterAnswerAt = 0;
    }
    if (serviceTime >= chatterAt) {
      if (weakest && weakest.morale < 35 && rng() < 0.6) {
        speakChatter(pick(rng, CHATTER_GRUMBLES));
      } else if (flying && rng() < 0.5) {
        speakChatter(pick(rng, CHATTER_PRAISE));
      } else if (rng() < 0.35) {
        // the room thinking in its mother tongue — same channel, same rules
        speakChatter(pick(rng, NATIVE_ROOM));
      } else {
        speakChatter(pick(rng, CHATTER_EXCHANGES));
      }
      chatterAt = serviceTime + 22 + rng() * 16;
    }

    // --- the dining room tells on itself: critic escalates, press flashes,
    // the couple fights, the regulars nod through it ---
    // cam counterplay: on the Kid's night a wired cam gets noticed — they perform for it
    const personaTick =
      s.career.criticPersona ??
      (s.career.night >= 9
        ? "kid"
        : s.career.night >= 6
          ? "madameV"
          : "gilliam");
    const kidPerforming = !!s.career.criticCam && personaTick === "kid";
    const camGilliam = !!s.career.criticCam && personaTick === "gilliam";
    const camMadame = !!s.career.criticCam && personaTick === "madameV";
    let kidNoticed = s.kidNoticed;
    let madameNodded = s.madameNodded;
    const guests = s.guests.map((g) => {
      const tickClock = g.tellClock - dt;
      if (tickClock <= 0) {
        const tells = g.tells + 1;
        const pan = tablePan(g.table);
        let line: string | null = null;
        let kind: FeedItem["kind"] = "info";
        let who: string | undefined;
        let tellKind: TellKind | null = null;
        if (g.kind === "critic") {
          const tell = criticTell(personaTick, tells, g.table);
          line = tell.text;
          tellKind = tell.kind;
          kind = "drama";
          events = appendServiceEvent(events, {
            kind: "critic-tell",
            at: serviceTime,
            table: g.table,
            tell: tell.kind,
          });
          if (tell.kind === "phone") {
            sfx("flash", { pan });
            if (kidPerforming) {
              ego -= 2; // every flash tags the pass
              if (!kidNoticed) {
                kidNoticed = true;
                feed = pushFeed(
                  feed,
                  "THE KID found your red eye. They're performing for it now — flashes twice as fast, every photo tags the pass (−2 ego).",
                  "drama",
                );
              }
            }
          } else {
            sfx("hush", { pan });
          }
          if (camMadame && !madameNodded) {
            madameNodded = true;
            ego += 4;
            feed = pushFeed(feed, MADAME_CAM_NOD, "good");
          }
        } else if (g.kind === "press") {
          line = pick(rng, PRESS_TELLS).replace("{T}", String(g.table));
          tellKind = "phone";
          kind = "drama";
          who = "THE PRESS";
          sfx("flash", { pan, vol: 0.6 });
        } else if (g.kind === "couple") {
          line = pick(rng, COUPLE_FIGHT).replace("{T}", String(g.table));
        } else if (g.kind === "regulars" && tells === 1) {
          line = pick(rng, REGULARS_KIND);
          who = "THE REGULARS";
        } else if (g.kind === "walkin") {
          line = `Table ${g.table} is taking photos.`;
          tellKind = "phone";
        }
        // tell-volume governor: in the last 40s only the critic, the press, and first-kindness get lines
        const finale = serviceTime > SERVICE_LEN - 40;
        const keep =
          g.kind === "critic" ||
          g.kind === "press" ||
          (g.kind === "regulars" && tells === 1);
        if (line && !s.criticFlagged && (!finale || keep))
          feed = pushFeed(feed, line, kind, who);
        const next =
          g.kind === "critic"
            ? (9 + rng() * 7) * (kidPerforming ? 0.55 : camGilliam ? 1.6 : 1)
            : g.kind === "press"
              ? 24 + rng() * 18
              : g.kind === "couple"
                ? 30 + rng() * 30
                : g.kind === "regulars"
                  ? 70 + rng() * 40
                  : 60 + rng() * 50;
        return {
          ...g,
          tells,
          tellAt: serviceTime,
          tellKind,
          tellClock: next * s.tellMul,
        };
      }
      return { ...g, tellClock: tickClock };
    });

    // --- night ends ---
    // an empty brigade is not a night that ended — it is a save that lost its
    // people. Never confuse the two: `every` on [] is true, which would end
    // every resumed night at the review card with nothing served.
    const allOut = s.cooks.length > 0 && cooks.every((c) => c.walkedOut);
    if (serviceTime >= SERVICE_LEN || allOut) {
      const persona = s.career.criticPersona ?? "madameV";
      const avgQuality = served > 0 ? qualitySum / served : 0;
      const avgHospitality =
        s.hospitalityCount > 0 ? s.hospitalitySum / s.hospitalityCount : 0;
      const spotted = s.criticSpotted;
      const walkouts = cooks.filter((c) => c.walkedOut).length;
      if (s.career.night === 7 && oneOhOneTable(s.career) >= 0) {
        const seating = s.career.seating101 ?? "regulars";
        career = {
          ...career,
          table101Memory: {
            night: 7,
            seating,
            turns: s.table101Turns,
            moved: s.moved101,
            featuredDish: s.career.featuredDish ?? null,
          },
        };
        const anwar = cooks.find(
          (cook) => cook.name === "ANWAR" && !cook.walkedOut,
        );
        if (
          anwar &&
          s.career.featuredDish === "Soufflé (weeping)" &&
          s.table101Turns >= 2
        ) {
          anwar.morale = Math.min(100, anwar.morale + 10);
          if (!anwar.honored) {
            anwar.honored = true;
            feed = pushFeed(
              feed,
              "Two turns, one soufflé. ANWAR hears his name in the room and stays for the applause.",
              "good",
              "ANWAR",
            );
          }
        }
      }
      if (s.career.night === 9) {
        const recipe = currentWellingtonRecipe(s.career.recipeHistory);
        const honored = cooks
          .filter((cook) => cook.honored && !cook.walkedOut)
          .map((cook) => cook.name);
        const losses = [
          ...new Set([
            ...(s.career.departedCooks ?? []),
            ...cooks.filter((cook) => cook.walkedOut).map((cook) => cook.name),
          ]),
        ];
        feed = pushFeed(
          feed,
          `Last service: ${recipe ? `${recipe.contributor}'s ${WELLINGTON_FINISHES[recipe.finish].name.toLowerCase()} Wellington` : "the house standard"}; ` +
            `${honored.length ? `${honored.join(", ")} honoured` : "no new names honoured"}; ` +
            `${losses.length ? `${losses.join(", ")} gone` : "the original brigade still standing"}; ` +
            `${s.career.regularsPermanent || (s.career.vow === "house" && s.table101Turns >= 2) ? "MARA & JUNE permanent" : "the regulars still visiting"}.`,
          "drama",
        );
      }
      const score = scoreService({
        served,
        avgQuality,
        avgHospitality,
        misses,
        complaints,
        walkouts,
      });
      const { stars } = score;
      const silent = s.screams === 0 && served >= 8;
      // the visiting chef judges the night on their own terms, not the house's
      const theme = themeForNight(s.career.night);
      let themeLine: string | undefined;
      let chefNod = false;
      let chefVerdict: { voice: string; phase: "nod" | "miss"; text: string } | null =
        null;
      if (theme) {
        chefNod = earnsNod(theme, {
          stars,
          served,
          misses,
          complaints,
          walkouts,
          sentBack: s.sentBack,
          avgQuality,
          beatKept: themePlay?.state === "kept",
        });
        const native = chefNod ? theme.chef.nodNative : theme.chef.missNative;
        const gloss = chefNod ? theme.chef.nodSub : theme.chef.missSub;
        themeLine = `${theme.chef.name} — “${native}” ${gloss}`;
        chefVerdict = {
          voice: theme.chef.voice,
          phase: chefNod ? "nod" : "miss",
          text: native,
        };
        const decorBefore = career.decor ?? [];
        const freshDecor = !decorBefore.includes(theme.id);
        career = {
          ...career,
          seasonLog: [
            ...(career.seasonLog ?? []),
            { night: s.career.night, cuisine: theme.id, stars, nod: chefNod },
          ],
          decor: freshDecor ? [...decorBefore, theme.id] : career.decor,
        };
        feed = pushFeed(
          feed,
          themeLine,
          chefNod ? "good" : "info",
          theme.chef.name,
        );
        if (freshDecor)
          feed = pushFeed(
            feed,
            `A regular clocks the ${theme.decor.label.toLowerCase()}. “It's starting to look like somewhere.”`,
            "info",
            "A REGULAR",
          );
      }
      // --- call the board: the wager resolves ---
      let betLine: string | undefined;
      let betCash = 0;
      const bet = s.career.bet;
      if (bet) {
        const label = BOARD[bet.kind].label;
        const wonBoard =
          bet.kind === "covers"
            ? served >= 8
            : bet.kind === "walks"
              ? misses === 0
              : spotted;
        if (wonBoard) {
          if (bet.kind === "spot") {
            ego += BOARD.spot.pays;
            betLine = `Called the board (${label}) — PAID +${BOARD.spot.pays} ego.`;
          } else {
            betCash = BOARD[bet.kind].pays;
            betLine = `Called the board (${label}) — PAID £${betCash}.`;
          }
          feed = pushFeed(feed, betLine, "good");
        } else {
          betLine = `Called the board (${label}) — the house wins.`;
          feed = pushFeed(feed, betLine, "bad");
        }
      }
      // vow judged first, before the story is told
      let vowLine: string | undefined;
      const vow = s.career.vow;
      if (vow === "star" && spotted && misses === 0) {
        vowLine =
          "STAR VOW HELD: no walks, inspector clocked. The house sings your name. +15 ego tomorrow.";
      } else if (vow === "star")
        vowLine =
          "STAR VOW BROKEN: the guide writes 'ambition without control.'";
      else if (vow === "house")
        vowLine =
          s.table101Turns >= 2
            ? "HOUSE VOW HELD: 101 turned twice. The regulars are permanent."
            : "HOUSE VOW BROKEN: 101 wobbled away.";
      else if (vow === "brigade")
        vowLine =
          walkouts === 0
            ? "BRIGADE VOW HELD: nobody walked. Trauma −1 all."
            : "BRIGADE VOW BROKEN: aprons on the tiles.";
      // the side order resolves where the bets do: same card, same voice
      let sideLine: string | undefined;
      const side = resolveSideOrder(s.career.night, {
        walkouts,
        sauceOutcomeSaved:
          s.career.lastSauceOutcome?.night === s.career.night &&
          s.career.lastSauceOutcome.result === "saved",
        goldenServed: !!s.sideFlags.golden,
        requestFastLanded: !!s.sideFlags.fast,
        runnerShooed: !!s.sideFlags.shoo,
        anyBurned: !!s.sideFlags.fire || cooks.some((c) => c.burning),
        moved101: s.moved101,
        table101Turns: s.table101Turns,
        comped: s.comped,
        served,
        screams: s.screams,
      });
      if (side) {
        ego += side.order.pay;
        sideLine = side.line;
        feed = pushFeed(feed, sideLine, "good", "THE PASS");
      }
      let creditedGoals = [...s.creditedGoals];
      if (side)
        creditedGoals = creditGoal(creditedGoals, `side:${side.order.id}`).credited;
      if (vow && vowLine?.includes("HELD"))
        creditedGoals = creditGoal(creditedGoals, `vow:${vow}`).credited;
      // the accounts answer the question the review can't fudge: does the residency end here?
      const v2 = VENUES[s.career.venue];
      const lastNight2 = s.career.night + 1 > MAX_NIGHTS;
      const acc = nightAccounts({
        covers: served,
        price: v2.price,
        walkedOut: walkouts,
        cooks: s.cooks.length,
        smashed: s.smashed,
        betCash,
        cash: s.career.cash,
        debtTake: lastNight2 ? (s.career.debt ?? 0) : 0,
      });
      const isFinalNight = s.career.night >= MAX_NIGHTS || acc.nextCash < -60;
      const criticQ = s.criticQ;
      const criticHospitalityQ = s.criticHospitalityQ + folkloreHospitalityQ;
      const criticHospitalityCount =
        s.criticHospitalityCount + folkloreHospitalityCount;
      const story = buildServiceStory({
        night: s.career.night,
        stars,
        served,
        sentBack: s.sentBack,
        screams: s.screams,
        smashed: s.smashed,
        misses,
        complaints,
        walkoutNames: cooks.filter((k) => k.walkedOut).map((k) => k.name),
        spotted,
        criticServed: s.criticServed,
        criticAvg: s.criticServed > 0 ? criticQ / s.criticServed : -1,
        criticAvgHospitality:
          criticHospitalityCount > 0
            ? criticHospitalityQ / criticHospitalityCount
            : -1,
        avgQuality,
        avgHospitality,
        events,
        folkloreOutcome,
        persona,
        isFinalNight,
        arcade: s.arcade,
        gotAway,
        tasted: s.tasteTally,
      });
      const review: Review = {
        stars,
        quote: story.incident,
        covers: served,
        avgQuality,
        avgHospitality,
        foodStars: score.foodStars,
        hospitalityStars: score.hospitalityStars,
        brigadeStars: score.brigadeStars,
        penalties: score.penalties,
        complaints,
        misses,
        walkouts,
        smashed: s.smashed,
        spotted,
        ego,
        bestStreak,
        criticVerdict: story.criticVerdict,
        silent,
        incident: story.incident,
        consequence: story.consequence,
        sentBack: s.sentBack,
        screams: s.screams,
        betLine,
        betCash,
        sideLine,
        vowLine,
        folkloreLine: story.folkloreLine,
        cover: story.cover,
        headline: story.headline,
        themeLine,
        chefNod: theme ? chefNod : undefined,
        tasted: s.tasteTally,
      };
      sfx("review");
      const readReview = () =>
        speakReview(
          stars,
          reviewNarration(review),
          petraCoachingNote({
            stars: review.stars,
            walkouts: review.walkouts,
            misses: review.misses,
            smashed: review.smashed,
            served: review.covers,
          }),
        );
      // the visiting chef delivers the verdict, then the critic reads the
      // night — the take's own end is the handoff
      if (chefVerdict)
        speakChefThen(
          chefVerdict.voice,
          chefVerdict.phase,
          chefVerdict.text,
          readReview,
        );
      else readReview();
      // a good review is a room event, not a scoreboard change: the verdict
      // lands, then the tables answer it
      if (stars >= 4) {
        setTimeout(() => sfx("applause", { vol: 0.85 }), 700);
        setTimeout(() => speakChatter(BRAVO_TAKE), 1180);
        feed = pushFeed(
          feed,
          stars >= 5
            ? "The room hears five. Someone starts clapping; the whole street joins."
            : "The room hears four. Forks pause, then the applause — the loud kind.",
          "drama",
        );
      }
      set({
        phase: "review",
        tickets,
        cooks,
        guests,
        feed,
        delivery: advanceDelivery(s.delivery, serviceTime),
        lastSauceCue: null,
        sauceMemory,
        serviceTime,
        sideFlags: fireIgnited ? { ...s.sideFlags, fire: true } : s.sideFlags,
        creditedGoals,
        // the whole tick's worth of state commits with the review — the morning
        // after must read the same night the reviewer just saw
        ego,
        complaints,
        misses,
        served,
        qualitySum,
        hospitalitySum: s.hospitalitySum,
        hospitalityCount: s.hospitalityCount,
        streak,
        bestStreak,
        dessertDone,
        career,
        nextTicketIn,
        stallAnnounced,
        barkAt,
        chatterAt,
        chatterAnswerAt,
        rivalIdx,
        rivalAt,
        rivalWarned,
        lastSteal,
        criticAnnounced,
        sauce,
        themePlay,
        request,
        runner,
        folklore,
        folkloreDone,
        criticQ,
        criticHospitalityQ,
        criticHospitalityCount,
        kidNoticed,
        madameNodded,
        flyingAnnounced,
        events,
        folkloreOutcome,
        gotAway,
        review,
        takeoverOffer: null,
        // night ends: incomplete corrections die quietly — no invented success
        correction: null,
        inspecting: false,
        selectedTicketId: null,
        // the body comes home — nobody starts the review at the sinks
        stance: "pass",
      });
      // platform: nightly boards, achievements, events — fire and forget
      trackEvent("night_completed", {
        level: String(s.career.night),
        score: stars,
        ...(theme ? { cuisine: theme.id, nod: chefNod ? 1 : 0 } : {}),
      });
      submitBoard("service_stars", stars, String(s.career.night));
      submitBoard("streaks", bestStreak);
      // the habit: a finished service a day keeps the day streak. Its own key,
      // so the arcade still writes no career; one missed day freezes it
      const beforeDays = loadDayRecord();
      const days = recordDayPlayed(beforeDays, dayKeyFor());
      saveDayRecord(days);
      set({ dayStreak: days.streak, dayPlaque: days.plaque });
      if (!beforeDays?.plaque && days.plaque)
        set({
          feed: pushFeed(
            get().feed,
            "Seven days at the pass. The plaque goes up over the door — it stays.",
            "drama",
          ),
        });
      if (s.arcade && s.dailyKey) {
        // the daily board: one level per UTC day, so today's runs compare
        submitBoard("daily_stars", stars, s.dailyKey);
      }
      if (theme) {
        // one run per guest chef: the cuisine tag keeps a separate best on the
        // themed board, and the season-tour career board adds the accepted runs
        submitBoard("themed_stars", stars, undefined, {
          tags: { cuisine: theme.id },
          stats: { nods: chefNod ? 1 : 0 },
        });
        unlockAch("tourist");
        if (chefNod) unlockAch("nod_of_the_pass");
        if (theme.id === "spanish" && served >= 12 && misses === 0)
          unlockAch("one_bite_each");
        if (
          new Set((career.seasonLog ?? []).map((e) => e.cuisine)).size >= 4
        )
          unlockAch("seasoned_traveller");
      }
      if (silent) unlockAch("silent_service");
      if (s.trilogyTonight) unlockAch("wellington_trilogy");
      return;
    }

    // --- the critic's exit: fed and spotted, they leave head high; unspotted, they slip away at 120 ---
    let criticLeft = s.criticLeft;
    if (!criticLeft) {
      const cg = guests.find((g) => g.isCritic);
      if (
        s.criticSpotted &&
        s.criticServed > 0 &&
        serviceTime - s.criticServeAt > 25
      ) {
        criticLeft = true;
        if (cg) cg.tellClock = 1e9;
        feed = pushFeed(
          feed,
          `Table ${criticTable} pays and leaves. The inspector has finished their visit.`,
          "drama",
        );
        sfx("bell", { pan: tablePan(criticTable) });
      } else if (!s.criticSpotted && serviceTime >= 120) {
        criticLeft = true;
        if (cg) cg.tellClock = 1e9;
        feed = pushFeed(
          feed,
          `Table ${criticTable} slips out, coat on. The inspector is gone.`,
          "bad",
        );
        sfx("gasp", { pan: tablePan(criticTable) });
      }
    }

    // retain the resolved sauce cue across its ticket's removal (LP2) —
    // live-only: the selector reports what is actually on the pan, the store
    // keeps the stamp for its real hold, and a fresh plating job at the
    // sauce station never sits under another job's old cue
    const cueNow = selectSauceCue({
      sauce,
      tickets,
      serviceTime,
      night: career.night,
      regularsTable: guests.find((g) => g.kind === "regulars")?.table ?? -1,
      lastCue: null,
      station: 1,
    });
    const cueAge = serviceTime - (s.lastSauceCue?.at ?? -Infinity);
    const lastSauceCue =
      cueNow && cueNow.phase !== "warn"
        ? // an identical live cue keeps its original stamp — re-stamping
          // serviceTime every tick would churn references and fake freshness
          s.lastSauceCue?.ticketId === cueNow.ticketId &&
          s.lastSauceCue.phase === cueNow.phase
          ? s.lastSauceCue
          : {
              ticketId: cueNow.ticketId,
              station: cueNow.station,
              dish: cueNow.dish,
              table: cueNow.table,
              lesson: cueNow.lesson,
              phase: cueNow.phase,
              at: serviceTime,
            }
        : cueAge >= 0 &&
            cueAge <= SAUCE_CUE_HOLD_SECONDS &&
            !tickets.some((t) => t.station === 1 && t.state === "plating")
          ? (s.lastSauceCue ?? null)
          : null;

    set({
      // identity-preserving commits: a tick that only advanced the clocks
      // leaves these references alone, so nothing downstream re-renders
      lastSauceCue,
      sauceMemory,
      delivery: advanceDelivery(s.delivery, serviceTime),
      tickets: unchanged(s.tickets, tickets) ? s.tickets : tickets,
      cooks: unchanged(s.cooks, cooks) ? s.cooks : cooks,
      guests: unchanged(s.guests, guests) ? s.guests : guests,
      feed: unchanged(s.feed, feed) ? s.feed : feed,
      nextTicketIn,
      stallAnnounced,
      serviceTime,
      sideFlags: fireIgnited ? { ...s.sideFlags, fire: true } : s.sideFlags,
      ego,
      complaints,
      misses,
      served,
      qualitySum,
      hospitalitySum: s.hospitalitySum,
      hospitalityCount: s.hospitalityCount,
      streak,
      bestStreak,
      dessertDone,
      career,
      barkAt,
      chatterAt,
      chatterAnswerAt,
      rivalIdx,
      rivalAt,
      rivalWarned,
      lastSteal,
      criticAnnounced,
      sauce,
      themePlay,
      request,
      runner,
      criticLeft,
      folklore,
      folkloreDone,
      events,
      folkloreOutcome,
      gotAway,
      takeoverOffer: takeoverOfferNext,
      criticQ: s.criticQ,
      criticHospitalityQ: s.criticHospitalityQ + folkloreHospitalityQ,
      criticHospitalityCount:
        s.criticHospitalityCount + folkloreHospitalityCount,
      kidNoticed,
      madameNodded,
      flyingAnnounced,
      correction,
      selectedTicketId,
      inspecting,
      inspectionTurn,
      stance,
      drownTil,
    });
  },

  plateToPass: (id) => {
    const s = get();
    if (s.phase !== "service" || s.paused || s.glossary || s.correction)
      return;
    if (s.stance !== "pass") {
      set({
        feed: pushFeed(
          s.feed,
          "Calling happens at the pass. Press 0 — get back.",
          "info",
          "THE PASS",
        ),
      });
      return;
    }
    // during the opening only the call exists — nothing else may start cooking
    if (s.openingStep && s.openingStep !== "call") return;
    if (!canStartOrder(s.tickets, id)) return;
    const t = s.tickets.find((t) => t.id === id)!;
    const cook = s.cooks.find((c) => c.station === t.station);
    const walkedOut = cook?.walkedOut ?? false;
    // the chef can't be in two stations: one byChef job at a time
    if (walkedOut && s.tickets.some((x) => x.state === "plating" && x.byChef))
      return;
    const adrenaline = s.serviceTime < s.adrenalineTil;
    // the current Wellington revision is part of the work — herb takes longer
    const recipe =
      t.dish === "Beef Wellington"
        ? currentWellingtonRecipe(s.career.recipeHistory)
        : null;
    const dur = cookDuration({
      skill: cook?.skill ?? 0.5,
      rng: s.rng,
      walkedOut,
      coverMultiplier: chefCoverMultiplier(s.career, s.cooks),
      adrenaline,
      recipeExtra: recipe ? WELLINGTON_FINISHES[recipe.finish].extraSeconds : 0,
      atRisk: (cook?.morale ?? 50) < 45 || !!cook?.grudge,
    });
    // expo: the pass calls the fire, with the all-day count the trade counts on
    const allDay = s.tickets.filter(
      (x) => x.dish === t.dish && x.state !== "done",
    ).length;
    const fireCall = pick(s.rng, EXPO_FIRE)
      .replace("{D}", t.dish)
      .replace("{T}", String(t.table))
      .replace("{N}", String(Math.max(1, allDay)));
    // the first-sauce lesson is taught over a 7s window in the residency; the
    // arcade slice is one 150s service with no night 2 to teach it in, so the
    // window stretches long enough to aim, find M and whisk
    const firstSauce =
      s.career.night === 2 &&
      t.lesson === "first-sauce" &&
      !t.requestedCorrection
        ? {
            ticketId: t.id,
            until: s.serviceTime + (s.arcade ? 12 : 7),
            startedAt: s.serviceTime,
          }
        : null;
    set({
      tickets: s.tickets.map((x) =>
        x.id === id
          ? {
              ...x,
              state: "plating",
              plateAt: s.serviceTime + dur,
              plateDur: dur,
              byChef: walkedOut,
              sear: null,
              recipeFinish: recipe?.finish,
              recipeContributor: recipe?.contributor,
            }
          : x,
      ),
      selectedTicketId: id,
      inspecting: false,
      sauce: firstSauce ?? s.sauce,
      feed: firstSauce
        ? pushFeed(
            s.feed,
            `The ${t.dish} is splitting! WHISK it (M) or lose it.`,
            "drama",
            cook?.name,
          )
        : s.openingStep === "call"
          ? pushFeed(s.feed, "On it.", "info", "PETRA")
          : walkedOut
            ? pushFeed(
                pushFeed(
                  s.feed,
                  `${cook?.name} is gone — plating it yourself.`,
                  "info",
                ),
                fireCall,
                "info",
                "THE PASS",
              )
            : pushFeed(s.feed, fireCall, "info", "THE PASS"),
      openingStep: s.openingStep === "call" ? "judge" : null,
      openingTurned: s.openingStep === "call" ? false : s.openingTurned,
    });
  },

  firePlate: (id?: number) => {
    const s = get();
    if (
      s.phase !== "service" ||
      s.paused ||
      s.glossary ||
      s.openingStep ||
      s.correction
    )
      return;
    if (s.stance !== "pass") {
      set({
        feed: pushFeed(
          s.feed,
          "Firing happens at the pass. Press 0 — get back.",
          "info",
          "THE PASS",
        ),
      });
      return;
    }
    const target = id ?? s.selectedTicketId;
    if (target == null) return;
    const t = s.tickets.find((t) => t.id === target && t.state === "plating");
    if (!t) return;
    // nobody is standing there to hand it off — the chef's own jobs only
    if (!t.byChef && s.cooks[t.station]?.walkedOut) return;
    // the ready slot must be free — firing into a full station would lose a plate
    if (s.tickets.some((x) => x.station === t.station && x.state === "ready")) {
      set({
        feed: pushFeed(
          s.feed,
          `The ${t.dish} is plated and waiting — collect it before you fire another.`,
          "info",
          "THE PASS",
        ),
      });
      return;
    }
    // the last 30% of the cook is the sear: fire inside it for the kiss
    // of the pan, fire earlier to free the slot at a cost
    const frac =
      t.plateDur > 0 ? 1 - (t.plateAt - s.serviceTime) / t.plateDur : 1;
    const golden = frac >= 0.7;
    const cook = s.cooks.find((c) => c.station === t.station);
    const criticTable = s.guests.find((g) => g.isCritic)?.table ?? -1;
    // a live unrescued sauce interrupt goes out split — firing early does not erase it
    const searFlag = golden ? ("golden" as const) : ("rushed" as const);
    // the first-plate guide never gambles: gold gives a clean plate, an early
    // fire a cooling, hurried one — the lesson reads either way, no fumbles
    const res =
      s.guideTicketId === t.id
        ? (() => {
            const condition = conditionFromCooking(t.dish, golden ? 88 : 72, {
              sear: searFlag,
              recipeFinish: t.recipeFinish,
              sauce: s.sauce?.ticketId === t.id ? "split" : t.sauce,
            });
            return {
              fumble: false,
              quality: qualityOfCondition(t.dish, condition),
              condition,
              edged: false,
            };
          })()
        : finishPlating(
      {
        ...t,
        sear: searFlag,
        sauce: s.sauce?.ticketId === t.id ? "split" : t.sauce,
      },
      t.age,
      cook,
      {
        rng: s.rng,
        menuBuffs: s.menuBuffs,
        gear: s.career.gear,
        career: s.career,
        criticTable,
        champagne: (s.career.champagneNight ?? -1) === s.career.night,
        simmer:
          !!cook && !cook.walkedOut && !cook.burning && cook.overloadT > 5,
        flying:
          s.cooks.length > 0 &&
          s.cooks.reduce((t, c) => t + (c.walkedOut ? 0 : c.morale), 0) /
            Math.max(1, s.cooks.filter((c) => !c.walkedOut).length) >
            80 &&
          s.streak >= 5,
        themeSauceKept:
          s.themePlay?.beat === "reduction" && s.themePlay.state === "kept",
      },
    );
    const cooks = s.cooks.map((c) => ({ ...c }));
    const liveCook = cooks.find((c) => c.station === t.station);
    let feed = s.feed;
    let sauce = s.sauce;
    const earlySplit = sauce?.ticketId === t.id;
    const career: Career =
      earlySplit && t.lesson === "first-sauce"
        ? rememberSauceOutcome(
            s.career,
            t,
            cook?.name ?? "THE KITCHEN",
            "split",
          )
        : s.career;
    if (career !== s.career) saveCareer(career, s.cooks);
    if (sauce?.ticketId === t.id) sauce = null; // fired out from under it — the split stands
    if (res.edged && liveCook && !liveCook.walkedOut) {
      liveCook.overloadT += 2;
      feed = pushFeed(
        feed,
        `${liveCook.name}'s station kisses the ${t.dish} with smoke. Worth it. Probably.`,
        "info",
        liveCook.name,
      );
    }
    if (res.fumble && liveCook) {
      liveCook.morale = Math.max(0, liveCook.morale - 3);
      feed = pushFeed(
        feed,
        `${liveCook.name} fumbles the ${t.dish} — straight in the bin.`,
        "bad",
        liveCook.name,
      );
      sfx("shatter", { pan: STATION_PAN[t.station] ?? 0 });
      set({
        cooks,
        career,
        feed,
        sauce,
        tickets: s.tickets.map((x) =>
          x.id === t.id
            ? { ...x, state: "rail", age: x.age * 0.6, quality: -1, sear: null }
            : x,
        ),
      });
      return;
    }
    let chatterAnswerAt = s.chatterAnswerAt;
    if (golden) {
      feed = pushFeed(
        feed,
        `You fire the ${t.dish} right on the sear. ${cook?.name ?? "The kitchen"} almost smiles.`,
        "good",
        cook?.name,
      );
      sfx("sear", { pan: STATION_PAN[t.station] ?? 0 });
      // the station calls it back — FIRING, by name, out loud
      shoutLine(`Firing ${t.dish}!`, t.station + 1);
      // …and the brigade answers the call a beat later, like a real pass
      if (s.chatterAnswerAt === 0 && s.rng() < 0.4)
        chatterAnswerAt = s.serviceTime + 1.0 + s.rng() * 0.6;
    } else {
      feed = pushFeed(
        feed,
        `You rush the ${t.dish} off early — raw in the middle, but the slot's free.`,
        "info",
      );
      sfx("slam", { pan: STATION_PAN[t.station] ?? 0 });
    }
    set({
      cooks,
      career,
      feed,
      sauce,
      chatterAnswerAt,
      // an early fire keeps the split on the ticket AND stamps the cue now,
      // so a serve in the same beat cannot lose the pot's verdict
      lastSauceCue: earlySplit
        ? {
            ticketId: t.id,
            station: t.station,
            dish: t.dish,
            table: t.table,
            lesson: t.lesson,
            phase: "split",
            at: s.serviceTime,
          }
        : (s.lastSauceCue ?? null),
      sauceMemory: sauceMemoryIfAccepted(
        s.career,
        career,
        t,
        "none",
        s.sauceMemory,
      ),
      tickets: s.tickets.map((x) =>
        x.id === t.id
          ? {
              ...x,
              state: "ready",
              readyAt: s.serviceTime,
              quality: res.quality,
              condition: res.condition,
              sear: searFlag,
              sauce: earlySplit ? "split" : x.sauce,
            }
          : x,
      ),
    });
  },

  selectTicket: (id) => {
    const s = get();
    if (s.phase !== "service" || s.paused || s.glossary) return;
    // aim at a live ticket only — never a silent substitute
    if (
      !s.tickets.some(
        (t) => t.id === id && t.state !== "done" && t.state !== "pass",
      )
    )
      return;
    set({ selectedTicketId: id });
  },

  collectPlate: (id) => {
    const s = get();
    if (
      s.phase !== "service" ||
      s.paused ||
      s.glossary ||
      s.openingStep ||
      s.correction ||
      !canCollectOrder(s.tickets, id)
    )
      return;
    if (s.stance !== "pass") {
      set({
        feed: pushFeed(
          s.feed,
          "Collecting happens at the pass. Press 0 — get back.",
          "info",
          "THE PASS",
        ),
      });
      return;
    }
    // hands on the plate, brigade answers — the baked YES CHEF where it exists
    speakChorus(pick(s.rng, BRIGADE_RESPONSES), false);
    // the arrival tell, in the ears: a clean plate lands warm, a faulty one
    // carries the faint sound of the pan complaining — same info as the ring
    const held = s.tickets.find((t) => t.id === id);
    if (held) {
      const faulted =
        held.quality < 45 ||
        (held.condition
          ? correctionNeeded(held.dish, held.condition) != null
          : false);
      sfx(faulted ? "hiss" : "sear", {
        vol: 0.28,
        pan: STATION_PAN[held.station] ?? 0,
      });
    }
    set({
      tickets: s.tickets.map((t) =>
        t.id === id ? { ...t, state: "pass" as const } : t,
      ),
      selectedTicketId: id,
      inspecting: false,
      inspectionTurn: 0,
    });
  },

  setInspecting: (value) => {
    const s = get();
    if (!value) {
      if (s.inspecting) set({ inspecting: false });
      return;
    }
    if (
      s.phase !== "service" ||
      s.paused ||
      s.glossary ||
      !s.tickets.some((t) => t.state === "pass")
    )
      return;
    if (s.stance !== "pass") {
      set({
        feed: pushFeed(
          s.feed,
          "Inspecting happens at the pass. Press 0 — get back.",
          "info",
          "THE PASS",
        ),
      });
      return;
    }
    set({
      inspecting: true,
      tickets: s.tickets.map((t) =>
        t.state === "pass" ? { ...t, inspected: true } : t,
      ),
    });
  },

  acknowledgeOpeningDefect: () => {
    const s = get();
    if (
      s.phase !== "service" ||
      s.paused ||
      s.glossary ||
      s.openingStep !== "inspect" ||
      !s.inspecting ||
      !s.openingTurned
    )
      return;
    const plate = s.tickets.find((ticket) => ticket.state === "pass");
    if (!plate?.condition || !correctionNeeded(plate.dish, plate.condition))
      return;
    set({ openingStep: "judge", inspecting: false });
  },

  turnPlate: (delta) => {
    const s = get();
    if (
      s.phase !== "service" ||
      s.paused ||
      s.glossary ||
      !s.inspecting ||
      !Number.isFinite(delta)
    )
      return;
    const inspectionTurn = (s.inspectionTurn + delta) % (Math.PI * 2);
    set({
      inspectionTurn,
      openingTurned:
        s.openingTurned ||
        (s.openingStep === "inspect" &&
          Math.abs(inspectionTurn) >= Math.PI / 4),
    });
  },

  correctPlate: () => {
    const s = get();
    const p = s.tickets.find((t) => t.state === "pass");
    if (
      s.phase !== "service" ||
      s.paused ||
      s.glossary ||
      s.openingStep ||
      s.guideTicketId != null ||
      s.correction ||
      p?.condition?.sauce !== "split"
    )
      return;
    // your own hands on the whisk: twice as fast at the sauce station
    const atSauce = s.stance === "sauce";
    const cook = s.cooks.find((c) => c.station === p.station);
    set({
      inspecting: true,
      correction: {
        ticketId: p.id,
        startedAt: s.serviceTime,
        endsAt: s.serviceTime + SAUCE_CORRECTION_SECONDS * (atSauce ? 0.5 : 1),
      },
      ...(atSauce
        ? {
            feed: pushFeed(
              s.feed,
              "Your hands on the whisk — twice as fast.",
              "good",
              cook?.name ?? "THE LINE",
            ),
          }
        : {}),
    });
    sfx("whisk", { pan: STATION_PAN[p.station] ?? 0 });
  },

  runTable: (includePeers = false) => {
    const s = get();
    if (
      s.phase !== "service" ||
      s.paused ||
      s.glossary ||
      s.openingStep ||
      s.guideTicketId != null ||
      s.correction ||
      s.taste
    )
      return;
    if (s.stance !== "pass") {
      set({
        feed: pushFeed(
          s.feed,
          "Running happens at the pass. Press 0 — get back.",
          "info",
          "THE PASS",
        ),
      });
      return;
    }
    const held = s.tickets.find((t) => t.state === "pass");
    if (!held) return;
    // the default call sends only what the chef is holding; a course is an explicit commitment
    const peers = includePeers
      ? s.tickets.filter((t) => t.state === "ready" && t.table === held.table)
      : [];
    const plates: JudgedPlate[] = [];
    // a plate only joins the batch when its serve actually landed — served
    // incremented AND the plate event names this ticket. No ghost dispatch.
    const serveLanded = (ticketId: number, servedBefore: number): boolean => {
      const a = get();
      const e = a.events.at(-1);
      return (
        a.served === servedBefore + 1 &&
        e?.kind === "plate" &&
        e.ticketId === ticketId &&
        e.verdict === "serve"
      );
    };
    // serve the held plate through the real judgment first, freeing the pass
    {
      const servedBefore = get().served;
      get().judge("serve", { batch: true });
      if (serveLanded(held.id, servedBefore)) {
        plates.push(judgedPlate(held, s.cooks));
      }
    }
    // each same-table ready peer then walks the same honest path: collect, serve
    for (const peer of peers) {
      get().collectPlate(peer.id);
      const cur = get().tickets.find((t) => t.id === peer.id);
      if (cur?.state !== "pass") continue;
      const servedBefore = get().served;
      get().judge("serve", { batch: true });
      if (serveLanded(cur.id, servedBefore)) {
        plates.push(judgedPlate(cur, s.cooks));
      }
    }
    const after = get();
    if (plates.length === 0) return;
    const batchDispatch = createCourseDispatch(
      (s.lastDispatch?.id ?? s.lastDelivery?.id ?? 0) + 1,
      after.serviceTime,
      held.table,
      resolveRecipient(after.guests, held.table) ?? {
        id: -1,
        table: held.table,
        isCritic: false,
        kind: "walkin",
      },
      plates,
    );
    set({
      lastDispatch: batchDispatch,
      lastDelivery: toLastDelivery(batchDispatch),
      delivery: enqueueDelivery(after.delivery, batchDispatch),
      selectedTicketId:
        after.selectedTicketId &&
        after.tickets.some(
          (t) =>
            t.id === after.selectedTicketId &&
            t.state !== "done" &&
            t.state !== "pass",
        )
          ? after.selectedTicketId
          : null,
    });
    sfx("bell");
  },

  developWellington: (finish, credit = "shared") => {
    const s = get();
    if (s.phase !== "briefing" || s.career.night < 2) return;
    if (finish !== "classic" && finish !== "herb") return;
    if (credit !== "shared" && credit !== "house") return;
    // revisable within the night (reviseWellington replaces the same-night
    // entry); the phase guard above is what stops in-service revision.
    const stationCook = s.cooks.find((c) => c.station === 0 && !c.walkedOut);
    const contributor =
      credit === "shared" ? (stationCook?.name ?? "THE HOUSE") : "THE HOUSE";
    const career: Career = {
      ...s.career,
      recipeHistory: reviseWellington(
        s.career.recipeHistory,
        finish,
        contributor,
        s.career.night,
        credit,
      ),
      ...(s.career.night === 3
        ? { recipeCredit: { night: 3, credit, contributor } }
        : {}),
    };
    const cooks = s.cooks.map((cook) => {
      if (s.career.night !== 3 || cook.id !== stationCook?.id) return cook;
      return credit === "shared"
        ? { ...cook, morale: Math.min(100, cook.morale + 8), grudge: null }
        : {
            ...cook,
            morale: Math.max(0, cook.morale - 10),
            grudge: "credit taken",
          };
    });
    const line =
      credit === "shared"
        ? `${contributor}'s ${WELLINGTON_FINISHES[finish].name.toLowerCase()}: their name stays on the recipe.`
        : `The house takes the ${WELLINGTON_FINISHES[finish].name.toLowerCase()}. ${stationCook?.name ?? "The grill"} hears the ownership change.`;
    saveCareer(career, cooks);
    set({
      career,
      cooks,
      feed: pushFeed(
        s.feed,
        line,
        credit === "shared" ? "good" : "drama",
        stationCook?.name,
      ),
    });
  },

  eightySix: () => {
    const s = get();
    if (s.phase !== "service" || s.paused) return;
    if (s.career.night < 5) {
      set({
        feed: pushFeed(
          s.feed,
          "The bin opens on night 5. Until then: cook it, or send it back.",
          "info",
          "THE PASS",
        ),
      });
      return;
    }
    if (s.career.mutator === "no_bin") {
      set({
        feed: pushFeed(
          s.feed,
          "No bin tonight — house rule. Cook everything.",
          "info",
        ),
      });
      return;
    }
    const rail = s.tickets.filter((t) => t.state === "rail");
    if (rail.length === 0) {
      set({
        feed: pushFeed(s.feed, "Nothing on the rail to kill.", "info", "THE PASS"),
      });
      return;
    }
    // the oldest docket names the dish. The dish dies.
    const dish = rail[0].dish;
    const station = rail[0].station;
    const ids = new Set(rail.filter((t) => t.dish === dish).map((t) => t.id));
    const tables = [
      ...new Set(rail.filter((t) => ids.has(t.id)).map((t) => t.table)),
    ];
    const cooks = s.cooks.map((c) => ({ ...c }));
    const cook = cooks.find((c) => c.station === station);
    if (cook && !cook.walkedOut) {
      cook.morale = Math.max(0, cook.morale - 4);
      if (!cook.grudge && s.rng() < 0.35) cook.grudge = "86ed";
    }
    const guests = s.guests.map((g) =>
      g.kind === "press"
        ? { ...g, tellClock: Math.max(0, g.tellClock - 12) }
        : g,
    );
    sfx("rip");
    set({
      cooks,
      guests,
      ego: s.ego + 2,
      misses: s.misses + ids.size,
      feed: tiered(
        pushFeed(
          s.feed,
          `86 the ${dish}. ${ids.size} docket${ids.size > 1 ? "s" : ""} in the bin — ${ids.size} missed cover${ids.size > 1 ? "s" : ""}. Tables ${tables.join(", ")} wait longer; ${cook?.name ?? "the kitchen"} takes it personally.`,
          "drama",
        ),
        s.ego,
        s.ego + 2,
      ),
      tickets: s.tickets.map((t) =>
        ids.has(t.id)
          ? { ...t, state: "done", verdict: null }
          : t.state === "rail" && tables.includes(t.table)
            ? { ...t, age: t.age + 8 }
            : t,
      ),
    });
  },

  whisk: () => {
    const s = get();
    if (s.phase !== "service" || s.paused || s.correction) return;
    const ev = s.sauce;
    if (!ev) return;
    if (s.serviceTime + 1e-6 >= ev.until) return; // the window closed — expiry owns it
    const t = s.tickets.find(
      (x) => x.id === ev.ticketId && x.state === "plating",
    );
    if (!t) return; // too late — it plated, fired or split already
    const cook = s.cooks.find((c) => c.station === t.station);
    const career: Career = {
      ...rememberSauceOutcome(
        s.career,
        t,
        cook?.name ?? "THE KITCHEN",
        "saved",
      ),
      lastSauceHelp: {
        night: s.career.night,
        cookName: cook?.name ?? "THE KITCHEN",
        dish: t.dish,
      },
    };
    sfx("whisk", { pan: STATION_PAN[t.station] ?? 0 });
    saveCareer(career, s.cooks);
    set({
      sauce: null,
      // stamp the save now for the watched station so the ready plate keeps
      // the pot's verdict without waiting for the next tick's selector
      lastSauceCue:
        t.station === 1
          ? {
              ticketId: t.id,
              station: 1,
              dish: t.dish,
              table: t.table,
              lesson: t.lesson,
              phase: "saved",
              at: s.serviceTime,
            }
          : s.lastSauceCue,
      career,
      events: appendServiceEvent(s.events, {
        kind: "intervention",
        at: s.serviceTime,
        action: "whisk",
        cookName: cook?.name,
        dish: t.dish,
        ticketId: t.id,
      }),
      feed: pushFeed(s.feed, `Whisked back from the edge.`, "good", cook?.name),
      sauceMemory: sauceMemoryIfAccepted(
        s.career,
        career,
        t,
        "chef",
        s.sauceMemory,
      ),
      tickets: s.tickets.map((x) =>
        x.id === t.id ? { ...x, sauce: "saved" } : x,
      ),
    });
  },

  tendSauce: () => {
    const s = get();
    if (s.phase !== "service" || s.paused || s.glossary) return;
    const theme = themeForNight(s.career.night);
    const tp = s.themePlay;
    if (!theme || !tp || tp.beat !== "reduction" || tp.state !== "open")
      return;
    if (s.stance !== "sauce") {
      set({
        feed: pushFeed(
          s.feed,
          "The reduction is at the sauce station — walk the line (Q).",
          "info",
          "THE PASS",
        ),
      });
      return;
    }
    sfx("whisk", { pan: STATION_PAN[1] ?? 0 });
    speakChef(theme.chef.voice, "kept", theme.beat.keptNative);
    set({
      themePlay: { ...tp, state: "kept", resolvedAt: s.serviceTime },
      ego: s.ego + 5,
      events: appendServiceEvent(s.events, {
        kind: "intervention",
        at: s.serviceTime,
        action: "whisk",
      }),
      feed: pushFeed(
        s.feed,
        `“${theme.beat.keptNative}” ${theme.beat.keptSub}`,
        "good",
        theme.chef.name,
      ),
    });
  },

  shooRunner: () => {
    const s = get();
    if (s.phase !== "service" || s.paused) return;
    const r = s.runner;
    if (!r || r.fled || r.shooed) return;
    if (s.serviceTime > r.at + 1) return; // too late — he's at the rail
    sfx("slam", { pan: 0.8 });
    set({
      runner: { ...r, shooed: true, fled: true },
      sideFlags: { ...s.sideFlags, shoo: true },
      events: appendServiceEvent(s.events, {
        kind: "intervention",
        at: s.serviceTime,
        action: "shoo",
      }),
      ego: s.ego + 2,
      feed: tiered(
        pushFeed(
          s.feed,
          "'Wrong kitchen, sunshine.' He leaves with the wrist.",
          "good",
        ),
        s.ego,
        s.ego + 2,
      ),
      // eyes off the rail for a second: everything ages a breath
      tickets: s.tickets.map((t) =>
        t.state === "rail" ? { ...t, age: t.age + 3 } : t,
      ),
    });
  },

  declineRequest: () => {
    const s = get();
    if (s.phase !== "service" || s.paused) return;
    const req = s.request;
    if (!req) return;
    const criticTable = s.guests.find((g) => g.isCritic)?.table;
    const criticRefusal = req.table === criticTable;
    set({
      request: null,
      hospitalitySum: s.hospitalitySum - 10,
      hospitalityCount: s.hospitalityCount + 1,
      criticHospitalityQ: s.criticHospitalityQ + (criticRefusal ? -10 : 0),
      criticHospitalityCount:
        s.criticHospitalityCount + (criticRefusal ? 1 : 0),
      guests: s.guests.map((g) =>
        g.kind === "press"
          ? { ...g, tellClock: Math.max(0, g.tellClock - 15) }
          : g,
      ),
      feed: pushFeed(s.feed, `Refused. The press writes it down.`, "info"),
    });
    sfx("gasp");
  },

  compTable: () => {
    const s = get();
    // the house tools unlock as the chef earns them — champagne is a night-2 move
    if (
      s.phase !== "service" ||
      s.paused ||
      s.comped ||
      s.career.cash < 20 ||
      s.openingStep ||
      s.guideTicketId != null ||
      s.career.night < 2
    )
      return;
    const rail = s.tickets.filter((t) => t.state === "rail");
    // the table with the most hanging fire gets the champagne
    const counts = new Map<number, number>();
    for (const t of rail) counts.set(t.table, (counts.get(t.table) ?? 0) + 1);
    let target = -1;
    let best = 0;
    for (const [table, n] of counts)
      if (n > best) {
        best = n;
        target = table;
      }
    if (target < 0) {
      set({
        feed: pushFeed(
          s.feed,
          "The champagne waits for a table with dockets on the rail.",
          "info",
          "THE PASS",
        ),
      });
      return;
    }
    // carried out there yourself it lands harder — from your hands, not the pass
    const atRoom = s.stance === "room";
    const guests = s.guests.map((g) => ({
      ...g,
      tellClock: g.tellClock + (atRoom ? 30 : 20), // the room exhales
      mercy:
        g.kind === "regulars" && g.table === target
          ? Math.min(2, g.mercy + 1)
          : g.mercy,
    }));
    sfx("applause", { pan: tablePan(target) });
    set({
      comped: true,
      lookedAfter: {
        ...s.lookedAfter,
        [target]: Math.min(10, (s.lookedAfter[target] ?? 0) + 8),
      },
      guests,
      career: { ...s.career, cash: s.career.cash - 20 },
      feed: pushFeed(
        s.feed,
        atRoom
          ? `Champagne on the house — from your hands. The room exhales.`
          : `Champagne on the house. The room exhales.`,
        "good",
        "THE REGULARS",
      ),
      tickets: s.tickets.map((t) =>
        t.state === "rail" && t.table === target
          ? { ...t, age: Math.max(0, t.age - (atRoom ? 15 : 10)) }
          : t,
      ),
    });
  },

  sendBread: () => {
    const s = get();
    if (
      s.phase !== "service" ||
      s.paused ||
      s.glossary ||
      s.openingStep ||
      s.guideTicketId != null ||
      s.correction ||
      s.career.cash < 3
    )
      return;
    if (s.serviceTime - s.breadAt < BREAD_COOLDOWN) return;
    // the hangingest table gets the basket — lowest patience wins
    let target: Guest | null = null;
    for (const g of s.guests) {
      if (!target || g.tellClock < target.tellClock) target = g;
    }
    if (!target) return;
    sfx("clatter", { pan: tablePan(target.table), vol: 0.45 });
    const breadDispatch = createBreadDispatch(
      (s.lastDispatch?.id ?? s.lastDelivery?.id ?? 0) + 1,
      s.serviceTime,
      target.table,
      target,
    );
    set({
      breadAt: s.serviceTime,
      lookedAfter: {
        ...s.lookedAfter,
        [target.table]: Math.min(10, (s.lookedAfter[target.table] ?? 0) + 5),
      },
      guests: s.guests.map((g) =>
        g.id === target!.id ? { ...g, tellClock: g.tellClock + 14 } : g,
      ),
      career: { ...s.career, cash: s.career.cash - 3 },
      feed: pushFeed(
        s.feed,
        `Bread and butter on table ${target.table} — £3, and they settle.`,
        "info",
        "THE PASS",
      ),
      // the commis visibly walks the basket out — same tray the plates ride
      lastDispatch: breadDispatch,
      lastDelivery: toLastDelivery(breadDispatch),
      delivery: enqueueDelivery(s.delivery, breadDispatch),
    });
  },

  expedite: () => {
    const s = get();
    // waving orders in early is a night-2 move — night 1 learns the rail order
    if (
      s.phase !== "service" ||
      s.paused ||
      s.glossary ||
      s.openingStep ||
      s.guideTicketId != null ||
      s.correction ||
      s.career.night < 2
    )
      return;
    const live = s.tickets.filter((t) => t.state !== "done").length;
    // waving one in is pointless (and costs the brigade +2 pressure) when the
    // room is already at the night's hold
    if (s.nextTicketIn <= 0.5 || live >= themedLiveCap(s.career.night)) return;
    set({
      nextTicketIn: 0,
      cooks: s.cooks.map((c) =>
        c.walkedOut ? c : { ...c, overloadT: c.overloadT + 2 },
      ),
      feed: pushFeed(
        s.feed,
        "You wave the next order through. Every station braces (+2 pressure).",
        "info",
        "THE PASS",
      ),
    });
  },

  bet: (kind) => {
    const s = get();
    if (s.phase !== "briefing" || s.career.bet || s.career.night < 8) return;
    const b = BOARD[kind];
    if (s.career.cash < b.stake || s.ego < b.stakeEgo) return;
    set({
      career: {
        ...s.career,
        cash: s.career.cash - b.stake,
        bet: { kind, stake: b.stake, stakeEgo: b.stakeEgo },
      },
      ego: s.ego - b.stakeEgo,
      feed: pushFeed(
        s.feed,
        `Board called: ${b.label}. No take-backs.`,
        "drama",
      ),
    });
  },

  borrow: () => {
    const s = get();
    if (s.phase !== "briefing" || (s.career.debt ?? 0) > 0) return;
    const career = { ...s.career, cash: s.career.cash + 100, debt: 100 };
    saveCareer(career, s.cooks);
    set({
      career,
      feed: pushFeed(
        s.feed,
        "The van floats you £100. £130 before the residency ends.",
        "drama",
      ),
    });
  },

  repay: () => {
    const s = get();
    if (s.phase !== "briefing") return;
    const debt = s.career.debt ?? 0;
    if (debt <= 0 || s.career.cash < debt + 30) return;
    const career = { ...s.career, cash: s.career.cash - debt - 30, debt: 0 };
    saveCareer(career, s.cooks);
    set({
      career,
      feed: pushFeed(
        s.feed,
        "Paid. The man nods once and dissolves into the night.",
        "good",
      ),
    });
  },

  clout: (id) => {
    const s = get();
    if (s.phase !== "briefing") return;
    // ego doesn't keep — spend it in the morning or sober up by doors
    if (
      id === "champagne" &&
      s.ego >= 15 &&
      (s.career.champagneNight ?? -1) < s.career.night
    ) {
      const career = { ...s.career, champagneNight: s.career.night };
      saveCareer(career, s.cooks);
      set({
        ego: s.ego - 15,
        career,
        feed: pushFeed(
          s.feed,
          "Inspector's table comped. +10 their plates.",
          "good",
        ),
      });
    } else if (
      id === "dessert" &&
      s.ego >= 20 &&
      (s.career.dessertNight ?? -1) < s.career.night
    ) {
      const career = { ...s.career, dessertNight: s.career.night };
      saveCareer(career, s.cooks);
      set({
        ego: s.ego - 20,
        career,
        feed: pushFeed(
          s.feed,
          "Dessert on the house for the regulars. Twenty years buys two walkouts tonight.",
          "good",
          "THE REGULARS",
        ),
      });
    } else if (id === "door" && s.ego >= 40 && !s.career.doorNamed) {
      const career = { ...s.career, doorNamed: true };
      saveCareer(career, s.cooks);
      set({
        ego: s.ego - 30,
        career,
        feed: pushFeed(
          s.feed,
          "YOUR NAME ABOVE THE DOOR. The room remembers the accolade.",
          "drama",
        ),
      });
    }
  },

  smartServe: () => {
    const s = get();
    if (s.phase !== "service" || s.paused || s.glossary) return;
    const held = s.tickets.find((t) => t.state === "pass");
    // a held plate or an authored opening keeps the two-step ritual
    if (held || s.openingStep || s.correction) return s.judge("serve");
    const ready = s.tickets.filter((t) => t.state === "ready");
    const aimed =
      s.selectedTicketId != null
        ? ready.find((t) => t.id === s.selectedTicketId)
        : null;
    if (ready.length > 1 && !aimed) {
      // the assist never guesses for the chef — but it names the choice
      set({
        feed: pushFeed(
          s.feed,
          "Two up and the pass doesn't guess. Aim one (click or F), then S.",
          "info",
          "THE PASS",
        ),
      });
      return;
    }
    const target = aimed ?? (ready.length === 1 ? ready[0] : null);
    if (!target) return s.judge("serve");
    s.collectPlate(target.id);
    get().judge("serve");
  },

  judge: (v, options) => {
    const s = get();
    if (s.phase !== "service" || s.paused || s.glossary || s.correction || s.taste) return;
    if (s.stance !== "pass") {
      set({
        feed: pushFeed(
          s.feed,
          "Judgment happens at the pass. Press 0 — get back.",
          "info",
          "THE PASS",
        ),
      });
      return;
    }
    // the opening's two plates only accept what they're teaching
    if (s.openingStep === "serve" && v !== "serve") return;
    if (s.openingStep === "call" || s.openingStep === "inspect") return;
    const plate = s.tickets.find((t) => t.state === "pass");
    if (!plate) return;
    const sideFlags = { ...s.sideFlags };
    if (
      s.openingStep === "judge" &&
      plate.lesson === "opening-judgment" &&
      !s.openingTurned
    )
      return;
    let {
      feed,
      ego,
      served,
      sentBack,
      smashed,
      complaints,
      qualitySum,
      hospitalitySum,
      hospitalityCount,
      streak,
      bestStreak,
      roomStopAt,
    } = s;
    let { criticServed, criticQ, criticHospitalityQ, criticHospitalityCount } =
      s;
    let wellingtonRun = s.wellingtonRun;
    let trilogyTonight = s.trilogyTonight;
    let criticServeAt = s.criticServeAt;
    let clapAt = s.clapAt;
    let tipAt = s.tipAt;
    let clappedNight = s.clappedNight;
    let themePlay = s.themePlay;
    const cooks = s.cooks.map((c) => ({ ...c }));
    const cook = cooks[plate.station];
    const criticTable = s.guests.find((g) => g.isCritic)?.table;
    const stamp = (text: string) => ({
      stampText: text,
      stampAt: performance.now(),
    });

    if (v === "serve") {
      let career = rememberOpeningVerdict(s.career, plate, v);
      if (career !== s.career) {
        saveCareer(career, s.cooks);
        feed = pushFeed(feed, petraOpeningReply(v), "drama", "PETRA");
        speakLine(petraOpeningReply(v), 0);
      }
      const egoBefore = ego;
      served += 1;
      const foodQuality = plate.quality;
      // the blind serve: no eyes on the plate, and the pass bets on itself.
      // A clean plate served on nerve is bravado, worth the room's respect;
      // a broken one served blind is a guess the room watched you lose.
      if (!plate.inspected && !s.openingStep) {
        if (foodQuality >= 72) {
          ego += 3;
          feed = pushFeed(
            feed,
            "No eyes on it. Served on nerve. Bravado — and it lands. (+3 ego)",
            "good",
            "THE PASS",
          );
          feed = tiered(feed, egoBefore, ego);
        } else if (foodQuality < 45) {
          ego = Math.max(0, ego - 4);
          feed = pushFeed(
            feed,
            "You never looked. You served it anyway. The room watched you guess. (−4 ego)",
            "bad",
            "THE PASS",
          );
          feed = tiered(feed, egoBefore, ego);
        } else {
          feed = pushFeed(
            feed,
            "Served blind. It was neither good nor a disaster. The room isn't sure what that says.",
            "info",
            "THE PASS",
          );
        }
      }
      if (plate.sear === "golden") sideFlags.golden = true;
      let hospitality = 65;
      // the gesture lands before the plate does: bread and champagne on a
      // table make the food that follows read as service, not just cooking
      const looked = s.lookedAfter[plate.table] ?? 0;
      if (looked > 0) {
        hospitality += looked;
        feed = pushFeed(
          feed,
          `Table ${plate.table} was looked after before the plate — it shows (+${looked} service).`,
          "good",
        );
      }
      let req = s.request;
      const activeRequestMod =
        req && req.ticketId === plate.id ? req.mod : null;
      let ms: { at: number; text: string } | null = null;
      // coursing changes hospitality, never the condition of the food on the plate
      let tableServeAt = s.tableServeAt;
      if (
        foodQuality >= 45 &&
        s.serviceTime - (s.tableServeAt[plate.table] ?? -99) <= 20
      ) {
        hospitality += 6;
        feed = pushFeed(
          feed,
          `Table ${plate.table} eats together (+6 service).`,
          "good",
        );
      }
      // table requests: FAST (under 30s old) or EXTRA CHAR (fired golden) — nailed it or noticed
      if (req && req.ticketId === plate.id) {
        const mod = req.mod;
        req = null;
        const nailed =
          mod === "FAST" ? plate.age < 30 : plate.sear === "golden";
        if (nailed) {
          hospitality += 10;
          if (mod === "FAST") sideFlags.fast = true;
          feed = pushFeed(
            feed,
            `Table ${plate.table} wanted ${mod} — nailed it (+10 service).`,
            "good",
          );
        } else {
          hospitality -= 8;
          feed = pushFeed(
            feed,
            `Table ${plate.table} asked for ${mod}. Noticed (−8 service).`,
            "bad",
          );
        }
      }
      // menu feature and supplier story are context the guest notices, not hidden plate quality
      if (s.career.featuredDish && plate.dish === s.career.featuredDish) {
        hospitality += 6;
        feed = pushFeed(feed, `The feature sings (+6 service).`, "good");
      }
      const stories = s.career.stories ?? [];
      const persona = s.career.criticPersona ?? "madameV";
      if (plate.table === criticTable && spottedProvenance(stories, persona)) {
        hospitality += 6;
        feed = pushFeed(
          feed,
          `${stories.includes("lorna") ? "Lorna's scallops — known by the first bite" : "Layby shrooms — the Kid is already filming"} (+6 service).`,
          "good",
        );
      }
      // the omakase: dockets go out in course order. The exam keeps its own
      // receipt as each course is served; a course that jumps its number is
      // heard in the room — the exam fails on the spot and the table feels it.
      if (
        themePlay &&
        themePlay.state === "open" &&
        themePlay.beat === "course" &&
        plate.beat &&
        plate.course &&
        themePlay.ids.includes(plate.id)
      ) {
        if (plate.course !== themePlay.served.length + 1) {
          themePlay = { ...themePlay, state: "lost", resolvedAt: s.serviceTime };
          hospitality -= 10;
          const themeNow = themeForNight(s.career.night);
          if (themeNow) {
            feed = pushFeed(
              feed,
              `“${themeNow.beat.lostNative}” ${themeNow.beat.lostSub}`,
              "bad",
              themeNow.chef.name,
            );
            speakChef(themeNow.chef.voice, "lost", themeNow.beat.lostNative);
          }
        } else {
          themePlay = {
            ...themePlay,
            served: [
              ...themePlay.served,
              { id: plate.id, at: s.serviceTime, course: plate.course },
            ],
          };
        }
      }
      qualitySum += foodQuality;
      hospitalitySum += Math.min(100, hospitality);
      hospitalityCount += 1;
      if (!options?.batch) sfx("slam");
      // the hero flourish lands on the core verb: a clean plate leaving the
      // kitchen gets the rising chime, not just the stamp
      if (!options?.batch && foodQuality >= 72)
        sfx("pass", { pan: tablePan(plate.table) });
      // a clean plate going out gets the call — SERVICE, out loud
      if (plate.quality >= 45) shoutLine("Service!", 3);
      if (plate.table === criticTable) {
        criticServed += 1;
        criticQ += foodQuality;
        criticHospitalityQ += hospitality;
        criticHospitalityCount += 1;
        criticServeAt = s.serviceTime;
      }
      let table101Turns = s.table101Turns;
      const table101 = oneOhOneTable(s.career);
      if (plate.table === table101 && plate.quality >= 45) {
        table101Turns += 1;
        if (table101Turns === 2)
          feed = pushFeed(feed, `101 turns twice. The wobble holds.`, "good");
      }
      if (plate.quality >= 45) {
        tableServeAt = { ...tableServeAt, [plate.table]: s.serviceTime };
        streak += 1;
        bestStreak = Math.max(bestStreak, streak);
        // the first three clean plates of the night: the brigade claps once,
        // hands-and-tongs, then gets back to work. The release valve has to
        // be reachable early — ×10 is a story, ×3 is a night.
        if (streak === 3 && clappedNight !== s.career.night) {
          clapAt = performance.now();
          clappedNight = s.career.night;
          feed = pushFeed(
            feed,
            "×3. The brigade claps — once, fast, then back to work.",
            "good",
          );
          if (!options?.batch) sfx("applause", { vol: 0.5 });
          // the whole brigade shouts for it — the positive channel has a voice
          if (!options?.batch)
            setTimeout(() => speakChatter(BRAVO_TAKE), 420);
          for (const c of cooks)
            if (!c.walkedOut) c.morale = Math.min(100, c.morale + 2);
        }
        if (plate.quality >= 72) {
          feed = pushFeed(
            feed,
            `Table ${plate.table}: clean plate club.`,
            "good",
          );
          // a good plate earns a word from home, sparingly — a treat, not a tick
          if (!options?.batch && s.rng() < 0.1)
            speakChatter(pick(s.rng, NATIVE_CLEAN));
          // hands! the trade calls the walk, every time it matters
          if (s.rng() < 0.6) {
            feed = pushFeed(
              feed,
              pick(s.rng, EXPO_HANDS)
                .replace("{T}", String(plate.table))
                .replace("{D}", plate.dish),
              "info",
              "THE PASS",
            );
          }
          if (cook) cook.morale = Math.min(100, cook.morale + 3);
          // the Wellington trilogy: three pristine in a row and the room mythologises it
          if (plate.dish === "Beef Wellington") {
            wellingtonRun += 1;
            if (wellingtonRun === 3) {
              feed = pushFeed(feed, TRILOGY_WELLY, "drama", "THE REGULARS");
              sfx("applause", { vol: 0.7 });
              wellingtonRun = 0;
              trilogyTonight = true;
            }
          } else {
            wellingtonRun = 0;
          }
          // rare standing ovation for a pristine plate — the jackpot the pass
          // can't schedule; unpredictable, so the next one always feels possible
          if (plate.quality >= 85 && s.rng() < 0.06) {
            ego += 3;
            feed = pushFeed(
              feed,
              `Table ${plate.table} rises to applaud the ${plate.dish}. (+3 ego)`,
              "drama",
            );
            if (!options?.batch) sfx("applause", { vol: 0.8 });
          }
        } else {
          feed = pushFeed(
            feed,
            `Table ${plate.table} eats in silence.`,
            "info",
          );
        }
        if (streak > 0 && streak % 5 === 0) {
          feed = pushFeed(feed, `The kitchen hums — ×${streak}.`, "drama");
          ego += 2;
          for (const c of cooks)
            if (!c.walkedOut) c.morale = Math.min(100, c.morale + 2);
        }
        // the house keeps a number on the wall: passing it mid-service is the
        // beat the player feels — a record is only a target when it's visible
        const houseBest = loadLegends().bestStreak;
        if (streak === houseBest + 1 && houseBest > 0) {
          feed = pushFeed(
            feed,
            `×${streak} — first time past your best. The room feels it.`,
            "drama",
          );
        }
        // variable-ratio reward: the room sometimes stops for a streak nobody
        // scheduled — irregular beats keep the next reward feeling imminent
        if (
          streak >= 6 &&
          streak % 5 !== 0 &&
          s.serviceTime - roomStopAt > 20 &&
          s.rng() < 0.14
        ) {
          roomStopAt = s.serviceTime;
          ego += 4;
          ms = {
            at: performance.now(),
            text: `THE ROOM STOPS — ×${streak}. Nobody planned this.`,
          };
          feed = pushFeed(
            feed,
            `×${streak} — and the room just stops. Even Beefcakes looks up from the bins. (+4 ego)`,
            "drama",
          );
          if (!options?.batch) {
            sfx("hush", { vol: 0.7 });
            sfx("applause", { vol: 0.9 });
          }
          for (const c of cooks)
            if (!c.walkedOut) c.morale = Math.min(100, c.morale + 3);
        }
        // streak ceremonies: ×10 leans in, ×15 applauds unasked, ×20 gets remembered
        if (streak === 10 || streak === 15 || streak === 20) {
          ms = { at: performance.now(), text: MILESTONES[streak] };
          feed = pushFeed(feed, MILESTONES[streak], "drama");
          sfx("applause", { vol: streak === 15 ? 1 : 0.7 });
        }
      } else {
        complaints += 1;
        streak = 0;
        feed = pushFeed(
          feed,
          pick(s.rng, GUEST_HECKLES).replace("{T}", String(plate.table)),
          "bad",
        );
        if (cook) cook.morale = Math.max(0, cook.morale - 5);
      }
      // a proud table, not a scheduled reward: cash under the glass, and the
      // room sees it leave. Tips are the positive channel the pass lacked.
      if (
        !options?.batch &&
        foodQuality >= 72 &&
        s.rng() < 0.08 &&
        !s.openingStep
      ) {
        const tip = 3 + Math.floor(s.rng() * 7);
        career = { ...career, cash: career.cash + tip };
        tipAt = performance.now();
        saveCareer(career, cooks);
        feed = pushFeed(
          feed,
          `Table ${plate.table} leaves £${tip} under the glass. A nod, not a word.`,
          "good",
        );
        sfx("bell", { vol: 0.4 });
        if (!options?.batch)
          setTimeout(() => speakChatter(pick(s.rng, NATIVE_TIP)), 260);
      }
      feed = tiered(feed, egoBefore, ego);
      // a bad plate breaks the trilogy — the myth dies hungry
      if (plate.quality < 72) wellingtonRun = 0;
      // the opening's two plates redirect the same real serve into the next lesson
      const ticketsNext =
        s.openingStep === "serve"
          ? [openingTicket(plate.table, "rail")]
          : s.tickets.map((t) =>
              t.id === plate.id
                ? {
                    ...t,
                    state: "done" as const,
                    verdict: v,
                  }
                : t,
            );
      // the second teaching plate resolves into the first real rush: one
      // Wellington with a split jus waiting for the new chef, all authored
      if (s.openingStep === "judge") {
        const coupleTable =
          s.guests.find((g) => g.kind === "couple")?.table ?? plate.table;
        const regularsTable =
          s.guests.find((g) => g.kind === "regulars")?.table ?? plate.table;
        ticketsNext.push(
          authoredTicket("Beef Wellington", coupleTable, "split-jus"),
          authoredTicket("Pommes purée", coupleTable),
          authoredTicket("Soufflé (weeping)", regularsTable),
        );
      }
      const feedNext =
        s.openingStep === "serve"
          ? pushFeed(
              pushFeed([], "One more, chef.", "info", "PETRA"),
              "Across the street, BEEFCAKES rattles your bins. “Nice pass. Shame if—”",
              "drama",
              "BEEFCAKES",
            )
          : s.openingStep === "judge"
            ? pushFeed(
                pushFeed(
                  pushFeed(
                    feed,
                    `Table ${s.guests.find((g) => g.kind === "couple")?.table ?? plate.table}: Wellington and purée. Together.`,
                    "info",
                  ),
                  INTRO.serviceChyrons[2].text,
                  "info",
                  INTRO.serviceChyrons[2].who,
                ),
                pick(s.rng, REGULARS_KIND),
                "good",
                "THE REGULARS",
              )
            : feed;
      // --- the first bite: offer this table's plate to the pass ---
      // chips come from the same serve locals that wrote the feed line
      const tasteChips: string[] = [];
      if (foodQuality >= 72) {
        tasteChips.push("CLEAN PLATE CLUB");
        if (cook && !cook.walkedOut) tasteChips.push(`${cook.name} +3 MORALE`);
        if (streak > 0) tasteChips.push(`STREAK ×${streak}`);
      } else if (foodQuality < 45) {
        tasteChips.push("A COMPLAINT", "STREAK BROKEN");
        if (cook) tasteChips.push(`${cook.name} −5 MORALE`);
      } else {
        tasteChips.push("THE ROOM IS QUIET");
      }
      if (tipAt !== s.tipAt) tasteChips.push("A TIP UNDER THE GLASS");
      const isCriticPlate = criticTable != null && plate.table === criticTable;
      const offerIt =
        !options?.batch &&
        canOfferTaste(
          {
            phase: s.phase,
            openingStep: s.openingStep,
            paused: s.paused,
            glossary: s.glossary,
            tasteOpen: !!s.taste,
            tastedDishes: s.tastedDishes,
            tasteCount: s.tasteCount,
            disabled: tasteDisabledByUrl(),
          },
          { dish: plate.dish, critic: isCriticPlate },
        );
      const tasteOfferNext: TasteOffer | null = offerIt
        ? {
            ticketId: plate.id,
            dish: plate.dish,
            table: plate.table,
            guestId: resolveRecipient(s.guests, plate.table)?.id ?? -1,
            at: s.serviceTime,
            critic: isCriticPlate,
            cookName: plate.byChef ? "THE CHEF" : (cook?.name ?? "THE CHEF"),
            quality: foodQuality,
            condition: { ...(plate.condition ?? conditionFromCooking(plate.dish, 60)) },
            recipeFinish: plate.recipeFinish,
            signatureNoticed:
              plate.dish === "Beef Wellington" &&
              plate.recipeFinish === "herb" &&
              foodQuality >= 72,
            chips: tasteChips.slice(0, 3),
          }
        : null;
      const tasteTallyNext = tasteOfferNext
        ? { ...s.tasteTally, offered: s.tasteTally.offered + 1 }
        : s.tasteTally;
      const tasteCountNext = tasteOfferNext ? s.tasteCount + 1 : s.tasteCount;
      const servedGoal = goalFor({
        dish: plate.dish,
        table: plate.table,
        requestMod: activeRequestMod,
        night: s.career.night,
        vow: s.career.vow,
      });
      const goalPinNext = commitGoal(s.goalPin, {
        kind: options?.batch ? "batch" : "serve",
        goal: servedGoal,
        ticketId: plate.id,
        table: plate.table,
        at: s.serviceTime,
      });
      // LP3: one producer for the dispatch record; lastDelivery is the projection
      const dispatchNext: Dispatch | null = options?.batch
        ? s.lastDispatch ?? null
        : createCourseDispatch(
            (s.lastDispatch?.id ?? s.lastDelivery?.id ?? 0) + 1,
            s.serviceTime,
            plate.table,
            resolveRecipient(s.guests, plate.table) ?? {
              id: -1,
              table: plate.table,
              isCritic: false,
              kind: "walkin",
            },
            [judgedPlate(plate, s.cooks)],
          );
      const mismatch = harmlessMismatch(
        plate.table,
        servedGoal?.id ?? null,
        s.goalPin?.goalId ?? null,
      );
      const feedWithGoals = mismatch
        ? pushFeed(feedNext, mismatch, "info", "THE PASS")
        : feedNext;
      set({
        tickets: ticketsNext,
        served,
        complaints,
        qualitySum,
        hospitalitySum,
        hospitalityCount,
        cooks,
        career,
        feed: feedWithGoals,
        ego,
        streak,
        bestStreak,
        goalPin: goalPinNext,
        criticServed,
        criticQ,
        criticHospitalityQ,
        criticHospitalityCount,
        criticServeAt,
        tableServeAt,
        table101Turns,
        themePlay,
        request: req,
        wellingtonRun,
        trilogyTonight,
        tasteOffer: tasteOfferNext ?? s.tasteOffer,
        tasteTally: tasteTallyNext,
        tasteCount: tasteCountNext,
        openingStep: s.openingStep === "serve" ? "call" : null,
        openingTurned: false,
        nextTicketIn: s.openingStep === "judge" ? 8 : s.nextTicketIn,
        selectedTicketId:
          s.selectedTicketId === plate.id ? null : s.selectedTicketId,
        inspecting: false,
        inspectionTurn: 0,
        lastDispatch: options?.batch ? s.lastDispatch ?? null : dispatchNext,
        lastDelivery: options?.batch
          ? s.lastDelivery
          : toLastDelivery(dispatchNext as Dispatch),
        delivery: options?.batch
          ? s.delivery
          : enqueueDelivery(s.delivery, dispatchNext as Dispatch),
        events: appendServiceEvent(s.events, {
          kind: "plate",
          at: s.serviceTime,
          ticketId: plate.id,
          dish: plate.dish,
          table: plate.table,
          cookName: plate.byChef ? "THE CHEF" : (cook?.name ?? "THE CHEF"),
          verdict: "serve",
          quality: foodQuality,
          guestScore: hospitality,
        }),
        milestoneAt: ms?.at ?? s.milestoneAt,
        milestoneText: ms?.text ?? s.milestoneText,
        roomStopAt,
        clapAt,
        tipAt,
        clappedNight,
        sideFlags,
        ...stamp("SERVED"),
      });
      return;
    }

    if (v === "sendback") {
      let career = rememberOpeningVerdict(s.career, plate, v);
      if (career !== s.career) {
        saveCareer(career, s.cooks);
        feed = pushFeed(feed, petraOpeningReply(v), "drama", "PETRA");
        speakLine(petraOpeningReply(v), 0);
      }
      let sauceMemoryNext = s.sauceMemory;
      if (
        plate.lesson === "first-sauce" &&
        plate.condition?.sauce === "split"
      ) {
        const before = career;
        career = rememberSauceOutcome(
          career,
          plate,
          cook?.name ?? "THE KITCHEN",
          "remade",
        );
        sauceMemoryNext = sauceMemoryIfAccepted(
          before,
          career,
          plate,
          "none",
          s.sauceMemory,
        );
        saveCareer(career, s.cooks);
      }
      sentBack += 1;
      sfx("rip");
      // a truthful send-back names the fault; a free rejection earns the grudge
      const needed = plate.condition
        ? correctionNeeded(plate.dish, plate.condition)
        : null;
      if (needed) {
        feed = pushFeed(
          feed,
          `Back to ${cook?.name ?? "the pass"}: "${CORRECTION_LABEL[needed]}."`,
          "info",
          cook?.name,
        );
        if (cook) cook.morale = Math.max(0, cook.morale - 1);
      } else {
        feed = pushFeed(
          feed,
          `Back to ${cook?.name ?? "the pass"}: "${plate.dish}. Again."`,
          "info",
          cook?.name,
        );
        // sent back on their station: they will remember this
        if (cook && !cook.walkedOut && !cook.grudge) cook.grudge = "sent back";
        if (cook) cook.morale = Math.max(0, cook.morale - 3);
      }
      set({
        tickets: s.tickets.map((t) =>
          t.id === plate.id
            ? {
                ...t,
                state: "rail",
                age: t.age,
                quality: -1,
                sear: null,
                condition: undefined,
                readyAt: undefined,
                requestedCorrection: needed ?? t.requestedCorrection,
              }
            : t,
        ),
        sentBack,
        cooks,
        career,
        feed,
        sauceMemory: sauceMemoryNext,
        inspecting: false,
        inspectionTurn: 0,
        events: appendServiceEvent(s.events, {
          kind: "plate",
          at: s.serviceTime,
          ticketId: plate.id,
          dish: plate.dish,
          table: plate.table,
          cookName: plate.byChef ? "THE CHEF" : (cook?.name ?? "THE CHEF"),
          verdict: "sendback",
          quality: plate.quality,
        }),
        openingStep: s.openingStep ? ("call" as const) : null,
        openingTurned: false,
        sendbackAt: performance.now(),
        ...stamp("SENT BACK"),
      });
      if (s.rng() < 0.5) speakChatter(pick(s.rng, NATIVE_REMAKE));
      return;
    }

    // smash
    const egoBeforeSmash = ego;
    smashed += 1;
    streak = 0;
    ego += 4;
    sfx("shatter");
    setTimeout(() => sfx("gasp"), 120);
    // the anger leaves the hands and lands in the mother tongue
    if (s.rng() < 0.55) speakChatter(pick(s.rng, NATIVE_ANGRY));
    feed = pushFeed(
      feed,
      `You launch the ${plate.dish} into the tiles. The room stares.`,
      "drama",
    );
    feed = tiered(feed, egoBeforeSmash, ego);
    if (cook && !cook.walkedOut) {
      cook.morale = Math.max(0, cook.morale - 6);
      cook.spikes = { ...cook.spikes, angerAt: s.serviceTime };
    }
    // the kitchen remembers what you smashed — tomorrow's family meal is haunted by it
    const openingCareer = rememberOpeningVerdict(s.career, plate, v);
    const career = { ...openingCareer, lastSmashed: plate.dish };
    if (openingCareer !== s.career) {
      feed = pushFeed(feed, petraOpeningReply(v), "drama", "PETRA");
      speakLine(petraOpeningReply(v), 0);
    }
    saveCareer(career, cooks);
    set({
      tickets: s.tickets.map((t) =>
        t.id === plate.id ? { ...t, state: "done", verdict: v } : t,
      ),
      smashed,
      ego,
      cooks,
      feed,
      streak,
      career,
      wellingtonRun: 0,
      request: s.request?.ticketId === plate.id ? null : s.request,
      events: appendServiceEvent(s.events, {
        kind: "plate",
        at: s.serviceTime,
        ticketId: plate.id,
        dish: plate.dish,
        table: plate.table,
        cookName: plate.byChef ? "THE CHEF" : (cook?.name ?? "THE CHEF"),
        verdict: "smash",
        quality: plate.quality,
      }),
      smashAt: performance.now(),
      selectedTicketId:
        s.selectedTicketId === plate.id ? null : s.selectedTicketId,
      inspecting: false,
      inspectionTurn: 0,
      openingTurned: false,
      ...(s.openingStep
        ? {
            openingStep: null,
            nextTicketIn: 8,
            // even a smashed second plate ends the lesson: the room fills in
            tickets: (() => {
              const next = s.tickets.map((t) =>
                t.id === plate.id
                  ? { ...t, state: "done" as const, verdict: v }
                  : t,
              );
              const coupleTable =
                s.guests.find((g) => g.kind === "couple")?.table ?? plate.table;
              const regularsTable =
                s.guests.find((g) => g.kind === "regulars")?.table ??
                plate.table;
              next.push(
                authoredTicket("Beef Wellington", coupleTable, "split-jus"),
                authoredTicket("Pommes purée", coupleTable),
                authoredTicket("Soufflé (weeping)", regularsTable),
              );
              return next;
            })(),
          }
        : {}),
      ...stamp("SMASHED"),
    });
  },

  scream: (power = 1) => {
    const s = get();
    if (
      s.phase !== "service" ||
      s.paused ||
      s.openingStep ||
      s.guideTicketId != null
    )
      return;
    // charge-and-release: short jab = cheap and brief, full roar = long
    // adrenaline window, over-held = the brigade stops answering.
    const p = Math.max(0.2, Math.min(1.4, power));
    const over = p > 1.05;
    const cost =
      2 + Math.floor(s.screams / 2) + Math.round(p * 2) + (over ? 3 : 0);
    const cooks = s.cooks.map((c) =>
      c.walkedOut
        ? c
        : {
            ...c,
            morale: Math.max(0, c.morale - cost),
            spikes: { ...c.spikes, strainAt: s.serviceTime },
          },
    );
    // easter egg: screaming at an empty pass — nobody to hear it but the fridge
    const liveTickets = s.tickets.filter((t) => t.state !== "done").length;
    const emptyPass = liveTickets === 0;
    sfx(over ? "gasp" : "chorus");
    const chorusLine = over
      ? `"..." — nobody answers.`
      : pick(s.rng, BRIGADE_RESPONSES);
    speakChorus(chorusLine, over);
    if (over) {
      setTimeout(() => sfx("gasp"), 140);
      // held too long: the whole brigade takes it personally
      for (const c of cooks)
        if (!c.walkedOut && !c.grudge) c.grudge = "screamed at";
    }
    set({
      screamAt: performance.now(),
      chorusText: chorusLine,
      events: appendServiceEvent(s.events, {
        kind: "scream",
        at: s.serviceTime,
        power: p,
        over,
      }),
      screams: s.screams + 1,
      adrenalineTil: s.serviceTime + 2 + 5 * Math.min(p, 1.05),
      cooks,
      ego: s.ego + (over ? -2 : 2),
      feed: tiered(
        pushFeed(
          s.feed,
          emptyPass && !over
            ? pick(s.rng, EMPTY_PASS_SCREAM)
            : over
              ? "You held it too long. The kitchen flinches — and stops."
              : s.screams === 0
                ? "You scream. The kitchen moves faster. Everyone hates you."
                : `Scream #${s.screams + 1}. It's working less.`,
          emptyPass && !over ? "info" : over ? "bad" : "drama",
          "THE PASS",
        ),
        s.ego,
        s.ego + (over ? -2 : 2),
      ),
    });
  },

  flagGuest: (id) => {
    const s = get();
    if (
      s.criticFlagged ||
      s.phase !== "service" ||
      s.paused ||
      s.openingStep ||
      s.guideTicketId != null
    )
      return;
    if (s.serviceTime >= DESSERT_AT) {
      set({
        criticFlagged: true,
        events: appendServiceEvent(s.events, {
          kind: "critic-flag",
          at: s.serviceTime,
          result: "late",
        }),
        feed: pushFeed(
          s.feed,
          "Too late — they're already on the soufflé.",
          "bad",
        ),
      });
      return;
    }
    const g = s.guests.find((g) => g.id === id);
    if (!g) return;
    sfx(g.isCritic ? "bell" : "gasp");
    // the tell that gave them away — the notebook comes out
    if (g.isCritic) setTimeout(() => sfx("pen", { vol: 0.7 }), 700);
    const gilliamCraft =
      g.isCritic && s.career.criticPersona === "gilliam" && s.career.criticCam;
    const egoAfterFlag =
      s.ego + (g.isCritic ? 15 : -10) + (gilliamCraft ? 5 : 0);
    set({
      criticFlagged: true,
      criticSpotted: g.isCritic,
      ego: egoAfterFlag,
      events: appendServiceEvent(s.events, {
        kind: "critic-flag",
        at: s.serviceTime,
        result: g.isCritic ? "correct" : "wrong",
        table: g.table,
      }),
      feed: tiered(
        pushFeed(
          s.feed,
          g.isCritic
            ? `You clock the inspector at table ${g.table}.${gilliamCraft ? GILLIAM_CAM_CRAFT : ""}`
            : `You accuse table ${g.table}. Wrong guest. They heard.`,
          g.isCritic ? "good" : "bad",
        ),
        s.ego,
        egoAfterFlag,
      ),
    });
  },

  openTaste: () => {
    const s = get();
    const o = s.tasteOffer;
    if (!o || s.phase !== "service" || s.taste || s.glossary || s.takeoverOffer || s.takeover) return;
    const band = bandOf(o.quality);
    const session: TasteSession = {
      ...o,
      band,
      startedAt: performance.now(),
      duration: band === "fine" ? TASTE_FINE_SECONDS : TASTE_SECONDS,
      resumePaused: s.paused,
    };
    const tally: TasteTally = {
      ...s.tasteTally,
      taken: s.tasteTally.taken + 1,
      nectar: s.tasteTally.nectar + (band === "nectar" ? 1 : 0),
      delight: s.tasteTally.delight + (band === "delight" ? 1 : 0),
      fine: s.tasteTally.fine + (band === "fine" ? 1 : 0),
      horror: s.tasteTally.horror + (band === "horror" ? 1 : 0),
      signature: s.tasteTally.signature + (o.signatureNoticed ? 1 : 0),
    };
    set({
      taste: session,
      tasteOffer: null,
      paused: true,
      tastedDishes: s.tastedDishes.includes(o.dish)
        ? s.tastedDishes
        : [...s.tastedDishes, o.dish],
      tasteTally: tally,
      tasteEcho: { table: o.table, at: s.serviceTime },
      events: appendServiceEvent(s.events, {
        kind: "taste",
        at: s.serviceTime,
        ticketId: o.ticketId,
        dish: o.dish,
        table: o.table,
        cookName: o.cookName,
        band,
        quality: o.quality,
        signature: o.signatureNoticed || undefined,
      }),
    });
    duckAmbience(TASTE_SECONDS);
    for (const cue of tasteCuePlan(band, o.cookName)) {
      const fire = () => {
        if (cue.kind === "cookCell") playCookCell(o.cookName, { pan: cue.pan, vol: cue.vol });
        else sfx(cue.kind, { pan: cue.pan, vol: cue.vol });
      };
      if (cue.at <= 0) fire();
      else setTimeout(fire, cue.at * 1000);
    }
    if (band !== "fine") {
      const ticketId = o.ticketId;
      setTimeout(() => {
        const cur = get();
        if (cur.taste?.ticketId !== ticketId) return;
        speakTaste(band, ticketId, verdictLine(o.dish, band), 0.4);
      }, 2450);
    }
  },

  closeTaste: () => {
    const s = get();
    if (!s.taste) return;
    set({ taste: null, paused: s.taste.resumePaused });
  },

  openTakeover: () => {
    const s = get();
    const o = s.takeoverOffer;
    if (!o || s.phase !== "service" || s.takeover || s.taste || s.glossary) return;
    const session: TakeoverSession = {
      ...o,
      startedAt: performance.now(),
      resumePaused: s.paused,
    };
    set({ takeover: session, takeoverOffer: null, paused: true });
    speakTakeover(o.kind);
  },

  closeTakeover: () => {
    const s = get();
    if (!s.takeover) return;
    set({ takeover: null, paused: s.takeover.resumePaused });
  },

  togglePause: () => {
    const s = get();
    if (s.phase !== "service" || s.glossary || s.taste || s.takeover) return;
    set({ paused: !s.paused });
  },

  toggleGlossary: () => {
    const s = get();
    if (s.taste || s.takeover) return;
    if (s.glossary) {
      set({
        glossary: false,
        paused: s.glossaryResume ? false : s.paused,
        glossaryResume: false,
      });
    } else {
      set({
        glossary: true,
        glossaryResume: s.phase === "service" && !s.paused,
        paused: s.phase === "service" ? true : s.paused,
      });
    }
  },

  dismissEndingCurtain: () => {
    const s = get();
    if (s.phase !== "ending" || !s.endingCurtain) return;
    sfx("bell");
    set({ endingCurtain: false });
  },

  theBackDoor: () => {
    const s = get();
    if (s.phase !== "title") return;
    sfx("boardTap");
    if (s.career.matClaimed) {
      set({ matDrop: Date.now(), matDropKind: "empty" });
      return;
    }
    const career = { ...s.career, cash: s.career.cash + 60, matClaimed: true };
    saveCareer(career, s.cooks);
    set({ career, matDrop: Date.now(), matDropKind: "cash" });
  },

  initPlatform: () => {
    initOg(
      () => {
        const s = get();
        if (s.phase === "service" && !s.paused) s.togglePause();
      },
      (muted) => setMasterMuted(muted),
    );
  },

  toggleFirstPerson: () => {
    const s = get();
    if (s.openingStep || s.guideTicketId != null) return;
    const next = !s.firstPerson;
    // taking the pass once is the answer to the offer — it doesn't come back
    set({ firstPerson: next, passOfferAt: next ? null : s.passOfferAt });
  },

  setAim: (aim) => {
    if (get().aim !== aim) set({ aim });
  },

  setStance: (to) => {
    const s = get();
    if (
      s.phase !== "service" ||
      s.paused ||
      s.glossary ||
      s.openingStep ||
      s.guideTicketId != null
    )
      return;
    if (s.stance === to) return;
    // the pass holds you on night 1 — from night 2, you walk the line
    if (s.career.night < 2) {
      set({
        feed: pushFeed(
          s.feed,
          "The pass holds you tonight. From night 2, you walk the line.",
          "info",
          "THE PASS",
        ),
      });
      return;
    }
    const cook1 =
      s.cooks.find((c) => c.station === 1 && !c.walkedOut)?.name ?? "THE LINE";
    const line =
      to === "pass"
        ? { text: "Back on the pass. Hands on the steel.", who: "THE PASS" }
        : to === "sauce"
          ? { text: "On the pan. The line leans in.", who: cook1 }
          : to === "sinks"
            ? {
                text: "Into the steam. The porter shifts over.",
                who: "THE PORTER",
              }
            : {
                text: "Through the door. The room turns.",
                who: "THE REGULARS",
              };
    // the morning remembers the walk — coming home is not a stop
    const lastWalk =
      to === "pass"
        ? s.career.lastWalk
        : {
            night: s.career.night,
            stops:
              s.career.lastWalk?.night === s.career.night &&
              s.career.lastWalk.stops.includes(to)
                ? s.career.lastWalk.stops
                : [
                    ...(s.career.lastWalk?.night === s.career.night
                      ? s.career.lastWalk.stops
                      : []),
                    to,
                  ],
          };
    // arriving mid-split with your own hands buys the pan four seconds
    let sauce = s.sauce;
    let feed = pushFeed(s.feed, line.text, "info", line.who);
    if (to === "sauce" && sauce) {
      const t = s.tickets.find(
        (x) => x.id === sauce!.ticketId && x.state === "plating",
      );
      if (t) {
        sauce = { ...sauce, until: sauce.until + 4 };
        const cook = s.cooks.find((c) => c.station === t.station);
        feed = pushFeed(
          feed,
          "Four more seconds — you're on the pan.",
          "good",
          cook?.name ?? "THE LINE",
        );
      }
    }
    set({
      stance: to,
      inspecting: false,
      sauce,
      feed,
      career: { ...s.career, lastWalk },
    });
  },

  stepStance: (dir) => {
    const s = get();
    const next =
      STANCE_ORDER[
        Math.min(3, Math.max(0, STANCE_ORDER.indexOf(s.stance) + dir))
      ];
    if (next && next !== s.stance) get().setStance(next);
  },

  smotherFire: (station) => {
    const s = get();
    if (s.phase !== "service" || s.paused) return;
    // from the keyboard there is no cursor: smother whatever is alight
    const burning = s.cooks.filter((c) => c.burning);
    if (station == null) {
      if (burning.length === 0) {
        set({
          feed: pushFeed(s.feed, "Nothing is on fire. Breathe.", "info", "THE PASS"),
        });
        return;
      }
      station = burning[0].station;
    }
    const cook = s.cooks.find((c) => c.station === station && c.burning);
    if (!cook) return;
    sfx("slam", { pan: STATION_PAN[station] ?? 0 });
    setTimeout(
      () => sfx("applause", { pan: STATION_PAN[station] ?? 0, vol: 0.7 }),
      250,
    );
    set({
      cooks: s.cooks.map((c) =>
        c === cook ? { ...c, burning: false, overloadT: 0 } : c,
      ),
      events: appendServiceEvent(s.events, {
        kind: "intervention",
        at: s.serviceTime,
        action: "smother",
        cookName: cook.name,
      }),
      feed: pushFeed(
        s.feed,
        `You smother the fire on ${cook.name}'s station with a hotel pan. Sizzling applause.`,
        "good",
        cook.name,
      ),
    });
  },
}));
