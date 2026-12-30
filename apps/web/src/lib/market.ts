import { etParts, etToUtc, regularSessionUtc, type SessionStatus, sessionAt } from "@app/shared";

/** The sky cap's state (brand.md §4.5): dawn pre-market, day open, dusk after hours, night closed. */
export type CapState = "pre" | "open" | "after" | "closed";

export function capState(s: SessionStatus): CapState {
  if (!s.open) return "closed";
  if (s.kind === "pre") return "pre";
  if (s.kind === "regular") return "open";
  if (s.kind === "post") return "after";
  return "closed"; // overnight: the reference price is still the last close
}

const DAY_MS = 86_400_000;
const etTime = new Intl.DateTimeFormat("en-US", {
  timeZone: "America/New_York",
  weekday: "short",
  hour: "numeric",
  minute: "2-digit",
});

const isTradingDay = (date: string) => sessionAt(etToUtc(date, 12, 0)).open;

/** The last regular close at or before `nowMs`, as "Fri 4:00 PM ET" (product.md §5.3, Market chip). */
export function lastCloseLabel(nowMs: number): string {
  for (let back = 0; back < 14; back++) {
    const date = etParts(nowMs - back * DAY_MS).date;
    if (!isTradingDay(date)) continue;
    const { closeMs } = regularSessionUtc(date);
    if (closeMs <= nowMs) return `${etTime.format(closeMs)} ET`;
  }
  return "the last close";
}

export interface MarketNow {
  state: CapState;
  label: string;
}

export function marketNow(nowMs: number): MarketNow {
  const state = capState(sessionAt(nowMs));
  const label =
    state === "pre"
      ? "Pre-market · opens 9:30 AM ET"
      : state === "open"
        ? "US market open"
        : state === "after"
          ? "After hours"
          : `Closed · prices from ${lastCloseLabel(nowMs)}`;
  return { state, label };
}
