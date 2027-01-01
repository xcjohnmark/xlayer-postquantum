import type { ReactNode } from "react";
import { Landing } from "./Landing";
import { Keep } from "./Money";
import type { Left } from "./OrderReview";

/** What a payment looks like on its way and once it has landed. The screen decides which, from X Layer (R22). */
export function SentFace({
  landed,
  to,
  amount,
  words,
  keep,
}: {
  /** Undefined when it didn't go through, or isn't known to have. */
  landed: boolean | undefined;
  to: ReactNode;
  amount: string;
  words: string | undefined;
  keep?: Left | undefined;
}) {
  return (
    <>
      <section className="mid">
        {landed === undefined ? null : <Landing landed={landed} />}
        {to}
        <h2 className={amount.length > 10 ? "money money-lg" : "money money-xl"}>{amount}</h2>
        <p className="lead" role="status">
          {words}
        </p>
      </section>
      {landed ? <Keep left={keep} /> : null}
    </>
  );
}
