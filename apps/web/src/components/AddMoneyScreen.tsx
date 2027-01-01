"use client";

/** The way in: dollars or stocks sent on X Layer from another wallet or an exchange (product.md §5.3). */

import { type Address as Addr, CASH, STOCKS } from "@app/shared";
import { useEffect, useState } from "react";
import { getAddress } from "viem";
import { displayTicker } from "../lib/display";
import { useAccount, useLive } from "../lib/queries";
import { Segmented } from "./AmountEntry";
import { Arrivals } from "./Arrivals";
import { CopyButton, ShareButton } from "./CopyButton";
import { NoAccount, NotLive } from "./Gate";
import { Page } from "./Page";
import { QrCode } from "./QrCode";
import { Address } from "./Recipient";

const WAYS = {
  wallet: [
    "In your wallet, choose the X Layer network and pick USDC, USDG, USDT0 or a stock from the list below.",
    "If your dollars are on another network, use your wallet's swap or bridge to bring them to USDC on X Layer first.",
    "Paste your Pouch address, and check its first and last characters.",
    "Send a small amount first. When it shows here, send the rest.",
  ],
  exchange: [
    "On the exchange, choose Withdraw and pick a dollar such as USDC or USDT.",
    "Choose X Layer as the network. If the exchange doesn't offer X Layer, withdraw to your own wallet first and bridge from there.",
    "Paste your Pouch address. If the exchange asks for a memo or tag, X Layer doesn't need one.",
    "Check the fee and the minimum, and withdraw a small amount first.",
  ],
} as const;
type Way = keyof typeof WAYS;

export function AddMoneyScreen() {
  const account = useAccount();
  const live = useLive();
  const [way, setWay] = useState<Way>("wallet");
  useEffect(() => {
    if (window.location.hash === "#exchange") setWay("exchange");
  }, []);
  return (
    <Page path="/add-money">
      {account === null ? <NoAccount /> : null}
      {account && !live.data ? <NotLive checking={live.isPending} failed={!!live.error} /> : null}
      {account && live.data ? (
        <>
          <Segmented
            label="Where it is now"
            value={way}
            onValue={setWay}
            options={[
              { value: "wallet", label: "In a wallet" },
              { value: "exchange", label: "On an exchange" },
            ]}
          />
          <AddressCard address={account.address} />
          <Arrivals address={account.address} />
          <section className="card card-pad" aria-label="How to send it">
            <ol className="facts">
              {WAYS[way].map((s) => (
                <li key={s}>{s}</li>
              ))}
            </ol>
          </section>
          <TokenList />
        </>
      ) : null}
    </Page>
  );
}

/** The account's own address, as a code to scan and as text to copy. The one warning that matters is beside it. */
export function AddressCard({ address }: { address: Addr }) {
  const full = getAddress(address);
  return (
    <>
      <QrCode value={full} label="QR code for your Pouch address" />
      <p className="center">
        <Address address={address} />
      </p>
      <p className="center">
        <strong>Only on the X Layer network.</strong> Money sent on another one may be lost.
      </p>
      <div className="pair">
        <CopyButton text={full} label="Copy" primary />
        <ShareButton title="My Pouch address" text={full} label="Share" />
      </div>
    </>
  );
}

const DOLLARS = [
  ["USDC", CASH.usdc],
  ["USDG", CASH.usdg],
  ["USDT0", CASH.usdt0],
] as const;

/** Tokens are known by address only (R9), so the addresses are here for anyone who wants to check. */
export function TokenList() {
  return (
    <details className="card card-pad fold">
      <summary>What your account can hold</summary>
      <ul className="facts">
        {DOLLARS.map(([name, address]) => (
          <li key={address}>
            {name} <Address address={address} />
          </li>
        ))}
        {STOCKS.map((s) => (
          <li key={s.xStock}>
            {displayTicker(s.ticker)}, tracks {s.name} <Address address={s.xStock} />
          </li>
        ))}
      </ul>
    </details>
  );
}
