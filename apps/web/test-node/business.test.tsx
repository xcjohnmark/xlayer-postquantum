import {
  type Business,
  businessId,
  type Checkout,
  CreateCheckoutSchema,
  checkoutId,
  checkoutRequest,
  parseScanned,
  returnsTo,
  signWebhook,
  toWire,
  websiteHost,
} from "@app/shared";
import { renderToStaticMarkup } from "react-dom/server";
import * as v from "valibot";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Pouch, SIGNATURE_HEADER, verifyWebhook } from "../../../packages/sdk/src/index";
import { PayWithStocks } from "../../../packages/sdk/src/react";
import { CheckoutSummary } from "../src/app/checkout-link/CheckoutLink";
import { destination } from "../src/components/ScanScreen";
import { comeBackTo, takeNext } from "../src/lib/device";
import { docCode } from "../src/lib/docs";

/** The code in docs/public/developers.md, in its order. */
const [INSTALL = "", CREATE = "", REACT = "", HOOK = "", READ = "", CURL = ""] = docCode("developers");

const account = `0x${"ab".repeat(20)}` as const;
const business: Business = { account, name: "Kicks", website: "kicks.example", issuedAt: 1n };
const checkout: Checkout = {
  business: businessId(business),
  usdMicros: 140_000_000n,
  order: "8812",
  returnUrl: "",
  expiry: 1_900_000_000n,
  salt: `0x${"05".repeat(32)}`,
};
const id = checkoutId(checkout);
afterEach(() => vi.unstubAllGlobals());

/** Runs a piece of the guide as a developer would, with its imports handed in. */
const run = (code: string, given: Record<string, unknown>, result: string) => {
  const body = code.replace(/^import .*$/gm, "").replace(/^export /gm, "");
  const AsyncFunction = (async () => {}).constructor as new (...a: string[]) => (...a: unknown[]) => Promise<unknown>;
  return new AsyncFunction(...Object.keys(given), `${body}\nreturn ${result};`)(...Object.values(given));
};

describe("the developer guide runs as written", () => {
  const env = {
    POUCH_API_KEY: `pouch_live_${"1".repeat(64)}`,
    POUCH_ACCOUNT: account,
    POUCH_WEBHOOK_SECRET: "whsec_x",
  };

  it("makes and reads a checkout", async () => {
    vi.stubGlobal("fetch", async (_: string, init: RequestInit) => {
      if (!init.body) return new Response(toWire({ checkout, payment: null }));
      const b = JSON.parse(String(init.body));
      const terms = { ...b, usdMicros: BigInt(b.usdMicros), expiry: BigInt(b.expiry), business: checkout.business };
      return new Response(toWire({ id: checkoutId(terms), business }));
    });
    const given = { Pouch, process: { env } };
    expect(await run(CREATE, given, "checkout.url")).toMatch(/^https:\/\/usepouch\.xyz\/checkout\/0x[0-9a-f]{64}$/);
    expect(await run(`${CREATE}\n${READ}`, given, "status")).toBe("open");
  });

  it("marks an order paid only from a message Pouch signed", async () => {
    const markOrderPaid = vi.fn();
    const POST = (await run(HOOK, { verifyWebhook, SIGNATURE_HEADER, markOrderPaid, process: { env } }, "POST")) as (
      r: Request,
    ) => Promise<Response>;
    const body = JSON.stringify({ id: "evt_1", type: "payment.settled", data: { order: "8812", checkoutId: id } });
    const send = async (secret: string) =>
      new Request("https://kicks.example/pouch", {
        method: "POST",
        headers: { "Pouch-Signature": await signWebhook(secret, body, Math.floor(Date.now() / 1_000)) },
        body,
      });
    await expect(POST(await send("whsec_other"))).rejects.toThrow();
    expect(markOrderPaid).not.toHaveBeenCalled();
    expect((await POST(await send("whsec_x"))).status).toBe(200);
    expect(markOrderPaid).toHaveBeenCalledExactlyOnceWith("8812", id);
  });

  it("sends the API what it accepts, and names files that exist", () => {
    const sent = /-d '(.*)'$/s.exec(CURL)?.[1]?.replace(/'\$\(\(.*?\)\)'/, "1900000000") ?? "";
    expect(v.parse(CreateCheckoutSchema, JSON.parse(sent))).toMatchObject({ usdMicros: 140_000_000n, order: "8812" });
    expect(INSTALL).toContain("https://usepouch.xyz/sdk/pouch-sdk.tgz");
    expect(REACT).toContain("@pouch/sdk/react");
    expect(renderToStaticMarkup(<PayWithStocks href="https://a.example/x" />)).toMatch(
      /^<a href="https:\/\/a\.example\/x".*>Pay with stocks<\/a>$/,
    );
  });
});

describe("the checkout page", () => {
  it("names the business, the amount and the account, and says the name is its own", () => {
    const stored = { checkout, payment: null, seller: { business, recoveryHash: id, publicKey: id, signature: id } };
    const html = renderToStaticMarkup(<CheckoutSummary stored={stored} />);
    for (const text of ["Pay Kicks", "$140.00", "For 8812", "kicks.example", "hasn&#x27;t checked them"]) {
      expect(html).toContain(text);
    }
  });

  it("is paid as a request nobody can change, once", () => {
    expect(checkoutRequest(checkout, account)).toMatchObject({
      recipient: account,
      usdMicros: 140_000_000n,
      reusable: false,
    });
  });

  it("opens from a scanned code, and only from Pouch's own site", () => {
    expect(destination(parseScanned(`https://usepouch.xyz/checkout/${id}`))).toEqual({ go: `/checkout/${id}` });
    expect(destination(parseScanned(`https://usepouch.example/checkout/${id}`))).toHaveProperty("no");
    expect(destination(parseScanned("https://usepouch.xyz/checkout/123456"))).toHaveProperty("no");
  });

  it("reads a website however it is typed, and returns customers only there", () => {
    for (const typed of ["kicks.example", "www.kicks.example", "https://www.kicks.example/about"]) {
      expect(websiteHost(typed)).toBe("kicks.example");
    }
    for (const no of ["kicks", "http://kicks.example", "127.0.0.1", "kicks.example:8443"]) {
      expect(websiteHost(no)).toBeNull();
    }
    expect(returnsTo("https://www.kicks.example/thanks", "kicks.example")).toBe(true);
    expect(returnsTo("https://pay.kicks.example/thanks", "kicks.example")).toBe(true);
    expect(returnsTo("https://notkicks.example/thanks", "kicks.example")).toBe(false);
  });

  it("is returned to after making an account, and nothing else is", () => {
    const kept = new Map<string, string>();
    vi.stubGlobal("sessionStorage", {
      getItem: (k: string) => kept.get(k) ?? null,
      setItem: (k: string, x: string) => kept.set(k, x),
      removeItem: (k: string) => kept.delete(k),
    });
    comeBackTo(`/checkout/${id}`);
    expect(takeNext()).toBe(`/checkout/${id}`);
    comeBackTo("/checkout/../evil");
    expect(takeNext()).toBe("/home");
  });
});
