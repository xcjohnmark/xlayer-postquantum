// @vitest-environment jsdom
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { formatUsd, pouchFee, STOCKS } from "@app/shared";
import axe from "axe-core";
import { act, type ReactElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import Page from "../src/app/page";
import { keeps } from "../src/components/OrderReview";
import { Checkout } from "../src/components/site/Checkout";
import { CHECKS } from "../src/components/site/checks";
import { FeeTry } from "../src/components/site/FeeTry";
import { Pane } from "../src/components/site/Pane";
import { Player } from "../src/components/site/Player";
import { Stages } from "../src/components/site/Stages";
import { SupportedStocks } from "../src/components/site/SupportedStocks";
import {
  AAPL,
  CAFE_ADDRESS,
  HOME,
  PAID_WITH,
  payOrder,
  RATES,
  sampleHistory,
  soldFor,
} from "../src/components/site/samples";
import { EXPLORE } from "../src/components/site/stagesList";
import { Through } from "../src/components/site/Through";
import { find } from "../src/components/site/tour";
import { docPlaces } from "../src/lib/docs";
import { spendableOf } from "../src/lib/paying";
import { assetsThen } from "../src/lib/worth";
import { SCREENS } from "../src/routes";

vi.mock("../src/styles/site.css", () => ({}));
vi.mock("next/link", () => ({
  default: ({ prefetch: _, ...p }: { prefetch?: boolean } & React.ComponentProps<"a">) => <a {...p} />,
}));

const root = join(import.meta.dirname, "../../..");
const html = renderToStaticMarkup(<Page />);
/** The same inside a test that runs on a pretend clock, which axe can't wait on. */
const quick = async (el: Element) => {
  vi.useRealTimers();
  const found = await serious(el);
  vi.useFakeTimers();
  return found;
};
const serious = async (root: Element) => {
  const { violations } = await axe.run(root, { rules: { "color-contrast": { enabled: false } } });
  return violations
    .filter((v) => v.impact === "serious" || v.impact === "critical")
    .map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(" | ")}`);
};

describe("the public page (plan W1)", () => {
  afterEach(() => {
    document.body.innerHTML = "";
  });

  it("axe finds no serious or critical issue (contrast is checked in a browser)", async () => {
    document.documentElement.lang = "en";
    document.title = "Pouch";
    document.body.innerHTML = html;
    expect(await serious(document.body)).toEqual([]);
  }, 30_000);

  it("has one main heading, and every section says what it is", () => {
    document.body.innerHTML = html;
    // The phones are pictures: hidden from screen readers, headings and all.
    const heads = [...document.querySelectorAll("h1")].filter((h) => !h.closest('[aria-hidden="true"]'));
    expect(heads.map((h) => h.textContent)).toEqual(["Spend your stocks like cash"]);
    for (const s of document.querySelectorAll("main > section")) {
      expect(s.getAttribute("aria-label") ?? s.querySelector("h1, h2")?.textContent, s.id).toBeTruthy();
    }
  });

  it("every link leads to a screen of the app, a page of the docs or a part of this page", () => {
    const links = [...html.matchAll(/href="([^"]*)"/g)].map((m) => m[1] ?? "").filter((h) => !h.startsWith("/logos/"));
    expect(links.length).toBeGreaterThan(12);
    const screens = new Set<string>(SCREENS.map((s) => s.path));
    const docLinks = docPlaces();
    for (const h of links) {
      if (h.startsWith("#")) expect(html, h).toContain(`id="${h.slice(1)}"`);
      else if (h.startsWith("/docs")) expect(docLinks, h).toContain(h);
      else if (h.startsWith("https://")) expect(CHECKS.map((c) => c.href) as string[], h).toContain(h);
      // Inside a phone, a stock leads to its own screen: the phone keeps those clicks (below).
      else expect(screens.has(h) || /^\/stocks\/0x[0-9a-f]{40}$/.test(h), h).toBe(true);
    }
  });

  it("each fact about who controls the money leads to a public file that is there, and that says so", () => {
    for (const { href, title } of CHECKS) {
      const [, path = ""] = /\/xlayer-postquantum\/blob\/main\/(.+)$/.exec(href) ?? [];
      expect(existsSync(join(root, path)), `${title}: ${path}`).toBe(true);
    }
    const code = (path: string) => readFileSync(join(root, path), "utf8");
    expect(code("contracts/src/QuantumAccount.sol")).toContain("There is no owner, admin or upgrade path.");
    expect(code("contracts/test/QuantumAccount.t.sol")).toContain("function test_anyoneCanSubmitASignedPayment()");
    expect(code("apps/web/src/lib/vault.ts")).toContain("never stored in the clear");
  });

  it("has one solid button in any section, outside the panels people can press", () => {
    document.body.innerHTML = html;
    for (const s of document.querySelectorAll("main > section")) {
      const solid = [...s.querySelectorAll(".btn-primary")].filter((b) => !b.closest(".phone, .pane-box"));
      expect(solid.length, s.id).toBeLessThanOrEqual(1);
    }
    expect(document.querySelector(".site-top .btn")).toBeNull();
  });

  it("says what must be said: the network, the issuer, the signature, who can't use it, and that the money is made up", () => {
    for (const words of [
      "Built on X Layer",
      "Backed Assets (JE) Limited",
      "not shares in the company",
      "Not available to US persons",
      "ML-DSA-65",
      "are examples",
      "Pouch pays them",
    ]) {
      expect(html).toContain(words);
    }
  });

  it("claims nothing that isn't so (brand.md §1.6)", () => {
    const text = html.replace(/<[^>]*>/g, " ");
    for (const no of [
      /partner/i,
      /\bshop\b/i,
      /\bprofits?\b/i,
      /\bgains?\b/i,
      /\bfirst\b.*\bever\b/i,
      /coming soon/i,
    ]) {
      expect(text).not.toMatch(no);
    }
    // "Quantum-safe" is only ever said of who can move money out of an account (§1.7).
    expect(text.match(/quantum-safe/gi)?.length).toBeLessThanOrEqual(6);
  });

  it("the first answer is open, and opening another closes it", () => {
    expect(html.match(/<details[^>]*name="help"/g)?.length).toBe(6);
    expect(html.match(/<details[^>]*open/g)?.length).toBe(1);
    expect(html).toMatch(/<details[^>]*open[^>]*>.*?Is Pouch a bank\?/);
  });

  it("names no price as current before one is read, and says the amounts at the top are an example", () => {
    const hero = html.slice(html.indexOf('class="hero'), html.indexOf('class="from"'));
    expect(hero).toContain("The amounts held are an example.");
    expect(hero).not.toMatch(/\$\d|Live prices|Last prices/);
  });

  it("lists every supported stock once for a screen reader, however many copies go by", () => {
    document.body.innerHTML = html;
    const lists = [...document.querySelectorAll(".strip ul")];
    expect(lists.length).toBeGreaterThan(2);
    expect(lists.filter((l) => l.getAttribute("aria-hidden") !== "true")).toHaveLength(1);
    for (const l of lists) expect(l.children).toHaveLength(STOCKS.length);
  });

  it("needs no style attribute, which the Content-Security-Policy would drop", () => {
    expect(html).not.toMatch(/\sstyle="/);
  });
});

describe("the sample money follows the app's own rules", () => {
  it("rounds against the payer, and shows what is left from the order itself", () => {
    expect(pouchFee(24_000_000n)).toBe(120_000n);
    const sold = soldFor(24_000_000n, AAPL);
    expect(sold * AAPL.priceE8).toBeGreaterThanOrEqual(24_120_000n * 10n ** 20n);
    expect((sold - 1n) * AAPL.priceE8).toBeLessThan(24_120_000n * 10n ** 20n);
    expect(keeps(payOrder(24_000_000n), RATES)?.value).toBe("9.929 AAPL");
  });

  it("the balance on the phone is the one Home would show, and the line ends on it", () => {
    const { moments } = sampleHistory("1D", 1_800_000_000);
    const end = moments.at(-1);
    expect(HOME.kind === "ready" && HOME.spendableUsdcRaw).toBe(end && spendableOf(assetsThen(end)));
  });

  it("what goes into the pouch pays for what comes out, and its fee, to the last unit", () => {
    for (const { stock, usdcRaw } of PAID_WITH) {
      const due = (usdcRaw + pouchFee(usdcRaw)) * 10n ** 20n;
      const sold = soldFor(usdcRaw, stock);
      expect(sold * stock.priceE8).toBeGreaterThanOrEqual(due);
      expect((sold - 1n) * stock.priceE8).toBeLessThan(due);
    }
  });
});

describe("the phone and the panels on the page (plan W2.1)", () => {
  let root: Root;
  let box: HTMLElement;
  const calls = vi.fn();
  const text = () => box.textContent ?? "";
  const pass = (ms: number) => act(async () => vi.advanceTimersByTimeAsync(ms));
  const show = (el: ReactElement) => act(async () => root.render(el));
  /** What the finger does: presses the real control with these words. */
  const tap = async (words: string) => {
    const e = find(box, words);
    if (!e) throw new Error(`No "${words}" in: ${text()}`);
    await act(async () => e.click());
  };

  beforeEach(() => {
    vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
    vi.useFakeTimers();
    calls.mockClear();
    for (const name of ["fetch", "XMLHttpRequest", "WebSocket", "EventSource", "indexedDB"]) {
      vi.stubGlobal(
        name,
        new Proxy(function refused() {}, {
          apply: () => calls(name),
          construct: () => ({ used: calls(name) }),
          get: () => calls(name),
        }),
      );
    }
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(calls);
    vi.stubGlobal("matchMedia", () => ({ matches: true, addEventListener() {}, removeEventListener() {} }));
    for (const name of ["IntersectionObserver", "ResizeObserver"]) {
      vi.stubGlobal(
        name,
        class {
          observe() {}
          disconnect() {}
        },
      );
    }
    HTMLCanvasElement.prototype.getContext = () => null;
    box = document.body.appendChild(document.createElement("main"));
    root = createRoot(box);
  });
  afterEach(async () => {
    await act(async () => root.unmount());
    box.remove();
    vi.useRealTimers();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    expect(calls).not.toHaveBeenCalled();
  });

  it("pays: the sheet comes from the order, and nothing says Paid before it has landed (R18, R22)", async () => {
    await show(<Player start="amount" theme="dark" />);
    await tap("2");
    await tap("4");
    await tap("Continue");
    expect(text()).toContain("$24.00 USDC");
    expect(text()).toContain("$0.12 USDC");
    expect(text().toLowerCase()).toContain(CAFE_ADDRESS.slice(-4));
    await tap("Pay $24.00");
    await pass(950);
    expect(text()).toContain("Confirming on X Layer");
    expect(text()).not.toContain("Paid");
    await pass(1_400);
    expect(text()).toContain("Paid");
    expect(text()).toContain("9.929 AAPL");
    await tap("Done");
    expect(text()).toContain("Spendable");
  });

  it("the panel sells what the amount needs from the stock chosen, and shows what is left", async () => {
    await show(<Pane show="pay" />);
    for (const [amount, from, sold, left] of [
      ["$24", "AAPL", "0.0709 AAPL", "9.929 AAPL"],
      ["$120", "NVDA", "0.6347 NVDA", "11.3652 NVDA"],
      ["$5", "SPY", "0.0073 SPY", "2.9926 SPY"],
    ] as const) {
      await tap(amount);
      await tap(from);
      expect(text()).toContain(`You sell about${sold}`);
      expect(text()).toContain(left);
    }
    await tap("Pay $5.00");
    await pass(900);
    expect(text()).toContain("Confirming on X Layer");
    expect(text()).not.toContain("Paid");
    await pass(1_200);
    expect(text()).toContain("Paid");
    await tap("Try another");
    expect(find(box, "Pay $5.00")).toBeDefined();
  });

  it("types an amount with the app's own keypad, and won't go past what it holds", async () => {
    await show(<Player start="amount" theme="dark" />);
    expect(find(box, "Continue")).toBeUndefined();
    await tap("2");
    await tap("4");
    expect(text()).toContain("You keep about 9.929 AAPL");
    await tap("Continue");
    expect(text()).toContain("Check this payment");
    await show(<Player key="again" start="amount" theme="dark" />);
    for (const k of "9999") await tap(k);
    expect(find(box, "Continue")).toBeUndefined();
    expect(text()).toContain("You can spend up to");
  });

  it("brings stocks in, and ends at Home", async () => {
    await show(<Player start="where" theme="dark" />);
    await tap("In OKX Wallet");
    await tap("Connect");
    await pass(1_000);
    await tap("Move");
    expect(text()).not.toContain("In your Pouch");
    await pass(5_000);
    expect(text()).toContain("In your Pouch");
    expect(text()).toContain("$7,720.00");
    await tap("Go to Home");
    expect(text()).toContain("Spendable");
  });

  it("changes the chart's range by the words on the button, and keeps every link inside the phone", async () => {
    await show(<Player start="home" theme="light" />);
    const before = location.href;
    for (const r of ["1W", "1M", "4D", "1D"]) {
      await tap(r);
      expect(box.querySelector('.ranges [aria-pressed="true"]')?.textContent).toBe(r);
    }
    await act(async () => box.querySelector<HTMLAnchorElement>('a[href^="/stocks/"]')?.click());
    expect(location.href).toBe(before);
    await tap("Pay");
    expect(text()).toContain("$0");
  });

  it("sends the stock itself, in the phone and in the panel", async () => {
    await show(<Player start="send" theme="light" />);
    for (const k of ["2", "Decimal point", "5"]) await tap(find(box, k) ? k : ".");
    await tap("Continue");
    expect(text()).toContain("2.5 NVDA");
    await tap("Send 2.5 NVDA");
    await pass(2_400);
    expect(text()).toContain("Sent");
    await show(<Pane show="send" />);
    await tap("5 NVDA");
    expect(text()).toContain("0.0250 NVDA");
    await tap("Send 5 NVDA");
    await pass(2_100);
    expect(text()).toContain("Sent");
    expect(text()).toContain("Ada");
  });

  it("shows a code at the counter, then Paid once someone has paid", async () => {
    await show(<Pane show="till" />);
    expect(text()).toContain("$9.50");
    expect(text()).not.toContain("Paid");
    await pass(3_700);
    expect(text()).toContain("Paid");
  });

  it("has the app's own tabs under its three places, and they lead to each other", async () => {
    await show(<Player start="home" theme="light" />);
    await tap("Stocks");
    expect(box.querySelector('.nav [aria-current="page"]')?.textContent).toBe("Stocks");
    await tap("Activity");
    expect(text()).toContain("Paid Café Mila");
    await tap("Home");
    expect(text()).toContain("Spendable");
  });

  it("opens one item of Explore at a time, each with a panel that says it is sample money", async () => {
    await show(<Stages items={EXPLORE} />);
    const heads = [...box.querySelectorAll<HTMLElement>("h3 > button")];
    for (const [i] of EXPLORE.entries()) {
      await act(async () => heads[i]?.click());
      expect(heads.map((b) => b.getAttribute("aria-expanded"))).toEqual(EXPLORE.map((_, n) => `${n === i}`));
      expect(box.querySelectorAll(".pane")).toHaveLength(1);
      expect(box.querySelector(".pane [inert], .pane [aria-hidden] button")).toBeNull();
      expect(box.querySelectorAll("h1")).toHaveLength(0);
      expect(text()).toContain("Sample money");
      expect(await quick(box)).toEqual([]);
    }
  });

  it("stops the moving strip by a button that says what it does, and the cards wait until they are seen", async () => {
    await show(<SupportedStocks />);
    const strip = box.querySelector(".strip");
    expect(strip?.hasAttribute("data-still")).toBe(false);
    await tap("Pause");
    expect(strip?.hasAttribute("data-still")).toBe(true);
    await tap("Play");
    expect(strip?.hasAttribute("data-still")).toBe(false);
    await show(<Through />);
    expect(box.querySelector(".through")?.hasAttribute("data-still")).toBe(true);
    await tap("Pause");
    expect(find(box, "Play")).toBeDefined();
  });

  it("the café's checkout says the money arrived only after it was paid", async () => {
    await show(<Checkout />);
    expect(text()).not.toContain("received");
    await tap("Pay with stocks");
    expect(text()).toContain("Confirming");
    await pass(1_400);
    expect(text()).toContain("Café Mila received $48.00");
  });

  it("is a picture with a name until someone clicks it", async () => {
    await show(<Player start="home" theme="light" />);
    const phone = box.querySelector(".phone");
    expect(phone?.getAttribute("role")).toBe("img");
    expect(phone?.getAttribute("aria-label")).toMatch(/^Pouch on a phone: /);
    expect(box.querySelector(".phone-screen")?.hasAttribute("inert")).toBe(true);
  });

  it("the slider's fee is half a percent of any amount", async () => {
    await show(<FeeTry />);
    const input = box.querySelector("input") as HTMLInputElement;
    for (const [dollars, fee] of [
      [5n, 25_000n],
      [1_000n, 5_000_000n],
    ] as const) {
      await act(async () => {
        Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set?.call(input, `${dollars}`);
        input.dispatchEvent(new Event("input", { bubbles: true }));
      });
      expect(text()).toContain(formatUsd(fee));
      expect(input.getAttribute("aria-valuetext")).toBe(`${formatUsd(dollars * 1_000_000n)}, fee ${formatUsd(fee)}`);
    }
  });
});
