/** Asking for money, and paying what someone asked for (technical.md §12.4). Every request is checked on this device. */

import {
  type Address,
  AMOUNT,
  ANY_DOLLAR,
  type CreateRequest,
  canPayRequest,
  matchRequest,
  noteHash,
  overLimit,
  type PaymentRequest,
  PouchApiError,
  type PqKey,
  requestId,
  requestIsGenuine,
  requestPaymentId,
  requestStatus,
  type StoredRequest,
  StoredRequestSchema,
  signRequest,
} from "@app/shared";
import * as v from "valibot";
import { bytesToHex, type Hex, keccak256 } from "viem";
import { client, readKeys } from "./chain";
import { type Order, terms } from "./order";
import { call } from "./relay";
import type { StoredAccount } from "./vault";

const PREFIX = "pouch.request.";
const random = () => bytesToHex(crypto.getRandomValues(new Uint8Array(32)));

/** What this device keeps about a request it made: how to find it, and the secret that cancels it. */
export interface Mine {
  id: Hex;
  account: Address;
  cancelKey: Hex;
  note: string;
  /** Dollars with 6 decimals, or "" when the payer chooses. */
  usd: string;
  expiry: string;
  reusable: boolean;
}

export function myRequests(account: Address): Mine[] {
  const mine: Mine[] = [];
  for (const key of Object.keys(localStorage)) {
    if (!key.startsWith(PREFIX)) continue;
    try {
      const m = JSON.parse(localStorage.getItem(key) ?? "") as Mine;
      if (m.account === account) mine.push(m);
    } catch {
      // Not readable: it can still be paid, it just isn't listed.
    }
  }
  return mine.sort((a, b) => (BigInt(a.expiry) < BigInt(b.expiry) ? 1 : -1));
}
export const forgetRequest = (id: Hex) => localStorage.removeItem(PREFIX + id);

export const requestLink = (id: Hex) => `${window.location.origin}/pay/${id}`;

export interface Draft {
  /** Dollars with 6 decimals, or null when the payer chooses. */
  usd: bigint | null;
  note: string;
  days: bigint;
  reusable: boolean;
}

/** Everything except the signature, so the person confirms exactly what will be signed. */
export async function draftRequest(account: StoredAccount, d: Draft): Promise<PaymentRequest> {
  const blocked = overLimit(d.usd ?? 0n);
  if (blocked) throw new PouchApiError(blocked.code, blocked.message, 0);
  const { timestamp } = await client.getBlock().catch(() => {
    throw new PouchApiError("OFFLINE", "X Layer couldn't be reached. Try again in a moment.", 0);
  });
  return {
    salt: random(),
    recipient: account.address,
    amountType: d.usd === null ? AMOUNT.open : AMOUNT.fixedUsd,
    usdMicros: d.usd ?? 0n,
    rawAmount: 0n,
    receiveTokens: ANY_DOLLAR,
    reference: noteHash(d.note),
    expiry: timestamp + d.days * 86_400n,
    reusable: d.reusable,
    acceptStockWhenClosed: false,
  };
}

export async function createRequest(
  account: StoredAccount,
  request: PaymentRequest,
  note: string,
  key: PqKey,
): Promise<Mine> {
  const cancelKey = random();
  const id = requestId(request);
  const body = {
    request,
    note,
    recoveryHash: account.recoveryHash,
    publicKey: bytesToHex(key.publicKey),
    signature: signRequest(key, request),
    cancelHash: keccak256(cancelKey),
  } as CreateRequest;
  await call(v.object({ requestId: v.literal(id) }), "/v1/requests", body);
  const mine: Mine = {
    id,
    account: account.address,
    cancelKey,
    note,
    usd: request.amountType === AMOUNT.open ? "" : request.usdMicros.toString(),
    expiry: request.expiry.toString(),
    reusable: request.reusable,
  };
  try {
    localStorage.setItem(PREFIX + id, JSON.stringify(mine));
  } catch {
    // The link still works. It just can't be listed or cancelled from here.
  }
  return mine;
}

const refuse = (code: string, message: string): never => {
  throw new PouchApiError(code, message, 0);
};

/** Reads a request and proves it: it is the one the link names, and the account it pays signed it. */
export async function readRequest(id: Hex): Promise<StoredRequest> {
  const stored = await call(StoredRequestSchema, `/v1/requests/${id}`);
  const keys = await readKeys(stored.signed.request.recipient).catch(() =>
    refuse("OFFLINE", "X Layer couldn't be reached, so this request couldn't be checked. Try again."),
  );
  if (!requestIsGenuine(id, stored.signed, keys?.signerHash ?? null)) {
    refuse("REQUEST_SIGNATURE_INVALID", "This request couldn't be verified, so Pouch won't pay it.");
  }
  if (!canPayRequest(stored.signed.request)) {
    refuse("REQUEST_UNSUPPORTED", "This version of Pouch can't pay this kind of request.");
  }
  return stored;
}

export const cancelRequest = (m: Mine) =>
  call(StoredRequestSchema, `/v1/requests/${m.id}/cancel`, { cancelKey: m.cancelKey });

/** Ties an order to a request: the order gets the request's payment ID, and must then pay exactly what it asks. */
export function forRequest(order: Order, id: Hex, r: PaymentRequest, payer: Address): Order {
  const paymentId = requestPaymentId(id, r, payer, terms(order).nonce);
  const tied: Order =
    order.kind === "payment"
      ? { ...order, payment: { ...order.payment, paymentId } }
      : order.kind === "sale"
        ? { ...order, sale: { ...order.sale, paymentId } }
        : { ...order, conversion: { ...order.conversion, paymentId } };
  const token =
    tied.kind === "payment" ? tied.payment.token : tied.kind === "sale" ? tied.sale.cash : tied.conversion.token;
  if (!matchRequest({ ...terms(tied), token }, id, r, payer)) {
    refuse("REQUEST_MISMATCH", "This payment doesn't match the request, so nothing was signed.");
  }
  return tied;
}

/** Just before signing: someone else may have paid it, or the recipient cancelled it. */
export async function stillOpen(id: Hex): Promise<void> {
  const [stored, block] = await Promise.all([readRequest(id), client.getBlock()]);
  const status = requestStatus(stored, block.timestamp);
  if (status === "paid") refuse("REQUEST_NOT_OPEN", "Someone has already paid this request.");
  if (status !== "open") refuse("REQUEST_NOT_OPEN", "This request is no longer open. Ask for a new one.");
}

/** Tells the server which payment settled it. The server checks X Layer itself, and money never depends on this. */
export async function reportPaid(id: Hex, txHash: Hex): Promise<void> {
  for (let tries = 0; tries < 3; tries++) {
    try {
      await call(StoredRequestSchema, `/v1/requests/${id}/paid`, { txHash });
      return;
    } catch {
      await new Promise((r) => setTimeout(r, 3_000));
    }
  }
}
