import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import axe from "axe-core";
import { JSDOM } from "jsdom";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { AAPL, CAFE, KOFI, MSFT, sampleHome, soldForDisplay, TSLA } from "../src/components/site/samples";

vi.mock("@fontsource-variable/fraunces/opsz-italic.css", () => ({}));
vi.mock("../src/styles/site.css", () => ({}));

const web = fileURLToPath(new URL("..", import.meta.url));

describe("the public site (plan W1)", () => {
  let html = "";
  beforeAll(async () => {
    const { default: Page } = await import("../src/app/page");
    html = renderToStaticMarkup(<Page />);
  });

  it("TC: axe finds no serious or critical issue (contrast is checked in a browser)", async () => {
    const dom = new JSDOM(
      `<!doctype html><html lang="en"><head><title>Pouch</title></head><body class="pouch">${html}</body></html>`,
      { runScripts: "outside-only", pretendToBeVisual: true },
    );
    dom.window.eval(axe.source);
    const run = (dom.window as unknown as { axe: typeof axe }).axe.run;
    const result = await run(dom.window.document, { rules: { "color-contrast": { enabled: false } } });
    const serious = result.violations.filter((v) => v.impact === "serious" || v.impact === "critical");
    expect(serious.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(" | ")}`)).toEqual([]);
    dom.window.close();
  }, 30_000);

  it("W1.4 shows no sample price from the prototype", () => {
    const proto = readFileSync(join(web, "../../docs/brand/web/site.js"), "utf8");
    const prices = [...proto.matchAll(/\b(?:priceE2|p): (\d+)n/g)].map(
      (m) => `${m[1]?.slice(0, -2)}.${m[1]?.slice(-2)}`,
    );
    expect(prices.length).toBeGreaterThan(4);
    for (const p of prices) expect(html).not.toContain(p);
  });

  it("names the network, the stocks and the signature, and says who pays the network fee", () => {
    expect(html).toContain("Built on X Layer");
    expect(html).toContain("xStocks");
    expect(html).toContain("ML-DSA-65");
    expect(html).toContain("Pouch pays the network fee");
    expect(html).not.toContain("under a cent");
  });

  it("credits the phone frame, and never links into the unfinished app", () => {
    expect(html).toContain("https://creativecommons.org/licenses/by/4.0/");
    expect(html).toContain("sketchfab.com/Ranguel");
    const local = [...html.matchAll(/href="([^"]*)"/g)]
      .map((m) => m[1] ?? "")
      .filter((h) => !/^(https:|\/site\/)/.test(h));
    for (const h of local) expect(h).toMatch(/^#[a-z]+$/);
    for (const h of local) expect(html, h).toContain(`id="${h.slice(1)}"`);
  });

  it("the first answer is open and answers close each other", () => {
    expect(html.match(/<details[^>]*name="faq"/g)?.length).toBe(7);
    expect(html.match(/<details[^>]*open/g)?.length).toBe(1);
    expect(html).toMatch(/<details[^>]*open[^>]*>.*?Is Pouch a bank\?/);
  });

  it("the sample maths rounds against the payer", () => {
    expect(CAFE.feeUsdcRaw).toBe(120_000n);
    expect(CAFE.soldRaw).toBe(120_600_000_000_000_000n); // $24.12 at $200
    expect(CAFE.keepRaw + CAFE.soldRaw).toBe(AAPL.raw);
    expect(KOFI.soldRaw).toBe(83_750_000_000_000_000n); // $25.125 at $300
    expect(soldForDisplay(120_600_000_000_000_001n)).toBe(120_700_000_000_000_000n);
    expect(sampleHome([]).spendableUsdcRaw).toBe(6_500_000_000n);
    expect(sampleHome([CAFE, KOFI]).stocks.map((s) => s.raw)).toEqual([CAFE.keepRaw, MSFT.raw, KOFI.keepRaw]);
    expect(TSLA.raw).toBe(5_000_000_000_000_000_000n);
  });
});
