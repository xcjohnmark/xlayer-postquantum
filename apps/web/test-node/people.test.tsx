import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { People } from "../src/components/SendScreen";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: () => {} }), usePathname: () => "/pay" }));

const ada = { name: "Ada", address: `0x${"ad".repeat(20)}` } as const;
const typed = (text: string) =>
  renderToStaticMarkup(
    <QueryClientProvider client={new QueryClient()}>
      <People people={[ada]} text={text} onText={() => {}} self={`0x${"01".repeat(20)}`} onPick={() => {}} list />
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
});
