/** docs/edge-cases.md names a test for every row of product.md's error tables. This keeps it honest (plan 16.2). */

import { readdirSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { expect, it } from "vitest";

const root = fileURLToPath(new URL("../../../", import.meta.url));
const read = (path: string) => readFileSync(root + path, "utf8");
const map = read("docs/edge-cases.md");

/** The first cell of each table row, without bold, stars or what follows in brackets. */
const rows = (text: string) =>
  [...text.matchAll(/^\| (.+?) \|/gm)]
    .map((m) => (m[1] as string).replace(/[★*]/g, "").replace(/\(.*$/, "").trim())
    .filter((r) => !["Situation", "Case", "Edge case", "Row"].includes(r));
const section = (text: string, from: string, to: string) => {
  const start = text.indexOf(from);
  const end = text.indexOf(to, start + from.length);
  if (start < 0 || end < 0) throw new Error(`no section from "${from}" to "${to}"`);
  return text.slice(start, end);
};

it.each([
  ["### 5.5 ", "### 5.6 ", "## §5.5", "## §10.5.3"],
  ["#### 10.5.3 ", "### 10.6 ", "## §10.5.3", "## §10.6"],
  ["### 10.6 ", "## 11. ", "## §10.6", "\0"],
])("lists every row of %s", (from, to, start, end) => {
  const product = rows(section(read("docs/product.md"), from, to));
  expect(product.length).toBeGreaterThan(8);
  expect(rows(section(`${map}\0`, start, end))).toEqual(product);
});

it("names only tests that exist", () => {
  const files = [
    "apps/web/test-node",
    "apps/api/test-node",
    "packages/shared/test",
    "packages/sdk/test",
    "tests/live",
    "contracts/test",
  ]
    .flatMap((dir) => readdirSync(root + dir).map((f) => `${dir}/${f}`))
    .filter((f) => /\.(test\.tsx?|t\.sol)$/.test(f) && !f.endsWith("edge-cases.test.ts"));
  const tests = files.map(read).join("\n").replaceAll('\\"', '"');
  const named = [...section(`${map}\0`, "## §5.5", "\0").matchAll(/`([^`]+)`/g)].map((m) => m[1] as string);
  expect(named.length).toBeGreaterThan(50);
  expect(
    named.filter((n) => !["(", '"', "'", "`"].some((q) => tests.includes(q === "(" ? `${n}(` : `${q}${n}${q}`))),
  ).toEqual([]);
});

it("says what is missing for every row that no test proves", () => {
  const bare = map.split("\n").filter((l) => /^\| [^|]+ \| +\| *\|$/.test(l));
  expect(bare).toEqual([]);
});
