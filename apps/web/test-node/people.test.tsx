import { CASH } from "@app/shared";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { renderToStaticMarkup } from "react-dom/server";
import { getAddress } from "viem";
import { describe, expect, it, vi } from "vitest";
import { People } from "../src/components/SendScreen";
import type { Saved } from "../src/lib/saved";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: () => {} }), usePathname: () => "/pay" }));

const SELF = `0x${"01".repeat(20)}` as const;
const ada: Saved = { name: "Ada", address: `0x${"ad".repeat(20)}` };
const xko = (address: string) => `XKO${address.slice(2)}`;
const typed = (text: string, people = [ada]) =>
  renderToStaticMarkup(
    <QueryClientProvider client={new QueryClient()}>
      <People people={people} text={text} onText={() => {}} self={SELF} onPick={() => {}} list />
    </QueryClientProvider>,
  );
const WRONG = "isn&#x27;t an X Layer address";

describe("who to pay", () => {
  it("says so when what was typed is neither an address nor a name", () => {
    for (const no of ["bc1qar0srrr7xfkvy5l643lydnw9re59gtzzwf5mdq", "hello world", "0x1234"]) {
      expect(typed(no), no).toContain(WRONG);
    }
  });

  it("stays quiet about a possible name and someone saved", () => {
    for (const fine of ["", "a", "ada", "@chidi", "chidi", ada.address]) expect(typed(fine), fine).not.toContain(WRONG);
    expect(typed("ad")).toContain("Ada");
  });

  it("takes an address pasted from OKX Wallet, which starts with XKO", () => {
    const html = typed(xko(getAddress(ada.address)));
    expect(html).not.toContain(WRONG);
    expect(html).toContain("Ada");
    expect(html).not.toContain("Stop and check");
    expect(typed("XKOadad")).toContain("Ada");
    const stranger = getAddress("0x70586beeb7b7aa2e7966df9c8493c6cbfd75c625");
    expect(typed(xko(stranger))).not.toContain("aria-invalid");
    expect(typed(xko(stranger).replace("BeEB", "BeeB"))).toContain("This address has a typo");
    expect(typed(xko(SELF))).toContain("This is your own account");
    expect(typed(xko(CASH.usdc))).toContain("token or system contract");
    for (const no of [`XKO${stranger}`, xko(stranger).slice(0, -1), "xko7058"]) expect(typed(no), no).toContain(WRONG);
  });

  it("warns about an XKO address that imitates someone saved", () => {
    expect(typed(`XKOadad${"00".repeat(16)}adad`)).toContain("Stop and check");
  });

  it("doesn't take the name of someone saved for the start of an address", () => {
    const koala = { name: "Xkoala", address: `0x${"cc".repeat(20)}` } as const;
    for (const start of ["xko", "xkoa", "xkoala"]) {
      expect(typed(start, [koala]), start).toContain("Xkoala");
      expect(typed(start, [koala]), start).not.toContain(WRONG);
    }
  });
});
