import { type ActivityItem, type Address, CASH, quantumAccountAbi, readLogs, STOCKS, WAD } from "@app/shared";
import fc from "fast-check";
import { encodeAbiParameters, encodeEventTopics, erc20Abi, type Hex } from "viem";
import { afterEach, expect, it, describe as suite, vi } from "vitest";
import { byDay, describe, receiptRows, sharedReceipt } from "../src/components/ActivityList";
import { findChanges } from "../src/lib/activity";
import { patientFetch } from "../src/lib/chain";
import { matches } from "../src/lib/find";

suite("finding when something happened", () => {
  it("property: every event falls in a returned window of 100 blocks or less, newest first", async () => {
    await fc.assert(
      fc.asyncProperty(fc.array(fc.integer({ min: 1, max: 300_000 }), { maxLength: 8 }), async (events) => {
        const read = async (b: bigint) => String(events.filter((e) => BigInt(e) <= b).length);
        const { windows, more } = await findChanges({ from: 0n, to: 300_000n }, read, 10);
        expect(more).toBe(false);
        for (const e of events) expect(windows.some((w) => w.from < e && BigInt(e) <= w.to)).toBe(true);
        for (const w of windows) {
          expect(w.to - w.from).toBeLessThanOrEqual(100n);
          expect(events.some((e) => w.from < e && BigInt(e) <= w.to)).toBe(true);
        }
        windows.slice(1).forEach((w, i) => {
          expect(w.to).toBeLessThanOrEqual((windows[i] as { from: bigint }).from);
        });
      }),
      { numRuns: 60 },
    );
  });

  it("stops at the page size, keeps the newest, and the next page continues without a gap", async () => {
    const events = Array.from({ length: 25 }, (_, i) => BigInt(i * 1_000 + 500));
    const read = async (b: bigint) => String(events.filter((e) => e <= b).length);
    const found: bigint[] = [];
    let to = 30_000n;
    for (let page = 0; page < 3; page++) {
      const { windows, more } = await findChanges({ from: 0n, to }, read, 10);
      found.push(...windows.map((w) => events.find((e) => w.from < e && e <= w.to) as bigint));
      expect(more).toBe(page < 2);
      to = windows.at(-1)?.from ?? 0n;
    }
    expect(found).toEqual([...events].reverse());
  });

  it("an unreachable node is an error, never an empty history", async () => {
    await expect(findChanges({ from: 0n, to: 9n }, () => Promise.reject(new Error("down")))).rejects.toThrow("down");
  });
});

const me: Address = "0x00000000000000000000000000000000000000aa";
const shop: Address = "0x0000000000000000000000000000000000540b01";
const apple = STOCKS[0] as (typeof STOCKS)[number];
const id: Hex = `0x${"07".repeat(32)}`;
let n = 0;
const log = (address: Address, topics: unknown, data: Hex, tx = "0x01") => ({
  address,
  topics: topics as [Hex],
  data,
  transactionHash: tx as Hex,
  logIndex: n++,
  blockNumber: 5n,
});
const moved = (token: Address, from: Address, to: Address, value: bigint, tx?: string) =>
  log(
    token,
    encodeEventTopics({ abi: erc20Abi, eventName: "Transfer", args: { from, to } }),
    encodeAbiParameters([{ type: "uint256" }], [value]),
    tx,
  );
const paid = (token: Address, to: Address, amount: bigint) =>
  log(
    me,
    encodeEventTopics({ abi: quantumAccountAbi, eventName: "Paid", args: { paymentId: id, token, to } }),
    encodeAbiParameters(
      [{ type: "uint256" }, { type: "uint256" }, { type: "address" }, { type: "uint256" }],
      [amount, amount / 200n, shop, 0n],
    ),
  );
const sold = (raw: bigint) =>
  log(
    me,
    encodeEventTopics({
      abi: quantumAccountAbi,
      eventName: "Sold",
      args: { paymentId: id, stock: apple.token, pool: apple.pool },
    }),
    encodeAbiParameters([{ type: "uint256" }], [raw]),
  );

suite("what happened", () => {
  it("paying by selling stock is one entry, and the pool's cash isn't shown as received", () => {
    const logs = [moved(CASH.usdc, apple.pool, me, 100_500_000n), sold(WAD / 4n), paid(CASH.usdc, shop, 100_000_000n)];
    const items = readLogs(me, logs);
    expect(items).toMatchObject([{ kind: "paid", amount: 100_000_000n, other: shop, sold: [{ raw: WAD / 4n }] }]);
    const item = { ...(items[0] as ActivityItem), time: 1_800_000_000 };
    expect(describe(item)).toMatchObject({ detail: "Sold 0.25 AAPL", amount: "−$100.00" });
    const price = receiptRows(item).find((r) => r.label === "Price for one share");
    expect(price?.value).toBe("$402.00");
  });

  const converted = (tokenIn: Address, via: Address, tokenOut: Address, amountIn: bigint, amountOut: bigint) =>
    log(
      me,
      encodeEventTopics({ abi: quantumAccountAbi, eventName: "Converted", args: { paymentId: id, tokenIn, via } }),
      encodeAbiParameters(
        [{ type: "address" }, { type: "uint256" }, { type: "uint256" }],
        [tokenOut, amountIn, amountOut],
      ),
    );
  const feePaid = (token: Address, amount: bigint) =>
    log(
      me,
      encodeEventTopics({ abi: quantumAccountAbi, eventName: "FeePaid", args: { paymentId: id, token, to: shop } }),
      encodeAbiParameters([{ type: "uint256" }], [amount]),
    );
  const tesla = STOCKS.find((s) => s.ticker === "TSLAx") as typeof apple;
  const NOBODY: Address = "0x0000000000000000000000000000000000000000";

  it("a swap is one entry with what really arrived and its fee in dollars, and nothing shows as received", () => {
    const logs = [
      moved(apple.token, NOBODY, me, WAD),
      converted(apple.xStock, apple.token, apple.token, WAD, WAD),
      moved(CASH.usdc, apple.pool, me, 250_000_000n),
      converted(apple.token, apple.pool, CASH.usdc, WAD, 250_000_000n),
      moved(tesla.token, tesla.pool, me, WAD / 2n),
      converted(CASH.usdc, tesla.pool, tesla.token, 248_750_000n, WAD / 2n),
      { ...paid(tesla.token, me, WAD / 3n) },
      feePaid(CASH.usdc, 1_250_000n),
    ];
    const items = readLogs(me, logs);
    expect(items).toMatchObject([{ kind: "swapped", token: tesla.token, amount: WAD / 2n, fee: 1_250_000n }]);
    const item = { ...(items[0] as ActivityItem), time: 1 };
    expect(describe(item)).toMatchObject({ title: "Swapped 1 AAPL", amount: "+0.5 TSLA" });
    const row = (label: string) => receiptRows(item).find((r) => r.label === label)?.value;
    expect([row("Pouch fee"), row("Price for one share")]).toEqual(["$1.25 USDC", "$250.00"]);
  });

  it("a purchase is one entry with what arrived after the fee, what was spent and the price", () => {
    const { pool } = tesla;
    const logs = [
      moved(CASH.usdc, shop, me, 0n),
      converted(CASH.usdg, shop, CASH.usdc, 100_000_000n, 99_990_000n),
      moved(tesla.token, pool, me, WAD / 2n),
      converted(CASH.usdc, pool, tesla.token, 99_990_000n, WAD / 2n),
      paid(tesla.token, me, WAD / 4n),
    ];
    const items = readLogs(me, logs);
    const [amount, fee] = [WAD / 2n - WAD / 800n, WAD / 800n];
    expect(items).toMatchObject([{ kind: "bought", token: tesla.token, amount, fee, spent: { raw: 100_000_000n } }]);
    const item = { ...(items[0] as ActivityItem), time: 1 };
    expect(describe(item)).toMatchObject({ title: "Bought 0.4987 TSLA", amount: "−$100.00" });
    const row = (label: string) => receiptRows(item).find((r) => r.label === label)?.value;
    expect([row("You spent"), row("Price for one share")]).toEqual(["$100.00 USDG", "$200.00"]);
  });

  it("a payment from several stocks is one entry that names each stock once", () => {
    const items = readLogs(me, [
      converted(apple.token, apple.pool, CASH.usdc, WAD / 10n, 25_000_000n),
      converted(apple.token, apple.pool, CASH.usdc, WAD / 10n, 25_000_000n),
      converted(tesla.token, tesla.pool, CASH.usdc, WAD / 4n, 50_000_000n),
      paid(CASH.usdc, shop, 100_000_000n),
    ]);
    expect(items).toMatchObject([{ kind: "paid", amount: 100_000_000n }]);
    const item = { ...(items[0] as ActivityItem), time: 1 };
    expect(describe(item).detail).toBe("Sold 0.2 AAPL + 0.25 TSLA");
    expect(receiptRows(item).map((r) => r.label)).toContain("Price for one TSLA share");
  });

  it("tells paying, sending and selling to yourself apart", () => {
    const kind = (...logs: ReturnType<typeof log>[]) => readLogs(me, logs).map((i) => i.kind);
    expect(kind(paid(CASH.usdg, shop, 1n))).toEqual(["paid"]);
    expect(kind(paid(apple.xStock, shop, 1n))).toEqual(["sent"]);
    expect(kind(sold(1n), paid(CASH.usdc, me, 1n))).toEqual(["sold"]);
  });

  it("shows real money received, once, and never fake tokens or empty transfers", () => {
    const real = moved(CASH.usdg, shop, me, 5n, "0x02");
    const fake = moved("0x00000000000000000000000000000000000fa4e5", shop, me, 5n, "0x03");
    const poison = moved(CASH.usdg, shop, me, 0n, "0x04");
    const events = { ...paid(CASH.usdg, shop, 9n), address: shop };
    expect(readLogs(me, [real, real, fake, poison, events])).toMatchObject([
      { kind: "received", amount: 5n, other: shop, txHash: "0x02" },
    ]);
  });

  it("groups by the reader's day", () => {
    const now = new Date(2027, 0, 2, 9);
    const at = (d: Date) => ({ time: d.getTime() / 1000 }) as ActivityItem;
    const items = [at(new Date(2027, 0, 2, 0, 5)), at(new Date(2027, 0, 1, 23, 55)), at(new Date(2026, 11, 30, 12))];
    expect(byDay(items, now).map((g) => g.day)).toEqual(["Today", "Yesterday", "Wed, Dec 30, 2026"]);
  });
});

suite("a busy node", () => {
  afterEach(() => vi.unstubAllGlobals());
  const limited = () => new Response("over rate limit", { status: 429 });
  it("waits and asks again when over the rate limit, and gives up in the end", async () => {
    const waits: number[] = [];
    const wait = async (ms: number) => void waits.push(ms);
    const answers = [limited(), limited(), Response.json({ id: 1, result: "0x1" })];
    vi.stubGlobal("fetch", async () => answers.shift());
    expect(await (await patientFetch("https://node", {}, wait)).json()).toEqual({ id: 1, result: "0x1" });
    expect(waits).toHaveLength(2);
    vi.stubGlobal("fetch", async () => limited());
    expect((await patientFetch("https://node", {}, wait)).status).toBe(429);
    expect(waits).toHaveLength(7);
  });
});

suite("finding and sharing one entry", () => {
  const item: ActivityItem = {
    id: "a",
    kind: "received",
    txHash: `0x${"ab".repeat(32)}`,
    block: 1n,
    index: 0,
    time: 1_800_000_000,
    token: CASH.usdg,
    amount: 1_234_500_000n,
    other: `0x${"c4".repeat(20)}`,
  };
  const words = (i: ActivityItem, name?: string) => Object.values(describe(i, name)).join(" ");

  it("finds by name, amount, address or transaction, within the chosen kind", () => {
    const find = (search: string, filter: Parameters<typeof matches>[2] = "all") =>
      matches(item, words(item, "Kofi"), filter, search);
    for (const q of [
      "",
      "kofi",
      "1234.5",
      "1,234",
      "0xc4c4",
      `0x${"C4".repeat(20)}`,
      "0xabab",
      `XKO${"C4".repeat(20)}`,
      "xkoc4",
    ])
      expect(find(q)).toBe(true);
    for (const q of ["ama", "0xc5", "0xb", "xkoc5", "xkoab"]) expect(find(q)).toBe(false);
    expect(matches(item, words(item, "Xkoala"), "all", "xkoa")).toBe(true);
    expect([find("", "in"), find("", "out"), find("", "trades")]).toEqual([true, false, false]);
  });

  it("TC13.3 a shared receipt has the amount and the transaction, and no name saved on this device", () => {
    const shared = sharedReceipt(item);
    expect(shared).toMatchObject({ amount: "$1,234.50", txHash: item.txHash });
    expect(shared.lines.map((l) => l.label)).toEqual(["Date", "From", "You got"]);
    expect(shared.lines.every((l) => l.value)).toBe(true);
    expect(describe(item, "Kofi").title).toBe("Received from Kofi");
    expect(JSON.stringify(shared)).not.toContain("Kofi");
  });
});
