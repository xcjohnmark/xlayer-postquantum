import { type ActivityItem, CASH, formatUsd, STOCKS, WAD } from "@app/shared";
import type { ReactElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, expect, describe as group, it, vi } from "vitest";
import { describe, itemWords } from "../src/components/ActivityList";
import { Have, Mine, See } from "../src/components/Mine";
import { Keep, Money } from "../src/components/Money";
import { Moved } from "../src/components/Moved";
import { amountsHidden, hideAmounts } from "../src/lib/hidden";

// A server render never has a hidden amount, so here the choice is read the way the browser reads it.
vi.mock("react", async (real) => {
  const react = await real<typeof import("react")>();
  return { ...react, useSyncExternalStore: (_: unknown, now: () => unknown) => now() };
});

const kept = new Map<string, string>();
let path = "/home";
beforeEach(() => {
  kept.clear();
  path = "/home";
  vi.stubGlobal("localStorage", {
    getItem: (k: string) => kept.get(k) ?? null,
    setItem: (k: string, v: string) => kept.set(k, v),
    removeItem: (k: string) => kept.delete(k),
  });
  vi.stubGlobal("location", {
    get pathname() {
      return path;
    },
  });
  vi.stubGlobal("document", { documentElement: { dataset: {} } });
  hideAmounts(false);
});

const html = (el: ReactElement) => renderToStaticMarkup(el);
const marks = (s: string) => (s.match(/M[\d.]+ 1L/g) ?? []).length;
const [apple, other] = STOCKS as unknown as [(typeof STOCKS)[number], (typeof STOCKS)[number]];

group("hidden amounts (brand.md §5.4)", () => {
  it("are the person's choice, kept on this device", () => {
    expect(amountsHidden()).toBe(false);
    hideAmounts(true);
    expect([amountsHidden(), kept.get("pouch.hidden")]).toEqual([true, "1"]);
    hideAmounts(false);
    expect([amountsHidden(), kept.size]).toEqual([false, 0]);
  });

  it("last for the visit when the browser blocks storage", () => {
    vi.stubGlobal("localStorage", undefined);
    hideAmounts(true);
    expect(amountsHidden()).toBe(true);
  });

  it("on the website's sample Home change nothing in the app", () => {
    path = "/";
    hideAmounts(true);
    expect([amountsHidden(), kept.size]).toEqual([true, 0]);
    path = "/home";
    expect(amountsHidden()).toBe(false);
  });

  it("look and sound the same whatever the amount", () => {
    hideAmounts(true);
    const [small, large] = [5_000n, 98_765_432_100_000n].map((n) => html(<Money usdcRaw={n} size="xl" mine />));
    for (const s of [small, large]) {
      expect(marks(s ?? "")).toBe(5);
      expect(s).toContain("Amount hidden");
      expect(s).not.toMatch(/\$|dollars|cents/);
    }
    // Long balances are set smaller, which would say something too.
    expect(large).toBe(small);
  });

  it("show again with the eye, which says what it will do", () => {
    expect(html(<See />)).toContain('aria-label="Hide amounts"');
    hideAmounts(true);
    expect(html(<See />)).toContain('aria-label="Show amounts"');
  });

  it("bring the eye to a paying screen only while they are hidden", () => {
    const have = () =>
      html(
        <Have>
          You have <Mine>$5.00</Mine>
        </Have>,
      );
    expect(have()).toContain("$5.00");
    expect(have()).not.toContain("button");
    hideAmounts(true);
    expect(have()).not.toContain("$5.00");
    expect(have()).toContain("Show amounts");
  });

  it("leave the percentage, and never touch a price or an amount being signed", () => {
    hideAmounts(true);
    const moved = { usdcRaw: -18_000_000n, growthWad: (WAD * 9971n) / 10_000n, words: "past 24 hours" };
    const own = html(<Moved {...moved} mine />);
    expect(own).toContain("0.29%");
    expect(own).not.toContain("$18.00");
    expect(html(<Moved {...moved} />)).toContain("$18.00 (0.29%)");
    expect(html(<Money usdcRaw={24_000_000n} size="xl" />)).toContain("twenty-four dollars");
  });

  it("cover what stays after a payment", () => {
    const keep = () => html(<Keep left={{ label: "You keep about", value: "9.9288 AAPL" }} />);
    expect(keep()).toContain("9.9288");
    hideAmounts(true);
    expect(keep()).not.toContain("9.9288");
  });

  it("leave Activity's words, without a figure in them", () => {
    const base = { id: "a", time: 1_800_000_000, other: CASH.usdc, amount: 123_450_000n, token: CASH.usdc };
    const sold = [{ stock: apple.token, raw: WAD / 4n }];
    const items = [
      { ...base, kind: "paid", sold },
      { ...base, kind: "sold", sold },
      { ...base, kind: "swapped", sold, token: other.token, amount: WAD },
      { ...base, kind: "bought", token: other.token, amount: WAD, spent: { raw: 5_000_000n } },
      { ...base, kind: "received" },
    ] as unknown as ActivityItem[];
    for (const i of items) {
      const d = describe(i, "Kofi", true);
      expect(`${d.title} ${d.detail}`, i.kind).not.toMatch(/\d/);
      expect(describe(i, "Kofi").amount, i.kind).toMatch(/\d/);
    }
    expect(describe(items[0] as ActivityItem, "Kofi", true).detail).toBe("Sold AAPL");
    const words = itemWords([items[0] as ActivityItem], () => "Kofi", true);
    expect(words).toBe("Paid Kofi");
    expect(itemWords([items[0] as ActivityItem], () => "Kofi")).toContain(formatUsd(123_450_000n));
  });
});
