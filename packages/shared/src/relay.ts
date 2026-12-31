/**
 * What the wallet sends the relayer: a payment that is already signed. The relayer pays the network fee and can deliver
 * it or not; it can't change it. Amounts cross as decimal strings (R1).
 */

import * as v from "valibot";
import type { Address, Hex } from "viem";
import { MAX_STEPS } from "./convert";
import type { Conversion, Payment, Sale } from "./quantum";

export const Raw = v.pipe(
  v.string(),
  v.regex(/^\d{1,78}$/),
  v.transform((s: string) => BigInt(s)),
  v.check((n) => n < 2n ** 256n),
);
export const Addr = v.pipe(
  v.string(),
  v.regex(/^0x[0-9a-fA-F]{40}$/),
  v.transform((s) => s.toLowerCase() as Address),
);
export const bytes = (length: number) =>
  v.pipe(
    v.string(),
    v.regex(new RegExp(`^0x[0-9a-fA-F]{${length * 2}}$`)),
    v.transform((s) => s.toLowerCase() as Hex),
  );

const signed = {
  /** Only for an account whose key was recovered: its address no longer follows from its keys. */
  account: v.optional(Addr),
  signerHash: bytes(32),
  recoveryHash: bytes(32),
  publicKey: bytes(1952),
  signature: bytes(3309),
};

export const RelayPaymentSchema = v.object({
  ...signed,
  payment: v.object({
    token: Addr,
    to: Addr,
    amount: Raw,
    fee: Raw,
    feeTo: Addr,
    paymentId: bytes(32),
    nonce: Raw,
    deadline: Raw,
  }),
});

export const RelaySaleSchema = v.object({
  ...signed,
  sale: v.object({
    stock: Addr,
    maxSold: Raw,
    pool: Addr,
    cash: Addr,
    to: Addr,
    amount: Raw,
    fee: Raw,
    feeTo: Addr,
    paymentId: bytes(32),
    nonce: Raw,
    deadline: Raw,
  }),
});

export const RelayConversionSchema = v.object({
  ...signed,
  conversion: v.object({
    steps: v.pipe(
      v.array(
        v.object({
          action: v.picklist([0, 1, 2, 3]),
          pool: Addr,
          tokenIn: Addr,
          tokenOut: Addr,
          amountIn: Raw,
          amountOut: Raw,
        }),
      ),
      v.minLength(1),
      v.maxLength(MAX_STEPS),
    ),
    token: Addr,
    to: Addr,
    amount: Raw,
    feeToken: Addr,
    fee: Raw,
    feeTo: Addr,
    paymentId: bytes(32),
    nonce: Raw,
    deadline: Raw,
  }),
});

/**
 * Starts replacing a lost everyday key. `signerHash` is the lost key's, needed only when the account has never paid and
 * so doesn't exist onchain yet.
 */
export const RelayRecoverySchema = v.object({
  account: Addr,
  signerHash: v.optional(bytes(32)),
  recoveryHash: bytes(32),
  newSignerHash: bytes(32),
  recoveryNonce: Raw,
  deadline: Raw,
  publicKey: bytes(32),
  signature: bytes(7856),
});
export const RelayFinishSchema = v.object({ account: Addr });
/** Swaps the recovery key for a new one, which also stops a recovery under way. The everyday key stays the same. */
export const RelayRecoveryKeySchema = v.object({
  ...signed,
  newRecoveryHash: bytes(32),
  nonce: Raw,
  deadline: Raw,
});

interface Signed {
  account?: Address;
  signerHash: Hex;
  recoveryHash: Hex;
  publicKey: Hex;
  signature: Hex;
}
export type RelayPayment = Signed & { payment: Payment };
export type RelaySale = Signed & { sale: Sale };
export type RelayConversion = Signed & { conversion: Conversion };
export interface RelayRecovery {
  account: Address;
  signerHash?: Hex;
  recoveryHash: Hex;
  newSignerHash: Hex;
  recoveryNonce: bigint;
  deadline: bigint;
  publicKey: Hex;
  signature: Hex;
}
export type RelayRecoveryKey = Signed & { newRecoveryHash: Hex; nonce: bigint; deadline: bigint };

export const RelayInfoSchema = v.object({ ok: v.literal(true), feeTo: Addr });
/** The issuer's latest price for one share, in USD with 8 decimals. */
export const RelayPriceSchema = v.object({ shareE8: Raw });
export const RelayResultSchema = v.object({ txHash: bytes(32) });
