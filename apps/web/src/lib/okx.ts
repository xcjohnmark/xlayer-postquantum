/**
 * The only code in Pouch that talks to another wallet (technical.md §10.12). It can learn one address, switch to X
 * Layer, and ask for plain transfers of reviewed stock tokens. It has no way to ask for an approval, a permit, a message
 * signature or a batch. What the wallet says is never trusted: balances, fees and results are read from X Layer.
 */

import { type Address, isAddressShape, STOCKS, XLAYER_CHAIN_ID } from "@app/shared";
import { encodeFunctionData, erc20Abi, type Hex, isHash, numberToHex, parseEventLogs } from "viem";
import { type Asset, client, RPC_URL, readAssets } from "./chain";

const CHAIN = numberToHex(XLAYER_CHAIN_ID);

/** Everything Pouch ever asks a wallet. Nothing outside this list compiles (TC9.13). */
type Ask =
  | { method: "eth_requestAccounts" }
  | { method: "eth_accounts" }
  | { method: "eth_chainId" }
  | { method: "wallet_switchEthereumChain"; params: [{ chainId: Hex }] }
  | {
      method: "wallet_addEthereumChain";
      params: [
        {
          chainId: Hex;
          chainName: string;
          nativeCurrency: { name: string; symbol: string; decimals: number };
          rpcUrls: string[];
          blockExplorerUrls: string[];
        },
      ];
    }
  | { method: "eth_sendTransaction"; params: [{ from: Address; to: Address; data: Hex; chainId: Hex }] }
  | { method: "wallet_revokePermissions"; params: [{ eth_accounts: Record<string, never> }] };

export interface Wallet {
  request(ask: Ask): Promise<unknown>;
  on?(event: "accountsChanged" | "chainChanged", heard: () => void): void;
  removeListener?(event: "accountsChanged" | "chainChanged", heard: () => void): void;
}

export class BringError extends Error {
  constructor(
    /** REFUSED: the person said no. CHANGED: the wallet's account or network is not the one this began with. */
    readonly code: "REFUSED" | "CHANGED" | "WALLET" | "BLOCKED" | "FAILED" | "UNSURE",
  ) {
    super(code);
  }
}

const codeOf = (e: unknown) => (e as { code?: unknown } | null)?.code;
async function ask(wallet: Wallet, what: Ask): Promise<unknown> {
  try {
    return await wallet.request(what);
  } catch (e) {
    if (codeOf(e) === 4001) throw new BringError("REFUSED");
    throw e;
  }
}

/** OKX Wallet in this browser: its own announcement (EIP-6963), or the name it has always used. No other wallet. */
export function findOkx(wait = 400): Promise<Wallet | null> {
  const own = (window as { okxwallet?: Wallet }).okxwallet;
  if (own) return Promise.resolve(own);
  return new Promise((found) => {
    const end = (w: Wallet | null) => {
      window.removeEventListener("eip6963:announceProvider", heard);
      clearTimeout(late);
      found(w);
    };
    const heard = (e: Event) => {
      const d = (e as CustomEvent<{ info?: { rdns?: string }; provider?: Wallet }>).detail;
      if (d?.info?.rdns === "com.okex.wallet" && d.provider) end(d.provider);
    };
    const late = setTimeout(() => end((window as { okxwallet?: Wallet }).okxwallet ?? null), wait);
    window.addEventListener("eip6963:announceProvider", heard);
    window.dispatchEvent(new Event("eip6963:requestProvider"));
  });
}

function firstAddress(answer: unknown): Address {
  const a = Array.isArray(answer) ? String(answer[0] ?? "").toLowerCase() : "";
  if (!isAddressShape(a)) throw new BringError("WALLET");
  return a;
}

/** Asks for the address, then for X Layer. */
export async function connect(wallet: Wallet): Promise<Address> {
  const from = firstAddress(await ask(wallet, { method: "eth_requestAccounts" }));
  await toXLayer(wallet);
  return from;
}

const onXLayer = async (wallet: Wallet) => String(await ask(wallet, { method: "eth_chainId" })).toLowerCase() === CHAIN;

async function toXLayer(wallet: Wallet): Promise<void> {
  if (await onXLayer(wallet)) return;
  const go = () => ask(wallet, { method: "wallet_switchEthereumChain", params: [{ chainId: CHAIN }] });
  try {
    await go();
  } catch (e) {
    // 4902: the wallet doesn't know X Layer yet. Some wallets put the code one level down.
    const inner = (e as { data?: { originalError?: unknown } }).data?.originalError;
    if (codeOf(e) !== 4902 && codeOf(inner) !== 4902) throw e;
    await ask(wallet, {
      method: "wallet_addEthereumChain",
      params: [
        {
          chainId: CHAIN,
          chainName: "X Layer",
          nativeCurrency: { name: "OKB", symbol: "OKB", decimals: 18 },
          rpcUrls: [RPC_URL],
          blockExplorerUrls: ["https://www.oklink.com/xlayer"],
        },
      ],
    });
    if (!(await onXLayer(wallet))) await go();
  }
  if (!(await onXLayer(wallet))) throw new BringError("CHANGED");
}

/** The wallet must still be the one this began with, on X Layer. Asked before every move. */
async function unchanged(wallet: Wallet, from: Address): Promise<void> {
  const now = await ask(wallet, { method: "eth_accounts" });
  if (firstAddress(now) !== from || !(await onXLayer(wallet))) throw new BringError("CHANGED");
}

/** The reviewed stocks it holds on X Layer, both forms, by address only (R9) and read by Pouch itself. */
export const stocksIn = async (from: Address): Promise<Asset[]> =>
  (await readAssets(from)).filter((a) => a.kind === "stock" && a.raw > 0n);

const call = (from: Address, to: Address, a: Pick<Asset, "token" | "raw">) =>
  ({ account: from, address: a.token, abi: erc20Abi, functionName: "transfer", args: [to, a.raw] }) as const;

/** What X Layer will charge for all the moves, with room for the price to rise, and what the wallet has for it. */
export async function feeFor(
  from: Address,
  to: Address,
  assets: readonly Asset[],
): Promise<{ need: bigint; has: bigint }> {
  const [price, has, ...gas] = await Promise.all([
    client.getGasPrice(),
    client.getBalance({ address: from }),
    ...assets.map((a) =>
      client.estimateContractGas(call(from, to, a)).catch(() => {
        throw new BringError("BLOCKED");
      }),
    ),
  ]);
  return { need: gas.reduce((n, g) => n + g, 0n) * price * 2n, has };
}

/**
 * One stock, moved whole. Resolves only when X Layer says this token went from this wallet to this account in this
 * amount; the hash a wallet returns proves nothing (as R22).
 */
export async function move(wallet: Wallet, from: Address, to: Address, asset: Asset, sent: () => void): Promise<void> {
  const known = STOCKS.some((s) => s.token === asset.token || s.xStock === asset.token);
  if (!known) throw new BringError("BLOCKED");
  await unchanged(wallet, from);
  await client.simulateContract(call(from, to, asset)).catch(() => {
    throw new BringError("BLOCKED");
  });
  const data = encodeFunctionData({ abi: erc20Abi, functionName: "transfer", args: [to, asset.raw] });
  // Naming the network closes the moment between the check above and the wallet's own screen.
  const tx = { from, to: asset.token, data, chainId: CHAIN };
  const hash = await ask(wallet, { method: "eth_sendTransaction", params: [tx] });
  if (typeof hash !== "string" || !isHash(hash)) throw new BringError("UNSURE");
  sent();
  const receipt = await client
    .waitForTransactionReceipt({ hash, pollingInterval: 1_000, timeout: 90_000 })
    .catch(() => {
      throw new BringError("UNSURE");
    });
  if (receipt.status !== "success" || !arrived(receipt.logs, from, to, asset)) throw new BringError("FAILED");
}

type Logs = Parameters<typeof parseEventLogs>[0]["logs"];
/** A plain xStock counts in shares underneath, so its event can be one raw unit off what was asked. */
export function arrived(logs: Logs, from: Address, to: Address, asset: Pick<Asset, "token" | "raw">): boolean {
  return parseEventLogs({ abi: erc20Abi, eventName: "Transfer", logs }).some(({ address, args }) => {
    const off = args.value - asset.raw;
    return (
      address.toLowerCase() === asset.token &&
      args.from.toLowerCase() === from &&
      args.to.toLowerCase() === to &&
      off <= 1n &&
      off >= -1n
    );
  });
}

/** Lets the wallet go. False when it has no way to be told, so the person is shown where to do it. */
export async function letGo(wallet: Wallet): Promise<boolean> {
  try {
    await wallet.request({ method: "wallet_revokePermissions", params: [{ eth_accounts: {} }] });
    return true;
  } catch {
    return false;
  }
}

/** Hears when the wallet changes account or network. */
export function onChange(wallet: Wallet, heard: () => void): () => void {
  wallet.on?.("accountsChanged", heard);
  wallet.on?.("chainChanged", heard);
  return () => {
    wallet.removeListener?.("accountsChanged", heard);
    wallet.removeListener?.("chainChanged", heard);
  };
}
