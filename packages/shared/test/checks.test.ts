import { describe, expect, it } from "vitest";
import {
  type Address,
  blockedNow,
  CASH,
  DOLLAR_FEEDS,
  MAX_ORDER_USDC,
  overLimit,
  type Reader,
  SEQUENCER_FEED,
  STOCKS,
  type StockConfig,
  worthUsdc,
} from "../src";

const apple = STOCKS.find((s) => s.ticker === "AAPLx") as StockConfig;
const me: Address = "0x00000000000000000000000000000000000000aa";
const you: Address = "0x00000000000000000000000000000000000000bb";
const LIST: Address = "0x00000000000000000000000000000000000000cc";
const NOW = 1_000_000n;

function chain(
  o: {
    paused?: Address;
    listed?: Address;
    down?: boolean;
    upSince?: bigint;
    changes?: bigint;
    dollarE8?: bigint;
    dollarAge?: bigint;
  } = {},
) {
  const asked: string[] = [];
  const reader: Reader = {
    multicall: async ({ contracts }) =>
      contracts.map(({ address, functionName, args }) => {
        asked.push(`${functionName} ${address}`);
        if (functionName === "getCurrentBlockTimestamp") return NOW;
        if (functionName === "sanctionsList") return LIST;
        if (functionName === "isPaused") return address === o.paused;
        if (functionName === "isSanctioned") return address === LIST && args?.[0] === o.listed;
        if (address === SEQUENCER_FEED) return [1n, o.down ? 1n : 0n, o.upSince ?? 0n, NOW, 1n];
        if (functionName === "newMultiplierActivationTime" && address === apple.xStock) return o.changes ?? 0n;
        if (address === DOLLAR_FEEDS[CASH.usdc])
          return [1n, o.dollarE8 ?? 99_983_318n, 0n, NOW - (o.dollarAge ?? 0n), 1n];
        throw new Error(`unexpected ${functionName}`);
      }),
  };
  return { reader, asked };
}
const code = async (o: Parameters<typeof chain>[0], over: object = {}) =>
  (
    await blockedNow(chain(o).reader, {
      tokens: [apple.token],
      from: me,
      to: you,
      trades: true,
      into: [CASH.usdc],
      ...over,
    })
  )?.code;

describe("what stops an instruction", () => {
  it("nothing, normally", async () => {
    expect(await code({})).toBeUndefined();
  });

  it("a pause of either form of a stock that is used, and only of that stock", async () => {
    expect(await code({ paused: apple.token })).toBe("MARKET_PAUSED");
    expect(await code({ paused: apple.xStock })).toBe("MARKET_PAUSED");
    expect(await code({ paused: apple.xStock }, { trades: false })).toBe("MARKET_PAUSED");
    expect(await code({ paused: apple.token }, { tokens: [CASH.usdc] })).toBeUndefined();
  });

  it("either side being on the issuer's list, for dollars too", async () => {
    expect(await code({ listed: me })).toBe("ACCOUNT_BLOCKED");
    expect(await code({ listed: you })).toBe("RECIPIENT_BLOCKED");
    expect(await code({ listed: you }, { tokens: [CASH.usdc], trades: false })).toBe("RECIPIENT_BLOCKED");
    expect(await code({ listed: me }, { to: me })).toBe("ACCOUNT_BLOCKED");
  });

  it("an outage, and the hour after it, but only for trades", async () => {
    expect(await code({ down: true })).toBe("SEQUENCER_DOWN");
    expect(await code({ upSince: NOW - 3_600n })).toBe("SEQUENCER_DOWN");
    expect(await code({ upSince: NOW - 3_601n })).toBeUndefined();
    expect(await code({ down: true }, { trades: false })).toBeUndefined();
  });

  it("a multiplier change, from 15 minutes before to 15 minutes after, but only for trades", async () => {
    for (const changes of [NOW - 900n, NOW + 900n]) expect(await code({ changes })).toBe("MARKET_PAUSED");
    for (const changes of [0n, NOW - 901n, NOW + 901n]) expect(await code({ changes })).toBeUndefined();
    expect(await code({ changes: NOW }, { trades: false })).toBeUndefined();
  });

  it("a dollar that isn't worth one, or whose price is old, but only when something is exchanged into it", async () => {
    for (const dollarE8 of [99_000_000n, 101_000_000n]) expect(await code({ dollarE8 })).toBeUndefined();
    for (const dollarE8 of [98_999_999n, 101_000_001n, 0n, -1n]) expect(await code({ dollarE8 })).toBe("UNPRICED");
    expect(await code({ dollarAge: 26n * 3_600n })).toBeUndefined();
    expect(await code({ dollarAge: 26n * 3_600n + 1n })).toBe("UNPRICED");
    expect(await code({ dollarE8: 90_000_000n }, { into: [apple.token] })).toBeUndefined();
    expect(await code({ dollarE8: 90_000_000n }, { trades: false })).toBeUndefined();
  });

  it("never reads silence as permission", async () => {
    const reader: Reader = { multicall: async () => Promise.reject(new Error("no answer")) };
    await expect(blockedNow(reader, { tokens: [], from: me, to: you, trades: false, into: [] })).rejects.toThrow(
      "no answer",
    );
  });
});

describe("the limit while Pouch is new", () => {
  const ref = { shareE8: 250_00000000n, multiplierWad: 2n * 10n ** 18n };
  it("allows exactly $250 and nothing above it", () => {
    expect(overLimit(MAX_ORDER_USDC)).toBeNull();
    expect(overLimit(MAX_ORDER_USDC + 1n)?.code).toBe("LIMIT_REACHED");
  });
  it("values both forms of a stock, rounding up", () => {
    const one = 10n ** 18n;
    expect(worthUsdc(CASH.usdg, 5n)).toBe(5n);
    expect(worthUsdc(apple.xStock, one, ref)).toBe(250_000_000n);
    expect(worthUsdc(apple.token, one, ref)).toBe(500_000_000n);
    expect(worthUsdc(apple.xStock, one + 1n, ref)).toBe(250_000_001n);
    expect(worthUsdc(apple.xStock, one)).toBeNull();
    expect(worthUsdc(you, one, ref)).toBeNull();
  });
});
