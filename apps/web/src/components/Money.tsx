import { formatShares, formatUsd, speakShares, speakUsd } from "@app/shared";
import { displayTicker } from "../lib/display";
import { useHidden } from "../lib/hidden";
import { Mine } from "./Mine";

/**
 * Text whose digits roll when they change (brand.md §5.3). The real digits stay in the page; components.css draws the
 * moving strip behind them. Places are counted from the right, so $99 → $100 rolls the digits that were already there.
 */
export function Roll({ text }: { text: string }) {
  const chars = [...text];
  return (
    <>
      {chars.map((c, i) => {
        const place = chars.length - i;
        return /\d/.test(c) ? (
          <span key={place} className="dg" data-n={c}>
            {c}
          </span>
        ) : (
          <span key={`${place}${c}`}>{c}</span>
        );
      })}
    </>
  );
}

/**
 * A dollar amount, cents the same size as dollars (brand.md §5.3). USDC raw units are micro-dollars, so `usdcRaw` goes
 * straight to the shared formatter (R1: bigint end to end). With a size it is set in the display face and its digits
 * roll. Screen readers get the spoken form ("eight thousand … and twenty-eight cents", product.md §5.7; TC8.10).
 */
export function Money({
  usdcRaw,
  size,
  mine,
}: {
  usdcRaw: bigint;
  size?: "xl" | "lg" | "md";
  /** What the person owns, which they can hide. */
  mine?: boolean;
}) {
  const text = formatUsd(usdcRaw);
  // Long amounts are set smaller. Marks never are, or their size would say something.
  const hidden = useHidden() && mine;
  const shown = (
    <>
      <span aria-hidden="true">{size ? <Roll text={text} /> : text}</span>
      <span className="visually-hidden">{speakUsd(usdcRaw)}</span>
    </>
  );
  const name =
    size === "xl" ? "money money-xl" : size === "lg" ? "money money-lg" : size === "md" ? "money money-md" : undefined;
  return (
    <span className={name} data-long={size === "xl" && text.length > 10 && !hidden ? "" : undefined}>
      {mine ? <Mine count={5}>{shown}</Mine> : shown}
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

/** What is left after it, in lime: it is still yours (brand.md §4.3). */
export const Keep = ({ left }: { left?: { label: string; value: string } | undefined }) =>
  left ? (
    <div className="keep">
      <span>{left.label}</span>
      <b>
        <Mine>{left.value}</Mine>
      </b>
    </div>
  ) : null;

/** Any figure whose digits roll, read aloud whole. */
export function Figure({ text, className }: { text: string; className?: string }) {
  return (
    <span className={className}>
      <span aria-hidden="true">
        <Roll text={text} />
      </span>
      <span className="visually-hidden">{text}</span>
    </span>
  );
}
