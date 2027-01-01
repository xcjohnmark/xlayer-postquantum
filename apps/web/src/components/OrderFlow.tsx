"use client";

/** Review, sign, deliver, confirm: the same steps for every order, whatever screen prepared it. */

import { PouchApiError } from "@app/shared";
import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import type { Hex } from "viem";
import { type Order, terms } from "../lib/order";
import { clearToSign, follow, forget, type Pending, remember, unfollow } from "../lib/pending";
import { checkOrder, confirmPayment, submitOrder } from "../lib/relay";
import { type StoredAccount, unlock, VaultError } from "../lib/vault";
import { Button } from "./Button";
import { Field } from "./Field";
import { describe, headline, isBuy, type Rates, reviewRows } from "./OrderReview";
import { PasskeySheet } from "./PasskeySheet";
import { Address } from "./Recipient";
import { StatusSteps } from "./Status";
import { ErrorNote } from "./WelcomeScreen";

interface Sent {
  order: Order;
  txHash: Hex;
  state: "waiting" | "paid" | "failed" | "unknown";
}

/** Answers after which the payment may still have been sent. After any other, the relayer refused it. */
const UNSURE = new Set(["OFFLINE", "UNCONFIRMED", "INTERNAL", "ALREADY_PAID"]);

export interface Hooks {
  /** A last look, run while the order is checked and before anything is signed. */
  before?: () => Promise<void>;
  /** Told once X Layer has confirmed it. */
  paid?: (txHash: Hex) => void;
}

export function useOrder(account: StoredAccount, hooks: Hooks = {}) {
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

  const prepare = (make: () => Promise<Order>) =>
    attempt(async () => {
      const order = await make();
      await Promise.all([
        clearToSign(account.address, terms(order).nonce),
        checkOrder(account.address, order),
        hooks.before?.(),
      ]);
      setReview(order);
    });

  const confirm = () =>
    attempt(async () => {
      if (!review) return;
      const key = await unlock(account, password);
      const { paymentId, nonce, deadline } = terms(review);
      const record: Pending = {
        account: account.address,
        paymentId,
        nonce: nonce.toString(),
        deadline: deadline.toString(),
        what: describe(review, account.address),
      };
      let txHash: Hex;
      try {
        remember(record);
        follow(paymentId);
        txHash = await submitOrder(account, review, key);
      } catch (e) {
        if (e instanceof PouchApiError && e.code !== "STORAGE" && !UNSURE.has(e.code)) {
          remember({ ...record, refused: true });
        }
        unfollow(paymentId);
        throw e;
      } finally {
        key.secretKey.fill(0);
      }
      setPassword("");
      setReview(undefined);
      setSent({ order: review, txHash, state: "waiting" });
      const state = await confirmPayment(account.address, paymentId, txHash).then(
        (ok) => (ok ? "paid" : "failed"),
        () => "unknown" as const,
      );
      if (state === "paid") {
        forget(paymentId);
        hooks.paid?.(txHash);
      }
      if (state === "failed") remember({ ...record, refused: true });
      unfollow(paymentId);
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
  /** Left out when there is nothing to repeat, as after paying a request. */
  onAgain?: () => void;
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
      {state === "waiting" || !onAgain ? null : (
        <Button block onClick={onAgain}>
          {again}
        </Button>
      )}
    </>
  );
}
