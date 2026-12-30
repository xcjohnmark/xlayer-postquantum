/**
 * What the wallet sends the relayer: a payment that is already signed. The relayer pays the network fee and can deliver
 * it or not; it can't change it. Amounts cross as decimal strings (R1).
 */

import * as v from "valibot";
import type { Address, Hex } from "viem";
import type { Payment, Sale } from "./quantum";

const Raw = v.pipe(
  v.string(),
  v.regex(/^\d{1,78}$/),
  v.transform((s: string) => BigInt(s)),
  v.check((n) => n < 2n ** 256n),
);
const Addr = v.pipe(
  v.string(),
  v.regex(/^0x[0-9a-fA-F]{40}$/),
  v.transform((s) => s.toLowerCase() as Address),
);
const bytes = (length: number) =>
  v.pipe(
    v.string(),
    v.regex(new RegExp(`^0x[0-9a-fA-F]{${length * 2}}$`)),
    v.transform((s) => s.toLowerCase() as Hex),
  );

const signed = {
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

interface Signed {
  signerHash: Hex;
  recoveryHash: Hex;
  publicKey: Hex;
  signature: Hex;
}
export type RelayPayment = Signed & { payment: Payment };
export type RelaySale = Signed & { sale: Sale };

export const RelayInfoSchema = v.object({ ok: v.literal(true), feeTo: Addr });
/** The issuer's latest price for one share, in USD with 8 decimals. */
export const RelayPriceSchema = v.object({ shareE8: Raw });
export const RelayResultSchema = v.object({ txHash: bytes(32) });
