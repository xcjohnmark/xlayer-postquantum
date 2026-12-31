"use client";

import { type Address as Addr, type AmountInput, amountValue, formatShares, rawFromShares, STOCKS } from "@app/shared";
import Link from "next/link";
import { useState } from "react";
import { iconSwap } from "../icons/generated";
import type { Asset } from "../lib/chain";
import { displayTicker } from "../lib/display";
import { useAccount, useAssets, useLive } from "../lib/queries";
import { prepareSwap, tradableNow } from "../lib/relay";
import { useMarket } from "../lib/useMarket";
import type { StoredAccount } from "../lib/vault";
import { AfterHoursConsent } from "./AfterHoursConsent";
import { AmountEntry } from "./AmountEntry";
import { Button } from "./Button";
import { ConfirmSheet, SentView, useOrder } from "./OrderFlow";
import { tokenAmount } from "./OrderReview";
import { NoAccount, NotLive } from "./ReceiveScreen";
import { ScreenCap } from "./ScreenCap";
import { usable } from "./SendScreen";
import { ErrorNote } from "./WelcomeScreen";

/** One stock into another, in one signed instruction, with one fee. */
export function SwapScreen() {
  const account = useAccount();
  const live = useLive();
  const assets = useAssets(account?.address);
  return (
    <>
      <ScreenCap path="/swap" />
      <div className="content">
        <div className="content-in">
          <div className="flow stack-panels">
            {account === null ? <NoAccount /> : null}
            {account && !live.data ? <NotLive checking={live.isPending} failed={!!live.error} /> : null}
            {account && live.data ? (
              assets.data?.some((a) => usable("/sell", a)) ? (
                <SwapForm account={account} assets={assets.data} />
              ) : assets.isPending ? (
                <p className="muted">Loading your balance…</p>
              ) : assets.error ? (
                <ErrorNote text="We can't load your balance right now. Nothing has been swapped." />
              ) : (
                <section className="card card-pad empty">
                  <p>You have no stock to swap yet.</p>
                  <Link className="btn btn-primary btn-lg" href="/receive">
                    Receive money
                  </Link>
                </section>
              )
            ) : null}
          </div>
        </div>
      </div>
    </>
  );
}

function SwapForm({ account, assets }: { account: StoredAccount; assets: readonly Asset[] }) {
  const flow = useOrder(account);
  const market = useMarket();
  const held = assets.filter((a) => usable("/sell", a));
  const [token, setToken] = useState(held[0]?.token);
  const from = held.find((a) => a.token === token) ?? (held[0] as Asset);
  const others = STOCKS.filter((s) => s.token !== from.stock);
  const [wanted, setWanted] = useState<Addr>();
  const to = (others.find((s) => s.token === wanted) ?? others[0])?.token as Addr;
  const [amount, setAmount] = useState<AmountInput>({ unit: "shares", text: "" });
  // "All" is the exact balance. What is typed has fewer digits, and would leave a little behind.
  const [all, setAll] = useState(false);
  const [consent, setConsent] = useState(false);
  const raw = all ? from.raw : rawFromShares(amountValue(amount).value, from.multiplierWad);
  const afterHours = market?.state !== "open";
  const waits = [from.stock, to].map((t) => STOCKS.find((s) => s.token === t)).find((s) => s && !tradableNow(s));
  const total = `${formatShares(from.raw, from.multiplierWad, 6)} ${displayTicker(from.ticker)}`;
  const clear = () => {
    setAll(false);
    setAmount({ unit: "shares", text: "" });
  };

  if (flow.sent) {
    return (
      <SentView
        sent={flow.sent}
        self={account.address}
        again="Swap more"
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
      <div className="field">
        <label htmlFor="swap-from">Swap from</label>
        <div className="input">
          <select
            id="swap-from"
            value={from.token}
            onChange={(e) => {
              setToken(e.target.value as Addr);
              clear();
            }}
          >
            {held.map((a) => (
              <option key={a.token} value={a.token}>
                {tokenAmount(a.token, a.raw, assets)}
              </option>
            ))}
          </select>
        </div>
      </div>
      <div className="field">
        <label htmlFor="swap-to">To</label>
        <div className="input">
          <select id="swap-to" value={to} onChange={(e) => setWanted(e.target.value as Addr)}>
            {others.map((s) => (
              <option key={s.token} value={s.token}>
                {displayTicker(s.ticker)} · {s.name}
              </option>
            ))}
          </select>
        </div>
      </div>
      <AmountEntry
        input={
          all ? { unit: "shares", text: formatShares(from.raw, from.multiplierWad, 6).replaceAll(",", "") } : amount
        }
        onInput={(next) => {
          if (all) return clear();
          setAmount(next);
        }}
        ticker={displayTicker(from.ticker)}
        hint={raw > from.raw ? `You have ${total}` : `${total} available`}
      />
      <Button block onClick={() => setAll(true)} disabled={all}>
        Swap all of it
      </Button>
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
        icon={iconSwap}
        disabled={raw === 0n || raw > from.raw || !!waits || (afterHours && !consent)}
        busy={flow.busy && !flow.review}
        onClick={() => flow.prepare(() => prepareSwap(account.address, from, raw, to))}
      >
        Review
      </Button>
      <ConfirmSheet flow={flow} title="Confirm swap" assets={assets} />
    </>
  );
}
