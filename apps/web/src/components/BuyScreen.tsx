"use client";

import {
  type Address as Addr,
  type AmountInput,
  amountValue,
  formatShares,
  formatUsd,
  pouchFee,
  STOCKS,
  type StockConfig,
  WAD,
} from "@app/shared";
import Link from "next/link";
import { useEffect, useState } from "react";
import { iconSearch } from "../icons/generated";
import type { Asset } from "../lib/chain";
import { displayTicker } from "../lib/display";
import { useHidden } from "../lib/hidden";
import { usable, worthListing } from "../lib/paying";
import { useAccount, useAssets, useLive } from "../lib/queries";
import { prepareSwap } from "../lib/relay";
import { useMarket } from "../lib/useMarket";
import type { StoredAccount } from "../lib/vault";
import { AfterHoursConsent } from "./AfterHoursConsent";
import { AmountEntry, Pick } from "./AmountEntry";
import { Button } from "./Button";
import { ErrorNote } from "./ErrorNote";
import { NoAccount, NotLive } from "./Gate";
import { Icon } from "./Icon";
import { Have, Mine } from "./Mine";
import { ConfirmSheet, SentView, useOrder } from "./OrderFlow";
import { Page } from "./Page";
import { Wait } from "./Status";
import { CashDisc, StockTile } from "./StockTile";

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
  if (account && live.data && assets.data) return <Buy account={account} assets={assets.data} />;
  return (
    <Page path="/buy">
      {account === null ? <NoAccount /> : null}
      {account && !live.data ? <NotLive checking={live.isPending} failed={!!live.error} /> : null}
      {account && live.data ? (
        assets.error ? (
          <ErrorNote text="We can't load prices right now. Nothing has been bought." />
        ) : (
          <Wait text="Loading prices" />
        )
      ) : null}
    </Page>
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
      <Page path="/buy">
        <section className="empty">
          <p>You have no dollars to buy with.</p>
          <Link className="btn btn-primary btn-lg" href="/add-money">
            Add dollars
          </Link>
          {stocks ? (
            <Link className="btn btn-lg" href="/swap">
              Swap from a stock you hold
            </Link>
          ) : null}
        </section>
      </Page>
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
    <Page path="/buy">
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
      <section className="card" aria-label="Stocks you can buy">
        {found.map((s) => {
          const price = priceOf(s, assets);
          const now = buyableNow(s, market?.state === "open");
          return (
            <button
              key={s.token}
              type="button"
              className="row"
              disabled={price === null || !now}
              onClick={() => onPick(s)}
            >
              <StockTile token={s.token} />
              <span className="row-main">
                <b className="ticker">{displayTicker(s.ticker)}</b>
                <small>{now ? `Tracks ${s.name}` : "Only while the US market is open"}</small>
              </span>
              <span className="row-end">{price === null ? "Price unavailable" : formatUsd(price / 100n)}</span>
            </button>
          );
        })}
        {found.length ? null : <p className="empty">No stock matches that.</p>}
      </section>
      <p className="hint muted">
        <Have>
          <Mine>{formatUsd(cash.reduce((n, a) => n + a.raw, 0n))}</Mine> in cash to buy with
        </Have>
      </p>
    </Page>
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
  const flow = useOrder(account, assets);
  const hidden = useHidden();
  const market = useMarket();
  const [token, setToken] = useState<string>();
  const largest = cash.reduce((a, b) => (b.raw > a.raw ? b : a));
  const from = cash.find((a) => a.token === token) ?? largest;
  const [amount, setAmount] = useState<AmountInput>({ unit: "usd", text: "" });
  // "All" is the exact balance. What is typed has fewer digits, and would leave a little behind.
  const [all, setAll] = useState(false);
  const [consent, setConsent] = useState(false);
  const raw = all ? from.raw : amountValue(amount).value;
  const over = raw > from.raw;
  const afterHours = market?.state !== "open";
  const now = buyableNow(stock, !afterHours);
  const ticker = displayTicker(stock.ticker);
  const price = priceOf(stock, assets);
  /** Near enough to decide by. The sheet that follows shows the least they can get. */
  const about = price && raw > 0n ? ((raw - pouchFee(raw)) * 10n ** 20n) / price : 0n;
  const clear = () => {
    setAll(false);
    setAmount({ unit: "usd", text: "" });
  };
  const title = (
    <>
      <StockTile token={stock.token} size="md" />
      Buy {ticker}
    </>
  );

  if (flow.sent) {
    return (
      <Page path="/buy" title={title}>
        <SentView
          flow={flow}
          again="Buy more"
          onAgain={() => {
            clear();
            flow.setSent(undefined);
          }}
        />
      </Page>
    );
  }
  return (
    <Page path="/buy" title={title} onBack={onBack}>
      <div className="fill">
        <AmountEntry
          input={all ? { unit: "usd", text: formatUsd(from.raw).replace(/[$,]/g, "") } : amount}
          onInput={(next) => (all ? clear() : setAmount(next))}
          over={over}
          pick={
            <div className="picks">
              <Pick
                label="Buy with"
                mark={<CashDisc size="sm" />}
                text={`From ${from.ticker}`}
                value={from.token}
                options={cash.map((a) => ({
                  value: a.token as string,
                  label: hidden ? a.ticker : `${formatUsd(a.raw)} ${a.ticker}`,
                }))}
                onValue={(value) => {
                  setToken(value as Addr);
                  clear();
                }}
              />
              <button type="button" className="chip" aria-pressed={all} onClick={() => (all ? clear() : setAll(true))}>
                All
              </button>
            </div>
          }
          hint={
            over || !about ? (
              <Have>
                You have <Mine>{formatUsd(from.raw)}</Mine>
              </Have>
            ) : (
              `About ${formatShares(about, WAD, 4)} ${ticker} at ${formatUsd((price as bigint) / 100n)} each`
            )
          }
        />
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
          disabled={raw === 0n || over || !now || (afterHours && !consent)}
          busy={flow.busy && !flow.review}
          onClick={() => flow.prepare(() => prepareSwap(account.address, from, raw, stock.token))}
        >
          Continue
        </Button>
      </div>
      <ConfirmSheet flow={flow} title="Check this buy" />
    </Page>
  );
}
