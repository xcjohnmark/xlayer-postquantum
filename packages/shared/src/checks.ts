/**
 * What stops an instruction before anyone signs or delivers it (technical.md §5.3, §7.2, §16.3): a stock the issuer has
 * paused or is about to change, an address on the issuer's sanctions list, a dollar that isn't worth one, X Layer coming
 * back from an outage, or an amount above the limit.
 * The wallet and the relayer use the same rules, so people hear the reason in the same words.
 */

import { type Hex, type Address as Hex20, parseAbi } from "viem";
import { type Address, CASH, DOLLAR_FEEDS, STOCKS, type StockConfig } from "./addresses";
import { LIVE_MAX_AGE_SEC, nearMultiplierChange, SEQUENCER_GRACE_SEC } from "./market";
import { WAD } from "./units";

/** Chainlink's report on whether X Layer is running. */
export const SEQUENCER_FEED: Address = "0x45c2b8c204568a03dc7a2e32b71d67fe97f908a9";
export const MULTICALL3: Address = "0xca11bde05977b3631167028862be2a173976ca11";

/** The most one payment, sale, purchase or swap may be worth while Pouch is new (plan 17.5), in USDC raw units. */
export const MAX_ORDER_USDC = 250_000_000n;

export interface Blocked {
  code: "MARKET_PAUSED" | "RECIPIENT_BLOCKED" | "ACCOUNT_BLOCKED" | "SEQUENCER_DOWN" | "UNPRICED" | "LIMIT_REACHED";
  message: string;
}

const abi = parseAbi([
  "function isPaused() view returns (bool)",
  "function newMultiplierActivationTime() view returns (uint256)",
  "function sanctionsList() view returns (address)",
  "function isSanctioned(address) view returns (bool)",
  "function latestRoundData() view returns (uint80, int256, uint256, uint256, uint80)",
  "function getCurrentBlockTimestamp() view returns (uint256)",
]);

type Round = readonly [bigint, bigint, bigint, bigint, bigint];

/** The one thing needed from a viem client, so this package doesn't choose which one. */
export interface Reader {
  multicall(a: {
    allowFailure: false;
    multicallAddress: Hex20;
    contracts: readonly { address: Hex20; abi: typeof abi; functionName: string; args?: readonly unknown[] }[];
  }): Promise<readonly unknown[]>;
}

const formsOf = (tokens: readonly Address[]) =>
  STOCKS.filter((s) => tokens.some((t) => t === s.token || t === s.xStock));
/** A dollar more than 1% from $1.00 isn't taken in exchange for anything (technical.md §5.6). */
const ONE_E8 = 100_000_000n;
const offBy1 = (e8: bigint) => (e8 > ONE_E8 ? e8 - ONE_E8 : ONE_E8 - e8) * 100n > ONE_E8;
const label = (s: StockConfig) => s.ticker.replace(/x$/, "");

/**
 * Why this may not go ahead now, or null. Throws when it can't be found out, which must never be read as "fine".
 * `trades` is true when a pool is used: a plain transfer doesn't depend on prices. `into` is what the pools give.
 */
export async function blockedNow(
  client: Reader,
  i: { tokens: readonly Address[]; from: Address; to: Address; trades: boolean; into: readonly Address[] },
): Promise<Blocked | null> {
  const stocks = formsOf(i.tokens);
  const dollars = i.trades ? Object.entries(CASH).filter(([, a]) => i.into.includes(a)) : [];
  const ask = (address: Address, functionName: string, args: readonly Hex[] = []) =>
    ({ address, abi, functionName, args }) as const;
  const read = (contracts: ReturnType<typeof ask>[]) =>
    client.multicall({ allowFailure: false, multicallAddress: MULTICALL3, contracts });
  const [now, sequencer, list, ...rest] = (await read([
    ask(MULTICALL3, "getCurrentBlockTimestamp"),
    ask(SEQUENCER_FEED, "latestRoundData"),
    ask((STOCKS[0] as StockConfig).xStock, "sanctionsList"),
    ...stocks.flatMap((s) => [ask(s.token, "isPaused"), ask(s.xStock, "isPaused")]),
    ...stocks.map((s) => ask(s.xStock, "newMultiplierActivationTime")),
    ...dollars.map(([, a]) => ask(DOLLAR_FEEDS[a] as Address, "latestRoundData")),
  ])) as [bigint, Round, Address, ...unknown[]];
  const paused = rest.slice(0, 2 * stocks.length) as boolean[];
  const changes = rest.slice(2 * stocks.length, 3 * stocks.length) as bigint[];
  const rounds = rest.slice(3 * stocks.length) as Round[];
  const people = [i.from, ...(i.to === i.from ? [] : [i.to])];
  const listed = (await read(people.map((p) => ask(list, "isSanctioned", [p])))) as boolean[];
  if (listed[0]) {
    return { code: "ACCOUNT_BLOCKED", message: "This account is on the stock issuer's blocked list, so it can't pay." };
  }
  if (listed[1]) {
    return {
      code: "RECIPIENT_BLOCKED",
      message: "That address is on the stock issuer's blocked list. Nothing was sent.",
    };
  }
  const stopped = stocks.find((_, n) => paused[2 * n] || paused[2 * n + 1]);
  if (stopped) {
    const message = `${label(stopped)} is paused by its issuer right now, so it can't move. Try again later.`;
    return { code: "MARKET_PAUSED", message };
  }
  if (i.trades && (sequencer[1] !== 0n || now - sequencer[2] <= SEQUENCER_GRACE_SEC)) {
    const message = "X Layer is recovering from an interruption, so nothing can be traded yet. Try again in an hour.";
    return { code: "SEQUENCER_DOWN", message };
  }
  const changing = i.trades && stocks.find((_, n) => nearMultiplierChange(changes[n] as bigint, now));
  if (changing) {
    const message = `${label(changing)} is being updated by its issuer, as for a dividend or a split, so it can't be traded. Try again in half an hour.`;
    return { code: "MARKET_PAUSED", message };
  }
  for (const [n, [key]] of dollars.entries()) {
    const [, answer, , updatedAt] = rounds[n] as Round;
    const name = key.toUpperCase();
    if (answer <= 0n || now - updatedAt > LIVE_MAX_AGE_SEC) {
      return {
        code: "UNPRICED",
        message: `There's no fresh price for ${name}, so nothing can be exchanged into it now.`,
      };
    }
    if (offBy1(answer)) {
      const message = `${name} is more than 1% away from $1.00 right now, so nothing can be exchanged into it. Try again later.`;
      return { code: "UNPRICED", message };
    }
  }
  return null;
}

/** What an amount is worth in USDC raw units, or null for a stock whose price isn't given. Rounds up. */
export function worthUsdc(
  token: Address,
  raw: bigint,
  ref?: { shareE8: bigint; multiplierWad: bigint },
): bigint | null {
  if (Object.values<Address>(CASH).includes(token)) return raw;
  const stock = STOCKS.find((s) => s.token === token || s.xStock === token);
  if (!stock || !ref) return null;
  const perWad = token === stock.token ? ref.shareE8 * ref.multiplierWad : ref.shareE8 * WAD;
  const unit = 10n ** 38n;
  return (raw * perWad + unit - 1n) / unit;
}

export const overLimit = (usdc: bigint): Blocked | null =>
  usdc > MAX_ORDER_USDC
    ? { code: "LIMIT_REACHED", message: "While Pouch is new, one payment or trade can be at most $250." }
    : null;
