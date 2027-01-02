import {
  type Address,
  type Blocked,
  blockedNow,
  CASH,
  type CreateRequest,
  hashConversion,
  hashPayment,
  hashSale,
  hashSetKeys,
  hashStartRecovery,
  isTrade,
  keyHash,
  MIN_CONVERSION_USDC,
  MIN_SEND_USDC,
  NOT_OFFERED,
  overLimit,
  PouchApiError,
  type PqKey,
  type PushOn,
  pouchFee,
  quantumAccountAbi,
  RESTRICTED_COUNTRIES,
  type Reader,
  type RelayConversion,
  RelayInfoSchema,
  type RelayPayment,
  RelayPriceSchema,
  type RelayRecovery,
  type RelayRecoveryKey,
  RelayResultSchema,
  type RelaySale,
  type SignedBusiness,
  type SignedName,
  type SignInSchema,
  STOCKS,
  type StockConfig,
  sessionAt,
  signDigest,
  stockByToken,
  toWire,
  worthUsdc,
} from "@app/shared";
import * as v from "valibot";
import { bytesToHex, type Hex, parseEventLogs } from "viem";
import { API_URL, FEE_TO } from "./api";
import { type Asset, client, type KeyState, readKeys, readNonce, readRate } from "./chain";
import { inOrder, planPayment, planSwap, type Quote } from "./convert";
import { loadTerms } from "./device";
import { displayTicker } from "./display";
import { type Order, terms } from "./order";
import { signWithRecovery } from "./recoveryKey";
import { quoteSale, SaleRefused } from "./sale";
import type { StoredAccount } from "./vault";

/** How long to wait for Pouch's server. Delivering a payment takes it several questions to X Layer. */
const ANSWER_MS = 15_000;
const DELIVERY_MS = 60_000;

/** Answers after which an instruction may still have been sent. After any other, it was refused. */
const UNSURE = new Set(["UNCONFIRMED", "INTERNAL", "ALREADY_PAID"]);
export const maybeSent = (e: unknown) => e instanceof PouchApiError && UNSURE.has(e.code);

const unconfirmed = (path: string, status = 0) =>
  new PouchApiError(
    "UNCONFIRMED",
    path.includes("/recovery/")
      ? "We couldn't confirm that this went through. Wait a minute, then open this page again before you retry."
      : "We couldn't confirm that this was sent. Check Activity before you retry.",
    status,
  );

export async function call<S extends v.GenericSchema>(
  schema: S,
  path: string,
  body?:
    | RelayPayment
    | RelaySale
    | RelayConversion
    | RelayRecovery
    | RelayRecoveryKey
    | CreateRequest
    | { account: Address }
    | { cancelKey: Hex }
    | { txHash: Hex }
    | v.InferInput<typeof SignInSchema>
    | PushOn
    | { endpoint: string }
    | SignedBusiness
    | SignedName
    | { url: string }
    | { usdMicros: bigint; order: string; expiry: bigint }
    | Record<string, never>,
): Promise<v.InferOutput<S>> {
  // Known before anything leaves this device, so here it is true that nothing was sent.
  if (typeof navigator !== "undefined" && navigator.onLine === false) {
    throw new PouchApiError("OFFLINE", "You're offline. Nothing has been sent.", 0);
  }
  const init = body ? { method: "POST", headers: { "content-type": "application/json" }, body: toWire(body) } : {};
  // Only these use the session cookie. Payments never carry it: their signature is all they need.
  const own = /^\/v1\/(sign-|push|business|checkouts$)/.test(path);
  // An instruction may have been delivered even though its answer was lost, late or unreadable.
  const moves = !!body && path.startsWith("/v1/relay");
  const unclear = (message: string, status = 0) =>
    moves ? unconfirmed(path, status) : new PouchApiError("OFFLINE", message, status);
  const signal = AbortSignal.timeout(moves ? DELIVERY_MS : ANSWER_MS);
  const res = await fetch(`${API_URL}${path}`, { ...init, signal, ...(own ? { credentials: "include" } : {}) }).catch(
    () => {
      throw unclear("Pouch couldn't be reached. Check your connection, then try again.");
    },
  );
  const json = (await res.json().catch(() => null)) as { error?: { code: string; message: string } } | null;
  if (!res.ok && json?.error) throw new PouchApiError(json.error.code, json.error.message, res.status);
  const read = v.safeParse(schema, json);
  // Something between us and Pouch's server answered instead of it, or the two are of different versions.
  if (!res.ok || !read.success) throw unclear("Pouch can't answer right now. Try again in a few minutes.", res.status);
  return read.output;
}

const TEN_MINUTES = 600n;

async function once(from: Address) {
  const [info, nonce, block] = await Promise.all([
    call(RelayInfoSchema, "/v1/relay"),
    readNonce(from),
    client.getBlock(),
  ]);
  if (!FEE_TO || info.feeTo.toLowerCase() !== FEE_TO) {
    throw new PouchApiError("FEE_ADDRESS", "Pouch's fee address didn't match this app, so nothing was signed.", 0);
  }
  const paymentId = bytesToHex(crypto.getRandomValues(new Uint8Array(32)));
  return { feeTo: info.feeTo, nonce, paymentId, deadline: block.timestamp + TEN_MINUTES };
}

const refuse = (b: Blocked | null) => {
  if (b) throw new PouchApiError(b.code, b.message, 0);
};

/** The issuer's list, pauses and outages, read just before the confirm sheet opens (technical.md §5.3). */
export async function checkOrder(from: Address, o: Order): Promise<void> {
  const steps = o.kind === "conversion" ? o.conversion.steps : [];
  const tokens =
    o.kind === "payment"
      ? [o.payment.token]
      : o.kind === "sale"
        ? [o.sale.stock]
        : steps.flatMap((s) => [s.tokenIn, s.tokenOut]);
  const trades = o.kind === "sale" || steps.some(isTrade);
  const into = o.kind === "sale" ? [o.sale.cash] : steps.map((s) => s.tokenOut);
  const found = await blockedNow(client as Reader, { tokens, from, to: terms(o).to, trades, into }).catch(() => {
    throw new PouchApiError("OFFLINE", "X Layer couldn't be checked, so nothing was signed. Try again.", 0);
  });
  refuse(found);
}

/**
 * Why this stock can't be traded now, or null. Stocks without a Chainlink feed (Tier 2, product.md §4.4) trade only
 * while the US market is open. The others also trade around it on weekdays, but not over a weekend or a US holiday until
 * those prices have been watched (technical.md §11.6, T1).
 */
export function waitsToTrade(s: Pick<StockConfig, "feed" | "ticker">, nowMs = Date.now()): string | null {
  const session = sessionAt(nowMs);
  const name = displayTicker(s.ticker);
  if (s.feed) return session.open ? null : `${name} can't be traded on weekends or US market holidays yet.`;
  const regular = session.open && session.kind === "regular";
  return regular ? null : `${name} can only be traded while the US market is open.`;
}
function checkTradable(tokens: readonly Address[]): void {
  if (RESTRICTED_COUNTRIES.has(loadTerms()?.country ?? "")) {
    throw new PouchApiError("REGION_NOT_SUPPORTED", NOT_OFFERED, 0);
  }
  for (const s of tokens.map(stockByToken)) {
    const waits = s && waitsToTrade(s);
    if (waits) throw new PouchApiError("UNPRICED", waits, 0);
  }
}

export async function preparePayment(from: Address, token: Address, to: Address, amount: bigint): Promise<Order> {
  const stock = STOCKS.find((s) => s.token === token || s.xStock === token);
  // A stock can be sent even when nobody can price it; then there is nothing to measure against the limit.
  const quote = stock && (await readQuotes([stock.token]).catch(() => undefined))?.get(stock.token);
  const usdc = worthUsdc(token, amount, quote);
  refuse(overLimit(usdc ?? 0n));
  if (usdc !== null && usdc < MIN_SEND_USDC) tooSmall("The smallest payment is $0.01.");
  return { kind: "payment", payment: { token, to, amount, fee: pouchFee(amount), ...(await once(from)) } };
}

const tooSmall = (message: string): never => {
  throw new PouchApiError("AMOUNT_TOO_SMALL", message, 0);
};
/** technical.md §9.5. Cash that only leaves as it is has no such minimum. */
function checkSaleSize(amount: bigint): void {
  if (amount < MIN_CONVERSION_USDC)
    tooSmall("The least you can sell stock for is $1.00. Pay less than that from dollars.");
}

/** Sells just enough of a wrapped stock for `to` to get exactly `amount` in cash. */
export async function prepareSale(
  from: Address,
  stock: Address,
  held: bigint,
  to: Address,
  amount: bigint,
): Promise<Order> {
  const s = stockByToken(stock);
  if (!s) throw new PouchApiError("TOKEN_NOT_ALLOWED", "Pouch can't sell that token.", 0);
  checkTradable([stock]);
  refuse(overLimit(amount));
  checkSaleSize(amount);
  const [{ shareE8 }, rate, rest] = await Promise.all([
    call(RelayPriceSchema, `/v1/relay/price/${s.ticker}`),
    readRate(s),
    once(from),
  ]);
  const fee = pouchFee(amount);
  try {
    const { maxSold, about } = quoteSale({ total: amount + fee, held, shareE8, ...rate });
    return {
      kind: "sale",
      sale: { stock: s.token, maxSold, pool: s.pool, cash: CASH[s.poolCash], to, amount, fee, ...rest },
      about,
    };
  } catch (e) {
    throw plain(e);
  }
}

const plain = (e: unknown) => (e instanceof SaleRefused ? new PouchApiError(e.code, e.message, 0) : e);

/** Both prices of each stock, now. A stock whose price can't be had is left out. */
async function readQuotes(stocks: readonly Address[]): Promise<Map<Address, Quote>> {
  const found = await Promise.all(
    [...new Set(stocks)].map(async (token): Promise<[Address, Quote][]> => {
      const s = stockByToken(token);
      if (!s) return [];
      const [{ shareE8 }, rate] = await Promise.all([
        call(RelayPriceSchema, `/v1/relay/price/${s.ticker}`).catch((e: unknown) => {
          if (e instanceof PouchApiError && e.code === "UNPRICED") return { shareE8: 0n };
          throw e;
        }),
        readRate(s),
      ]);
      return [[token, { shareE8, ...rate }]];
    }),
  );
  return new Map(found.flat());
}

const stocksOf = (sources: readonly Pick<Asset, "stock">[]) => sources.flatMap((a) => (a.stock ? [a.stock] : []));

/** Pays exactly `amount` of `cash`, raised from the holdings given: cash first, then the largest stocks. */
export async function prepareFromSeveral(
  from: Address,
  holdings: readonly Asset[],
  cash: Address,
  to: Address,
  amount: bigint,
): Promise<Order> {
  refuse(overLimit(amount));
  const stocks = stocksOf(holdings);
  // With several, one that can't be traded now is simply left out below. The country counts either way.
  if (stocks.length) checkTradable(holdings.length === 1 ? stocks : []);
  // One that can't be traded now is left out: the others may be enough.
  const sources = inOrder(holdings).filter((a) => {
    const s = a.stock && stockByToken(a.stock);
    return !s || !waitsToTrade(s);
  });
  const [quotes, rest] = await Promise.all([readQuotes(stocksOf(sources)), once(from)]);
  const fee = pouchFee(amount);
  try {
    const { steps, given } = planPayment({ sources, cash, total: amount + fee, quotes });
    // Enough of the right cash was there after all: nothing needs converting.
    if (!steps.length) return { kind: "payment", payment: { token: cash, to, amount, fee, ...rest } };
    checkSaleSize(amount);
    return {
      kind: "conversion",
      conversion: { steps, token: cash, to, amount, feeToken: cash, fee, ...rest },
      given,
    };
  } catch (e) {
    throw plain(e);
  }
}

/** Swaps exactly `raw` of one stock for as much of another as it buys. */
export async function prepareSwap(self: Address, from: Asset, raw: bigint, to: Address): Promise<Order> {
  checkTradable([...stocksOf([from]), to]);
  const [quotes, rest] = await Promise.all([readQuotes([...stocksOf([from]), to]), once(self)]);
  refuse(overLimit(worthUsdc(from.token, raw, from.stock ? quotes.get(from.stock) : undefined) ?? 0n));
  try {
    const { steps, given, about, least, feeToken, fee, costBps } = planSwap({ from, raw, to, quotes });
    return {
      kind: "conversion",
      conversion: { steps, token: to, to: self, amount: least, feeToken, fee, ...rest },
      given: [given],
      swap: { about, costBps },
    };
  } catch (e) {
    throw plain(e);
  }
}

function signedBy(account: StoredAccount, key: PqKey, digest: Hex) {
  const { address, signerHash, recoveryHash, recovered } = account;
  return {
    ...(recovered ? { account: address } : {}),
    signerHash,
    recoveryHash,
    publicKey: bytesToHex(key.publicKey),
    signature: signDigest(key, digest),
  };
}

export async function submitOrder(account: StoredAccount, order: Order, key: PqKey): Promise<Hex> {
  const { address } = account;
  const sign = (digest: Hex) => signedBy(account, key, digest);
  const { txHash } =
    order.kind === "sale"
      ? await call(RelayResultSchema, "/v1/relay/sell", { ...sign(hashSale(address, order.sale)), sale: order.sale })
      : order.kind === "conversion"
        ? await call(RelayResultSchema, "/v1/relay/convert", {
            ...sign(hashConversion(address, order.conversion)),
            conversion: order.conversion,
          })
        : await call(RelayResultSchema, "/v1/relay/pay", {
            ...sign(hashPayment(address, order.payment)),
            payment: order.payment,
          });
  return txHash;
}

/**
 * True only when the account itself says this payment was made (R22). Anyone may deliver a signed payment, so ours can
 * fail because another delivery came first: then the account's own record decides. If it can't be read, this throws,
 * because "not paid" would invite paying twice.
 */
export async function confirmPayment(account: Address, paymentId: Hex, txHash: Hex): Promise<boolean> {
  const receipt = await client.waitForTransactionReceipt({ hash: txHash, pollingInterval: 1_000, timeout: 60_000 });
  const paid = parseEventLogs({ abi: quantumAccountAbi, eventName: "Paid", logs: receipt.logs });
  if (paid.some((l) => l.address.toLowerCase() === account && l.args.paymentId === paymentId)) return true;
  // At the receipt's own block, so a node that is behind gives an error and not an old answer.
  const at = { address: account, blockNumber: receipt.blockNumber };
  if (!(await client.getCode(at))) return false;
  return client.readContract({ ...at, abi: quantumAccountAbi, functionName: "paid", args: [paymentId] });
}

/*//////////////////////////////////////////////////////////////
                            RECOVERY
//////////////////////////////////////////////////////////////*/

const deadline = async () => (await client.getBlock()).timestamp + TEN_MINUTES;

/** Waits for the transaction, then says what the account itself now holds. */
async function settled(account: Address, txHash: Hex): Promise<KeyState | null> {
  try {
    await client.waitForTransactionReceipt({ hash: txHash, pollingInterval: 1_000, timeout: 60_000 });
    return await readKeys(account);
  } catch {
    // It was sent, so this must never read as "nothing changed".
    throw unconfirmed("/recovery/");
  }
}

/** Starts the 3-day replacement, signed by the recovery key. Signing takes a few seconds. */
export async function startRecovery(next: StoredAccount, seed: Uint8Array, lostSignerHash: Hex | null) {
  const { address: account, signerHash: newSignerHash, recoveryHash } = next;
  const [keys, until] = await Promise.all([readKeys(account), deadline()]);
  const recoveryNonce = keys?.recoveryNonce ?? 0n;
  const signed = await signWithRecovery(
    seed,
    hashStartRecovery(account, { newSignerHash, recoveryNonce, deadline: until }),
  );
  const { txHash } = await call(RelayResultSchema, "/v1/relay/recovery/start", {
    account,
    ...(lostSignerHash ? { signerHash: lostSignerHash } : {}),
    recoveryHash,
    newSignerHash,
    recoveryNonce,
    deadline: until,
    ...signed,
  });
  return settled(account, txHash);
}

export async function finishRecovery(account: Address) {
  const { txHash } = await call(RelayResultSchema, "/v1/relay/recovery/finish", { account });
  return settled(account, txHash);
}

/** Read before the confirm press, because a passkey prompt must follow its press at once. */
export async function prepareRecoveryKey(account: Address) {
  const [nonce, until] = await Promise.all([readNonce(account), deadline()]);
  return { nonce, deadline: until };
}

/** Replaces the recovery key and stops any recovery under way. True once the account itself says so. */
export async function replaceRecoveryKey(
  account: StoredAccount,
  key: PqKey,
  newRecoveryHash: Hex,
  at: { nonce: bigint; deadline: bigint },
): Promise<boolean> {
  const digest = hashSetKeys(account.address, {
    signerHash: keyHash(key.publicKey),
    recoveryHash: newRecoveryHash,
    ...at,
  });
  const body = { ...signedBy(account, key, digest), newRecoveryHash, ...at };
  const { txHash } = await call(RelayResultSchema, "/v1/relay/recovery/key", body);
  const keys = await settled(account.address, txHash);
  return keys?.recoveryHash === newRecoveryHash && keys.recoveryReadyAt === 0n;
}
