import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import { AddressCard } from "../src/components/AddMoneyScreen";

it("says beside the address that only X Layer works", () => {
  const html = renderToStaticMarkup(<AddressCard address={`0x${"ab".repeat(20)}`} />);
  expect(html).toContain("Only on the X Layer network.");
  expect(html).toContain("Money sent on another one may be lost.");
});
