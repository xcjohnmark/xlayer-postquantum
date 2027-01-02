import { CASH, STOCKS, WAD } from "@app/shared";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, expect, it, vi } from "vitest";
import { HelpScreen } from "../src/components/HelpScreen";
import { StockRow } from "../src/components/StockRow";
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
  kept.set("pouch.saved", JSON.stringify([{ address: `XKO${ada.slice(2)}`, name: "Ada" }]));
  expect(savedPeople()).toEqual([{ address: ada, name: "Ada" }]);
  kept.set("pouch.saved", "{");
  expect(savedPeople()).toEqual([]);
});

it("a stock's row says what it costs, how that moved and what is held, and says so when a price is missing", () => {
  const stock = STOCKS[0] as (typeof STOCKS)[number];
  const row = (p: Omit<Parameters<typeof StockRow>[0], "stock">) =>
    renderToStaticMarkup(<StockRow stock={stock} {...p} />);
  const up = row({ shares: 2n * WAD, move: { e8: 340_12_000_000n, growthWad: (WAD * 1_012n) / 1_000n } });
  expect(up).toContain(`href="/stocks/${stock.token}"`);
  expect(up.replace(/<[^>]+>/g, "")).toContain(", 2 shares");
  expect(up).toContain("$340.12");
  expect(up).toContain("1.20%");
  expect(up).toContain(">Up <");
  expect(row({ move: { e8: 1n, growthWad: WAD - WAD / 100n } })).toContain(">Down <");
  expect(row({ move: null })).toContain("Price unavailable");
  expect(row({ move: { e8: 340_00_000_000n, growthWad: null } })).not.toContain("%");
});

it("help states the limit the code enforces", () => {
  expect(renderToStaticMarkup(<HelpScreen />)).toContain("Up to $250.00 at a time");
});
