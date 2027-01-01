"use client";

import Link from "next/link";
import { useAccount, useLive } from "../lib/queries";
import { AddressCard, TokenList } from "./AddMoneyScreen";
import { NoAccount, NotLive } from "./Gate";
import { Page } from "./Page";

export function ReceiveScreen() {
  const account = useAccount();
  const live = useLive();
  return (
    <Page path="/receive">
      {account === null ? <NoAccount /> : null}
      {account && live.data ? (
        <>
          <AddressCard address={account.address} />
          <Link className="btn btn-ghost btn-block" href="/request">
            Ask for an amount instead
          </Link>
          <TokenList />
        </>
      ) : null}
      {account && !live.data ? <NotLive checking={live.isPending} failed={!!live.error} /> : null}
    </Page>
  );
}
