import { STOCKS } from "@app/shared";
import { displayTicker } from "../lib/display";

/**
 * A stock's logo on its square tile (brand.md §7.3): the token issuer's own file, served by Pouch so that no other
 * service learns what someone holds. Found by the token's address, plain or wrapped (R9). Always beside its name, so it
 * is hidden from screen readers. Lazy, or every page would fetch the logos far down it before its typefaces.
 */
export function StockTile({ token, size }: { token: string; size?: "sm" | "md" | "lg" }) {
  const t = token.toLowerCase();
  const stock = STOCKS.find((s) => s.token === t || s.xStock === t);
  return (
    <span className={size === "sm" ? "tk tk-sm" : size === "md" ? "tk tk-md" : size === "lg" ? "tk tk-lg" : "tk"}>
      {/* biome-ignore lint/performance/noImgElement: a small vector file, and a static export resizes nothing */}
      {stock ? <img src={logoOf(stock.ticker)} alt="" width={44} height={44} loading="lazy" draggable={false} /> : null}
    </span>
  );
}

export const logoOf = (ticker: string) => `/logos/${displayTicker(ticker)}.svg`;

/** Cash is round, like people: only stocks are square. */
export function CashDisc({ size }: { size?: "sm" }) {
  return (
    <span className={size ? "disc disc-sm" : "disc"} aria-hidden="true">
      $
    </span>
  );
}
