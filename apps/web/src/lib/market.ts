import { type SessionStatus, sessionAt } from "@app/shared";

/** What the US market is doing now. */
export type MarketState = "pre" | "open" | "after" | "closed";

export function marketState(s: SessionStatus): MarketState {
  if (!s.open) return "closed";
  if (s.kind === "pre") return "pre";
  if (s.kind === "regular") return "open";
  if (s.kind === "post") return "after";
  return "closed"; // overnight: the reference price is still the last close
}

export interface MarketNow {
  state: MarketState;
  label: string;
}

const LABEL: Record<MarketState, string> = {
  pre: "Opens 9:30 AM ET",
  open: "US market open",
  after: "US market after hours",
  closed: "US market closed",
};

export function marketNow(nowMs: number): MarketNow {
  const state = marketState(sessionAt(nowMs));
  return { state, label: LABEL[state] };
}
