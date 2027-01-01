/** Businesses, their checkouts and their API keys (technical.md §13.2). */

import {
  type Address,
  accountCode,
  businessBelongs,
  businessId,
  type Checkout,
  CheckoutSchema,
  CreateCheckoutSchema,
  checkoutId,
  checkoutRequest,
  IMPLEMENTATION_ADDRESS,
  MAX_CHECKOUT_SECONDS,
  MIN_CHECKOUT_SECONDS,
  matchRequest,
  quantumAccountAbi,
  RequestPaidSchema,
  returnsTo,
  SetWebhookSchema,
  SignedBusinessSchema,
  singleUsePaymentId,
  toWire,
  verifierCall,
  verifierSaysYes,
} from "@app/shared";
import * as v from "valibot";
import { bytesToHex, type Hex, sha256 } from "viem";
import { batchedReader } from "./chain";
import type { Env } from "./env";
import { body, Refused } from "./http";
import type { Row } from "./indexer";
import { type Proof, provePaid } from "./paid";
import { signedIn } from "./signIn";
import { deliver, isWebhookUrl, webhookSecret } from "./webhooks";

const random = (): Hex => bytesToHex(crypto.getRandomValues(new Uint8Array(32)));
const KEY = /^pouch_live_[0-9a-f]{64}$/;
const NO_BUSINESS = () => new Refused("NO_BUSINESS", "Set up your business in Pouch first.", 409);
const NO_CHECKOUT = () => new Refused("NOT_FOUND", "This checkout doesn't exist, or it expired a while ago.", 404);

interface BusinessRow {
  address: Address;
  profile_id: Hex;
  key_end: string | null;
  webhook_url: string | null;
  signed: string;
}

/** The business a call is made for: by its API key from a server, or by its owner's session in the app. */
async function seller(request: Request, env: Env): Promise<BusinessRow> {
  const bearer = request.headers.get("authorization");
  const find = (where: string, value: string) =>
    env.DB.prepare(
      `SELECT b.address, b.profile_id, b.key_end, b.webhook_url, p.signed
       FROM business b JOIN business_profile p ON p.id = b.profile_id WHERE ${where} = ?1`,
    )
      .bind(value)
      .first<BusinessRow>();
  if (bearer === null) {
    const row = await find("b.address", await signedIn(request, env.DB));
    if (!row) throw NO_BUSINESS();
    return row;
  }
  const key = bearer.replace(/^Bearer /, "");
  // The key is 256 random bits, so its plain hash can't be guessed back.
  const row = KEY.test(key) ? await find("b.key_hash", sha256(new TextEncoder().encode(key))) : null;
  if (!row) throw new Refused("UNAUTHORIZED", "This API key isn't valid. Make a new one in Pouch.", 401);
  return row;
}

export async function getBusiness(request: Request, env: Env) {
  const webhooks = !!env.WEBHOOK_SECRET;
  const row = await seller(request, env).catch((e) => {
    if (e instanceof Refused && e.code === "NO_BUSINESS") return null;
    throw e;
  });
  return {
    seller: row && JSON.parse(row.signed),
    keyEnd: row?.key_end ?? null,
    webhookUrl: row?.webhook_url ?? null,
    webhooks,
  };
}

/** Keeps a profile its account signed. A later one replaces it, and checkouts made with the old one still work. */
export async function saveBusiness(request: Request, env: Env) {
  const signed = await body(SignedBusinessSchema, request);
  const { account } = signed.business;
  if ((await signedIn(request, env.DB)) !== account) {
    throw new Refused("UNAUTHORIZED", "Please sign in again.", 401);
  }
  const id = businessId(signed.business);
  const reader = batchedReader(env.RPC_URL);
  const [code, answer] = await Promise.all([
    reader.getCode({ address: account }),
    reader.call(verifierCall(signed.publicKey, id, signed.signature)),
  ]).catch(() => {
    throw new Refused("NETWORK", "X Layer couldn't be reached. Nothing was saved.", 502);
  });
  const signerHash =
    code === accountCode(IMPLEMENTATION_ADDRESS)
      ? await reader.readContract({ address: account, abi: quantumAccountAbi, functionName: "signerHash" })
      : null;
  if (!businessBelongs(signed, signerHash) || !verifierSaysYes(answer.data)) {
    throw new Refused("SIGNATURE_INVALID", "This isn't signed by the account it pays.");
  }
  await env.DB.batch([
    env.DB.prepare("INSERT OR IGNORE INTO business_profile (id, address, signed) VALUES (?1, ?2, ?3)").bind(
      id,
      account,
      toWire(signed),
    ),
    env.DB.prepare(
      `INSERT INTO business (address, profile_id) VALUES (?1, ?2)
       ON CONFLICT (address) DO UPDATE SET profile_id = excluded.profile_id`,
    ).bind(account, id),
  ]);
  return { ok: true };
}

/** Shown once. The key before it stops working at once. It makes and reads checkouts, and nothing else. */
export async function newKey(request: Request, env: Env) {
  const account = await signedIn(request, env.DB);
  const key = `pouch_live_${random().slice(2)}`;
  const { results } = await env.DB.prepare(
    "UPDATE business SET key_hash = ?1, key_end = ?2 WHERE address = ?3 RETURNING address",
  )
    .bind(sha256(new TextEncoder().encode(key)), key.slice(-4), account)
    .all();
  if (!results.length) throw NO_BUSINESS();
  return { key };
}

/** Sets where messages go, with a new signing secret that is shown once. An empty address turns them off. */
export async function setWebhook(request: Request, env: Env) {
  const { url } = await body(SetWebhookSchema, request);
  const account = await signedIn(request, env.DB);
  if (!env.WEBHOOK_SECRET) throw new Refused("NOT_READY", "Messages to your server aren't switched on yet.", 503);
  if (url && !isWebhookUrl(url)) throw new Refused("BAD_REQUEST", "Use a public https:// address.");
  const salt = random();
  const { results } = await env.DB.prepare(
    "UPDATE business SET webhook_url = ?1, webhook_salt = ?2 WHERE address = ?3 RETURNING address",
  )
    .bind(url || null, salt, account)
    .all();
  if (!results.length) throw NO_BUSINESS();
  return { secret: url ? await webhookSecret(env.WEBHOOK_SECRET, account, salt) : null };
}

const nowSec = () => BigInt(Math.floor(Date.now() / 1_000)); // r1-ok: a time, not money
const linkTo = (env: Env, id: Hex) => `${env.APP_ORIGIN}/checkout/${id}`;

export async function createCheckout(request: Request, env: Env) {
  const row = await seller(request, env);
  if (env.SELLERS && !(await env.SELLERS.limit({ key: row.address })).success) {
    throw new Refused("LIMIT_REACHED", "Too many checkouts at once. Try again in a minute.", 429);
  }
  const { salt, ...asked } = await body(CreateCheckoutSchema, request);
  const { business } = v.parse(SignedBusinessSchema, JSON.parse(row.signed));
  const now = nowSec();
  if (asked.expiry < now + MIN_CHECKOUT_SECONDS || asked.expiry > now + MAX_CHECKOUT_SECONDS) {
    throw new Refused("BAD_REQUEST", "A checkout can stay open from 1 minute to 24 hours.");
  }
  if (asked.returnUrl && !returnsTo(asked.returnUrl, business.website)) {
    throw new Refused("BAD_REQUEST", "The return address must be on the website in your business profile.");
  }
  const checkout: Checkout = { business: row.profile_id, ...asked, salt: salt ?? random() };
  const id = checkoutId(checkout);
  await env.DB.prepare(
    `INSERT OR IGNORE INTO checkout (id, address, payment_id, terms, profile_id, created_at, expires_at)
     VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7)`,
  )
    .bind(
      id,
      row.address,
      singleUsePaymentId(id),
      toWire(checkout),
      row.profile_id,
      Date.now(),
      Number(checkout.expiry) * 1_000, // r1-ok: a time
    )
    .run();
  return { id, url: linkTo(env, id), checkout: JSON.parse(toWire(checkout)), business: JSON.parse(toWire(business)) };
}

interface CheckoutRow {
  id: Hex;
  address: Address;
  terms: string;
  signed: string;
  tx_hash: Hex | null;
  payer: Address | null;
  token: Address | null;
  raw_amount: string | null;
}

async function find(env: Env, id: Hex): Promise<CheckoutRow> {
  const row = await env.DB.prepare(
    `SELECT c.id, c.address, c.terms, p.signed, c.tx_hash, c.payer, c.token, c.raw_amount
     FROM checkout c JOIN business_profile p ON p.id = c.profile_id WHERE c.id = ?1`,
  )
    .bind(id)
    .first<CheckoutRow>();
  if (!row) throw NO_CHECKOUT();
  return row;
}
const shown = (r: CheckoutRow) => ({
  checkout: JSON.parse(r.terms),
  seller: JSON.parse(r.signed),
  payment: r.tx_hash && { txHash: r.tx_hash, payer: r.payer, token: r.token, amount: r.raw_amount },
});

/** Public, like a request: whoever has the link. The payer's device checks all of it. */
export const readCheckout = async (id: Hex, env: Env) => shown(await find(env, id));

export async function listCheckouts(request: Request, env: Env) {
  const { address } = await seller(request, env);
  const { results } = await env.DB.prepare(
    "SELECT id, terms, tx_hash, paid_at FROM checkout WHERE address = ?1 ORDER BY created_at DESC LIMIT 50",
  )
    .bind(address)
    .all<{ id: Hex; terms: string; tx_hash: Hex | null; paid_at: number | null }>();
  return {
    checkouts: results.map((r) => {
      const { usdMicros, order, expiry } = JSON.parse(r.terms);
      return { id: r.id, usdMicros, order, expiry, txHash: r.tx_hash, paidAtMs: r.paid_at };
    }),
  };
}

/** The payer's app says it paid. X Layer is asked, and the business hears at once instead of at the next minute. */
export async function checkoutPaid(id: Hex, request: Request, env: Env) {
  const { txHash } = await body(RequestPaidSchema, request);
  const row = await find(env, id);
  if (!row.tx_hash) {
    const proof = await provePaid(env, txHash, id, asked(row));
    if (await settle(env, id, proof)) await deliver(env);
  }
  return readCheckout(id, env);
}
const asked = (r: Pick<CheckoutRow, "terms" | "address">) =>
  checkoutRequest(v.parse(CheckoutSchema, JSON.parse(r.terms)), r.address);

/** Marks it paid and leaves one message for the business, both or neither. False when it was paid already. */
async function settle(env: Env, id: Hex, p: Proof, now = Date.now()): Promise<boolean> {
  const row = await find(env, id);
  if (row.tx_hash) return false;
  const c = v.parse(CheckoutSchema, JSON.parse(row.terms));
  const event = {
    id: `evt_${id.slice(2)}`,
    type: "payment.settled",
    createdAt: Math.floor(now / 1_000), // r1-ok: a time
    data: {
      checkoutId: id,
      order: c.order,
      usdMicros: c.usdMicros.toString(),
      paymentId: singleUsePaymentId(id),
      txHash: p.txHash,
      payer: p.payer,
      recipient: row.address,
      deliveredToken: p.token,
      deliveredRaw: p.amount,
    },
  };
  await env.DB.batch([
    env.DB.prepare(
      `UPDATE checkout SET tx_hash = ?2, payer = ?3, token = ?4, raw_amount = ?5, paid_at = ?6
       WHERE id = ?1 AND tx_hash IS NULL`,
    ).bind(id, p.txHash, p.payer, p.token, p.amount, now),
    // Its ID follows from the checkout, so two runs at the same moment still leave one message.
    env.DB.prepare(
      `INSERT OR IGNORE INTO webhook_event (id, address, body, next_at, created_at)
       SELECT ?1, address, ?3, ?4, ?4 FROM business WHERE address = ?2 AND webhook_url IS NOT NULL`,
    ).bind(event.id, row.address, JSON.stringify(event), now),
  ]);
  return true;
}

/** Settles checkouts from what the indexer just read, for payers whose app closed before it could say so. */
export async function settleCheckouts(env: Env, rows: readonly Row[]): Promise<number> {
  const paid = rows.filter((r) => r.kind === "paid" && r.paymentId);
  if (!paid.length) return 0;
  const { results } = await env.DB.prepare(
    `SELECT id, address, terms, payment_id FROM checkout
     WHERE tx_hash IS NULL AND payment_id IN (SELECT value FROM json_each(?1))`,
  )
    .bind(JSON.stringify(paid.map((r) => r.paymentId)))
    .all<{ id: Hex; address: Address; terms: string; payment_id: Hex }>();
  let n = 0;
  for (const p of paid) {
    const { token, other: to, amount, paymentId, nonce } = p;
    const c = results.find((r) => r.payment_id === paymentId);
    if (!c || !token || !to || amount === undefined || !paymentId || nonce === undefined) continue;
    // The ID alone proves nothing: anyone can work it out and pay a cent with it.
    if (!matchRequest({ token, to, amount, paymentId, nonce }, c.id, asked(c), p.address)) continue;
    if (await settle(env, c.id, { txHash: p.txHash, payer: p.address, token, amount: amount.toString() })) n++;
  }
  return n;
}
