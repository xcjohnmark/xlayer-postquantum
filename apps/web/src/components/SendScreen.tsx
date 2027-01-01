"use client";

import {
  type Address as Addr,
  AMOUNT,
  type AmountInput,
  amountValue,
  CASH,
  canReceive,
  checkAddress,
  findLookalike,
  formatShares,
  formatUnits,
  formatUsd,
  type PaymentRequest,
  pouchFee,
  rawFromShares,
  stockByToken,
} from "@app/shared";
import Link from "next/link";
import { useEffect, useState } from "react";
import type { Hex } from "viem";
import { iconPay, iconSell, iconSend } from "../icons/generated";
import type { Asset } from "../lib/chain";
import { reach } from "../lib/convert";
import { displayTicker } from "../lib/display";
import { useAccount, useAssets, useLive } from "../lib/queries";
import { prepareFromSeveral, preparePayment, prepareSale, waitsToTrade } from "../lib/relay";
import { forRequest, reportPaid, stillOpen } from "../lib/requests";
import { MAX_NAME, savedPeople, savePerson } from "../lib/saved";
import { useMarket } from "../lib/useMarket";
import type { StoredAccount } from "../lib/vault";
import { AfterHoursConsent } from "./AfterHoursConsent";
import { AmountEntry } from "./AmountEntry";
import { Button } from "./Button";
import { Field } from "./Field";
import { ConfirmSheet, SentView, useOrder } from "./OrderFlow";
import { NoAccount, NotLive } from "./ReceiveScreen";
import { ScreenCap } from "./ScreenCap";
import { ErrorNote } from "./WelcomeScreen";

const name = (a: Asset) => (a.kind === "cash" ? a.ticker : `${displayTicker(a.ticker)}${a.note ? " (wrapped)" : ""}`);
/** An amount of this asset in words people use: dollars for cash, shares for stock. */
const shown = (a: Asset, raw: bigint, decimals = 6) =>
  a.kind === "cash" ? `${formatUsd(raw)} ${a.ticker}` : `${formatShares(raw, a.multiplierWad, decimals)} ${name(a)}`;

/**
 * One form, three jobs. "/pay": the other person always gets dollars, from cash or by selling just enough stock.
 * "/send": they get the holding itself. "/sell": stock becomes your own cash.
 */
export type MoveScreen = "/pay" | "/send" | "/sell";
const COPY = {
  "/pay": { from: "Pay from", empty: "There's nothing to pay with yet.", again: "Pay someone else", icon: iconPay },
  "/send": { from: "Send from", empty: "There's nothing to send yet.", again: "Send another", icon: iconSend },
  "/sell": { from: "Sell", empty: "You have no stock to sell yet.", again: "Sell more", icon: iconSell },
} as const;

/** Leaves out what would be listed as "0": less than a cent, or less than a millionth of a stock. */
export const worthListing = (a: Pick<Asset, "kind" | "raw">) => a.raw >= (a.kind === "cash" ? 10_000n : 10n ** 12n);
export const usable = (screen: MoveScreen, a: Asset): boolean =>
  worthListing(a) && (screen !== "/sell" || a.kind === "stock");

/** The dollars one stock is sold for: whichever its pool holds. */
const cashFor = (a: Asset): Addr =>
  a.kind === "cash" ? a.token : CASH[stockByToken(a.stock as Addr)?.poolCash ?? "usdc"];
/** The most dollars a holding can deliver after the sale's tolerance and the fee. */
export const maxFrom = (a: Asset): bigint => maxSendable(reach(a, cashFor(a)));

/** "Pay from everything" always pays in USDC: every other holding is at most one exchange away from it. */
const EVERYTHING = "everything";
export const maxFromAll = (held: readonly Asset[]): bigint =>
  maxSendable(held.reduce((n, a) => n + reach(a, CASH.usdc), 0n));

/** The most that can be sent and still leave the fee. */
export function maxSendable(raw: bigint): bigint {
  let x = (raw * 10_000n) / 10_050n;
  while (x > 0n && x + pouchFee(x) > raw) x -= 1n;
  return x;
}

/** Raw units for what was typed. Shares round up, so the recipient is never short. */
export function typedRaw(input: AmountInput, a: Pick<Asset, "kind" | "multiplierWad">): bigint {
  const { value } = amountValue(input);
  return a.kind === "cash" ? value : rawFromShares(value, a.multiplierWad);
}

/** Why this address can't be paid, in words, or undefined when it can (or nothing is typed yet). */
export function recipientError(to: string, self: string): string | undefined {
  if (!to) return undefined;
  const r = checkAddress(to);
  if (!r.ok) {
    return r.reason === "BAD_CHECKSUM" ? "This address has a typo. Copy it again." : "That isn't an X Layer address.";
  }
  if (r.address === self) return "This is your own account.";
  return canReceive(r.address)
    ? undefined
    : "This is a token or system contract, not a person. Money sent here would be lost.";
}

export function SendScreen({ path }: { path: MoveScreen }) {
  const account = useAccount();
  const live = useLive();
  const assets = useAssets(account?.address);
  const held = assets.data?.filter((a) => usable(path, a));
  return (
    <>
      <ScreenCap path={path} />
      <div className="content">
        <div className="content-in">
          <div className="flow stack-panels">
            {account === null ? <NoAccount /> : null}
            {account && !live.data ? <NotLive checking={live.isPending} failed={!!live.error} /> : null}
            {account && live.data ? (
              held?.length ? (
                <SendForm path={path} account={account} held={held} />
              ) : assets.isPending ? (
                <p className="muted">Loading your balance…</p>
              ) : assets.error ? (
                <ErrorNote text="We can't load your balance right now. Nothing has been sent." />
              ) : (
                <section className="card card-pad empty">
                  <p>{COPY[path].empty}</p>
                  <Link className="btn btn-primary btn-lg" href="/receive">
                    Receive money
                  </Link>
                </section>
              )
            ) : null}
          </div>
        </div>
      </div>
    </>
  );
}

/** Pays a checked request: the person and any set amount are fixed, and only what to pay with is left to choose. */
export function PayRequest({ account, ...asked }: { account: StoredAccount } & Asked) {
  const assets = useAssets(account.address);
  const held = assets.data?.filter((a) => usable("/pay", a));
  if (held?.length) return <SendForm path="/pay" account={account} held={held} asked={asked} />;
  if (assets.isPending) return <p className="muted">Loading your balance…</p>;
  if (assets.error) return <ErrorNote text="We can't load your balance right now. Nothing has been sent." />;
  return (
    <section className="card card-pad empty">
      <p>{COPY["/pay"].empty}</p>
      <Link className="btn btn-primary btn-lg" href="/add-money">
        Add money
      </Link>
    </section>
  );
}
/** Who to pay: someone saved, or an address. Warns when it only looks like someone saved (product.md §10.5.3). */
function PersonField({ to, onTo, error }: { to: string; onTo: (to: string) => void; error: string | undefined }) {
  const [people] = useState(savedPeople);
  const checked = checkAddress(to);
  const known = checked.ok ? people.find((p) => p.address === checked.address) : undefined;
  const twin = checked.ok
    ? findLookalike(
        checked.address,
        people.map((p) => p.address),
      )
    : undefined;
  const mimics = people.find((p) => p.address === twin);
  return (
    <>
      {people.length ? (
        <div className="field">
          <label htmlFor="send-person">Pay someone you saved</label>
          <div className="input">
            <select id="send-person" value={known?.address ?? ""} onChange={(e) => onTo(e.target.value)}>
              <option value="">Someone else</option>
              {people.map((p) => (
                <option key={p.address} value={p.address}>
                  {p.name}
                </option>
              ))}
            </select>
          </div>
        </div>
      ) : null}
      <Field
        label="To"
        placeholder="0x…"
        autoComplete="off"
        spellCheck={false}
        value={to}
        onChange={(e) => onTo(e.target.value)}
        error={error}
      />
      {mimics ? (
        <ErrorNote
          text={`Stop and check. This address starts and ends like ${mimics.name}'s, but it's a different one. Thieves make addresses like this.`}
        />
      ) : null}
    </>
  );
}

/** Offered once a payment is confirmed, so the next one needs no copying. */
function SaveThem({ address }: { address: Addr }) {
  const [name, setName] = useState("");
  const [people, setPeople] = useState(savedPeople);
  const known = people.find((p) => p.address === address);
  if (known) return <p className="muted">Saved as {known.name}</p>;
  return (
    <form
      className="stack-panels"
      onSubmit={(e) => {
        e.preventDefault();
        savePerson(address, name);
        setPeople(savedPeople());
      }}
    >
      <Field
        label="Save this person for next time"
        placeholder="Their name"
        value={name}
        maxLength={MAX_NAME}
        autoComplete="off"
        onChange={(e) => setName(e.target.value)}
      />
      <Button type="submit" block disabled={!name.trim()}>
        Save
      </Button>
    </form>
  );
}

interface Asked {
  id: Hex;
  request: PaymentRequest;
  /** For a business's checkout, which is kept and settled in its own place. */
  before?: () => Promise<void>;
  paid?: (txHash: Hex) => void;
}

/** What a scanned code asked for, passed after the # so it never leaves this device. */
export function fromHash(hash: string): { to: string; amount: string } {
  const p = new URLSearchParams(hash.replace(/^#/, ""));
  const to = checkAddress(p.get("to") ?? "");
  const amount = p.get("usd") ?? "";
  return { to: to.ok ? to.checksummed : "", amount: /^\d{1,9}(\.\d{1,6})?$/.test(amount) ? amount : "" };
}

function SendForm({
  path,
  account,
  held,
  asked,
}: {
  path: MoveScreen;
  account: StoredAccount;
  held: readonly Asset[];
  asked?: Asked;
}) {
  const flow = useOrder(
    account,
    asked && {
      before: asked.before ?? (() => stillOpen(asked.id)),
      paid: asked.paid ?? ((tx) => void reportPaid(asked.id, tx)),
    },
  );
  const fixed = asked?.request.amountType === AMOUNT.fixedUsd ? asked.request.usdMicros : undefined;
  const [token, setToken] = useState<string>(held[0]?.token as Addr);
  const everything = path === "/pay" && held.length > 1 && token === EVERYTHING;
  const asset = held.find((a) => a.token === token) ?? (held[0] as Asset);
  const [to, setTo] = useState<string>(asked?.request.recipient ?? "");
  const unitFor = (a: Asset) => (a.kind === "cash" || path !== "/send" ? "usd" : "shares");
  const [amount, setAmount] = useState<AmountInput>({
    unit: unitFor(asset),
    text: fixed === undefined ? "" : formatUnits(fixed, 6),
  });
  useEffect(() => {
    if (asked || path === "/sell") return;
    const scanned = fromHash(window.location.hash);
    if (scanned.to) setTo(scanned.to);
    if (scanned.amount && path === "/pay") setAmount({ unit: "usd", text: scanned.amount });
  }, [asked, path]);
  const [consent, setConsent] = useState(false);
  const market = useMarket();

  const recipient = checkAddress(to);
  const toError = recipientError(to, account.address);
  const sources = everything ? held : [asset];
  const selling = path !== "/send" && sources.some((a) => a.kind === "stock");
  const raw = selling || everything ? amountValue(amount).value : typedRaw(amount, asset);
  const max = everything ? maxFromAll(held) : selling ? maxFrom(asset) : maxSendable(asset.raw);
  const available = selling || everything ? formatUsd(max) : shown(asset, max);
  const afterHours = selling && market?.state !== "open";
  const target = path === "/sell" ? account.address : recipient.ok && !toError ? recipient.address : undefined;
  const stock = selling && !everything && asset.stock ? stockByToken(asset.stock) : undefined;
  const waits = stock && waitsToTrade(stock);
  const ready = !!target && raw > 0n && raw <= max && !waits && (!afterHours || consent);

  const openReview = () =>
    flow.prepare(async () => {
      const order = await makeOrder();
      return asked ? forRequest(order, asked.id, asked.request, account.address) : order;
    });
  const makeOrder = () => {
    const [self, who] = [account.address, target as Addr];
    if (everything) return prepareFromSeveral(self, held, CASH.usdc, who, raw);
    if (!selling) return preparePayment(self, asset.token, who, raw);
    // The wrapped form goes straight to its pool; the plain form is wrapped on the way.
    return asset.note === "wrapped"
      ? prepareSale(self, asset.token, asset.raw, who, raw)
      : prepareFromSeveral(self, [asset], cashFor(asset), who, raw);
  };

  if (flow.sent) {
    return (
      <>
        <SentView
          sent={flow.sent}
          self={account.address}
          again={COPY[path].again}
          assets={held}
          {...(asked ? {} : { onAgain: () => flow.setSent(undefined) })}
        />
        {flow.sent.state === "paid" && target && target !== account.address ? <SaveThem address={target} /> : null}
      </>
    );
  }

  return (
    <>
      <div className="field">
        <label htmlFor="send-asset">{COPY[path].from}</label>
        <div className="input">
          <select
            id="send-asset"
            value={everything ? EVERYTHING : asset.token}
            onChange={(e) => {
              const next = held.find((a) => a.token === e.target.value);
              setToken(e.target.value);
              if (fixed === undefined) setAmount({ unit: next ? unitFor(next) : "usd", text: "" });
              setConsent(false);
            }}
          >
            {held.map((a) => (
              <option key={a.token} value={a.token}>
                {shown(a, a.raw)}
              </option>
            ))}
            {path === "/pay" && held.length > 1 ? (
              <option value={EVERYTHING}>Everything I have, cash first</option>
            ) : null}
          </select>
        </div>
      </div>
      {path === "/sell" || asked ? null : <PersonField to={to} onTo={setTo} error={toError} />}
      {fixed === undefined ? (
        <AmountEntry
          input={amount}
          onInput={setAmount}
          ticker={displayTicker(asset.ticker)}
          hint={
            raw > max ? `The most you can move is ${available} after the fee` : `${available} available after the fee`
          }
        />
      ) : (
        <p className="muted">
          {raw > max
            ? `This isn't enough: it can pay ${available} after the fee.`
            : `${available} available after the fee`}
        </p>
      )}
      {waits ? <ErrorNote text={waits} /> : null}
      {afterHours && !waits ? (
        <AfterHoursConsent
          checked={consent}
          onChange={setConsent}
          warning="The US market isn't open, so this sells at the after-hours price."
          usesUpTo="You'll see the exact limit before you sign."
        />
      ) : null}
      {flow.error && !flow.review ? <ErrorNote text={flow.error} /> : null}
      <Button
        variant="primary"
        size="lg"
        block
        icon={COPY[path].icon}
        disabled={!ready}
        busy={flow.busy && !flow.review}
        onClick={openReview}
      >
        Review
      </Button>
      <ConfirmSheet flow={flow} title={path === "/sell" ? "Confirm sale" : "Confirm payment"} assets={held} />
    </>
  );
}
