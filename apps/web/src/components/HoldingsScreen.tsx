"use client";

/** What there is and what is held: the Stocks tab, and cash on its own page (product.md §5.3). */

import { formatShares, formatUsd, STOCKS, type StockConfig, WAD } from "@app/shared";
import Link from "next/link";
import type { ReactNode } from "react";
import { iconBuy, iconCoins, iconPay } from "../icons/generated";
import { type Asset, homeStocks } from "../lib/chain";
import { displayTicker } from "../lib/display";
import { useAccount, useAssets, useDay } from "../lib/queries";
import { percentText, shareMove } from "../lib/worth";
import { Button } from "./Button";
import { Door } from "./Door";
import { ErrorNote } from "./ErrorNote";
import { NoAccount } from "./Gate";
import { MarketChip } from "./MarketChip";
import { Mine, See } from "./Mine";
import { Money } from "./Money";
import { Way } from "./Moved";
import { Page } from "./Page";
import { Wait } from "./Status";
import { CashDisc, StockTile } from "./StockTile";

const DOLLAR: Record<string, string> = {
  USDC: "Issued by Circle",
  USDG: "Issued by Paxos",
  USDT0: "Tether's USDT, on X Layer",
};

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

export function HoldingsScreen() {
  const account = useAccount();
  const assets = useAssets(account?.address);
  const day = useDay();
  const held = new Map(homeStocks(assets.data ?? []).map((s) => [s.token, s.sharesAmount]));
  const move = (s: StockConfig) =>
    day.data ? shareMove(day.data.before, day.data.now, s.token) : day.isError ? null : undefined;
  const group = (title: string, list: readonly StockConfig[]) =>
    list.length ? (
      <section className="stack-panels" aria-label={title}>
        <h2 className="group-title">{title}</h2>
        <div className="card">
          {list.map((s) => (
            <StockRow key={s.token} stock={s} shares={held.get(s.token)} move={move(s)} />
          ))}
        </div>
      </section>
    ) : null;
  return (
    <Page path="/holdings" end={<MarketChip />}>
      {assets.error && account ? <ErrorNote text="We can't load what you hold right now." /> : null}
      {group(
        "Yours",
        STOCKS.filter((s) => held.has(s.token)),
      )}
      {group(
        held.size ? "More on X Layer" : "On X Layer",
        STOCKS.filter((s) => !held.has(s.token)),
      )}
      <p className="muted small">
        Tokens that track a price. They aren't shares, and the companies aren't involved.{" "}
        <Link href="/settings/country">What that means</Link>
      </p>
    </Page>
  );
}

/** Loading, trouble and having no account look the same on every screen that lists holdings. */
export function WithAssets({ children }: { children: (held: Asset[]) => ReactNode }) {
  const account = useAccount();
  const assets = useAssets(account?.address);
  if (account === undefined) return null;
  if (account === null) return <NoAccount />;
  if (assets.data) return children(assets.data.filter((a) => a.raw > 0n));
  if (assets.error) {
    return (
      <>
        <ErrorNote text="We can't load your balance right now." />
        <Button block onClick={() => void assets.refetch()}>
          Try again
        </Button>
      </>
    );
  }
  return <Wait text="Loading your balance" />;
}

/** One kind of dollar: whose it is, and how much. */
export const CashRow = ({ asset }: { asset: Asset }) => (
  <div className="row">
    <CashDisc />
    <span className="row-main">
      <b>{asset.ticker}</b>
      <small>{DOLLAR[asset.ticker]}</small>
    </span>
    <span className="row-end">
      <span className="strong">
        <Mine>{formatUsd(asset.raw)}</Mine>
      </span>
    </span>
  </div>
);

export function CashScreen() {
  return (
    <Page path="/holdings/cash">
      <WithAssets>
        {(held) => {
          const cash = held.filter((a) => a.kind === "cash");
          if (!cash.length) {
            return (
              <section className="empty">
                <p>You don't hold any dollars yet.</p>
                <Link className="btn btn-primary btn-lg" href="/add-money">
                  Add dollars
                </Link>
              </section>
            );
          }
          return (
            <>
              <div className="bal">
                <div className="cap-row">
                  <p className="cap-lbl">Digital dollars</p>
                  <See />
                </div>
                <Money usdcRaw={cash.reduce((n, a) => n + a.raw, 0n)} size="xl" mine />
              </div>
              <section className="card" aria-label="Your dollars">
                {cash.map((a) => (
                  <CashRow key={a.token} asset={a} />
                ))}
              </section>
              <nav className="card" aria-label="Use your cash">
                <Door href="/pay" icon={iconPay} title="Pay" detail="Someone, from your cash first" />
                <Door href="/buy" icon={iconBuy} title="Buy a stock" detail="Any stock on X Layer" />
                <Door href="/add-money" icon={iconCoins} title="Add dollars" detail="From a wallet or an exchange" />
              </nav>
              <p className="muted small">
                These are tokens that aim to be worth one dollar. Each is only as good as the company behind it, and
                isn't a bank deposit.
              </p>
            </>
          );
        }}
      </WithAssets>
    </Page>
  );
}

/** Says how much is in which form, once any of it is wrapped. Most people never need this. */
export function FormsNote({ held }: { held: readonly Asset[] }) {
  if (!held.some((a) => a.note === "wrapped")) return null;
  return (
    <p className="muted small">
      You hold{" "}
      {held.map((a, i) => (
        <span key={a.token}>
          {i ? " and " : ""}
          <Mine>{formatShares(a.raw, a.multiplierWad)}</Mine> {a.note ? "wrapped" : "plain"}
        </span>
      ))}
      . It's the same stock: wrapped is the form that trades on X Layer. Pouch changes one into the other when a payment
      needs it.
    </p>
  );
}
