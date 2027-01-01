/** What a chart says: when a moment was, how long a range is, and when the US market was shut. */

import { sessionAt } from "@app/shared";

export type RangeKey = "1D" | "4D" | "1W" | "1M" | "All";
export const HOME_RANGES = ["1D", "4D", "1W", "1M"] as const;
export const STOCK_RANGES = ["1D", "4D", "1W", "1M", "All"] as const;

export const RANGE_WORDS: Record<RangeKey, string> = {
  "1D": "past 24 hours",
  "4D": "past 4 days",
  "1W": "past week",
  "1M": "past month",
  All: "since the start",
};

const date = (time: number) => new Date(time * 1000);
const clock = (time: number) => date(time).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
const month = (time: number) => date(time).toLocaleDateString("en-US", { month: "short", day: "numeric" });

/** "Yesterday, 2:15 PM", "Mon, 2:15 PM" or "Dec 9", in the reader's own time zone. */
export function whenWas(range: RangeKey, time: number, now: number): string {
  if (range === "1D") {
    return `${date(time).toDateString() === date(now).toDateString() ? "Today" : "Yesterday"}, ${clock(time)}`;
  }
  if (range === "1M" || range === "All") return month(time);
  return `${date(time).toLocaleDateString("en-US", { weekday: "short" })}, ${clock(time)}`;
}

/** "since yesterday, 2:15 PM", "since Sunday" or "since Dec 9". */
export function sinceWhen(range: RangeKey, start: number, now: number): string {
  if (range === "1D") return `since ${whenWas(range, start, now).replace(/^[TY]/, (c) => c.toLowerCase())}`;
  if (range === "4D") return `since ${date(start).toLocaleDateString("en-US", { weekday: "long" })}`;
  return `since ${month(start)}`;
}

/** Outside the US market's own hours, when prices come from trading on X Layer alone. */
export function marketShut(time: number): boolean {
  const s = sessionAt(time * 1000);
  return !(s.open && s.kind === "regular");
}

/**
 * Stretches to mark as shut, as pairs of places on the line. On one day, the hours outside the session; on longer ranges
 * only weekends and holidays, since a stripe for every night would be noise. None beyond a week.
 */
export function shutSpans(range: RangeKey, times: readonly number[]): [number, number][] {
  if (range === "1M" || range === "All") return [];
  const out: [number, number][] = [];
  times.forEach((t, i) => {
    if (i === times.length - 1 || !(range === "1D" ? marketShut(t) : !sessionAt(t * 1000).open)) return;
    const last = out.at(-1);
    if (last?.[1] === i) last[1] = i + 1;
    else out.push([i, i + 1]);
  });
  return out;
}
