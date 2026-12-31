/** The id after a rewritten prefix (`/pay/{id}`, `/stocks/{token}`), read in the browser (plan 8.3.3). */
export function pathParam(pathname: string, prefix: "/pay/" | "/checkout/" | "/stocks/"): string | null {
  if (!pathname.startsWith(prefix)) return null;
  const rest = decodeURIComponent(pathname.slice(prefix.length)).replace(/\/+$/, "");
  return rest && !rest.includes("/") ? rest : null;
}

export const isRequestId = (s: string | null): s is `0x${string}` => !!s && /^0x[0-9a-fA-F]{64}$/.test(s);
export const isAddress = (s: string | null): s is `0x${string}` => !!s && /^0x[0-9a-fA-F]{40}$/.test(s);
