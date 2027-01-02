import { type Address, blockedNow, CASH, type Reader, STOCKS } from "@app/shared";
import { expect, it } from "vitest";
import { client, readRate } from "../../apps/web/src/lib/chain";

const someone: Address = "0x0000000000000000000000000000000000540b01";
const other: Address = "0x0000000000000000000000000000000000540b02";

it("reads every pause, the issuer's list and the outage report from X Layer", async () => {
  const tokens = STOCKS.flatMap((s) => [s.token, s.xStock]);
  const plain = { from: someone, to: other };
  const found = await blockedNow(client as Reader, { ...plain, tokens, trades: true, into: Object.values(CASH) });
  // A real pause may be on when this runs. Anything else would mean that a check is misread.
  expect([undefined, "MARKET_PAUSED"]).toContain(found?.code);
  expect(await blockedNow(client as Reader, { ...plain, tokens: [CASH.usdc], trades: false, into: [] })).toBeNull();
});

it("reads a price from the pool and from Chainlink for every stock that has a feed, and they are close", async () => {
  for (const s of STOCKS) {
    const { poolE8, feedE8 } = await readRate(s);
    expect(poolE8).not.toBeNull();
    if (!s.feed) {
      expect(feedE8).toBeUndefined();
      continue;
    }
    expect(feedE8, s.ticker).toBeTruthy();
    const [a, b] = [poolE8 as bigint, feedE8 as bigint];
    expect((a > b ? a - b : b - a) * 10n < b, s.ticker).toBe(true);
  }
});
