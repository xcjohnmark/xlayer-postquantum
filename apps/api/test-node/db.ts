import { readdirSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { getPlatformProxy } from "wrangler";
import type { Database } from "../src/env";

const dir = new URL("../migrations/", import.meta.url);
export const migrations = readdirSync(dir)
  .sort()
  .map((f) => readFileSync(new URL(f, dir), "utf8"));

/** Cloudflare's own local D1, empty, with the real tables. */
export async function localDatabase(): Promise<{ db: Database; close(): Promise<void> }> {
  const proxy = await getPlatformProxy<{ DB: Database }>({
    configPath: fileURLToPath(new URL("db.toml", import.meta.url)),
    persist: false,
  });
  const { DB: db } = proxy.env;
  const statements = migrations
    .join("\n")
    .replace(/--.*$/gm, "")
    .split(";")
    .filter((s) => s.trim());
  await db.batch(statements.map((s) => db.prepare(s)));
  return { db, close: () => proxy.dispose() };
}
export const emptyTables = (db: Database) =>
  db.batch(
    [
      "account",
      "activity",
      "cursor",
      "payment_request",
      "sign_in_nonce",
      "session",
      "push_subscription",
      "webhook_event",
      "checkout",
      "business",
      "business_profile",
      "pouch_name",
    ].map((t) => db.prepare(`DELETE FROM ${t}`)),
  );
