/**
 * Notices on a person's own devices (technical.md §12.10). They say that something happened, never how much or with
 * whom, because a lock screen is public. The one that matters most: someone has started a recovery of the account.
 */

import { type Address, PushOffSchema, PushOnSchema } from "@app/shared";
import type { Database, Env } from "./env";
import { body, Refused } from "./http";
import type { Run } from "./indexer";
import { signedIn } from "./signIn";
import { isPushEndpoint, sendPush } from "./webpush";

const SECURITY = ["recovery-started", "recovery-stopped", "keys-changed"];
const OUTGOING = ["paid", "sent", "sold", "swapped", "bought"];
/** Devices for one account. The oldest gives way. */
const DEVICES = 10;
/** Cloudflare's free plan allows 50 requests a run, and reading X Layer needs some of them. The rest wait a minute. */
const MOST = 20;
/** Older news than this isn't worth a notice, for example after the server was down. */
const DAY = 86_400_000;

export const pushKey = (env: Env) => ({
  publicKey: env.VAPID_PUBLIC_KEY && env.VAPID_PRIVATE_KEY ? env.VAPID_PUBLIC_KEY : null,
});

export async function pushOn(request: Request, env: Env) {
  const p = await body(PushOnSchema, request);
  if ((await signedIn(request, env.DB)) !== p.account) throw new Refused("UNAUTHORIZED", "Please sign in again.", 401);
  if (!isPushEndpoint(p.endpoint)) throw new Refused("BAD_REQUEST", "This browser's notifications aren't supported.");
  const now = Date.now();
  await env.DB.batch([
    env.DB.prepare(
      `INSERT INTO push_subscription (endpoint, address, p256dh, auth, incoming, outgoing, created_at)
       VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7)
       ON CONFLICT (endpoint) DO UPDATE SET address = excluded.address, p256dh = excluded.p256dh, auth = excluded.auth,
         incoming = excluded.incoming, outgoing = excluded.outgoing`,
    ).bind(p.endpoint, p.account, p.p256dh, p.auth, p.incoming ? 1 : 0, p.outgoing ? 1 : 0, now),
    env.DB.prepare(
      `DELETE FROM push_subscription WHERE address = ?1 AND endpoint NOT IN
         (SELECT endpoint FROM push_subscription WHERE address = ?1 ORDER BY created_at DESC LIMIT ?2)`,
    ).bind(p.account, DEVICES),
  ]);
  return { ok: true };
}

export async function pushOff(request: Request, env: Env) {
  const { endpoint } = await body(PushOffSchema, request);
  await forget(env.DB, endpoint);
  return { ok: true };
}
const forget = (db: Database, endpoint: string) =>
  db.prepare("DELETE FROM push_subscription WHERE endpoint = ?1").bind(endpoint).run();

interface Due {
  id: string;
  kind: string;
  address: Address;
  endpoint: string;
  p256dh: string;
  auth: string;
}

/** Sends what the last run found, security first. What fails is tried again until its block is final, about 20 minutes. */
export async function sendNotices(env: Env, run: Run, now = Date.now()): Promise<number> {
  const { VAPID_PUBLIC_KEY: publicKey, VAPID_PRIVATE_KEY: privateKey } = env;
  if (!publicKey || !privateKey) return 0;
  const { results } = await env.DB.prepare(
    `SELECT a.id, a.kind, s.address, s.endpoint, s.p256dh, s.auth
     FROM activity a JOIN push_subscription s ON s.address = a.address
     WHERE a.block_number >= min(?1, ?6) AND a.pushed_at IS NULL AND a.block_time_ms >= s.created_at AND a.block_time_ms > ?5
       AND (a.kind IN (SELECT value FROM json_each(?2))
         OR (s.incoming = 1 AND a.kind = 'received')
         OR (s.outgoing = 1 AND a.kind IN (SELECT value FROM json_each(?3))))
     ORDER BY a.kind IN (SELECT value FROM json_each(?2)) DESC, a.block_number, a.id LIMIT ?4`,
  )
    .bind(Number(run.from), JSON.stringify(SECURITY), JSON.stringify(OUTGOING), MOST, now - DAY, Number(run.final)) // r1-ok: block numbers
    .all<Due>();
  const failed = new Set<string>();
  let sent = 0;
  await Promise.all(
    results.map(async (d) => {
      const status = await sendPush(
        d,
        { id: d.id, kind: d.kind },
        { publicKey, privateKey },
        {
          subject: env.APP_ORIGIN,
          nowSec: Math.floor(now / 1_000), // r1-ok: a time
          urgency: SECURITY.includes(d.kind) ? "high" : "normal",
        },
      ).catch(() => 0);
      if (status >= 200 && status < 300) sent++;
      // The browser dropped it, or the person cleared the site's data.
      else if (status === 404 || status === 410) await forget(env.DB, d.endpoint);
      else if (status === 0 || status === 429 || status >= 500) failed.add(d.id);
    }),
  );
  const done = [...new Set(results.map((d) => d.id))].filter((id) => !failed.has(id));
  if (done.length) {
    await env.DB.prepare("UPDATE activity SET pushed_at = ?1 WHERE id IN (SELECT value FROM json_each(?2))")
      .bind(now, JSON.stringify(done))
      .run();
  }
  return sent;
}
