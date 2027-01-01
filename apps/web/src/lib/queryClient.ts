import { QueryClient } from "@tanstack/react-query";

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
