import { formatShares, formatUsd, speakShares, speakUsd } from "@app/shared";
import { displayTicker } from "../lib/display";

/**
 * A dollar amount in the display face with cents at half size (brand.md §5.2): $8,431<.28>. USDC raw units are
 * micro-dollars, so `usdcRaw` goes straight to the shared formatter (R1: bigint end to end). Screen readers get the
 * spoken form ("eight thousand … and twenty-eight cents", product.md §5.7) instead of the split digits (TC8.10).
 */
export function Money({ usdcRaw, size }: { usdcRaw: bigint; size?: "xl" | "lg" }) {
  const text = formatUsd(usdcRaw);
  const dot = text.lastIndexOf(".");
  return (
    <span className={size === "xl" ? "money money-xl" : size === "lg" ? "money money-lg" : "money"}>
      <span aria-hidden="true">
        {text.slice(0, dot)}
        <span className="cents">{text.slice(dot)}</span>
      </span>
      <span className="visually-hidden">{speakUsd(usdcRaw)}</span>
    </span>
  );
}

/**
 * A share amount and its ticker, "0.106 AAPL" (shares for display only, R4: raw × multiplier, cut to `decimals`),
 * read aloud as "zero point one zero six shares of AAPL".
 */
export function Shares({
  raw,
  multiplierWad,
  ticker,
  decimals = 3,
}: {
  raw: bigint;
  multiplierWad: bigint;
  ticker: string;
  decimals?: number;
}) {
  return (
    <span>
      <span aria-hidden="true">
        {formatShares(raw, multiplierWad, decimals)} {displayTicker(ticker)}
      </span>
      <span className="visually-hidden">{speakShares(raw, multiplierWad, ticker, decimals)}</span>
    </span>
  );
}
