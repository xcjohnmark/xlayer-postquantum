import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { notOffered, StockFacts } from "../src/components/CountryScreen";
import { wayBack } from "../src/components/LeaveScreen";
import { codeWorks } from "../src/components/SecurityScreen";
import { comeBackTo, countries, forgetEverything, loadTerms, saveTerms, signOut, takeNext } from "../src/lib/device";
import { newRecovery, recoveryFile } from "../src/lib/vault";

/** Object.keys() lists a real Storage's entries, so this does too. */
const storage = () => {
  const s = {} as Record<string, string>;
  const hidden = {
    getItem: (k: string) => (Object.hasOwn(s, k) ? s[k] : null),
    setItem: (k: string, v: string) => {
      s[k] = v;
    },
    removeItem: (k: string) => {
      delete s[k];
    },
  };
  for (const [k, value] of Object.entries(hidden)) Object.defineProperty(s, k, { value, enumerable: false });
  return s as unknown as Storage;
};
beforeEach(() => {
  vi.stubGlobal("localStorage", storage());
  vi.stubGlobal("sessionStorage", storage());
});

const link = `/pay/0x${"ab".repeat(32)}`;

describe("what this browser remembers", () => {
  it("keeps the country, and ignores anything that isn't one", () => {
    expect(loadTerms()).toBeNull();
    saveTerms("NG");
    expect(loadTerms()?.country).toBe("NG");
    localStorage.setItem("pouch.terms", '{"v":1,"country":"<b>"}');
    expect(loadTerms()).toBeNull();
  });

  it("returns only to a payment request after signing up, and only once", () => {
    comeBackTo(link);
    expect(takeNext()).toBe(link);
    expect(takeNext()).toBe("/home");
    for (const bad of ["https://evil.example", "//evil.example", `${link}/../../x`, "/settings/delete"]) {
      comeBackTo(bad);
      expect(takeNext()).toBe("/home");
      sessionStorage.setItem("pouch.next", bad);
      expect(takeNext()).toBe("/home");
    }
  });

  it("signing out keeps the records that stop a second payment; deleting removes all of Pouch and nothing else", () => {
    for (const k of ["pouch.account", "pouch.sent.0x01", "pouch-appearance", "other"]) localStorage.setItem(k, "1");
    signOut();
    expect(Object.keys(localStorage)).toEqual(["pouch.sent.0x01", "pouch-appearance", "other"]);
    forgetEverything();
    expect(Object.keys(localStorage)).toEqual(["other"]);
  });
});

describe("before an account is made", () => {
  it("lists every country by name, and knows where xStocks aren't offered", () => {
    const list = countries();
    expect(list).toHaveLength(245);
    expect(list.find((c) => c.code === "NG")?.name).toBe("Nigeria");
    expect(list.filter((c) => notOffered(c.code))).toHaveLength(14);
    expect(notOffered("NG")).toBe(false);
  });
  it("says what a stock token is and that there has been no outside audit", () => {
    const html = renderToStaticMarkup(<StockFacts />);
    expect(html).toContain("isn&#x27;t the share");
    expect(html).toContain("outside auditor");
  });
  it("warns a password account that the browser holds its only key", () => {
    expect(wayBack("password")).toContain("only in this browser");
    expect(wayBack("passkey")).toContain("opens this account again");
  });
});

it("the practice check accepts the right code, refuses another and waits for a whole one", async () => {
  const [mine, other] = await Promise.all([newRecovery(), newRecovery()]);
  const file = recoveryFile({ address: `0x${"01".repeat(20)}`, signerHash: `0x${"02".repeat(32)}` }, mine.code);
  expect(await codeWorks(file, mine.hash)).toBe(true);
  expect(await codeWorks(mine.code.toLowerCase(), mine.hash)).toBe(true);
  expect(await codeWorks(other.code, mine.hash)).toBe(false);
  expect(await codeWorks(mine.code.slice(5), mine.hash)).toBeUndefined();
});
