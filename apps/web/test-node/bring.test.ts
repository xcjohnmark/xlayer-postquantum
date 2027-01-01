import { type Address, CASH, FACTORY_ADDRESS, STOCKS } from "@app/shared";
import { encodeAbiParameters, encodeEventTopics, encodeFunctionData, erc20Abi, getAddress, type Hex } from "viem";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { addressHere, STORE } from "../src/lib/accountHere";
import { bringPath, codeFor, LINK_LIFE, openInOkx, readLink } from "../src/lib/bringLink";
import { type Asset, client } from "../src/lib/chain";
import { arrived, BringError, connect, feeFor, letGo, move, type Wallet } from "../src/lib/okx";

const TO: Address = `0x${"a1".repeat(20)}`;
const FROM: Address = `0x${"b2".repeat(20)}`;
const HASH = `0x${"cd".repeat(32)}` as const;
const NOW = 1_800_000_000;
const STOCK = STOCKS[0] as (typeof STOCKS)[number];
const asset = { token: STOCK.token, kind: "stock", ticker: STOCK.ticker, raw: 5n * 10n ** 18n } as Asset;
const code = async (p: Promise<unknown>) => {
  const e = await p.then(
    () => null,
    (x: unknown) => x,
  );
  return e instanceof BringError ? e.code : e;
};

describe("the link that carries an account into OKX Wallet (TC9.11, TC9.12)", () => {
  const good = { to: TO, until: NOW + LINK_LIFE };
  const hash = bringPath(good).slice("/bring".length);

  it("reads back what Pouch wrote, and nothing of it reaches a server", () => {
    expect(readLink(hash, NOW)).toEqual({ ok: true, destination: good });
    const url = new URL(`https://usepouch.xyz${bringPath(good)}`);
    expect(url.pathname + url.search).toBe("/bring");
    expect(readLink("", NOW)).toEqual({ ok: false, why: "none" });
  });

  it("refuses one past its time, or one that claims to last longer than Pouch allows", () => {
    expect(readLink(hash, NOW + LINK_LIFE)).toEqual({ ok: false, why: "late" });
    expect(readLink(bringPath({ to: TO, until: NOW + 86_400 }).slice(6), NOW)).toEqual({ ok: false, why: "bad" });
    for (const until of ["", "soon", "1e10", "99999999999", "-1"]) {
      expect(readLink(`#to=${getAddress(TO)}&until=${until}`, NOW)).toEqual({ ok: false, why: "bad" });
    }
  });

  it("refuses an address without its checksum, and every address that would swallow the money (R10, R11)", () => {
    const link = (to: string) => readLink(`#to=${to}&until=${NOW + 60}`, NOW);
    expect(link(TO)).toEqual({ ok: false, why: "bad" });
    expect(link(getAddress(TO).slice(0, -1))).toEqual({ ok: false, why: "bad" });
    for (const swallows of [
      STOCK.token,
      STOCK.xStock,
      STOCK.pool,
      CASH.usdc,
      FACTORY_ADDRESS,
      `0x${"00".repeat(20)}`,
    ] as Address[]) {
      expect(link(getAddress(swallows)), swallows).toEqual({ ok: false, why: "bad" });
    }
  });

  it("the code is four digits and belongs to one account at one time", () => {
    expect(codeFor(good)).toMatch(/^\d{4}$/);
    expect(codeFor(good)).toBe(codeFor({ ...good }));
    const others = Array.from({ length: 200 }, (_, i) =>
      codeFor({ to: `0x${(i + 1).toString(16).padStart(40, "0")}`, until: good.until }),
    );
    // A link to somebody else's account fits by chance about once in ten thousand.
    expect(others.filter((c) => c === codeFor(good)).length).toBeLessThan(3);
    expect(new Set(others).size).toBeGreaterThan(190);
    expect(codeFor({ to: TO, until: good.until + 1 })).not.toBe(codeFor(good));
  });

  it("opens OKX's own page, which opens Pouch inside the wallet", () => {
    const url = new URL(openInOkx("https://usepouch.xyz/bring#to=x&until=1"));
    expect(url.origin).toBe("https://web3.okx.com");
    const inside = new URL(url.searchParams.get("deeplink") as string);
    expect(inside.protocol).toBe("okx:");
    expect(inside.searchParams.get("dappUrl")).toBe("https://usepouch.xyz/bring#to=x&until=1");
  });
});

/** A wallet that notes what it is asked and answers as told. */
function wallet(answers: Record<string, unknown> = {}) {
  const asked: { method: string; params?: unknown }[] = [];
  const all: Record<string, unknown> = {
    eth_requestAccounts: [getAddress(FROM)],
    eth_accounts: [getAddress(FROM)],
    eth_chainId: "0xc4",
    eth_sendTransaction: HASH,
    wallet_revokePermissions: null,
    ...answers,
  };
  const request: Wallet["request"] = async (ask) => {
    asked.push(ask);
    const a = all[ask.method];
    if (a instanceof Error || (a && typeof a === "object" && "code" in a)) throw a;
    return typeof a === "function" ? a() : a;
  };
  return { asked, wallet: { request } as Wallet, names: () => asked.map((a) => a.method) };
}

const transferLog = (token: Address, from: Address, to: Address, value: bigint) => ({
  address: token,
  topics: encodeEventTopics({ abi: erc20Abi, eventName: "Transfer", args: { from, to } }) as [Hex, ...Hex[]],
  data: encodeAbiParameters([{ type: "uint256" }], [value]),
  blockNumber: 1n,
  blockHash: HASH,
  transactionHash: HASH,
  transactionIndex: 0,
  logIndex: 0,
  removed: false,
});

describe("moving stock in from OKX Wallet (TC9.13, TC9.14)", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    vi.spyOn(client, "simulateContract").mockResolvedValue({} as never);
    vi.spyOn(client, "waitForTransactionReceipt").mockResolvedValue({
      status: "success",
      logs: [transferLog(asset.token, FROM, TO, asset.raw)],
    } as never);
  });

  it("asks only for the account, the network and a plain transfer of the stock", async () => {
    const w = wallet();
    expect(await connect(w.wallet)).toBe(FROM);
    const sent = vi.fn();
    await move(w.wallet, FROM, TO, asset, sent);
    await letGo(w.wallet);
    expect(sent).toHaveBeenCalledOnce();
    expect(new Set(w.names())).toEqual(
      new Set([
        "eth_requestAccounts",
        "eth_chainId",
        "eth_accounts",
        "eth_sendTransaction",
        "wallet_revokePermissions",
      ]),
    );
    const data = encodeFunctionData({ abi: erc20Abi, functionName: "transfer", args: [TO, asset.raw] });
    expect(w.asked.find((a) => a.method === "eth_sendTransaction")?.params).toEqual([
      { from: FROM, to: asset.token, data },
    ]);
  });

  it("switches the wallet to X Layer, and stops if it says it did but didn't", async () => {
    let chain = "0x1";
    const w = wallet({
      eth_chainId: () => chain,
      wallet_switchEthereumChain: () => {
        chain = "0xC4";
        return null;
      },
    });
    expect(await connect(w.wallet)).toBe(FROM);
    expect(w.asked.find((a) => a.method === "wallet_switchEthereumChain")?.params).toEqual([{ chainId: "0xc4" }]);
    const stuck = wallet({ eth_chainId: "0x1", wallet_switchEthereumChain: null });
    expect(await code(connect(stuck.wallet))).toBe("CHANGED");
  });

  it("offers X Layer only to a wallet that doesn't know it", async () => {
    let chain = "0x1";
    const w = wallet({
      eth_chainId: () => chain,
      wallet_switchEthereumChain: { code: 4902 },
      wallet_addEthereumChain: () => {
        chain = "0xc4";
        return null;
      },
    });
    await connect(w.wallet);
    expect(w.names()).toContain("wallet_addEthereumChain");
  });

  it("stops when the person says no, or the wallet's account or network changed on the way", async () => {
    const no = wallet({ eth_sendTransaction: { code: 4001 } });
    expect(await code(move(no.wallet, FROM, TO, asset, vi.fn()))).toBe("REFUSED");
    for (const answers of [{ eth_accounts: [getAddress(TO)] }, { eth_chainId: "0x1" }]) {
      const w = wallet(answers);
      expect(await code(move(w.wallet, FROM, TO, asset, vi.fn()))).toBe("CHANGED");
      expect(w.names()).not.toContain("eth_sendTransaction");
    }
  });

  it("asks nothing for a token that isn't on the reviewed list, or that X Layer would refuse to move", async () => {
    const w = wallet();
    expect(await code(move(w.wallet, FROM, TO, { ...asset, token: TO }, vi.fn()))).toBe("BLOCKED");
    expect(w.asked).toEqual([]);
    vi.spyOn(client, "simulateContract").mockRejectedValue(new Error("paused"));
    expect(await code(move(w.wallet, FROM, TO, asset, vi.fn()))).toBe("BLOCKED");
    expect(w.names()).not.toContain("eth_sendTransaction");
  });

  it("TC9.14 never counts a move that failed, paid someone else, or can't be read", async () => {
    const receipt = (r: unknown) => vi.spyOn(client, "waitForTransactionReceipt").mockResolvedValue(r as never);
    const go = () => code(move(wallet().wallet, FROM, TO, asset, vi.fn()));
    receipt({ status: "reverted", logs: [] });
    expect(await go()).toBe("FAILED");
    receipt({ status: "success", logs: [transferLog(asset.token, FROM, CASH.usdc, asset.raw)] });
    expect(await go()).toBe("FAILED");
    vi.spyOn(client, "waitForTransactionReceipt").mockRejectedValue(new Error("timeout"));
    expect(await go()).toBe("UNSURE");
    expect(await code(move(wallet({ eth_sendTransaction: "0x12" }).wallet, FROM, TO, asset, vi.fn()))).toBe("UNSURE");
  });

  it("reads arrival from the token's own event, allowing the one raw unit a plain xStock can lose", () => {
    const check = (...a: Parameters<typeof transferLog>) => arrived([transferLog(...a)], FROM, TO, asset);
    expect(check(asset.token, FROM, TO, asset.raw)).toBe(true);
    expect(check(asset.token, FROM, TO, asset.raw - 1n)).toBe(true);
    expect(check(asset.token, FROM, TO, asset.raw - 2n)).toBe(false);
    expect(check(STOCK.xStock, FROM, TO, asset.raw)).toBe(false);
    expect(check(asset.token, TO, TO, asset.raw)).toBe(false);
    expect(arrived([], FROM, TO, asset)).toBe(false);
  });

  it("adds up the network fee for every move, twice over, and stops if one can't be moved", async () => {
    vi.spyOn(client, "getGasPrice").mockResolvedValue(10n);
    vi.spyOn(client, "getBalance").mockResolvedValue(7n);
    vi.spyOn(client, "estimateContractGas").mockResolvedValue(50_000n);
    expect(await feeFor(FROM, TO, [asset, asset])).toEqual({ need: 2_000_000n, has: 7n });
    vi.spyOn(client, "estimateContractGas").mockRejectedValue(new Error("x"));
    expect(await code(feeFor(FROM, TO, [asset]))).toBe("BLOCKED");
  });

  it("says when a wallet can't be told to let go", async () => {
    expect(await letGo(wallet().wallet)).toBe(true);
    expect(await letGo(wallet({ wallet_revokePermissions: new Error("unknown method") }).wallet)).toBe(false);
  });
});

describe("the account in this browser", () => {
  it("is never an address these contracts didn't make", () => {
    const kept = new Map<string, string>();
    vi.stubGlobal("localStorage", { getItem: (k: string) => kept.get(k) ?? null });
    expect(addressHere()).toBeNull();
    kept.set(STORE, "{");
    expect(addressHere()).toBeNull();
    const record = { v: 1, address: TO, signerHash: HASH, recoveryHash: HASH };
    kept.set(STORE, JSON.stringify(record));
    expect(addressHere()).toBeNull();
    kept.set(STORE, JSON.stringify({ ...record, recovered: FROM }));
    expect(addressHere()).toBeNull();
    kept.set(STORE, JSON.stringify({ ...record, recovered: FACTORY_ADDRESS }));
    expect(addressHere()).toBe(TO);
    vi.unstubAllGlobals();
  });
});
