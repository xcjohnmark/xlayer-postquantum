import { XLAYER_CHAIN_ID } from "@app/shared";
import { createPublicClient, defineChain, http } from "viem";

export const xlayer = (rpc: string) =>
  defineChain({
    id: XLAYER_CHAIN_ID,
    name: "X Layer",
    nativeCurrency: { name: "OKB", symbol: "OKB", decimals: 18 },
    rpcUrls: { default: { http: [rpc] } },
  });

/** Calls made together share one request, five at a time: X Layer's public node refuses larger batches. */
export const batchedReader = (rpc: string) =>
  createPublicClient({
    chain: xlayer(rpc),
    transport: http(rpc, { timeout: 10_000, retryDelay: 1_000, batch: { batchSize: 5 } }),
  });
export type BatchedReader = ReturnType<typeof batchedReader>;
