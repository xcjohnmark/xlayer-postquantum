"use client";

/** Taking payments as a business: at the counter with a code, or from a website (product.md §7.5). */

import {
  type AmountInput,
  amountValue,
  type Business,
  type BusinessState,
  checkoutStatus,
  formatUsd,
  MAX_BUSINESS_NAME,
  MAX_ORDER_TEXT,
  MAX_ORDER_USDC,
  PouchApiError,
} from "@app/shared";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { type ReactNode, useState } from "react";
import type { Hex } from "viem";
import { iconLaptop } from "../icons/generated";
import {
  checkoutLink,
  draftBusiness,
  listCheckouts,
  loadBusiness,
  newApiKey,
  saveBusiness,
  setWebhook,
  takePayment,
  testWebhook,
  watchCheckout,
} from "../lib/business";
import { signIn } from "../lib/notices";
import { useAccount, useLive } from "../lib/queries";
import type { StoredAccount } from "../lib/vault";
import { when } from "./ActivityList";
import { AmountEntry } from "./AmountEntry";
import { Button } from "./Button";
import { CopyButton } from "./CopyButton";
import { ErrorNote } from "./ErrorNote";
import { Field } from "./Field";
import { NoAccount, NotLive } from "./Gate";
import { KeySheet } from "./KeySheet";
import { Landing } from "./Landing";
import { Mine } from "./Mine";
import { Page } from "./Page";
import { QrCode } from "./QrCode";
import { Address } from "./Recipient";
import { Wait } from "./Status";

const nowSec = () => BigInt(Math.floor(Date.now() / 1_000)); // r1-ok: a time, not money

/** Runs a step, and says what went wrong in words. */
function useAttempt() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  const attempt = async (work: () => Promise<void>) => {
    setBusy(true);
    setError(undefined);
    try {
      await work();
    } catch (e) {
      setError(e instanceof PouchApiError ? e.message : "Something went wrong. Nothing was changed.");
    }
    setBusy(false);
  };
  return { busy, error, attempt };
}

export function BusinessScreen() {
  const account = useAccount();
  return (
    <Page path="/business">
      {account === null ? <NoAccount /> : null}
      {account ? <Loaded account={account} /> : null}
    </Page>
  );
}

function Loaded({ account }: { account: StoredAccount }) {
  const [asking, setAsking] = useState(false);
  const [editing, setEditing] = useState(false);
  const q = useQuery({
    queryKey: ["business", account.address],
    queryFn: () => loadBusiness(account.address),
    retry: 1,
  });
  if (q.isPending) return <Wait text="Loading your business" />;
  if (q.error) {
    return (
      <>
        <ErrorNote
          text={q.error instanceof PouchApiError ? q.error.message : "Your business couldn't be loaded. Try again."}
        />
        <Button block busy={q.isFetching} onClick={() => void q.refetch()}>
          Try again
        </Button>
      </>
    );
  }
  if (!q.data) {
    return (
      <>
        <h2 className="h2">Get paid as a business</h2>
        <p>
          Customers pay from their stocks or their dollars. You always receive dollars, straight into this account, and
          you pay no fee.
        </p>
        <Button variant="primary" size="lg" block onClick={() => setAsking(true)}>
          Continue
        </Button>
        <KeySheet
          account={account}
          open={asking}
          title="Confirm it's your account"
          rows={[
            { label: "This lets Pouch", value: "Open your business settings on this device" },
            { label: "It can't", value: "Move your money" },
          ]}
          confirmLabel="Sign in"
          work={async (key) => {
            await signIn(account, key);
            await q.refetch();
          }}
          onClose={() => setAsking(false)}
        />
      </>
    );
  }
  const { seller } = q.data;
  if (!seller || editing) {
    return (
      <Profile
        account={account}
        now={seller?.business}
        onSaved={async () => {
          await q.refetch();
          setEditing(false);
        }}
        onCancel={seller ? () => setEditing(false) : undefined}
      />
    );
  }
  return <Desk state={q.data} business={seller.business} onEdit={() => setEditing(true)} />;
}

function Profile({
  account,
  now,
  onSaved,
  onCancel,
}: {
  account: StoredAccount;
  now: Business | undefined;
  onSaved: () => Promise<void>;
  onCancel: (() => void) | undefined;
}) {
  const [name, setName] = useState(now?.name ?? "");
  const [website, setWebsite] = useState(now?.website ?? "");
  const [draft, setDraft] = useState<Business>();
  const { busy, error, attempt } = useAttempt();
  return (
    <>
      <h2 className="h2">Your business</h2>
      <Field
        label="Business name"
        value={name}
        maxLength={MAX_BUSINESS_NAME}
        autoComplete="organization"
        onChange={(e) => setName(e.target.value)}
        hint="Customers see it before they pay."
      />
      <Field
        label="Website (optional)"
        value={website}
        maxLength={100}
        inputMode="url"
        autoComplete="url"
        placeholder="example.com"
        onChange={(e) => setWebsite(e.target.value)}
        hint="Customers can go back to this website after paying, and to no other."
      />
      {error ? <ErrorNote text={error} /> : null}
      <Button
        variant="primary"
        size="lg"
        block
        busy={busy}
        disabled={!name.trim()}
        onClick={() => attempt(async () => setDraft(await draftBusiness(account.address, name, website)))}
      >
        Continue
      </Button>
      {onCancel ? (
        <Button variant="ghost" block onClick={onCancel}>
          Cancel
        </Button>
      ) : null}
      <KeySheet
        account={account}
        open={!!draft}
        title="Sign your business profile"
        rows={
          draft
            ? [
                { label: "Name", value: draft.name },
                ...(draft.website ? [{ label: "Website", value: draft.website }] : []),
                { label: "Paid to", value: <Address address={draft.account} /> },
              ]
            : []
        }
        confirmLabel="Sign profile"
        work={async (key) => {
          if (!draft) return;
          await saveBusiness(account, draft, key);
          await onSaved();
        }}
        onClose={() => setDraft(undefined)}
      />
    </>
  );
}

function Desk({ state, business, onEdit }: { state: BusinessState; business: Business; onEdit: () => void }) {
  const live = useLive();
  const recent = useQuery({
    queryKey: ["checkouts", business.account],
    queryFn: listCheckouts,
    refetchInterval: 15_000,
  });
  return (
    <>
      <section className="card card-pad stack-panels">
        <div>
          <h2 className="h2">{business.name}</h2>
          {business.website ? <p className="muted">{business.website}</p> : null}
        </div>
        <Button onClick={onEdit}>Edit profile</Button>
      </section>
      {live.data ? <TakePayment /> : <NotLive checking={live.isPending} failed={!!live.error} />}
      {recent.data?.length ? (
        <section className="card" aria-label="Recent payments">
          <div className="card-head">
            <h2 className="day">Recent payments</h2>
          </div>
          {recent.data.map((c) => (
            <div key={c.id} className="row">
              <span className="row-main">
                <b>{c.order}</b>
                <small>
                  {c.paidAtMs
                    ? `Paid ${when(BigInt(c.paidAtMs) / 1_000n)}`
                    : c.expiry > nowSec()
                      ? "Waiting for payment"
                      : "Not paid in time"}
                </small>
              </span>
              <span className="row-end">
                <Mine>{formatUsd(c.usdMicros)}</Mine>
              </span>
            </div>
          ))}
        </section>
      ) : null}
      {recent.error ? <ErrorNote text="Your recent payments can't be loaded right now." /> : null}
      <ForYourWebsite state={state} account={business.account} />
    </>
  );
}

function TakePayment() {
  const queries = useQueryClient();
  const [amount, setAmount] = useState<AmountInput>({ unit: "usd", text: "" });
  const [order, setOrder] = useState("");
  const [id, setId] = useState<Hex>();
  const { busy, error, attempt } = useAttempt();
  const usd = amountValue(amount).value;
  if (id) {
    return (
      <Waiting
        id={id}
        onDone={() => {
          setId(undefined);
          setAmount({ unit: "usd", text: "" });
          setOrder("");
          void queries.invalidateQueries({ queryKey: ["checkouts"] });
        }}
      />
    );
  }
  return (
    <section className="card card-pad stack-panels" aria-label="Take a payment">
      <h2 className="h3">Take a payment</h2>
      <AmountEntry
        input={amount}
        onInput={setAmount}
        over={usd > MAX_ORDER_USDC}
        hint={
          usd > MAX_ORDER_USDC ? `The most is ${formatUsd(MAX_ORDER_USDC)} for now` : "You receive this much in dollars"
        }
      />
      <Field
        label="What is it for? (optional)"
        value={order}
        maxLength={MAX_ORDER_TEXT}
        autoComplete="off"
        onChange={(e) => setOrder(e.target.value)}
        hint="An order number, or what they're buying. The customer sees it."
      />
      {error ? <ErrorNote text={error} /> : null}
      <Button
        variant="primary"
        size="lg"
        block
        busy={busy}
        disabled={usd === 0n || usd > MAX_ORDER_USDC}
        onClick={() => attempt(async () => setId(await takePayment(usd, order.trim() || `Payment, ${when(nowSec())}`)))}
      >
        Show code
      </Button>
    </section>
  );
}

function Waiting({ id, onDone }: { id: Hex; onDone: () => void }) {
  const q = useQuery({
    queryKey: ["checkout", "mine", id],
    queryFn: () => watchCheckout(id),
    refetchInterval: (s) => (s.state.data?.payment ? false : 2_000),
  });
  const status = q.data ? checkoutStatus(q.data, nowSec()) : "open";
  const amount = q.data ? formatUsd(q.data.checkout.usdMicros) : "";
  return (
    <section className="card card-pad till" aria-label="Payment" data-paid={status === "paid" ? "" : undefined}>
      {status === "paid" ? <Landing landed /> : null}
      <h2 className="money money-xl">{amount}</h2>
      {status === "open" ? (
        <Wait text="Waiting for payment" />
      ) : (
        <p className="lead" role="status">
          {status === "paid" ? "Paid" : "Ran out of time"}
        </p>
      )}
      {status === "open" ? (
        <>
          <QrCode value={checkoutLink(id)} label="QR code for the customer to pay" />
          <CopyButton text={checkoutLink(id)} label="Copy link" />
        </>
      ) : null}
      {status === "paid" && q.data?.payment ? (
        <a
          className="btn btn-block"
          href={`https://www.oklink.com/xlayer/tx/${q.data.payment.txHash}`}
          target="_blank"
          rel="noopener noreferrer"
        >
          View on OKLink
        </a>
      ) : null}
      {q.error ? <ErrorNote text="We can't check this payment right now. Keep this open: we'll keep trying." /> : null}
      <Button variant={status === "open" ? "ghost" : "primary"} block onClick={onDone}>
        {status === "open" ? "Close" : "New payment"}
      </Button>
    </section>
  );
}

/** Something shown once. Leaving the page is the only way to lose it, so it says so. */
function Secret({ label, value }: { label: string; value: string }) {
  return (
    <div className="stack-panels" role="status">
      <p>
        <b>{label}</b>
      </p>
      <code className="codeblock">{value}</code>
      <CopyButton text={value} label="Copy" />
      <p className="muted">Copy it to your server now. Pouch can't show it again.</p>
    </div>
  );
}

function ForYourWebsite({ state, account }: { state: BusinessState; account: string }) {
  const queries = useQueryClient();
  const [key, setKey] = useState<string>();
  const [url, setUrl] = useState(state.webhookUrl ?? "");
  const [secret, setSecret] = useState<string | null>(null);
  const [answer, setAnswer] = useState<ReactNode>();
  const { busy, error, attempt } = useAttempt();
  const refresh = () => queries.invalidateQueries({ queryKey: ["business"] });
  return (
    <section className="card card-pad stack-panels" aria-label="For your website">
      <h2 className="h3">For your website or app</h2>
      <p className="muted">
        Add a Pay with stocks button to your checkout. The API key makes checkouts that pay this account. It can't move
        money.
      </p>
      <Link className="btn btn-block" href="/developers">
        Read the guide
      </Link>
      <CopyButton text={account} label="Copy your account address" />
      {key ? <Secret label="Your API key" value={key} /> : null}
      <Button
        block
        icon={iconLaptop}
        busy={busy}
        onClick={() =>
          attempt(async () => {
            setKey(await newApiKey());
            await refresh();
          })
        }
      >
        {state.keyEnd ? "Replace API key" : "Make an API key"}
      </Button>
      {state.keyEnd ? (
        <p className="muted">The key in use ends in {state.keyEnd}. Replacing it stops that one at once.</p>
      ) : null}
      {state.webhooks ? (
        <>
          <Field
            label="Tell my server when I'm paid"
            type="url"
            value={url}
            placeholder="https://api.example.com/pouch"
            autoComplete="off"
            onChange={(e) => setUrl(e.target.value)}
            hint="Saving makes a new signing secret."
          />
          <Button
            block
            busy={busy}
            disabled={!url.trim() && !state.webhookUrl}
            onClick={() =>
              attempt(async () => {
                setAnswer(undefined);
                setSecret(await setWebhook(url.trim()));
                await refresh();
              })
            }
          >
            {url.trim() || !state.webhookUrl ? "Save address" : "Turn off"}
          </Button>
          {secret ? <Secret label="Your signing secret" value={secret} /> : null}
          {state.webhookUrl ? (
            <Button
              variant="ghost"
              block
              busy={busy}
              onClick={() =>
                attempt(async () => {
                  const status = await testWebhook();
                  const ok = status >= 200 && status < 300;
                  setAnswer(
                    ok
                      ? "Your server answered. It works."
                      : `Your server ${status ? `answered ${status}` : "didn't answer"}.`,
                  );
                })
              }
            >
              Send a test
            </Button>
          ) : null}
          {answer ? <p role="status">{answer}</p> : null}
        </>
      ) : null}
      {error ? <ErrorNote text={error} /> : null}
    </section>
  );
}
