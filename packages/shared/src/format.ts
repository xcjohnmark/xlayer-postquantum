/**
 * Display formatting (plan 3.1.2–3.1.4, product.md §5.4, §5.7). Everything stays bigint (R1): local-currency rates
 * arrive as decimal strings (technical.md Appendix C.2) and are parsed exactly, never with parseFloat.
 */

import { formatUnits, parseUnits, STOCK_DECIMALS, sharesFromRaw } from "./units";

const groupThousands = (whole: string): string => whole.replace(/\B(?=(\d{3})+(?!\d))/g, ",");

/** Rounds a non-negative fixed-point integer to `to` decimals, half up. */
function roundHalfUp(v: bigint, from: number, to: number): bigint {
  if (to >= from) return v * 10n ** BigInt(to - from);
  const div = 10n ** BigInt(from - to);
  return (v + div / 2n) / div;
}

function fixed(v: bigint, decimals: number): string {
  const s = v.toString().padStart(decimals + 1, "0");
  const whole = s.slice(0, s.length - decimals);
  const frac = decimals ? s.slice(s.length - decimals) : "";
  return `${groupThousands(whole)}${frac ? `.${frac}` : ""}`;
}

/** "$1,234.56" from micro-dollars (USDC raw), rounded half up to the cent. Display only. */
export function formatUsd(usdMicros: bigint): string {
  const neg = usdMicros < 0n;
  const cents = roundHalfUp(neg ? -usdMicros : usdMicros, 6, 2);
  return `${neg ? "−" : ""}$${fixed(cents, 2)}`;
}

/** What someone keeps: cut to the cent, so the screen never promises more than is there. Display only. */
export const formatUsdKept = (usdMicros: bigint): string => formatUsd(usdMicros - (usdMicros % 10_000n));

/** Network fees are usually tiny; below one cent we say so instead of "$0.00" (product.md §5.3). */
export function formatNetworkFee(usdMicros: bigint): string {
  return usdMicros < 10_000n ? "under $0.01" : formatUsd(usdMicros);
}

/**
 * Shares for display (R4): raw × multiplier, then cut (never rounded up) to `maxDecimals`.
 * product.md §9.4: 9.95 wrapped XYZx at multiplier 1.02 shows "10.149", never "9.95".
 */
export function formatShares(raw: bigint, multiplierWad: bigint, maxDecimals = 3): string {
  const shares = sharesFromRaw(raw, multiplierWad); // 18 decimals
  const cut = shares / 10n ** BigInt(STOCK_DECIMALS - maxDecimals);
  const s = fixed(cut, maxDecimals);
  return s.includes(".") ? s.replace(/\.?0+$/, "") : s;
}

const SYMBOLS: Record<string, string> = {
  USD: "$",
  NGN: "₦",
  INR: "₹",
  PHP: "₱",
  ARS: "AR$",
  KES: "KSh ",
  GHS: "GH₵",
  AED: "AED ",
  EUR: "€",
  GBP: "£",
};

/**
 * A USD amount in a local currency, from a rate given as a decimal string (local units per 1 USD), computed with
 * integers only. TC3.3: $200 at NGN "1368.48" is "₦273,696.00".
 */
export function formatLocal(usdMicros: bigint, ratePerUsd: string, currency: string): string {
  if (!/^\d+(\.\d+)?$/.test(ratePerUsd)) throw new SyntaxError(`Not a decimal rate: "${ratePerUsd}"`);
  const [w = "0", f = ""] = ratePerUsd.split(".");
  const rateDecimals = Math.min(f.length, 12);
  const rate = BigInt(w + f.slice(0, rateDecimals).padEnd(rateDecimals, "0"));
  const localMicros = (usdMicros * rate) / 10n ** BigInt(rateDecimals);
  const cents = roundHalfUp(localMicros, 6, 2);
  const symbol = SYMBOLS[currency.toUpperCase()] ?? `${currency.toUpperCase()} `;
  return `${symbol}${fixed(cents, 2)}`;
}

const ONES = [
  "zero",
  "one",
  "two",
  "three",
  "four",
  "five",
  "six",
  "seven",
  "eight",
  "nine",
  "ten",
  "eleven",
  "twelve",
  "thirteen",
  "fourteen",
  "fifteen",
  "sixteen",
  "seventeen",
  "eighteen",
  "nineteen",
];
const TENS = ["", "", "twenty", "thirty", "forty", "fifty", "sixty", "seventy", "eighty", "ninety"];

function words(n: bigint): string {
  if (n < 20n) return ONES[Number(n)] ?? ""; // r1-ok: index of a word table, not an amount
  if (n < 100n) {
    const t = TENS[Number(n / 10n)] ?? ""; // r1-ok: index of a word table
    return n % 10n ? `${t}-${ONES[Number(n % 10n)]}` : t; // r1-ok: index of a word table
  }
  if (n < 1000n) return `${ONES[Number(n / 100n)]} hundred${n % 100n ? ` ${words(n % 100n)}` : ""}`; // r1-ok: index of a word table
  for (const [size, name] of [
    [10n ** 9n, "billion"],
    [10n ** 6n, "million"],
    [1000n, "thousand"],
  ] as const) {
    if (n >= size) return `${words(n / size)} ${name}${n % size ? ` ${words(n % size)}` : ""}`;
  }
  return n.toString();
}

/**
 * Screen-reader text for a share amount (product.md §5.7): "zero point eight zero five shares of AAPL".
 * Digits after the point are read one by one, as people read prices.
 */
export function speakShares(raw: bigint, multiplierWad: bigint, ticker: string, maxDecimals = 3): string {
  const text = formatShares(raw, multiplierWad, maxDecimals).replace(/,/g, "");
  const [whole = "0", frac = ""] = text.split(".");
  const spokenFrac = frac ? ` point ${[...frac].map((d) => ONES[Number(d)]).join(" ")}` : ""; // r1-ok: digit index
  const one = whole === "1" && !frac;
  return `${words(BigInt(whole))}${spokenFrac} ${one ? "share" : "shares"} of ${ticker.replace(/x$/, "")}`;
}

/** Screen-reader text for dollars: "two hundred dollars and fifty cents"; "minus …" below zero. */
export function speakUsd(usdMicros: bigint): string {
  if (usdMicros < 0n) return `minus ${speakUsd(-usdMicros)}`;
  const cents = roundHalfUp(usdMicros, 6, 2);
  const d = cents / 100n;
  const c = cents % 100n;
  const dollars = `${words(d)} ${d === 1n ? "dollar" : "dollars"}`;
  return c ? `${dollars} and ${words(c)} ${c === 1n ? "cent" : "cents"}` : dollars;
}

/*//////////////////////////////////////////////////////////////
                       AMOUNT INPUT (§5.4)
//////////////////////////////////////////////////////////////*/

export type AmountUnit = "usd" | "shares";

export interface AmountInput {
  readonly unit: AmountUnit;
  readonly text: string;
}

/** The unit is part of the value: switching units clears the field, so 100 shares can't become $100. */
export function switchUnit(_input: AmountInput, unit: AmountUnit): AmountInput {
  return { unit, text: "" };
}

/** Keypad input: digits and one point, at most 2 decimals for dollars and 8 for shares. Rejected keys change nothing. */
export function typeKey(input: AmountInput, key: string): AmountInput {
  const maxDecimals = input.unit === "usd" ? 2 : 8;
  if (key === "backspace") return { ...input, text: input.text.slice(0, -1) };
  if (key === ".") {
    if (input.text.includes(".")) return input;
    return { ...input, text: input.text === "" ? "0." : `${input.text}.` };
  }
  if (!/^\d$/.test(key)) return input;
  const next = input.text === "0" ? key : input.text + key;
  const frac = next.split(".")[1];
  if (frac !== undefined && frac.length > maxDecimals) return input;
  if (next.replace(".", "").length > 15) return input;
  return { ...input, text: next };
}

/** The typed value in its unit: micro-dollars, or shares with 18 decimals. Empty or "0." is zero. */
export function amountValue(input: AmountInput): { unit: AmountUnit; value: bigint } {
  const text = input.text === "" || input.text.endsWith(".") ? `${input.text}0` : input.text;
  return { unit: input.unit, value: parseUnits(text, input.unit === "usd" ? 6 : STOCK_DECIMALS) };
}

export { formatUnits };
