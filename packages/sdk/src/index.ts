/**
 * Pouch for a business's own server. It makes checkouts and reads what became of them. It holds no key that can move
 * money, and it checks every answer: the link it returns is the fingerprint of your account, the amount and the order,
 * so nobody, Pouch included, can make it pay someone else.
 */

import {
  type Business,
  businessId,
  checkAddress,
  checkoutId,
  parseUnits,
  type Checkout as Terms,
  verifyWebhook as verify,
  WEBHOOK_SIGNATURE_HEADER,
} from "@app/shared";

/** The name of the header a message is signed in. */
export const SIGNATURE_HEADER: string = WEBHOOK_SIGNATURE_HEADER;

type Hex = `0x${string}`;

export interface PouchOptions {
  /** From the Business screen in Pouch. Keep it on your server. */
  apiKey: string;
  /** Your Pouch address. Every checkout is checked against it before you get its link. */
  account: string;
  /** Only for testing. */
  baseUrl?: string;
  fetch?: typeof fetch;
}
export interface NewCheckout {
  /** Dollars as text, like "140.00". Up to 6 decimals. */
  amountUsd: string;
  /** Your order or invoice number. The customer sees it. */
  order: string;
  /** Where the customer can return to. It must be on the website in your business profile. */
  returnUrl?: string;
  /** From 60 to 86400. 900 (15 minutes) when left out. */
  expiresInSec?: number;
}
export interface Checkout {
  id: Hex;
  /** Send your customer here. */
  url: string;
  expiresAt: Date;
}
export interface CheckoutState {
  id: Hex;
  status: "open" | "paid" | "expired";
  order: string;
  amountUsd: string;
  /** Null until it is paid. `txHash` is the transaction on X Layer. */
  payment: { txHash: Hex; payer: Hex; token: Hex; amountRaw: string } | null;
}
export type WebhookEvent =
  | { id: string; type: "test"; createdAt: number; data: Record<string, never> }
  | {
      /** The same for every try, so you can skip one you have handled. */
      id: string;
      type: "payment.settled";
      createdAt: number;
      data: {
        checkoutId: Hex;
        order: string;
        /** Dollars with 6 decimals, as text: "140000000" is $140. */
        usdMicros: string;
        paymentId: Hex;
        txHash: Hex;
        payer: Hex;
        recipient: Hex;
        deliveredToken: Hex;
        deliveredRaw: string;
      };
    };

export class PouchError extends Error {
  constructor(
    readonly code: string,
    message: string,
    /** The HTTP status, or 0 when there was none. */
    readonly status = 0,
  ) {
    super(message);
    this.name = "PouchError";
  }
}

const bad = (message: string) => new PouchError("BAD_REQUEST", message);
const nowSec = () => Math.floor(Date.now() / 1_000); // r1-ok: a time
const dollars = (usdMicros: string) => {
  const s = usdMicros.padStart(7, "0");
  const cents = s.slice(-6).replace(/0{1,4}$/, "");
  return `${s.slice(0, -6)}.${cents}`;
};

export class Pouch {
  private readonly base: string;
  private readonly account: string;

  constructor(private readonly options: PouchOptions) {
    if (!/^pouch_live_[0-9a-f]{64}$/.test(options.apiKey)) throw bad("That isn't a Pouch API key.");
    const account = checkAddress(options.account ?? "");
    if (!account.ok) throw bad("`account` must be your Pouch address.");
    this.account = account.address;
    this.base = (options.baseUrl ?? "https://api.usepouch.xyz").replace(/\/+$/, "");
  }

  private async call(path: string, body?: string): Promise<unknown> {
    const send = this.options.fetch ?? fetch;
    const headers: Record<string, string> = { authorization: `Bearer ${this.options.apiKey}` };
    if (body) headers["content-type"] = "application/json";
    const attempt = () =>
      send(`${this.base}/v1${path}`, {
        ...(body ? { method: "POST", body } : {}),
        headers,
        signal: AbortSignal.timeout(15_000),
      });
    // Safe to repeat: the same terms are always the same checkout.
    const res = await attempt()
      .catch(attempt)
      .catch(() => {
        throw new PouchError("OFFLINE", "Pouch couldn't be reached.");
      });
    const json = (await res.json().catch(() => null)) as { error?: { code: string; message: string } } | null;
    if (res.ok) return json;
    throw new PouchError(json?.error?.code ?? "INTERNAL", json?.error?.message ?? `HTTP ${res.status}`, res.status);
  }

  /** Makes a checkout. Keep its ID with your order, and send the customer to its URL. */
  async createCheckout(c: NewCheckout): Promise<Checkout> {
    if (!/^\d{1,9}(\.\d{1,6})?$/.test(c.amountUsd)) throw bad('`amountUsd` must be text like "140.00".');
    const seconds = c.expiresInSec ?? 900;
    if (!Number.isInteger(seconds)) throw bad("`expiresInSec` must be a whole number.");
    const salt = crypto.getRandomValues(new Uint8Array(32));
    const terms = {
      usdMicros: parseUnits(c.amountUsd, 6),
      order: c.order.trim(),
      returnUrl: c.returnUrl ?? "",
      expiry: BigInt(nowSec() + seconds),
      salt: `0x${[...salt].map((b) => b.toString(16).padStart(2, "0")).join("")}` as Hex,
    };
    const body = JSON.stringify(terms, (_, x) => (typeof x === "bigint" ? x.toString() : x));
    const got = (await this.call("/checkouts", body)) as { id: Hex; business: Business };
    const business = { ...got.business, issuedAt: BigInt(got.business.issuedAt) };
    const id = checkoutId({ ...terms, business: businessId(business) } satisfies Terms);
    if (business.account.toLowerCase() !== this.account || id !== got.id) {
      throw new PouchError("MISMATCH", "Pouch's answer doesn't match your account and order, so don't use it.");
    }
    const site = this.base.replace("://api.", "://");
    return { id, url: `${site}/checkout/${id}`, expiresAt: new Date((nowSec() + seconds) * 1_000) };
  }

  async getCheckout(id: string): Promise<CheckoutState> {
    if (!/^0x[0-9a-f]{64}$/.test(id)) throw bad("That isn't a checkout ID.");
    const { checkout: c, payment: p } = (await this.call(`/checkouts/${id}`)) as {
      checkout: { usdMicros: string; order: string; expiry: string };
      payment: { txHash: Hex; payer: Hex; token: Hex; amount: string } | null;
    };
    return {
      id: id as Hex,
      status: p ? "paid" : BigInt(nowSec()) >= BigInt(c.expiry) ? "expired" : "open",
      order: c.order,
      amountUsd: dollars(c.usdMicros),
      payment: p && { txHash: p.txHash, payer: p.payer, token: p.token, amountRaw: p.amount },
    };
  }
}

/**
 * Reads a message from Pouch, and throws unless Pouch signed it in the last five minutes. `rawBody` must be the exact
 * text that arrived, not JSON that was read and written again.
 */
export async function verifyWebhook(
  secret: string,
  signature: string | null | undefined,
  rawBody: string,
): Promise<WebhookEvent> {
  const checked = await verify(secret, signature, rawBody, nowSec());
  if (!checked.ok) throw new PouchError(checked.reason, "This message wasn't signed by Pouch just now. Ignore it.");
  return JSON.parse(rawBody) as WebhookEvent;
}
