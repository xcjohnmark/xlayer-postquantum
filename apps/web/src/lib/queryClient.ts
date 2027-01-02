import { QueryClient } from "@tanstack/react-query";
import { BaseError } from "viem";

/** X Layer's own client has already tried three times. Trying again would only keep someone waiting for the truth. */
export const retry = (failures: number, e: Error) => failures < 1 && !(e instanceof BaseError);

/**
 * Query caching (plan 8.3.4). In memory only: nothing with a balance is persisted or cached by the service worker
 * (plan 8.5.1).
 */
export function makeQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: {
      queries: { staleTime: 10_000, retry, refetchOnWindowFocus: true },
      mutations: { retry: false },
    },
  });
}
