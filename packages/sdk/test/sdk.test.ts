import { type Business, businessId, type Checkout, checkoutId, signWebhook, toWire } from "@app/shared";
import { expect, it, vi } from "vitest";
import { Pouch, SIGNATURE_HEADER, verifyWebhook } from "../src/index";

const account = `0x${"ab".repeat(20)}` as const;
const apiKey = `pouch_live_${"1".repeat(64)}`;
const business: Business = { account, name: "Kicks", website: "kicks.example", issuedAt: 1_800_000_000n };

/** Answers as the server does (apps/api/src/business.ts), after `change` has had its way with the terms. */
function server(change: (c: Checkout) => Checkout = (c) => c, who = business) {
  return vi.fn(async (_url: unknown, init?: RequestInit) => {
    const b = JSON.parse(String(init?.body));
    const terms = change({ ...b, usdMicros: BigInt(b.usdMicros), expiry: BigInt(b.expiry), business: businessId(who) });
    return new Response(toWire({ id: checkoutId(terms), business: who }));
  });
}
const pouch = (f: unknown) => new Pouch({ apiKey, account, fetch: f as typeof fetch });
const order = { amountUsd: "140.00", order: "8812" };

it("TC15.1 makes a checkout and works out its link itself", async () => {
  const f = server();
  const c = await pouch(f).createCheckout(order);
  expect(c.url).toBe(`https://usepouch.xyz/checkout/${c.id}`);
  const [url, init] = f.mock.calls[0] ?? [];
  expect(url).toBe("https://api.usepouch.xyz/v1/checkouts");
  expect(init?.headers).toMatchObject({ authorization: `Bearer ${apiKey}` });
  expect(JSON.parse(String(init?.body))).toMatchObject({ usdMicros: "140000000", order: "8812", returnUrl: "" });
});

it("takes your address in either style, and refuses a mistyped one", async () => {
  const mine = (account: string, f?: unknown) => new Pouch({ apiKey, account, fetch: f as typeof fetch });
  const c = await mine(`XKO${account.slice(2)}`, server()).createCheckout(order);
  expect(c.url).toBe(`https://usepouch.xyz/checkout/${c.id}`);
  for (const no of ["", `XKO${account}`, account.slice(0, -1), `0xAb${"ab".repeat(19)}`]) {
    expect(() => mine(no), no).toThrow("must be your Pouch address");
  }
});

it("refuses an answer with another amount, order or account", async () => {
  const thief = { ...business, account: `0x${"cd".repeat(20)}` as const };
  for (const f of [
    server((c) => ({ ...c, usdMicros: 1n })),
    server((c) => ({ ...c, order: "1" })),
    server((c) => c, thief),
  ]) {
    await expect(pouch(f).createCheckout(order)).rejects.toMatchObject({ code: "MISMATCH" });
  }
});

it("tries again once with the same checkout when the connection drops", async () => {
  const ok = server();
  const f = vi.fn(ok).mockRejectedValueOnce(new TypeError("dropped"));
  await pouch(f).createCheckout(order);
  expect(f).toHaveBeenCalledTimes(2);
  expect(f.mock.calls[0]?.[1]?.body).toBe(f.mock.calls[1]?.[1]?.body);
  const down = vi.fn().mockRejectedValue(new TypeError("down"));
  await expect(pouch(down).createCheckout(order)).rejects.toMatchObject({ code: "OFFLINE" });
});

it("refuses amounts that aren't exact text, and passes on what the server said", async () => {
  for (const amountUsd of ["1e3", "-1", "1.0000001", "", "1,000"]) {
    await expect(pouch(server()).createCheckout({ ...order, amountUsd })).rejects.toMatchObject({
      code: "BAD_REQUEST",
    });
  }
  const no = async () => Response.json({ error: { code: "UNAUTHORIZED", message: "No." } }, { status: 401 });
  await expect(pouch(no).createCheckout(order)).rejects.toMatchObject({ code: "UNAUTHORIZED", status: 401 });
});

it("reads what became of a checkout", async () => {
  const id = `0x${"05".repeat(32)}`;
  const payment = { txHash: id, payer: account, token: account, amount: "12500000" };
  const read = (usdMicros: string, expiry: string, paid: unknown) =>
    pouch(async () => Response.json({ checkout: { usdMicros, order: "8812", expiry }, payment: paid })).getCheckout(id);
  expect(await read("12500000", "1", payment)).toMatchObject({ status: "paid", amountUsd: "12.50" });
  expect(await read("5", "1", null)).toMatchObject({ status: "expired", amountUsd: "0.000005" });
  expect(await read("140000000", "99999999999", null)).toMatchObject({ status: "open", amountUsd: "140.00" });
});

it("accepts only messages Pouch signed", async () => {
  const body = JSON.stringify({ id: "evt_1", type: "test", createdAt: 1, data: {} });
  const now = Math.floor(Date.now() / 1_000);
  expect(SIGNATURE_HEADER).toBe("Pouch-Signature");
  expect(await verifyWebhook("whsec_a", await signWebhook("whsec_a", body, now), body)).toMatchObject({ id: "evt_1" });
  for (const [secret, at, text] of [
    ["whsec_b", now, body],
    ["whsec_a", now - 900, body],
    ["whsec_a", now, `${body} `],
  ] as const) {
    await expect(verifyWebhook("whsec_a", await signWebhook(secret, text, at), body)).rejects.toThrow();
  }
  await expect(verifyWebhook("whsec_a", null, body)).rejects.toThrow();
});
