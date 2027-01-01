/**
 * Signing in (technical.md §10.4). A session reads and changes what this server keeps for a person: settings, history,
 * notices. Nothing it reaches can move money (R17).
 */

import {
  type Address,
  accountAddress,
  accountCode,
  FACTORY_ADDRESS,
  hashSignIn,
  IMPLEMENTATION_ADDRESS,
  keyHash,
  quantumAccountAbi,
  SIGN_IN_SECONDS,
  SignInSchema,
  verifierCall,
  verifierSaysYes,
} from "@app/shared";
import { bytesToHex, type Hex, sha256, toBytes } from "viem";
import { batchedReader } from "./chain";
import type { Database, Env } from "./env";
import { body, Refused } from "./http";
import { watch } from "./indexer";

/** `__Host-` makes browsers refuse the cookie from anywhere but this exact address, over HTTPS. */
const COOKIE = "__Host-pouch";
const DAY = 86_400_000;
const SESSION = 7 * DAY;

const random = (): Hex => bytesToHex(crypto.getRandomValues(new Uint8Array(32)));
const cookie = (token: string, seconds: number) =>
  `${COOKIE}=${token}; Path=/; Max-Age=${seconds}; HttpOnly; Secure; SameSite=Strict`;
const refuse = () => new Refused("UNAUTHORIZED", "Signing in didn't work. Please try again.", 401);

export async function signInNonce(env: Env): Promise<{ nonce: Hex }> {
  const nonce = random();
  const until = Date.now() + Number(SIGN_IN_SECONDS) * 1_000; // r1-ok: a time
  await env.DB.prepare("INSERT INTO sign_in_nonce (nonce, expires_at) VALUES (?1, ?2)").bind(nonce, until).run();
  return { nonce };
}

/** Answers with the cookie to set. */
export async function signIn(request: Request, env: Env): Promise<{ account: Address; cookie: string }> {
  const { account, nonce, issuedAt, recoveryHash, publicKey, signature } = await body(SignInSchema, request);
  const now = Date.now();
  // Deleting it is what makes it work only once, whatever happens next.
  const known = await env.DB.prepare("DELETE FROM sign_in_nonce WHERE nonce = ?1 RETURNING expires_at")
    .bind(nonce)
    .first<{ expires_at: number }>();
  const age = BigInt(Math.floor(now / 1_000)) - issuedAt; // r1-ok: a time
  if (!known || known.expires_at <= now || age > SIGN_IN_SECONDS || age < -SIGN_IN_SECONDS) throw refuse();

  const reader = batchedReader(env.RPC_URL);
  const [code, answer] = await Promise.all([
    reader.getCode({ address: account }),
    reader.call(verifierCall(publicKey, hashSignIn({ account, nonce, issuedAt }), signature)),
  ]).catch(() => {
    throw new Refused("NETWORK", "X Layer couldn't be reached. Please try again.", 502);
  });
  const key = keyHash(toBytes(publicKey));
  // Before the account exists, its address proves the key. Afterwards only the key it holds now counts.
  const ours = code
    ? code === accountCode(IMPLEMENTATION_ADDRESS) &&
      (await reader.readContract({ address: account, abi: quantumAccountAbi, functionName: "signerHash" })) === key
    : accountAddress(FACTORY_ADDRESS, IMPLEMENTATION_ADDRESS, key, recoveryHash).toLowerCase() === account;
  if (!ours || !verifierSaysYes(answer.data)) throw refuse();

  const token = random();
  await env.DB.batch([
    watch(env.DB, account, now),
    env.DB.prepare("INSERT INTO session (token_hash, address, expires_at) VALUES (?1, ?2, ?3)").bind(
      sha256(token),
      account,
      now + SESSION,
    ),
  ]);
  return { account, cookie: cookie(token, SESSION / 1_000) };
}

const tokenIn = (request: Request): Hex | undefined =>
  new RegExp(`(?:^|;\\s*)${COOKIE}=(0x[0-9a-f]{64})(?:;|$)`).exec(request.headers.get("cookie") ?? "")?.[1] as
    | Hex
    | undefined;

/** Whose session this is. Using it keeps it open for another seven days. */
export async function signedIn(request: Request, db: Database): Promise<Address> {
  const token = tokenIn(request);
  const now = Date.now();
  const hash = token && sha256(token);
  const row =
    hash &&
    (await db
      .prepare("SELECT address, expires_at FROM session WHERE token_hash = ?1 AND expires_at > ?2")
      .bind(hash, now)
      .first<{ address: Address; expires_at: number }>());
  if (!row) throw new Refused("UNAUTHORIZED", "Please sign in again.", 401);
  // Once a day is enough, and saves a write on every other request.
  if (row.expires_at < now + SESSION - DAY) {
    await db
      .prepare("UPDATE session SET expires_at = ?1 WHERE token_hash = ?2")
      .bind(now + SESSION, hash)
      .run();
  }
  return row.address;
}

/** Ends this session, or every session of the account: for a phone that was lost. */
export async function signOut(request: Request, env: Env, everywhere: boolean): Promise<{ cookie: string }> {
  if (everywhere) {
    const account = await signedIn(request, env.DB);
    await env.DB.prepare("DELETE FROM session WHERE address = ?1").bind(account).run();
  } else {
    const token = tokenIn(request);
    if (token) await env.DB.prepare("DELETE FROM session WHERE token_hash = ?1").bind(sha256(token)).run();
  }
  return { cookie: cookie("", 0) };
}
