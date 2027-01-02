"use client";

/** Review, sign, deliver, confirm: the same steps for every order, whatever screen prepared it. */

import { PouchApiError } from "@app/shared";
import { useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { type ReactNode, useState } from "react";
import type { Hex } from "viem";
import { iconExternal } from "../icons/generated";
import { cautionsFor, type Held, rememberPaid } from "../lib/caution";
import { type Order, terms } from "../lib/order";
import { clearToSign, follow, forget, type Pending, remember, unfollow } from "../lib/pending";
import { checkOrder, confirmPayment, maybeSent, submitOrder } from "../lib/relay";
import { type StoredAccount, unlock, VaultError } from "../lib/vault";
import { Button } from "./Button";
import { ErrorNote } from "./ErrorNote";
import { Field } from "./Field";
import { Icon } from "./Icon";
import { bigAmount, describe, keeps, type Left, type Rates, reviewRows, verb } from "./OrderReview";
import { PasskeySheet } from "./PasskeySheet";
import { Address } from "./Recipient";
import { SentFace } from "./SentFace";

interface Sent {
  order: Order;
  txHash: Hex;
  state: "waiting" | "paid" | "failed" | "unknown";
  /** What was left of the holding that paid, worked out from what was signed. */
  keep?: Left | undefined;
}

export interface Hooks {
  /** A last look, run while the order is checked and before anything is signed. */
  before?: () => Promise<void>;
  /** Told once X Layer has confirmed it. */
  paid?: (txHash: Hex) => void;
}

export function useOrder(account: StoredAccount, assets: readonly (Rates & Held)[], hooks: Hooks = {}) {
  const queries = useQueryClient();
  const [review, setReview] = useState<Order>();
  /** What has to be ticked before this one can be signed, and whether it was. */
  const [cautions, setCautions] = useState<readonly string[]>([]);
  const [accepted, setAccepted] = useState(false);
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  const [sent, setSent] = useState<Sent>();

  const attempt = async (work: () => Promise<void>, unknown: string) => {
    setBusy(true);
    setError(undefined);
    try {
      await work();
    } catch (e) {
      const known = e instanceof VaultError || e instanceof PouchApiError;
      setError(known ? e.message : unknown);
    }
    setBusy(false);
  };

  const prepare = (make: () => Promise<Order>) =>
    attempt(async () => {
      const order = await make();
      const [found] = await Promise.all([
        cautionsFor(account.address, order, assets),
        clearToSign(account.address, terms(order).nonce),
        checkOrder(account.address, order),
        hooks.before?.(),
      ]);
      setCautions(found);
      setAccepted(false);
      setReview(order);
    }, "We couldn't prepare this, so nothing was signed. Try again in a moment.");

  const confirm = () =>
    attempt(async () => {
      if (!review || (cautions.length && !accepted)) return;
      const key = await unlock(account, password);
      const { paymentId, nonce, deadline } = terms(review);
      const record: Pending = {
        account: account.address,
        paymentId,
        nonce: nonce.toString(),
        deadline: deadline.toString(),
        what: describe(review, account.address),
      };
      const keep = keeps(review, assets);
      let txHash: Hex;
      try {
        remember(record);
        follow(paymentId);
        txHash = await submitOrder(account, review, key);
      } catch (e) {
        if (e instanceof PouchApiError && e.code !== "STORAGE" && !maybeSent(e)) {
          remember({ ...record, refused: true });
        }
        unfollow(paymentId);
        throw e;
      } finally {
        key.secretKey.fill(0);
      }
      setPassword("");
      setReview(undefined);
      setSent({ order: review, txHash, state: "waiting", keep });
      const state = await confirmPayment(account.address, paymentId, txHash).then(
        (ok) => (ok ? "paid" : "failed"),
        () => "unknown" as const,
      );
      if (state === "paid") {
        forget(paymentId);
        if (terms(review).to !== account.address) rememberPaid(terms(review).to);
        hooks.paid?.(txHash);
      }
      if (state === "failed") remember({ ...record, refused: true });
      unfollow(paymentId);
      setSent({ order: review, txHash, state, keep });
      void queries.invalidateQueries({ queryKey: ["assets"] });
    }, "Something went wrong. Check Activity before you retry.");

  return {
    account,
    assets,
    cautions,
    accepted,
    setAccepted,
    review,
    setReview,
    password,
    setPassword,
    busy,
    error,
    sent,
    setSent,
    prepare,
    confirm,
  };
}
export type OrderFlow = ReturnType<typeof useOrder>;

/** A second confirmation, for what can't be undone. One tick covers everything listed. */
export function Cautions({
  list,
  accepted,
  onAccept,
}: {
  list: readonly string[];
  accepted: boolean;
  onAccept: (accepted: boolean) => void;
}) {
  if (!list.length) return null;
  return (
    <label className="consent">
      <input type="checkbox" checked={accepted} onChange={(e) => onAccept(e.currentTarget.checked)} />
      <span>
        <b>I've checked this payment</b>
        {list.map((text) => (
          <small key={text}>{text} </small>
        ))}
      </span>
    </label>
  );
}

export function ConfirmSheet({ flow, title }: { flow: OrderFlow; title: string }) {
  const { account, assets, review, busy, error } = flow;
  return (
    <PasskeySheet
      open={!!review}
      title={title}
      rows={review ? reviewRows(review, account.address, assets) : []}
      keep={review ? keeps(review, assets) : undefined}
      busy={busy}
      ready={!flow.cautions.length || flow.accepted}
      passkey={account.method === "passkey"}
      confirmLabel={review ? verb(review, account.address, assets) : "Confirm"}
      onConfirm={flow.confirm}
      onClose={() => {
        if (!busy) flow.setReview(undefined);
      }}
    >
      <Cautions list={flow.cautions} accepted={flow.accepted} onAccept={flow.setAccepted} />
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

/** The word for it, said only once X Layer has confirmed. */
const DONE: Record<string, string> = { Pay: "Paid", Send: "Sent", Sell: "Sold", Buy: "Bought", Swap: "Swapped" };

/** After signing: on its way, then landed. Nothing here says "Paid" before X Layer does (R22). */
export function SentView({
  flow,
  name,
  again,
  onAgain,
  onDone,
  children,
}: {
  flow: OrderFlow;
  /** What this device calls the person paid. */
  name?: string | undefined;
  again: string;
  /** Left out when there is nothing to repeat, as after paying a request. */
  onAgain?: () => void;
  /** Beside Home, "Done" clears the panel instead of leaving. */
  onDone?: () => void;
  /** Offered once it is paid. */
  children?: ReactNode;
}) {
  const { sent, account, assets } = flow;
  if (!sent) return null;
  const { state, order, keep } = sent;
  const { to } = terms(order);
  const kept = to === account.address;
  const swap = order.kind === "conversion" && !!order.swap;
  return (
    <div className="fill sent">
      <SentFace
        landed={state === "waiting" || state === "paid" ? state === "paid" : undefined}
        to={
          kept ? (
            <p className="muted">
              {state === "paid" ? `Added to your ${swap ? "stocks" : "cash"}` : "To your own account"}
            </p>
          ) : (
            <p className="who">
              {name ? <b>{name}</b> : null} <Address address={to} short={!!name} />
            </p>
          )
        }
        amount={bigAmount(order, assets)}
        words={
          state === "paid"
            ? DONE[verb(order, account.address, assets).split(" ")[0] ?? ""]
            : state === "waiting"
              ? "Confirming on X Layer"
              : state === "failed"
                ? "Not sent"
                : "Not confirmed yet"
        }
        keep={keep}
      />
      {state === "failed" ? <ErrorNote text="X Layer refused this payment. Your money hasn't moved." /> : null}
      {state === "unknown" ? (
        <div className="banner banner-warning" role="alert">
          <span>We couldn't confirm this yet. Check it on OKLink before sending again, so you don't pay twice.</span>
        </div>
      ) : null}
      {state === "paid" ? children : null}
      <div className="pair">
        <a
          className="btn btn-lg"
          href={`https://www.oklink.com/xlayer/tx/${sent.txHash}`}
          target="_blank"
          rel="noopener noreferrer"
        >
          <Icon icon={iconExternal} />
          OKLink
        </a>
        {onDone ? (
          <Button variant={state === "waiting" ? undefined : "primary"} size="lg" onClick={onDone}>
            {state === "waiting" ? "Close" : "Done"}
          </Button>
        ) : state === "waiting" ? (
          <Link className="btn btn-lg" href="/home">
            Close
          </Link>
        ) : (
          <Link className="btn btn-primary btn-lg" href="/home">
            Done
          </Link>
        )}
      </div>
      {state === "waiting" || !onAgain || onDone ? null : (
        <Button variant="ghost" block onClick={onAgain}>
          {again}
        </Button>
      )}
    </div>
  );
}
