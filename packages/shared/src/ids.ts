/**
 * Payment identifiers (technical.md §11.5, R20; decision 3.3.1). An account pays each paymentId once.
 */

import { encodeAbiParameters, encodePacked, type Hex, keccak256, toHex } from "viem";

export type Bytes32 = Hex;

const REQUEST_TAG = "pouch.request";

/** A single-use request's paymentId: keccak256(abi.encode("pouch.request", requestId)). Anyone can compute it. */
export function singleUsePaymentId(requestId: Bytes32): Bytes32 {
  return keccak256(encodeAbiParameters([{ type: "string" }, { type: "bytes32" }], [REQUEST_TAG, requestId]));
}

/** A reusable request's paymentId for one payer's nth payment: abi.encode("pouch.request", requestId, payer, nonce). */
export function reusablePaymentId(requestId: Bytes32, payer: Hex, nonce: bigint): Bytes32 {
  return keccak256(
    encodeAbiParameters(
      [{ type: "string" }, { type: "bytes32" }, { type: "address" }, { type: "uint256" }],
      [REQUEST_TAG, requestId, payer, nonce],
    ),
  );
}

/** An ad-hoc payment's paymentId: 32 random bytes from the platform CSPRNG (never Math.random). */
export function randomPaymentId(): Bytes32 {
  const bytes = new Uint8Array(32);
  crypto.getRandomValues(bytes);
  return toHex(bytes);
}

/** A new request id: also 32 random bytes. */
export const randomRequestId = randomPaymentId;

/** The onchain memo: keccak256(abi.encodePacked(paymentId, utf8(invoiceRef))) (product.md §4.5). */
export function paymentMemo(paymentId: Bytes32, invoiceRef: string): Bytes32 {
  return keccak256(encodePacked(["bytes32", "string"], [paymentId, invoiceRef]));
}
