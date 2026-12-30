import {
  type Address,
  ceilDiv,
  formatShares,
  pouchFee,
  rawNeededForUsdc,
  STOCKS,
  valueUsdcRaw,
  WAD,
} from "@app/shared";
import { displayTicker } from "../../lib/display";

/**
 * Sample money for the site's phones. Round made-up prices, never shown as a stock's price and labelled as samples on
 * the page (plan W1.4); the maths is the app's own (packages/shared, R1–R8).
 */
export interface SampleStock {
  token: Address;
  ticker: string;
  raw: bigint;
  priceE8: bigint;
}

function sample(ticker: string, raw: bigint, priceE8: bigint): SampleStock {
  const stock = STOCKS.find((s) => s.ticker === ticker);
  if (!stock) throw new Error(`${ticker} is not on the allowlist`);
  return { token: stock.token, ticker, raw, priceE8 };
}

export const AAPL = sample("AAPLx", 10_000_000_000_000_000_000n, 20_000_000_000n);
export const MSFT = sample("MSFTx", 20_000_000_000_000_000_000n, 15_000_000_000n);
export const TSLA = sample("TSLAx", 5_000_000_000_000_000_000n, 30_000_000_000n);

/** What the sample account holds before anything is paid. */
export const HELD = [AAPL, MSFT, TSLA];

/** "0.1206 AAPL", cut to 4 decimals. One sample token is one share. */
export const shares = (raw: bigint, s: SampleStock) => `${formatShares(raw, WAD, 4)} ${displayTicker(s.ticker)}`;

export interface SamplePayment {
  who: string;
  usdcRaw: bigint;
  feeUsdcRaw: bigint;
  stock: SampleStock;
  soldRaw: bigint;
  keepRaw: bigint;
}

/** What paying `usdcRaw` from a sample stock costs: the fee on top, and the shares sold rounded up (R6). */
export function samplePayment(who: string, usdcRaw: bigint, stock: SampleStock): SamplePayment {
  const feeUsdcRaw = pouchFee(usdcRaw);
  const soldRaw = rawNeededForUsdc(usdcRaw + feeUsdcRaw, stock.priceE8);
  return { who, usdcRaw, feeUsdcRaw, stock, soldRaw, keepRaw: stock.raw - soldRaw };
}

export const CAFE = samplePayment("Café Mila", 24_000_000n, AAPL);
export const KOFI = samplePayment("@kofi", 25_000_000n, TSLA);

export interface SampleHome {
  stocks: (SampleStock & { valueUsdcRaw: bigint })[];
  spendableUsdcRaw: bigint;
}

/** Home after some payments: each payment's stock drops to what it keeps. */
export function sampleHome(payments: readonly SamplePayment[]): SampleHome {
  const stocks = HELD.map((s) => {
    const raw = payments.find((p) => p.stock === s)?.keepRaw ?? s.raw;
    return { ...s, raw, valueUsdcRaw: valueUsdcRaw(raw, s.priceE8) };
  });
  return { stocks, spendableUsdcRaw: stocks.reduce((sum, s) => sum + s.valueUsdcRaw, 0n) };
}

/** Shares sold, for display: rounded up to 4 decimals, so the preview never shows less than is sold. */
export const soldForDisplay = (raw: bigint) => ceilDiv(raw, 100_000_000_000_000n) * 100_000_000_000_000n;
