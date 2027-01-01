"use client";

/** Everything the account holds, each form of a stock on its own line (product.md §5.3). */

import { formatShares, formatUsd, stockByToken } from "@app/shared";
import Link from "next/link";
import type { ReactNode } from "react";
import type { Asset } from "../lib/chain";
import { displayTicker } from "../lib/display";
import { useAccount, useAssets } from "../lib/queries";
import { Button } from "./Button";
import { NoAccount } from "./ReceiveScreen";
import { ScreenCap } from "./ScreenCap";
import { ErrorNote } from "./WelcomeScreen";

const DOLLAR: Record<string, string> = {
  USDC: "Issued by Circle",
  USDG: "Issued by Paxos",
  USDT0: "Tether's USDT, on X Layer",
};

/** One holding: what it is, how much, and what it is worth. */
export function HoldingRow({ asset }: { asset: Asset }) {
  const cash = asset.kind === "cash";
  const t = displayTicker(asset.ticker);
  const body = (
    <>
      <span className="tk">{cash ? "$" : t.slice(0, 2)}</span>
      <span className="row-main">
        <b className="ticker">{t}</b>
        <small>
          {cash
            ? DOLLAR[asset.ticker]
            : `${formatShares(asset.raw, asset.multiplierWad)} shares${asset.note ? ", wrapped" : ""}`}
        </small>
      </span>
      <span className="row-end">
        {asset.valueUsdcRaw === null ? "Price unavailable" : formatUsd(asset.valueUsdcRaw)}
      </span>
    </>
  );
  return cash || !asset.stock ? (
    <div className="row">{body}</div>
  ) : (
    // A plain link: /stocks/{token} is served through the _redirects rewrite, not the client router.
    <a className="row" href={`/stocks/${asset.stock}`}>
      {body}
    </a>
  );
}

function List({ title, assets }: { title: string; assets: readonly Asset[] }) {
  if (!assets.length) return null;
  return (
    <section className="card" aria-label={title}>
      <div className="card-head">
        <span>{title}</span>
        <span>{assets.length}</span>
      </div>
      {assets.map((a) => (
        <HoldingRow key={a.token} asset={a} />
      ))}
    </section>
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
  return <p className="muted">Loading your balance…</p>;
}

export function HoldingsScreen() {
  return (
    <>
      <ScreenCap path="/holdings" />
      <div className="content">
        <div className="content-in stack-panels">
          <WithAssets>
            {(held) => (
              <>
                <List title="Cash" assets={held.filter((a) => a.kind === "cash")} />
                <List title="Stocks" assets={held.filter((a) => a.kind === "stock")} />
                {held.length ? (
                  <p className="muted">
                    A wrapped stock is the same stock in the form that trades on X Layer. Pouch changes one into the
                    other when a payment needs it.
                  </p>
                ) : (
                  <Nothing />
                )}
              </>
            )}
          </WithAssets>
        </div>
      </div>
    </>
  );
}

const Nothing = () => (
  <section className="card card-pad empty">
    <p>There's nothing here yet.</p>
    <Link className="btn btn-primary btn-lg" href="/add-money">
      Add money
    </Link>
  </section>
);

export function CashScreen() {
  return (
    <>
      <ScreenCap path="/holdings/cash" />
      <div className="content">
        <div className="content-in stack-panels">
          <WithAssets>
            {(held) => {
              const cash = held.filter((a) => a.kind === "cash");
              return cash.length ? (
                <>
                  <List title="Your dollars" assets={cash} />
                  <nav className="stack-panels" aria-label="Use your cash">
                    <Link className="btn btn-primary btn-lg btn-block" href="/pay">
                      Pay
                    </Link>
                    <Link className="btn btn-block" href="/buy">
                      Buy a stock
                    </Link>
                    <Link className="btn btn-block" href="/add-money">
                      Add money
                    </Link>
                  </nav>
                  <p className="muted">
                    These are tokens that aim to be worth one dollar. Each is only as good as the company behind it, and
                    isn't a bank deposit.
                  </p>
                </>
              ) : (
                <Nothing />
              );
            }}
          </WithAssets>
        </div>
      </div>
    </>
  );
}

/** What this account has of one stock. Nothing is shown while it has none. */
export function OneStock({ token }: { token: string }) {
  const account = useAccount();
  const assets = useAssets(account?.address);
  const held = assets.data?.filter((a) => a.stock === token && a.raw > 0n) ?? [];
  const name = stockByToken(token as Asset["token"])?.name;
  return (
    <>
      <List title="You have" assets={held} />
      <p className="muted">
        A token that tracks {name}. It isn't the share itself. <Link href="/settings/country">What that means</Link>
      </p>
    </>
  );
}
