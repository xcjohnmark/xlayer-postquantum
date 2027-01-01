"use client";

/** Ask for money: a signed request, shared as a link or a QR code (product.md §5.3). */

import {
  type AmountInput,
  amountValue,
  formatUsd,
  MAX_NOTE,
  MAX_ORDER_USDC,
  type PaymentRequest,
  PouchApiError,
} from "@app/shared";
import Link from "next/link";
import { useId, useState } from "react";
import { useAccount, useLive } from "../lib/queries";
import { createRequest, draftRequest, type Mine, requestLink } from "../lib/requests";
import { type StoredAccount, unlock, VaultError } from "../lib/vault";
import { AmountEntry, Segmented } from "./AmountEntry";
import { Button } from "./Button";
import { ErrorNote } from "./ErrorNote";
import { Field } from "./Field";
import { NoAccount, NotLive } from "./Gate";
import { Page } from "./Page";
import { type KeyValue, PasskeySheet } from "./PasskeySheet";
import { Address } from "./Recipient";
import { RequestReady } from "./RequestReady";

export const day = (seconds: bigint | string) =>
  new Date(Number(seconds) * 1_000).toLocaleDateString("en-GB", { day: "numeric", month: "long" }); // r1-ok: a time

export function RequestScreen() {
  const account = useAccount();
  const live = useLive();
  return (
    <Page path="/request">
      {account === null ? <NoAccount /> : null}
      {account && !live.data ? <NotLive checking={live.isPending} failed={!!live.error} /> : null}
      {account && live.data ? <RequestForm account={account} /> : null}
    </Page>
  );
}

/** What the person signs, read from the request itself (R18). */
export const requestRows = (r: PaymentRequest, note: string): KeyValue[] => [
  { label: "You ask for", value: r.usdMicros ? formatUsd(r.usdMicros) : "Whatever they choose" },
  { label: "Paid to", value: <Address address={r.recipient} /> },
  ...(note ? [{ label: "For", value: note }] : []),
  { label: "Can be paid", value: r.reusable ? "Many times" : "Once" },
  { label: "Open until", value: day(r.expiry) },
];

function RequestForm({ account }: { account: StoredAccount }) {
  const [open, setOpen] = useState(false);
  const [amount, setAmount] = useState<AmountInput>({ unit: "usd", text: "" });
  const [note, setNote] = useState("");
  const [days, setDays] = useState("7");
  const [reusable, setReusable] = useState(false);
  const [review, setReview] = useState<PaymentRequest>();
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  const [made, setMade] = useState<Mine>();
  const daysId = useId();

  const attempt = async (work: () => Promise<void>) => {
    setBusy(true);
    setError(undefined);
    try {
      await work();
    } catch (e) {
      const known = e instanceof PouchApiError || e instanceof VaultError;
      setError(known ? e.message : "Something went wrong. No request was made.");
    }
    setBusy(false);
  };
  const usd = amountValue(amount).value;
  const text = note.trim();

  if (made) {
    return (
      <>
        <RequestReady usdcRaw={made.usd ? BigInt(made.usd) : null} note={made.note} link={requestLink(made.id)} />
        <p className="muted small center">
          Open until {day(made.expiry)}. Anyone with the link can see the amount, the note and your address.
        </p>
        <Link className="btn btn-ghost btn-block" href="/requests">
          My requests
        </Link>
      </>
    );
  }

  return (
    <>
      <Segmented
        label="Amount"
        value={open ? "open" : "fixed"}
        onValue={(x) => setOpen(x === "open")}
        options={[
          { value: "fixed", label: "Set an amount" },
          { value: "open", label: "They choose" },
        ]}
      />
      {open ? null : (
        <AmountEntry
          input={amount}
          onInput={setAmount}
          over={usd > MAX_ORDER_USDC}
          hint={
            usd > MAX_ORDER_USDC
              ? `The most is ${formatUsd(MAX_ORDER_USDC)} for now`
              : "You receive this much in dollars"
          }
        />
      )}
      <Field
        label="What is it for? (optional)"
        value={note}
        maxLength={MAX_NOTE}
        autoComplete="off"
        onChange={(e) => setNote(e.target.value)}
        hint="Anyone with the link can read this."
      />
      <div className="field">
        <label htmlFor={daysId}>Stays open for</label>
        <div className="input">
          <select id={daysId} value={days} onChange={(e) => setDays(e.target.value)}>
            <option value="1">1 day</option>
            <option value="7">7 days</option>
            <option value="30">30 days</option>
          </select>
        </div>
      </div>
      <label className="check-line">
        <input type="checkbox" checked={reusable} onChange={(e) => setReusable(e.target.checked)} />
        <span>It can be paid more than once</span>
      </label>
      {error && !review ? <ErrorNote text={error} /> : null}
      <Button
        variant="primary"
        size="lg"
        block
        busy={busy && !review}
        disabled={!open && (usd === 0n || usd > MAX_ORDER_USDC)}
        onClick={() =>
          attempt(async () =>
            setReview(
              await draftRequest(account, { usd: open ? null : usd, note: text, days: BigInt(days), reusable }),
            ),
          )
        }
      >
        Continue
      </Button>
      <Link className="btn btn-ghost btn-block" href="/requests">
        My requests
      </Link>
      <PasskeySheet
        open={!!review}
        title="Check this request"
        rows={review ? requestRows(review, text) : []}
        busy={busy}
        confirmLabel="Sign request"
        passkey={account.method === "passkey"}
        onClose={() => {
          if (!busy) setReview(undefined);
        }}
        onConfirm={() =>
          attempt(async () => {
            if (!review) return;
            const key = await unlock(account, password);
            try {
              setMade(await createRequest(account, review, text, key));
            } finally {
              key.secretKey.fill(0);
            }
            setPassword("");
            setReview(undefined);
          })
        }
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
