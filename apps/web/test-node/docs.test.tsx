// @vitest-environment jsdom
// The public docs (brand.md §10.4): every page can be shown, every link leads somewhere, and nothing internal leaks in.

import { existsSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { formatUsd, MAX_ORDER_USDC, pouchFee, STOCKS, type StockConfig } from "@app/shared";
import axe from "axe-core";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it } from "vitest";
import { DocPage, docMetadata } from "../src/components/Docs";
import { displayTicker } from "../src/lib/display";
import { docHref, docPages, docPath, docPlaces } from "../src/lib/docs";
import { REWRITES, SCREENS } from "../src/routes";

const root = join(import.meta.dirname, "../../..");
const pages = docPages().map((p) => ({ ...p, html: renderToStaticMarkup(<DocPage slug={p.slug} />) }));
const text = (html: string) => html.replace(/<pre[\s\S]*?<\/pre>/g, " ").replace(/<[^>]*>/g, " ");

describe("the public docs", () => {
  afterEach(() => {
    document.body.innerHTML = "";
  });

  it("lists every file in docs/public once", () => {
    const files = readdirSync(join(root, "docs/public")).filter((f) => f.endsWith(".md") && f !== "SUMMARY.md");
    expect(pages.map((p) => `${p.slug}.md`).sort()).toEqual(files.sort());
  });

  it("every link leads to a page, a part of a page, a screen of the app or an outside https address", () => {
    const places = docPlaces();
    const screens = new Set<string>([...SCREENS.map((s) => s.path), ...REWRITES.map((r) => r.from)]);
    for (const p of pages) {
      for (const [, h = ""] of p.html.matchAll(/<a[^>]* href="([^"]*)"/g)) {
        if (h === "#main" || h === "/") continue;
        if (h.startsWith("/docs")) expect(places, `${p.slug}: ${h}`).toContain(h);
        else if (h.startsWith("/")) expect(screens.has(h), `${p.slug}: ${h}`).toBe(true);
        else expect(h, p.slug).toMatch(/^https:\/\//);
      }
    }
    expect(docHref("pay.md#after-you-pay")).toBe("/docs/pay#after-you-pay");
    expect(docHref("https://usepouch.xyz/bring")).toBe("/bring");
  });

  it("a file it points to on GitHub is in the repository, and never an internal plan", () => {
    for (const p of pages) {
      expect(p.html, p.slug).not.toMatch(/docs\/(plan|setup-plan|submission|product|technical)/);
      for (const [, path = ""] of p.html.matchAll(/xlayer-postquantum\/(?:tree|blob)\/main\/([^"]+)"/g)) {
        expect(existsSync(join(root, path)), path).toBe(true);
      }
    }
  });

  it("each page has one title, its own address and words for search", () => {
    for (const p of pages) {
      document.body.innerHTML = p.html;
      expect([...document.querySelectorAll("h1")].map((h) => h.textContent)).toHaveLength(1);
      const meta = docMetadata(p.slug);
      expect(meta.description?.length, p.slug).toBeGreaterThan(40);
      expect(meta.alternates?.canonical).toBe(`https://usepouch.xyz${docPath(p.slug)}`);
      const ids = [...document.querySelectorAll("[id]")].map((e) => e.id);
      expect(new Set(ids).size, p.slug).toBe(ids.length);
    }
  });

  it("says what brand.md allows and no more (§1.5 to §1.7)", () => {
    for (const p of pages) {
      const said = text(p.html);
      for (const no of [
        /partner/i,
        /\bshops?\b/i,
        /\bprofits?\b/i,
        /\bgains?\b/i,
        /coming soon/i,
        /\b(the )?best\b/i,
      ]) {
        expect(said, p.slug).not.toMatch(no);
      }
    }
  });

  it("gives the same limit, fee and stocks as the code", () => {
    const said = (slug: string) => text(pages.find((p) => p.slug === slug)?.html ?? "");
    const and = (list: string[]) => `${list.slice(0, -1).join(", ")} and ${list.at(-1)}`;
    const tickers = (list: readonly StockConfig[]) => and(list.map((s) => displayTicker(s.ticker)).sort());
    const limit = formatUsd(MAX_ORDER_USDC).replace(".00", "");
    for (const slug of ["pay", "security", "business", "developers"]) expect(said(slug), slug).toContain(limit);
    expect(said("fees")).toContain(`the fee is ${formatUsd(pouchFee(120_000_000n))}`);
    expect(said("bring")).toContain(tickers(STOCKS));
    // At night only stocks with a Chainlink feed trade; the others wait for the market (lib/relay.ts).
    expect(said("hours")).toContain(tickers(STOCKS.filter((s) => s.feed)));
    expect(said("hours")).toContain(`${tickers(STOCKS.filter((s) => !s.feed))} wait for the market`);
  });

  it("axe finds no serious or critical issue (contrast is checked in a browser)", async () => {
    document.documentElement.lang = "en";
    document.title = "Pouch docs";
    for (const slug of ["hours", "developers"]) {
      document.body.innerHTML = pages.find((p) => p.slug === slug)?.html ?? "";
      const found = await axe.run(document.body, { rules: { "color-contrast": { enabled: false } } });
      expect(found.violations.filter((v) => v.impact === "serious" || v.impact === "critical")).toEqual([]);
    }
  }, 30_000);
});
