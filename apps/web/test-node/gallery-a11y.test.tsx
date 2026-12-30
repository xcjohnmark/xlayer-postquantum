import axe from "axe-core";
import { JSDOM } from "jsdom";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { Gallery } from "../src/app/gallery/Gallery";

/**
 * TC8.4: axe on the component gallery finds no serious or critical issue. jsdom has no layout, so colour contrast is
 * checked separately (TC8.5, the design session's measured token pairs); every other rule runs.
 */
describe("the component gallery passes axe (TC8.4)", () => {
  it("has no serious or critical violations", async () => {
    const body = renderToStaticMarkup(<Gallery />);
    const dom = new JSDOM(
      `<!doctype html><html lang="en"><head><title>Gallery · Pouch</title></head><body class="pouch">${body}</body></html>`,
      { runScripts: "outside-only", pretendToBeVisual: true },
    );
    dom.window.eval(axe.source);
    const run = (dom.window as unknown as { axe: typeof axe }).axe.run;
    const result = await run(dom.window.document, {
      rules: { "color-contrast": { enabled: false } },
      resultTypes: ["violations"],
    });
    const serious = result.violations
      .filter((v) => v.impact === "serious" || v.impact === "critical")
      .map((v) => `${v.id} (${v.impact}): ${v.nodes.map((n) => n.target.join(" ")).join(" | ")}`);
    expect(serious).toEqual([]);
    dom.window.close();
  }, 30_000);
});
