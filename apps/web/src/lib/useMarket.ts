"use client";

import { useEffect, useState } from "react";
import { type MarketNow, marketNow } from "./market";

/**
 * The market state from the clock and the holiday calendar, refreshed every minute. `null` until mounted: the static
 * HTML can't know the time, so the cap shows public/boot.js's guess until then.
 */
export function useMarket(): MarketNow | null {
  const [now, setNow] = useState<MarketNow | null>(null);
  useEffect(() => {
    const tick = () => setNow(marketNow(Date.now()));
    tick();
    const id = setInterval(tick, 60_000);
    return () => clearInterval(id);
  }, []);
  return now;
}
