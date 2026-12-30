"use client";

import { Cap } from "../../components/Cap";
import { HomeView } from "../../components/HomeView";
import { MarketChip } from "../../components/MarketChip";
import { Money } from "../../components/Money";
import { Nav } from "../../components/Nav";
import type { CapState, MarketNow } from "../../lib/market";
import { ComponentsGallery } from "./Components";

// Sample values for the gallery only, as on docs/brand/system/shell.html. Never shown in the product.
const SAMPLE = {
  kind: "ready" as const,
  spendableUsdcRaw: 8_431_280_000n,
  cashUsdcRaw: 125_000_000n,
  stocks: [
    {
      token: "0x943bf64d566c32a2bcd41ac92fb63c111cc9de8f",
      ticker: "AAPLx",
      sharesAmount: 21_400_000_000_000_000_000n,
      valueUsdcRaw: 4_866_570_000n,
    },
    {
      token: "0xc3fdbe3a68ee5de461d30415a8165cf9aefe1171",
      ticker: "TSLAx",
      sharesAmount: 18_000_000_000_000_000_000n,
      valueUsdcRaw: 2_541_600_000n,
    },
  ],
};

const STATES: { state: CapState; label: string }[] = [
  { state: "pre", label: "Pre-market · opens 9:30 AM ET" },
  { state: "open", label: "US market open" },
  { state: "after", label: "After hours" },
  { state: "closed", label: "Closed · prices from Fri 4:00 PM ET" },
];

export function Gallery() {
  const after: MarketNow = { state: "after", label: "After hours" };
  return (
    <div className="shell">
      <Nav />
      <main className="main">
        <HomeView data={SAMPLE} market={after} />
        <div className="content">
          <div className="content-in stack-panels">
            <h2 className="h2">Skies</h2>
            {STATES.map((m) => (
              <Cap key={m.state} state={m.state}>
                <div className="top">
                  <MarketChip market={m} />
                </div>
                <Money usdcRaw={1_234_560_000n} size="lg" />
              </Cap>
            ))}
            <h2 className="h2">Home states</h2>
            <HomeView data={{ kind: "loading" }} market={after} />
            <HomeView data={{ kind: "signed-out" }} market={after} />
            <HomeView data={{ kind: "error" }} market={after} onRetry={() => undefined} />
            <ComponentsGallery />
          </div>
        </div>
      </main>
    </div>
  );
}
