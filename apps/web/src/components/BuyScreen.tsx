"use client";

import { type Address as Addr, type AmountInput, amountValue, formatUsd, STOCKS, type StockConfig } from "@app/shared";
import Link from "next/link";
import { useEffect, useState } from "react";
import { iconBuy, iconSearch } from "../icons/generated";
import type { Asset } from "../lib/chain";
import { displayTicker } from "../lib/display";
import { useAccount, useAssets, useLive } from "../lib/queries";
import { prepareSwap } from "../lib/relay";
import { useMarket } from "../lib/useMarket";
import type { StoredAccount } from "../lib/vault";
import { AfterHoursConsent } from "./AfterHoursConsent";
import { AmountEntry } from "./AmountEntry";
import { Button } from "./Button";
import { Icon } from "./Icon";
import { ConfirmSheet, SentView, useOrder } from "./OrderFlow";
import { tokenAmount } from "./OrderReview";
import { NoAccount, NotLive } from "./ReceiveScreen";
import { ScreenCap } from "./ScreenCap";
import { usable, worthListing } from "./SendScreen";
import { ErrorNote } from "./WelcomeScreen";

/** Matches a name or a ticker, with or without the token's "x". */
export const searchStocks = (text: string): StockConfig[] => {
  const q = text.trim().toLowerCase();
  return STOCKS.filter((s) => s.ticker.toLowerCase().includes(q) || s.name.toLowerCase().includes(q));
};

/** Stocks without their own price feed (Tier 2, product.md §4.4) are only bought while the US market is open. */
export const buyableNow = (s: Pick<StockConfig, "feed">, marketOpen: boolean) => marketOpen || !!s.feed;

const priceOf = (s: StockConfig, assets: readonly Asset[]) => assets.find((a) => a.token === s.token)?.shareE8 ?? null;

/** Dollars into a stock, in one signed instruction. */
export function BuyScreen() {
  const account = useAccount();
  const live = useLive();
  const assets = useAssets(account?.address);
  return (
    <>
      <ScreenCap path="/buy" />
      <div className="content">
        <div className="content-in">
          <div className="flow stack-panels">
            {account === null ? <NoAccount /> : null}
            {account && !live.data ? <NotLive checking={live.isPending} failed={!!live.error} /> : null}
            {account && live.data ? (
              assets.data ? (
                <Buy account={account} assets={assets.data} />
              ) : assets.error ? (
                <ErrorNote text="We can't load prices right now. Nothing has been bought." />
              ) : (
                <p className="muted">Loading prices…</p>
              )
            ) : null}
          </div>
        </div>
      </div>
    </>
  );
}

function Buy({ account, assets }: { account: StoredAccount; assets: readonly Asset[] }) {
  const [stock, setStock] = useState<StockConfig>();
  // A stock's own page links here with its address, so the list can be skipped.
  useEffect(() => {
    const wanted = new URLSearchParams(window.location.search).get("stock")?.toLowerCase();
    setStock(STOCKS.find((s) => s.token === wanted));
  }, []);
  const cash = assets.filter((a) => a.kind === "cash" && worthListing(a));
  if (!cash.length) {
    const stocks = assets.some((a) => usable("/sell", a));
    return (
      <section className="card card-pad empty">
        <p>You have no cash to buy with.</p>
        <Link className="btn btn-primary btn-lg" href="/receive">
          Receive money
        </Link>
        {stocks ? (
          <Link className="btn btn-lg" href="/swap">
            Swap from a stock you hold
          </Link>
        ) : null}
      </section>
    );
  }
  return stock ? (
    <BuyForm key={stock.token} {...{ account, assets, cash, stock }} onBack={() => setStock(undefined)} />
  ) : (
    <StockList assets={assets} cash={cash} onPick={setStock} />
  );
}

function StockList({
  assets,
  cash,
  onPick,
}: {
  assets: readonly Asset[];
  cash: readonly Asset[];
  onPick: (s: StockConfig) => void;
}) {
  const [text, setText] = useState("");
  const market = useMarket();
  const found = searchStocks(text);
  return (
    <>
      <div className="input">
        <Icon icon={iconSearch} />
        <input
          type="search"
          placeholder="Search name or ticker"
          aria-label="Search stocks"
          value={text}
          onChange={(e) => setText(e.target.value)}
        />
      </div>
      <p className="muted">{formatUsd(cash.reduce((n, a) => n + a.raw, 0n))} cash available</p>
      <section className="card" aria-label="Stocks you can buy">
        {found.map((s) => {
          const t = displayTicker(s.ticker);
          const price = priceOf(s, assets);
          const now = buyableNow(s, market?.state === "open");
          return (
            <button
              key={s.token}
              type="button"
              className="row row-press"
              disabled={price === null || !now}
              onClick={() => onPick(s)}
            >
              <span className="tk">{t.slice(0, 2)}</span>
              <span className="row-main">
                <b>{t}</b>
                <small>{now ? `Tracks ${s.name}` : "Only while the US market is open"}</small>
              </span>
              <span className="row-end">{price === null ? "Price unavailable" : formatUsd(price / 100n)}</span>
            </button>
          );
        })}
        {found.length ? null : <p className="muted">No stock matches that.</p>}
      </section>
    </>
  );
}

function BuyForm({
  account,
  assets,
  cash,
  stock,
  onBack,
}: {
  account: StoredAccount;
  assets: readonly Asset[];
  cash: readonly Asset[];
  stock: StockConfig;
  onBack: () => void;
}) {
  const flow = useOrder(account);
  const market = useMarket();
  const [token, setToken] = useState<Addr>();
  const largest = cash.reduce((a, b) => (b.raw > a.raw ? b : a));
  const from = cash.find((a) => a.token === token) ?? largest;
  const [amount, setAmount] = useState<AmountInput>({ unit: "usd", text: "" });
  // "All" is the exact balance. What is typed has fewer digits, and would leave a little behind.
  const [all, setAll] = useState(false);
  const [consent, setConsent] = useState(false);
  const raw = all ? from.raw : amountValue(amount).value;
  const afterHours = market?.state !== "open";
  const now = buyableNow(stock, !afterHours);
  const ticker = displayTicker(stock.ticker);
  const price = priceOf(stock, assets);
  const clear = () => {
    setAll(false);
    setAmount({ unit: "usd", text: "" });
  };

  if (flow.sent) {
    return (
      <SentView
        sent={flow.sent}
        self={account.address}
        again="Buy more"
        assets={assets}
        onAgain={() => {
          clear();
          flow.setSent(undefined);
        }}
      />
    );
  }
  return (
    <>
      <section className="card">
        <div className="row">
          <span className="tk">{ticker.slice(0, 2)}</span>
          <span className="row-main">
            <b>{ticker}</b>
            <small>
              Tracks {stock.name}
              {price === null ? "" : ` · ${formatUsd(price / 100n)}`}
            </small>
          </span>
          <Button onClick={onBack}>Change</Button>
        </div>
      </section>
      {cash.length > 1 ? (
        <div className="field">
          <label htmlFor="buy-with">Buy with</label>
          <div className="input">
            <select
              id="buy-with"
              value={from.token}
              onChange={(e) => {
                setToken(e.target.value as Addr);
                clear();
              }}
            >
              {cash.map((a) => (
                <option key={a.token} value={a.token}>
                  {tokenAmount(a.token, a.raw, assets)}
                </option>
              ))}
            </select>
          </div>
        </div>
      ) : null}
      <AmountEntry
        input={all ? { unit: "usd", text: formatUsd(from.raw).replace(/[$,]/g, "") } : amount}
        onInput={(next) => {
          if (all) return clear();
          setAmount(next);
        }}
        hint={raw > from.raw ? `You have ${formatUsd(from.raw)}` : `${formatUsd(from.raw)} available`}
      />
      <Button block onClick={() => setAll(true)} disabled={all}>
        Use all of it
      </Button>
      {!now ? <ErrorNote text={`${ticker} can only be bought while the US market is open.`} /> : null}
      {now && afterHours ? (
        <AfterHoursConsent
          checked={consent}
          onChange={setConsent}
          warning="The US market isn't open, so this buys at after-hours prices."
          usesUpTo="You'll see the least you can get before you sign."
        />
      ) : null}
      {flow.error && !flow.review ? <ErrorNote text={flow.error} /> : null}
      <Button
        variant="primary"
        size="lg"
        block
        icon={iconBuy}
        disabled={raw === 0n || raw > from.raw || !now || (afterHours && !consent)}
        busy={flow.busy && !flow.review}
        onClick={() => flow.prepare(() => prepareSwap(account.address, from, raw, stock.token))}
      >
        Review
      </Button>
      <ConfirmSheet flow={flow} title={`Buy ${ticker}`} assets={assets} />
    </>
  );
}
