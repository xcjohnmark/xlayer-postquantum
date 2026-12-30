/**
 * X Layer mainnet addresses. Tokens are identified ONLY by address; tickers are labels for humans. Addresses are stored
 * lowercase and shown checksummed. xStocks addresses come from https://api.backed.fi/api/v1/token and were checked
 * onchain (symbol, decimals, wrapper asset, pool tokens) on 30 Dec 2026.
 */

export const XLAYER_CHAIN_ID = 196 as const;

export type Address = `0x${string}`;

/** Cash. All three have 6 decimals. */
export const CASH = {
  usdg: "0x4ae46a509f6b1d9056937ba4500cb143933d2dc8",
  usdc: "0xb6ceceab302e2e4948951ee7843fc24e92933061",
  usdt0: "0x779ded0c9e1022225f8e0630b35a9b54be713736",
} as const satisfies Record<string, Address>;

/** X Layer's built-in post-quantum signature verifiers. */
export const PQ_VERIFIERS = {
  mlDsa65: "0x786c617965720000000000000000000000000100",
  slhDsaSha2128s: "0x786c617965720000000000000000000000000101",
} as const satisfies Record<string, Address>;

export interface StockConfig {
  /** Label for humans only. */
  readonly ticker: string;
  /** What the token tracks, for "Tracks {name}". Reviewed by hand, never read from onchain metadata. */
  readonly name: string;
  /** The WRAPPED xStock (18 decimals). Its balance never changes by itself, unlike the plain xStock's. */
  readonly token: Address;
  /** The plain xStock behind the wrapper. It rebases on dividends and splits. */
  readonly xStock: Address;
  /** Its main Uniswap v3 cash pool (0.05% fee), and which cash token that pool uses. */
  readonly pool: Address;
  readonly poolCash: keyof typeof CASH;
}

export const STOCKS: readonly StockConfig[] = [
  {
    ticker: "AAPLx",
    name: "Apple",
    token: "0x943bf64d566c32a2bcd41ac92fb63c111cc9de8f",
    xStock: "0x9d275685dc284c8eb1c79f6aba7a63dc75ec890a",
    pool: "0xfdd9f2a36645ab7a65e04b32cc23a4184728b47c",
    poolCash: "usdc",
  },
  {
    ticker: "METAx",
    name: "Meta",
    token: "0xe840946ffebcd66b7c4e95095effafadfa0d0e56",
    xStock: "0x96702be57cd9777f835117a809c7124fe4ec989a",
    pool: "0xfad9e3c7550768fd4f34bc9cefd365cc193c0fb0",
    poolCash: "usdg",
  },
  {
    ticker: "MSFTx",
    name: "Microsoft",
    token: "0x166fbe68274b6a47e025f4ba17388c539f1fa1d0",
    xStock: "0x5621737f42dae558b81269fcb9e9e70c19aa6b35",
    pool: "0x66187278490a70a8ac26a6e159eb045f82dbfb57",
    poolCash: "usdg",
  },
  {
    ticker: "SPYx",
    name: "S&P 500",
    token: "0xe7e553cd128f0011777323a0b44a7b96ea1cb540",
    xStock: "0x90a2a4c76b5d8c0bc892a69ea28aa775a8f2dd48",
    pool: "0x07c40850d14064d20eb0afdef9574675392f2c11",
    poolCash: "usdg",
  },
  {
    ticker: "TSLAx",
    name: "Tesla",
    token: "0xc3fdbe3a68ee5de461d30415a8165cf9aefe1171",
    xStock: "0x8ad3c73f833d3f9a523ab01476625f269aeb7cf0",
    pool: "0x6a58944eed3d2074e137eb4e94b302fe4af247a6",
    poolCash: "usdc",
  },
];

const ADDRESS_RE = /^0x[0-9a-fA-F]{40}$/;

/** True if `value` is exactly 20 bytes of hex with a 0x prefix (R10). Checksum is checked separately. */
export function isAddressShape(value: string): value is Address {
  return ADDRESS_RE.test(value);
}

/** Lowercase form used for storage and comparison (R10). Throws on anything that is not 20 bytes. */
export function normalizeAddress(value: string): Address {
  if (!isAddressShape(value)) throw new Error(`Not a 20-byte address: ${value}`);
  return value.toLowerCase() as Address;
}

export function sameAddress(a: string, b: string): boolean {
  return normalizeAddress(a) === normalizeAddress(b);
}

/** Looks a stock up by token address only (R9). Returns undefined for anything not on the list. */
export function stockByToken(token: string): StockConfig | undefined {
  const t = normalizeAddress(token);
  return STOCKS.find((s) => s.token === t);
}
