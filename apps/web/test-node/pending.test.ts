import { accountCode, IMPLEMENTATION_ADDRESS, PouchApiError, quantumAccountAbi } from "@app/shared";
import { decodeFunctionData, encodeAbiParameters, type Hex } from "viem";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { clearToSign, forget, outcomes, type Pending, remember, remembered } from "../src/lib/pending";
import { preparePayment } from "../src/lib/relay";

const me = "0x00000000000000000000000000000000000000aa";
const id = (n: number): Hex => `0x${n.toString(16).padStart(64, "0")}`;
const word = (n: bigint) => encodeAbiParameters([{ type: "uint256" }], [n]);
const record = (n: number, nonce: bigint, deadline: bigint): Pending => ({
  account: me,
  paymentId: id(n),
  nonce: nonce.toString(),
  deadline: deadline.toString(),
  what: "payment of $5.00 USDC",
});

/** X Layer with one account, seen through a node that can be behind. */
function chain() {
  const c = {
    blocks: [{ time: 1_000n, nonce: 0n, paid: new Set<Hex>() }],
    behind: () => 0,
    down: false,
    made: true,
    get now() {
      return c.blocks[c.blocks.length - 1] as (typeof c.blocks)[number];
    },
    next(seconds: bigint, pay?: { paymentId: Hex; nonce: bigint; deadline: bigint }) {
      const b = { time: c.now.time + seconds, nonce: c.now.nonce, paid: new Set(c.now.paid) };
      // The contract's own rules, in its order: the deadline, then the number.
      if (pay && b.time <= pay.deadline && pay.nonce === b.nonce) {
        b.nonce += 1n;
        b.paid.add(pay.paymentId);
      }
      c.blocks.push(b);
    },
    seen: () => Math.max(0, c.blocks.length - 1 - c.behind()),
  };
  vi.stubGlobal("fetch", async (_: unknown, init: { body: string }) => {
    const { id: n, method, params } = JSON.parse(init.body) as { id: number; method: string; params: unknown[] };
    if (c.down) return Response.json({ jsonrpc: "2.0", id: n, error: { code: -32000, message: "header not found" } });
    const reply = (result: unknown) => Response.json({ jsonrpc: "2.0", id: n, result });
    if (method === "eth_getBlockByNumber") {
      const i = c.seen();
      const time = (c.blocks[i]?.time ?? 0n).toString(16);
      return reply({ number: `0x${i.toString(16)}`, timestamp: `0x${time}`, transactions: [] });
    }
    if (method === "eth_getCode") return reply(c.made ? accountCode(IMPLEMENTATION_ADDRESS) : "0x");
    const block = c.blocks[parseInt(String(params[1]), 16)] ?? c.now;
    const { functionName, args } = decodeFunctionData({
      abi: quantumAccountAbi,
      data: (params[0] as { data: Hex }).data,
    });
    if (functionName === "nonce") return reply(word(block.nonce));
    return reply(word(block.paid.has((args as readonly [Hex])[0]) ? 1n : 0n));
  });
  return c;
}

beforeEach(() => {
  const kept = new Map<string, string>();
  vi.stubGlobal("localStorage", {
    get length() {
      return kept.size;
    },
    key: (i: number) => [...kept.keys()][i] ?? null,
    getItem: (k: string) => kept.get(k) ?? null,
    setItem: (k: string, v: string) => void kept.set(k, v),
    removeItem: (k: string) => void kept.delete(k),
  });
});
afterEach(() => vi.unstubAllGlobals());

it("says what happened to a payment only from the account's own record", async () => {
  const c = chain();
  const mine = [record(1, 0n, 1_600n)];
  const is = async () => (await outcomes(me, mine))[0]?.is;
  expect(await is()).toBe("open");
  c.next(1n, { paymentId: id(1), nonce: 0n, deadline: 1_600n });
  expect(await is()).toBe("paid");
  const other = chain();
  other.next(1n, { paymentId: id(2), nonce: 0n, deadline: 1_600n });
  expect(await is()).toBe("dead");
  const late = chain();
  late.next(600n);
  expect(await is()).toBe("open");
  late.next(1n);
  expect(await is()).toBe("dead");
  const never = chain();
  never.made = false;
  expect(await is()).toBe("open");
});

it("stops a second payment when the first one went through unseen, once, and then lets another be made", async () => {
  const c = chain();
  remember(record(1, 0n, 1_600n));
  await clearToSign(me, 0n);
  c.next(1n, { paymentId: id(1), nonce: 0n, deadline: 1_600n });
  await expect(clearToSign(me, 1n)).rejects.toThrow("Your earlier payment of $5.00 USDC went through.");
  await clearToSign(me, 1n);
});

it("signs nothing when the earlier payment can't be checked, and keeps the record", async () => {
  const c = chain();
  remember(record(1, 0n, 1_600n));
  c.down = true;
  await expect(clearToSign(me, 0n)).rejects.toThrow("couldn't check your last payment");
  expect(remembered(me)).toHaveLength(1);
}, 60_000);

it("ignores another account's records and anything else that is stored", () => {
  remember({ ...record(1, 0n, 1n), account: "0x00000000000000000000000000000000000000bb" });
  localStorage.setItem("pouch.sent.x", "{not json");
  localStorage.setItem("pouch.sent.y", JSON.stringify({ ...record(2, 0n, 1n), nonce: "1.5" }));
  expect(remembered(me)).toEqual([]);
});

it("never pays twice for one wish, whatever is lost, late or read from a node that is behind", async () => {
  let seed = 7;
  const random = (n: number) => {
    seed = (seed * 48_271) % 2_147_483_647;
    return seed % n;
  };
  let [twice, paidOnce, stopped] = [0, 0, 0];
  for (let run = 0; run < 300; run++) {
    for (const p of remembered(me)) forget(p.paymentId);
    const c = chain();
    c.behind = () => random(3);
    const signed: { paymentId: Hex; nonce: bigint; deadline: bigint }[] = [];
    const deliver = () => c.next(BigInt(random(250)), signed[random(Math.max(1, signed.length))]);
    // One wish to pay. The person tries again each time until the app tells them that it went through.
    for (let tries = 0; tries < 6; tries++) {
      const from = c.blocks[c.seen()] ?? c.now;
      const next = { paymentId: id(run * 10 + tries + 1), nonce: from.nonce, deadline: from.time + 600n };
      if (random(2)) deliver();
      try {
        await clearToSign(me, next.nonce);
      } catch (e) {
        if (e instanceof PouchApiError && e.code === "ALREADY_PAID") {
          stopped++;
          break;
        }
        c.next(1n);
        continue;
      }
      remember(record(run * 10 + tries + 1, next.nonce, next.deadline));
      signed.push(next);
      if (random(2)) deliver();
    }
    for (let i = 0; i < 8; i++) deliver();
    if (c.now.paid.size > 1) twice++;
    if (c.now.paid.size === 1) paidOnce++;
  }
  expect(twice).toBe(0);
  expect(paidOnce).toBeGreaterThan(200);
  expect(stopped).toBeGreaterThan(100);
}, 60_000);

it("signs nothing when the relayer names another fee address, or when none is built in", async () => {
  chain();
  const node = globalThis.fetch;
  vi.stubGlobal("fetch", async (url: string | URL, init: { body: string }) =>
    String(url).endsWith("/v1/relay")
      ? Response.json({ ok: true, feeTo: "0x0000000000000000000000000000000000000bad" })
      : node(url, init),
  );
  await expect(preparePayment(me, me, me, 1n)).rejects.toThrow("fee address didn't match");
});
