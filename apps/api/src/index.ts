/**
 * The relayer. It accepts a payment signed by a quantum-safe key, checks it would succeed, and submits it, paying the
 * network fee in OKB. It holds no customer money and cannot alter a payment: every field is covered by the signature,
 * which X Layer's own verifier checks. A payment it refuses can be submitted by anyone else.
 */

import {
  type Address,
  accountAddress,
  accountCode,
  type Blocked,
  blockedNow,
  CASH,
  CancelRequestSchema,
  type Conversion,
  CreateRequestSchema,
  canReceive,
  checkAddress,
  FACTORY_ADDRESS,
  feeDue,
  IMPLEMENTATION_ADDRESS,
  isTrade,
  MAX_REQUEST_SECONDS,
  MULTICALL3,
  NOT_OFFERED,
  overLimit,
  parseUnits,
  pouchFee,
  quantumAccountAbi,
  quantumAccountFactoryAbi,
  RESTRICTED_COUNTRIES,
  type Reader,
  type Reference,
  RelayConversionSchema,
  RelayFinishSchema,
  RelayPaymentSchema,
  RelayRecoveryKeySchema,
  RelayRecoverySchema,
  RelaySaleSchema,
  RequestPaidSchema,
  requestBelongs,
  requestId,
  SignedRequestSchema,
  STOCKS,
  type StockConfig,
  stepAllowed,
  stepsFair,
  stockByToken,
  stocksIn,
  toWire,
  verifierCall,
  verifierSaysYes,
  WAD,
  worthUsdc,
} from "@app/shared";
import * as v from "valibot";
import {
  type Abi,
  BaseError,
  ContractFunctionRevertedError,
  createPublicClient,
  encodeFunctionData,
  type Hex,
  http,
  keccak256,
  multicall3Abi,
  parseAbi,
} from "viem";
import {
  checkoutPaid,
  createCheckout,
  getBusiness,
  listCheckouts,
  newKey,
  readCheckout,
  saveBusiness,
  settleCheckouts,
  setWebhook,
} from "./business";
import { batchedReader, xlayer } from "./chain";
import type { Env } from "./env";
import { history, payments } from "./history";
import { body, Refused } from "./http";
import { cleanUp, indexOnce, readCursor, settleRequests } from "./indexer";
import { readName, saveName } from "./names";
import { pushKey, pushOff, pushOn, sendNotices } from "./notices";
import { provePaid } from "./paid";
import { askBox, type Change, type Shown } from "./requests";
import type { Outgoing, SendResult } from "./sender";
import { signedIn, signIn, signInNonce, signOut } from "./signIn";
import { deliver as sendWebhooks, testWebhook } from "./webhooks";

export { RequestBox } from "./requests";
export { Sender } from "./sender";

const MAX_GAS = 1_500_000n;
/** A node that hangs is given up on after about 20 seconds, well before the wallet stops waiting for us. */
const PATIENCE = { timeout: 10_000, retryCount: 1 };
const ACCOUNT_ERRORS = quantumAccountAbi.filter((x) => x.type === "error");
const TOKENS = new Set<string>([...Object.values(CASH), ...STOCKS.flatMap((s) => [s.token, s.xStock])]);

const switchedOff = () => new Refused("NOT_READY", "Payments aren't switched on yet.", 503);
function feeTo(env: Env): Address {
  const c = checkAddress(env.FEE_TO);
  if (!c.ok || !canReceive(c.address) || !env.RELAYER_PRIVATE_KEY) throw switchedOff();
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

/** The limit while Pouch is new. The wallet checks it first; this holds for anyone who calls the relayer directly. */
function checkLimit(usdc: bigint | null): void {
  const over = usdc === null ? null : overLimit(usdc);
  if (over) throw new Refused(over.code, over.message);
}

/** L4: Cloudflare names the caller's country. It is compared and forgotten; the address itself is never read. */
function checkRegion(request: Request): void {
  if (RESTRICTED_COUNTRIES.has(request.headers.get("cf-ipcountry") ?? "")) {
    throw new Refused("REGION_NOT_SUPPORTED", NOT_OFFERED, 451);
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
  const { token, to } = payment;
  const stock = STOCKS.find((s) => s.token === token || s.xStock === token);
  // A stock can be sent even when nobody can price it (§8.2); then there is nothing to measure against the limit.
  checkLimit(worthUsdc(token, payment.amount, stock && (await reference(env, stock).catch(() => undefined))));
  const signed = [payment, publicKey, signature] as const;
  return deliver(env, account ?? derived({ signerHash, recoveryHash }), {
    first: viaFactory("createAndPay", [signerHash, recoveryHash, ...signed]),
    later: { functionName: "pay", args: signed },
    check: { tokens: [token], to, trades: false, into: [] },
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
  checkLimit(sale.amount);
  const signed = [sale, publicKey, signature] as const;
  return deliver(env, account ?? derived({ signerHash, recoveryHash }), {
    first: viaFactory("createAndSell", [signerHash, recoveryHash, ...signed]),
    later: { functionName: "sellAndPay", args: signed },
    check: { tokens: [sale.stock], to: sale.to, trades: true, into: [sale.cash] },
  });
}

const vaultAbi = parseAbi(["function convertToAssets(uint256 shares) view returns (uint256)"]);

/** The issuer's price and X Layer's own rate for every stock in the instruction. */
async function references(env: Env, c: Conversion): Promise<Map<Address, Reference>> {
  return new Map(
    await Promise.all(stocksIn(c).map(async (s): Promise<[Address, Reference]> => [s.token, await reference(env, s)])),
  );
}
async function reference(env: Env, s: StockConfig): Promise<Reference> {
  const reader = createPublicClient({
    chain: xlayer(env.RPC_URL),
    transport: http(env.RPC_URL, PATIENCE),
  });
  const [share, multiplierWad] = await Promise.all([
    shareE8(s.ticker),
    reader
      .readContract({ address: s.token, abi: vaultAbi, functionName: "convertToAssets", args: [WAD] })
      .catch((e: unknown) => {
        throw reverted(e);
      }),
  ]);
  return { shareE8: share, multiplierWad };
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
  const refs = await references(env, c);
  checkLimit(worthUsdc(c.token, c.amount, refs.get(stockByToken(c.token)?.token ?? c.token)));
  if (!stepsFair(c, refs)) {
    throw new Refused("PRICE_MOVED", "The price moved while you were confirming. Nothing was sold. Please try again.");
  }
  const signed = [c, publicKey, signature] as const;
  return deliver(env, account, {
    first: viaFactory("createAndConvert", [signerHash, recoveryHash, ...signed]),
    later: { functionName: "convertAndPay", args: signed },
    check: {
      tokens: c.steps.flatMap((s) => [s.tokenIn, s.tokenOut]),
      to: c.to,
      trades: c.steps.some(isTrade),
      into: c.steps.map((s) => s.tokenOut),
    },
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

const senderOf = (env: Env) => env.SENDER.get(env.SENDER.idFromName("relayer") as never);

/** Only the sender reads the key, so it is the one that knows the address. */
const relayerAddress = async (env: Env) =>
  ((await (await senderOf(env).fetch(new Request("https://sender/"))).json()) as { address: Address }).address;

/** Every transaction goes through the one sender. If it can't answer, the payment may still have been sent. */
async function send(env: Env, tx: Outgoing): Promise<SendResult> {
  const request = new Request("https://sender/", { method: "POST", body: JSON.stringify(tx) });
  return senderOf(env)
    .fetch(request)
    .then(
      async (r) => (r.ok ? ((await r.json()) as SendResult) : { failed: "unsure" as const }),
      () => ({ failed: "unsure" as const }),
    );
}

interface Delivery {
  first?: Target | undefined;
  later: Call;
  /** What moves, for the checks that are explained in words. Recovery moves nothing. */
  check?: { tokens: readonly Address[]; to: Address; trades: boolean; into: readonly Address[] };
}

/** Submits `first` while the account doesn't exist yet, and `later` to the account itself afterwards. */
async function deliver(env: Env, account: Address, calls: Delivery): Promise<Sent> {
  // Without its key the sender can't answer, and that would read as "this may have been sent".
  if (!env.RELAYER_PRIVATE_KEY) throw switchedOff();
  const chain = xlayer(env.RPC_URL);
  const transport = http(env.RPC_URL, PATIENCE);
  const reader = createPublicClient({ chain, transport });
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
    // Tried without the relayer's address: the contracts don't look at who delivers. Working that address out from its key
    // took most of the 10 ms a free request gets, and naming a key also made viem ask the node four needless questions.
    // The simulation runs the real signature check, so nothing invalid costs us gas. It comes before the estimate
    // because only a call keeps the contract's reason when it refuses.
    const stopped = calls.check ? blockedNow(reader as Reader, { from: account, ...calls.check }) : null;
    // A stock's pause also fails the simulation, without saying why, so the plain reason goes first.
    const known: Blocked | null | undefined = await Promise.resolve(stopped).catch(() => undefined);
    if (known) throw new Refused(known.code, known.message);
    await reader.simulateContract(target).catch((e: unknown) => {
      // Two calls in one keep only "call failed". Here that can only be the key change: creating the account can't fail.
      const bundled = target.address === MULTICALL3 && e instanceof BaseError;
      if (bundled && e.walk((x) => x instanceof ContractFunctionRevertedError)) {
        throw new Refused("SIGNATURE_INVALID", "X Layer refused this code or key. Nothing has changed.");
      }
      throw e;
    });
    // Unknown isn't the same as allowed: without the sanctions list's answer, nothing is sent.
    if (known === undefined) throw new Refused("NETWORK", "X Layer couldn't be reached. No money has moved.", 502);
    const { address: to, abi, functionName, args } = target;
    const data = encodeFunctionData({ abi, functionName, args } as Parameters<typeof encodeFunctionData>[0]);
    const gas = await reader.estimateGas({ to, data });
    if (gas > MAX_GAS) throw new Refused("TOO_COSTLY", "This payment costs too much to deliver.");
    // A node can take a transaction and lose its answer, so from here on "nothing moved" could be false (R20).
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

const POST: Record<string, (request: Request, env: Env) => Promise<unknown>> = {
  "/v1/sign-in/nonce": (_, env) => signInNonce(env),
  "/v1/sign-in": signIn,
  "/v1/sign-out": (request, env) => signOut(request, env, false),
  "/v1/sign-out/everywhere": (request, env) => signOut(request, env, true),
  "/v1/push": pushOn,
  "/v1/push/off": pushOff,
  "/v1/requests": createRequest,
  "/v1/business": saveBusiness,
  "/v1/business/key": newKey,
  "/v1/business/webhook": setWebhook,
  "/v1/business/webhook/test": testWebhook,
  "/v1/names": saveName,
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
  }).catch(() => null);
  // The time limit also covers the answer's text. Read as text, never as a floating-point number (R1). Digits past the
  // eighth are cut.
  const text = res?.ok ? await res.text().catch(() => "") : "";
  const quote = /"quote"\s*:\s*(\d+(?:\.\d{1,8})?)/.exec(text)?.[1];
  const share = quote ? parseUnits(quote, 8) : 0n;
  if (share === 0n) throw down();
  return share;
}

async function price(ticker: string): Promise<{ shareE8: string }> {
  if (!STOCKS.some((s) => s.ticker === ticker)) throw new Refused("NOT_FOUND", "Nothing here.", 404);
  return { shareE8: (await shareE8(ticker)).toString() };
}

/** About 100 payments' worth of network fees. Below it, someone has to top up the relayer. */
const LOW_OKB = 1_000_000_000_000_000n;
/** X Layer makes a block every second. */
const STUCK_SEC = 60n;
/** The indexer runs every minute, and catches up by itself after a short break. */
const INDEX_STUCK_MS = 15 * 60_000;

/** "off" until the contract's block is set. History being late never stops a payment. */
async function indexState(env: Env): Promise<"off" | "running" | "behind"> {
  if (!env.INDEX_FROM) return "off";
  const c = await readCursor(env.DB).catch(() => null);
  return c && Date.now() - c.updated_at < INDEX_STUCK_MS && c.safe_block - c.last_block < 1_000 ? "running" : "behind";
}

/** For a watcher that asks every hour (.github/workflows/health.yml). It says "low", never how much. */
async function health(env: Env) {
  const reader = createPublicClient({
    chain: xlayer(env.RPC_URL),
    transport: http(env.RPC_URL, { timeout: 10_000 }),
  });
  const [balance, block, factory, index] = await Promise.all([
    relayerAddress(env).then((address) => reader.getBalance({ address })),
    reader.getBlock(),
    reader.getCode({ address: FACTORY_ADDRESS }),
    indexState(env),
  ]);
  const age = BigInt(Math.floor(Date.now() / 1_000)) - block.timestamp; // r1-ok: a time, not money
  const state = {
    relayer: balance >= LOW_OKB ? "enough" : "low",
    xlayer: age <= STUCK_SEC ? "running" : "behind",
    contract: factory ? "live" : "missing",
    index,
    feeTo: feeTo(env),
  };
  const ok =
    state.relayer === "enough" && state.xlayer === "running" && state.contract === "live" && index !== "behind";
  return { ok, ...state };
}

/*//////////////////////////////////////////////////////////////
                            REQUESTS
//////////////////////////////////////////////////////////////*/

const NOT_FOUND = () => new Refused("NOT_FOUND", "This request doesn't exist, or it expired a while ago.", 404);

async function box(env: Env, id: Hex, change?: Change): Promise<Shown> {
  const shown = await askBox(env, id, change);
  if (!shown) throw NOT_FOUND();
  return shown;
}

/** Keeps a signed request. The payer's own app checks it again, so nobody has to trust this server about it. */
async function createRequest(request: Request, env: Env) {
  const { cancelHash, ...signed } = await body(CreateRequestSchema, request);
  const { recipient, expiry } = signed.request;
  const now = BigInt(Math.floor(Date.now() / 1_000)); // r1-ok: a time, not money
  if (expiry <= now || expiry > now + MAX_REQUEST_SECONDS) {
    throw new Refused("BAD_REQUEST", "A request can stay open for a month at most.");
  }
  const reader = createPublicClient({ chain: xlayer(env.RPC_URL), transport: http(env.RPC_URL, { timeout: 10_000 }) });
  const id = requestId(signed.request);
  const [code, answer] = await Promise.all([
    reader.getCode({ address: recipient }),
    // X Layer's own verifier, so this costs the server almost no work.
    reader.call(verifierCall(signed.publicKey, id, signed.signature)),
  ]).catch(() => {
    throw new Refused("NETWORK", "X Layer couldn't be reached. Nothing was created.", 502);
  });
  const signerHash =
    code === accountCode(IMPLEMENTATION_ADDRESS)
      ? await reader.readContract({ address: recipient, abi: quantumAccountAbi, functionName: "signerHash" })
      : null;
  if (!requestBelongs(id, signed, signerHash) || !verifierSaysYes(answer.data)) {
    throw new Refused("REQUEST_SIGNATURE_INVALID", "This request isn't signed by the account it pays.");
  }
  // Amounts are kept as decimal strings (R1).
  const kept = {
    signed: JSON.parse(toWire(signed)),
    cancelHash,
    expiry: Number(expiry), // r1-ok: a time
    cancelled: false,
    payments: [],
  };
  await box(env, id, { do: "create", kept });
  try {
    // Only so the indexer can settle it by itself. The request works without this.
    await env.DB.prepare(
      "INSERT OR IGNORE INTO payment_request (request_id, recipient, reusable, expires_at) VALUES (?1, ?2, ?3, ?4)",
    )
      .bind(id, recipient, signed.request.reusable ? 1 : 0, kept.expiry * 1_000)
      .run();
  } catch {
    // The payer's app still reports the payment.
  }
  return { requestId: id };
}

async function cancelRequest(id: Hex, request: Request, env: Env) {
  const { cancelKey } = await body(CancelRequestSchema, request);
  return box(env, id, { do: "cancel", cancelHash: keccak256(cancelKey) });
}

/** Marks a request paid, from X Layer's own record of the payment and nothing the caller says. */
async function requestPaid(id: Hex, request: Request, env: Env) {
  const { txHash } = await body(RequestPaidSchema, request);
  const { signed } = await box(env, id);
  const { request: r } = v.parse(SignedRequestSchema, signed);
  const { token: _, ...payment } = await provePaid(env, txHash, id, r);
  return box(env, id, { do: "paid", payment });
}

const ONE_PAYMENT = /^\/v1\/payments\/(0x[0-9a-f]{64})$/;
const ONE_REQUEST = /^\/v1\/requests\/(0x[0-9a-f]{64})(?:\/(cancel|paid))?$/;

const ONE_NAME = /^\/v1\/names\/([0-9a-zA-Z-]{3,42})$/;
const ONE_CHECKOUT = /^\/v1\/checkouts\/(0x[0-9a-f]{64})(\/paid)?$/;

const replies = (env: Env) => {
  const headers = {
    "access-control-allow-origin": env.APP_ORIGIN,
    "access-control-allow-credentials": "true",
    "access-control-allow-headers": "content-type",
    "access-control-allow-methods": "GET, POST",
    "cache-control": "no-store",
    vary: "origin",
  };
  return { headers, reply: (body: unknown, status = 200) => Response.json(body, { status, headers }) };
};

/** Runs one route and puts a refusal into words. */
async function answered(env: Env, request: Request, work: () => Promise<Response>): Promise<Response> {
  try {
    return await work();
  } catch (e) {
    const { reply } = replies(env);
    if (e instanceof Refused) return reply({ error: { code: e.code, message: e.message } }, e.status);
    // Whatever failed may have failed after a payment was sent, so this never says that nothing moved (R20).
    const moves = request.method === "POST" && new URL(request.url).pathname.startsWith("/v1/relay/");
    const message = moves
      ? "Something went wrong. Check Activity before retrying."
      : "Pouch can't answer right now. Try again in a few minutes.";
    return reply({ error: { code: "INTERNAL", message } }, 500);
  }
}

/** Everything the front doesn't answer by itself. */
async function answer(request: Request, env: Env): Promise<Response> {
  const { reply } = replies(env);
  const { pathname, searchParams } = new URL(request.url);
  if (request.method === "GET" && pathname === "/v1/health") {
    const state = await health(env).catch(() => ({ ok: false, xlayer: "unreachable" }));
    return reply(state, state.ok ? 200 : 503);
  }
  if (request.method === "GET" && pathname === "/v1/activity") {
    return reply(await history(env.DB, await signedIn(request, env.DB), searchParams.get("before")));
  }
  const payment = ONE_PAYMENT.exec(pathname)?.[1];
  if (request.method === "GET" && payment) return reply(await payments(env.DB, payment as Hex));
  const name = ONE_NAME.exec(pathname);
  if (name && request.method === "GET") return reply(await readName(name[1] as string, env));
  if (request.method === "GET" && pathname === "/v1/business") return reply(await getBusiness(request, env));
  if (request.method === "GET" && pathname === "/v1/checkouts") return reply(await listCheckouts(request, env));
  if (request.method === "POST" && pathname === CHECKOUTS) return reply(await createCheckout(request, env));
  const checkout = ONE_CHECKOUT.exec(pathname);
  if (checkout && request.method === "GET" && !checkout[2]) return reply(await readCheckout(checkout[1] as Hex, env));
  const one = ONE_REQUEST.exec(pathname);
  if (one && request.method === "GET" && !one[2]) return reply(await box(env, one[1] as Hex));
  const known = one?.[2] ? (one[2] === "cancel" ? cancelRequest : requestPaid) : undefined;
  const named = checkout?.[2]
    ? (r: Request, e: Env) => checkoutPaid(checkout[1] as Hex, r, e)
    : known && ((r: Request, e: Env) => known(one?.[1] as Hex, r, e));
  const route = request.method === "POST" && (named ?? (Object.hasOwn(POST, pathname) ? POST[pathname] : undefined));
  if (!route) throw new Refused("NOT_FOUND", "Nothing here.", 404);
  const { cookie, ...said } = (await route(request, env)) as { cookie?: string };
  const res = reply(said);
  if (cookie) res.headers.set("set-cookie", cookie);
  return res;
}

/** Must match wrangler.toml. */
const DAILY = "10 0 * * *";

/** Every minute the indexer, and once a day the clean-up. A run that fails is made up for by the next one. */
async function tick(cron: string, env: Env): Promise<void> {
  if (cron === DAILY) return void (await cleanUp(env.DB));
  try {
    if (!env.INDEX_FROM) return;
    const run = await indexOnce(env.DB, batchedReader(env.RPC_URL), BigInt(env.INDEX_FROM));
    if (!run) return;
    // None may stop another.
    await Promise.allSettled([settleRequests(env, run.rows), settleCheckouts(env, run.rows), sendNotices(env, run)]);
  } finally {
    await sendWebhooks(env);
  }
}

/*//////////////////////////////////////////////////////////////
                     WHERE THE WORK IS DONE
//////////////////////////////////////////////////////////////*/

/**
 * Cloudflare's free plan stops a Worker that computes for more than 10 ms, and a first payment after a quiet spell needs
 * about twice that. Cloudflare gives a Durable Object 30 seconds, without saying whether that holds on the free plan
 * (technical.md T11). So the Worker below only answers what is light and hands the rest to these two. They keep nothing. There is one of each, because a free account pays for how long its objects are awake.
 */
export class Desk {
  constructor(
    _: unknown,
    private readonly env: Env,
  ) {}
  fetch(request: Request): Promise<Response> {
    return answered(this.env, request, () => answer(request, this.env));
  }
}

/** Apart from Desk, so that nothing that arrives from the internet can reach it. */
export class Clock {
  constructor(
    _: unknown,
    private readonly env: Env,
  ) {}
  async fetch(request: Request): Promise<Response> {
    await tick(await request.text(), this.env);
    return new Response(null, { status: 204 });
  }
}

const the = (objects: Env["DESK"]) => objects.get(objects.idFromName("one") as never);

const PRICE = "/v1/relay/price/";
/** A business's own server calls this, so it has its own limit (business.ts). */
const CHECKOUTS = "/v1/checkouts";
const TRADES = new Set(["/v1/relay/sell", "/v1/relay/convert"]);

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const { headers, reply } = replies(env);
    if (request.method === "OPTIONS") return new Response(null, { status: 204, headers });
    return answered(env, request, async () => {
      const { pathname } = new URL(request.url);
      const get = request.method === "GET";
      if (get && pathname === "/v1/relay") return reply({ ok: true, feeTo: feeTo(env) });
      if (get && pathname.startsWith(PRICE)) return reply(await price(pathname.slice(PRICE.length)));
      if (get && pathname === "/v1/push") return reply(pushKey(env));
      if (!pathname.startsWith("/v1/")) throw new Refused("NOT_FOUND", "Nothing here.", 404);
      if (TRADES.has(pathname)) checkRegion(request);
      if (!get && pathname !== CHECKOUTS) {
        const key = request.headers.get("cf-connecting-ip") ?? "local";
        if (env.LIMITER && !(await env.LIMITER.limit({ key })).success) {
          throw new Refused("LIMIT_REACHED", "Too many tries at once. Try again in a minute.", 429);
        }
      }
      return the(env.DESK).fetch(request);
    });
  },

  /** If the run fails, so does this, and Cloudflare's log shows it. */
  async scheduled({ cron }: { cron: string }, env: Env): Promise<void> {
    await the(env.CLOCK).fetch(new Request("https://clock/", { method: "POST", body: cron }));
  },
};
