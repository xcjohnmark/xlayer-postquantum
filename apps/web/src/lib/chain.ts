/** What the wallet reads from X Layer itself: balances, prices for display, and whether payments are live. */

import {
  type Address,
  CASH,
  FACTORY_ADDRESS,
  LIVE_MAX_AGE_SEC,
  MULTICALL3,
  perSharePriceE8,
  quantumAccountAbi,
  STOCKS,
  type StockConfig,
  sessionAt,
  sharesFromRaw,
  valueUsdcRaw,
  WAD,
  XLAYER_CHAIN_ID,
} from "@app/shared";
import { createPublicClient, defineChain, erc20Abi, type Hex, http, parseAbi } from "viem";

export const RPC_URL = process.env.NEXT_PUBLIC_RPC_URL ?? "https://rpc.xlayer.tech";

const xlayer = defineChain({
  id: XLAYER_CHAIN_ID,
  name: "X Layer",
  nativeCurrency: { name: "OKB", symbol: "OKB", decimals: 18 },
  rpcUrls: { default: { http: [RPC_URL] } },
  contracts: { multicall3: { address: "0xcA11bde05977b3631167028862bE2a173976CA11" } },
});

/** How long one try may take. */
const TRY_MS = 8_000;

/**
 * X Layer's public node answers 429 when asked too much at once. viem's own retries are over within about a second, too
 * soon for a long history, so this waits longer each time.
 */
export async function patientFetch(
  input: RequestInfo | URL,
  init?: RequestInit,
  wait = (ms: number) => new Promise<void>((r) => setTimeout(r, ms)),
): Promise<Response> {
  for (let attempt = 0; ; attempt++) {
    // Each try has its own limit, so a node that never answers is an error in seconds and waiting its turn isn't.
    const res = await fetch(input, { ...init, signal: AbortSignal.timeout(TRY_MS) });
    if (res.status !== 429 || attempt === 5) return res;
    // Spread out, so requests refused together don't return together.
    await wait(300 * 2 ** attempt * (0.5 + Math.random()));
  }
}

export const client = createPublicClient({
  chain: xlayer,
  // The time limit here is for everything, the waits included.
  transport: http(RPC_URL, {
    timeout: 30_000,
    retryCount: 2,
    retryDelay: 500,
    fetchFn: (input, init) => patientFetch(input, init),
  }),
});

const poolAbi = parseAbi([
  "function slot0() view returns (uint160 sqrtPriceX96, int24 tick, uint16 a, uint16 b, uint16 c, uint8 d, bool e)",
]);
const vaultAbi = parseAbi(["function convertToAssets(uint256 shares) view returns (uint256)"]);
const feedAbi = parseAbi([
  "function latestRoundData() view returns (uint80, int256, uint256, uint256, uint80)",
  "function getCurrentBlockTimestamp() view returns (uint256)",
]);
/** A date for the calendar, never an amount. */
const millis = (seconds: bigint) => Number(seconds) * 1_000; // r1-ok: a time, not money

export interface Asset {
  token: Address;
  kind: "cash" | "stock";
  /** "USDC", or the xStocks ticker "AAPLx". */
  ticker: string;
  /** Tells apart the plain and wrapped forms of one stock. */
  note?: "wrapped";
  /** The plain form is held too, so a list has to tell them apart. */
  both?: boolean;
  /** The wrapped token this stock is listed under. */
  stock?: Address;
  raw: bigint;
  /** Shares per token (18 decimals); 1.0 for cash and plain xStocks. */
  multiplierWad: bigint;
  valueUsdcRaw: bigint | null;
  /** A stock's price for one share, from its pool. For display only. */
  shareE8?: bigint | null;
}

const CASH_LABEL = { usdg: "USDG", usdc: "USDC", usdt0: "USDT0" } as const;

/**
 * USD per whole wrapped stock (1e8) from a Uniswap v3 pool's current price. The pool pairs an 18-decimal stock with
 * 6-decimal cash, and either may be token0. For display only: a pool's momentary price can be moved.
 */
export function poolPriceE8(sqrtPriceX96: bigint, stock: Address, cash: Address): bigint | null {
  if (sqrtPriceX96 <= 0n) return null;
  const square = sqrtPriceX96 * sqrtPriceX96;
  const scale = 10n ** 20n;
  const price = cash < stock ? (scale << 192n) / square : (scale * square) >> 192n;
  return price > 0n ? price : null;
}

/** Shares per wrapped token, for each stock. */
const readMultipliers = (stocks: readonly StockConfig[]) =>
  client.multicall({
    allowFailure: false,
    contracts: stocks.map(
      (s) => ({ address: s.token, abi: vaultAbi, functionName: "convertToAssets", args: [WAD] }) as const,
    ),
  });
/** Each stock's pool as it is now. One pool failing leaves the others. */
const readSlots = (stocks: readonly StockConfig[]) =>
  client.multicall({
    contracts: stocks.map((s) => ({ address: s.pool, abi: poolAbi, functionName: "slot0" }) as const),
  });

/** What one share of each stock costs now, from its pool, or null where there is no price. For display only. */
export async function readSharePrices(stocks: readonly StockConfig[]): Promise<(bigint | null)[]> {
  const [rates, slots] = await Promise.all([readMultipliers(stocks), readSlots(stocks)]);
  return stocks.map((s, i) => {
    const slot = slots[i];
    const price = slot?.status === "success" ? poolPriceE8(slot.result[0], s.token, CASH[s.poolCash]) : null;
    return price === null ? null : perSharePriceE8(price, rates[i] as bigint);
  });
}

export async function readAssets(account: Address): Promise<Asset[]> {
  const cash = Object.entries(CASH) as [keyof typeof CASH, Address][];
  const balance = (address: Address) =>
    ({ address, abi: erc20Abi, functionName: "balanceOf", args: [account] }) as const;
  const [cashRaw, wrapped, plain, rates, slots] = await Promise.all([
    client.multicall({ allowFailure: false, contracts: cash.map(([, a]) => balance(a)) }),
    client.multicall({ allowFailure: false, contracts: STOCKS.map((s) => balance(s.token)) }),
    client.multicall({ allowFailure: false, contracts: STOCKS.map((s) => balance(s.xStock)) }),
    readMultipliers(STOCKS),
    readSlots(STOCKS),
  ]);
  const out: Asset[] = cash.map(([key, token], i) => {
    const raw = cashRaw[i] as bigint;
    return { token, kind: "cash", ticker: CASH_LABEL[key], raw, multiplierWad: WAD, valueUsdcRaw: raw };
  });
  STOCKS.forEach((s, i) => {
    const multiplierWad = rates[i] as bigint;
    const slot = slots[i];
    const price = slot?.status === "success" ? poolPriceE8(slot.result[0], s.token, CASH[s.poolCash]) : null;
    const worth = (raw: bigint, priceE8: bigint | null) => (priceE8 === null ? null : valueUsdcRaw(raw, priceE8));
    const share = price === null ? null : perSharePriceE8(price, multiplierWad);
    const common = { kind: "stock", ticker: s.ticker, stock: s.token, shareE8: share } as const;
    const p = plain[i] as bigint;
    const w = wrapped[i] as bigint;
    const both = p > 0n && w > 0n;
    out.push({ ...common, token: s.xStock, raw: p, multiplierWad: WAD, valueUsdcRaw: worth(p, share) });
    out.push({
      ...common,
      token: s.token,
      note: "wrapped",
      both,
      raw: w,
      multiplierWad,
      valueUsdcRaw: worth(w, price),
    });
  });
  return out;
}

/** What a trade needs from the chain now. All prices are for one wrapped token. */
export interface Rate {
  /** Shares per wrapped token. */
  multiplierWad: bigint;
  poolE8: bigint | null;
  /** Chainlink's price. Null when it is stale or not positive (R13); absent when the stock has no feed. */
  feedE8?: bigint | null;
}

/** Chainlink writes on a 0.05% move or once a day. Over a weekend or a holiday there may be nothing new to write. */
const FEED_CLOSED_MAX_AGE_SEC = 4n * 86_400n;
export function freshFeedE8(answer: bigint, updatedAt: bigint, now: bigint): bigint | null {
  const oldest = sessionAt(millis(now)).open ? LIVE_MAX_AGE_SEC : FEED_CLOSED_MAX_AGE_SEC;
  return answer > 0n && now - updatedAt <= oldest ? answer : null;
}

export async function readRate(s: StockConfig): Promise<Rate> {
  const [multiplierWad, slot, now, round] = await client.multicall({
    allowFailure: false,
    contracts: [
      { address: s.token, abi: vaultAbi, functionName: "convertToAssets", args: [WAD] },
      { address: s.pool, abi: poolAbi, functionName: "slot0" },
      { address: MULTICALL3, abi: feedAbi, functionName: "getCurrentBlockTimestamp" },
      // A stock without a feed asks its pool again, and the answer isn't used.
      s.feed
        ? { address: s.feed, abi: feedAbi, functionName: "latestRoundData" }
        : { address: s.pool, abi: poolAbi, functionName: "slot0" },
    ],
  });
  const poolE8 = poolPriceE8(slot[0], s.token, CASH[s.poolCash]);
  if (!s.feed) return { multiplierWad, poolE8 };
  const [, answer, , updatedAt] = round as readonly [bigint, bigint, bigint, bigint, bigint];
  return { multiplierWad, poolE8, feedE8: freshFeedE8(answer, updatedAt, now) };
}

/** One line per stock for Home: the plain and wrapped forms added together. */
export function homeStocks(assets: readonly Asset[]) {
  return STOCKS.map((s) => {
    const held = assets.filter((a) => a.stock === s.token && a.raw > 0n);
    const priced = held.every((a) => a.valueUsdcRaw !== null);
    return {
      token: s.token,
      ticker: s.ticker,
      sharesAmount: held.reduce((n, a) => n + sharesFromRaw(a.raw, a.multiplierWad), 0n),
      valueUsdcRaw: priced ? held.reduce((n, a) => n + (a.valueUsdcRaw ?? 0n), 0n) : null,
      shareE8: held[0]?.shareE8 ?? null,
    };
  }).filter((s) => s.sharesAmount > 0n);
}

/** Whether the accounts' contract exists. Until then an account's address must not be given out. */
export const isLive = async (): Promise<boolean> => !!(await client.getCode({ address: FACTORY_ADDRESS }));

/** An account's keys and any recovery under way, or null while it isn't on X Layer yet. */
export interface KeyState {
  signerHash: Hex;
  recoveryHash: Hex;
  nonce: bigint;
  recoveryNonce: bigint;
  pendingSignerHash: Hex;
  /** Unix seconds; 0 when no recovery is under way. */
  recoveryReadyAt: bigint;
  /** X Layer's own time when this was read, in Unix seconds. A device's clock can be wrong. */
  chainTime: bigint;
}

export async function readKeys(account: Address): Promise<KeyState | null> {
  if (!(await client.getCode({ address: account }))) return null;
  const get = <N extends Exclude<keyof KeyState, "chainTime">>(functionName: N) =>
    ({ address: account, abi: quantumAccountAbi, functionName }) as const;
  const block = client.getBlock();
  const [signerHash, recoveryHash, nonce, recoveryNonce, pendingSignerHash, recoveryReadyAt] = await client.multicall({
    allowFailure: false,
    contracts: [
      get("signerHash"),
      get("recoveryHash"),
      get("nonce"),
      get("recoveryNonce"),
      get("pendingSignerHash"),
      get("recoveryReadyAt"),
    ],
  });
  const chainTime = (await block).timestamp;
  return { signerHash, recoveryHash, nonce, recoveryNonce, pendingSignerHash, recoveryReadyAt, chainTime };
}

export async function readNonce(account: Address): Promise<bigint> {
  if (!(await client.getCode({ address: account }))) return 0n;
  return client.readContract({ address: account, abi: quantumAccountAbi, functionName: "nonce" });
}
