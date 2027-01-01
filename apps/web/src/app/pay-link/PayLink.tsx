"use client";

import { AMOUNT, formatUsd, PouchApiError, requestStatus, type StoredRequest } from "@app/shared";
import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { useEffect, useState } from "react";
import { getAddress, type Hex } from "viem";
import { TokenList } from "../../components/AddMoneyScreen";
import { Button } from "../../components/Button";
import { CopyButton } from "../../components/CopyButton";
import { ErrorNote } from "../../components/ErrorNote";
import { NotLive } from "../../components/Gate";
import { Lockup } from "../../components/Logo";
import { Address, Avatar } from "../../components/Recipient";
import { day } from "../../components/RequestScreen";
import { PayRequest } from "../../components/SendScreen";
import { Wait } from "../../components/Status";
import { comeBackTo } from "../../lib/device";
import { isRequestId, pathParam } from "../../lib/pathParam";
import { useAccount, useLive } from "../../lib/queries";
import { readRequest } from "../../lib/requests";

/** `/pay/{requestId}` (plan 12.3, 12.5): a request anyone can open. It is proved on this device before it is shown. */
export function PayLink() {
  const [id, setId] = useState<Hex | null | undefined>(undefined);
  useEffect(() => {
    const p = pathParam(window.location.pathname, "/pay/")?.toLowerCase() ?? null;
    setId(isRequestId(p) ? p : null);
  }, []);
  const q = useQuery({
    queryKey: ["request", id],
    queryFn: () => readRequest(id as Hex),
    enabled: !!id,
    retry: false,
    refetchOnWindowFocus: false,
  });
  if (id === undefined || (id && q.isPending)) {
    return (
      <div className="flow" aria-busy="true">
        <Wait text="Checking this request" />
      </div>
    );
  }
  if (!id || !q.data) {
    const known = q.error instanceof PouchApiError;
    return (
      <div className="flow stack-panels">
        <h1 className="title">{id ? "We can't show this request" : "This link isn't valid"}</h1>
        <ErrorNote text={known ? (q.error as Error).message : "Ask the person who sent it for a new link."} />
        {known && (q.error as PouchApiError).code === "OFFLINE" ? (
          <Button block onClick={() => q.refetch()}>
            Try again
          </Button>
        ) : null}
        <Link className="btn btn-ghost btn-block" href="/">
          What is Pouch?
        </Link>
      </div>
    );
  }
  return <Verified id={id} stored={q.data} />;
}

const CLOSED = {
  paid: "This request has already been paid.",
  expired: "This request has expired. Ask for a new one.",
  cancelled: "The person who made this request cancelled it.",
} as const;

export function RequestSummary({ stored }: { stored: StoredRequest }) {
  const { request, note } = stored.signed;
  return (
    <header className="ask">
      <Lockup height={26} />
      <Avatar size="lg" />
      <p className="lead">
        <Address address={request.recipient} /> asks for
      </p>
      <h1 className={request.amountType === AMOUNT.open ? "money money-lg" : "money money-xl"}>
        {request.amountType === AMOUNT.open ? "Any amount" : formatUsd(request.usdMicros)}
      </h1>
      {note ? <p>For {note}</p> : null}
      <p className="muted small">
        Signed by this account's quantum-safe key, and checked on your device. Open until {day(request.expiry)}.
      </p>
    </header>
  );
}

function Verified({ id, stored }: { id: Hex; stored: StoredRequest }) {
  const account = useAccount();
  const live = useLive();
  const [elsewhere, setElsewhere] = useState(false);
  const { request } = stored.signed;
  const status = requestStatus(stored, BigInt(Math.floor(Date.now() / 1_000))); // r1-ok: a time, not money
  // Whoever is about to pay finishes here even after the server has marked it paid.
  const [wasOpen] = useState(status === "open");
  if (!wasOpen && status !== "open") {
    return (
      <div className="flow stack-panels">
        <RequestSummary stored={stored} />
        <div className="banner banner-warning" role="status">
          <span>{CLOSED[status]}</span>
        </div>
      </div>
    );
  }
  return (
    <div className="flow stack-panels">
      <RequestSummary stored={stored} />
      {!live.data ? <NotLive checking={live.isPending} failed={!!live.error} /> : null}
      {live.data && account?.address === request.recipient ? (
        <div className="banner" role="status">
          <span>This is your own request. Send its link to the person who should pay it.</span>
        </div>
      ) : null}
      {live.data && account && account.address !== request.recipient ? (
        <PayRequest account={account} id={id} request={request} />
      ) : null}
      {live.data && account === null ? (
        <>
          <Link className="btn btn-primary btn-lg btn-block" href="/welcome" onClick={() => comeBackTo(`/pay/${id}`)}>
            Pay with Pouch
          </Link>
          {elsewhere ? (
            <OtherWallet stored={stored} />
          ) : (
            <Button size="lg" block onClick={() => setElsewhere(true)}>
              Pay from another wallet
            </Button>
          )}
          <p className="muted center">
            With Pouch you can pay from stocks or dollars. Making an account takes about a minute.
          </p>
        </>
      ) : null}
    </div>
  );
}

function OtherWallet({ stored }: { stored: StoredRequest }) {
  const { request } = stored.signed;
  return (
    <>
      <section className="card card-pad stack-panels">
        <h2 className="h3">Pay from another wallet</h2>
        <p>
          Send {request.amountType === AMOUNT.open ? "any amount" : `exactly ${formatUsd(request.usdMicros)}`} in USDC,
          USDG or USDT0 on <strong>X Layer</strong> to this address.
        </p>
        <Address address={request.recipient} />
      </section>
      <CopyButton text={getAddress(request.recipient)} label="Copy address" />
      <div className="banner banner-warning">
        <span>
          Only the X Layer network works. A payment from another wallet can't name this request, so tell them you've
          paid: they'll see money received, and the request stays open.
        </span>
      </div>
      <TokenList />
    </>
  );
}
