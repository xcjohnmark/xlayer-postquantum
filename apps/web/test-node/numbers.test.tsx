import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import { Numbers, totals } from "../src/components/Numbers";

const one = { tx: `0x${"1".repeat(64)}`, time: 1, account: "0xa", kind: "paid", usdcRaw: "2500000", team: false };
const data = {
  asOf: 1_798_700_000,
  block: "80000000",
  relayer: "0x0000000000000000000000000000000000000abc",
  payments: [
    one,
    { ...one, tx: "0x2" },
    { ...one, tx: "0x3", kind: "sent", usdcRaw: "0", account: "0xb" },
    { ...one, tx: "0x4", team: true },
  ],
};

it("never counts the team's own payments as someone else's", () => {
  expect(totals(data)).toEqual({ accounts: 2, actions: 3, paid: 2, usdcRaw: 5_000_000n, team: 1 });
  const html = renderToStaticMarkup(<Numbers data={data} />);
  expect(html).toContain("$5.00");
  expect(html).toContain("(team)");
});
it("claims nothing before the first payment", () => {
  const html = renderToStaticMarkup(<Numbers data={{ asOf: 0, block: "0", relayer: "", payments: [] }} />);
  expect(html).toContain("Nobody has paid with Pouch yet");
  expect(html).not.toContain("$");
});
