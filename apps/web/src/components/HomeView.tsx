import { formatShares, formatUsd, stockByToken } from "@app/shared";
import Link from "next/link";
import type { ReactNode } from "react";
import { iconNotifications, iconScan } from "../icons/generated";
import { displayTicker } from "../lib/display";
import type { MarketNow } from "../lib/market";
import { Cap } from "./Cap";
import { Icon } from "./Icon";
import { MarketChip } from "./MarketChip";
import { Money } from "./Money";
import { QuickActions } from "./QuickActions";

export interface HomeStock {
  token: string;
  ticker: string;
  /** Shares, multiplier applied, 18 decimals (API `sharesAmount`). */
  sharesAmount: bigint;
  valueUsdcRaw: bigint | null;
}

export type HomeData =
  | { kind: "loading" }
  | { kind: "signed-out" }
  | { kind: "error" }
  | { kind: "ready"; spendableUsdcRaw: bigint; cashUsdcRaw: bigint; stocks: HomeStock[] };

/** "AAPLx" → "AAPL": the xStocks suffix is not shown (product.md §5.1, as in `speakShares`). */
const ONE = 10n ** 18n;

/**
 * The line under a holding's ticker (brand.md §9): "Tracks Apple · 21.40". The company comes from the reviewed allowlist,
 * looked up by address (R9); screen readers also hear the unit. A token without a name shows its shares alone.
 */
export function holdingLine(token: string, shares: ReactNode): ReactNode {
  const name = stockByToken(token)?.name;
  return (
    <>
      {name ? `Tracks ${name} · ` : null}
      {shares}
      <span className="visually-hidden"> shares</span>
    </>
  );
}

/** Home (brand.md §10.2): the cap holds the market chip, Scan, notifications, Spendable and the four tiles. */
export function HomeView({
  data,
  market,
  onRetry,
  notice,
}: {
  data: HomeData;
  market?: MarketNow;
  onRetry?: () => void;
  /** Something about the account that can't wait. */
  notice?: ReactNode;
}) {
  return (
    <>
      <Cap {...(market ? { state: market.state } : {})}>
        <div className="top">
          <MarketChip {...(market ? { market } : {})} />
          <span className="me">
            <Link className="btn btn-icon" href="/scan" aria-label="Scan a code">
              <Icon icon={iconScan} />
            </Link>
            <Link className="btn btn-icon" href="/notifications" aria-label="Notifications">
              <Icon icon={iconNotifications} />
            </Link>
          </span>
        </div>
        <div className="cap-row">
          <div className="bal" aria-busy={data.kind === "loading"}>
            <h1 className="cap-lbl">Spendable now</h1>
            {data.kind === "ready" ? (
              <Money usdcRaw={data.spendableUsdcRaw} size="xl" />
            ) : (
              <span className="money money-xl">
                <span className="skeleton skeleton-text">{data.kind === "loading" ? "$0,000.00" : "$–"}</span>
              </span>
            )}
          </div>
          <QuickActions />
        </div>
      </Cap>
      <div className="content">
        <div className="content-in stack-panels">
          {notice}
          <div className="home">
            {data.kind === "ready" ? <Holdings data={data} /> : null}
            {data.kind === "signed-out" ? (
              <section className="card card-pad empty">
                <p>Create an account only your quantum-safe key can spend from.</p>
                <Link className="btn btn-primary btn-lg" href="/welcome">
                  Get started
                </Link>
              </section>
            ) : null}
            {data.kind === "error" ? (
              <div className="banner banner-warning" role="alert">
                <span>We can't load your balance right now. Nothing has been sent.</span>
                {onRetry ? (
                  <button className="btn" type="button" onClick={onRetry}>
                    Try again
                  </button>
                ) : null}
              </div>
            ) : null}
          </div>
        </div>
      </div>
    </>
  );
}

function Holdings({ data }: { data: Extract<HomeData, { kind: "ready" }> }) {
  const stocks = [...data.stocks].sort((a, b) =>
    (b.valueUsdcRaw ?? 0n) > (a.valueUsdcRaw ?? 0n) ? 1 : (b.valueUsdcRaw ?? 0n) < (a.valueUsdcRaw ?? 0n) ? -1 : 0,
  );
  return (
    <section className="card" aria-labelledby="h-stocks">
      <div className="card-head">
        <span id="h-stocks">Your money</span>
        <span>{stocks.length + (data.cashUsdcRaw > 0n ? 1 : 0)}</span>
      </div>
      {data.cashUsdcRaw > 0n ? (
        <Link className="row" href="/holdings/cash">
          <span className="tk">$</span>
          <span className="row-main">
            <b>Cash (USD)</b>
            <small>Spend or invest</small>
          </span>
          <span className="row-end">{formatUsd(data.cashUsdcRaw)}</span>
        </Link>
      ) : null}
      {stocks.map((s) => {
        const t = displayTicker(s.ticker);
        return (
          // A plain link: /stocks/{token} is served through the _redirects rewrite, not the client router.
          <a key={s.token} className="row" href={`/stocks/${s.token}`}>
            <span className="tk">{t.slice(0, 2)}</span>
            <span className="row-main">
              <b className="ticker">{t}</b>
              <small>{holdingLine(s.token, formatShares(s.sharesAmount, ONE))}</small>
            </span>
            <span className="row-end">{s.valueUsdcRaw === null ? "Price unavailable" : formatUsd(s.valueUsdcRaw)}</span>
          </a>
        );
      })}
      {stocks.length === 0 && data.cashUsdcRaw === 0n ? (
        <div className="empty">
          <p>Add money or buy your first stock to get started.</p>
          <Link className="btn btn-primary" href="/add-money">
            Add money
          </Link>
        </div>
      ) : null}
    </section>
  );
}
