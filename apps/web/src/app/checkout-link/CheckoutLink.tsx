"use client";

import { checkoutRequest, checkoutStatus, formatUsd, PouchApiError, type StoredCheckout } from "@app/shared";
import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import type { Hex } from "viem";
import { Button } from "../../components/Button";
import { ErrorNote } from "../../components/ErrorNote";
import { NotLive } from "../../components/Gate";
import { Lockup } from "../../components/Logo";
import { Address, Avatar } from "../../components/Recipient";
import { PayRequest } from "../../components/SendScreen";
import { Wait } from "../../components/Status";
import { checkoutStillOpen, readCheckout, reportCheckoutPaid } from "../../lib/business";
import { comeBackTo } from "../../lib/device";
import { isRequestId, pathParam } from "../../lib/pathParam";
import { useAccount, useLive } from "../../lib/queries";

/** `/checkout/{id}`: where a business sends its customer. It is proved on this device before it is shown. */
export function CheckoutLink() {
  const [id, setId] = useState<Hex | null | undefined>(undefined);
  useEffect(() => {
    const p = pathParam(window.location.pathname, "/checkout/")?.toLowerCase() ?? null;
    setId(isRequestId(p) ? p : null);
  }, []);
  const q = useQuery({
    queryKey: ["checkout", id],
    queryFn: () => readCheckout(id as Hex),
    enabled: !!id,
    retry: false,
    refetchOnWindowFocus: false,
  });
  if (id === undefined || (id && q.isPending)) {
    return (
      <div className="flow" aria-busy="true">
        <Wait text="Checking this payment" />
      </div>
    );
  }
  if (!id || !q.data) {
    const known = q.error instanceof PouchApiError ? q.error : undefined;
    return (
      <div className="flow stack-panels">
        <h1 className="title">{id ? "We can't show this checkout" : "This link isn't valid"}</h1>
        <ErrorNote text={known?.message ?? "Go back to the business and start again."} />
        {known?.code === "OFFLINE" ? (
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

export function CheckoutSummary({ stored }: { stored: StoredCheckout }) {
  const { checkout, seller } = stored;
  const { name, website, account } = seller.business;
  return (
    <header className="ask">
      <Lockup height={26} />
      <Avatar name={name} size="lg" />
      <p className="lead">Pay {name}</p>
      <h1 className="money money-xl">{formatUsd(checkout.usdMicros)}</h1>
      <p>For {checkout.order}</p>
      <Address address={account} />
      <p className="muted small">
        The amount, the order and this account were checked on your device. The business chose its own name
        {website ? ` and website (${website})` : ""}, and Pouch hasn't checked {website ? "them" : "it"}. Pay only if
        you expected this.
      </p>
    </header>
  );
}

function Verified({ id, stored }: { id: Hex; stored: StoredCheckout }) {
  const account = useAccount();
  const live = useLive();
  const { checkout, seller } = stored;
  const to = seller.business.account;
  const request = useMemo(() => checkoutRequest(checkout, to), [checkout, to]);
  const [status] = useState(checkoutStatus(stored, BigInt(Math.floor(Date.now() / 1_000)))); // r1-ok: a time
  const [paid, setPaid] = useState(status === "paid");
  const back =
    paid && checkout.returnUrl ? (
      <a className="btn btn-primary btn-lg btn-block" href={checkout.returnUrl} rel="noopener noreferrer">
        Return to {seller.business.website}
      </a>
    ) : null;
  if (status !== "open") {
    return (
      <div className="flow stack-panels">
        <CheckoutSummary stored={stored} />
        <div className="banner banner-warning" role="status">
          <span>
            {status === "paid" ? "This has already been paid." : "This ran out of time. Go back and start again."}
          </span>
        </div>
        {back}
      </div>
    );
  }
  return (
    <div className="flow stack-panels">
      <CheckoutSummary stored={stored} />
      {live.data === false ? (
        <div className="banner banner-warning" role="status">
          <span>Pouch payments aren't switched on yet, so this can't be paid.</span>
        </div>
      ) : null}
      {live.data === undefined ? <NotLive checking={live.isPending} failed={!!live.error} /> : null}
      {live.data && account?.address === to ? (
        <div className="banner" role="status">
          <span>This is your own checkout. Your customer pays it from their account.</span>
        </div>
      ) : null}
      {live.data && account && account.address !== to ? (
        <PayRequest
          account={account}
          id={id}
          request={request}
          before={() => checkoutStillOpen(id)}
          paid={(tx) => {
            setPaid(true);
            void reportCheckoutPaid(id, tx);
          }}
        />
      ) : null}
      {live.data && account === null ? (
        <>
          <Link
            className="btn btn-primary btn-lg btn-block"
            href="/welcome"
            onClick={() => comeBackTo(`/checkout/${id}`)}
          >
            Pay with Pouch
          </Link>
          <p className="muted center">
            With Pouch you can pay from stocks or dollars. Making an account takes about a minute.
          </p>
        </>
      ) : null}
      {back}
    </div>
  );
}
