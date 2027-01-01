/**
 * Where signed payment requests are kept (technical.md §12.4). One Durable Object each, named by the request's own
 * fingerprint, so it can only ever hold that request. It is deleted a week after the request expires.
 */

import type { StoredRequest } from "@app/shared";
import type { Hex } from "viem";
import type { Env } from "./env";

/** As stored: amounts stay decimal strings (R1). `signed` is the request exactly as it was sent. */
export interface Kept {
  signed: unknown;
  cancelHash: Hex;
  expiry: number;
  cancelled: boolean;
  payments: { txHash: Hex; payer: string; amount: string }[];
}
export type Change =
  { do: "create"; kept: Kept } | { do: "cancel"; cancelHash: Hex } | { do: "paid"; payment: Kept["payments"][number] };

interface State {
  storage: {
    get<T>(key: string): Promise<T | undefined>;
    put<T>(key: string, value: T): Promise<void>;
    setAlarm(at: number): Promise<void>;
    deleteAll(): Promise<void>;
  };
}

const WEEK = 7 * 86_400_000;
/** A reusable request shows its latest payments. All of them stay on X Layer. */
const MAX_PAYMENTS = 100;

export type Shown = { [K in keyof StoredRequest]: unknown };

/** Reads one request, or changes it. Null when there is no such request. */
export async function askBox(env: Pick<Env, "REQUESTS">, id: Hex, change?: Change): Promise<Shown | null> {
  const init = change ? { method: "POST", body: JSON.stringify(change) } : {};
  const found = await env.REQUESTS.get(env.REQUESTS.idFromName(id) as never).fetch(
    new Request("https://requests/", init),
  );
  return (await found.json()) as Shown | null;
}

export class RequestBox {
  constructor(private readonly state: State) {}

  /** Reached only through the Worker's own binding. Answers null for a request it doesn't have. */
  async fetch(request: Request): Promise<Response> {
    const { storage } = this.state;
    const kept = await storage.get<Kept>("request");
    if (request.method === "GET") return Response.json(kept ? shown(kept) : null);
    const change = (await request.json()) as Change;
    if (change.do === "create") {
      // The same request sent twice is still one request: whoever came first keeps the right to cancel it.
      if (!kept) {
        await storage.put("request", change.kept);
        await storage.setAlarm(change.kept.expiry * 1_000 + WEEK);
      }
      return Response.json(shown(kept ?? change.kept));
    }
    if (!kept) return Response.json(null);
    if (change.do === "cancel") {
      if (change.cancelHash !== kept.cancelHash) return Response.json(null);
      kept.cancelled = true;
    } else if (!kept.payments.some((p) => p.txHash === change.payment.txHash)) {
      kept.payments = [...kept.payments, change.payment].slice(-MAX_PAYMENTS);
    }
    await storage.put("request", kept);
    return Response.json(shown(kept));
  }

  async alarm(): Promise<void> {
    await this.state.storage.deleteAll();
  }
}

const shown = ({ signed, cancelled, payments }: Kept): Shown => ({ signed, cancelled, payments });
