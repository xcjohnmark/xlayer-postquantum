/** Notices on this device (technical.md §12.10). The server learns this browser's push address, and nothing else. */

import { Addr, bytes, hashSignIn, PouchApiError, type PqKey, PushKeySchema, signDigest } from "@app/shared";
import * as v from "valibot";
import { bytesToHex } from "viem";
import { client } from "./chain";
import { call } from "./relay";
import type { StoredAccount } from "./vault";

export interface Choices {
  incoming: boolean;
  outgoing: boolean;
}

const KEY = "pouch.notices";
const Ok = v.object({ ok: v.literal(true) });

/** What this device asked for, for this account. Null when notices are off. */
export function choices(account: string): Choices | null {
  try {
    const kept = JSON.parse(localStorage.getItem(KEY) ?? "null") as (Choices & { account: string }) | null;
    if (kept?.account !== account || Notification.permission !== "granted") return null;
    return { incoming: !!kept.incoming, outgoing: !!kept.outgoing };
  } catch {
    return null;
  }
}

/** iPhones allow notices only for an app on the Home Screen. */
export const canNotify = () => "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
export const isApplePhone = () => /iPhone|iPad/.test(navigator.userAgent);

export const noticesOffered = async (): Promise<string | null> => (await call(PushKeySchema, "/v1/push")).publicKey;

/** Asks the browser, which asks the person. Call it straight from a tap. */
export async function subscribe(publicKey: string): Promise<PushSubscription> {
  if ((await Notification.requestPermission()) !== "granted") {
    throw new PouchApiError(
      "NOT_ALLOWED",
      "This browser is blocking notices from Pouch. Allow them in its settings.",
      0,
    );
  }
  // `ready` never answers when the browser refused our service worker.
  const worker = await Promise.race([
    navigator.serviceWorker.ready,
    new Promise<null>((r) => setTimeout(() => r(null), 10_000)),
  ]);
  if (!worker) throw new PouchApiError("NO_WORKER", "This browser couldn't set up notices. Reload and try again.", 0);
  const options = { userVisibleOnly: true, applicationServerKey: publicKey };
  try {
    return await worker.pushManager.subscribe(options);
  } catch {
    // Made with an older key of ours: the browser wants that one ended first.
    await (await worker.pushManager.getSubscription())?.unsubscribe();
    return worker.pushManager.subscribe(options);
  }
}

/** Tells the server. It answers UNAUTHORIZED when the person has to sign in first. */
export async function turnOn(account: string, sub: PushSubscription, want: Choices): Promise<void> {
  const { endpoint, keys } = sub.toJSON();
  await call(Ok, "/v1/push", {
    account,
    endpoint: endpoint ?? "",
    p256dh: keys?.p256dh ?? "",
    auth: keys?.auth ?? "",
    ...want,
  });
  localStorage.setItem(KEY, JSON.stringify({ account, ...want }));
}

/** Also when signing out, so this device stops hearing about an account it no longer has. Never fails, never waits long. */
export async function turnOff(): Promise<void> {
  localStorage.removeItem(KEY);
  const work = async () => {
    const worker = await navigator.serviceWorker.getRegistration();
    const sub = await worker?.pushManager.getSubscription();
    if (!sub) return;
    await Promise.allSettled([call(Ok, "/v1/push/off", { endpoint: sub.endpoint }), sub.unsubscribe()]);
  };
  await Promise.race([work().catch(() => undefined), new Promise((r) => setTimeout(r, 3_000))]);
}

/** Proves to the server whose account this is. The signature can't move money: the account doesn't accept it. */
export async function signIn(account: StoredAccount, key: PqKey): Promise<void> {
  const [{ nonce }, block] = await Promise.all([
    call(v.object({ nonce: bytes(32) }), "/v1/sign-in/nonce", {}),
    client.getBlock(),
  ]);
  const message = { account: account.address, nonce, issuedAt: block.timestamp };
  await call(v.object({ account: Addr }), "/v1/sign-in", {
    account: message.account,
    nonce,
    issuedAt: message.issuedAt.toString(),
    recoveryHash: account.recoveryHash,
    publicKey: bytesToHex(key.publicKey),
    signature: signDigest(key, hashSignIn(message)),
  });
}
