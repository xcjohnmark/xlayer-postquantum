"use client";

/** Things that happened to an account: how each is said, its row, and its receipt. */

import {
  type ActivityItem,
  type Address as Addr,
  CASH,
  execPriceSellE8,
  formatShares,
  formatUsd,
  perSharePriceE8,
  STOCKS,
  WAD,
} from "@app/shared";
import { useState } from "react";
import { iconBuy, iconPay, iconReceive, iconSafe, iconSell, iconSend, iconShare, iconSwap } from "../icons/generated";
import { addressParts, displayTicker } from "../lib/display";
import { useHidden } from "../lib/hidden";
import { shareReceipt } from "../lib/shareReceipt";
import { Button } from "./Button";
import { ErrorNote } from "./ErrorNote";
import { Icon } from "./Icon";
import { Mine } from "./Mine";
import type { KeyValue } from "./PasskeySheet";
import { Receipt } from "./Receipt";
import { Address } from "./Recipient";
import { Sheet } from "./Sheet";
import { ConfirmedChip } from "./Status";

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

/** Which stocks were sold, without how much. */
const soldNames = (i: ActivityItem) => (i.sold ?? []).map((s) => ticker(s.stock)).join(" + ");

/** `name` is what this device calls the other person. `hide` leaves the amounts out of the words (brand.md §5.4). */
export function describe(
  i: ActivityItem,
  name = short(i.other),
  hide = false,
): { title: string; detail: string; amount: string } {
  const sold = hide ? soldNames(i) : soldText(i);
  const got = hide && i.token ? ticker(i.token) : amountText(i);
  switch (i.kind) {
    case "paid":
      return {
        title: `Paid ${name}`,
        detail: i.sold ? `Sold ${sold}` : "From your cash",
        amount: `−${amountText(i)}`,
      };
    case "sent":
      return { title: `Sent to ${name}`, detail: "Stock", amount: `−${amountText(i)}` };
    case "sold":
      return { title: `Sold ${sold}`, detail: "Added to your cash", amount: `+${amountText(i)}` };
    case "swapped":
      return { title: `Swapped ${sold}`, detail: "Added to your stocks", amount: `+${amountText(i)}` };
    case "bought":
      return {
        title: `Bought ${got}`,
        detail: "Added to your stocks",
        amount: i.spent ? `−${formatUsd(i.spent.raw)}` : "",
      };
    case "rewrapped":
      return { title: `Changed the form of ${got}`, detail: "Still yours", amount: "" };
    case "received":
      return {
        title: `Received from ${name}`,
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

/** One or more things at the same moment on a chart: "Paid Café Mila $24.00", or how many there were. */
export function itemWords(
  items: readonly ActivityItem[],
  nameOf?: (i: ActivityItem) => string | undefined,
  hide = false,
): string {
  const [only] = items;
  if (!only) return "";
  if (items.length > 1) return `${items.length} of your payments and trades`;
  const d = describe(only, nameOf?.(only) ?? short(only.other), hide);
  return hide ? d.title : `${d.title} ${d.amount.replace(/^[+−]/, "")}`.trim();
}

/** A list of things that happened. Each opens its receipt. */
export function ActivityList({
  items,
  nameOf,
}: {
  items: readonly ActivityItem[];
  nameOf: (i: ActivityItem) => string | undefined;
}) {
  const [open, setOpen] = useState<ActivityItem>();
  const [shown, setShown] = useState(false);
  return (
    <>
      {items.map((i) => (
        <ActivityRow
          key={i.id}
          item={i}
          name={nameOf(i)}
          onOpen={() => {
            setOpen(i);
            setShown(true);
          }}
        />
      ))}
      <Sheet open={shown} onClose={() => setShown(false)} label="Receipt">
        {open ? <ItemReceipt item={open} name={nameOf(open)} /> : null}
        <Button variant="ghost" block onClick={() => setShown(false)}>
          Close
        </Button>
      </Sheet>
    </>
  );
}

export function ActivityRow({
  item,
  name,
  onOpen,
}: {
  item: ActivityItem;
  name: string | undefined;
  onOpen: () => void;
}) {
  const d = describe(item, name, useHidden());
  return (
    <button type="button" className="row" onClick={onOpen}>
      <span className="disc">
        <Icon icon={ICONS[item.kind]} />
      </span>
      <span className="row-main">
        <b>{d.title}</b>
        <small>
          {d.detail} · {clock(item.time)}
        </small>
      </span>
      <span className="row-end">
        <span className="strong">{d.amount ? <Mine>{d.amount}</Mine> : null}</span>
      </span>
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

/** The receipt in words, for a picture that others will see: addresses, never the names saved on this device. */
export function sharedReceipt(i: ActivityItem) {
  const d = describe(i);
  const lines = receiptRows(i).map((r) => ({
    label: r.label,
    value: typeof r.value === "string" ? r.value : short(i.other),
  }));
  return { title: d.title, amount: d.amount.replace(/^[+−]/, ""), lines, txHash: i.txHash };
}

function ItemReceipt({ item, name }: { item: ActivityItem; name: string | undefined }) {
  const d = describe(item, name);
  const [failed, setFailed] = useState(false);
  return (
    <Receipt
      who={name ?? (item.other ? undefined : "Pouch")}
      headline={d.title}
      amount={d.amount ? <span className="h2">{d.amount}</span> : null}
      status={<ConfirmedChip />}
      rows={receiptRows(item)}
      txHash={item.txHash}
    >
      {d.amount ? (
        <Button
          block
          icon={iconShare}
          onClick={() => {
            setFailed(false);
            shareReceipt(sharedReceipt(item)).catch(() => setFailed(true));
          }}
        >
          Share receipt
        </Button>
      ) : null}
      {failed ? <ErrorNote text="This browser couldn't make the picture. Share the OKLink page instead." /> : null}
    </Receipt>
  );
}
