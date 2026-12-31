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
import { iconRequest, iconShare } from "../icons/generated";
import { useAccount, useLive } from "../lib/queries";
import { createRequest, draftRequest, type Mine, requestLink } from "../lib/requests";
import { type StoredAccount, unlock, VaultError } from "../lib/vault";
import { AmountEntry, Segmented } from "./AmountEntry";
import { Button } from "./Button";
import { CopyButton } from "./CopyButton";
import { Field } from "./Field";
import { type KeyValue, PasskeySheet } from "./PasskeySheet";
import { QrCode } from "./QrCode";
import { NoAccount, NotLive } from "./ReceiveScreen";
import { Address } from "./Recipient";
import { ScreenCap } from "./ScreenCap";
import { ErrorNote } from "./WelcomeScreen";

export const day = (seconds: bigint | string) =>
  new Date(Number(seconds) * 1_000).toLocaleDateString("en-GB", { day: "numeric", month: "long" }); // r1-ok: a time

export function RequestScreen() {
  const account = useAccount();
  const live = useLive();
  return (
    <>
      <ScreenCap path="/request" />
      <div className="content">
        <div className="content-in">
          <div className="flow stack-panels">
            {account === null ? <NoAccount /> : null}
            {account && !live.data ? <NotLive checking={live.isPending} failed={!!live.error} /> : null}
            {account && live.data ? <RequestForm account={account} /> : null}
          </div>
        </div>
      </div>
    </>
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
    const link = requestLink(made.id);
    const ask = `${made.usd ? `${formatUsd(BigInt(made.usd))} ` : ""}${made.note ? `for ${made.note}` : ""}`.trim();
    return (
      <>
        <h2 className="h2">{made.usd ? `Ask for ${formatUsd(BigInt(made.usd))}` : "Ask for any amount"}</h2>
        <QrCode value={link} label="QR code for your payment request" />
        <ShareButton link={link} text={ask ? `Please pay me ${ask}` : "Please pay me"} />
        <CopyButton text={link} label="Copy link" />
        <p className="muted">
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
        icon={iconRequest}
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
        Review
      </Button>
      <Link className="btn btn-ghost btn-block" href="/requests">
        My requests
      </Link>
      <PasskeySheet
        open={!!review}
        title="Confirm request"
        rows={review ? requestRows(review, text) : []}
        busy={busy}
        confirmLabel={account.method === "passkey" ? "Sign with passkey" : "Sign request"}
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

/** The phone's own share sheet, where there is one. */
function ShareButton({ link, text }: { link: string; text: string }) {
  if (typeof navigator.share !== "function") return null;
  return (
    <Button
      variant="primary"
      size="lg"
      block
      icon={iconShare}
      onClick={() => navigator.share({ title: "Pouch", text, url: link }).catch(() => undefined)}
    >
      Share link
    </Button>
  );
}
