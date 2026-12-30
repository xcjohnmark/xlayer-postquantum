"use client";

import {
  type Address as Addr,
  CASH,
  execPriceSellE8,
  formatShares,
  formatUsd,
  perSharePriceE8,
  STOCKS,
  WAD,
} from "@app/shared";
import Link from "next/link";
import { type ReactNode, useState } from "react";
import { iconBuy, iconPay, iconReceive, iconSafe, iconSell, iconSend, iconSwap } from "../icons/generated";
import type { ActivityItem } from "../lib/activity";
import { addressParts, displayTicker } from "../lib/display";
import { useAccount, useActivity, useLive } from "../lib/queries";
import { Button } from "./Button";
import { Icon } from "./Icon";
import type { KeyValue } from "./PasskeySheet";
import { Receipt } from "./Receipt";
import { NoAccount, NotLive } from "./ReceiveScreen";
import { Address } from "./Recipient";
import { ScreenCap } from "./ScreenCap";
import { Sheet } from "./Sheet";
import { ConfirmedChip } from "./Status";
import { ErrorNote } from "./WelcomeScreen";

const ICONS = {
  paid: iconPay,
  sent: iconSend,
  sold: iconSell,
  swapped: iconSwap,
  bought: iconBuy,
  rewrapped: iconSwap,
  received: iconReceive,
  "recovery-started": iconSafe,
  "recovery-stopped": iconSafe,
  "keys-changed": iconSafe,
} as const;

const CASH_NAMES: Record<string, string> = { [CASH.usdg]: "USDG", [CASH.usdc]: "USDC", [CASH.usdt0]: "USDT0" };
const ticker = (token: Addr) =>
  displayTicker(STOCKS.find((s) => s.token === token || s.xStock === token)?.ticker ?? "");
const shares = (token: Addr, raw: bigint, i: ActivityItem, decimals: number) =>
  `${formatShares(raw, i.rates?.[token] ?? WAD, decimals)} ${ticker(token)}`;
const soldText = (i: ActivityItem, decimals = 4) =>
  (i.sold ?? []).map((s) => shares(s.stock, s.raw, i, decimals)).join(" + ");
const short = (address: Addr | undefined) => {
  const p = address ? addressParts(address) : null;
  return p ? `${p.start}…${p.end}` : "";
};

/** "$100.00" or "0.2 AAPL"; `full` names the dollar token too. */
export function amountText(i: ActivityItem, raw = i.amount, full = false, token = i.token): string {
  if (!token || raw === undefined) return "";
  const cash = CASH_NAMES[token];
  if (cash) return full ? `${formatUsd(raw)} ${cash}` : formatUsd(raw);
  return shares(token, raw, i, full ? 6 : 4);
}

export function describe(i: ActivityItem): { title: string; detail: string; amount: string } {
  switch (i.kind) {
    case "paid":
      return {
        title: `Paid ${short(i.other)}`,
        detail: i.sold ? `Sold ${soldText(i)}` : "From your cash",
        amount: `−${amountText(i)}`,
      };
    case "sent":
      return { title: `Sent to ${short(i.other)}`, detail: "Stock", amount: `−${amountText(i)}` };
    case "sold":
      return { title: `Sold ${soldText(i)}`, detail: "Added to your cash", amount: `+${amountText(i)}` };
    case "swapped":
      return { title: `Swapped ${soldText(i)}`, detail: "Added to your stocks", amount: `+${amountText(i)}` };
    case "bought":
      return {
        title: `Bought ${amountText(i)}`,
        detail: "Added to your stocks",
        amount: i.spent ? `−${formatUsd(i.spent.raw)}` : "",
      };
    case "rewrapped":
      return { title: `Changed the form of ${amountText(i)}`, detail: "Still yours", amount: "" };
    case "received":
      return {
        title: `Received from ${short(i.other)}`,
        detail: i.token && CASH_NAMES[i.token] ? "Cash" : "Stock",
        amount: `+${amountText(i)}`,
      };
    case "recovery-started":
      return { title: "Recovery started", detail: `Can finish ${when(i.readyAt ?? 0)}`, amount: "" };
    case "recovery-stopped":
      return { title: "Recovery stopped", detail: "Your key stays the same", amount: "" };
    case "keys-changed":
      return { title: "Account keys changed", detail: "Security", amount: "" };
  }
}

const date = (time: number) => new Date(time * 1000);
const clock = (time: number) => date(time).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
export const when = (time: number | bigint) =>
  date(Number(time)) // r1-ok: a time
    .toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });

/** Newest first, under "Today", "Yesterday" or the date, in the reader's own time zone. */
export function byDay(items: readonly ActivityItem[], now: Date): { day: string; items: ActivityItem[] }[] {
  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  const out: { day: string; items: ActivityItem[] }[] = [];
  for (const i of items) {
    const d = date(i.time);
    const day =
      d.toDateString() === now.toDateString()
        ? "Today"
        : d.toDateString() === yesterday.toDateString()
          ? "Yesterday"
          : d.toLocaleDateString("en-US", {
              weekday: "short",
              month: "short",
              day: "numeric",
              ...(d.getFullYear() === now.getFullYear() ? {} : { year: "numeric" }),
            });
    const last = out.at(-1);
    if (last?.day === day) last.items.push(i);
    else out.push({ day, items: [i] });
  }
  return out;
}

export function ActivityScreen() {
  const account = useAccount();
  const live = useLive();
  const { feed, older } = useActivity(live.data ? account?.address : undefined);
  const [open, setOpen] = useState<ActivityItem>();
  let body: ReactNode = null;
  if (account === null) body = <NoAccount />;
  else if (account && !live.data) body = <NotLive checking={live.isPending} failed={!!live.error} />;
  else if (feed.data) {
    body = (
      <>
        {feed.error ? (
          <ErrorNote text="We can't check for new activity right now. This list may be out of date." />
        ) : null}
        {feed.data.items.length ? (
          byDay(feed.data.items, new Date()).map((g) => (
            <section key={g.day} className="card" aria-label={g.day}>
              <div className="card-head">
                <h2 className="day">{g.day}</h2>
              </div>
              {g.items.map((i) => (
                <Row key={i.id} item={i} onOpen={() => setOpen(i)} />
              ))}
            </section>
          ))
        ) : (
          <section className="card card-pad empty">
            <p>Nothing yet. Money you receive, pay or send shows here.</p>
            <Link className="btn btn-primary btn-lg" href="/receive">
              Receive money
            </Link>
          </section>
        )}
        {older.error ? <ErrorNote text="We couldn't load older activity. Try again." /> : null}
        {feed.data.more ? (
          <Button block busy={older.isPending} onClick={() => older.mutate()}>
            Show older
          </Button>
        ) : null}
      </>
    );
  } else if (feed.error) {
    body = (
      <>
        <ErrorNote text="We can't load your activity right now. Your money isn't affected." />
        <Button block busy={feed.isFetching} onClick={() => void feed.refetch()}>
          Try again
        </Button>
      </>
    );
  } else if (account) body = <p className="muted">Reading your history from X Layer…</p>;
  return (
    <>
      <ScreenCap path="/activity" />
      <div className="content">
        <div className="content-in">
          <div className="flow stack-panels">{body}</div>
        </div>
      </div>
      <Sheet open={!!open} onClose={() => setOpen(undefined)} label="Receipt">
        {open ? <ItemReceipt item={open} /> : null}
        <Button variant="ghost" block onClick={() => setOpen(undefined)}>
          Close
        </Button>
      </Sheet>
    </>
  );
}

function Row({ item, onOpen }: { item: ActivityItem; onOpen: () => void }) {
  const d = describe(item);
  return (
    <button type="button" className="row row-press" onClick={onOpen}>
      <span className="tk">
        <Icon icon={ICONS[item.kind]} />
      </span>
      <span className="row-main">
        <b>{d.title}</b>
        <small>
          {d.detail} · {clock(item.time)}
        </small>
      </span>
      <span className="row-end">{d.amount}</span>
    </button>
  );
}

/** Every fact here comes from the transaction's own events. */
export function receiptRows(i: ActivityItem): KeyValue[] {
  const rows: KeyValue[] = [{ label: "Date", value: when(i.time) }];
  const kept = ["sold", "swapped", "bought", "rewrapped"].includes(i.kind);
  if (i.other && !kept) {
    rows.push({ label: i.kind === "received" ? "From" : "To", value: <Address address={i.other} /> });
  }
  if (i.amount !== undefined) {
    const label = i.kind === "received" || kept ? "You got" : "They got";
    rows.push({ label, value: amountText(i, i.amount, true) });
  }
  if (i.spent && i.token && i.amount) {
    rows.push({ label: "You spent", value: amountText(i, i.spent.raw, true, i.spent.token) });
    // Before the fee, so this is what the stock itself cost.
    const bought = i.amount + (i.feeToken ? 0n : (i.fee ?? 0n));
    const price = perSharePriceE8(execPriceSellE8(i.spent.raw, bought), i.rates?.[i.token] ?? WAD);
    rows.push({ label: "Price for one share", value: formatUsd(price / 100n) });
  }
  for (const s of i.sold ?? []) {
    const only = i.sold?.length === 1;
    rows.push({ label: only ? "You sold" : `${ticker(s.stock)} sold`, value: shares(s.stock, s.raw, i, 6) });
    if (!s.raised) continue;
    const price = perSharePriceE8(execPriceSellE8(s.raised, s.raw), i.rates?.[s.stock] ?? WAD);
    const label = only ? "Price for one share" : `Price for one ${ticker(s.stock)} share`;
    rows.push({ label, value: formatUsd(price / 100n) });
  }
  if (i.fee !== undefined) {
    rows.push({ label: "Pouch fee", value: amountText(i, i.fee, true, i.feeToken ?? i.token) });
    rows.push({ label: "Network fee", value: "Paid by Pouch" });
  }
  if (i.readyAt) rows.push({ label: "Can finish", value: when(i.readyAt) });
  return rows;
}

function ItemReceipt({ item }: { item: ActivityItem }) {
  const d = describe(item);
  return (
    <Receipt
      who={item.other ?? "Pouch"}
      headline={d.title}
      amount={d.amount ? <span className="h2">{d.amount}</span> : null}
      status={<ConfirmedChip />}
      rows={receiptRows(item)}
      txHash={item.txHash}
    />
  );
}
