// @vitest-environment jsdom

import { type Address, FACTORY_ADDRESS, STOCKS, WAD } from "@app/shared";
import type { JSDOM } from "jsdom";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { decodeFunctionData, encodeAbiParameters, encodeEventTopics, erc20Abi, getAddress, type Hex } from "viem";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { BringScreen } from "../src/components/BringScreen";
import { STORE } from "../src/lib/accountHere";
import { bringPath, codeFor, type Destination, newLink, nowSeconds } from "../src/lib/bringLink";
import { type Asset, client } from "../src/lib/chain";

/**
 * Attacks on the hand-off to OKX Wallet's browser (apps/web/REVIEW.md), on the real screen with a stand-in wallet:
 * whatever the link does, stocks go to the account the code was typed for, or nowhere.
 */

const MINE: Address = `0x${"a1".repeat(20)}`;
const THIEF: Address = `0x${"e1".repeat(20)}`;
const WALLET: Address = `0x${"b2".repeat(20)}`;
const held = STOCKS.slice(0, 2).map(
  (s) => ({ token: s.token, kind: "stock", ticker: s.ticker, raw: WAD, multiplierWad: WAD, valueUsdcRaw: 1n }) as Asset,
);

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: () => {} }) }));
vi.mock("../src/lib/chainQueries", () => ({ useLive: () => ({ data: true }), useAssets: () => ({ data: [] }) }));
vi.mock("../src/lib/chain", async (real) => ({
  ...(await real<typeof import("../src/lib/chain")>()),
  readAssets: async () => held,
}));

let root: Root;
/** Every transfer the wallet was asked for. */
let asked: { stock: string; to: string }[];
/** Runs while the wallet shows its own screen. */
let meanwhile: () => void;
const names = () => [...new Set(calls)];
let calls: string[];

const text = () => document.body.textContent ?? "";
const settle = () => act(() => new Promise<void>((r) => setTimeout(r, 20)));
const press = async (label: string) => {
  const b = [...document.querySelectorAll("button")].find((x) => x.textContent?.trim().startsWith(label));
  if (!b) throw new Error(`no button "${label}" in: ${text()}`);
  await act(async () => b.click());
  await settle();
};
const typeCode = async (code: string) => {
  const field = document.querySelector(".digits input") as HTMLInputElement;
  await act(async () => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set?.call(field, code);
    field.dispatchEvent(new Event("input", { bubbles: true }));
  });
};
const fragment = (link: Destination) => bringPath(link).slice("/bring".length);
const open = async (hash: string, { phone = true, own }: { phone?: boolean; own?: Address } = {}) => {
  window.history.replaceState(null, "", `/bring${hash}`);
  window.matchMedia = ((q: string) => ({ matches: q === "(pointer: coarse)" && phone })) as typeof window.matchMedia;
  if (own) {
    const keys = { signerHash: `0x${"00".repeat(32)}`, recoveryHash: `0x${"00".repeat(32)}` };
    localStorage.setItem(STORE, JSON.stringify({ v: 1, address: own, ...keys, recovered: FACTORY_ADDRESS }));
  }
  await act(async () => root.render(<BringScreen />));
};

beforeEach(() => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  localStorage.clear();
  document.body.innerHTML = "<div></div>";
  root = createRoot(document.body.firstElementChild as Element);
  [asked, calls, meanwhile] = [[], [], () => {}];
  vi.spyOn(client, "getGasPrice").mockResolvedValue(1n);
  vi.spyOn(client, "getBalance").mockResolvedValue(WAD);
  vi.spyOn(client, "estimateContractGas").mockResolvedValue(50_000n);
  vi.spyOn(client, "simulateContract").mockResolvedValue({} as never);
  const sent = new Map<string, unknown>();
  vi.spyOn(client, "waitForTransactionReceipt").mockImplementation(async ({ hash }) => sent.get(hash) as never);
  (window as { okxwallet?: unknown }).okxwallet = {
    request: async (q: { method: string; params?: [{ to: Address; data: Hex }] }) => {
      calls.push(q.method);
      if (q.method === "eth_requestAccounts" || q.method === "eth_accounts") return [WALLET];
      if (q.method === "eth_chainId") return "0xc4";
      if (q.method !== "eth_sendTransaction" || !q.params) return null;
      const [{ to: token, data }] = q.params;
      const { args } = decodeFunctionData({ abi: erc20Abi, data });
      const [to, raw] = args as [Address, bigint];
      asked.push({ stock: token, to: to.toLowerCase() });
      meanwhile();
      await new Promise((r) => setTimeout(r, 2));
      const hash = `0x${String(asked.length).padStart(64, "0")}`;
      const topics = encodeEventTopics({ abi: erc20Abi, eventName: "Transfer", args: { from: WALLET, to } });
      const logs = [{ address: token, topics, data: encodeAbiParameters([{ type: "uint256" }], [raw]) }];
      sent.set(hash, { status: "success", logs });
      return hash;
    },
  };
});
afterEach(async () => {
  await act(async () => root.unmount());
  vi.restoreAllMocks();
});

describe("the page inside OKX Wallet's browser", () => {
  it("moves the stocks to the account the code was typed for", async () => {
    const link = newLink(MINE, nowSeconds());
    await open(fragment(link));
    expect(text()).toContain("Is this your Pouch account?");
    expect(text()).toContain(getAddress(MINE));
    expect(names()).toEqual([]);
    await typeCode(codeFor(link));
    await press("Connect");
    // The whole address is there to compare, and nothing claims to know whose it is.
    expect(text()).toContain(getAddress(MINE));
    expect(text()).not.toContain("your Pouch account");
    await press("Move");
    expect(asked.map((a) => a.to)).toEqual([MINE, MINE]);
    expect(text()).toContain("Your stocks have moved");
  });

  it("TC9.19 never uses a link that took the place of the one the code was typed for", async () => {
    const swap = () => {
      window.location.hash = fragment(newLink(THIEF, nowSeconds()));
    };
    // jsdom can't load a page again, and says so: that is how this sees the page start over.
    const said: string[] = [];
    const { virtualConsole } = (globalThis as unknown as { jsdom: JSDOM }).jsdom;
    virtualConsole.on("jsdomError", (e) => said.push(e.message));
    const link = newLink(MINE, nowSeconds());
    await open(fragment(link));
    await typeCode(codeFor(link));
    swap();
    await settle();
    await press("Connect");
    swap();
    await settle();
    // And once more while OKX Wallet is asking about the first stock.
    meanwhile = swap;
    await press("Move");
    expect(asked.map((a) => a.to)).toEqual([MINE, MINE]);
    expect(said.join(" ")).toMatch(/not implemented: navigation/i);
  });

  it("TC9.12 asks the wallet for nothing on a wrong code, three times over", async () => {
    const link = newLink(THIEF, nowSeconds());
    const mine = codeFor(link) === "0000" ? "0001" : "0000";
    await open(fragment(link));
    for (let i = 0; i < 3; i++) await typeCode(mine);
    expect(document.querySelector(".digits input")).toBeNull();
    expect(text()).toContain("start again from your own Pouch");
    expect(names()).toEqual([]);
  });

  it("TC9.12 says the link has run out, even for the right code", async () => {
    const link = newLink(MINE, nowSeconds());
    await open(fragment(link));
    vi.spyOn(Date, "now").mockReturnValue((link.until + 1) * 1_000);
    await typeCode(codeFor(link));
    expect(text()).toContain("This link has run out");
  });
});

describe("a link where it doesn't belong (TC9.20)", () => {
  const hash = () => fragment(newLink(THIEF, nowSeconds()));
  it("is refused on a computer, with or without an account", async () => {
    await open(hash(), { phone: false, own: MINE });
    expect(text()).toContain("Don't use this link");
    expect(document.querySelector("input")).toBeNull();
  });
  it("is refused in a browser that has another account", async () => {
    await open(hash(), { own: MINE });
    expect(text()).toContain("This link names another account");
    expect(document.querySelector("input")).toBeNull();
  });
  it("isn't needed for the account already here, so no code is asked", async () => {
    await open(fragment(newLink(MINE, nowSeconds())), { own: MINE });
    await press("Connect");
    await press("Move");
    expect(asked.map((a) => a.to)).toEqual([MINE, MINE]);
  });
});

describe("turning back", () => {
  it("asks the wallet for nothing more once the person has left the page", async () => {
    await open("", { own: MINE });
    await press("Connect");
    meanwhile = () => root.render(null);
    await press("Move");
    await settle();
    expect(asked).toHaveLength(1);
  });

  it("can't be pressed while a move is being prepared, and lets the wallet go", async () => {
    await open("", { own: MINE });
    await press("Connect");
    let answer = (_: bigint) => {};
    vi.spyOn(client, "getGasPrice").mockReturnValue(new Promise((r) => (answer = r)));
    await press("Move");
    expect(document.querySelector('[aria-label="Back"]')).toBeNull();
    vi.spyOn(client, "getBalance").mockResolvedValue(0n);
    await act(async () => answer(10n ** 15n));
    await settle();
    const back = () => act(async () => (document.querySelector('[aria-label="Back"]') as HTMLButtonElement).click());
    await back();
    if (text().includes("Choose what to move")) await back();
    await settle();
    expect(names()).toContain("wallet_revokePermissions");
    expect(text()).toContain("Connect OKX Wallet once");
    expect(asked).toEqual([]);
  });
});
