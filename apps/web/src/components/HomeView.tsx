"use client";

import { formatShares, formatUsd, stockByToken } from "@app/shared";
import Link from "next/link";
import type { ReactNode } from "react";
import { iconAdd, iconNotifications, iconPerson, iconScan } from "../icons/generated";
import { displayTicker } from "../lib/display";
import { useAhead } from "../lib/useMedia";
import { Button } from "./Button";
import { Cap } from "./Cap";
import { HomeBalance, type HomeLine } from "./HomeBalance";
import { Icon } from "./Icon";
import { Mine } from "./Mine";
import { Figure } from "./Money";
import { CashDisc, StockTile } from "./StockTile";

export interface HomeStock {
  token: string;
  ticker: string;
  /** Shares, multiplier applied, 18 decimals (API `sharesAmount`). */
  sharesAmount: bigint;
  valueUsdcRaw: bigint | null;
  /** One share, for display. Shown on wide screens. */
  shareE8?: bigint | null;
}

export type HomeData =
  | { kind: "loading" }
  | { kind: "signed-out" }
  | { kind: "error" }
  | { kind: "ready"; spendableUsdcRaw: bigint; cashUsdcRaw: bigint; stocks: HomeStock[] };

const ONE = 10n ** 18n;

/** "Tracks Apple", from the reviewed allowlist, looked up by address (R9). A token without a name says nothing. */
export const tracks = (token: string): string | null => {
  const name = stockByToken(token)?.name;
  return name ? `Tracks ${name}` : null;
};

/** Home (brand.md §10.1): one number, how it moved, two buttons and what it is made of. */
export function HomeView({
  data,
  line,
  onRetry,
  onAdd,
  notice,
  activity,
  side,
}: {
  data: HomeData;
  line?: HomeLine | undefined;
  onRetry?: () => void;
  onAdd?: () => void;
  /** Something about the account that can't wait. */
  notice?: ReactNode;
  /** What happened last, on wide screens. */
  activity?: ReactNode;
  /** The Pay panel beside the page, on the widest screens. */
  side?: ReactNode;
}) {
  const ahead = useAhead();
  const has = data.kind === "ready" && (data.stocks.length > 0 || data.cashUsdcRaw > 0n);
  const add = (cls: string) => (
    <button type="button" className={cls} onClick={onAdd}>
      <Icon icon={iconAdd} />
      Add
    </button>
  );
  return (
    <>
      <Cap wide>
        <div className="top">
          <Link prefetch={ahead} className="disc disc-you to-you" href="/settings" aria-label="Settings">
            <Icon icon={iconPerson} />
          </Link>
          <span className="me">
            <Link prefetch={ahead} className="btn btn-icon" href="/notifications" aria-label="Notifications">
              <Icon icon={iconNotifications} />
            </Link>
            <Link prefetch={ahead} className="btn btn-icon" href="/scan" aria-label="Scan a code">
              <Icon icon={iconScan} />
            </Link>
          </span>
        </div>
      </Cap>
      <div className="content">
        <div className="content-in wide">
          <div className={side ? "home home-two" : "home"}>
            <div className="home-main">
              {notice}
              <section className="home-chart" aria-busy={data.kind === "loading"}>
                {data.kind === "ready" ? (
                  <HomeBalance
                    usdcRaw={data.spendableUsdcRaw}
                    line={has ? line : undefined}
                    end={has ? add("btn home-add") : null}
                  />
                ) : (
                  <div className="bal">
                    <h1 className="cap-lbl">Spendable</h1>
                    <span className="money money-xl">
                      {data.kind === "loading" ? (
                        <span className="skeleton skeleton-text">$0,000.00</span>
                      ) : (
                        <span aria-hidden="true">$–</span>
                      )}
                    </span>
                  </div>
                )}
              </section>
              {has ? (
                <div className="pair home-actions">
                  <Link prefetch={ahead} className="btn btn-primary btn-lg" href="/pay">
                    Pay
                  </Link>
                  {add("btn btn-lg")}
                </div>
              ) : null}
              {data.kind === "ready" && has ? <Holdings data={data} /> : null}
              {data.kind === "ready" && !has ? (
                <section className="empty">
                  <p>Your stocks will show here.</p>
                  <Button variant="primary" size="lg" {...(onAdd ? { onClick: onAdd } : {})}>
                    Add your stocks
                  </Button>
                </section>
              ) : null}
              {data.kind === "signed-out" ? (
                <section className="empty">
                  <p>Create an account only your quantum-safe key can spend from.</p>
                  <Link prefetch={ahead} className="btn btn-primary btn-lg" href="/welcome">
                    Get started
                  </Link>
                </section>
              ) : null}
              {data.kind === "error" ? (
                <div className="banner banner-warning" role="alert">
                  <span>We can't load your balance right now. Nothing has been sent.</span>
                  {onRetry ? <Button onClick={onRetry}>Try again</Button> : null}
                </div>
              ) : null}
              {activity}
            </div>
            {side}
          </div>
        </div>
      </div>
    </>
  );
}

function Holdings({ data }: { data: Extract<HomeData, { kind: "ready" }> }) {
  const ahead = useAhead();
  const stocks = [...data.stocks].sort((a, b) => {
    const [x, y] = [a.valueUsdcRaw ?? 0n, b.valueUsdcRaw ?? 0n];
    return y > x ? 1 : y < x ? -1 : 0;
  });
  return (
    <section className="card" aria-label="Your stocks and cash">
      <div className="hold-head" aria-hidden="true">
        <span>Your stocks</span>
        <span>Price</span>
        <span>Shares</span>
        <span>Worth</span>
      </div>
      {data.cashUsdcRaw > 0n ? (
        <Link prefetch={ahead} className="row hold" href="/holdings/cash">
          <CashDisc />
          <span className="row-main">
            <b>Cash</b>
            <small>Digital dollars</small>
          </span>
          <span className="hold-price" />
          <span className="hold-shares" />
          <span className="hold-worth">
            <Mine>
              <Figure text={formatUsd(data.cashUsdcRaw)} />
            </Mine>
          </span>
        </Link>
      ) : null}
      {stocks.map((s) => (
        // A plain link: /stocks/{token} is served through the _redirects rewrite, not the client router.
        <a key={s.token} className="row hold" href={`/stocks/${s.token}`}>
          <StockTile token={s.token} />
          <span className="row-main">
            <b className="ticker">{displayTicker(s.ticker)}</b>
            <small>{tracks(s.token)}</small>
          </span>
          <span className="hold-price">
            {s.shareE8 ? (
              <>
                <span className="visually-hidden">Price </span>
                {formatUsd(s.shareE8 / 100n)}
              </>
            ) : null}
          </span>
          <span className="hold-shares">
            <Mine>{formatShares(s.sharesAmount, ONE)}</Mine>
            <span className="unit-word"> shares</span>
          </span>
          {s.valueUsdcRaw === null ? (
            <span className="hold-worth">Price unavailable</span>
          ) : (
            <span className="hold-worth">
              <Mine>
                <Figure text={formatUsd(s.valueUsdcRaw)} />
              </Mine>
            </span>
          )}
        </a>
      ))}
    </section>
  );
}
