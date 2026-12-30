/**
 * Typed client for the Pouch API (plan 8.3.4), shared by the wallet and the SDK. Every response is validated, and every
 * amount crosses the boundary as a decimal string and becomes a `bigint` here (R1): a float, a JSON number or anything
 * that isn't a whole number in an amount field is a protocol error, never a rounding. Errors arrive in the API's
 * envelope `{ error: { code, message, details } }` and are thrown as `PouchApiError`.
 */

import * as v from "valibot";
import type { Address, Hex } from "viem";

const Raw = v.pipe(
  v.string(),
  v.regex(/^\d{1,78}$/),
  v.transform((s: string) => BigInt(s)),
);
const NullableRaw = v.nullable(Raw);
const Addr = v.pipe(
  v.string(),
  v.regex(/^0x[0-9a-fA-F]{40}$/),
  v.transform((s) => s.toLowerCase() as Address),
);
const Hex32 = v.pipe(
  v.string(),
  v.regex(/^0x[0-9a-fA-F]{64}$/),
  v.transform((s) => s.toLowerCase() as Hex),
);
const HexData = v.pipe(
  v.string(),
  v.regex(/^0x([0-9a-fA-F]{2})*$/),
  v.transform((s) => s as Hex),
);
const Int = v.pipe(v.number(), v.integer());

const MarketStateS = v.picklist(["LIVE", "CLOSED", "PAUSED", "UNPRICED"]);
const TierS = v.picklist([1, 2]);

export const HealthSchema = v.object({
  ok: v.boolean(),
  version: v.string(),
  router: v.nullable(Addr),
  routerAbiHash: v.string(),
  rpcHeadAgeSec: v.nullable(Int),
});

export const StockPriceSchema = v.object({
  token: Addr,
  ticker: v.string(),
  state: MarketStateS,
  reason: v.optional(v.string()),
  refPriceE8: NullableRaw,
  refUpdatedAt: v.nullable(Int),
  refRoundId: v.nullable(v.string()),
  dexSpotE8: NullableRaw,
  dexTwapE8: NullableRaw,
  gapBps: v.nullable(Int),
  maxSafeSizeUsdMicros: NullableRaw,
  multiplierWad: NullableRaw,
  pendingMultiplier: v.nullable(v.object({ multiplierWad: Raw, effectiveAt: Int })),
  tier: TierS,
  computedAt: Int,
});
export const StocksSchema = v.object({ stocks: v.array(StockPriceSchema) });

export const MarketStateSchema = v.object({
  session: v.looseObject({ open: v.boolean() }),
  stocks: v.array(v.object({ token: Addr, state: MarketStateS, reason: v.nullable(v.string()), tier: TierS })),
});

export const HoldingsSchema = v.object({
  address: Addr,
  cash: v.object({ token: Addr, usdcRaw: Raw }),
  stocks: v.array(
    v.object({
      token: Addr,
      ticker: v.string(),
      rawAmount: Raw,
      sharesAmount: Raw,
      valueUsdcRaw: NullableRaw,
      state: MarketStateS,
      tier: TierS,
    }),
  ),
  otherAssets: v.array(v.object({ symbol: v.string(), token: v.nullable(Addr), rawAmount: Raw, decimals: Int })),
  spendableNowUsdcRaw: Raw,
});

const CallSchema = v.object({ to: Addr, data: HexData, value: Raw });

const GuardSchema = v.object({
  bandBps: Int,
  allowClosed: v.boolean(),
  twapBandBps: Int,
  rateBandBps: Int,
  deadline: Raw,
});

const PayPreviewSchema = v.object({
  action: v.picklist(["pay", "send"]),
  deliver: v.object({
    kind: v.picklist(["cash", "stock"]),
    token: Addr,
    amount: Raw,
    fallbackReason: v.optional(v.string()),
  }),
  legs: v.array(v.object({ token: Addr, maxIn: Raw, usdcOut: Raw })),
  fee: v.object({ token: Addr, amount: Raw }),
  marketState: v.picklist(["LIVE", "CLOSED", "NONE"]),
  gapBps: Int,
  guard: v.nullable(GuardSchema),
});

const PayOptionSchema = v.object({
  quoteId: v.string(),
  paymentId: Hex32,
  calls: v.array(CallSchema),
  preview: PayPreviewSchema,
  deadline: Int,
  usdc: Addr,
});

export const PayQuoteSchema = v.union([
  v.object({
    ...PayOptionSchema.entries,
    needsWarning: v.boolean(),
    changed: v.optional(v.array(v.string())),
    stockInstead: v.optional(PayOptionSchema),
  }),
  // Converting was refused or needs the warning; the recipient takes the payer's stock as is (plan 5.6.6).
  v.object({
    blocked: v.looseObject({ code: v.string() }),
    stockInstead: PayOptionSchema,
  }),
]);

export const SwapQuoteSchema = v.object({
  quoteId: v.string(),
  paymentId: Hex32,
  calls: v.array(CallSchema),
  preview: v.object({ action: v.picklist(["buy", "sell", "swap"]), minOut: Raw, pulled: Raw, guard: GuardSchema }),
  deadline: Int,
  usdc: Addr,
});

export const ReportSchema = v.union([
  v.object({ status: v.literal("submitted") }),
  v.object({
    status: v.literal("settled"),
    finality: v.picklist(["unsafe", "safe", "finalized"]),
    paymentKey: Hex32,
    kind: v.string(),
    requestId: v.nullable(v.string()),
  }),
]);

export const PaymentStatusSchema = v.object({
  payments: v.array(
    v.object({
      paymentId: Hex32,
      paymentKey: Hex32,
      kind: v.picklist(["send", "pay", "buy", "sell", "swap", "send_out", "external"]),
      payer: Addr,
      recipient: Addr,
      legs: v.array(v.object({ token: Addr, raw: Raw })),
      deliveredToken: v.nullable(Addr),
      deliveredRaw: NullableRaw,
      feeToken: v.nullable(Addr),
      feeRaw: NullableRaw,
      marketState: v.nullable(Int),
      memo: v.nullable(v.string()),
      requestId: v.nullable(v.string()),
      status: v.picklist(["quoted", "submitted", "settled", "failed", "expired"]),
      failureReason: v.nullable(v.string()),
      txHash: v.nullable(Hex32),
      blockNumber: NullableRaw,
      blockTimestampMs: v.nullable(Int),
      finality: v.nullable(v.picklist(["unsafe", "safe", "finalized"])),
    }),
  ),
});

export type Health = v.InferOutput<typeof HealthSchema>;
export type StockPrice = v.InferOutput<typeof StockPriceSchema>;
export type MarketStateResponse = v.InferOutput<typeof MarketStateSchema>;
export type Holdings = v.InferOutput<typeof HoldingsSchema>;
export type PayQuote = v.InferOutput<typeof PayQuoteSchema>;
export type SwapQuote = v.InferOutput<typeof SwapQuoteSchema>;
export type ReportResult = v.InferOutput<typeof ReportSchema>;
export type PaymentRecord = v.InferOutput<typeof PaymentStatusSchema>["payments"][number];

export interface PayQuoteRequest {
  action: "pay" | "send";
  requestId?: Hex;
  recipient?: Address;
  amountUsdcRaw?: bigint;
  memo?: Hex;
  useCash?: boolean;
  previousQuoteId?: string;
  afterHoursConsent?: boolean;
  acceptedGapBps?: number;
}

export interface SwapQuoteRequest {
  action: "buy" | "sell" | "swap";
  fromToken: Address;
  toToken: Address;
  amountInRaw: bigint;
  afterHoursConsent?: boolean;
  acceptedGapBps?: number;
}

export class PouchApiError extends Error {
  constructor(
    readonly code: string,
    message: string,
    readonly status: number,
    readonly details: Record<string, unknown> = {},
  ) {
    super(message);
    this.name = "PouchApiError";
  }
}

export interface PouchApiOptions {
  /** e.g. https://api.usepouch.xyz */
  baseUrl: string;
  fetch?: typeof fetch;
  /** The wallet sends its session cookie; the SDK on a shop's page sends an API key instead (Stage 15). */
  credentials?: "include" | "omit" | "same-origin";
  headers?: Record<string, string>;
}

/** JSON with bigints as decimal strings, the API's wire format (R1). */
export function toWire(body: unknown): string {
  return JSON.stringify(body, (_k, val) => (typeof val === "bigint" ? val.toString() : val));
}

export class PouchApi {
  private readonly base: string;
  private readonly fetcher: typeof fetch;

  constructor(private readonly opts: PouchApiOptions) {
    this.base = opts.baseUrl.replace(/\/+$/, "");
    this.fetcher = opts.fetch ?? ((input, init) => fetch(input, init));
  }

  private async call<S extends v.GenericSchema>(
    schema: S,
    path: string,
    init: { method?: "GET" | "POST" | "PUT" | "DELETE"; body?: unknown; idempotencyKey?: string } = {},
  ): Promise<v.InferOutput<S>> {
    const headers: Record<string, string> = { accept: "application/json", ...this.opts.headers };
    if (init.body !== undefined) headers["content-type"] = "application/json";
    if (init.idempotencyKey) headers["idempotency-key"] = init.idempotencyKey;
    // Built first, then passed: Workers' RequestInit type has no `credentials`, and this file also compiles there.
    const request = {
      method: init.method ?? "GET",
      headers,
      credentials: this.opts.credentials ?? "include",
      ...(init.body !== undefined ? { body: toWire(init.body) } : {}),
    };
    const res = await this.fetcher(`${this.base}${path}`, request);
    const json: unknown = await res.json().catch(() => null);
    if (!res.ok) {
      const e = (json as { error?: { code?: string; message?: string; details?: Record<string, unknown> } })?.error;
      throw new PouchApiError(e?.code ?? "INTERNAL", e?.message ?? `HTTP ${res.status}`, res.status, e?.details ?? {});
    }
    const parsed = v.safeParse(schema, json);
    if (!parsed.success) throw new PouchApiError("BAD_RESPONSE", `Unexpected response from ${path}`, res.status);
    return parsed.output;
  }

  health() {
    return this.call(HealthSchema, "/v1/health");
  }

  nonce() {
    return this.call(v.object({ nonce: v.string() }), "/v1/auth/nonce");
  }

  verify(message: string, signature: Hex) {
    return this.call(v.object({ address: Addr, newDevice: v.boolean() }), "/v1/auth/verify", {
      method: "POST",
      body: { message, signature },
    });
  }

  logout() {
    return this.call(v.object({ ok: v.boolean() }), "/v1/auth/logout", { method: "POST" });
  }

  me() {
    return this.call(v.object({ address: Addr }), "/v1/me");
  }

  stocks() {
    return this.call(StocksSchema, "/v1/stocks");
  }

  marketState() {
    return this.call(MarketStateSchema, "/v1/market-state");
  }

  holdings(address: Address) {
    return this.call(HoldingsSchema, `/v1/holdings/${address}`);
  }

  /** A fresh quote each time: the server stores it only when it is returned (plan 5.6.5). */
  quotePay(req: PayQuoteRequest, idempotencyKey?: string) {
    return this.call(PayQuoteSchema, "/v1/quotes", {
      method: "POST",
      body: req,
      ...(idempotencyKey ? { idempotencyKey } : {}),
    });
  }

  quoteSwap(req: SwapQuoteRequest, idempotencyKey?: string) {
    return this.call(SwapQuoteSchema, "/v1/quotes", {
      method: "POST",
      body: req,
      ...(idempotencyKey ? { idempotencyKey } : {}),
    });
  }

  /** After the transaction is included (technical §15.2 path 1). Safe to repeat. */
  report(paymentId: Hex, txHash: Hex) {
    return this.call(ReportSchema, "/v1/payments/report", {
      method: "POST",
      body: { paymentId, txHash },
      idempotencyKey: `report:${paymentId}:${txHash}`,
    });
  }

  payment(paymentIdOrKey: Hex) {
    return this.call(PaymentStatusSchema, `/v1/payments/${paymentIdOrKey}`);
  }
}
