import { criticAssessment, type CriticPersona } from "./critics";
import type { ServiceEvent, FolkloreOutcome } from "./serviceEvents";
import type { TasteTally } from "./taste";

export interface ReviewFacts {
  night: number;
  stars: number;
  served: number;
  sentBack: number;
  screams: number;
  smashed: number;
  misses: number;
  complaints: number;
  walkoutNames: string[];
  spotted: boolean;
  criticServed: number;
  criticAvg: number;
  criticAvgHospitality: number;
  avgQuality: number;
  avgHospitality: number;
  events: readonly ServiceEvent[];
  folkloreOutcome: FolkloreOutcome | null;
  persona: CriticPersona;
  isFinalNight: boolean;
  /** one 150s daily slice — no tomorrow in this kitchen */
  arcade?: boolean;
  /** the one that got away: a near-miss walkout, seconds from the pass */
  gotAway?: { dish: string; table: number } | null;
  /** the first bite: what the room tasted, optional, absent means never offered */
  tasted?: TasteTally;
}

export interface ServiceStory {
  headline: string;
  incident: string;
  consequence: string;
  criticVerdict: string;
  folkloreLine?: string;
  cover?: string;
}

export function buildServiceStory(f: ReviewFacts): ServiceStory {
  let headline: string, incident: string, consequence: string;
  const rescue = [...f.events].reverse().find((e) => e.kind === "rescue");
  if (f.walkoutNames.length) {
    const names = f.walkoutNames.join(" & ");
    headline = f.stars > 0 ? "THE STARS HAVE A COST" : "THE BRIGADE PAID THE PRICE";
    incident = `${names} walked out before service ended. ${f.served} dishes reached the room; ${f.walkoutNames.length === 1 ? "the empty station belongs" : "the empty stations belong"} in the review too.`;
    consequence = `${names} will carry another trauma scar into tomorrow. Family meal is your first chance to help.`;
  } else if (f.spotted && f.criticServed === 0) {
    headline = "SPOTTED. NEVER SERVED.";
    incident = "You identified the inspector, but no plate reached their table.";
    consequence =
      "Tomorrow, identifying the inspector is only the beginning. Their order still needs a place on the pass.";
  } else if (f.smashed >= 3) {
    headline = "THE CROCKERY MADE THE NEWS";
    incident = `${f.smashed} plates hit the tiles. ${f.served} dishes reached the room, and every cook stayed through service.`;
    consequence = `The breakage bill takes £${f.smashed * 12} from tonight’s takings. That money cannot buy tomorrow’s ingredients.`;
  } else if (rescue?.kind === "rescue") {
    headline = `${rescue.cookName} HELD THE LINE`;
    incident =
      rescue.action === "catch"
        ? `${rescue.cookName} caught the ${rescue.dish ?? "plate"} before it hit the floor.`
        : rescue.action === "whisk"
          ? `${rescue.cookName} saved the ${rescue.dish ?? "sauce"} before it went out split.`
          : `${rescue.cookName} looked at the door, then stayed to finish service.`;
    consequence = `Tomorrow’s coaching is a chance to acknowledge ${rescue.cookName}.`;
  } else if (f.misses > 0) {
    headline = "THE ROOM RAN OUT OF PATIENCE";
    incident = `${f.misses} order${f.misses === 1 ? "" : "s"} expired before delivery. ${f.served} dishes made it through.${
      f.gotAway ? ` The ${f.gotAway.dish} for table ${f.gotAway.table} was seconds from the pass when the door took it.` : ""
    }`;
    consequence = "Tomorrow, watch the oldest docket before adding another order to the pass.";
  } else if (f.screams === 0 && f.served >= 8) {
    headline = "A SERVICE WITHOUT SHOUTING";
    incident = `${f.served} dishes served without a shout. ${
      f.smashed
        ? `${f.smashed} plate${f.smashed === 1 ? "" : "s"} still hit the tiles.`
        : "Every cook stayed to the end."
    }`;
    consequence = "Tomorrow brings another service. The brigade you kept together comes with you.";
  } else {
    headline = f.served > 0 ? "SERVICE, ON THE RECORD" : "A ROOM STILL WAITING";
    incident = `${f.served} dishes served, ${f.sentBack} sent back, ${f.smashed} smashed. ${f.screams} shout${f.screams === 1 ? "" : "s"} from the pass.`;
    consequence = "Before tomorrow’s doors open, check who needs rest and what the kitchen can afford.";
  }
  if (f.arcade) {
    consequence =
      "Resets at midnight UTC, no save. The nine-night season is where tonight becomes a career.";
  } else if (f.isFinalNight) {
    consequence = "The residency ends here. Your final accounts include tonight’s service.";
  }
  const o = f.folkloreOutcome;
  const folkloreLine = o
    ? `Table ${o.table}, ${o.test} test: ${
        o.result === "allowed"
          ? "you let them post"
          : o.result === "refired"
            ? "re-fired on the house"
            : o.result === "expired"
              ? "went unanswered"
              : o.result
      }.`
    : undefined;
  const tasted = f.tasted;
  if (tasted && tasted.taken > 0) {
    const beats = [
      tasted.nectar ? `${tasted.nectar} nectar` : "",
      tasted.delight ? `${tasted.delight} delight` : "",
      tasted.fine ? `${tasted.fine} fine` : "",
      tasted.horror ? `${tasted.horror} horror` : "",
    ].filter(Boolean);
    incident += ` You tasted ${tasted.taken} plate${tasted.taken === 1 ? "" : "s"} with the room${
      beats.length ? ` — ${beats.join(", ")}` : ""
    }${tasted.signature ? `; the herb finish was noticed ×${tasted.signature}` : ""}.`;
  }
  return {
    headline,
    incident,
    consequence,
    criticVerdict: criticAssessment(f.persona, f),
    folkloreLine,
    cover: f.stars >= 4 ? `GRIDDLE — NIGHT ${f.night}: ${headline}` : undefined,
  };
}

/** A bad night owes the player one plain sentence about what to do differently.
 *  The review already says what happened; this is the fix, in Petra's voice.
 *  Returns null on nights that don't need coaching. */
export function petraCoachingNote(f: {
  stars: number;
  walkouts: number;
  misses: number;
  smashed: number;
  served: number;
}): string | null {
  if (f.stars > 1) return null;
  if (f.walkouts > 0)
    return "Call tickets in ones. A station drowns at three, and a drowning station burns — and then it leaves.";
  if (f.misses > 0)
    return "The rail is not a shelf. Oldest docket first: call it, fire it, judge it. Then the next one.";
  if (f.smashed > 0)
    return "The tiles cost £12 a plate. Send it back instead — it comes out golden the second time.";
  if (f.served < 5)
    return "Inspect before you judge. The plate tells you everything; you only have to look.";
  return null;
}

/** One night's accounts — shared by continueNext (which applies them) and the
 *  review (which needs to know whether tonight is really the last). */
export function nightAccounts(a: {
  covers: number;
  price: number;
  walkedOut: number;
  cooks: number;
  smashed: number;
  betCash: number;
  cash: number;
  debtTake: number;
}): { covers: number; food: number; wages: number; rent: number; breakage: number; net: number; nextCash: number } {
  const covers = a.covers * a.price;
  // every plate was bought before it was sold — the supplier takes a third
  const food = Math.round(covers * 0.28);
  // walked-out cooks still expect half pay — storming off doesn't kill the bill
  const wages = 30 * (a.cooks - a.walkedOut) + 15 * a.walkedOut;
  // the rent scales with the room: a stall costs pennies, a name costs more.
  // this is what makes a bad night actually hurt instead of merely disappoint.
  const rent = a.price * 10;
  const breakage = a.smashed * 12;
  const net = covers - food - wages - rent - breakage;
  const nextCash = a.cash + net + a.betCash - a.debtTake;
  return { covers, food, wages, rent, breakage, net, nextCash };
}

/** The story, spoken or pasted: one flat narration of what actually happened. */
export function reviewNarration(review: {
  headline?: string;
  incident: string;
  consequence: string;
  criticVerdict?: string;
  folkloreLine?: string;
  vowLine?: string;
  betLine?: string;
  avgQuality?: number;
  avgHospitality?: number;
  foodStars?: number;
  hospitalityStars?: number;
  brigadeStars?: number;
  penalties?: number;
}): string {
  const score = review.avgQuality === undefined || review.avgHospitality === undefined
    ? undefined
    : `Food ${Math.round(review.avgQuality)} (${review.foodStars ?? 0}/3 stars); hospitality ${Math.round(review.avgHospitality)} (${review.hospitalityStars ?? 0}/1); brigade ${review.brigadeStars ?? 0}/1; penalties ${review.penalties ?? 0}.`;
  return [
    review.headline,
    review.incident,
    review.consequence,
    score,
    review.criticVerdict,
    review.folkloreLine,
    review.vowLine,
    review.betLine,
  ]
    .filter(Boolean)
    .join(" ");
}
