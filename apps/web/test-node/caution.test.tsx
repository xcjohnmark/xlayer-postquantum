/** The second confirmation before a payment that can't be undone (product.md §5.3, §10.5.3, §10.6; TC10.7). */

import { accountCode, CASH, IMPLEMENTATION_ADDRESS, STOCKS } from "@app/shared";
import { renderToStaticMarkup } from "react-dom/server";
import { BaseError } from "viem";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { Cautions } from "../src/components/OrderFlow";
import { PasskeyConfirm } from "../src/components/PasskeySheet";
import { cautionsFor, type Held, paidBefore, rememberPaid } from "../src/lib/caution";
import { client } from "../src/lib/chain";
import type { Order } from "../src/lib/order";
import { savePerson } from "../src/lib/saved";

const WAD = 10n ** 18n;
const me = `0x${"aa".repeat(20)}` as const;
const ada = `0x1234${"00".repeat(16)}cdef` as const;
const thief = `0x1234${"11".repeat(16)}cdef` as const;
const stock = STOCKS[0] as (typeof STOCKS)[number];
const held: Held[] = [{ token: CASH.usdc, multiplierWad: WAD, valueUsdcRaw: 1_000_000_000n }];
const pay = (
  to: typeof ada | typeof thief | typeof me,
  amount: bigint,
  token: typeof stock.token = CASH.usdc,
): Order => ({
  kind: "payment",
  payment: { token, to, amount, fee: 1n, feeTo: me, paymentId: `0x${"07".repeat(32)}`, nonce: 0n, deadline: 1n },
});
const code = (c: string | undefined) => vi.spyOn(client, "getCode").mockResolvedValue(c as `0x${string}`);

beforeEach(() => {
  const kept = new Map<string, string>();
  vi.stubGlobal("localStorage", {
    getItem: (k: string) => kept.get(k) ?? null,
    setItem: (k: string, v: string) => void kept.set(k, v),
  });
  code(undefined);
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

it("asks nothing for an ordinary payment, or for money that stays in the account", async () => {
  expect(await cautionsFor(me, pay(ada, 200_000_000n), held)).toEqual([]);
  expect(await cautionsFor(me, pay(me, 900_000_000n), held)).toEqual([]);
});

it("asks above a fifth of what is held, and above $250 for someone never paid", async () => {
  const large = await cautionsFor(me, pay(ada, 200_000_001n), held);
  expect(large).toEqual([expect.stringContaining("more than a fifth of what you hold. Payments can't be reversed.")]);
  const rich = [{ ...(held[0] as Held), valueUsdcRaw: 10_000_000_000n }];
  const first = () => cautionsFor(me, pay(ada, 250_000_001n), rich);
  expect(await first()).toEqual([expect.stringMatching(/^First payment to this address/)]);
  rememberPaid(ada);
  expect(await first()).toEqual([]);
});

it("TC10.7 warns about an address that imitates someone saved or paid before, and not about the real one", async () => {
  rememberPaid(ada);
  expect(await cautionsFor(me, pay(thief, 1n), held)).toEqual([
    expect.stringContaining("an address you've paid before"),
  ]);
  savePerson(ada, "Ada");
  expect(await cautionsFor(me, pay(thief, 1n), held)).toEqual([expect.stringContaining("Ada's address")]);
  expect(await cautionsFor(me, pay(ada, 1n), held)).toEqual([]);
});

it("warns about a contract, but not about a Pouch account or a person's upgraded wallet", async () => {
  code("0x6001600155");
  expect(await cautionsFor(me, pay(ada, 1n), held)).toEqual([expect.stringContaining("is a contract")]);
  for (const fine of [accountCode(IMPLEMENTATION_ADDRESS), `0xef0100${"22".repeat(20)}`]) {
    code(fine);
    expect(await cautionsFor(me, pay(ada, 1n), held)).toEqual([]);
  }
});

it("signs nothing when X Layer can't say what the recipient is", async () => {
  vi.spyOn(client, "getCode").mockRejectedValue(new BaseError("down"));
  await expect(cautionsFor(me, pay(ada, 1n), held)).rejects.toThrow("nothing was signed");
});

it("measures a stock by its price, and asks when there is none", async () => {
  const share = (shareE8: bigint | null): Held[] => [
    { token: stock.token, multiplierWad: WAD, valueUsdcRaw: 1_000_000_000n, shareE8 },
  ];
  const send = pay(ada, WAD, stock.token);
  expect(await cautionsFor(me, send, share(20_000_000_000n))).toEqual([]);
  expect(await cautionsFor(me, send, share(20_100_000_000n))).toHaveLength(1);
  expect(await cautionsFor(me, send, share(null))).toEqual([expect.stringContaining("no price")]);
});

it("remembers each address once, and ignores a damaged list", () => {
  rememberPaid(ada);
  rememberPaid(thief);
  rememberPaid(ada);
  expect(paidBefore()).toEqual([ada, thief]);
  localStorage.setItem("pouch.paid", '["nonsense", 5]');
  expect(paidBefore()).toEqual([]);
  localStorage.setItem("pouch.paid", "{");
  expect(paidBefore()).toEqual([]);
});

it("keeps the confirm button off until the box is ticked, and shows no box when there is nothing to say", () => {
  const html = (list: string[], accepted: boolean) =>
    renderToStaticMarkup(
      <PasskeyConfirm title="Check" rows={[]} ready={!list.length || accepted} onConfirm={() => {}} onClose={() => {}}>
        <Cautions list={list} accepted={accepted} onAccept={() => {}} />
      </PasskeyConfirm>,
    );
  expect(html(["Look again."], false)).toMatch(/Look again\..*<button[^>]*disabled/);
  expect(html(["Look again."], true)).not.toContain("disabled");
  expect(html([], false)).not.toMatch(/checkbox|disabled/);
});
