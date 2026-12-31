import { type Address, LISTED_TOKENS, STOCKS } from "@app/shared";
import { parseAbiItem } from "viem";
import { afterAll, expect, it } from "vitest";
import { batchedReader } from "../../apps/api/src/chain";
import { history } from "../../apps/api/src/history";
import { indexOnce, readCursor, watch } from "../../apps/api/src/indexer";
import { localDatabase } from "../../apps/api/test-node/db";

const chain = batchedReader(process.env.XLAYER_RPC_URL ?? "https://rpc.xlayer.tech");
const transfer = parseAbiItem("event Transfer(address indexed from, address indexed to, uint256 value)");
const { db, close } = await localDatabase();
afterAll(() => close());

it("copies exactly what X Layer recorded, across several runs", async () => {
  // Pools stand in for accounts: they receive listed tokens all the time.
  const busy = STOCKS.map((s) => s.pool);
  const start = (await chain.getBlockNumber()) - 900n;
  await db.batch(busy.map((a) => watch(db, a, 0)));
  const first = await indexOnce(db, chain, start);
  const second = await indexOnce(db, chain, start);
  expect(first).toMatchObject({ from: start, to: start + 499n, reorg: false });
  expect(second?.reorg).toBe(false);
  const cursor = await readCursor(db);
  expect(cursor && cursor.final_block <= cursor.safe_block && cursor.last_block <= cursor.safe_block).toBe(true);

  const real: string[] = [];
  const end = second?.to as bigint;
  for (let a = start; a <= end; a += 100n) {
    const toBlock = a + 99n < end ? a + 99n : end;
    const logs = await chain.getLogs({
      address: [...LISTED_TOKENS],
      event: transfer,
      args: { to: busy },
      fromBlock: a,
      toBlock,
    });
    for (const l of logs) if (l.args.value) real.push(`${l.transactionHash}:${l.logIndex}:${l.args.value}`);
  }
  const copied: string[] = [];
  for (const a of busy as Address[]) {
    let next: string | null = null;
    do {
      const page = await history(db, a, next);
      copied.push(...page.items.map((i) => `${i.id}:${i.rawAmount}`));
      next = page.next;
    } while (next);
  }
  console.log(`${real.length} transfers in ${end - start + 1n} blocks`);
  expect(real.length).toBeGreaterThan(0);
  expect(copied.sort()).toEqual(real.sort());
});
