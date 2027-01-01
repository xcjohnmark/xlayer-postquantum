"use client";

/** Balances and prices, which need no key. `/bring` uses these and never the rest (technical.md §10.12). */

import { useQuery } from "@tanstack/react-query";
import type { Address } from "viem";
import { isLive, readAssets } from "./chain";

export const useAssets = (address: Address | undefined) =>
  useQuery({
    queryKey: ["assets", address ?? "none"],
    queryFn: () => readAssets(address as Address),
    enabled: !!address,
    refetchInterval: 15_000,
  });

export const useLive = () =>
  useQuery({
    queryKey: ["live"],
    queryFn: isLive,
    staleTime: (q) => (q.state.data ? Number.POSITIVE_INFINITY : 15_000),
  });
