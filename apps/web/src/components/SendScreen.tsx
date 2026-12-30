"use client";

import {
  type Address as Addr,
  type AmountInput,
  amountValue,
  CASH,
  checkAddress,
  formatShares,
  formatUsd,
  PouchApiError,
  pouchFee,
  rawFromShares,
  stockByToken,
} from "@app/shared";
import { useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useState } from "react";
import type { Hex } from "viem";
import { iconPay, iconSell, iconSend } from "../icons/generated";
import type { Asset } from "../lib/chain";
import { displayTicker } from "../lib/display";
import { useAccount, useAssets, useLive } from "../lib/queries";
import { confirmPayment, type Order, preparePayment, prepareSale, submitOrder, terms } from "../lib/relay";
import { TOLERANCE_BPS } from "../lib/sale";
import { useMarket } from "../lib/useMarket";
import { type StoredAccount, unlock, VaultError } from "../lib/vault";
import { AfterHoursConsent } from "./AfterHoursConsent";
import { AmountEntry } from "./AmountEntry";
import { Button } from "./Button";
import { Field } from "./Field";
import { type KeyValue, PasskeySheet } from "./PasskeySheet";
import { NoAccount, NotLive } from "./ReceiveScreen";
import { Address } from "./Recipient";
import { ScreenCap } from "./ScreenCap";
import { StatusSteps } from "./Status";
import { ErrorNote } from "./WelcomeScreen";

const name = (a: Asset) => (a.kind === "cash" ? a.ticker : `${displayTicker(a.ticker)}${a.note ? " (wrapped)" : ""}`);
/** An amount of this asset in words people use: dollars for cash, shares for stock. */
const shown = (a: Asset, raw: bigint, decimals = 6) =>
  a.kind === "cash" ? `${formatUsd(raw)} ${a.ticker}` : `${formatShares(raw, a.multiplierWad, decimals)} ${name(a)}`;

/**
 * One form, three jobs. "/pay": the other person always gets dollars, from cash or by selling just enough stock.
 * "/send": they get the holding itself. "/sell": stock becomes your own cash.
 */
export type MoveScreen = "/pay" | "/send" | "/sell";
const COPY = {
  "/pay": { from: "Pay from", empty: "There's nothing to pay with yet.", again: "Pay someone else", icon: iconPay },
  "/send": { from: "Send from", empty: "There's nothing to send yet.", again: "Send another", icon: iconSend },
  "/sell": { from: "Sell", empty: "You have no stock to sell yet.", again: "Sell more", icon: iconSell },
} as const;

/** Only the wrapped form trades in a pool; plain xStocks can be sent as they are. */
const sellable = (a: Asset) => a.kind === "stock" && a.note === "wrapped";
export const usable = (screen: MoveScreen, a: Asset): boolean =>
  a.raw > 0n && (screen === "/send" || (screen === "/pay" && a.kind === "cash") || sellable(a));

/** The most dollars a stock can deliver after the sale's tolerance and the fee. */
export const maxFromSale = (a: Pick<Asset, "valueUsdcRaw">): bigint =>
  maxSendable(((a.valueUsdcRaw ?? 0n) * 10_000n) / (10_000n + TOLERANCE_BPS));

/** The most that can be sent and still leave the fee. */
export function maxSendable(raw: bigint): bigint {
  let x = (raw * 10_000n) / 10_050n;
  while (x > 0n && x + pouchFee(x) > raw) x -= 1n;
  return x;
}

/** Raw units for what was typed. Shares round up, so the recipient is never short. */
export function typedRaw(input: AmountInput, a: Pick<Asset, "kind" | "multiplierWad">): bigint {
  const { value } = amountValue(input);
  return a.kind === "cash" ? value : rawFromShares(value, a.multiplierWad);
}

export function SendScreen({ path }: { path: MoveScreen }) {
  const account = useAccount();
  const live = useLive();
  const assets = useAssets(account?.address);
  const held = assets.data?.filter((a) => usable(path, a));
  return (
    <>
      <ScreenCap path={path} />
      <div className="content">
        <div className="content-in">
          <div className="flow stack-panels">
            {account === null ? <NoAccount /> : null}
            {account && !live.data ? <NotLive checking={live.isPending} failed={!!live.error} /> : null}
            {account && live.data ? (
              held?.length ? (
                <SendForm path={path} account={account} held={held} />
              ) : assets.isPending ? (
                <p className="muted">Loading your balance…</p>
              ) : assets.error ? (
                <ErrorNote text="We can't load your balance right now. Nothing has been sent." />
              ) : (
                <section className="card card-pad empty">
                  <p>{COPY[path].empty}</p>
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

const cashName = (o: Order & { kind: "sale" }) => (o.sale.cash === CASH.usdc ? "USDC" : "USDG");
const delivered = (a: Asset, o: Order) =>
  o.kind === "sale" ? `${formatUsd(o.sale.amount)} ${cashName(o)}` : shown(a, o.payment.amount);

/** Built from the exact fields that get signed (R18), never from what was typed. */
export function reviewRows(a: Asset, o: Order, self: string): KeyValue[] {
  const { to, amount, fee } = terms(o);
  const rows: KeyValue[] = [
    { label: to === self ? "You get" : "They get", value: delivered(a, o) },
    ...(to === self ? [] : [{ label: "To", value: <Address address={to} /> }]),
    { label: "Pouch fee (0.5%)", value: o.kind === "sale" ? `${formatUsd(fee)} ${cashName(o)}` : shown(a, fee) },
    { label: "Network fee", value: "Paid by Pouch" },
  ];
  if (o.kind === "payment") return [...rows, { label: "You pay", value: shown(a, amount + fee) }];
  const ticker = displayTicker(stockByToken(o.sale.stock)?.ticker ?? "");
  const shares = (raw: bigint) => `${formatShares(raw, a.multiplierWad, 6)} ${ticker}`;
  return [
    ...rows,
    { label: "You sell about", value: shares(o.about) },
    { label: "Never more than", value: shares(o.sale.maxSold) },
  ];
}

type Sent = { asset: Asset; order: Order; txHash: Hex; state: "waiting" | "paid" | "failed" | "unknown" };

function SendForm({ path, account, held }: { path: MoveScreen; account: StoredAccount; held: readonly Asset[] }) {
  const queries = useQueryClient();
  const [token, setToken] = useState<Addr>(held[0]?.token as Addr);
  const asset = held.find((a) => a.token === token) ?? (held[0] as Asset);
  const [to, setTo] = useState("");
  const unitFor = (a: Asset) => (a.kind === "cash" || path !== "/send" ? "usd" : "shares");
  const [amount, setAmount] = useState<AmountInput>({ unit: unitFor(asset), text: "" });
  const [review, setReview] = useState<{ asset: Asset; order: Order }>();
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  const [sent, setSent] = useState<Sent>();
  const [consent, setConsent] = useState(false);
  const market = useMarket();

  const recipient = checkAddress(to);
  const toSelf = recipient.ok && recipient.address === account.address;
  const toError =
    to && !recipient.ok
      ? recipient.reason === "BAD_CHECKSUM"
        ? "This address has a typo. Copy it again."
        : "That isn't an X Layer address."
      : toSelf
        ? "This is your own account."
        : undefined;
  const selling = path !== "/send" && asset.kind === "stock";
  const raw = selling ? amountValue(amount).value : typedRaw(amount, asset);
  const max = selling ? maxFromSale(asset) : maxSendable(asset.raw);
  const available = selling ? formatUsd(max) : shown(asset, max);
  const afterHours = selling && market?.state !== "open";
  const target = path === "/sell" ? account.address : recipient.ok && !toSelf ? recipient.address : undefined;
  const ready = !!target && raw > 0n && raw <= max && (!afterHours || consent);

  const attempt = async (work: () => Promise<void>) => {
    setBusy(true);
    setError(undefined);
    try {
      await work();
    } catch (e) {
      const known = e instanceof VaultError || e instanceof PouchApiError;
      setError(known ? e.message : "Something went wrong. Check your balance before trying again.");
    }
    setBusy(false);
  };

  const openReview = () =>
    attempt(async () => {
      if (!target) return;
      const order = selling
        ? await prepareSale(account.address, asset.token, asset.raw, target, raw)
        : await preparePayment(account.address, asset.token, target, raw);
      setReview({ asset, order });
    });

  const confirm = () =>
    attempt(async () => {
      if (!review) return;
      const key = await unlock(account, password);
      let txHash: Hex;
      try {
        txHash = await submitOrder(account, review.order, key);
      } finally {
        key.secretKey.fill(0);
      }
      setPassword("");
      setReview(undefined);
      setSent({ ...review, txHash, state: "waiting" });
      const state = await confirmPayment(account.address, terms(review.order).paymentId, txHash).then(
        (ok) => (ok ? "paid" : "failed"),
        () => "unknown" as const,
      );
      setSent({ ...review, txHash, state });
      void queries.invalidateQueries({ queryKey: ["assets"] });
    });

  if (sent)
    return <SentView sent={sent} self={account.address} again={COPY[path].again} onAgain={() => setSent(undefined)} />;

  const rows = review ? reviewRows(review.asset, review.order, account.address) : [];
  return (
    <>
      <div className="field">
        <label htmlFor="send-asset">{COPY[path].from}</label>
        <div className="input">
          <select
            id="send-asset"
            value={asset.token}
            onChange={(e) => {
              const next = held.find((a) => a.token === e.target.value);
              if (!next) return;
              setToken(next.token);
              setAmount({ unit: unitFor(next), text: "" });
            }}
          >
            {held.map((a) => (
              <option key={a.token} value={a.token}>
                {shown(a, a.raw)}
              </option>
            ))}
          </select>
        </div>
      </div>
      {path === "/sell" ? null : (
        <Field
          label="To"
          placeholder="0x…"
          autoComplete="off"
          spellCheck={false}
          value={to}
          onChange={(e) => setTo(e.target.value)}
          error={toError}
        />
      )}
      <AmountEntry
        input={amount}
        onInput={setAmount}
        ticker={displayTicker(asset.ticker)}
        hint={
          raw > max ? `The most you can move is ${available} after the fee` : `${available} available after the fee`
        }
      />
      {afterHours ? (
        <AfterHoursConsent
          checked={consent}
          onChange={setConsent}
          warning="The US market isn't open, so this sells at the after-hours price."
          usesUpTo="You'll see the exact limit before you sign."
        />
      ) : null}
      {error && !review ? <ErrorNote text={error} /> : null}
      <Button
        variant="primary"
        size="lg"
        block
        icon={COPY[path].icon}
        disabled={!ready}
        busy={busy && !review}
        onClick={openReview}
      >
        Review
      </Button>
      <PasskeySheet
        open={!!review}
        title={path === "/sell" ? "Confirm sale" : "Confirm payment"}
        rows={rows}
        busy={busy}
        confirmLabel={account.method === "passkey" ? "Confirm with passkey" : "Sign and send"}
        onConfirm={confirm}
        onClose={() => {
          if (!busy) setReview(undefined);
        }}
      >
        {account.method === "password" ? (
          <Field
            label="Password"
            type="password"
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        ) : null}
        {error ? <ErrorNote text={error} /> : null}
      </PasskeySheet>
    </>
  );
}

function SentView({ sent, self, again, onAgain }: { sent: Sent; self: string; again: string; onAgain: () => void }) {
  const { state, order } = sent;
  const { to } = terms(order);
  const kept = to === self;
  return (
    <>
      <section className="card card-pad stack-panels">
        <h2 className="h2">{delivered(sent.asset, order)}</h2>
        {kept ? <p className="muted">Added to your cash</p> : <Address address={to} />}
        {state === "waiting" || state === "paid" ? (
          <StatusSteps
            steps={[
              { label: "Signed with your quantum-safe key", state: "done" },
              { label: "Confirming on X Layer", state: state === "paid" ? "done" : "now" },
              { label: kept ? "Sold" : "Paid", state: state === "paid" ? "done" : "todo" },
            ]}
          />
        ) : null}
      </section>
      {state === "failed" ? <ErrorNote text="X Layer refused this payment. Your money hasn't moved." /> : null}
      {state === "unknown" ? (
        <div className="banner banner-warning" role="alert">
          <span>We couldn't confirm this yet. Check it on OKLink before sending again, so you don't pay twice.</span>
        </div>
      ) : null}
      <a
        className="btn btn-block"
        href={`https://www.oklink.com/xlayer/tx/${sent.txHash}`}
        target="_blank"
        rel="noopener noreferrer"
      >
        View on OKLink
      </a>
      {state === "waiting" ? null : (
        <Button block onClick={onAgain}>
          {again}
        </Button>
      )}
    </>
  );
}
