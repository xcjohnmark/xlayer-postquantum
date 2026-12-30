"use client";

import type { MarketNow } from "../lib/market";
import { useMarket } from "../lib/useMarket";

/** "US market open" / "Closed · prices from Fri 4:00 PM ET": the disc shows the sky, the words carry the meaning. */
export function MarketChip({ market }: { market?: MarketNow }) {
  const live = useMarket();
  const m = market ?? live;
  if (!m) return <span className="market skeleton skeleton-text" aria-hidden="true" />;
  return (
    <span className="market" data-state={m.state}>
      <i />
      {m.label}
    </span>
  );
}
