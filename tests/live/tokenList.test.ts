/** The reviewed token list against X Layer mainnet (technical.md §5.7): a wrong address here would move the wrong token. */
import { CASH, STOCKS, valueUsdcRaw, WAD } from "@app/shared";
import { createPublicClient, erc20Abi, http, parseAbi } from "viem";
import { xLayer } from "viem/chains";
import { describe, expect, it } from "vitest";
import { issuerPriceE8 } from "./issuer";

const client = createPublicClient({ chain: xLayer, transport: http(process.env.XLAYER_RPC_URL, { batch: true }) });
const wrapperAbi = parseAbi([
  "function asset() view returns (address)",
  "function convertToAssets(uint256) view returns (uint256)",
]);
const poolAbi = parseAbi([
  "function token0() view returns (address)",
  "function token1() view returns (address)",
  "function fee() view returns (uint24)",
  "function slot0() view returns (uint160, int24, uint16, uint16, uint16, uint8, bool)",
]);
const feedAbi = parseAbi([
  "function description() view returns (string)",
  "function decimals() view returns (uint8)",
  "function latestRoundData() view returns (uint80, int256, uint256, uint256, uint80)",
]);
const read = <const A extends readonly unknown[]>(address: `0x${string}`, abi: A) => ({ address, abi }) as const;

describe("the token list on X Layer mainnet", () => {
  it.each(Object.entries(CASH))("%s has 6 decimals (R3)", async (_, address) => {
    expect(await client.readContract({ ...read(address, erc20Abi), functionName: "decimals" })).toBe(6);
  });

  it.each(STOCKS.map((s) => [s.ticker, s] as const))("%s: tokens, pool and feed match", async (ticker, s) => {
    const [symbol, plainDecimals, wrappedDecimals, asset, rate, token0, token1, fee] = await Promise.all([
      client.readContract({ ...read(s.xStock, erc20Abi), functionName: "symbol" }),
      client.readContract({ ...read(s.xStock, erc20Abi), functionName: "decimals" }),
      client.readContract({ ...read(s.token, erc20Abi), functionName: "decimals" }),
      client.readContract({ ...read(s.token, wrapperAbi), functionName: "asset" }),
      client.readContract({ ...read(s.token, wrapperAbi), functionName: "convertToAssets", args: [WAD] }),
      client.readContract({ ...read(s.pool, poolAbi), functionName: "token0" }),
      client.readContract({ ...read(s.pool, poolAbi), functionName: "token1" }),
      client.readContract({ ...read(s.pool, poolAbi), functionName: "fee" }),
    ]);
    expect(symbol).toBe(ticker);
    expect([plainDecimals, wrappedDecimals]).toEqual([18, 18]);
    expect(asset.toLowerCase()).toBe(s.xStock);
    expect([token0, token1].map((t) => t.toLowerCase()).sort()).toEqual([s.token, CASH[s.poolCash]].sort());
    expect(fee).toBe(500);

    if (!s.feed) return;
    const [description, decimals, round] = await Promise.all([
      client.readContract({ ...read(s.feed, feedAbi), functionName: "description" }),
      client.readContract({ ...read(s.feed, feedAbi), functionName: "decimals" }),
      client.readContract({ ...read(s.feed, feedAbi), functionName: "latestRoundData" }),
    ]);
    expect(description).toContain(ticker);
    expect(decimals).toBe(8);
    // The feed prices one wrapped token; the issuer prices one share (R5). They must agree within 5%.
    const got = valueUsdcRaw(WAD, round[1]);
    const issuer = await issuerPriceE8(ticker);
    if (issuer === null) return;
    const expected = valueUsdcRaw(rate, issuer);
    const gap = got > expected ? got - expected : expected - got;
    expect(gap * 20n, `${ticker}: feed ${got}, issuer ${expected}`).toBeLessThan(expected);
  });

  // "All" charts start here (technical.md §12.9), so the pool must already have had a price.
  it.each(STOCKS.map((s) => [s.ticker, s] as const))("%s: its pool had a price at its poolBlock", async (_, s) => {
    const [sqrtPrice] = await client.readContract({
      ...read(s.pool, poolAbi),
      functionName: "slot0",
      blockNumber: s.poolBlock,
    });
    expect(sqrtPrice).toBeGreaterThan(0n);
  });
});
