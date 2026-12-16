/** The day streak: one finished service a day keeps it.
 *  One missed day is forgiven (the streak freezes), two in a row reset it to
 *  one. It lives under its own key — the daily arcade writes no career, so the
 *  habit cannot ride on mem-career. */

export const DAYS_KEY = "mem-days";
/** a late service finishes after midnight; the day turns at 3am local time */
export const DAY_GRACE_HOURS = 3;
export const PLAQUE_AT = 7;

export type DayRecord = {
  /** YYYY-MM-DD of the last finished service, after the grace shift */
  last: string;
  streak: number;
  best: number;
  /** the seven-day plaque, earned once and kept even through a reset */
  plaque: boolean;
};

export function dayKeyFor(
  now: number | Date = Date.now(),
  graceHours = DAY_GRACE_HOURS,
): string {
  const ms = typeof now === "number" ? now : now.getTime();
  return new Date(ms - graceHours * 3_600_000).toISOString().slice(0, 10);
}

function daysBetween(a: string, b: string): number {
  return Math.round(
    (Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / 86_400_000,
  );
}

export function recordDayPlayed(
  rec: DayRecord | null,
  key: string,
): DayRecord {
  if (!rec) return { last: key, streak: 1, best: 1, plaque: false };
  if (key === rec.last) return rec;
  const gap = daysBetween(rec.last, key);
  // a clock that moved backwards is not a missed day
  if (gap <= 0) return rec;
  const streak =
    gap === 1
      ? rec.streak + 1
      : gap === 2
        ? rec.streak // one missed day is forgiven — it freezes, not falls
        : 1;
  return {
    last: key,
    streak,
    best: Math.max(rec.best, streak),
    plaque: rec.plaque || streak >= PLAQUE_AT,
  };
}

/** the streak a title screen may still claim: alive through one missed day */
export function liveStreak(rec: DayRecord | null, today: string): number {
  if (!rec) return 0;
  return daysBetween(rec.last, today) > 2 ? 0 : rec.streak;
}

export function loadDayRecord(): DayRecord | null {
  try {
    const raw = localStorage.getItem(DAYS_KEY);
    if (!raw) return null;
    const p = JSON.parse(raw);
    if (typeof p?.last !== "string" || typeof p?.streak !== "number")
      return null;
    return {
      last: p.last,
      streak: p.streak,
      best: p.best ?? p.streak,
      plaque: !!p.plaque,
    };
  } catch {
    return null;
  }
}

export function saveDayRecord(rec: DayRecord): void {
  try {
    localStorage.setItem(DAYS_KEY, JSON.stringify(rec));
  } catch {
    /* private mode — the streak just does not survive the tab */
  }
}
