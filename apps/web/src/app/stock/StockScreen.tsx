"use client";

import { formatShares, formatUsd, STOCKS, type StockConfig, WAD } from "@app/shared";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { itemWords } from "../../components/ActivityList";
import { Chart } from "../../components/Chart";
import { Door } from "../../components/Door";
import { FormsNote } from "../../components/HoldingsScreen";
import { Mine } from "../../components/Mine";
import { Figure } from "../../components/Money";
import { Moved } from "../../components/Moved";
import { Page } from "../../components/Page";
import { Ranges } from "../../components/Ranges";
import { StockTile } from "../../components/StockTile";
import { iconAdd, iconSell, iconSend } from "../../icons/generated";
import { homeStocks } from "../../lib/chain";
import {
  marketShut,
  RANGE_WORDS,
  type RangeKey,
  STOCK_RANGES,
  shutSpans,
  sinceWhen,
  whenWas,
} from "../../lib/chartWords";
import { displayTicker } from "../../lib/display";
import { useHidden } from "../../lib/hidden";
import { isAddress, pathParam } from "../../lib/pathParam";
import { useAccount, useActivity, useAssets, useHistory, useLive, useNameOf } from "../../lib/queries";
import { heldStill, heldThen, marksOn, sharePrices, worthOver } from "../../lib/worth";

/** `/stocks/{token}`: stocks are identified by address only (R9), and only allowlisted ones have a page. */
export function StockScreen() {
  const [token, setToken] = useState<string | null | undefined>(undefined);
  useEffect(() => {
    const t = pathParam(window.location.pathname, "/stocks/");
    setToken(isAddress(t) ? t.toLowerCase() : null);
  }, []);
  const stock = token ? STOCKS.find((s) => s.token === token) : undefined;
  if (stock) return <StockPage stock={stock} />;
  return (
    <Page path="/stock" title={token === undefined ? "" : "Stock not found"}>
      {token === null || (token && !stock) ? (
        <section className="empty">
          <p>Pouch doesn't list a stock at this address.</p>
          <Link className="btn btn-primary btn-lg" href="/holdings">
            See all stocks
          </Link>
        </section>
      ) : null}
    </Page>
  );
}

const usd = (e8: bigint) => formatUsd(e8 / 100n);
const signed = (usdcRaw: bigint) => `${usdcRaw < 0n ? "−" : "+"}${formatUsd(usdcRaw < 0n ? -usdcRaw : usdcRaw)}`;

function StockPage({ stock }: { stock: StockConfig }) {
  const ticker = displayTicker(stock.ticker);
  const account = useAccount();
  const live = useLive();
  const assets = useAssets(account?.address);
  const [range, setRange] = useState<RangeKey>("1W");
  const [held, setHeld] = useState<number | null>(null);
  const hidden = useHidden();
  const pick = (r: RangeKey) => {
    setHeld(null);
    setRange(r);
  };
  const start = range === "All" ? stock.poolBlock : undefined;
  const history = useHistory(account?.address, range, start, account !== undefined);
  const { feed } = useActivity(live.data ? account?.address : undefined);
  const nameOf = useNameOf();
  const forms = (assets.data ?? []).filter((a) => a.stock === stock.token && a.raw > 0n);
  const yours = homeStocks(assets.data ?? []).find((s) => s.token === stock.token);

  const moments = history.data?.moments;
  const priceNow = assets.data?.find((a) => a.stock === stock.token)?.shareE8 ?? null;
  const drawn = useMemo(() => {
    const prices = moments ? sharePrices(moments, stock.token) : [];
    if (prices.length < 2) return undefined;
    const kept = prices.map((p) => p.m);
    const values = prices.map((p) => p.e8);
    // The last point is the price shown above it.
    if (priceNow) values[values.length - 1] = priceNow;
    const times = kept.map((m) => m.time);
    return { kept, values, times, worth: worthOver(kept, stock.token), shut: shutSpans(range, times) };
  }, [moments, stock.token, priceNow, range]);
  const marks = useMemo(() => {
    const mine = (feed.data?.items ?? []).filter((i) =>
      [i.token, ...(i.sold ?? []).map((s) => s.stock)].some((t) => t === stock.token || t === stock.xStock),
    );
    return drawn ? marksOn(drawn.kept, mine) : [];
  }, [drawn, feed.data, stock]);
  const places = useMemo(() => marks.map((m) => m.i), [marks]);

  const last = (drawn?.values.length ?? 1) - 1;
  const i = held ?? last;
  const at = held === null || held === last ? undefined : drawn?.kept[held];
  const now = drawn?.times[last] ?? 0;
  const first = drawn?.values[0] ?? 0n;
  const price = drawn?.values[i] ?? priceNow;
  const words = (n: number) => {
    const t = drawn?.times[n];
    return t === undefined || n === last ? "Now" : whenWas(range, t, now);
  };
  const said = (n: number) => {
    const m = marks.find((x) => x.i === n);
    return m ? itemWords(m.items, nameOf, hidden) : undefined;
  };
  const mark = held === null ? undefined : said(held);
  const then = at ? heldThen(at, stock.token) : undefined;
  const moved = drawn?.worth.moved[i] ?? 0n;
  return (
    <Page
      path="/stock"
      title={
        <>
          <StockTile token={stock.token} size="md" />
          {ticker}
        </>
      }
    >
      <div className={held === null ? "quote" : "quote live"}>
        <p className="cap-lbl">
          {at && held !== null
            ? `${words(held)}${marketShut(at.time) ? ", market closed" : ""}`
            : `Tracks ${stock.name}`}
        </p>
        {price ? (
          <Figure className="money money-xl" text={usd(price)} />
        ) : (
          <span className="money money-xl">
            {history.isError || assets.isError ? "$–" : <span className="skeleton">$000.00</span>}
          </span>
        )}
        <p className="moved">
          {mark ? (
            <span className="mark-line">
              <i />
              {mark}
            </span>
          ) : drawn && price ? (
            <Moved
              usdcRaw={(price - first) / 100n}
              growthWad={first > 0n ? (price * WAD) / first : null}
              words={at ? sinceWhen(range, drawn.times[0] ?? now, now) : RANGE_WORDS[range]}
            />
          ) : null}
        </p>
      </div>
      <div className="bleed stock-chart">
        {drawn ? (
          <Chart
            values={drawn.values}
            range={range}
            marks={places}
            shut={drawn.shut}
            hilo={usd}
            {...(history.data?.rough ? { rough: true } : {})}
            label={`${ticker} price for one share, over time`}
            say={(n) => `${words(n)}: ${usd(drawn.values[n] ?? 0n)}${said(n) ? `. ${said(n)}` : ""}`}
            onHold={setHeld}
          />
        ) : (
          <div className="chart-none">
            {history.isError || (moments && !history.data?.rough) ? "Chart not available right now" : null}
          </div>
        )}
      </div>
      <Ranges options={STOCK_RANGES} value={range as "1D"} onValue={pick} />
      {yours ? (
        <dl className="card card-pad kv">
          <div>
            <dt>{at ? "You had" : "You have"}</dt>
            <dd>
              <Mine>{formatShares(then ? then.shares : yours.sharesAmount, WAD, 4)}</Mine> shares
            </dd>
          </div>
          <div>
            <dt>{at ? "Worth then" : "Worth"}</dt>
            <dd>
              {!then && yours.valueUsdcRaw === null ? (
                "Price unavailable"
              ) : (
                <Mine>{formatUsd(then ? then.usdcRaw : (yours.valueUsdcRaw ?? 0n))}</Mine>
              )}
            </dd>
          </div>
          {drawn && moments && (!history.data?.rough || heldStill(moments)) ? (
            <div>
              <dt>{at ? "Moved by then" : `Moved, ${RANGE_WORDS[range]}`}</dt>
              <dd>
                <Mine>{signed(moved)}</Mine>
              </dd>
            </div>
          ) : null}
        </dl>
      ) : null}
      {yours ? (
        <>
          <div className="pair">
            <Link className="btn btn-primary btn-lg" href={`/pay#from=${forms[0]?.token ?? stock.token}`}>
              Pay with it
            </Link>
            <Link className="btn btn-lg" href="/swap">
              Swap
            </Link>
          </div>
          <nav className="card" aria-label={`More with ${ticker}`}>
            <Door href="/send" icon={iconSend} title="Send" detail={`Give someone the ${ticker} itself`} />
            <Door href={`/buy?stock=${stock.token}`} icon={iconAdd} title="Buy more" detail="With your dollars" />
            <Door href="/sell" icon={iconSell} title="Sell" detail="Turn it into dollars" />
          </nav>
          <FormsNote held={forms} />
        </>
      ) : (
        <Link className="btn btn-primary btn-lg btn-block" href={`/buy?stock=${stock.token}`}>
          Buy {ticker}
        </Link>
      )}
      <p className="muted small">
        A token that tracks {stock.name}. It isn't the share itself.{" "}
        <Link href="/settings/country">What that means</Link>
      </p>
    </Page>
  );
}
