/**
 * The rules of the "Try it" simulator (plan W2.1): the app's own quotes (lib/sale, lib/convert) and its own order, on
 * sample money. Pure: no clock, no network, no storage. A press the app would refuse changes nothing here either.
 */

import { type Address, BPS, CASH, formatUsd, pouchFee, valueUsdcRaw, WAD } from "@app/shared";
import { planSwap, type Quotes } from "../../lib/convert";
import { displayTicker } from "../../lib/display";
import type { Order } from "../../lib/order";
import { quoteSale, SaleRefused } from "../../lib/sale";
import { AAPL, CAFE, HELD, KOFI, MSFT, type SampleStock, shares, TSLA } from "./samples";

export type SimMarket = "open" | "after" | "closed";
export type Task = "pay" | "send" | "swap";

/** How far stocks trade below their last close in the simulator. Made up, and inside the 2% the app allows. */
export const GAP_BPS: Record<SimMarket, bigint> = { open: 0n, after: 36n, closed: 42n };
export const QUOTE_MS = 30_000;

export const SEND_AMOUNTS = [10_000_000n, KOFI.usdcRaw, 50_000_000n] as const;
export const SWAP_AMOUNTS = [WAD / 10n, WAD / 2n, WAD] as const;
const FIRST = {
  pay: { from: AAPL.token, to: MSFT.token, amount: CAFE.usdcRaw },
  send: { from: TSLA.token, to: MSFT.token, amount: KOFI.usdcRaw },
  swap: { from: TSLA.token, to: MSFT.token, amount: WAD / 2n },
};

/** One line under Today. */
export interface Entry {
  id: number;
  title: string;
  note: string;
  value: string;
}

export interface Sim {
  market: SimMarket;
  screen: "home" | "order" | "confirming" | "receipt";
  task: Task;
  /** Wrapped tokens held, by address. */
  held: ReadonlyMap<Address, bigint>;
  from: Address;
  /** The stock a swap ends in. */
  to: Address;
  /** USDC for a payment; tokens of `from` for a swap. */
  amount: bigint;
  consent: boolean;
  sheet: "closed" | "open" | "signing";
  expiresAtMs: number;
  expired: boolean;
  /** What was signed. Holdings change only once it is confirmed. */
  signed?: Quoted;
  today: readonly Entry[];
  done: readonly Task[];
}

export type Action =
  | { do: "start"; task: Task; now: number }
  | { do: "from" | "to"; token: Address; now: number }
  | { do: "amount"; amount: bigint; now: number }
  | { do: "market"; market: SimMarket; now: number }
  | { do: "requote"; now: number }
  | { do: "consent"; given: boolean }
  | { do: "home" | "review" | "cancel" | "sign" | "submit" | "confirm" | "expire" | "reset" };

export const fresh = (market: SimMarket): Sim => ({
  market,
  screen: "home",
  task: "pay",
  held: new Map(HELD.map((s) => [s.token, s.raw])),
  ...FIRST.pay,
  consent: false,
  sheet: "closed",
  expiresAtMs: 0,
  expired: false,
  today: [],
  done: [],
});

export const sampleOf = (token: Address) => HELD.find((s) => s.token === token) as SampleStock;
export const tickerOf = (token: Address) => displayTicker(sampleOf(token).ticker);
export const whoOf = (task: Task) => (task === "send" ? KOFI.who : CAFE.who);

/** What the issuer and the pool say in this market. One sample token is one share. */
const quotesIn = (market: SimMarket): Quotes =>
  new Map(
    HELD.map((s) => [
      s.token,
      { shareE8: s.priceE8, multiplierWad: WAD, poolE8: (s.priceE8 * (BPS - GAP_BPS[market])) / BPS },
    ]),
  );

export interface Quoted {
  /** The same object the app shows and signs. */
  order: Order;
  /** About how much of `from` leaves, and what stays. */
  gives: bigint;
  keeps: bigint;
  /** In dollars. */
  fee: bigint;
}

// Nothing is signed or sent, so the parts that only matter onchain are empty.
const NOBODY: Address = "0x0000000000000000000000000000000000000000";
export const SELF: Address = "0x0000000000000000000000000000000000000001";
const ONCHAIN = { feeTo: NOBODY, paymentId: `0x${"00".repeat(32)}`, nonce: 0n, deadline: 0n } as const;

/** The order as the app would prepare it now, or why it wouldn't, in the app's own words. */
export function quoteFor(s: Pick<Sim, "market" | "task" | "held" | "from" | "to" | "amount">): Quoted | string {
  const held = s.held.get(s.from) ?? 0n;
  const quotes = quotesIn(s.market);
  const { amount } = s;
  try {
    if (s.task === "swap") {
      if (amount > held) return `You have ${shares(held, sampleOf(s.from))}.`;
      const p = planSwap({ from: { token: s.from, stock: s.from }, raw: amount, to: s.to, quotes });
      const { steps, given, about, least, feeToken, fee, costBps } = p;
      return {
        order: {
          kind: "conversion",
          conversion: { ...ONCHAIN, steps, token: s.to, to: SELF, amount: least, feeToken, fee },
          given: [given],
          swap: { about, costBps },
        },
        gives: amount,
        keeps: held - amount,
        fee,
      };
    }
    const fee = pouchFee(amount);
    const quote = quotes.get(s.from);
    if (!quote) return "There's no price for this stock right now, so it can't be traded.";
    const { maxSold, about } = quoteSale({ total: amount + fee, held, ...quote });
    const sale = { ...ONCHAIN, stock: s.from, maxSold, pool: NOBODY, cash: CASH.usdc, to: NOBODY, amount, fee };
    return { order: { kind: "sale", sale, about }, gives: about, keeps: held - about, fee };
  } catch (e) {
    if (e instanceof SaleRefused) return e.message;
    throw e;
  }
}

/** The confirm sheet may open: a live price, and the after-hours box ticked when the market isn't open. */
export const canReview = (s: Sim): boolean =>
  s.screen === "order" && !s.expired && (s.market === "open" || s.consent) && typeof quoteFor(s) !== "string";

const requoted = (now: number) => ({ expiresAtMs: now + QUOTE_MS, expired: false, sheet: "closed" }) as const;

/** What the account holds once `q` is confirmed. */
function settle(s: Sim, q: Quoted): Pick<Sim, "held" | "today"> {
  const held = new Map(s.held).set(s.from, q.keeps);
  const id = s.today.length;
  if (q.order.kind === "conversion" && q.order.swap) {
    const got = q.order.swap.about;
    held.set(s.to, (held.get(s.to) ?? 0n) + got);
    const entry = { id, title: `${tickerOf(s.from)} to ${tickerOf(s.to)}`, note: "Swapped · just now" };
    return { held, today: [{ ...entry, value: `+${shares(got, sampleOf(s.to))}` }, ...s.today] };
  }
  const note = `From ${tickerOf(s.from)} · just now`;
  return { held, today: [{ id, title: whoOf(s.task), note, value: `−${formatUsd(s.amount)}` }, ...s.today] };
}

export function step(s: Sim, a: Action): Sim {
  const ordering = s.screen === "order" && s.sheet === "closed";
  switch (a.do) {
    case "start":
      return { ...s, ...FIRST[a.task], ...requoted(a.now), task: a.task, screen: "order", consent: false };
    case "home":
      return { ...s, screen: "home", sheet: "closed" };
    case "from":
      // The two sides of a swap can't be the same stock, so choosing the other one turns the swap around.
      return ordering ? { ...s, ...requoted(a.now), from: a.token, to: a.token === s.to ? s.from : s.to } : s;
    case "to":
      return ordering ? { ...s, ...requoted(a.now), to: a.token, from: a.token === s.from ? s.to : s.from } : s;
    case "amount":
      return ordering ? { ...s, ...requoted(a.now), amount: a.amount } : s;
    case "market":
      // Consent was for one price gap. A new market state asks again (R15).
      if (s.screen === "order") return { ...s, ...requoted(a.now), market: a.market, consent: false };
      return { ...s, market: a.market };
    case "requote":
      return ordering ? { ...s, ...requoted(a.now) } : s;
    case "consent":
      return ordering ? { ...s, consent: a.given } : s;
    case "review":
      return ordering && canReview(s) ? { ...s, sheet: "open" } : s;
    case "cancel":
      return s.sheet === "open" ? { ...s, sheet: "closed" } : s;
    case "expire":
      // Once it is being signed, the instruction's own deadline decides, as in the app.
      return s.screen === "order" && s.sheet !== "signing" ? { ...s, expired: true, sheet: "closed" } : s;
    case "sign":
      return s.sheet === "open" && canReview(s) ? { ...s, sheet: "signing" } : s;
    case "submit": {
      const q = s.sheet === "signing" ? quoteFor(s) : "";
      return typeof q === "string" ? s : { ...s, signed: q, screen: "confirming", sheet: "closed" };
    }
    case "confirm":
      if (s.screen !== "confirming" || !s.signed) return s;
      return { ...s, ...settle(s, s.signed), screen: "receipt", done: [...new Set([...s.done, s.task])] };
    case "reset":
      return fresh(s.market);
  }
}

/** Holdings with their value at the last close, as Home shows them. */
export function holdings(held: ReadonlyMap<Address, bigint>) {
  const stocks = HELD.map((s) => {
    const raw = held.get(s.token) ?? 0n;
    return { ...s, raw, valueUsdcRaw: valueUsdcRaw(raw, s.priceE8) };
  });
  return { stocks, spendableUsdcRaw: stocks.reduce((sum, s) => sum + s.valueUsdcRaw, 0n) };
}
