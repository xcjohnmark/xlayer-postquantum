// Measures every colour pair the design uses, in both themes, from tokens.colors.css (WCAG 2.2 contrast).
// Text needs 4.5:1, edges and shapes 3:1. Writes contrast.json; exits 1 on a miss. `node docs/brand/system/build/contrast.mjs`
import { readFileSync, writeFileSync } from "node:fs";

const dir = new URL("..", import.meta.url);
const css = readFileSync(new URL("tokens.colors.css", dir), "utf8");
const block = (start) => {
  const at = css.indexOf("{", css.indexOf(start));
  return Object.fromEntries([...css.slice(at, css.indexOf("}", at)).matchAll(/--color-([a-z-]+): (#[0-9A-F]{6});/g)].map((m) => [m[1], m[2]]));
};
const dark = block('[data-theme="dark"] {');
const light = { ...dark, ...block('[data-theme="light"] {') };

const lin = (c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
const lum = (hex) => [1, 3, 5].reduce((s, i, n) => s + [0.2126, 0.7152, 0.0722][n] * lin(Number.parseInt(hex.slice(i, i + 2), 16) / 255), 0);
const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };

const surfaces = ["bg-page", "bg-card", "bg-sheet", "bg-control"];
const PAIRS = [
  ...surfaces.map((s) => ["text-primary", s, 4.5]),
  ...surfaces.map((s) => ["text-secondary", s, 4.5]),
  ...["bg-page", "bg-card", "bg-sheet"].flatMap((s) => [["gain-text", s, 4.5], ["loss-text", s, 4.5], ["border-input", s, 3], ["focus-ring", s, 3]]),
  ["accent-on-solid", "accent-solid", 4.5], ["accent-on-solid", "accent-solid-pressed", 4.5],
  ["on-signal", "signal", 4.5], ["warning-text", "warning-subtle", 4.5], ["text-primary", "warning-subtle", 4.5],
  ["loss-text", "loss-subtle", 4.5], ["text-primary", "loss-subtle", 4.5], ["danger-on-solid", "danger-solid", 4.5],
];
const out = Object.entries({ dark, light }).flatMap(([theme, t]) =>
  PAIRS.map(([fg, bg, need]) => {
    if (!t[fg] || !t[bg]) throw new Error(`${theme}: no ${fg} or ${bg}`);
    const r = Math.floor(ratio(t[fg], t[bg]) * 100) / 100;
    return { theme, fg, bg, ratio: r, need, pass: r >= need };
  }),
);
writeFileSync(new URL("contrast.json", dir), `${JSON.stringify(out, null, 1)}\n`);
const bad = out.filter((p) => !p.pass);
for (const p of bad) console.log(`FAIL ${p.theme}: ${p.fg} on ${p.bg} is ${p.ratio}, needs ${p.need}`);
const low = (n) => out.filter((p) => p.need === n).reduce((a, b) => (a.ratio < b.ratio ? a : b));
console.log(`${out.length} pairs, ${bad.length} below the line. Closest text pair ${low(4.5).ratio} (${low(4.5).theme}, ${low(4.5).fg} on ${low(4.5).bg}); closest edge ${low(3).ratio}.`);
process.exit(bad.length ? 1 : 0);
