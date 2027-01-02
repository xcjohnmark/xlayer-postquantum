/**
 * Address and link safety (plan 3.8, technical.md R10–R12, product.md §5.3 Scan, §10.5.3).
 */

import { getAddress, isAddress } from "viem";
import { FACTORY_ADDRESS, IMPLEMENTATION_ADDRESS } from "./abi/quantumAccount";
import { type Address, CASH, DOLLAR_POOLS, PQ_VERIFIERS, STOCKS, XLAYER_CHAIN_ID } from "./addresses";
import { parseUnits } from "./units";

export type AddressCheck =
  { ok: true; address: Address; checksummed: string } | { ok: false; reason: "NOT_AN_ADDRESS" | "BAD_CHECKSUM" };

/** R10: OKX Wallet writes "XKO" where others write "0x", before the same 40 characters. Anything else is unchanged. */
export const with0x = (text: string): string => text.replace(/^xko/i, "0x");

/**
 * R10: exactly 20 bytes of hex, after "0x" or OKX's "XKO"; a mixed-case address must carry a valid EIP-55 checksum (a
 * typo in one letter changes the case pattern). All-lowercase or all-uppercase input has no checksum to check. Returns
 * the lowercase "0x" form, the only one the rest of Pouch sees.
 */
export function checkAddress(input: string): AddressCheck {
  const s = with0x(input.trim());
  if (!/^0x[0-9a-fA-F]{40}$/.test(s)) return { ok: false, reason: "NOT_AN_ADDRESS" };
  const hex = s.slice(2);
  const mixed = hex !== hex.toLowerCase() && hex !== hex.toUpperCase();
  if (mixed && !isAddress(s, { strict: true })) return { ok: false, reason: "BAD_CHECKSUM" };
  const lower = s.toLowerCase() as Address;
  return { ok: true, address: lower, checksummed: getAddress(lower) };
}

/** Contracts Pouch knows, none of which can give money back: tokens, pools, the factory, the accounts' shared code. */
const NEVER_PAY = new Set<string>([
  "0x0000000000000000000000000000000000000000",
  FACTORY_ADDRESS,
  IMPLEMENTATION_ADDRESS,
  ...Object.values(PQ_VERIFIERS),
  ...Object.values(CASH),
  ...DOLLAR_POOLS.map((p) => p.pool),
  ...STOCKS.flatMap((s) => [s.token, s.xStock, s.pool]),
]);

/** R11: false for an address that would swallow the money. The account's own address is checked where it is known. */
export const canReceive = (address: string): boolean => !NEVER_PAY.has(with0x(address).toLowerCase());

/** "0x1234…cdef": the start and end the wallet always shows beside a recipient (product.md §5.3). */
export function shortAddress(address: string, chars = 4): string {
  const c = getAddress(address);
  return `${c.slice(0, 2 + chars)}…${c.slice(-chars)}`;
}

/**
 * Address poisoning (product.md §10.5.3): a pasted address that shares its first and last characters with an address
 * the user knows, but differs in the middle. Returns the known address it imitates, if any.
 */
export function findLookalike(candidate: string, known: readonly string[], edge = 4): string | undefined {
  const body = (a: string) => with0x(a).toLowerCase().replace(/^0x/, "");
  const c = body(candidate);
  for (const k of known) {
    const n = body(k);
    if (n === c) continue;
    if (n.slice(0, edge) === c.slice(0, edge) && n.slice(-edge) === c.slice(-edge)) return k;
  }
  return undefined;
}

/**
 * technical.md §10.2 pitfall: a smart account and its owner EOA are different addresses. Paying the owner EOA is not
 * paying the user's Pouch wallet.
 */
export function isOwnOwnerAddress(recipient: string, ownerAddresses: readonly string[]): boolean {
  const r = recipient.toLowerCase();
  return ownerAddresses.some((o) => o.toLowerCase() === r);
}

/*//////////////////////////////////////////////////////////////
                          SCAN AND PASTE
//////////////////////////////////////////////////////////////*/

export type Scanned =
  | { kind: "request"; requestId: string }
  | { kind: "checkout"; requestId: string }
  | { kind: "address"; address: Address }
  | { kind: "payment-link"; address: Address; token?: Address; rawAmount?: bigint; ethValueWei?: bigint }
  | { kind: "refused"; reason: "OTHER_NETWORK" | "NOT_POUCH" | "UNREADABLE"; message: string };

const OTHER_NETWORK = "This code is for another network." as const;
const POUCH_HOSTS = new Set(["usepouch.xyz", "app.usepouch.xyz"]);

/**
 * What a QR code or pasted text is (product.md §5.3 Scan): a Pouch request link (only on Pouch's own host), a plain
 * X Layer address in either style, or an EIP-681 `ethereum:` link for chain 196. Anything for another chain is refused
 * (R12).
 */
export function parseScanned(text: string, pouchHosts: ReadonlySet<string> = POUCH_HOSTS): Scanned {
  const s = text.trim();
  const plain = checkAddress(s);
  if (plain.ok) return { kind: "address", address: plain.address };

  if (/^https?:\/\//i.test(s)) {
    let url: URL;
    try {
      url = new URL(s);
    } catch {
      return { kind: "refused", reason: "UNREADABLE", message: "This code couldn't be read." };
    }
    const m = /^\/(pay|checkout)\/([A-Za-z0-9_-]{6,80})\/?$/.exec(url.pathname);
    if (url.protocol === "https:" && pouchHosts.has(url.hostname) && m?.[2]) {
      return { kind: m[1] === "pay" ? "request" : "checkout", requestId: m[2] };
    }
    return { kind: "refused", reason: "NOT_POUCH", message: "This link isn't a Pouch payment request." };
  }

  if (/^ethereum:/i.test(s)) return parseEip681(s);
  return { kind: "refused", reason: "UNREADABLE", message: "This code couldn't be read." };
}

/** EIP-681: ethereum:<target>[@chainId][/function]?params. Only chain 196 is accepted; no chain id means mainnet. */
function parseEip681(s: string): Scanned {
  const m = /^ethereum:(?:pay-)?((?:0x|xko)[0-9a-fA-F]{40})(?:@(\d+))?(?:\/(\w+))?(?:\?(.*))?$/i.exec(s);
  if (!m?.[1]) return { kind: "refused", reason: "UNREADABLE", message: "This code couldn't be read." };
  const chainId = m[2] ? BigInt(m[2]) : 1n;
  if (chainId !== BigInt(XLAYER_CHAIN_ID)) return { kind: "refused", reason: "OTHER_NETWORK", message: OTHER_NETWORK };
  const target = checkAddress(m[1]);
  if (!target.ok) return { kind: "refused", reason: "UNREADABLE", message: "This code couldn't be read." };
  const params = new URLSearchParams(m[4] ?? "");
  const fn = m[3];
  if (fn === "transfer") {
    const to = checkAddress(params.get("address") ?? "");
    if (!to.ok) return { kind: "refused", reason: "UNREADABLE", message: "This code couldn't be read." };
    const amount = params.get("uint256");
    const raw = amount && /^\d+$/.test(amount) ? BigInt(amount) : undefined;
    return {
      kind: "payment-link",
      address: to.address,
      token: target.address,
      ...(raw !== undefined ? { rawAmount: raw } : {}),
    };
  }
  const value = params.get("value");
  const wei = value ? parseEthValue(value) : undefined;
  return { kind: "payment-link", address: target.address, ...(wei !== undefined ? { ethValueWei: wei } : {}) };
}

/** EIP-681 values may use scientific notation ("2.014e18"); parsed exactly, never through a float. */
function parseEthValue(v: string): bigint | undefined {
  const m = /^(\d+)(?:\.(\d+))?(?:e(\d+))?$/i.exec(v);
  if (!m?.[1]) return undefined;
  const exp = m[3] ? Number.parseInt(m[3], 10) : 0; // r1-ok: an exponent, not an amount
  const frac = m[2] ?? "";
  if (frac.length > exp) return undefined;
  return parseUnits(`${m[1]}${frac ? `.${frac}` : ""}`, exp);
}
