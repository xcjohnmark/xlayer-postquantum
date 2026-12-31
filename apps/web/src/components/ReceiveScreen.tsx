"use client";

import { STOCKS } from "@app/shared";
import Link from "next/link";
import { getAddress } from "viem";
import { displayTicker } from "../lib/display";
import { useAccount, useLive } from "../lib/queries";
import { CopyButton } from "./CopyButton";
import { QrCode } from "./QrCode";
import { Address } from "./Recipient";
import { ScreenCap } from "./ScreenCap";

export function ReceiveScreen() {
  const account = useAccount();
  const live = useLive();
  return (
    <>
      <ScreenCap path="/receive" />
      <div className="content">
        <div className="content-in">
          <div className="flow stack-panels">
            {account === null ? <NoAccount /> : null}
            {account && live.data ? (
              <>
                <QrCode value={getAddress(account.address)} label="QR code for your receive address" />
                <section className="card card-pad">
                  <Address address={account.address} />
                </section>
                <CopyButton text={getAddress(account.address)} label="Copy address" />
                <Link className="btn btn-block" href="/request">
                  Request money
                </Link>
                <p className="muted">
                  Only send on the X Layer network: USDG, USDC, USDT0, or these xStocks:{" "}
                  {STOCKS.map((s) => displayTicker(s.ticker)).join(", ")}.
                </p>
              </>
            ) : null}
            {account && !live.data ? <NotLive checking={live.isPending} failed={!!live.error} /> : null}
          </div>
        </div>
      </div>
    </>
  );
}

export function NoAccount() {
  return (
    <section className="card card-pad empty">
      <p>You need an account first. It takes about a minute.</p>
      <Link className="btn btn-primary btn-lg" href="/welcome">
        Get started
      </Link>
    </section>
  );
}

/** Accounts can hold money before they exist, but only once the contract that will create them is final and onchain. */
export function NotLive({ checking, failed }: { checking: boolean; failed: boolean }) {
  if (checking) return <p className="muted">Checking X Layer…</p>;
  return (
    <div className="banner banner-warning" role="status">
      <span>
        {failed
          ? "X Layer can't be reached right now. Try again in a moment."
          : "Pouch isn't live on X Layer yet, so your account can't take money. Don't send anything to it."}
      </span>
    </div>
  );
}
