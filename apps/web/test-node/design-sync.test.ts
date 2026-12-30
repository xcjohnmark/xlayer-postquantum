import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { APP_ICONS, appIconName, constName, iconData, LOGO_DIR } from "../scripts/icons.mjs";
import * as generated from "../src/icons/generated";

/**
 * The app follows the design record in docs/brand/system, which the design session keeps changing. These tests fail
 * the build when the two drift, instead of letting a screen lose its styles or icons silently.
 */
const web = fileURLToPath(new URL("..", import.meta.url));
const system = fileURLToPath(new URL("../../../docs/brand/system/", import.meta.url));

function* walk(dir: string): Generator<string> {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) yield* walk(p);
    else if (p.endsWith(".tsx")) yield p;
  }
}

/** Class names in `className="…"` and in every string literal inside `className={…}`. */
function usedClasses(tsx: string): string[] {
  const out: string[] = [];
  for (const m of tsx.matchAll(/className=(?:"([^"]*)"|\{([^}]*)\})/g)) {
    // Inside braces, a literal compared with === or !== is a value being tested, not a class.
    const expr = (m[2] ?? "").replace(/[!=]==\s*"[^"]*"/g, "");
    const literals = m[1] !== undefined ? [m[1]] : [...expr.matchAll(/"([^"]*)"/g)].map((x) => x[1] ?? "");
    for (const l of literals) out.push(...l.split(/\s+/).filter(Boolean));
  }
  return out;
}

function definedClasses(css: string): Set<string> {
  const noUrls = css.replace(/url\([^)]*\)/g, "").replace(/\/\*[\s\S]*?\*\//g, "");
  return new Set([...noUrls.matchAll(/\.(-?[A-Za-z_][\w-]*)/g)].map((m) => m[1] as string));
}

describe("the app stays in sync with the design record", () => {
  it("the icons match docs/brand/system/assets/icons (run apps/web/scripts/icons.mjs after an icon change)", () => {
    const icons = iconData();
    const exported = generated as Record<string, unknown>;
    for (const i of icons) {
      expect(exported[constName(i.key)], i.key).toEqual({ key: i.key, regular: i.regular, fill: i.fill });
    }
    expect(Object.keys(exported).sort()).toEqual(icons.map((i) => constName(i.key)).sort());
  });

  it("the app icons are the brand record's, and the manifest names their real sizes (brand.md §11)", () => {
    for (const src of APP_ICONS) {
      const copy = readFileSync(join(web, "public/icons", appIconName(src)));
      expect(copy.equals(readFileSync(join(LOGO_DIR, src))), src).toBe(true);
    }
    const manifest = JSON.parse(readFileSync(join(web, "public/manifest.webmanifest"), "utf8")) as {
      icons: { src: string; sizes: string; purpose: string }[];
      theme_color: string;
    };
    expect(manifest.theme_color).toBe("#0A1015");
    expect(manifest.icons.map((i) => i.purpose).sort()).toEqual(["any", "any", "maskable", "maskable"]);
    for (const icon of manifest.icons) {
      const png = readFileSync(join(web, "public", icon.src));
      // PNG header: width and height are the big-endian words at bytes 16 and 20.
      expect(`${png.readUInt32BE(16)}x${png.readUInt32BE(20)}`, icon.src).toBe(icon.sizes);
    }
  });

  it("the site's phone frame ships with its credit, both from the design record (plan W1.4)", () => {
    for (const f of ["iphone-17-pro.webp", "CREDITS.md"]) {
      const copy = readFileSync(join(web, "public/site", f));
      expect(copy.equals(readFileSync(join(system, "../web/assets", f))), f).toBe(true);
    }
  });

  it("every class the app uses is defined by the design system, app.css or site.css", () => {
    const css = ["components.css", "tokens.foundations.css", "tokens.colors.css"]
      .map((f) => readFileSync(join(system, f), "utf8"))
      .join("\n");
    const defined = definedClasses(
      [css, ...["app.css", "site.css"].map((f) => readFileSync(join(web, "src/styles", f), "utf8"))].join("\n"),
    );
    const missing: string[] = [];
    for (const file of walk(join(web, "src"))) {
      for (const c of usedClasses(readFileSync(file, "utf8"))) {
        if (!defined.has(c)) missing.push(`${file.slice(web.length)}: .${c}`);
      }
    }
    expect(missing).toEqual([]);
  });

  it("the layout imports the design system's CSS from docs/brand/system, not a copy", () => {
    const layout = readFileSync(join(web, "src/app/layout.tsx"), "utf8");
    for (const f of ["tokens.colors.css", "tokens.foundations.css", "components.css"]) {
      expect(layout).toContain(`docs/brand/system/${f}`);
    }
    expect(readdirSync(join(web, "src/styles"))).toEqual(["app.css", "site.css"]);
  });

  it("finds class names in both forms", () => {
    expect(usedClasses(`<i className={v === "ghost" ? "btn-ghost" : ""} />`)).toEqual(["btn-ghost"]);
    expect(usedClasses(`<a className="quick primary" /><b className={x ? "btn btn-icon" : "row"} />`)).toEqual([
      "quick",
      "primary",
      "btn",
      "btn-icon",
      "row",
    ]);
    expect(definedClasses(".cap .btn-icon:active{} .x{background:url(a.b)} /* .nope */").has("nope")).toBe(false);
  });
});
