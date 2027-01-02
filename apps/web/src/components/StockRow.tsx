import { formatShares, formatUsd, type StockConfig, WAD } from "@app/shared";
import { displayTicker } from "../lib/display";
import { percentText } from "../lib/worth";
import { Mine } from "./Mine";
import { Way } from "./Moved";
import { StockTile } from "./StockTile";

/** A stock, what one share costs, and how that moved in a day. */
export function StockRow({
  stock,
  shares,
  move,
}: {
  stock: StockConfig;
  /** What the account holds, multiplier applied, 18 decimals. */
  shares?: bigint | undefined;
  move: { e8: bigint; growthWad: bigint | null } | null | undefined;
}) {
  return (
    // A plain link: /stocks/{token} is served through the _redirects rewrite, not the client router.
    <a className="row" href={`/stocks/${stock.token}`}>
      <StockTile token={stock.token} />
      <span className="row-main">
        <b className="ticker">{displayTicker(stock.ticker)}</b>
        <small>
          Tracks {stock.name}
          {shares ? (
            <>
              , <Mine>{formatShares(shares, WAD)}</Mine> shares
            </>
          ) : null}
        </small>
      </span>
      <span className="row-end">
        {move ? (
          <>
            <span className="strong">{formatUsd(move.e8 / 100n)}</span>
            {move.growthWad === null ? null : (
              <small>
                <Way down={move.growthWad < WAD}>{percentText(move.growthWad)}</Way>
              </small>
            )}
          </>
        ) : move === null ? (
          <small>Price unavailable</small>
        ) : (
          <span className="skeleton">$000.00</span>
        )}
      </span>
    </a>
  );
}
