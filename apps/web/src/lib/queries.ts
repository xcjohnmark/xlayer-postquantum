"use client";

import { QueryClient, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import type { Address } from "viem";
import { loadOlder, readActivity } from "./activity";
import { isLive, readAssets, readKeys } from "./chain";
import { loadAccount, type StoredAccount } from "./vault";

/**
 * Query caching (plan 8.3.4). In memory only: nothing with a balance is persisted or cached by the service worker
 * (plan 8.5.1).
 */
export function makeQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: {
      queries: { staleTime: 10_000, retry: 1, refetchOnWindowFocus: true },
      mutations: { retry: false },
    },
  });
}

/** This browser's account: undefined while loading, null when there is none. */
export function useAccount(): StoredAccount | null | undefined {
  const [account, setAccount] = useState<StoredAccount | null | undefined>(undefined);
  useEffect(() => setAccount(loadAccount()), []);
  return account;
}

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

/** The account's keys on X Layer, so a recovery nobody asked for is noticed. */
export const useKeys = (address: Address | undefined) =>
  useQuery({
    queryKey: ["keys", address ?? "none"],
    queryFn: () => readKeys(address as Address),
    enabled: !!address,
    refetchInterval: 60_000,
  });

export function useActivity(address: Address | undefined) {
  const queries = useQueryClient();
  const queryKey = ["activity", address ?? "none"];
  const feed = useQuery({
    queryKey,
    queryFn: () => readActivity(address as Address),
    enabled: !!address,
    refetchInterval: 15_000,
  });
  const older = useMutation({
    mutationFn: () => loadOlder(address as Address),
    onSuccess: (data) => queries.setQueryData(queryKey, data),
  });
  return { feed, older };
}
