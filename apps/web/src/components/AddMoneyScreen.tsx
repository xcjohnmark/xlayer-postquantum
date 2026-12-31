"use client";

/** The way in: dollars or stocks sent on X Layer from another wallet or an exchange (product.md §5.3). */

import { CASH, STOCKS } from "@app/shared";
import { useState } from "react";
import { getAddress } from "viem";
import { displayTicker } from "../lib/display";
import { useAccount, useLive } from "../lib/queries";
import { CopyButton } from "./CopyButton";
import { QrCode } from "./QrCode";
import { NoAccount, NotLive } from "./ReceiveScreen";
import { Address } from "./Recipient";
import { ScreenCap } from "./ScreenCap";

const WAYS = {
  wallet: {
    label: "OKX Wallet or another wallet",
    steps: [
      "Copy your Pouch address below.",
      "In your wallet, choose the X Layer network and pick USDC, USDG, USDT0 or a stock from the list below.",
      "If your dollars are on another network, use your wallet's swap or bridge to bring them to USDC on X Layer first.",
      "Press Send, paste your Pouch address, and check its first and last characters.",
      "Send a small amount first. When it shows here, send the rest.",
    ],
  },
  exchange: {
    label: "An exchange",
    steps: [
      "Copy your Pouch address below.",
      "On the exchange, choose Withdraw and pick a dollar such as USDC or USDT.",
      "Choose X Layer as the network. If the exchange doesn't offer X Layer, withdraw to your own wallet first and bridge from there.",
      "Paste your Pouch address. If the exchange asks for a memo or tag, X Layer doesn't need one.",
      "Check the fee and the minimum, and withdraw a small amount first.",
    ],
  },
} as const;
type Way = keyof typeof WAYS;

export function AddMoneyScreen() {
  const account = useAccount();
  const live = useLive();
  const [way, setWay] = useState<Way>("wallet");
  return (
    <>
      <ScreenCap path="/add-money" />
      <div className="content">
        <div className="content-in">
          <div className="flow stack-panels">
            {account === null ? <NoAccount /> : null}
            {account && !live.data ? <NotLive checking={live.isPending} failed={!!live.error} /> : null}
            {account && live.data ? (
              <>
                <div className="field">
                  <label htmlFor="add-from">Where is your money now?</label>
                  <div className="input">
                    <select id="add-from" value={way} onChange={(e) => setWay(e.target.value as Way)}>
                      {Object.entries(WAYS).map(([key, w]) => (
                        <option key={key} value={key}>
                          {w.label}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
                <section className="card card-pad">
                  <ol className="facts">
                    {WAYS[way].steps.map((s) => (
                      <li key={s}>{s}</li>
                    ))}
                  </ol>
                </section>
                <QrCode value={getAddress(account.address)} label="QR code for your Pouch address" />
                <section className="card card-pad">
                  <Address address={account.address} />
                </section>
                <CopyButton text={getAddress(account.address)} label="Copy address" />
                <div className="banner banner-warning">
                  <span>Only the X Layer network works. Money sent on another network may be lost.</span>
                </div>
                <TokenList />
              </>
            ) : null}
          </div>
        </div>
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
    <details className="card card-pad">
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
