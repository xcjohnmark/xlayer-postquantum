/** What the relayer does when something it depends on fails (plan 16.2, technical.md R14, R20). */

import { accountCode, CASH, IMPLEMENTATION_ADDRESS, MULTICALL3, STOCKS, toWire } from "@app/shared";
import { afterEach, describe, expect, it, vi } from "vitest";
import { RequestBox, Sender } from "../src/index";
import { memory } from "./memory";
import { answerChecks } from "./multicall";
import { type Setup, serve } from "./server";

const FEE_TO = "0x0000000000000000000000000000000000fee501";
const TO = "0x0000000000000000000000000000000000540b01";
const env: Setup = {
  APP_ORIGIN: "https://app.example",
  RPC_URL: "https://rpc.example",
  FEE_TO,
  INDEX_FROM: "",
  // The database is down throughout: paying must not need it.
  DB: {
    prepare: () => {
      throw new Error("D1 is down: secret detail");
    },
    batch: () => Promise.reject(new Error("D1 is down")),
  },
  RELAYER_PRIVATE_KEY: `0x${"11".repeat(32)}`,
  REQUESTS: { idFromName: () => "", get: () => new RequestBox(memory()) },
  SENDER: { idFromName: () => "", get: () => new Sender(memory(), env) },
};
const stock = STOCKS[0] as (typeof STOCKS)[number];
const signed = {
  signerHash: `0x${"01".repeat(32)}`,
  recoveryHash: `0x${"02".repeat(32)}`,
  publicKey: `0x${"04".repeat(1952)}`,
  signature: `0x${"05".repeat(3309)}`,
};
const terms = { to: TO, amount: 1_000_000n, fee: 5_000n, feeTo: FEE_TO, paymentId: `0x${"03".repeat(32)}`, nonce: 0n };
const payment = (token: string = CASH.usdg) =>
  toWire({ ...signed, payment: { ...terms, token, deadline: 2_000_000_000n } });

const ask = async (path: string, body?: string) => {
  const res = await serve(
    new Request(`https://api.example/v1/${path}`, body ? { method: "POST", body } : {}),
    env as never,
  );
  return {
    status: res.status,
    body: (await res.json()) as { txHash?: string; error?: { code: string; message: string } },
  };
};

const STEPS = ["account", "checks", "trial", "estimate"] as const;
type Step = (typeof STEPS)[number];
const BREAKS: Record<string, () => Response> = {
  "no connection": () => {
    throw new TypeError("connection lost");
  },
  "an error page": () => new Response("<html>502</html>", { status: 502 }),
  nonsense: () => new Response("<html>hello</html>"),
  "a node's own error": () => Response.json({ jsonrpc: "2.0", id: 1, error: { code: -32000, message: "no state" } }),
};

/** X Layer in working order, apart from one step, and the issuer as given. Returns what was broadcast. */
function world(o: { broken?: Step; how?: () => Response; issuer?: () => Response | Promise<Response> }) {
  const sent: string[] = [];
  vi.stubGlobal("fetch", async (url: string | URL, init: { body: string }) => {
    if (String(url).includes("backed.fi")) return o.issuer?.() ?? new Response('{"quote":250}');
    const { id, method, params } = JSON.parse(init.body) as {
      id: number;
      method: string;
      params: [{ to: string; data: `0x${string}` }];
    };
    const reply = (result: unknown) => Response.json({ jsonrpc: "2.0", id, result });
    const fails = (s: Step) => o.broken === s && o.how;
    if (method === "eth_getCode")
      return fails("account") ? (o.how as () => Response)() : reply(accountCode(IMPLEMENTATION_ADDRESS));
    if (method === "eth_call" && params[0].to.toLowerCase() === MULTICALL3) {
      return fails("checks") ? (o.how as () => Response)() : reply(answerChecks(params[0].data));
    }
    if (method === "eth_call") return fails("trial") ? (o.how as () => Response)() : reply("0x");
    if (method === "eth_estimateGas") return fails("estimate") ? (o.how as () => Response)() : reply("0x30d40");
    if (method === "eth_getTransactionCount") return reply("0x0");
    if (method === "eth_getBlockByNumber") {
      return reply({ number: "0x1", baseFeePerGas: "0x1", timestamp: "0x1", transactions: [] });
    }
    if (method === "eth_sendRawTransaction") sent.push(method);
    return reply(`0x${"09".repeat(32)}`);
  });
  return sent;
}
afterEach(() => vi.unstubAllGlobals());

describe("X Layer", () => {
  it("takes a payment when everything but the database works", async () => {
    const sent = world({});
    expect((await ask("relay/pay", payment())).body.txHash).toMatch(/^0x[0-9a-f]{64}$/);
    expect(sent).toHaveLength(1);
  });

  for (const broken of STEPS) {
    it.each(Object.entries(BREAKS))(`sends nothing and says so when "${broken}" fails: %s`, async (_, how) => {
      const sent = world({ broken, how });
      const { status, body } = await ask("relay/pay", payment());
      expect({ status, ...body }).toEqual({
        status: 502,
        error: { code: "NETWORK", message: "X Layer couldn't be reached. No money has moved." },
      });
      expect(sent).toEqual([]);
    });
  }
});

describe("the issuer's price", () => {
  const ISSUER: Record<string, () => Response | Promise<Response>> = {
    "no connection": () => Promise.reject(new TypeError("connection lost")),
    "an error page": () => new Response("<html>503</html>", { status: 503 }),
    "no price": () => new Response('{"quote":null}'),
    "a price of zero": () => new Response('{"quote":0}'),
    "a negative price": () => new Response('{"quote":-250}'),
    "an answer that breaks off": () =>
      new Response(new ReadableStream({ start: (c) => c.error(new TypeError("connection lost")) })),
  };
  it.each(Object.entries(ISSUER))("is never made up: %s", async (_, issuer) => {
    world({ issuer });
    expect(await ask(`relay/price/${stock.ticker}`)).toMatchObject({
      status: 502,
      body: { error: { code: "UNPRICED" } },
    });
  });

  it("isn't needed to send the stock itself", async () => {
    const sent = world({ issuer: () => new Response("", { status: 503 }) });
    expect((await ask("relay/pay", payment(stock.token))).body.txHash).toBeDefined();
    expect(sent).toHaveLength(1);
  });
});

it("says plainly that it can't answer when the database is down, and keeps the reason to itself", async () => {
  world({});
  for (const path of ["names/amara", `payments/0x${"03".repeat(32)}`]) {
    const { status, body } = await ask(path);
    expect(status).toBe(500);
    expect(body.error?.message).toBe("Pouch can't answer right now. Try again in a few minutes.");
  }
});
