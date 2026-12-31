"use client";

/** The requests made on this device, and where each one stands (product.md §5.3). */

import { formatUsd, PouchApiError, type RequestStatus, requestStatus, type StoredRequest } from "@app/shared";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useState } from "react";
import { useAccount } from "../lib/queries";
import { cancelRequest, forgetRequest, type Mine, myRequests, readRequest, requestLink } from "../lib/requests";
import type { StoredAccount } from "../lib/vault";
import { Button } from "./Button";
import { CopyButton } from "./CopyButton";
import { NoAccount } from "./ReceiveScreen";
import { Address } from "./Recipient";
import { day } from "./RequestScreen";
import { ScreenCap } from "./ScreenCap";
import { ErrorNote } from "./WelcomeScreen";

const nowSec = () => BigInt(Math.floor(Date.now() / 1_000)); // r1-ok: a time, not money
const WORDS: Record<RequestStatus, string> = {
  open: "Open",
  paid: "Paid",
  expired: "Expired",
  cancelled: "Cancelled",
};
/** "Open", or for one that can be paid many times, how often it was. */
export const standing = (s: StoredRequest, now = nowSec()): string => {
  const words = WORDS[requestStatus(s, now)];
  const n = s.payments.length;
  return s.signed.request.reusable && n ? `${words}, paid ${n === 1 ? "once" : `${n} times`}` : words;
};

export function RequestsScreen() {
  const account = useAccount();
  return (
    <>
      <ScreenCap path="/requests" />
      <div className="content">
        <div className="content-in">
          <div className="flow stack-panels">
            {account === null ? <NoAccount /> : null}
            {account ? <List account={account} /> : null}
          </div>
        </div>
      </div>
    </>
  );
}

function List({ account }: { account: StoredAccount }) {
  const [, again] = useState(0);
  const mine = myRequests(account.address);
  return (
    <>
      {mine.map((m) => (
        <One key={m.id} mine={m} onGone={() => again((n) => n + 1)} />
      ))}
      {mine.length ? null : (
        <section className="card card-pad empty">
          <p>You haven't asked anyone for money yet.</p>
        </section>
      )}
      <Link className={`btn btn-block${mine.length ? "" : " btn-primary btn-lg"}`} href="/request">
        New request
      </Link>
      <p className="muted">
        This list is kept on this device only. Every payment you receive also shows in Activity, on any device.
      </p>
    </>
  );
}

function One({ mine, onGone }: { mine: Mine; onGone: () => void }) {
  const queries = useQueryClient();
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);
  const q = useQuery({ queryKey: ["request", mine.id], queryFn: () => readRequest(mine.id), retry: 1 });
  const gone = q.error instanceof PouchApiError && q.error.code === "NOT_FOUND";
  const open = q.data && requestStatus(q.data, nowSec()) === "open";
  const cancel = async () => {
    setBusy(true);
    setError(undefined);
    try {
      queries.setQueryData(["request", mine.id], await cancelRequest(mine));
    } catch (e) {
      setError(e instanceof PouchApiError ? e.message : "This request couldn't be cancelled. Try again.");
    }
    setBusy(false);
  };
  return (
    <section className="card card-pad stack-panels">
      <div>
        <h2 className="h3">
          {mine.usd ? formatUsd(BigInt(mine.usd)) : "Any amount"}
          {mine.note ? ` for ${mine.note}` : ""}
        </h2>
        <p className="muted" role="status">
          {q.data
            ? standing(q.data)
            : gone
              ? "No longer available"
              : q.error
                ? "Its status can't be loaded"
                : "Loading…"}
          {open ? ` until ${day(mine.expiry)}` : ""}
        </p>
      </div>
      {q.data?.payments.map((p) => (
        <div key={p.txHash} className="stack-panels">
          <Address address={p.payer} />
          <a href={`https://www.oklink.com/xlayer/tx/${p.txHash}`} target="_blank" rel="noopener noreferrer">
            {formatUsd(p.amount)} on OKLink
          </a>
        </div>
      ))}
      {error ? <ErrorNote text={error} /> : null}
      {open ? (
        <>
          <CopyButton text={requestLink(mine.id)} label="Copy link" />
          <Button variant="ghost" block busy={busy} onClick={cancel}>
            Cancel request
          </Button>
        </>
      ) : q.data || gone ? (
        <Button
          variant="ghost"
          block
          onClick={() => {
            forgetRequest(mine.id);
            onGone();
          }}
        >
          Remove from this list
        </Button>
      ) : null}
    </section>
  );
}
