"use client";

/** Review, sign, deliver, confirm: the same steps for every order, whatever screen prepared it. */

import { type Address as Addr, CASH, formatShares, formatUsd, PouchApiError, STOCKS, WAD } from "@app/shared";
import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import type { Hex } from "viem";
import type { Asset } from "../lib/chain";
import { displayTicker } from "../lib/display";
import { confirmPayment, type Order, submitOrder, terms } from "../lib/relay";
import { type StoredAccount, unlock, VaultError } from "../lib/vault";
import { Button } from "./Button";
import { Field } from "./Field";
import { type KeyValue, PasskeySheet } from "./PasskeySheet";
import { Address } from "./Recipient";
import { StatusSteps } from "./Status";
import { ErrorNote } from "./WelcomeScreen";

export type Rates = Pick<Asset, "token" | "multiplierWad"> & Partial<Pick<Asset, "kind" | "raw">>;

/** Whether a token is dollars, its ticker, and which form of a stock it is: all from its address (R9). */
function named(token: Addr): [dollars: boolean, ticker: string, form: string] {
  const cash = { [CASH.usdg]: "USDG", [CASH.usdc]: "USDC", [CASH.usdt0]: "USDT0" }[token as string];
  if (cash) return [true, cash, ""];
  const stock = STOCKS.find((s) => s.token === token || s.xStock === token);
  return [false, displayTicker(stock?.ticker ?? ""), stock?.token === token ? " (wrapped)" : ""];
}
const shares = (token: Addr, raw: bigint, assets: readonly Rates[]) =>
  formatShares(raw, assets.find((a) => a.token === token)?.multiplierWad ?? WAD, 6);

/** An amount in words people use: "$5.00 USDC" or "0.25 AAPL". */
export function tokenAmount(token: Addr, raw: bigint, assets: readonly Rates[]): string {
  const [dollars, ticker, form] = named(token);
  return `${dollars ? formatUsd(raw) : shares(token, raw, assets)} ${ticker}${form}`;
}

/** Dollars given for a stock, which is a purchase. Otherwise a swap gives a stock. */
const isBuy = (o: Order) => o.kind === "conversion" && !!o.swap && o.given.every((g) => named(g.token)[0]);

const cashOf = (o: Order) =>
  o.kind === "sale" ? o.sale.cash : o.kind === "conversion" ? o.conversion.token : o.payment.token;
const percent = (bps: bigint) => `${bps / 100n}.${(bps % 100n).toString().padStart(2, "0")}%`;

const headline = (o: Order, assets: readonly Rates[]) =>
  o.kind === "conversion" && o.swap
    ? `About ${tokenAmount(o.conversion.token, o.swap.about, assets)}`
    : tokenAmount(cashOf(o), terms(o).amount, assets);

/** Built from the exact fields that get signed (R18), never from what was typed. */
export function reviewRows(o: Order, self: string, assets: readonly Rates[]): KeyValue[] {
  const { to, amount, fee } = terms(o);
  const show = (token: Addr, raw: bigint) => tokenAmount(token, raw, assets);
  const costs: KeyValue[] = [
    { label: "Pouch fee (0.5%)", value: show(o.kind === "conversion" ? o.conversion.feeToken : cashOf(o), fee) },
    { label: "Network fee", value: "Paid by Pouch" },
  ];
  if (o.kind === "conversion" && o.swap) {
    const buy = isBuy(o);
    const cash = assets.reduce((n, a) => (a.kind === "cash" ? n + (a.raw ?? 0n) : n), 0n);
    const spent = o.given.reduce((n, g) => n + g.most, 0n);
    return [
      ...o.given.map((g) => ({ label: buy ? "You spend" : "You give", value: show(g.token, g.most) })),
      { label: "You get about", value: show(o.conversion.token, o.swap.about) },
      { label: "Never less than", value: show(o.conversion.token, amount) },
      { label: buy ? "Above market price" : "Below market price", value: `${percent(o.swap.costBps)}, fee included` },
      ...costs,
      ...(buy && cash >= spent ? [{ label: "Cash after", value: formatUsd(cash - spent) }] : []),
    ];
  }
  const rows: KeyValue[] = [
    { label: to === self ? "You get" : "They get", value: show(cashOf(o), amount) },
    ...(to === self ? [] : [{ label: "To", value: <Address address={to} /> }]),
    ...costs,
  ];
  if (o.kind === "payment") return [...rows, { label: "You pay", value: show(o.payment.token, amount + fee) }];
  const given = o.kind === "sale" ? [{ token: o.sale.stock, about: o.about, most: o.sale.maxSold }] : o.given;
  const [only] = given;
  if (given.length === 1 && only) {
    return [
      ...rows,
      { label: "You sell about", value: show(only.token, only.about) },
      { label: "Never more than", value: show(only.token, only.most) },
    ];
  }
  return [
    ...rows,
    ...given.map((g) => {
      const [dollars, ticker, form] = named(g.token);
      const [about, most] = [g.about, g.most].map((raw) => (dollars ? formatUsd(raw) : shares(g.token, raw, assets)));
      const value = g.about === g.most ? most : `About ${about}, never more than ${most}`;
      return { label: `From ${ticker}${form}`, value };
    }),
  ];
}

interface Sent {
  order: Order;
  txHash: Hex;
  state: "waiting" | "paid" | "failed" | "unknown";
}

export function useOrder(account: StoredAccount) {
  const queries = useQueryClient();
  const [review, setReview] = useState<Order>();
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  const [sent, setSent] = useState<Sent>();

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

  const prepare = (make: () => Promise<Order>) => attempt(async () => setReview(await make()));

  const confirm = () =>
    attempt(async () => {
      if (!review) return;
      const key = await unlock(account, password);
      let txHash: Hex;
      try {
        txHash = await submitOrder(account, review, key);
      } finally {
        key.secretKey.fill(0);
      }
      setPassword("");
      setReview(undefined);
      setSent({ order: review, txHash, state: "waiting" });
      const state = await confirmPayment(account.address, terms(review).paymentId, txHash).then(
        (ok) => (ok ? "paid" : "failed"),
        () => "unknown" as const,
      );
      setSent({ order: review, txHash, state });
      void queries.invalidateQueries({ queryKey: ["assets"] });
    });

  return { account, review, setReview, password, setPassword, busy, error, sent, setSent, prepare, confirm };
}
export type OrderFlow = ReturnType<typeof useOrder>;

export function ConfirmSheet({ flow, title, assets }: { flow: OrderFlow; title: string; assets: readonly Rates[] }) {
  const { account, review, busy, error } = flow;
  return (
    <PasskeySheet
      open={!!review}
      title={title}
      rows={review ? reviewRows(review, account.address, assets) : []}
      busy={busy}
      confirmLabel={account.method === "passkey" ? "Confirm with passkey" : "Sign and send"}
      onConfirm={flow.confirm}
      onClose={() => {
        if (!busy) flow.setReview(undefined);
      }}
    >
      {account.method === "password" ? (
        <Field
          label="Password"
          type="password"
          autoComplete="current-password"
          value={flow.password}
          onChange={(e) => flow.setPassword(e.target.value)}
        />
      ) : null}
      {error ? <ErrorNote text={error} /> : null}
    </PasskeySheet>
  );
}

export function SentView({
  sent,
  self,
  again,
  assets,
  onAgain,
}: {
  sent: Sent;
  self: string;
  again: string;
  assets: readonly Rates[];
  onAgain: () => void;
}) {
  const { state, order } = sent;
  const { to } = terms(order);
  const kept = to === self;
  const swap = order.kind === "conversion" && !!order.swap;
  return (
    <>
      <section className="card card-pad stack-panels">
        <h2 className="h2">{headline(order, assets)}</h2>
        {kept ? <p className="muted">Added to your {swap ? "stocks" : "cash"}</p> : <Address address={to} />}
        {state === "waiting" || state === "paid" ? (
          <StatusSteps
            steps={[
              { label: "Signed with your quantum-safe key", state: "done" },
              { label: "Confirming on X Layer", state: state === "paid" ? "done" : "now" },
              {
                label: isBuy(order) ? "Bought" : swap ? "Swapped" : kept ? "Sold" : "Paid",
                state: state === "paid" ? "done" : "todo",
              },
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
