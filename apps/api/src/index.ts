/**
 * The relayer. It accepts a payment signed by a quantum-safe key, checks it would succeed, and submits it, paying the
 * network fee in OKB. It holds no customer money and cannot alter a payment: every field is covered by the signature,
 * which X Layer's own verifier checks. A payment it refuses can be submitted by anyone else.
 */

import {
  type Address,
  accountAddress,
  CASH,
  checkAddress,
  FACTORY_ADDRESS,
  IMPLEMENTATION_ADDRESS,
  parseUnits,
  pouchFee,
  quantumAccountAbi,
  quantumAccountFactoryAbi,
  RelayPaymentSchema,
  RelaySaleSchema,
  STOCKS,
  XLAYER_CHAIN_ID,
} from "@app/shared";
import * as v from "valibot";
import {
  type Abi,
  BaseError,
  ContractFunctionRevertedError,
  createPublicClient,
  createWalletClient,
  defineChain,
  http,
} from "viem";
import { type PrivateKeyAccount, privateKeyToAccount } from "viem/accounts";
import type { Env } from "./env";

const MAX_BODY = 20_000;
const MAX_GAS = 1_500_000n;
const ACCOUNT_ERRORS = quantumAccountAbi.filter((x) => x.type === "error");
const TOKENS = new Set<string>([...Object.values(CASH), ...STOCKS.flatMap((s) => [s.token, s.xStock])]);

class Refused extends Error {
  constructor(
    readonly code: string,
    message: string,
    readonly status = 400,
  ) {
    super(message);
  }
}

const xlayer = (rpc: string) =>
  defineChain({
    id: XLAYER_CHAIN_ID,
    name: "X Layer",
    nativeCurrency: { name: "OKB", symbol: "OKB", decimals: 18 },
    rpcUrls: { default: { http: [rpc] } },
  });

function feeTo(env: Env): Address {
  const c = checkAddress(env.FEE_TO);
  if (!c.ok) throw new Refused("NOT_READY", "Payments aren't switched on yet.", 503);
  return c.address;
}

/** Why the chain refused, in the contract's own words, without leaking anything about our node. */
function reverted(e: unknown): Refused {
  const r = e instanceof BaseError ? e.walk((x) => x instanceof ContractFunctionRevertedError) : null;
  const name = r instanceof ContractFunctionRevertedError ? r.data?.errorName : undefined;
  if (name === "AlreadyPaid" || name === "WrongNonce") {
    return new Refused("ALREADY_PAID", "This payment has already gone through, or a newer one replaced it.", 409);
  }
  if (name === "Expired") return new Refused("QUOTE_EXPIRED", "This payment expired. Please confirm it again.");
  if (name === "BadSignature" || name === "WrongKey") {
    return new Refused("SIGNATURE_INVALID", "The signature on this payment doesn't match its account.");
  }
  if (name === "TooMuchStock" || name === "TooLittleCash") {
    return new Refused("PRICE_MOVED", "The price moved while you were confirming. Nothing was sold. Please try again.");
  }
  if (r) return new Refused("INSUFFICIENT_SPENDABLE", "This account can't make that payment. Check its balance.");
  return new Refused("NETWORK", "X Layer couldn't be reached. No money has moved.", 502);
}

async function body<S extends v.GenericSchema>(schema: S, request: Request): Promise<v.InferOutput<S>> {
  const text = await request.text();
  if (text.length > MAX_BODY) throw new Refused("TOO_LARGE", "That request is too large.", 413);
  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch {
    throw new Refused("BAD_REQUEST", "That request couldn't be read.");
  }
  const parsed = v.safeParse(schema, json);
  if (!parsed.success) throw new Refused("BAD_REQUEST", "That request couldn't be read.");
  return parsed.output;
}

function checkFee(env: Env, o: { amount: bigint; fee: bigint; feeTo: Address }): void {
  if (o.feeTo !== feeTo(env) || o.fee < pouchFee(o.amount)) {
    throw new Refused("FEE_TOO_LOW", "The fee on this payment has changed. Please confirm it again.");
  }
}

async function pay(request: Request, env: Env): Promise<{ txHash: string }> {
  const { signerHash, recoveryHash, payment, publicKey, signature } = await body(RelayPaymentSchema, request);
  if (!TOKENS.has(payment.token)) throw new Refused("TOKEN_NOT_ALLOWED", "Pouch can't send that token.");
  checkFee(env, payment);
  const signed = [payment, publicKey, signature] as const;
  return deliver(env, accountAddress(FACTORY_ADDRESS, IMPLEMENTATION_ADDRESS, signerHash, recoveryHash), {
    first: { functionName: "createAndPay", args: [signerHash, recoveryHash, ...signed] },
    later: { functionName: "pay", args: signed },
  });
}

async function sell(request: Request, env: Env): Promise<{ txHash: string }> {
  const { signerHash, recoveryHash, sale, publicKey, signature } = await body(RelaySaleSchema, request);
  const stock = STOCKS.find((s) => s.token === sale.stock);
  if (!stock || stock.pool !== sale.pool || CASH[stock.poolCash] !== sale.cash) {
    throw new Refused("TOKEN_NOT_ALLOWED", "Pouch can't sell that token.");
  }
  checkFee(env, sale);
  const signed = [sale, publicKey, signature] as const;
  return deliver(env, accountAddress(FACTORY_ADDRESS, IMPLEMENTATION_ADDRESS, signerHash, recoveryHash), {
    first: { functionName: "createAndSell", args: [signerHash, recoveryHash, ...signed] },
    later: { functionName: "sellAndPay", args: signed },
  });
}

interface Call {
  functionName: string;
  args: readonly unknown[];
}

/** Submits through the factory while the account doesn't exist yet, and to the account itself afterwards. */
async function deliver(env: Env, account: Address, calls: { first: Call; later: Call }): Promise<{ txHash: string }> {
  const chain = xlayer(env.RPC_URL);
  const transport = http(env.RPC_URL, { timeout: 15_000 });
  const reader = createPublicClient({ chain, transport });
  const relayer: PrivateKeyAccount = privateKeyToAccount(env.RELAYER_PRIVATE_KEY as `0x${string}`);
  try {
    const exists = await reader.getCode({ address: account });
    const target = exists
      ? { address: account, abi: quantumAccountAbi as Abi, ...calls.later }
      : // The account's errors reach us through the factory, so its ABI is needed to read them.
        { address: FACTORY_ADDRESS, abi: [...quantumAccountFactoryAbi, ...ACCOUNT_ERRORS] as Abi, ...calls.first };
    const request = { ...target, account: relayer };
    // The simulation runs the real signature check, so nothing invalid costs us gas. It comes before the estimate
    // because only a call keeps the contract's reason when it refuses.
    await reader.simulateContract(request);
    const gas = await reader.estimateContractGas(request);
    if (gas > MAX_GAS) throw new Refused("TOO_COSTLY", "This payment costs too much to deliver.");
    const wallet = createWalletClient({ chain, transport, account: relayer });
    return { txHash: await wallet.writeContract({ ...request, gas: (gas * 12n) / 10n }) };
  } catch (e) {
    throw e instanceof Refused ? e : reverted(e);
  }
}

/**
 * The issuer's price for one share. Their API doesn't answer browsers, so it is passed on here. The wallet compares it
 * with the pool's own price, which it reads from X Layer itself, and won't sell when the two disagree.
 */
async function price(ticker: string): Promise<{ shareE8: string }> {
  if (!STOCKS.some((s) => s.ticker === ticker)) throw new Refused("NOT_FOUND", "Nothing here.", 404);
  const down = () => new Refused("UNPRICED", "There's no price for this stock right now, so it can't be sold.", 502);
  const res = await fetch(`https://api.backed.fi/api/v2/public/assets/${ticker}/price-data`, {
    signal: AbortSignal.timeout(10_000),
  }).catch(() => {
    throw down();
  });
  // Read as text, never as a floating-point number (R1). Digits past the eighth are cut.
  const quote = /"quote"\s*:\s*(\d+(?:\.\d{1,8})?)/.exec(res.ok ? await res.text() : "")?.[1];
  const shareE8 = quote ? parseUnits(quote, 8) : 0n;
  if (shareE8 === 0n) throw down();
  return { shareE8: shareE8.toString() };
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const headers = {
      "access-control-allow-origin": env.APP_ORIGIN,
      "access-control-allow-headers": "content-type",
      "access-control-allow-methods": "GET, POST",
      "cache-control": "no-store",
      vary: "origin",
    };
    const reply = (body: unknown, status = 200) => Response.json(body, { status, headers });
    if (request.method === "OPTIONS") return new Response(null, { status: 204, headers });
    const { pathname } = new URL(request.url);
    try {
      if (request.method === "GET" && pathname === "/v1/relay") return reply({ ok: true, feeTo: feeTo(env) });
      if (request.method === "GET" && pathname.startsWith("/v1/relay/price/")) {
        return reply(await price(pathname.slice("/v1/relay/price/".length)));
      }
      if (request.method === "POST" && (pathname === "/v1/relay/pay" || pathname === "/v1/relay/sell")) {
        const key = request.headers.get("cf-connecting-ip") ?? "local";
        if (env.LIMITER && !(await env.LIMITER.limit({ key })).success) {
          throw new Refused("LIMIT_REACHED", "Too many payments at once. Try again in a minute.", 429);
        }
        return reply(await (pathname === "/v1/relay/pay" ? pay : sell)(request, env));
      }
      throw new Refused("NOT_FOUND", "Nothing here.", 404);
    } catch (e) {
      if (e instanceof Refused) return reply({ error: { code: e.code, message: e.message } }, e.status);
      return reply(
        { error: { code: "INTERNAL", message: "Something went wrong. Check Activity before retrying." } },
        500,
      );
    }
  },
};
