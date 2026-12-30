/** Activity against X Layer's real history: a known transfer must be found from balances alone. */

import { CASH } from "@app/shared";
import { expect, it } from "vitest";
import { readRange } from "../../apps/web/src/lib/activity";

it("finds one known transfer among 200,000 blocks", async () => {
  // A public address that received USDC exactly once in this range.
  const account = "0xa1861215098c7299766f7349a28484992dcf4cf4";
  const block = 79_790_952n;
  const feed = await readRange(account, { from: block - 150_000n, to: block + 50_000n });
  expect(feed.more).toBe(false);
  expect(feed.items.filter((i) => i.token === CASH.usdc)).toMatchObject([
    {
      kind: "received",
      block,
      amount: 188_255_983n,
      txHash: "0xc4df988ee1fd1dd96ca16b79aa0ee2c2c9be26a8f49e6301e7f30f0d21ea2c64",
    },
  ]);
});
