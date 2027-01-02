/** An order in words people use: the confirm sheet's lines and its headline. No network and no keys. */

import { type Address as Addr, CASH, formatShares, formatUsd, formatUsdKept, STOCKS, WAD } from "@app/shared";
import type { Asset } from "../lib/chain";
import { displayTicker } from "../lib/display";
import { type Order, terms } from "../lib/order";
import type { KeyValue } from "./PasskeySheet";
import { Address } from "./Recipient";

export type Rates = Pick<Asset, "token" | "multiplierWad"> & Partial<Pick<Asset, "kind" | "raw">>;

/** Whether a token is dollars, its ticker, and which form of a stock it is: all from its address (R9). */
function named(token: Addr): [dollars: boolean, ticker: string, form: string] {
  const cash = { [CASH.usdg]: "USDG", [CASH.usdc]: "USDC", [CASH.usdt0]: "USDT0" }[token as string];
  if (cash) return [true, cash, ""];
  const stock = STOCKS.find((s) => s.token === token || s.xStock === token);
  return [false, displayTicker(stock?.ticker ?? ""), stock?.token === token ? " (wrapped)" : ""];
}
const shares = (token: Addr, raw: bigint, assets: readonly Rates[]) =>
  formatShares(raw, assets.find((a) => a.token === token)?.multiplierWad ?? WAD, 6);

/** An amount in words people use: "$5.00 USDC" or "0.25 AAPL". */
export function tokenAmount(token: Addr, raw: bigint, assets: readonly Rates[]): string {
  const [dollars, ticker, form] = named(token);
  return `${dollars ? formatUsd(raw) : shares(token, raw, assets)} ${ticker}${form}`;
}

/** The same for the person's own stock, where the form matters only while they hold both. */
function own(token: Addr, raw: bigint, assets: readonly Rates[]): string {
  const stock = STOCKS.find((s) => s.token === token || s.xStock === token);
  const forms = assets.filter((a) => stock && (a.token === stock.token || a.token === stock.xStock) && a.raw);
  const text = tokenAmount(token, raw, assets);
  return forms.length > 1 ? text : text.replace(" (wrapped)", "");
}

/** Dollars given for a stock, which is a purchase. Otherwise a swap gives a stock. */
export const isBuy = (o: Order) => o.kind === "conversion" && !!o.swap && o.given.every((g) => named(g.token)[0]);

const cashOf = (o: Order) =>
  o.kind === "sale" ? o.sale.cash : o.kind === "conversion" ? o.conversion.token : o.payment.token;
const percent = (bps: bigint) => `${bps / 100n}.${(bps % 100n).toString().padStart(2, "0")}%`;

export const headline = (o: Order, assets: readonly Rates[]) =>
  o.kind === "conversion" && o.swap
    ? `About ${own(o.conversion.token, o.swap.about, assets)}`
    : own(cashOf(o), terms(o).amount, assets);

/** The amount alone, for the largest type on the screen: "$24.00" or "About 0.25 AAPL". */
export function bigAmount(o: Order, assets: readonly Rates[]): string {
  const [dollars] = named(cashOf(o));
  return dollars && !(o.kind === "conversion" && o.swap) ? formatUsd(terms(o).amount) : headline(o, assets);
}

/** What the main button does: "Pay $24.00", "Send 0.5 AAPL", "Sell for $24.00", "Buy" or "Swap". */
export function verb(o: Order, self: string, assets: readonly Rates[]): string {
  if (o.kind === "conversion" && o.swap) return isBuy(o) ? "Buy" : "Swap";
  if (terms(o).to === self) return `Sell for ${bigAmount(o, assets)}`;
  return `${named(cashOf(o))[0] ? "Pay" : "Send"} ${bigAmount(o, assets)}`;
}

/** What is left afterwards, and what to call it. */
export interface Left {
  label: string;
  value: string;
}

/** What is left of the one holding that pays, or of the cash after buying. Nothing is said when several pay. */
export function keeps(o: Order, assets: readonly Rates[]): Left | undefined {
  const { amount, fee } = terms(o);
  if (isBuy(o) && o.kind === "conversion") {
    const cash = assets.reduce((n, a) => (a.kind === "cash" ? n + (a.raw ?? 0n) : n), 0n);
    const spent = o.given.reduce((n, g) => n + g.most, 0n);
    return cash >= spent ? { label: "Cash after", value: formatUsdKept(cash - spent) } : undefined;
  }
  const given =
    o.kind === "payment"
      ? [{ token: o.payment.token, about: amount + fee }]
      : o.kind === "sale"
        ? [{ token: o.sale.stock, about: o.about }]
        : o.given;
  const [only] = given;
  const had = assets.find((a) => a.token === only?.token);
  if (given.length !== 1 || !only || had?.raw === undefined || had.raw < only.about) return undefined;
  const [dollars, ticker] = named(only.token);
  const left = had.raw - only.about;
  const value = dollars ? formatUsdKept(left) : `${formatShares(left, had.multiplierWad, 4)} ${ticker}`;
  return { label: "You keep about", value };
}

/** An order in a few words that stay true whatever the rates do: "payment of $5.00 USDC". */
export function describe(o: Order, self: string): string {
  const [dollars, ticker] = named(cashOf(o));
  if (o.kind === "conversion" && o.swap) return isBuy(o) ? `purchase of ${ticker}` : `swap to ${ticker}`;
  const what = dollars ? tokenAmount(cashOf(o), terms(o).amount, []) : `${ticker} shares`;
  return `${terms(o).to === self ? "sale for" : "payment of"} ${what}`;
}

/** Built from the exact fields that get signed (R18), never from what was typed. */
export function reviewRows(o: Order, self: string, assets: readonly Rates[]): KeyValue[] {
  const { to, amount, fee } = terms(o);
  // What someone else receives always names its form. What stays with the person only when they hold both.
  const show = (token: Addr, raw: bigint) => (to === self ? own : tokenAmount)(token, raw, assets);
  const costs: KeyValue[] = [
    { label: "Pouch fee (0.5%)", value: show(o.kind === "conversion" ? o.conversion.feeToken : cashOf(o), fee) },
    { label: "Network fee", value: "Paid by Pouch" },
  ];
  if (o.kind === "conversion" && o.swap) {
    const buy = isBuy(o);
    return [
      ...o.given.map((g) => ({ label: buy ? "You spend" : "You give", value: show(g.token, g.most) })),
      { label: "You get about", value: show(o.conversion.token, o.swap.about) },
      { label: "Never less than", value: show(o.conversion.token, amount) },
      { label: buy ? "Above market price" : "Below market price", value: `${percent(o.swap.costBps)}, fee included` },
      ...costs,
    ];
  }
  const rows: KeyValue[] = [
    { label: to === self ? "You get" : "They get", value: show(cashOf(o), amount) },
    ...(to === self ? [] : [{ label: "To", value: <Address address={to} /> }]),
    ...costs,
  ];
  if (o.kind === "payment") return [...rows, { label: "You pay", value: show(o.payment.token, amount + fee) }];
  const given = o.kind === "sale" ? [{ token: o.sale.stock, about: o.about, most: o.sale.maxSold }] : o.given;
  const [only] = given;
  if (given.length === 1 && only) {
    return [
      ...rows,
      { label: "You sell about", value: own(only.token, only.about, assets) },
      { label: "Never more than", value: own(only.token, only.most, assets) },
    ];
  }
  return [
    ...rows,
    ...given.map((g) => {
      const [dollars, ticker, form] = named(g.token);
      const [about, most] = [g.about, g.most].map((raw) => (dollars ? formatUsd(raw) : shares(g.token, raw, assets)));
      const value = g.about === g.most ? most : `About ${about}, never more than ${most}`;
      return { label: `From ${ticker}${form}`, value };
    }),
  ];
}
