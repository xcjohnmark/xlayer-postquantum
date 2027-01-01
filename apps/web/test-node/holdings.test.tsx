import { CASH, STOCKS } from "@app/shared";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, expect, it, vi } from "vitest";
import { HelpScreen } from "../src/components/HelpScreen";
import { HoldingRow } from "../src/components/HoldingsScreen";
import type { Asset } from "../src/lib/chain";
import { forgetPerson, savedPeople, savePerson } from "../src/lib/saved";

const kept = new Map<string, string>();
beforeEach(() => {
  kept.clear();
  vi.stubGlobal("localStorage", {
    getItem: (k: string) => kept.get(k) ?? null,
    setItem: (k: string, v: string) => void kept.set(k, v),
  });
});
const [ada, bo] = [`0x${"a1".repeat(20)}`, `0x${"b2".repeat(20)}`] as const;

it("keeps one name for each address, in order", () => {
  savePerson(bo, "Bo");
  savePerson(ada, "Ada");
  savePerson(bo, "  Bola  ");
  savePerson(ada, "   ");
  expect(savedPeople()).toEqual([
    { address: ada, name: "Ada" },
    { address: bo, name: "Bola" },
  ]);
  forgetPerson(ada);
  expect(savedPeople().map((p) => p.name)).toEqual(["Bola"]);
});

it("never offers a saved address that would swallow the money, or a damaged list", () => {
  kept.set(
    "pouch.saved",
    JSON.stringify([
      { address: CASH.usdc, name: "Mum" },
      { address: "0x12", name: "x" },
    ]),
  );
  expect(savedPeople()).toEqual([]);
  kept.set("pouch.saved", "{");
  expect(savedPeople()).toEqual([]);
});

it("lists each form of a stock, and says so when a price is missing", () => {
  const s = STOCKS[0] as (typeof STOCKS)[number];
  const wrapped: Asset = {
    token: s.token,
    kind: "stock",
    ticker: s.ticker,
    note: "wrapped",
    stock: s.token,
    raw: 10n ** 18n,
    multiplierWad: 2n * 10n ** 18n,
    valueUsdcRaw: null,
  };
  const html = renderToStaticMarkup(<HoldingRow asset={wrapped} />);
  expect(html).toContain("2 shares, wrapped");
  expect(html).toContain("Price unavailable");
  expect(html).toContain(`/stocks/${s.token}`);
});

it("help states the limit the code enforces", () => {
  expect(renderToStaticMarkup(<HelpScreen />)).toContain("Up to $250.00 at a time");
});
