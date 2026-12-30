/**
 * The account's keys in this browser. The everyday ML-DSA-65 key is never stored in the clear: it is rebuilt when a
 * payment is confirmed, either from the passkey (its PRF extension gives the same 32 secret bytes every time) or by
 * decrypting it with the person's password. The recovery key is shown once and kept only by the person.
 */

import {
  type Address,
  accountAddress,
  FACTORY_ADDRESS,
  IMPLEMENTATION_ADDRESS,
  keyHash,
  type PqKey,
  recoveryFromSeed,
  signerFromSeed,
} from "@app/shared";
import { bytesToHex, concatHex, type Hex, hexToBytes } from "viem";

type Bytes = Uint8Array<ArrayBuffer>;

interface Base {
  v: 1;
  address: Address;
  signerHash: Hex;
  recoveryHash: Hex;
  /** Set when the key was replaced by recovery, so the address no longer follows from the keys: which factory made it. */
  recovered?: Address;
}
export type StoredAccount = Base &
  ({ method: "passkey"; credentialId: Hex } | { method: "password"; salt: Hex; iv: Hex; sealed: Hex });

export class VaultError extends Error {
  constructor(
    readonly code: "PASSKEY_UNSUPPORTED" | "CANCELLED" | "WRONG_PASSWORD" | "WRONG_PASSKEY" | "STORAGE",
    message: string,
  ) {
    super(message);
  }
}

const STORE = "pouch.account";
const enc = new TextEncoder();
const random = (n: number): Bytes => crypto.getRandomValues(new Uint8Array(n));
const own = (b: Uint8Array): Bytes => new Uint8Array(b);

/*//////////////////////////////////////////////////////////////
                            RECOVERY
//////////////////////////////////////////////////////////////*/

export interface Recovery {
  /** 48 secret bytes as 24 groups of four characters. */
  code: string;
  hash: Hex;
}

/** Takes a moment, so call it before the person needs it. */
export function newRecovery(): Recovery {
  const seed = random(48);
  return { code: formatRecoveryCode(seed), hash: keyHash(recoveryFromSeed(seed).publicKey) };
}

export const formatRecoveryCode = (seed: Uint8Array): string =>
  (bytesToHex(seed).slice(2).toUpperCase().match(/.{4}/g) ?? []).join(" ");

export function parseRecoveryCode(code: string): Uint8Array | null {
  const hex = code.replace(/[\s-]/g, "");
  return /^[0-9a-fA-F]{96}$/.test(hex) ? hexToBytes(`0x${hex}`) : null;
}

/**
 * Everything needed to recover: the code, the address, and the everyday key's ID. The ID matters only while the account
 * has never paid: until then it isn't on X Layer, and creating it needs that ID.
 */
export const recoveryFile = (a: { address: string; signerHash: string }, code: string): string =>
  `Pouch recovery\n\nAccount (X Layer): ${a.address}\nKey ID: ${a.signerHash}\nRecovery code: ${code}\n\nAnyone with this code can start replacing your key. Keep it offline and private.\n`;

export interface RecoveryKit {
  seed: Uint8Array | null;
  address: Address | null;
  signerHash: Hex | null;
}

/** Reads whatever was saved: the whole recovery file, or just the code typed by hand. */
export function parseRecoveryKit(text: string): RecoveryKit {
  const address = /\b0x[0-9a-fA-F]{40}\b/.exec(text)?.[0].toLowerCase() as Address | undefined;
  const signerHash = /\b0x[0-9a-fA-F]{64}\b/.exec(text)?.[0].toLowerCase() as Hex | undefined;
  const rest = text.replace(/\b0x[0-9a-fA-F]+\b/g, "");
  const code = /\b[0-9a-fA-F]{4}(?:[\s-]*[0-9a-fA-F]{4}){23}\b/.exec(rest)?.[0] ?? "";
  return { seed: parseRecoveryCode(code), address: address ?? null, signerHash: signerHash ?? null };
}

/*//////////////////////////////////////////////////////////////
                             SEALING
//////////////////////////////////////////////////////////////*/

/** Domain-separated, so the passkey's secret is never used directly as a key. */
export async function seedFromPrf(prf: BufferSource): Promise<Uint8Array> {
  const key = await crypto.subtle.importKey("raw", prf, "HKDF", false, ["deriveBits"]);
  const info = enc.encode("pouch/xlayer/ml-dsa-65/v1");
  const bits = await crypto.subtle.deriveBits(
    { name: "HKDF", hash: "SHA-256", salt: new Uint8Array(32), info },
    key,
    256,
  );
  return new Uint8Array(bits);
}

async function passwordKey(password: string, salt: Bytes): Promise<CryptoKey> {
  const base = await crypto.subtle.importKey("raw", enc.encode(password.normalize("NFKC")), "PBKDF2", false, [
    "deriveKey",
  ]);
  return crypto.subtle.deriveKey(
    { name: "PBKDF2", hash: "SHA-256", salt, iterations: 600_000 },
    base,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"],
  );
}

export async function seal(seed: Uint8Array, password: string): Promise<{ salt: Hex; iv: Hex; sealed: Hex }> {
  const salt = random(16);
  const iv = random(12);
  const out = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, await passwordKey(password, salt), own(seed));
  return { salt: bytesToHex(salt), iv: bytesToHex(iv), sealed: bytesToHex(new Uint8Array(out)) };
}

export async function unseal(box: { salt: Hex; iv: Hex; sealed: Hex }, password: string): Promise<Uint8Array> {
  const key = await passwordKey(password, own(hexToBytes(box.salt)));
  try {
    const iv = own(hexToBytes(box.iv));
    return new Uint8Array(await crypto.subtle.decrypt({ name: "AES-GCM", iv }, key, own(hexToBytes(box.sealed))));
  } catch {
    throw new VaultError("WRONG_PASSWORD", "That password isn't right.");
  }
}

/*//////////////////////////////////////////////////////////////
                             PASSKEY
//////////////////////////////////////////////////////////////*/

const PRF_SALT = enc.encode("pouch/xlayer/prf/v1");
const NO_PRF = "This device's passkeys can't protect a quantum-safe key. Use a password instead.";

interface PrfOutput {
  prf?: { enabled?: boolean; results?: { first?: BufferSource } };
}
const prfOf = (c: PublicKeyCredential) => (c.getClientExtensionResults() as PrfOutput).prf;
const prfInput = { prf: { eval: { first: PRF_SALT } } } as AuthenticationExtensionsClientInputs;

async function ask<T>(prompt: Promise<T | null>): Promise<T> {
  try {
    const c = await prompt;
    if (c) return c;
  } catch (e) {
    if (e instanceof DOMException && e.name === "NotSupportedError")
      throw new VaultError("PASSKEY_UNSUPPORTED", NO_PRF);
    if (!(e instanceof DOMException)) throw e;
  }
  throw new VaultError("CANCELLED", "The passkey wasn't used. Nothing has changed.");
}

async function getPasskey(credentialId?: Hex): Promise<{ credential: PublicKeyCredential; seed: Uint8Array }> {
  const credential = (await ask(
    navigator.credentials.get({
      publicKey: {
        challenge: random(32),
        rpId: window.location.hostname,
        userVerification: "required",
        ...(credentialId ? { allowCredentials: [{ type: "public-key", id: own(hexToBytes(credentialId)) }] } : {}),
        extensions: prfInput,
      },
    }),
  )) as PublicKeyCredential;
  const secret = prfOf(credential)?.results?.first;
  if (!secret) throw new VaultError("PASSKEY_UNSUPPORTED", NO_PRF);
  return { credential, seed: await seedFromPrf(secret) };
}

async function createPasskey(handle: Hex): Promise<{ credentialId: Hex; seed: Uint8Array }> {
  if (typeof PublicKeyCredential === "undefined") throw new VaultError("PASSKEY_UNSUPPORTED", NO_PRF);
  const credential = (await ask(
    navigator.credentials.create({
      publicKey: {
        challenge: random(32),
        rp: { id: window.location.hostname, name: "Pouch" },
        // The passkey carries what is needed to find the account, so a synced passkey alone opens it on a new device.
        user: { id: own(hexToBytes(handle)), name: "Pouch on X Layer", displayName: "Pouch on X Layer" },
        pubKeyCredParams: [
          { type: "public-key", alg: -7 },
          { type: "public-key", alg: -257 },
        ],
        authenticatorSelection: { residentKey: "required", userVerification: "required" },
        extensions: prfInput,
      },
    }),
  )) as PublicKeyCredential;
  const credentialId = bytesToHex(new Uint8Array(credential.rawId));
  const prf = prfOf(credential);
  if (prf?.results?.first) return { credentialId, seed: await seedFromPrf(prf.results.first) };
  if (!prf?.enabled) throw new VaultError("PASSKEY_UNSUPPORTED", NO_PRF);
  // Some devices give the secret only when the passkey is used, not when it is made.
  return { credentialId, seed: (await getPasskey(credentialId)).seed };
}

/*//////////////////////////////////////////////////////////////
                             ACCOUNT
//////////////////////////////////////////////////////////////*/

function base(seed: Uint8Array, recoveryHash: Hex): Base {
  const signerHash = keyHash(signerFromSeed(seed).publicKey);
  const address = accountAddress(FACTORY_ADDRESS, IMPLEMENTATION_ADDRESS, signerHash, recoveryHash);
  return { v: 1, address: address.toLowerCase() as Address, signerHash, recoveryHash };
}

export async function createWithPasskey(recoveryHash: Hex): Promise<StoredAccount> {
  const { credentialId, seed } = await createPasskey(recoveryHash);
  return { ...base(seed, recoveryHash), method: "passkey", credentialId };
}

export async function createWithPassword(recoveryHash: Hex, password: string): Promise<StoredAccount> {
  const seed = random(32);
  return { ...base(seed, recoveryHash), method: "password", ...(await seal(seed, password)) };
}

/** A new everyday key for an existing account. It works only once the account's recovery to this key has finished. */
export async function newKeyFor(address: Address, recoveryHash: Hex, password?: string): Promise<StoredAccount> {
  const known = { v: 1, address, recoveryHash, recovered: FACTORY_ADDRESS } as const;
  const hashOf = (seed: Uint8Array) => keyHash(signerFromSeed(seed).publicKey);
  if (password === undefined) {
    const { credentialId, seed } = await createPasskey(concatHex([recoveryHash, address]));
    return { ...known, signerHash: hashOf(seed), method: "passkey", credentialId };
  }
  const seed = random(32);
  return { ...known, signerHash: hashOf(seed), method: "password", ...(await seal(seed, password)) };
}

/** Opens an account made on another device, from its synced passkey. */
export async function openWithPasskey(): Promise<StoredAccount> {
  const { credential, seed } = await getPasskey();
  const credentialId = bytesToHex(new Uint8Array(credential.rawId));
  const handle = (credential.response as AuthenticatorAssertionResponse).userHandle;
  const id = bytesToHex(new Uint8Array(handle ?? new ArrayBuffer(0)));
  const recoveryHash = id.slice(0, 66) as Hex;
  // 32 bytes: the recovery key's hash. 52 bytes: that and the address, for a key made by recovery.
  if (handle?.byteLength === 32) return { ...base(seed, recoveryHash), method: "passkey", credentialId };
  if (handle?.byteLength !== 52) throw new VaultError("WRONG_PASSKEY", "That passkey isn't for a Pouch account.");
  return {
    v: 1,
    address: `0x${id.slice(66)}`,
    signerHash: keyHash(signerFromSeed(seed).publicKey),
    recoveryHash,
    recovered: FACTORY_ADDRESS,
    method: "passkey",
    credentialId,
  };
}

/** Rebuilds the everyday key for one signature. Call it straight from the press: browsers require that for passkeys. */
export async function unlock(account: StoredAccount, password?: string): Promise<PqKey> {
  const seed =
    account.method === "passkey"
      ? (await getPasskey(account.credentialId)).seed
      : await unseal(account, password ?? "");
  const key = signerFromSeed(seed);
  seed.fill(0);
  if (keyHash(key.publicKey) !== account.signerHash) {
    throw new VaultError("WRONG_PASSKEY", "That key doesn't belong to this account.");
  }
  return key;
}

/** `recovering` holds a new key that is waiting for its recovery to finish. It can't spend yet. */
type Slot = "account" | "recovering";
const slotKey = (slot: Slot) => (slot === "account" ? STORE : `${STORE}.recovering`);

export function saveAccount(account: StoredAccount, slot: Slot = "account"): void {
  try {
    localStorage.setItem(slotKey(slot), JSON.stringify(account));
  } catch {
    throw new VaultError("STORAGE", "This browser won't save your account. Turn off private browsing and try again.");
  }
}

export function loadAccount(slot: Slot = "account"): StoredAccount | null {
  try {
    const a = JSON.parse(localStorage.getItem(slotKey(slot)) ?? "null") as StoredAccount | null;
    if (a?.v !== 1) return null;
    // An address made for an earlier version of the contracts must never be shown as somewhere to send money.
    if (a.recovered) return a.recovered === FACTORY_ADDRESS ? a : null;
    const now = accountAddress(FACTORY_ADDRESS, IMPLEMENTATION_ADDRESS, a.signerHash, a.recoveryHash).toLowerCase();
    return now === a.address ? a : null;
  } catch {
    return null;
  }
}

/** The recovered key becomes this browser's account. */
export function finishRecovering(account: StoredAccount): void {
  saveAccount(account);
  localStorage.removeItem(slotKey("recovering"));
}

export function forgetRecovering(): void {
  localStorage.removeItem(slotKey("recovering"));
}
