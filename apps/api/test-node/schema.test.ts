import { expect, it } from "vitest";
import { migrations } from "./db";

const AMOUNT = /(^|_)(raw|usdc|usd|micros|e8|wad|bps|amount|price|multiplier|fee|balance|rate|nonce)(_|$)/;
const wrong = (sql: string) =>
  [...sql.matchAll(/^\s+([a-z0-9_]+)\s+([A-Z]+)\b/gm)]
    .filter(([, name, type]) => AMOUNT.test(name as string) && type !== "TEXT")
    .map(([, name, type]) => `${name} ${type}`);

it("every amount, price and rate is kept as text, never as a number (R1)", () => {
  expect(wrong(migrations.join("\n"))).toEqual([]);
});
it("and the check notices one that isn't", () => {
  expect(wrong("  raw_amount INTEGER NOT NULL,\n  price_e8 REAL,\n  block_number INTEGER,")).toEqual([
    "raw_amount INTEGER",
    "price_e8 REAL",
  ]);
});
