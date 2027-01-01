import { type Hex, keccak256, parseTransaction } from "viem";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { type Outgoing, Sender, type SendResult } from "../src/sender";
import { memory } from "./memory";

const env = { RPC_URL: "https://rpc.example", RELAYER_PRIVATE_KEY: `0x${"11".repeat(32)}` };
const tx = (n: number): Outgoing => ({
  to: "0x0000000000000000000000000000000000540b01",
  data: `0x${n.toString(16).padStart(8, "0")}`,
  gas: "100000",
});

/** X Layer as the sender sees it: transactions wait in the pool, and are included in order without gaps. */
function chain() {
  const pool = new Map<number, Hex>();
  const c = {
    included: [] as Hex[],
    pool,
    /** What happens to the next broadcasts: take it, lose the answer, lose the transaction too, or refuse in words. */
    next: [] as ("lostAnswer" | "lostAll" | { refuse: string })[],
    down: false,
    mine() {
      for (let raw = pool.get(c.included.length); raw; raw = pool.get(c.included.length)) {
        pool.delete(c.included.length);
        c.included.push(raw);
      }
    },
  };
  const pending = () => {
    let n = c.included.length;
    while (pool.has(n)) n++;
    return n;
  };
  vi.stubGlobal("fetch", async (_: unknown, init: { body: string }) => {
    const { id, method, params } = JSON.parse(init.body) as { id: number; method: string; params: [Hex, string] };
    await new Promise((r) => setTimeout(r, 1));
    if (c.down) throw new TypeError("connection lost");
    const reply = (result: unknown) => Response.json({ jsonrpc: "2.0", id, result });
    const refuse = (message: string) => Response.json({ jsonrpc: "2.0", id, error: { code: -32000, message } });
    if (method === "eth_getTransactionCount") {
      return reply(`0x${(params[1] === "pending" ? pending() : c.included.length).toString(16)}`);
    }
    if (method === "eth_getBlockByNumber") {
      return reply({ number: "0x1", baseFeePerGas: "0x1312d00", timestamp: "0x1", transactions: [] });
    }
    if (method !== "eth_sendRawTransaction") return refuse(`unexpected ${method}`);
    const how = c.next.shift();
    if (typeof how === "object") return refuse(how.refuse);
    if (how === "lostAll") throw new TypeError("connection lost");
    const [raw] = params;
    const nonce = parseTransaction(raw).nonce ?? 0;
    if (nonce < c.included.length) return refuse("nonce too low");
    const there = pool.get(nonce);
    if (there) return refuse(there === raw ? "already known" : "replacement transaction underpriced");
    pool.set(nonce, raw);
    if (how === "lostAnswer") throw new TypeError("connection lost");
    return reply(keccak256(raw));
  });
  return c;
}

const ask = async (s: Sender, n: number) =>
  (await (
    await s.fetch(new Request("https://sender/", { method: "POST", body: JSON.stringify(tx(n)) }))
  ).json()) as SendResult;
const sentData = (raws: readonly Hex[]) => raws.map((r) => parseTransaction(r).data);

let now = 1_000_000;
beforeEach(() => {
  now = 1_000_000;
  vi.spyOn(Date, "now").mockImplementation(() => now);
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

it("gives payments that arrive together different numbers, and every one is included once", async () => {
  const c = chain();
  const s = new Sender(memory(), env);
  const results = await Promise.all(Array.from({ length: 25 }, (_, n) => ask(s, n)));
  c.mine();
  expect(c.included.map((r) => keccak256(r))).toEqual(results.map((r) => "txHash" in r && r.txHash));
  expect(sentData(c.included)).toEqual(Array.from({ length: 25 }, (_, n) => tx(n).data));
});

it("sends a lost transaction again, so the ones behind it aren't stuck", async () => {
  const c = chain();
  const state = memory();
  const s = new Sender(state, env);
  c.next = ["lostAll"];
  expect(await ask(s, 1)).toEqual({ failed: "unsure" });
  expect(await ask(s, 2)).toHaveProperty("txHash");
  c.mine();
  expect(c.included).toEqual([]);
  now += 5_000;
  // Even after a restart: what was sent is kept in storage, not in memory.
  await new Sender(state, env).alarm();
  c.mine();
  expect(sentData(c.included)).toEqual([tx(1).data, tx(2).data]);
  expect(state.alarms.length).toBeGreaterThan(0);
  const before = state.alarms.length;
  await s.alarm();
  expect(state.alarms).toHaveLength(before);
});

it("never says a payment wasn't sent when only the answer was lost, and never sends it twice", async () => {
  const c = chain();
  const s = new Sender(memory(), env);
  c.next = ["lostAnswer"];
  expect(await ask(s, 1)).toEqual({ failed: "unsure" });
  now += 5_000;
  await s.alarm();
  await ask(s, 2);
  c.mine();
  expect(sentData(c.included)).toEqual([tx(1).data, tx(2).data]);
});

it("frees the number when X Layer refuses, and says plainly that nothing was sent", async () => {
  const c = chain();
  const s = new Sender(memory(), env);
  c.next = [{ refuse: "insufficient funds for gas * price + value" }];
  expect(await ask(s, 1)).toEqual({ failed: "refused" });
  await ask(s, 2);
  c.mine();
  expect(sentData(c.included)).toEqual([tx(2).data]);
  c.next = [{ refuse: "some words nobody expected" }];
  expect(await ask(s, 3)).toEqual({ failed: "unsure" });
});

it("takes the next number when another one was used from the same wallet, and survives X Layer being down", async () => {
  const c = chain();
  const state = memory();
  const s = new Sender(state, env);
  c.next = [{ refuse: "nonce too low" }];
  expect(await ask(s, 1)).toHaveProperty("txHash");
  c.down = true;
  expect(await ask(s, 2)).toEqual({ failed: "refused" });
  const before = state.alarms.length;
  await s.alarm();
  expect(state.alarms.length).toBeGreaterThan(before);
  c.down = false;
  c.mine();
  expect(await ask(s, 3)).toHaveProperty("txHash");
});
