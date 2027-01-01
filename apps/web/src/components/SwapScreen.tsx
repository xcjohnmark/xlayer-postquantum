"use client";

import {
  type Address as Addr,
  type AmountInput,
  amountValue,
  formatShares,
  formatUsd,
  pouchFee,
  rawFromShares,
  STOCKS,
  WAD,
} from "@app/shared";
import Link from "next/link";
import { type ReactNode, useState } from "react";
import { iconExpand, iconSwap } from "../icons/generated";
import type { Asset } from "../lib/chain";
import { displayTicker } from "../lib/display";
import { useHidden } from "../lib/hidden";
import { usable } from "../lib/paying";
import { useAccount, useAssets, useLive } from "../lib/queries";
import { prepareSwap, tradableNow } from "../lib/relay";
import { useMarket } from "../lib/useMarket";
import type { StoredAccount } from "../lib/vault";
import { AfterHoursConsent } from "./AfterHoursConsent";
import { AmountEntry } from "./AmountEntry";
import { Button } from "./Button";
import { ErrorNote } from "./ErrorNote";
import { NoAccount, NotLive } from "./Gate";
import { Icon } from "./Icon";
import { Have, Mine } from "./Mine";
import { ConfirmSheet, SentView, useOrder } from "./OrderFlow";
import { Page } from "./Page";
import { Wait } from "./Status";
import { StockTile } from "./StockTile";

/** One stock into another, in one signed instruction, with one fee. */
export function SwapScreen() {
  const account = useAccount();
  const live = useLive();
  const assets = useAssets(account?.address);
  return (
    <Page path="/swap">
      {account === null ? <NoAccount /> : null}
      {account && !live.data ? <NotLive checking={live.isPending} failed={!!live.error} /> : null}
      {account && live.data ? (
        assets.data?.some((a) => usable("/sell", a)) ? (
          <SwapForm account={account} assets={assets.data} />
        ) : assets.isPending ? (
          <Wait text="Loading your balance" />
        ) : assets.error ? (
          <ErrorNote text="We can't load your balance right now. Nothing has been swapped." />
        ) : (
          <section className="empty">
            <p>You have no stock to swap yet.</p>
            <Link className="btn btn-primary btn-lg" href="/bring">
              Add your stocks
            </Link>
          </section>
        )
      ) : null}
    </Page>
  );
}

/** One side of a swap: the whole card opens the device's own list. */
function Side({
  label,
  token,
  name,
  amount,
  value,
  onValue,
  options,
}: {
  label: string;
  token: string;
  name: string;
  amount: ReactNode;
  value: string;
  onValue: (value: string) => void;
  options: readonly { value: string; label: string }[];
}) {
  return (
    <div className="side">
      <StockTile token={token} />
      <span className="row-main">
        <small>{label}</small>
        <b className="ticker">{name}</b>
      </span>
      <span className="side-amount">{amount}</span>
      {options.length > 1 ? <Icon icon={iconExpand} /> : null}
      <select aria-label={label} value={value} onChange={(e) => onValue(e.target.value)}>
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </div>
  );
}

function SwapForm({ account, assets }: { account: StoredAccount; assets: readonly Asset[] }) {
  const flow = useOrder(account, assets);
  const market = useMarket();
  const hidden = useHidden();
  const held = assets.filter((a) => usable("/sell", a));
  const [token, setToken] = useState(
    () => held.find((a) => STOCKS.some((s) => s.token === a.stock && tradableNow(s)))?.token,
  );
  const from = held.find((a) => a.token === token) ?? (held[0] as Asset);
  const others = STOCKS.filter((s) => s.token !== from.stock);
  const [wanted, setWanted] = useState<string>();
  // Until someone chooses, both sides are stocks that can trade at this hour.
  const to =
    others.find((s) => s.token === wanted) ??
    others.find((s) => tradableNow(s)) ??
    (others[0] as (typeof STOCKS)[number]);
  const [amount, setAmount] = useState<AmountInput>({ unit: "usd", text: "" });
  // "All" is the exact balance. What is typed has fewer digits, and would leave a little behind.
  const [all, setAll] = useState(false);
  const [consent, setConsent] = useState(false);
  const priced = !!from.shareE8;
  const unit = priced ? "usd" : "shares";
  const typed = amountValue({ ...amount, unit }).value;
  const shares = from.shareE8 ? (typed * 10n ** 20n) / from.shareE8 : typed;
  const raw = all ? from.raw : rawFromShares(shares, from.multiplierWad);
  const over = raw > from.raw;
  const given = (raw * from.multiplierWad) / WAD;
  const usd = from.shareE8 ? (given * from.shareE8) / 10n ** 20n : null;
  const price = assets.find((a) => a.token === to.token)?.shareE8 ?? null;
  /** Near enough to decide by. The sheet that follows shows the least they can get. */
  const gets = usd && price ? ((usd - pouchFee(usd)) * 10n ** 20n) / price : 0n;
  const afterHours = market?.state !== "open";
  const waits = [from.stock, to.token].map((t) => STOCKS.find((s) => s.token === t)).find((s) => s && !tradableNow(s));
  const back = held.find((a) => a.stock === to.token);
  const clear = () => {
    setAll(false);
    setAmount({ unit, text: "" });
  };

  if (flow.sent) {
    return (
      <SentView
        flow={flow}
        again="Swap more"
        onAgain={() => {
          clear();
          flow.setSent(undefined);
        }}
      />
    );
  }
  const has = `${formatShares(from.raw, from.multiplierWad, 4)} ${displayTicker(from.ticker)}`;
  const worth = from.shareE8 && from.valueUsdcRaw !== null ? `${formatUsd(from.valueUsdcRaw)}, or ${has}` : has;
  return (
    <div className="fill">
      <AmountEntry
        input={
          all
            ? {
                unit,
                text: (usd === null ? formatShares(from.raw, from.multiplierWad, 6) : formatUsd(usd)).replace(
                  /[$,]/g,
                  "",
                ),
              }
            : { ...amount, unit }
        }
        onInput={(next) => (all ? clear() : setAmount(next))}
        ticker={displayTicker(from.ticker)}
        over={over}
        pick={
          <div className="sides">
            <Side
              label="From"
              token={from.token}
              name={displayTicker(from.ticker)}
              amount={given > 0n ? formatShares(given, WAD, 4) : ""}
              value={from.token}
              options={held.map((a) => ({
                value: a.token,
                label: `${hidden ? "" : `${formatShares(a.raw, a.multiplierWad, 4)} `}${displayTicker(a.ticker)}${a.both ? " (wrapped)" : ""}`,
              }))}
              onValue={(value) => {
                setToken(value as Addr);
                clear();
              }}
            />
            {back ? (
              <button
                type="button"
                className="btn btn-icon flip"
                aria-label="Switch the two around"
                onClick={() => {
                  setWanted(from.stock);
                  setToken(back.token);
                  clear();
                }}
              >
                <Icon icon={iconSwap} />
              </button>
            ) : null}
            <Side
              label="To, about"
              token={to.token}
              name={displayTicker(to.ticker)}
              amount={gets > 0n ? formatShares(gets, WAD, 4) : ""}
              value={to.token}
              options={others.map((s) => ({ value: s.token, label: `${displayTicker(s.ticker)}, ${s.name}` }))}
              onValue={setWanted}
            />
          </div>
        }
        hint={
          <>
            <Have>
              You have <Mine>{worth}</Mine>
            </Have>{" "}
            <button
              type="button"
              className="text-link"
              onClick={() => (all ? clear() : setAll(true))}
              aria-pressed={all}
            >
              All
            </button>
          </>
        }
      />
      {waits ? (
        <ErrorNote text={`${displayTicker(waits.ticker)} can only be traded while the US market is open.`} />
      ) : null}
      {afterHours && !waits ? (
        <AfterHoursConsent
          checked={consent}
          onChange={setConsent}
          warning="The US market isn't open, so this swaps at after-hours prices."
          usesUpTo="You'll see the least you can get before you sign."
        />
      ) : null}
      {flow.error && !flow.review ? <ErrorNote text={flow.error} /> : null}
      <Button
        variant="primary"
        size="lg"
        block
        disabled={raw === 0n || over || !!waits || (afterHours && !consent)}
        busy={flow.busy && !flow.review}
        onClick={() => flow.prepare(() => prepareSwap(account.address, from, raw, to.token))}
      >
        Continue
      </Button>
      <ConfirmSheet flow={flow} title="Check this swap" />
    </div>
  );
}
