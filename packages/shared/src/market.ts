/**
 * Market state, liquidity tiers and what each allows (technical.md §7.4; product.md §2.6, §4.4, §8.2; plan 3.5.2–3.5.4).
 * Pure functions of their inputs; whoever has the prices feeds them (the wallet before signing, the relayer before delivering).
 */

export type MarketState = "HIDDEN" | "PAUSED" | "UNPRICED" | "LIVE" | "CLOSED";
export type Tier = 1 | 2 | 3;

export type PausedReason =
  "TRANSFERS_PAUSED" | "CORPORATE_ACTION" | "MULTIPLIER_CHANGE_SOON" | "SEQUENCER" | "PRICE_CONTINUITY";

export interface MarketInputs {
  nowSec: bigint;
  allowlisted: boolean;
  /** The token's transfers are paused. */
  transferPaused: boolean;
  hasFeed: boolean;
  /** Largest trade at ≤ 1% price impact, USDC raw; null when no fresh depth (counts as missing). */
  maxSafeSizeUsdc: bigint | null;
  /** The issuer has halted this stock. */
  registryPaused: boolean;
  /** When a pending multiplier takes effect: 0 when none is announced (technical.md §5.5). */
  multiplierEffectiveAtSec: bigint;
  sequencerUp: boolean;
  sequencerStartedAtSec: bigint;
  /** False when the newest round is > 10% from both the previous round and the TWAP. */
  continuityOk: boolean;
  /** From the session calendar (calendar.ts). */
  sessionOpen: boolean;
  feedUpdatedAtSec: bigint;
  liveMaxAgeSec?: bigint;
}

export interface MarketResult {
  state: MarketState;
  reason?: PausedReason;
  /** Sends with no conversion (a PAUSED state still allows them unless transfers themselves are paused). */
  transfersAllowed: boolean;
  conversionsAllowed: boolean;
}

export const LIVE_MAX_AGE_SEC = 26n * 3600n;
export const SEQUENCER_GRACE_SEC = 3600n;
/** The issuer's own advice: no conversions from 15 minutes before a multiplier change to 15 minutes after. */
export const MULTIPLIER_WINDOW_SEC = 15n * 60n;
/** `at` is when a change takes effect, or 0 when none is announced. */
export const nearMultiplierChange = (at: bigint, now: bigint): boolean =>
  at > 0n && (at > now ? at - now : now - at) <= MULTIPLIER_WINDOW_SEC;
export const UNPRICED_BELOW_USDC = 50_000_000n; // $50
export const TIER1_FROM_USDC = 1_000_000_000n; // $1,000

const paused = (reason: PausedReason, transfersAllowed = true): MarketResult => ({
  state: "PAUSED",
  reason,
  transfersAllowed,
  conversionsAllowed: false,
});

/** technical.md §7.4, in order. */
export function marketState(i: MarketInputs): MarketResult {
  if (!i.allowlisted) return { state: "HIDDEN", transfersAllowed: false, conversionsAllowed: false };
  if (i.transferPaused) return paused("TRANSFERS_PAUSED", false);
  if (!i.hasFeed || i.maxSafeSizeUsdc === null || i.maxSafeSizeUsdc < UNPRICED_BELOW_USDC) {
    return { state: "UNPRICED", transfersAllowed: true, conversionsAllowed: false };
  }
  if (i.registryPaused) return paused("CORPORATE_ACTION");
  if (nearMultiplierChange(i.multiplierEffectiveAtSec, i.nowSec)) return paused("MULTIPLIER_CHANGE_SOON");
  if (!i.sequencerUp || i.nowSec - i.sequencerStartedAtSec <= SEQUENCER_GRACE_SEC) return paused("SEQUENCER");
  if (!i.continuityOk) return paused("PRICE_CONTINUITY");
  const maxAge = i.liveMaxAgeSec ?? LIVE_MAX_AGE_SEC;
  if (i.sessionOpen && i.nowSec - i.feedUpdatedAtSec <= maxAge) {
    return { state: "LIVE", transfersAllowed: true, conversionsAllowed: true };
  }
  return { state: "CLOSED", transfersAllowed: true, conversionsAllowed: true };
}

/** product.md §4.4: Tier 1 has a feed and ≥ $1,000 of safe size; Tier 2 has a feed; Tier 3 has none. */
export function liquidityTier(convertible: boolean, maxSafeSizeUsdc: bigint | null): Tier {
  if (!convertible) return 3;
  return maxSafeSizeUsdc !== null && maxSafeSizeUsdc >= TIER1_FROM_USDC ? 1 : 2;
}

/** technical.md §7.1: a new answer more than 10% from BOTH the previous round and the DEX TWAP fails continuity. */
export function continuityOk(newE8: bigint, previousE8: bigint, twapE8: bigint): boolean {
  const far = (a: bigint, b: bigint) => (a > b ? a - b : b - a) * 10n > b;
  return !(far(newE8, previousE8) && far(newE8, twapE8));
}

export type Action = "receive" | "sendAsIs" | "cashToCash" | "payBySelling" | "convert";

export interface Allowed {
  allowed: boolean;
  /** CLOSED conversions need explicit consent and run with halved caps (product.md §8.3). */
  afterHours?: boolean;
  note?: string;
}

/** product.md §8.2 as data. `convert` covers buy, sell, swap and sends that need converting. */
export function allowedAction(action: Action, state: MarketState, tier: Tier, transfersPaused = false): Allowed {
  if (state === "HIDDEN") return { allowed: false };
  switch (action) {
    case "receive":
      return { allowed: !transfersPaused };
    case "cashToCash":
      return { allowed: true };
    case "sendAsIs":
      return { allowed: !transfersPaused };
    case "payBySelling":
    case "convert":
      if (state === "PAUSED" || state === "UNPRICED" || tier === 3) return { allowed: false };
      if (state === "LIVE") return tier === 1 ? { allowed: true } : { allowed: true, note: "small amounts only" };
      // CLOSED: Tier 1 only, with consent and lower caps.
      return tier === 1 ? { allowed: true, afterHours: true } : { allowed: false, note: "Tier 1 only after hours" };
  }
}
