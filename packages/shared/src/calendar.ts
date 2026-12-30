/**
 * US equity session calendar (technical.md §7.1, §7.4; plan 3.5.1). US stock prices, the issuer's and Chainlink's, move 24/5:
 * pre-market 04:00–09:30 ET, regular 09:30–16:00, post-market 16:00–20:00 and overnight 20:00–04:00. A trading day D
 * therefore runs from 20:00 ET on the evening before D to 20:00 ET on D. Weekends and NYSE holidays have no session.
 *
 * The weekend boundary (Fri 20:00 → Sun 20:00 ET) is the assumption until the T2 feed watch confirms it (plan 0.3.5).
 * Early closes end the regular session at 13:00 ET; post-market is assumed to end four hours later, at 17:00.
 * Daylight saving comes from the IANA zone America/New_York (Intl), never from a fixed offset.
 */

export interface CalendarData {
  /** NYSE full-day closures, "YYYY-MM-DD" in ET. */
  holidays: readonly string[];
  /** NYSE early closes (regular session ends 13:00 ET). */
  earlyCloses: readonly string[];
  /** The last date the data covers; an alert fires when less than six months remain (plan 3.5.1). */
  coversUntil: string;
}

/** NYSE calendar for 2026 and 2027 (reviewed yearly). */
export const NYSE: CalendarData = {
  holidays: [
    "2026-01-01",
    "2026-01-19",
    "2026-02-16",
    "2026-04-03",
    "2026-05-25",
    "2026-06-19",
    "2026-07-03",
    "2026-09-07",
    "2026-11-26",
    "2026-12-25",
    "2027-01-01",
    "2027-01-18",
    "2027-02-15",
    "2027-03-26",
    "2027-05-31",
    "2027-06-18",
    "2027-07-05",
    "2027-09-06",
    "2027-11-25",
    "2027-12-24",
  ],
  earlyCloses: ["2026-11-27", "2026-12-24", "2027-11-26"],
  coversUntil: "2027-12-31",
};

const ET = "America/New_York";
const fmt = new Intl.DateTimeFormat("en-US", {
  timeZone: ET,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
  weekday: "short",
  hourCycle: "h23",
});

export interface EtParts {
  date: string; // YYYY-MM-DD
  weekday: number; // 0 Sunday … 6 Saturday
  minutes: number; // minutes since midnight ET
}

const WEEKDAYS: Record<string, number> = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };

/** Wall-clock time in New York for a UTC instant (ms). */
export function etParts(utcMs: number): EtParts {
  const p: Record<string, string> = {};
  for (const part of fmt.formatToParts(new Date(utcMs))) p[part.type] = part.value;
  return {
    date: `${p.year}-${p.month}-${p.day}`,
    weekday: WEEKDAYS[p.weekday ?? "Sun"] ?? 0,
    minutes: Number(p.hour) * 60 + Number(p.minute), // r1-ok: clock fields, not amounts
  };
}

/** The UTC instant of a New York wall-clock time (handles daylight saving). */
export function etToUtc(date: string, hh: number, mm: number): number {
  const [y, m, d] = date.split("-").map((x) => Number(x)); // r1-ok: date fields
  let guess = Date.UTC(y ?? 1970, (m ?? 1) - 1, d ?? 1, hh, mm) + 5 * 3_600_000;
  for (let i = 0; i < 3; i++) {
    const p = etParts(guess);
    const wantMinutes = hh * 60 + mm;
    const dayDiff = Math.round((Date.parse(`${date}T00:00:00Z`) - Date.parse(`${p.date}T00:00:00Z`)) / 86_400_000); // r1-ok: whole days
    const diff = dayDiff * 1440 + (wantMinutes - p.minutes);
    if (diff === 0) break;
    guess += diff * 60_000;
  }
  return guess;
}

function addDays(date: string, days: number): string {
  const t = Date.parse(`${date}T12:00:00Z`) + days * 86_400_000;
  return new Date(t).toISOString().slice(0, 10);
}

export type SessionKind = "pre" | "regular" | "post" | "overnight";
export type SessionStatus = { open: true; kind: SessionKind; tradingDate: string } | { open: false; reason: string };

/** Is a 24/5 session running at this instant (technical.md §7.4: the calendar, never feed freshness alone)? */
export function sessionAt(utcMs: number, cal: CalendarData = NYSE): SessionStatus {
  const p = etParts(utcMs);
  const tradingDate = p.minutes >= 20 * 60 ? addDays(p.date, 1) : p.date;
  const weekday = new Date(`${tradingDate}T12:00:00Z`).getUTCDay();
  if (weekday === 0 || weekday === 6) return { open: false, reason: "weekend" };
  if (cal.holidays.includes(tradingDate)) return { open: false, reason: "holiday" };
  if (p.minutes >= 20 * 60) return { open: true, kind: "overnight", tradingDate };
  const early = cal.earlyCloses.includes(tradingDate);
  const regularEnd = early ? 13 * 60 : 16 * 60;
  const postEnd = early ? 17 * 60 : 20 * 60;
  if (p.minutes < 4 * 60) return { open: true, kind: "overnight", tradingDate };
  if (p.minutes < 9 * 60 + 30) return { open: true, kind: "pre", tradingDate };
  if (p.minutes < regularEnd) return { open: true, kind: "regular", tradingDate };
  if (p.minutes < postEnd) return { open: true, kind: "post", tradingDate };
  return { open: false, reason: "early close" };
}

/** The regular session of a trading date, in UTC ms (for labels such as "prices from Fri 4:00 PM ET"). */
export function regularSessionUtc(date: string, cal: CalendarData = NYSE): { openMs: number; closeMs: number } {
  const early = cal.earlyCloses.includes(date);
  return { openMs: etToUtc(date, 9, 30), closeMs: etToUtc(date, early ? 13 : 16, 0) };
}

/** True when the loaded holiday data runs out within six months (an operations alert, plan 3.5.1). */
export function calendarNeedsUpdate(nowMs: number, cal: CalendarData = NYSE): boolean {
  return Date.parse(`${cal.coversUntil}T00:00:00Z`) - nowMs < 183 * 86_400_000;
}
