/** Taking payments as a business (technical.md §13.2). The server keeps the profile; only this account can sign it. */

import {
  type Address,
  type Business,
  BusinessSchema,
  type BusinessState,
  CheckoutListSchema,
  canPayRequest,
  checkoutId,
  checkoutIsGenuine,
  checkoutRequest,
  checkoutStatus,
  PouchApiError,
  type PqKey,
  type StoredCheckout,
  StoredCheckoutSchema,
  signBusiness,
  websiteHost,
} from "@app/shared";
import * as v from "valibot";
import { bytesToHex, type Hex } from "viem";
import { client, readKeys } from "./chain";
import { call } from "./relay";
import type { StoredAccount } from "./vault";

const refuse = (code: string, message: string): never => {
  throw new PouchApiError(code, message, 0);
};

/** Null when the person has to sign in first, or a different account is signed in. */
export async function loadBusiness(account: Address): Promise<BusinessState | null> {
  const b = await call(BusinessSchema, "/v1/business").catch((e: unknown) => {
    if (e instanceof PouchApiError && e.code === "UNAUTHORIZED") return null;
    throw e;
  });
  return b?.seller && b.seller.business.account !== account ? null : b;
}

export async function draftBusiness(account: Address, name: string, website: string): Promise<Business> {
  const host = websiteHost(website);
  if (host === null) return refuse("BAD_REQUEST", "Type a website like example.com, or leave it empty.");
  const { timestamp } = await client
    .getBlock()
    .catch(() => refuse("OFFLINE", "X Layer couldn't be reached. Try again."));
  return { account, name: name.trim(), website: host, issuedAt: timestamp };
}
export const saveBusiness = (account: StoredAccount, business: Business, key: PqKey) =>
  call(v.object({ ok: v.literal(true) }), "/v1/business", {
    business,
    recoveryHash: account.recoveryHash,
    publicKey: bytesToHex(key.publicKey),
    signature: signBusiness(key, business),
  });

export const newApiKey = async () => (await call(v.object({ key: v.string() }), "/v1/business/key", {})).key;
export const setWebhook = async (url: string) =>
  (await call(v.object({ secret: v.nullable(v.string()) }), "/v1/business/webhook", { url })).secret;
export const testWebhook = async () =>
  (await call(v.object({ status: v.number() }), "/v1/business/webhook/test", {})).status;

/** A checkout made at the counter, open for 15 minutes. */
export async function takePayment(usdMicros: bigint, order: string): Promise<Hex> {
  const { timestamp } = await client
    .getBlock()
    .catch(() => refuse("OFFLINE", "X Layer couldn't be reached. Try again."));
  const { id } = await call(v.object({ id: v.pipe(v.string(), v.regex(/^0x[0-9a-f]{64}$/)) }), "/v1/checkouts", {
    usdMicros,
    order,
    expiry: timestamp + 900n,
  });
  return id as Hex;
}
export const listCheckouts = async () => (await call(CheckoutListSchema, "/v1/checkouts")).checkouts;
export const checkoutLink = (id: Hex) => `${window.location.origin}/checkout/${id}`;

/** Whether a checkout made here was paid. The payer's own app checks far more (readCheckout). */
export const watchCheckout = (id: Hex) => call(StoredCheckoutSchema, `/v1/checkouts/${id}`);

/** Reads a checkout and proves it: it is the one the link names, and the account it pays signed the profile. */
export async function readCheckout(id: Hex): Promise<StoredCheckout> {
  const stored = await call(StoredCheckoutSchema, `/v1/checkouts/${id}`);
  const { account } = stored.seller.business;
  const keys = await readKeys(account).catch(() =>
    refuse("OFFLINE", "X Layer couldn't be reached, so this checkout couldn't be checked. Try again."),
  );
  if (!checkoutIsGenuine(id, stored, keys?.signerHash ?? null) || checkoutId(stored.checkout) !== id) {
    refuse("REQUEST_SIGNATURE_INVALID", "This checkout couldn't be verified, so Pouch won't pay it.");
  }
  if (!canPayRequest(checkoutRequest(stored.checkout, account))) {
    refuse("REQUEST_UNSUPPORTED", "This version of Pouch can't pay this checkout.");
  }
  return stored;
}

/** Just before signing: someone may have paid it already, or it ran out of time. */
export async function checkoutStillOpen(id: Hex): Promise<void> {
  const [stored, block] = await Promise.all([readCheckout(id), client.getBlock()]);
  const status = checkoutStatus(stored, block.timestamp);
  if (status === "paid") refuse("REQUEST_NOT_OPEN", "Someone has already paid this.");
  if (status !== "open") refuse("REQUEST_NOT_OPEN", "This checkout ran out of time. Go back and start again.");
}

/** Tells the server which payment settled it. The server checks X Layer itself, and finds it by itself if this fails. */
export async function reportCheckoutPaid(id: Hex, txHash: Hex): Promise<void> {
  for (let tries = 0; tries < 3; tries++) {
    try {
      await call(StoredCheckoutSchema, `/v1/checkouts/${id}/paid`, { txHash });
      return;
    } catch {
      await new Promise((r) => setTimeout(r, 3_000));
    }
  }
}
