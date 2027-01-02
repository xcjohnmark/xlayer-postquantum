// @vitest-environment jsdom

import { type Address, CASH, WAD } from "@app/shared";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, type ReactElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { getAddress } from "viem";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { SavedScreen } from "../src/components/SavedScreen";
import { SendScreen } from "../src/components/SendScreen";
import type { Asset } from "../src/lib/chain";
import { preparePayment } from "../src/lib/relay";

/** An address copied from OKX Wallet, typed into the real screens: only its 0x form may come out (technical.md R10). */

const MINE: Address = `0x${"a1".repeat(20)}`;
const THEIRS: Address = "0x70586beeb7b7aa2e7966df9c8493c6cbfd75c625";
const PASTED = `XKO${getAddress(THEIRS).slice(2)}`;
const cash = {
  token: CASH.usdc,
  kind: "cash",
  ticker: "USDC",
  raw: 50_000_000n,
  multiplierWad: WAD,
  valueUsdcRaw: 50_000_000n,
} as Asset;

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: () => {} }), usePathname: () => "/pay" }));
vi.mock("../src/lib/queries", async (real) => ({
  ...(await real<typeof import("../src/lib/queries")>()),
  useAccount: () => ({ address: MINE }),
  useLive: () => ({ data: true }),
  useAssets: () => ({ data: [cash] }),
}));
vi.mock("../src/lib/relay", async (real) => ({
  ...(await real<typeof import("../src/lib/relay")>()),
  preparePayment: vi.fn(() => new Promise(() => {})),
}));

let root: Root;
const text = () => document.body.textContent ?? "";
const button = (label: string) =>
  [...document.querySelectorAll("button")].find((b) => b.textContent?.trim() === label) as HTMLButtonElement;
const press = (label: string) => act(async () => button(label).click());
const type = (field: Element | null | undefined, value: string) =>
  act(async () => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set?.call(field, value);
    field?.dispatchEvent(new Event("input", { bubbles: true }));
  });
const labelled = (label: string) =>
  [...document.querySelectorAll("label")].find((l) => l.textContent === label)?.control;
const show = (screen: ReactElement) =>
  act(async () => root.render(<QueryClientProvider client={new QueryClient()}>{screen}</QueryClientProvider>));

beforeEach(() => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  window.matchMedia = (() => ({ matches: false, addEventListener() {}, removeEventListener() {} })) as never;
  localStorage.clear();
  document.body.innerHTML = "<div></div>";
  root = createRoot(document.body.firstElementChild as Element);
});
afterEach(async () => {
  await act(async () => root.unmount());
  vi.clearAllMocks();
});

describe("an XKO address from OKX Wallet", () => {
  it("is paid as its 0x address, which is the one shown", async () => {
    await show(<SendScreen path="/pay" />);
    await type(labelled("Name or address"), PASTED);
    expect(button("Continue").disabled).toBe(false);
    await press("Continue");
    expect(text()).toContain(getAddress(THEIRS).slice(0, 6));
    expect(text()).not.toMatch(/xko/i);
    await press("5");
    await press("Continue");
    expect(preparePayment).toHaveBeenCalledWith(MINE, CASH.usdc, THEIRS, 5_000_000n);
  });

  it("can't be paid with a typo, or when it is a token", async () => {
    await show(<SendScreen path="/pay" />);
    for (const no of [PASTED.replace("BeEB", "BeeB"), `XKO${CASH.usdc.slice(2)}`, `XKO${THEIRS}`]) {
      await type(labelled("Name or address"), no);
      expect(button("Continue").disabled, no).toBe(true);
    }
  });

  it("is saved as its 0x address", async () => {
    await show(<SavedScreen />);
    await type(labelled("Name"), "Ngozi");
    await type(labelled("Address"), PASTED);
    await press("Save");
    expect(JSON.parse(localStorage.getItem("pouch.saved") ?? "")).toEqual([{ address: THEIRS, name: "Ngozi" }]);
  });
});
