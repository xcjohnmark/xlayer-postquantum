/**
 * Asking for money (technical.md §12.4, decision 12.0). The person being paid signs the request with their account's
 * key. The link names the request by the fingerprint of everything in it, so neither someone who edits a link nor the
 * server that stores the request can change who is paid, how much, or what for.
 */

import * as v from "valibot";
import { type Hex, hashTypedData, keccak256, stringToBytes, toBytes, zeroHash } from "viem";
import { FACTORY_ADDRESS, IMPLEMENTATION_ADDRESS } from "./abi/quantumAccount";
import { accountAddress } from "./accountAddress";
import { type Address, CASH, XLAYER_CHAIN_ID } from "./addresses";
import { canReceive } from "./addressSafety";
import { MAX_ORDER_USDC } from "./checks";
import { reusablePaymentId, singleUsePaymentId } from "./ids";
import { keyHash, type PqKey, signDigest, verifyDigest } from "./quantum";
import { Addr, bytes, Raw } from "./relay";

export const AMOUNT = { fixedUsd: 0, fixedStock: 1, open: 2 } as const;
/** A request can be open for this long at most. */
export const MAX_REQUEST_SECONDS = 31n * 86_400n;
export const MAX_NOTE = 140;

export interface PaymentRequest {
  /** 32 random bytes, so two requests for the same thing differ. */
  salt: Hex;
  recipient: Address;
  amountType: number;
  /** Dollars with 6 decimals, when the amount is fixed in dollars. */
  usdMicros: bigint;
  /** Raw units of the one stock in `receiveTokens`, when the amount is fixed in stock. */
  rawAmount: bigint;
  /** The dollars accepted, or one stock. */
  receiveTokens: readonly Address[];
  /** The fingerprint of the note, which travels beside the request. */
  reference: Hex;
  /** Unix seconds. */
  expiry: bigint;
  reusable: boolean;
  acceptStockWhenClosed: boolean;
}

const types = {
  PaymentRequest: [
    { name: "salt", type: "bytes32" },
    { name: "recipient", type: "address" },
    { name: "amountType", type: "uint8" },
    { name: "usdMicros", type: "uint256" },
    { name: "rawAmount", type: "uint256" },
    { name: "receiveTokens", type: "address[]" },
    { name: "reference", type: "bytes32" },
    { name: "expiry", type: "uint64" },
    { name: "reusable", type: "bool" },
    { name: "acceptStockWhenClosed", type: "bool" },
  ],
} as const;

/**
 * The request's ID, and what its recipient signs. The domain's name differs from an account's own instructions, so a
 * signed request can never be used to move money.
 */
export const requestId = (r: PaymentRequest): Hex =>
  hashTypedData({
    domain: { name: "Pouch", version: "1", chainId: XLAYER_CHAIN_ID, verifyingContract: r.recipient },
    types,
    primaryType: "PaymentRequest",
    message: r,
  });

export const noteHash = (note: string): Hex => (note ? keccak256(stringToBytes(note)) : zeroHash);

const Seconds = v.pipe(
  Raw,
  v.check((n) => n < 2n ** 64n),
);
export const SignedRequestSchema = v.object({
  request: v.object({
    salt: bytes(32),
    recipient: Addr,
    amountType: v.picklist([0, 1, 2]),
    usdMicros: Raw,
    rawAmount: Raw,
    receiveTokens: v.pipe(v.array(Addr), v.maxLength(8)),
    reference: bytes(32),
    expiry: Seconds,
    reusable: v.boolean(),
    acceptStockWhenClosed: v.boolean(),
  }),
  note: v.pipe(v.string(), v.maxLength(MAX_NOTE)),
  /** With the key's own hash it gives the account's address, which proves the key before the account exists. */
  recoveryHash: bytes(32),
  publicKey: bytes(1952),
  signature: bytes(3309),
});
export type SignedRequest = v.InferOutput<typeof SignedRequestSchema>;

export const signRequest = (key: PqKey, r: PaymentRequest): Hex => signDigest(key, requestId(r));

/** The dollars a request made by this version of Pouch accepts. */
export const ANY_DOLLAR: readonly Address[] = [CASH.usdc, CASH.usdg, CASH.usdt0];

/** Whether a public key is the account's own: the one it holds now, or while it isn't on X Layer the one it's made of. */
export function keyBelongs(
  { publicKey, recoveryHash }: { publicKey: Hex; recoveryHash: Hex },
  account: Address,
  signerHash: Hex | null,
): boolean {
  const key = keyHash(toBytes(publicKey));
  return signerHash
    ? signerHash === key
    : accountAddress(FACTORY_ADDRESS, IMPLEMENTATION_ADDRESS, key, recoveryHash).toLowerCase() === account;
}

/**
 * Whether this is the request the link names, and its key is the account's own. `signerHash` is the key the account
 * holds now, or null while it isn't on X Layer yet. The signature is checked separately.
 */
export function requestBelongs(id: Hex, s: SignedRequest, signerHash: Hex | null): boolean {
  const { request: r, note } = s;
  if (requestId(r) !== id.toLowerCase() || noteHash(note) !== r.reference || !canReceive(r.recipient)) return false;
  return keyBelongs(s, r.recipient, signerHash);
}
/** The whole check, on this device: the request is the one named, and its recipient signed it. */
export const requestIsGenuine = (id: Hex, s: SignedRequest, signerHash: Hex | null): boolean =>
  requestBelongs(id, s, signerHash) && verifyDigest(s.publicKey, id, s.signature);

/** Whether this version of Pouch can pay it: dollars only, and within the launch limit. */
export const canPayRequest = (r: PaymentRequest): boolean =>
  r.receiveTokens.length > 0 &&
  r.receiveTokens.every((t) => ANY_DOLLAR.includes(t)) &&
  (r.amountType === AMOUNT.open ||
    (r.amountType === AMOUNT.fixedUsd && r.usdMicros > 0n && r.usdMicros <= MAX_ORDER_USDC));

/** The payment ID that ties a payment to its request. An account can pay each ID once, so a request once. */
export const requestPaymentId = (id: Hex, r: Pick<PaymentRequest, "reusable">, payer: Address, nonce: bigint): Hex =>
  r.reusable ? reusablePaymentId(id, payer.toLowerCase() as Address, nonce) : singleUsePaymentId(id);

export interface RequestPayment {
  token: Address;
  to: Address;
  amount: bigint;
  paymentId: Hex;
  nonce: bigint;
}

/** Whether an instruction pays exactly what the request asks for (R18). Checked just before signing, and by the server. */
export function matchRequest(p: RequestPayment, id: Hex, r: PaymentRequest, payer: Address): boolean {
  const amount =
    r.amountType === AMOUNT.open
      ? p.amount > 0n
      : p.amount === (r.amountType === AMOUNT.fixedUsd ? r.usdMicros : r.rawAmount) && p.amount > 0n;
  return (
    amount &&
    p.to.toLowerCase() === r.recipient &&
    r.receiveTokens.includes(p.token.toLowerCase() as Address) &&
    p.paymentId === requestPaymentId(id, r, payer, p.nonce)
  );
}

export const CreateRequestSchema = v.object({
  ...SignedRequestSchema.entries,
  /** The fingerprint of a secret kept by the device that made the request. Whoever has the secret can cancel it. */
  cancelHash: bytes(32),
});
export type CreateRequest = v.InferOutput<typeof CreateRequestSchema>;
export const CancelRequestSchema = v.object({ cancelKey: bytes(32) });
export const RequestPaidSchema = v.object({ txHash: bytes(32) });

/** What the server knows about a request. Anyone can check each payment on X Layer. */
export const StoredRequestSchema = v.object({
  signed: SignedRequestSchema,
  cancelled: v.boolean(),
  payments: v.array(v.object({ txHash: bytes(32), payer: Addr, amount: Raw })),
});
export type StoredRequest = v.InferOutput<typeof StoredRequestSchema>;

export type RequestStatus = "open" | "paid" | "expired" | "cancelled";
export function requestStatus(s: StoredRequest, now: bigint): RequestStatus {
  if (s.payments.length && !s.signed.request.reusable) return "paid";
  if (s.cancelled) return "cancelled";
  return now >= s.signed.request.expiry ? "expired" : "open";
}
