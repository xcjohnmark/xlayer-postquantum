import { accountCode, CASH, IMPLEMENTATION_ADDRESS, quantumAccountAbi } from "@app/shared";
import { encodeAbiParameters, encodeEventTopics, type Hex } from "viem";
import { afterEach, describe, expect, it, vi } from "vitest";
import { confirmPayment, finishRecovery, prepareRecoveryKey } from "../src/lib/relay";

const me = "0x00000000000000000000000000000000000000aa";
const id: Hex = `0x${"07".repeat(32)}`;
const tx: Hex = `0x${"0a".repeat(32)}`;
const word = (n: bigint): Hex => encodeAbiParameters([{ type: "uint256" }], [n]);

/** A node with one receipt. `paid` is what the account answers; undefined means it can't be read. */
function node(o: { logs?: object[]; code?: Hex; paid?: boolean }) {
  const asked: { method: string; params: unknown[] }[] = [];
  vi.stubGlobal("fetch", async (_: unknown, init: { body: string }) => {
    const { id: n, method, params } = JSON.parse(init.body) as { id: number; method: string; params: unknown[] };
    asked.push({ method, params });
    const answers: Record<string, unknown> = {
      eth_blockNumber: "0x64",
      eth_getTransactionReceipt: {
        transactionHash: tx,
        blockNumber: "0x64",
        blockHash: tx,
        status: o.logs ? "0x1" : "0x0",
        logs: o.logs ?? [],
        type: "0x2",
      },
      eth_getCode: o.code ?? accountCode(IMPLEMENTATION_ADDRESS),
      eth_call: o.paid === undefined ? undefined : word(o.paid ? 1n : 0n),
      eth_getBlockByNumber: { number: "0x64", timestamp: "0x3e8", transactions: [] },
    };
    const result = answers[method];
    return Response.json(
      result === undefined
        ? { jsonrpc: "2.0", id: n, error: { code: -32000, message: "header not found" } }
        : { jsonrpc: "2.0", id: n, result },
    );
  });
  return asked;
}
afterEach(() => vi.unstubAllGlobals());

const event = (address: string) => ({
  address,
  topics: encodeEventTopics({
    abi: quantumAccountAbi,
    eventName: "Paid",
    args: { paymentId: id, token: CASH.usdc, to: me },
  }),
  data: encodeAbiParameters(
    [{ type: "uint256" }, { type: "uint256" }, { type: "address" }, { type: "uint256" }],
    [1n, 1n, me, 0n],
  ),
  blockNumber: "0x64",
  logIndex: "0x0",
  transactionHash: tx,
  transactionIndex: "0x0",
  blockHash: tx,
  removed: false,
});

describe("was it paid?", () => {
  it("yes when the account's own event says so, and another contract's event doesn't count", async () => {
    node({ logs: [event(me)] });
    expect(await confirmPayment(me, id, tx)).toBe(true);
    node({ logs: [event(CASH.usdc)], paid: false });
    expect(await confirmPayment(me, id, tx)).toBe(false);
  });

  it("yes when our delivery failed because someone else's came first", async () => {
    const asked = node({ paid: true });
    expect(await confirmPayment(me, id, tx)).toBe(true);
    expect(asked.find((a) => a.method === "eth_call")?.params[1]).toBe("0x64");
  });

  it("no when the account has no record of it, or was never made", async () => {
    node({ paid: false });
    expect(await confirmPayment(me, id, tx)).toBe(false);
    node({ code: "0x" });
    expect(await confirmPayment(me, id, tx)).toBe(false);
  });

  it("is never a plain no when the account can't be read: the screen then warns against paying again", async () => {
    node({});
    await expect(confirmPayment(me, id, tx)).rejects.toThrow();
  }, 30_000);
});

it("a key change is signed at most ten minutes ahead (R16)", async () => {
  node({ code: "0x" });
  expect(await prepareRecoveryKey(me)).toEqual({ nonce: 0n, deadline: 1_000n + 600n });
});

it("when an instruction gets no answer, it never says that nothing changed, because it may have been delivered (R20)", async () => {
  vi.stubGlobal("fetch", async () => {
    throw new TypeError("connection lost");
  });
  await expect(finishRecovery(me)).rejects.toThrow(/couldn.t confirm that this went through/);
});
