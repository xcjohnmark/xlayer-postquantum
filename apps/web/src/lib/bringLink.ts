/**
 * How a phone carries "bring my stocks here" from Pouch into OKX Wallet's own browser (technical.md §10.12). The account
 * and an expiry travel in the part of the link that browsers never send to a server, and a four-digit code made from
 * both is typed by hand, so a link to someone else's account doesn't fit the code the person sees in their own Pouch.
 */

import { type Address, canReceive, checkAddress } from "@app/shared";
import { encodePacked, getAddress, keccak256 } from "viem";

/** Fifteen minutes. */
export const LINK_LIFE = 900;

export interface Destination {
  to: Address;
  /** Unix seconds. */
  until: number;
}

export const nowSeconds = () => Math.floor(Date.now() / 1_000); // r1-ok: a time

export function codeFor({ to, until }: Destination): string {
  const hash = keccak256(encodePacked(["string", "address", "uint256"], ["Pouch bring", to, BigInt(until)]));
  return (BigInt(hash) % 10_000n).toString().padStart(4, "0");
}

export const bringPath = ({ to, until }: Destination) => `/bring#to=${getAddress(to)}&until=${until}`;

/** Opens the page inside OKX Wallet, or OKX's download page where the app isn't installed. */
export function openInOkx(pageUrl: string): string {
  const inside = `okx://wallet/dapp/url?dappUrl=${encodeURIComponent(pageUrl)}`;
  return `https://web3.okx.com/download?deeplink=${encodeURIComponent(inside)}`;
}

export type Link = { ok: true; destination: Destination } | { ok: false; why: "none" | "bad" | "late" };

/** Reads the link and refuses anything that couldn't be a person's account (R10, R12), before a wallet is asked. */
export function readLink(hash: string, now: number): Link {
  const q = new URLSearchParams(hash.replace(/^#/, ""));
  const [to, until] = [q.get("to"), q.get("until")];
  if (to === null && until === null) return { ok: false, why: "none" };
  const checked = checkAddress(to ?? "");
  // Pouch always writes the checksum, so an address without one didn't come from Pouch.
  if (!checked.ok || checked.checksummed !== to || !canReceive(checked.address)) return { ok: false, why: "bad" };
  if (!/^\d{10}$/.test(until ?? "")) return { ok: false, why: "bad" };
  const end = Number(until); // r1-ok: a time
  if (end <= now) return { ok: false, why: "late" };
  // Nothing Pouch makes lasts longer than that.
  if (end > now + LINK_LIFE + 60) return { ok: false, why: "bad" };
  return { ok: true, destination: { to: checked.address, until: end } };
}
