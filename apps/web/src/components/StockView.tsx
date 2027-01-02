"use client";

import { type ActivityItem, formatShares, formatUsd, type StockConfig, WAD } from "@app/shared";
import Link from "next/link";
import { type ReactNode, useMemo, useState } from "react";
import { iconAdd, iconSell, iconSend } from "../icons/generated";
import { marketShut, RANGE_WORDS, type RangeKey, STOCK_RANGES, shutSpans, sinceWhen, whenWas } from "../lib/chartWords";
import { displayTicker } from "../lib/display";
import { useHidden } from "../lib/hidden";
import type { History } from "../lib/queries";
import { heldStill, heldThen, marksOn, sharePrices, worthOver } from "../lib/worth";
import { itemWords } from "./ActivityList";
import { Chart } from "./Chart";
import { Door } from "./Door";
import { Mine } from "./Mine";
import { Figure } from "./Money";
import { Moved } from "./Moved";
import { Page } from "./Page";
import { Ranges } from "./Ranges";
import { StockTile } from "./StockTile";

const usd = (e8: bigint) => formatUsd(e8 / 100n);
const signed = (usdcRaw: bigint) => `${usdcRaw < 0n ? "−" : "+"}${formatUsd(usdcRaw < 0n ? -usdcRaw : usdcRaw)}`;

/** A stock's own page (brand.md §8): its price, how it moved, what you hold of it and what you can do with it. */
export function StockView({
  stock,
  history,
  failed,
  priceNow,
  priceFailed,
  range,
  onRange,
  yours,
  payFrom,
  items,
  nameOf,
  note,
}: {
  stock: StockConfig;
  history: History | undefined;
  /** The chart's history couldn't be read. */
  failed: boolean;
  priceNow: bigint | null;
  priceFailed: boolean;
  range: RangeKey;
  onRange: (r: RangeKey) => void;
  /** What the account holds, every form together. */
  yours: { sharesAmount: bigint; valueUsdcRaw: bigint | null } | undefined;
  /** The form of it a payment would start from. */
  payFrom?: string | undefined;
  items: readonly ActivityItem[];
  nameOf: (i: ActivityItem) => string | undefined;
  note?: ReactNode;
}) {
  const ticker = displayTicker(stock.ticker);
  const [held, setHeld] = useState<number | null>(null);
  const hidden = useHidden();
  const pick = (r: RangeKey) => {
    setHeld(null);
    onRange(r);
  };

  const moments = history?.moments;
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
    const mine = items.filter((i) =>
      [i.token, ...(i.sold ?? []).map((s) => s.stock)].some((t) => t === stock.token || t === stock.xStock),
    );
    return drawn ? marksOn(drawn.kept, mine) : [];
  }, [drawn, items, stock]);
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
            {failed || priceFailed ? "$–" : <span className="skeleton">$000.00</span>}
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
            {...(history?.rough ? { rough: true } : {})}
            label={`${ticker} price for one share, over time`}
            say={(n) => `${words(n)}: ${usd(drawn.values[n] ?? 0n)}${said(n) ? `. ${said(n)}` : ""}`}
            onHold={setHeld}
          />
        ) : (
          <div className="chart-none">
            {failed || (moments && !history?.rough) ? "Chart not available right now" : null}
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
          {drawn && moments && (!history?.rough || heldStill(moments)) ? (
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
            <Link className="btn btn-primary btn-lg" href={`/pay#from=${payFrom ?? stock.token}`}>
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
          {note}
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
