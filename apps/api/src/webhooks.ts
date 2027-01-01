/** Messages to a business's own server (technical.md §13.4): signed, and sent again until it answers. */

import { type Address, hmacSha256Hex, signWebhook, WEBHOOK_SIGNATURE_HEADER, websiteHost } from "@app/shared";
import type { Hex } from "viem";
import type { Env } from "./env";
import { Refused } from "./http";
import { signedIn } from "./signIn";

const DAY = 86_400_000;
/** Cloudflare's free plan allows 50 requests a run. The rest wait a minute. */
const MOST = 10;

/** Follows from the Worker's own secret, so a copy of the database can't forge a message. */
export const webhookSecret = async (root: string, account: Address, salt: string) =>
  `whsec_${await hmacSha256Hex(root, `${account}:${salt}`)}`;

/** Public websites only: no bare names, IP addresses, ports or passwords. */
export const isWebhookUrl = (url: string) => url.startsWith("https://") && !!websiteHost(url);

interface Due {
  id: string;
  address: Address;
  body: string;
  tries: number;
  created_at: number;
  webhook_url: string | null;
  webhook_salt: string;
}

/** Sends what is due. A message is tried for a day, less and less often. Answers how many were taken. */
export async function deliver(env: Env, now = Date.now()): Promise<number> {
  const root = env.WEBHOOK_SECRET;
  if (!root) return 0;
  const { results } = await env.DB.prepare(
    `SELECT e.id, e.address, e.body, e.tries, e.created_at, b.webhook_url, b.webhook_salt
     FROM webhook_event e JOIN business b ON b.address = e.address
     WHERE e.next_at <= ?1 ORDER BY e.next_at LIMIT ?2`,
  )
    .bind(now, MOST)
    .all<Due>();
  const taken = await Promise.all(
    results.map(async (d) => {
      const status = d.webhook_url ? await post(d.webhook_url, d, root, now) : 200;
      const ok = status >= 200 && status < 300;
      const wait = Math.min(60_000 * 2 ** d.tries, 6 * 3_600_000);
      const next = ok || now + wait > d.created_at + DAY ? null : now + wait;
      await env.DB.prepare("UPDATE webhook_event SET tries = tries + 1, next_at = ?2 WHERE id = ?1")
        .bind(d.id, next)
        .run();
      return ok;
    }),
  );
  return taken.filter(Boolean).length;
}

/** The status their server answered with, or 0 when it couldn't be reached. */
async function post(url: string, m: Pick<Due, "address" | "body" | "webhook_salt">, root: string, now: number) {
  const secret = await webhookSecret(root, m.address, m.webhook_salt);
  const t = Math.floor(now / 1_000); // r1-ok: a time
  return fetch(url, {
    method: "POST",
    headers: { "content-type": "application/json", [WEBHOOK_SIGNATURE_HEADER]: await signWebhook(secret, m.body, t) },
    body: m.body,
    // Following one would send a signed message somewhere the business didn't choose.
    redirect: "manual",
    signal: AbortSignal.timeout(8_000),
  }).then(
    (r) => r.status,
    () => 0,
  );
}

/** A message with no payment in it, so an owner can see that their server answers. */
export async function testWebhook(request: Request, env: Env): Promise<{ status: number }> {
  const address = await signedIn(request, env.DB);
  const row = await env.DB.prepare("SELECT webhook_url, webhook_salt FROM business WHERE address = ?1")
    .bind(address)
    .first<{ webhook_url: string | null; webhook_salt: Hex }>();
  if (!env.WEBHOOK_SECRET || !row?.webhook_url) throw new Refused("NOT_FOUND", "Set your server's address first.", 404);
  const now = Date.now();
  const createdAt = Math.floor(now / 1_000); // r1-ok: a time
  const body = JSON.stringify({ id: `evt_test_${crypto.randomUUID()}`, type: "test", createdAt, data: {} });
  return {
    status: await post(row.webhook_url, { address, body, webhook_salt: row.webhook_salt }, env.WEBHOOK_SECRET, now),
  };
}
