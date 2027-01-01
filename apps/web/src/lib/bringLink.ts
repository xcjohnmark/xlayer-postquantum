/**
 * How a phone carries "bring my stocks here" from Pouch into OKX Wallet's own browser (technical.md §10.12). The link
 * names the account, when it ends, and a random number; a four-digit code made from all three is typed by hand, so a
 * link to someone else's account doesn't fit the code the person sees in their own Pouch. The random number is what
 * keeps the code from being worked out: the account and the time are public or easy to guess.
 */

import { type Address, canReceive, checkAddress } from "@app/shared";
import { bytesToHex, encodePacked, getAddress, type Hex, keccak256 } from "viem";

/** Fifteen minutes. */
export const LINK_LIFE = 900;

export interface Destination {
  to: Address;
  /** Unix seconds. */
  until: number;
  /** 16 random bytes, new for every link. */
  n: Hex;
}

export const nowSeconds = () => Math.floor(Date.now() / 1_000); // r1-ok: a time

export const newLink = (to: Address, now: number): Destination => ({
  to,
  until: now + LINK_LIFE,
  n: bytesToHex(crypto.getRandomValues(new Uint8Array(16))),
});

export function codeFor({ to, until, n }: Destination): string {
  const hash = keccak256(
    encodePacked(["string", "address", "uint256", "bytes16"], ["Pouch bring", to, BigInt(until), n]),
  );
  return (BigInt(hash) % 10_000n).toString().padStart(4, "0");
}

export const bringPath = ({ to, until, n }: Destination) =>
  `/bring#to=${getAddress(to)}&until=${until}&n=${n.slice(2)}`;

/** Opens the page inside OKX Wallet, or OKX's download page where the app isn't installed. */
export function openInOkx(pageUrl: string): string {
  const inside = `okx://wallet/dapp/url?dappUrl=${encodeURIComponent(pageUrl)}`;
  return `https://web3.okx.com/download?deeplink=${encodeURIComponent(inside)}`;
}

export type Link = { ok: true; destination: Destination } | { ok: false; why: "none" | "bad" | "late" };

/** Reads the link and refuses anything that couldn't be a person's account (R10, R12), before a wallet is asked. */
export function readLink(hash: string, now: number): Link {
  const q = new URLSearchParams(hash.replace(/^#/, ""));
  const [to, until, n] = [q.get("to"), q.get("until"), q.get("n")];
  if (to === null && until === null) return { ok: false, why: "none" };
  const checked = checkAddress(to ?? "");
  // Pouch always writes the checksum, so an address without one didn't come from Pouch.
  if (!checked.ok || checked.checksummed !== to || !canReceive(checked.address)) return { ok: false, why: "bad" };
  if (!/^\d{10}$/.test(until ?? "") || !/^[0-9a-f]{32}$/.test(n ?? "")) return { ok: false, why: "bad" };
  const end = Number(until); // r1-ok: a time
  if (end <= now) return { ok: false, why: "late" };
  // Nothing Pouch makes lasts longer than that.
  if (end > now + LINK_LIFE + 60) return { ok: false, why: "bad" };
  return { ok: true, destination: { to: checked.address, until: end, n: `0x${n}` } };
}

/** Where the stocks will go: this browser's own account, or the one a link from the person's Pouch names. */
export type Start =
  | { from: "here"; to: Address }
  | { from: "link"; link: Destination }
  | { from: "nowhere"; why: "none" | "bad" | "late" | "computer" | "other" };

/**
 * A link only ever stands in for an account this browser doesn't have. Pouch makes them on phones alone, so a computer
 * refuses them all, and an account already here is never overruled by a link.
 */
export function whereTo(hash: string, now: number, own: Address | null, phone: boolean): Start {
  const link = readLink(hash, now);
  if (!link.ok && link.why === "none") return own ? { from: "here", to: own } : { from: "nowhere", why: "none" };
  if (!phone) return { from: "nowhere", why: "computer" };
  if (!link.ok) return { from: "nowhere", why: link.why };
  if (!own) return { from: "link", link: link.destination };
  return link.destination.to === own.toLowerCase() ? { from: "here", to: own } : { from: "nowhere", why: "other" };
}
