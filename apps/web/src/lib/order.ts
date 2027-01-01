import type { Conversion, Payment, Sale } from "@app/shared";
import type { Given } from "./convert";

/** What the person is about to sign, fixed before the confirm sheet opens so it shows exactly that. */
export type Order =
  | { kind: "payment"; payment: Payment }
  /** `about` is the stock the pool should take at its current price; `sale.maxSold` is the most it can. */
  | { kind: "sale"; sale: Sale; about: bigint }
  /** Several steps, then one payment. `given` is what leaves the account; `swap` is set when stock becomes stock. */
  | {
      kind: "conversion";
      conversion: Conversion;
      given: readonly Given[];
      swap?: { about: bigint; costBps: bigint };
    };

/** The parts every kind has: who gets paid what, and the fee. */
export const terms = (o: Order) => (o.kind === "sale" ? o.sale : o.kind === "conversion" ? o.conversion : o.payment);
