/**
 * Error catalogue (product.md §5.5, §6.3; plan 3.7). Every quote error maps to one plain-language message and the alternatives the wallet offers. No "gas", "slippage" or hex.
 */

import { formatUsd } from "./format";

export type QuoteErrorCode =
  | "INSUFFICIENT_SPENDABLE"
  | "AMOUNT_TOO_SMALL"
  | "MARKET_PAUSED"
  | "UNPRICED"
  | "PRICE_GAP_TOO_WIDE"
  | "NEEDS_AFTER_HOURS_CONSENT"
  | "POOL_TOO_THIN"
  | "RECIPIENT_BLOCKED"
  | "RECIPIENT_NOT_ALLOWED"
  | "REQUEST_NOT_OPEN"
  | "REQUEST_SIGNATURE_INVALID"
  | "LIMIT_REACHED"
  | "REGION_NOT_SUPPORTED"
  // Beyond product.md §6.3: states the wallet must also explain (§5.5).
  | "QUOTE_EXPIRED"
  | "SEQUENCER_DOWN"
  | "NO_GAS"
  | "ALREADY_PAID"
  | "PAYMENTS_PAUSED"
  | "UNKNOWN";

export interface QuoteError {
  code: QuoteErrorCode;
  message: string;
  details?: Record<string, string>;
}

export interface ErrorCopy {
  message: string;
  alternatives: readonly string[];
}

const usd = (micros?: string) => (micros ? formatUsd(BigInt(micros)) : undefined);

/** product.md §5.5. `details` carries amounts as decimal strings of micro-dollars and the stock's ticker. */
export function errorCopy(code: QuoteErrorCode, details: Record<string, string> = {}): ErrorCopy {
  const stock = details.ticker ?? "This stock";
  switch (code) {
    case "INSUFFICIENT_SPENDABLE":
      return {
        message: `You can spend up to ${usd(details.maxUsdMicros) ?? "less than this"} right now.`,
        alternatives: ["Pay that amount", "Add money", "Wait for the market to open"],
      };
    case "AMOUNT_TOO_SMALL":
      return details.kind === "send"
        ? { message: "The smallest payment is $0.01.", alternatives: ["Enter a larger amount"] }
        : {
            message: "The smallest conversion is $1.00.",
            alternatives: ["Send cash or the same stock instead (minimum $0.01)"],
          };
    case "MARKET_PAUSED":
      return {
        message: `${stock} is temporarily paused by its issuer for a corporate action.`,
        alternatives: ["Use another stock", "Try later"],
      };
    case "UNPRICED":
      return {
        message: `${stock} has no reference price, so it can't be converted. You can still send it to someone who wants it.`,
        alternatives: ["Use another stock", "Use cash"],
      };
    case "PRICE_GAP_TOO_WIDE":
      return {
        message: `${stock} is trading ${details.gapPercent ?? "more than 10"}% away from its last price. To protect you, it can't be sold right now.`,
        alternatives: ["Pay from cash", "Use another stock", "Wait for the market to open"],
      };
    case "NEEDS_AFTER_HOURS_CONSENT":
      return {
        message: "The US market is closed. Paying now means selling at after-hours prices.",
        alternatives: ["Accept after-hours pricing", "Pay from cash", "Wait for the market to open"],
      };
    case "POOL_TOO_THIN":
      return {
        message: `There isn't enough ${details.ticker ?? "of this stock"} trading right now to sell ${usd(details.amountUsdMicros) ?? "that much"} at a fair price.`,
        alternatives: [
          details.maxUsdMicros ? `Pay ${usd(details.maxUsdMicros)} now` : "Pay a smaller amount",
          "Split across your other stocks",
        ],
      };
    case "RECIPIENT_BLOCKED":
      return {
        message: `This wallet can't receive ${details.ticker ?? "this stock"}.`,
        alternatives: ["Deliver cash instead"],
      };
    case "RECIPIENT_NOT_ALLOWED":
      return {
        message: "Pouch can't send money to this address.",
        alternatives: ["Check the address with the person you're paying"],
      };
    case "REQUEST_NOT_OPEN":
      return { message: "This request is no longer open.", alternatives: ["Ask the recipient for a new one"] };
    case "REQUEST_SIGNATURE_INVALID":
      return {
        message: "This request couldn't be verified, so Pouch won't pay it.",
        alternatives: ["Ask the recipient for a new link"],
      };
    case "LIMIT_REACHED":
      return {
        message: `This is above your limit${usd(details.maxUsdMicros) ? ` of ${usd(details.maxUsdMicros)}` : ""} for now.`,
        alternatives: ["Pay a smaller amount", "See your limits in Settings"],
      };
    case "REGION_NOT_SUPPORTED":
      return { message: "Pouch isn't available in your country.", alternatives: [] };
    case "QUOTE_EXPIRED":
      return { message: "Prices moved. Here's an updated quote.", alternatives: ["Check and confirm again"] };
    case "SEQUENCER_DOWN":
      return { message: "X Layer is having a hiccup. No money has moved.", alternatives: ["Try again"] };
    case "NO_GAS":
      return {
        message: "The network fee could not be covered. No money has moved.",
        alternatives: ["Add money"],
      };
    case "ALREADY_PAID":
      return {
        message: "This payment has already gone through. We won't send it twice.",
        alternatives: ["View it in Activity"],
      };
    case "PAYMENTS_PAUSED":
      return {
        message: "Payments are paused for now. Your money is safe in your wallet.",
        alternatives: ["Try later"],
      };
    default:
      return { message: "Something went wrong. No money has moved.", alternatives: ["Try again"] };
  }
}
