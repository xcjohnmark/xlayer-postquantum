"use client";

import { WAD } from "@app/shared";
import { useMemo } from "react";
import { type HomeData, HomeView } from "../../components/HomeView";
import { Nav } from "../../components/Nav";
import type { RangeKey } from "../../lib/chartWords";
import type { Moment } from "../../lib/worth";
import { ComponentsGallery } from "./Components";

// Sample values for the gallery only, as in docs/brand/v2. Never shown in the product.
const AAPL = "0x943bf64d566c32a2bcd41ac92fb63c111cc9de8f";
const TSLA = "0xc3fdbe3a68ee5de461d30415a8165cf9aefe1171";
const SAMPLE = {
  kind: "ready",
  spendableUsdcRaw: 8_431_280_000n,
  cashUsdcRaw: 125_000_000n,
  stocks: [
    {
      token: AAPL,
      ticker: "AAPLx",
      sharesAmount: (214n * WAD) / 10n,
      valueUsdcRaw: 4_866_570_000n,
      shareE8: 22_741_000_000n,
    },
    { token: TSLA, ticker: "TSLAx", sharesAmount: 18n * WAD, valueUsdcRaw: null, shareE8: null },
  ],
} satisfies HomeData;

/** A day of made-up prices for the first listed stock. */
const day = (): Moment[] =>
  Array.from({ length: 97 }, (_, i) => ({
    block: BigInt(i),
    time: 1_767_000_000 + i * 900,
    priceE8: [22_500_000_000n + BigInt(((i * 37) % 11) * (i % 7) * 4_000_000)],
    rateWad: [WAD],
    held: [],
  }));

const noop = () => undefined;

export function Gallery() {
  const moments = useMemo(day, []);
  const line = {
    range: "1D" as RangeKey,
    onRange: noop,
    history: { moments },
    failed: false,
    items: [],
    nameOf: noop,
  };
  return (
    <div className="shell">
      <Nav />
      <main className="main">
        <HomeView data={SAMPLE} line={line} onAdd={noop} />
        <div className="content">
          <div className="content-in stack-panels">
            <h2 className="h2">Home states</h2>
            <HomeView data={{ kind: "loading" }} />
            <HomeView data={{ kind: "signed-out" }} />
            <HomeView data={{ kind: "ready", spendableUsdcRaw: 0n, cashUsdcRaw: 0n, stocks: [] }} onAdd={noop} />
            <HomeView data={{ kind: "error" }} onRetry={noop} />
            <ComponentsGallery />
          </div>
        </div>
      </main>
    </div>
  );
}
