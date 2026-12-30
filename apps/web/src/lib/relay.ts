import {
  type Address,
  CASH,
  hashPayment,
  hashSale,
  type Payment,
  PouchApiError,
  type PqKey,
  pouchFee,
  quantumAccountAbi,
  RelayInfoSchema,
  type RelayPayment,
  RelayPriceSchema,
  RelayResultSchema,
  type RelaySale,
  type Sale,
  signDigest,
  stockByToken,
  toWire,
} from "@app/shared";
import * as v from "valibot";
import { bytesToHex, type Hex, parseEventLogs } from "viem";
import { API_URL } from "./api";
import { client, readNonce, readRate } from "./chain";
import { quoteSale, SaleRefused } from "./sale";
import type { StoredAccount } from "./vault";

async function call<S extends v.GenericSchema>(
  schema: S,
  path: string,
  body?: RelayPayment | RelaySale,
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

export async function submitOrder(account: StoredAccount, order: Order, key: PqKey): Promise<Hex> {
  const { signerHash, recoveryHash, address } = account;
  const digest = order.kind === "sale" ? hashSale(address, order.sale) : hashPayment(address, order.payment);
  const signed = {
    signerHash,
    recoveryHash,
    publicKey: bytesToHex(key.publicKey),
    signature: signDigest(key, digest),
  };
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
