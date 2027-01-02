"use client";

import type { ActivityItem } from "@app/shared";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useCallback, useEffect, useState } from "react";
import type { Address } from "viem";
import { loadOlder, readActivity } from "./activity";
import { readKeys } from "./chain";
import type { RangeKey } from "./chartWords";
import { readDay, readHistory } from "./history";
import { findByName, ownName } from "./names";
import { savedPeople } from "./saved";
import { loadAccount, type StoredAccount } from "./vault";
import type { Moment } from "./worth";

/** This browser's account: undefined while loading, null when there is none. */
export function useAccount(): StoredAccount | null | undefined {
  const [account, setAccount] = useState<StoredAccount | null | undefined>(undefined);
  useEffect(() => setAccount(loadAccount()), []);
  return account;
}

/** The account's keys on X Layer, so a recovery nobody asked for is noticed. */
export const useKeys = (address: Address | undefined) =>
  useQuery({
    queryKey: ["keys", address ?? "none"],
    queryFn: () => readKeys(address as Address),
    enabled: !!address,
    refetchInterval: 60_000,
  });

export const useOwnName = (address: Address | undefined) =>
  useQuery({
    queryKey: ["own-name", address ?? "none"],
    queryFn: () => ownName(address as Address),
    enabled: !!address,
    retry: false,
    staleTime: 60_000,
  });

/** Who a typed name is, once the typing stops. */
export function useNamed(name: string | null) {
  const [settled, setSettled] = useState(name);
  useEffect(() => {
    const wait = setTimeout(() => setSettled(name), 400);
    return () => clearTimeout(wait);
  }, [name]);
  return useQuery({
    queryKey: ["named", settled ?? "none"],
    queryFn: () => findByName(settled as string),
    enabled: !!name && settled === name,
    retry: false,
    // Short, because what it pays can change.
    staleTime: 30_000,
  });
}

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

export { useAssets, useLive } from "./chainQueries";

export interface History {
  moments: Moment[];
  /** Only the first quarter of it is in: enough to draw a line, and to say what moved if the account held still. */
  rough?: true;
}

/** Past prices and balances for a chart. Refreshed each minute, which asks only for the newest moments. */
export function useHistory(address: Address | undefined, range: RangeKey, start?: bigint, enabled = true) {
  const queries = useQueryClient();
  const queryKey = ["history", address ?? "none", range, `${start ?? ""}`];
  return useQuery<History>({
    queryKey,
    enabled,
    staleTime: 55_000,
    refetchInterval: 60_000,
    queryFn: async () => ({
      moments: await readHistory(address, range, start, (moments) => {
        if (!queries.getQueryData(queryKey)) queries.setQueryData<History>(queryKey, { moments, rough: true });
      }),
    }),
  });
}

/** What each stock costs now and cost a day ago. */
export const useDay = () =>
  useQuery({ queryKey: ["day"], queryFn: readDay, staleTime: 55_000, refetchInterval: 60_000 });

/** What this device calls the other person in a payment. */
export function useNameOf() {
  const [names, setNames] = useState<ReadonlyMap<string, string>>(new Map());
  useEffect(() => setNames(new Map(savedPeople().map((p) => [p.address.toLowerCase(), p.name]))), []);
  return useCallback((i: ActivityItem) => (i.other ? names.get(i.other.toLowerCase()) : undefined), [names]);
}
