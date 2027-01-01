"use client";

import type { MarketNow } from "../lib/market";
import { useMarket } from "../lib/useMarket";

/** "US market open": a full, half or empty disc, and the words that carry the meaning (brand.md §9). */
export function MarketChip({ market }: { market?: MarketNow }) {
  const live = useMarket();
  const m = market ?? live;
  if (!m) return <span className="market" aria-hidden="true" />;
  return (
    <span className="market" data-state={m.state}>
      <i />
      {m.label}
    </span>
  );
}
