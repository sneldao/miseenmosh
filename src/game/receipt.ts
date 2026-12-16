import type { Review } from "./state";

/** where a shared receipt sends people — the public game page */
export const PLAY_URL = "https://opengame.io/@papa/mise-en-mosh";

export type ReceiptContext = {
  arcade: boolean;
  dailyKey: string | null;
  night: number;
  venue: string;
  narration: string;
  signature: string;
  /** the day streak, 0 when there is none to claim */
  dayStreak?: number;
};

const MONTHS = [
  "Jan", "Feb", "Mar", "Apr", "May", "Jun",
  "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
];

/** one line safe to paste anywhere: the result and the streak, no plate,
 *  no names — the narration below it stays for people who watch the game */
export function shareLine(r: Review, ctx: ReceiptContext, now: Date): string {
  const date = `${now.getDate()} ${MONTHS[now.getMonth()]}`;
  const bits = [
    `${"★".repeat(r.stars)}${"☆".repeat(5 - r.stars)}`,
    date,
    `streak ×${r.bestStreak}`,
  ];
  if (ctx.dayStreak) bits.push(`day ${ctx.dayStreak}`);
  return `SHARE — Mise en Mosh · ${bits.join(" · ")} · beat it: ${PLAY_URL}`;
}

/** the beats worth naming on the card, rarest first, capped so it stays a
 *  receipt and not a scoreboard. */
export function namedMoments(r: Review): string[] {
  const m: string[] = [];
  if (r.spotted) m.push("CLOCKED THE INSPECTOR");
  if (r.stars === 5) m.push("FIVE STARS");
  if (r.silent) m.push("SILENT SERVICE");
  if (r.tasted && r.tasted.signature > 0)
    m.push(`SIGNATURE NOTICED ×${r.tasted.signature}`);
  if (r.bestStreak >= 8) m.push(`STREAK ×${r.bestStreak}`);
  if (r.covers >= 8 && r.walkouts === 0) m.push("BRIGADE INTACT");
  if (r.covers >= 8 && r.sentBack === 0) m.push("NOTHING SENT BACK");
  if (r.covers >= 8 && r.smashed === 0) m.push("NOTHING SMASHED");
  return m.slice(0, 4);
}

export function receiptText(
  r: Review,
  ctx: ReceiptContext,
  now = new Date(),
): string {
  const header = ctx.dailyKey
    ? `MISE EN MOSH — TODAY'S SERVICE ${ctx.dailyKey} (${ctx.venue})`
    : ctx.arcade
      ? `MISE EN MOSH — ARCADE SLICE (${ctx.venue})`
      : `MISE EN MOSH — night ${ctx.night} review (${now.toDateString()})`;
  const stats =
    `food ${Math.round(r.avgQuality)}/100 (${r.foodStars}/3 stars) · ` +
    `hospitality ${Math.round(r.avgHospitality)}/100 (${r.hospitalityStars}/1) · ` +
    `brigade ${r.brigadeStars}/1 · penalties −${r.penalties}\n` +
    `${r.covers} covers · ${r.misses} orders expired · ${r.sentBack} sent back · ` +
    `${r.complaints} complaints · ${r.smashed} smashed · ${r.walkouts} walkouts · ${r.screams} screams · ` +
    `streak ×${r.bestStreak} · inspector ${r.spotted ? "CLOCKED" : "missed"}`;
  const moments = namedMoments(r);
  const t = r.tasted;
  const bites =
    t && t.taken > 0
      ? `FIRST BITES — ${t.taken} taken (${[
          t.nectar ? `${t.nectar} nectar` : "",
          t.delight ? `${t.delight} delight` : "",
          t.fine ? `${t.fine} fine` : "",
          t.horror ? `${t.horror} horror` : "",
        ]
          .filter(Boolean)
          .join(" · ")})\n`
      : "";
  return (
    `${shareLine(r, ctx, now)}\n` +
    `${header}\n` +
    `${"★".repeat(r.stars)}${"☆".repeat(5 - r.stars)}\n` +
    `${ctx.narration}\n` +
    (r.themeLine ? `${r.themeLine}\n` : "") +
    (moments.length ? `MOMENTS — ${moments.join(" · ")}\n` : "") +
    bites +
    `HOUSE SIGNATURE — ${ctx.signature}\n` +
    `${stats}\n` +
    `Beat my pass — ${PLAY_URL}`
  );
}
