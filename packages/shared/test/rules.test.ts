import fc from "fast-check";
import { describe, expect, it } from "vitest";
import {
  type Address,
  allowedAction,
  CASH,
  changedLines,
  continuityOk,
  liquidityTier,
  type MarketInputs,
  marketState,
  needsSecondConfirmation,
  type PlanInput,
  plan,
  resolveDelivery,
  STOCKS,
  type StockHolding,
  spendableNow,
  WAD,
} from "../src/index.js";

const USDC = CASH.usdc;
const AAPL = STOCKS[0]?.token as Address;
const NVDA = STOCKS[4]?.token as Address; // any second stock

describe("3.5 market state", () => {
  const now = 1_765_400_000n;
  const base: MarketInputs = {
    nowSec: now,
    allowlisted: true,
    transferPaused: false,
    hasFeed: true,
    maxSafeSizeUsdc: 3_200_000_000n,
    registryPaused: false,
    multiplierEffectiveAtSec: 0n,
    sequencerUp: true,
    sequencerStartedAtSec: now - 86_400n,
    continuityOk: true,
    sessionOpen: true,
    feedUpdatedAtSec: now - 600n,
  };
  it("TC3.20 a feed 10.8 hours old during a session is LIVE", () => {
    expect(marketState({ ...base, feedUpdatedAtSec: now - 38_880n }).state).toBe("LIVE");
  });
  it("TC3.21 conversions pause from 15 minutes before a multiplier change to 15 minutes after", () => {
    for (const at of [now - 900n, now, now + 900n]) {
      expect(marketState({ ...base, multiplierEffectiveAtSec: at })).toMatchObject({
        state: "PAUSED",
        reason: "MULTIPLIER_CHANGE_SOON",
        transfersAllowed: true,
      });
    }
  });
  it("TC3.22 a change long past, far ahead or never announced pauses nothing", () => {
    expect(marketState({ ...base, multiplierEffectiveAtSec: now - 901n }).state).toBe("LIVE");
    expect(marketState({ ...base, multiplierEffectiveAtSec: now + 901n }).state).toBe("LIVE");
    expect(marketState({ ...base, multiplierEffectiveAtSec: 0n }).state).toBe("LIVE");
  });
  it("TC3.23 a sequencer restarted 20 minutes ago pauses every stock", () => {
    expect(marketState({ ...base, sequencerStartedAtSec: now - 1_200n })).toMatchObject({
      state: "PAUSED",
      reason: "SEQUENCER",
    });
  });
  it("TC3.24 no feed is UNPRICED; transfers still allowed", () => {
    expect(marketState({ ...base, hasFeed: false })).toMatchObject({
      state: "UNPRICED",
      transfersAllowed: true,
      conversionsAllowed: false,
    });
  });
  it("closed session, transfer pause, corporate action, continuity", () => {
    expect(marketState({ ...base, sessionOpen: false }).state).toBe("CLOSED");
    expect(marketState({ ...base, transferPaused: true })).toMatchObject({ state: "PAUSED", transfersAllowed: false });
    expect(marketState({ ...base, registryPaused: true })).toMatchObject({ reason: "CORPORATE_ACTION" });
    expect(continuityOk(120n, 100n, 100n)).toBe(false);
    expect(continuityOk(120n, 100n, 118n)).toBe(true);
    expect(liquidityTier(true, 999_999_999n)).toBe(2);
    expect(liquidityTier(true, 1_000_000_000n)).toBe(1);
    expect(liquidityTier(false, null)).toBe(3);
  });
  it("product.md §8.2 matrix", () => {
    expect(allowedAction("convert", "CLOSED", 1)).toEqual({ allowed: true, afterHours: true });
    expect(allowedAction("convert", "CLOSED", 2).allowed).toBe(false);
    expect(allowedAction("payBySelling", "PAUSED", 1).allowed).toBe(false);
    expect(allowedAction("sendAsIs", "UNPRICED", 3).allowed).toBe(true);
    expect(allowedAction("sendAsIs", "PAUSED", 1, true).allowed).toBe(false);
    expect(allowedAction("cashToCash", "PAUSED", 1).allowed).toBe(true);
  });
});

describe("3.6 planner", () => {
  const aapl = (raw: bigint, extra: Partial<StockHolding> = {}): StockHolding => ({
    token: AAPL,
    raw,
    priceE8: 250_00000000n,
    state: "LIVE",
    tier: 1,
    maxSafeSizeUsdc: 3_200_000_000n,
    ...extra,
  });
  const nvda = (raw: bigint, extra: Partial<StockHolding> = {}): StockHolding => ({
    token: NVDA,
    raw,
    priceE8: 180_00000000n,
    state: "LIVE",
    tier: 1,
    maxSafeSizeUsdc: 50_000_000_000n,
    ...extra,
  });
  const input = (over: Partial<PlanInput>): PlanInput => ({
    amountUsdc: 200_000_000n,
    delivery: { kind: "cash" },
    cashUsdc: 0n,
    stocks: [aapl(40n * WAD)],
    settings: { cashFirst: true, spendingOrder: [], neverSpend: [] },
    afterHoursConsent: false,
    feeBps: 50n,
    ...over,
  });

  it("TC3.25 product §3.1: one AAPL leg raising $201.00", () => {
    expect(plan(input({}))).toEqual({
      ok: true,
      kind: "convert",
      legs: [{ source: AAPL, usdc: 201_000_000n }],
      feeUsdc: 1_000_000n,
      totalUsdc: 201_000_000n,
    });
  });
  it("TC3.26 cash first, then AAPL raises $70.50", () => {
    const p = plan(input({ amountUsdc: 100_000_000n, cashUsdc: 30_000_000n }));
    expect(p).toMatchObject({
      ok: true,
      legs: [
        { source: "cash", usdc: 30_000_000n },
        { source: AAPL, usdc: 70_500_000n },
      ],
    });
  });
  it("TC3.27 never-spend leaves nothing to spend", () => {
    expect(plan(input({ settings: { cashFirst: true, spendingOrder: [], neverSpend: [AAPL] } }))).toEqual({
      ok: false,
      code: "INSUFFICIENT_SPENDABLE",
      maxUsdc: 0n,
    });
  });
  it("TC3.28 above one stock's safe size, split across two in depth order", () => {
    const p = plan(input({ amountUsdc: 5_000_000_000n, stocks: [aapl(40n * WAD), nvda(100n * WAD)] }));
    expect(p).toMatchObject({ ok: true, legs: [{ source: NVDA, usdc: 5_025_000_000n }] }); // NVDA is deeper
    const q = plan(input({ amountUsdc: 8_000_000_000n, stocks: [aapl(40n * WAD), nvda(30n * WAD)] })); // NVDA $5,400 then AAPL
    expect(q).toMatchObject({ ok: true, legs: [{ source: NVDA }, { source: AAPL }] });
  });
  it("TC3.29 CLOSED: a Tier 2 stock isn't used", () => {
    const p = plan(input({ stocks: [aapl(40n * WAD, { state: "CLOSED", tier: 2 })], afterHoursConsent: true }));
    expect(p).toMatchObject({ ok: false, code: "INSUFFICIENT_SPENDABLE" });
  });
  it("TC3.30 CLOSED: the leg is capped at half the safe size", () => {
    const p = plan(
      input({ amountUsdc: 3_000_000_000n, stocks: [aapl(40n * WAD, { state: "CLOSED" })], afterHoursConsent: true }),
    );
    expect(p).toMatchObject({ ok: false, code: "INSUFFICIENT_SPENDABLE", maxUsdc: 1_592_039_800n });
    const without = plan(input({ stocks: [aapl(40n * WAD, { state: "CLOSED" })] }));
    expect(without).toMatchObject({ ok: false, code: "NEEDS_AFTER_HOURS_CONSENT" });
  });
  it("TC3.31 the recipient wants AAPL and the payer holds AAPL: sent as is", () => {
    expect(plan(input({ delivery: { kind: "stock", token: AAPL }, cashUsdc: 500_000_000n }))).toEqual({
      ok: true,
      kind: "asIs",
      token: AAPL,
      feeUsdc: 1_000_000n,
    });
  });
  it("TC3.35 and TC3.42 minimums", () => {
    expect(plan(input({ amountUsdc: 990_000n }))).toMatchObject({ ok: false, code: "AMOUNT_TOO_SMALL" });
    expect(plan(input({ amountUsdc: 9_999n, cashUsdc: 1_000_000n }))).toMatchObject({
      ok: false,
      code: "AMOUNT_TOO_SMALL",
    });
    expect(plan(input({ amountUsdc: 10_000n, cashUsdc: 1_000_000n }))).toMatchObject({ ok: true, kind: "cash" });
  });
  it("TC3.32 property: spendableNow is exactly the most plan() can deliver", () => {
    fc.assert(
      fc.property(
        fc.bigInt({ min: 0n, max: 5_000_000_000n }),
        fc.bigInt({ min: 0n, max: 100n * WAD }),
        fc.bigInt({ min: 0n, max: 100n * WAD }),
        fc.boolean(),
        (cash, aRaw, nRaw, cashFirst) => {
          const i = input({
            cashUsdc: cash,
            stocks: [aapl(aRaw), nvda(nRaw)],
            settings: { cashFirst, spendingOrder: [], neverSpend: [] },
          });
          const max = spendableNow(i);
          if (max >= MIN && !plan({ ...i, amountUsdc: max }).ok) return false;
          return !plan({ ...i, amountUsdc: max + 1n }).ok;
        },
      ),
      { numRuns: 300 },
    );
  });
  const MIN = 1_000_000n;
  it("TC3.33, TC3.34 delivery resolution", () => {
    const can = () => true as const;
    expect(resolveDelivery({ usdc: USDC, canDeliverStock: can }).delivery).toEqual({ kind: "cash" });
    const blocked = resolveDelivery({
      usdc: USDC,
      preference: { token: AAPL, acceptStockWhenClosed: false },
      canDeliverStock: () => "RECIPIENT_BLOCKED",
    });
    expect(blocked).toMatchObject({
      delivery: { kind: "cash" },
      fallbackReason: "RECIPIENT_BLOCKED",
      source: "preference",
    });
    const fromRequest = resolveDelivery({
      usdc: USDC,
      request: { receiveToken: NVDA, acceptStockWhenClosed: true },
      preference: { token: AAPL, acceptStockWhenClosed: false },
      canDeliverStock: can,
    });
    expect(fromRequest).toMatchObject({
      delivery: { kind: "stock", token: NVDA },
      source: "request",
      acceptStockWhenClosed: true,
    });
  });
  it("TC3.36 refresh: a 0.6% move is flagged, 0.4% is not", () => {
    expect(changedLines({ sell: 1_000_000n, fee: 5_000n }, { sell: 1_006_000n, fee: 5_020n })).toEqual(["sell"]);
  });
  it("TC3.37 first $260 payment to a new address needs a second confirmation", () => {
    expect(
      needsSecondConfirmation({
        amountUsdc: 260_000_000n,
        holdingsValueUsdc: 10_000_000_000n,
        firstPaymentToAddress: true,
      }),
    ).toBe("FIRST_TO_ADDRESS");
    expect(
      needsSecondConfirmation({
        amountUsdc: 260_000_000n,
        holdingsValueUsdc: 10_000_000_000n,
        firstPaymentToAddress: false,
      }),
    ).toBe(false);
    expect(
      needsSecondConfirmation({
        amountUsdc: 2_500_000_000n,
        holdingsValueUsdc: 10_000_000_000n,
        firstPaymentToAddress: false,
      }),
    ).toBe("LARGE");
  });
});
