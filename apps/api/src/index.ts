/**
 * The relayer. It accepts a payment signed by a quantum-safe key, checks it would succeed, and submits it, paying the
 * network fee in OKB. It holds no customer money and cannot alter a payment: every field is covered by the signature,
 * which X Layer's own verifier checks. A payment it refuses can be submitted by anyone else.
 */

import {
  type Address,
  accountAddress,
  accountCode,
  CASH,
  type Conversion,
  canReceive,
  checkAddress,
  FACTORY_ADDRESS,
  feeDue,
  IMPLEMENTATION_ADDRESS,
  parseUnits,
  pouchFee,
  quantumAccountAbi,
  quantumAccountFactoryAbi,
  type Reference,
  RelayConversionSchema,
  RelayFinishSchema,
  RelayPaymentSchema,
  RelayRecoveryKeySchema,
  RelayRecoverySchema,
  RelaySaleSchema,
  STOCKS,
  stepAllowed,
  stepsFair,
  stocksIn,
  WAD,
  XLAYER_CHAIN_ID,
} from "@app/shared";
import * as v from "valibot";
import {
  type Abi,
  BaseError,
  ContractFunctionRevertedError,
  createPublicClient,
  defineChain,
  encodeFunctionData,
  type Hex,
  http,
  keccak256,
  multicall3Abi,
  parseAbi,
} from "viem";
import { type PrivateKeyAccount, privateKeyToAccount } from "viem/accounts";
import type { Env } from "./env";
import type { Outgoing, SendResult } from "./sender";

export { Sender } from "./sender";

const MAX_BODY = 20_000;
const MAX_GAS = 1_500_000n;
const ACCOUNT_ERRORS = quantumAccountAbi.filter((x) => x.type === "error");
const MULTICALL3 = "0xca11bde05977b3631167028862be2a173976ca11";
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
  if (!c.ok || !canReceive(c.address)) throw new Refused("NOT_READY", "Payments aren't switched on yet.", 503);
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
  if (name === "RecoveryNotReady") {
    return new Refused("NOT_READY", "The 3-day wait isn't over yet.", 409);
  }
  if (name === "NoPendingRecovery") return new Refused("NOT_FOUND", "There's no recovery under way for this account.");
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

/** R11: tokens, pools and Pouch's own contracts can't give money back. */
function checkRecipient(to: Address): void {
  if (!canReceive(to)) {
    throw new Refused("RECIPIENT_NOT_ALLOWED", "Money sent to that address would be lost, so Pouch won't send it.");
  }
}

interface Keys {
  signerHash: Hex;
  recoveryHash: Hex;
}

const derived = (k: Keys) => accountAddress(FACTORY_ADDRESS, IMPLEMENTATION_ADDRESS, k.signerHash, k.recoveryHash);

async function pay(request: Request, env: Env): Promise<Sent> {
  const { account, signerHash, recoveryHash, payment, publicKey, signature } = await body(RelayPaymentSchema, request);
  if (!TOKENS.has(payment.token)) throw new Refused("TOKEN_NOT_ALLOWED", "Pouch can't send that token.");
  checkRecipient(payment.to);
  checkFee(env, payment);
  const signed = [payment, publicKey, signature] as const;
  return deliver(env, account ?? derived({ signerHash, recoveryHash }), {
    first: viaFactory("createAndPay", [signerHash, recoveryHash, ...signed]),
    later: { functionName: "pay", args: signed },
  });
}

async function sell(request: Request, env: Env): Promise<Sent> {
  const { account, signerHash, recoveryHash, sale, publicKey, signature } = await body(RelaySaleSchema, request);
  const stock = STOCKS.find((s) => s.token === sale.stock);
  if (!stock || stock.pool !== sale.pool || CASH[stock.poolCash] !== sale.cash) {
    throw new Refused("TOKEN_NOT_ALLOWED", "Pouch can't sell that token.");
  }
  checkRecipient(sale.to);
  checkFee(env, sale);
  const signed = [sale, publicKey, signature] as const;
  return deliver(env, account ?? derived({ signerHash, recoveryHash }), {
    first: viaFactory("createAndSell", [signerHash, recoveryHash, ...signed]),
    later: { functionName: "sellAndPay", args: signed },
  });
}

const vaultAbi = parseAbi(["function convertToAssets(uint256 shares) view returns (uint256)"]);

/** The issuer's price and X Layer's own rate for every stock in the instruction. */
async function references(env: Env, c: Conversion): Promise<Map<Address, Reference>> {
  const reader = createPublicClient({
    chain: xlayer(env.RPC_URL),
    transport: http(env.RPC_URL, { timeout: 15_000 }),
  });
  const read = stocksIn(c).map(async (s): Promise<[Address, Reference]> => {
    const [share, multiplierWad] = await Promise.all([
      shareE8(s.ticker),
      reader
        .readContract({ address: s.token, abi: vaultAbi, functionName: "convertToAssets", args: [WAD] })
        .catch((e: unknown) => {
          throw reverted(e);
        }),
    ]);
    return [s.token, { shareE8: share, multiplierWad }];
  });
  return new Map(await Promise.all(read));
}

/** Swaps, payments from several sources, and spending plain xStocks. Every step is checked, the middle ones too. */
async function convert(request: Request, env: Env): Promise<Sent> {
  const {
    account: recovered,
    signerHash,
    recoveryHash,
    conversion: c,
    publicKey,
    signature,
  } = await body(RelayConversionSchema, request);
  const account = recovered ?? (derived({ signerHash, recoveryHash }).toLowerCase() as Address);
  if (!TOKENS.has(c.token) || !TOKENS.has(c.feeToken) || !c.steps.every(stepAllowed)) {
    throw new Refused("TOKEN_NOT_ALLOWED", "Pouch can't convert that token.");
  }
  checkRecipient(c.to);
  const due = feeDue(c, account);
  if (due === null || c.fee < due || c.feeTo !== feeTo(env)) {
    throw new Refused("FEE_TOO_LOW", "The fee on this payment has changed. Please confirm it again.");
  }
  if (!stepsFair(c, await references(env, c))) {
    throw new Refused("PRICE_MOVED", "The price moved while you were confirming. Nothing was sold. Please try again.");
  }
  const signed = [c, publicKey, signature] as const;
  return deliver(env, account, {
    first: viaFactory("createAndConvert", [signerHash, recoveryHash, ...signed]),
    later: { functionName: "convertAndPay", args: signed },
  });
}

async function startRecovery(request: Request, env: Env): Promise<Sent> {
  const b = await body(RelayRecoverySchema, request);
  const start = {
    functionName: "startRecovery",
    args: [b.newSignerHash, b.recoveryNonce, b.deadline, b.publicKey, b.signature],
  };
  const { signerHash, recoveryHash } = b;
  return deliver(env, b.account, {
    ...(signerHash ? { first: createThen(b.account, { signerHash, recoveryHash }, start) } : {}),
    later: start,
  });
}

/** Anyone may finish a recovery once its wait is over: the contract checks the time and uses the key already chosen. */
async function finishRecovery(request: Request, env: Env): Promise<Sent> {
  const { account } = await body(RelayFinishSchema, request);
  return deliver(env, account, { later: { functionName: "finishRecovery", args: [] } });
}

async function replaceRecoveryKey(request: Request, env: Env): Promise<Sent> {
  const b = await body(RelayRecoveryKeySchema, request);
  const account = b.account ?? derived(b);
  // The everyday key is kept: the new signer is the hash of the key that signed.
  const set = {
    functionName: "setKeys",
    args: [keccak256(b.publicKey), b.newRecoveryHash, b.nonce, b.deadline, b.publicKey, b.signature],
  };
  return deliver(env, account, { first: createThen(account, b, set), later: set });
}

interface Sent {
  txHash: string;
}
interface Call {
  functionName: string;
  args: readonly unknown[];
}
type Target = Call & { address: Address; abi: Abi };

// The account's errors reach us through the factory, so its ABI is needed to read them.
const viaFactory = (functionName: string, args: readonly unknown[]): Target => ({
  address: FACTORY_ADDRESS,
  abi: [...quantumAccountFactoryAbi, ...ACCOUNT_ERRORS] as Abi,
  functionName,
  args,
});

/** Creates the account and makes a call to it in one transaction; if either fails, neither happens. */
function createThen(account: Address, keys: Keys, next: Call): Target | undefined {
  if (derived(keys).toLowerCase() !== account) return undefined;
  const create = encodeFunctionData({
    abi: quantumAccountFactoryAbi,
    functionName: "createAccount",
    args: [keys.signerHash, keys.recoveryHash],
  });
  const then = encodeFunctionData({ abi: quantumAccountAbi as Abi, ...next });
  const calls = [
    { target: FACTORY_ADDRESS, allowFailure: false, callData: create },
    { target: account, allowFailure: false, callData: then },
  ];
  return { address: MULTICALL3, abi: multicall3Abi as Abi, functionName: "aggregate3", args: [calls] };
}

/** Submits `first` while the account doesn't exist yet, and `later` to the account itself afterwards. */
/** Every transaction goes through the one sender. If it can't answer, the payment may still have been sent. */
async function send(env: Env, tx: Outgoing): Promise<SendResult> {
  const sender = env.SENDER.get(env.SENDER.idFromName("relayer") as never);
  const request = new Request("https://sender/", { method: "POST", body: JSON.stringify(tx) });
  return sender.fetch(request).then(
    async (r) => (r.ok ? ((await r.json()) as SendResult) : { failed: "unsure" as const }),
    () => ({ failed: "unsure" as const }),
  );
}

async function deliver(env: Env, account: Address, calls: { first?: Target | undefined; later: Call }): Promise<Sent> {
  const chain = xlayer(env.RPC_URL);
  const transport = http(env.RPC_URL, { timeout: 15_000 });
  const reader = createPublicClient({ chain, transport });
  const relayer: PrivateKeyAccount = privateKeyToAccount(env.RELAYER_PRIVATE_KEY as `0x${string}`);
  try {
    const code = await reader.getCode({ address: account });
    // Never spend gas on a contract that only claims to be an account.
    const ours = code?.toLowerCase() === accountCode(IMPLEMENTATION_ADDRESS).toLowerCase();
    const target = ours
      ? { address: account, abi: quantumAccountAbi as Abi, ...calls.later }
      : code
        ? undefined
        : calls.first;
    if (!target) throw new Refused("NOT_FOUND", "That isn't a Pouch account, or it isn't on X Layer yet.", 404);
    const request = { ...target, account: relayer };
    // The simulation runs the real signature check, so nothing invalid costs us gas. It comes before the estimate
    // because only a call keeps the contract's reason when it refuses.
    await reader.simulateContract(request).catch((e: unknown) => {
      // Two calls in one keep only "call failed". Here that can only be the key change: creating the account can't fail.
      const bundled = target.address === MULTICALL3 && e instanceof BaseError;
      if (bundled && e.walk((x) => x instanceof ContractFunctionRevertedError)) {
        throw new Refused("SIGNATURE_INVALID", "X Layer refused this code or key. Nothing has changed.");
      }
      throw e;
    });
    const gas = await reader.estimateContractGas(request);
    if (gas > MAX_GAS) throw new Refused("TOO_COSTLY", "This payment costs too much to deliver.");
    // A node can take a transaction and lose its answer, so from here on "nothing moved" could be false (R20).
    const { address: to, abi, functionName, args } = target;
    const data = encodeFunctionData({ abi, functionName, args } as Parameters<typeof encodeFunctionData>[0]);
    const sent = await send(env, { to, data, gas: ((gas * 12n) / 10n).toString() });
    if ("txHash" in sent) return sent;
    if (sent.failed === "refused") {
      throw new Refused("NETWORK", "X Layer isn't taking payments right now. No money has moved.", 502);
    }
    throw new Refused("UNCONFIRMED", "We couldn't confirm that this was sent. Check Activity before you retry.", 502);
  } catch (e) {
    throw e instanceof Refused ? e : reverted(e);
  }
}

const POST: Record<string, (request: Request, env: Env) => Promise<Sent>> = {
  "/v1/relay/pay": pay,
  "/v1/relay/sell": sell,
  "/v1/relay/convert": convert,
  "/v1/relay/recovery/start": startRecovery,
  "/v1/relay/recovery/finish": finishRecovery,
  "/v1/relay/recovery/key": replaceRecoveryKey,
};

/**
 * The issuer's price for one share. Their API doesn't answer browsers, so it is passed on here. The wallet compares it
 * with the pool's own price, which it reads from X Layer itself, and won't sell when the two disagree.
 */
async function shareE8(ticker: string): Promise<bigint> {
  const down = () => new Refused("UNPRICED", "There's no price for this stock right now, so it can't be sold.", 502);
  const res = await fetch(`https://api.backed.fi/api/v2/public/assets/${ticker}/price-data`, {
    signal: AbortSignal.timeout(10_000),
  }).catch(() => {
    throw down();
  });
  // Read as text, never as a floating-point number (R1). Digits past the eighth are cut.
  const quote = /"quote"\s*:\s*(\d+(?:\.\d{1,8})?)/.exec(res.ok ? await res.text() : "")?.[1];
  const share = quote ? parseUnits(quote, 8) : 0n;
  if (share === 0n) throw down();
  return share;
}

async function price(ticker: string): Promise<{ shareE8: string }> {
  if (!STOCKS.some((s) => s.ticker === ticker)) throw new Refused("NOT_FOUND", "Nothing here.", 404);
  return { shareE8: (await shareE8(ticker)).toString() };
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
      const route = request.method === "POST" && Object.hasOwn(POST, pathname) ? POST[pathname] : undefined;
      if (route) {
        const key = request.headers.get("cf-connecting-ip") ?? "local";
        if (env.LIMITER && !(await env.LIMITER.limit({ key })).success) {
          throw new Refused("LIMIT_REACHED", "Too many payments at once. Try again in a minute.", 429);
        }
        return reply(await route(request, env));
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
