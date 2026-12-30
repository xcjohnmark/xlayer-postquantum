import {
  type Address,
  CASH,
  hashPayment,
  hashSale,
  hashSetKeys,
  hashStartRecovery,
  keyHash,
  type Payment,
  PouchApiError,
  type PqKey,
  pouchFee,
  quantumAccountAbi,
  RelayInfoSchema,
  type RelayPayment,
  RelayPriceSchema,
  type RelayRecovery,
  type RelayRecoveryKey,
  RelayResultSchema,
  type RelaySale,
  recoveryFromSeed,
  type Sale,
  signDigest,
  signRecoveryDigest,
  stockByToken,
  toWire,
} from "@app/shared";
import * as v from "valibot";
import { bytesToHex, type Hex, parseEventLogs } from "viem";
import { API_URL } from "./api";
import { client, type KeyState, readKeys, readNonce, readRate } from "./chain";
import { quoteSale, SaleRefused } from "./sale";
import type { StoredAccount } from "./vault";

async function call<S extends v.GenericSchema>(
  schema: S,
  path: string,
  body?: RelayPayment | RelaySale | RelayRecovery | RelayRecoveryKey | { account: Address },
): Promise<v.InferOutput<S>> {
  const init = body ? { method: "POST", headers: { "content-type": "application/json" }, body: toWire(body) } : {};
  const res = await fetch(`${API_URL}${path}`, init).catch(() => {
    throw new PouchApiError("OFFLINE", "Pouch couldn't be reached. Check your connection.", 0);
  });
  const json = (await res.json().catch(() => null)) as { error?: { code: string; message: string } } | null;
  if (!res.ok) {
    throw new PouchApiError(
      json?.error?.code ?? "INTERNAL",
      json?.error?.message ?? "Something went wrong.",
      res.status,
    );
  }
  return v.parse(schema, json);
}

const TEN_MINUTES = 600n;

/** What the person is about to sign, fixed before the confirm sheet opens so it shows exactly that. */
export type Order =
  | { kind: "payment"; payment: Payment }
  /** `about` is the stock the pool should take at its current price; `sale.maxSold` is the most it can. */
  | { kind: "sale"; sale: Sale; about: bigint };

/** The parts shared by both kinds: who gets paid what, and the fee. */
export const terms = (o: Order) => (o.kind === "sale" ? o.sale : o.payment);

async function once(from: Address) {
  const [info, nonce, block] = await Promise.all([
    call(RelayInfoSchema, "/v1/relay"),
    readNonce(from),
    client.getBlock(),
  ]);
  const paymentId = bytesToHex(crypto.getRandomValues(new Uint8Array(32)));
  return { feeTo: info.feeTo, nonce, paymentId, deadline: block.timestamp + TEN_MINUTES };
}

export async function preparePayment(from: Address, token: Address, to: Address, amount: bigint): Promise<Order> {
  return { kind: "payment", payment: { token, to, amount, fee: pouchFee(amount), ...(await once(from)) } };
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
    throw e instanceof SaleRefused ? new PouchApiError(e.code, e.message, 0) : e;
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
  const digest = order.kind === "sale" ? hashSale(address, order.sale) : hashPayment(address, order.payment);
  const signed = signedBy(account, key, digest);
  const { txHash } =
    order.kind === "sale"
      ? await call(RelayResultSchema, "/v1/relay/sell", { ...signed, sale: order.sale })
      : await call(RelayResultSchema, "/v1/relay/pay", { ...signed, payment: order.payment });
  return txHash;
}

/** True only when the account's own `Paid` event for this payment is onchain (R22). */
export async function confirmPayment(account: Address, paymentId: Hex, txHash: Hex): Promise<boolean> {
  const receipt = await client.waitForTransactionReceipt({ hash: txHash, pollingInterval: 1_000, timeout: 60_000 });
  const paid = parseEventLogs({ abi: quantumAccountAbi, eventName: "Paid", logs: receipt.logs });
  return paid.some((l) => l.address.toLowerCase() === account && l.args.paymentId === paymentId);
}

/*//////////////////////////////////////////////////////////////
                            RECOVERY
//////////////////////////////////////////////////////////////*/

const ONE_HOUR = 3_600n;
const deadline = async () => (await client.getBlock()).timestamp + ONE_HOUR;

/** Waits for the transaction, then says what the account itself now holds. */
async function settled(account: Address, txHash: Hex): Promise<KeyState | null> {
  await client.waitForTransactionReceipt({ hash: txHash, pollingInterval: 1_000, timeout: 60_000 });
  return readKeys(account);
}

/** Starts the 3-day replacement, signed by the recovery key. Signing takes a few seconds. */
export async function startRecovery(next: StoredAccount, seed: Uint8Array, lostSignerHash: Hex | null) {
  const { address: account, signerHash: newSignerHash, recoveryHash } = next;
  const [keys, until] = await Promise.all([readKeys(account), deadline()]);
  const recoveryNonce = keys?.recoveryNonce ?? 0n;
  const recovery = recoveryFromSeed(seed);
  const signature = signRecoveryDigest(
    recovery,
    hashStartRecovery(account, { newSignerHash, recoveryNonce, deadline: until }),
  );
  recovery.secretKey.fill(0);
  const { txHash } = await call(RelayResultSchema, "/v1/relay/recovery/start", {
    account,
    ...(lostSignerHash ? { signerHash: lostSignerHash } : {}),
    recoveryHash,
    newSignerHash,
    recoveryNonce,
    deadline: until,
    publicKey: bytesToHex(recovery.publicKey),
    signature,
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
