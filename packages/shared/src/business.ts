/**
 * Taking payments as a business (technical.md §13.2). The business signs its profile once, with its account's
 * post-quantum key. A checkout then names that profile, an exact amount and an order, and its link is the fingerprint
 * of all of it. So a website can make checkouts with a key that can't move money, and neither someone who edits a link
 * nor the server that stores the checkout can change who is paid, how much, or what for.
 */

import * as v from "valibot";
import { encodeAbiParameters, type Hex, hashTypedData, keccak256 } from "viem";
import { type Address, XLAYER_CHAIN_ID } from "./addresses";
import { canReceive } from "./addressSafety";
import { MAX_ORDER_USDC } from "./checks";
import { type PqKey, signDigest, verifyDigest } from "./quantum";
import { Addr, bytes, Raw } from "./relay";
import { AMOUNT, ANY_DOLLAR, keyBelongs, noteHash, type PaymentRequest } from "./request";

export const MAX_BUSINESS_NAME = 60;
export const MAX_ORDER_TEXT = 64;
/** A checkout is for someone who is paying now. */
export const MIN_CHECKOUT_SECONDS = 60n;
export const MAX_CHECKOUT_SECONDS = 86_400n;

export interface Business {
  account: Address;
  name: string;
  /** Its website's host, like "example.com", or "" when it has none. */
  website: string;
  /** Unix seconds. */
  issuedAt: bigint;
}

/** What the business signs. No account accepts it as an instruction, so it can never move money. */
export const businessId = (message: Business): Hex =>
  hashTypedData({
    domain: { name: "Pouch", version: "1", chainId: XLAYER_CHAIN_ID, verifyingContract: message.account },
    types: {
      Business: [
        { name: "account", type: "address" },
        { name: "name", type: "string" },
        { name: "website", type: "string" },
        { name: "issuedAt", type: "uint64" },
      ],
    },
    primaryType: "Business",
    message,
  });
export const signBusiness = (key: PqKey, b: Business): Hex => signDigest(key, businessId(b));

/** "example.com" from what someone typed ("https://www.example.com/about"), "" for nothing, null when it isn't a website. */
export function websiteHost(text: string): string | null {
  const typed = text.trim();
  if (!typed) return "";
  try {
    const u = new URL(/^[a-z]+:\/\//i.test(typed) ? typed : `https://${typed}`);
    return u.protocol === "https:" && !u.port && !u.username && /^([a-z0-9-]+\.)+[a-z][a-z0-9-]*$/.test(u.hostname)
      ? u.hostname.replace(/^www\./, "")
      : null;
  } catch {
    return null;
  }
}
/** Whether a customer may be sent to `url` afterwards: only to the website the business signed, or part of it. */
export function returnsTo(url: string, website: string): boolean {
  const host = url.startsWith("https://") ? websiteHost(url) : null;
  return !!host && !!website && (host === website || host.endsWith(`.${website}`));
}

const Seconds = v.pipe(
  Raw,
  v.check((n) => n < 2n ** 64n),
);
/** Written by people, shown to strangers: no invisible or line-breaking characters. */
const Words = (max: number) =>
  v.pipe(
    v.string(),
    v.trim(),
    v.minLength(1),
    v.maxLength(max),
    v.check((s) => !/[\p{C}\u2028\u2029]/u.test(s)),
  );
export const SignedBusinessSchema = v.object({
  business: v.object({
    account: Addr,
    name: Words(MAX_BUSINESS_NAME),
    website: v.pipe(
      v.string(),
      v.maxLength(100),
      v.check((s) => websiteHost(s) === s),
    ),
    issuedAt: Seconds,
  }),
  recoveryHash: bytes(32),
  publicKey: bytes(1952),
  signature: bytes(3309),
});
export type SignedBusiness = v.InferOutput<typeof SignedBusinessSchema>;

export interface Checkout {
  /** The fingerprint of the signed profile. */
  business: Hex;
  /** Dollars with 6 decimals. */
  usdMicros: bigint;
  /** The business's own order or invoice number. */
  order: string;
  /** Where the customer can go back to, or "". */
  returnUrl: string;
  /** Unix seconds. */
  expiry: bigint;
  /** 32 random bytes, so two checkouts for the same order differ. */
  salt: Hex;
}

const FIELDS = ["string", "bytes32", "uint256", "string", "string", "uint64", "bytes32"].map((type) => ({ type }));
export const checkoutId = (c: Checkout): Hex =>
  keccak256(
    encodeAbiParameters(FIELDS, [
      "pouch.checkout",
      c.business,
      c.usdMicros,
      c.order,
      c.returnUrl,
      c.expiry,
      c.salt,
    ] as never),
  );

const Usd = v.pipe(
  Raw,
  v.check((n) => n > 0n && n <= MAX_ORDER_USDC),
);
const terms = {
  usdMicros: Usd,
  order: Words(MAX_ORDER_TEXT),
  returnUrl: v.pipe(v.string(), v.maxLength(500)),
  expiry: Seconds,
};
export const CheckoutSchema = v.object({ business: bytes(32), ...terms, salt: bytes(32) });
/** What a website or a till sends. The same salt and terms sent twice are one checkout, so a retry is safe. */
export const CreateCheckoutSchema = v.object({
  ...terms,
  returnUrl: v.optional(terms.returnUrl, ""),
  salt: v.optional(bytes(32)),
});

export const StoredCheckoutSchema = v.object({
  checkout: CheckoutSchema,
  seller: SignedBusinessSchema,
  payment: v.nullable(v.object({ txHash: bytes(32), payer: Addr, token: Addr, amount: Raw })),
});
export type StoredCheckout = v.InferOutput<typeof StoredCheckoutSchema>;

/** Whether the profile's key is the account's own. The signature is checked separately. */
export const businessBelongs = (s: SignedBusiness, signerHash: Hex | null): boolean =>
  canReceive(s.business.account) && keyBelongs(s, s.business.account, signerHash);

/** The whole check, on the payer's device: this is the checkout the link names, and the business signed its profile. */
export function checkoutIsGenuine(id: Hex, s: Omit<StoredCheckout, "payment">, signerHash: Hex | null): boolean {
  const { checkout: c, seller } = s;
  return (
    checkoutId(c) === id.toLowerCase() &&
    businessId(seller.business) === c.business &&
    (c.returnUrl === "" || returnsTo(c.returnUrl, seller.business.website)) &&
    businessBelongs(seller, signerHash) &&
    verifyDigest(seller.publicKey, c.business, seller.signature)
  );
}

/** A checkout is paid exactly like a single-use request with the checkout's ID, so every check of one covers the other. */
export const checkoutRequest = (c: Checkout, account: Address): PaymentRequest => ({
  salt: c.salt,
  recipient: account,
  amountType: AMOUNT.fixedUsd,
  usdMicros: c.usdMicros,
  rawAmount: 0n,
  receiveTokens: ANY_DOLLAR,
  reference: noteHash(c.order),
  expiry: c.expiry,
  reusable: false,
  acceptStockWhenClosed: false,
});

export type CheckoutStatus = "open" | "paid" | "expired";
export const checkoutStatus = (s: Pick<StoredCheckout, "checkout" | "payment">, now: bigint): CheckoutStatus =>
  s.payment ? "paid" : now >= s.checkout.expiry ? "expired" : "open";

/** What the owner of an account sees about its business. Secrets are shown once, when they are made. */
export const BusinessSchema = v.object({
  seller: v.nullable(SignedBusinessSchema),
  /** The last characters of the API key, to tell keys apart. */
  keyEnd: v.nullable(v.string()),
  webhookUrl: v.nullable(v.string()),
  webhooks: v.boolean(),
});
export type BusinessState = v.InferOutput<typeof BusinessSchema>;
export const SetWebhookSchema = v.object({ url: v.pipe(v.string(), v.maxLength(500)) });
export const CheckoutListSchema = v.object({
  checkouts: v.array(
    v.object({
      id: bytes(32),
      usdMicros: Raw,
      order: v.string(),
      expiry: Raw,
      txHash: v.nullable(bytes(32)),
      paidAtMs: v.nullable(v.pipe(v.number(), v.integer())),
    }),
  ),
});
