"use client";

import type { ReactNode } from "react";
import type { CapState } from "../lib/market";
import { useMarket } from "../lib/useMarket";

/**
 * The sky cap (brand.md §4.5, §9.1): tops every app screen with the status-bar area, the app bar and the headline. Its
 * sky is the market state; it stays a dark sky in light mode. `state` is for the gallery; screens follow the clock.
 */
export function Cap({ state, children }: { state?: CapState; children: ReactNode }) {
  const market = useMarket();
  const s = state ?? market?.state;
  return (
    <header className="cap" data-state={s}>
      <div className="cap-in">{children}</div>
    </header>
  );
}
