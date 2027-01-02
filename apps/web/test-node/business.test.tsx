import {
  type Business,
  businessId,
  type Checkout,
  checkoutId,
  checkoutRequest,
  parseScanned,
  returnsTo,
  websiteHost,
} from "@app/shared";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { CheckoutSummary } from "../src/app/checkout-link/CheckoutLink";
import { destination } from "../src/components/ScanScreen";
import { comeBackTo, takeNext } from "../src/lib/device";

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
