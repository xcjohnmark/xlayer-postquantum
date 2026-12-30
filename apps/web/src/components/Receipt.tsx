import type { ReactNode } from "react";
import { iconExternal } from "../icons/generated";
import { Icon } from "./Icon";
import { type KeyValue, KeyValues } from "./PasskeySheet";
import { Avatar } from "./Recipient";

/**
 * A receipt (brand.md §9.1, flow 1 screen 8 and flow 10): who, the amount, its status, then every fact as a line:
 * date, legs, reference prices and their time, market state, fees, note. A shared receipt shows amounts, date,
 * note and link, never a balance.
 */
export function Receipt({
  who,
  headline,
  amount,
  status,
  rows,
  txHash,
}: {
  /** "@kofi" or "Café Mila". */
  who: string;
  /** "Sent to @kofi" */
  headline: string;
  amount: ReactNode;
  status: ReactNode;
  rows: readonly KeyValue[];
  txHash?: `0x${string}`;
}) {
  return (
    <article className="stack-panels">
      <header className="receipt-head">
        <Avatar name={who} />
        <b>{headline}</b>
        {amount}
        {status}
      </header>
      <section className="card">
        <KeyValues rows={rows} />
      </section>
      {txHash ? (
        <a
          className="btn btn-block"
          href={`https://www.oklink.com/xlayer/tx/${txHash}`}
          target="_blank"
          rel="noopener noreferrer"
        >
          <Icon icon={iconExternal} />
          View on OKLink
        </a>
      ) : null}
    </article>
  );
}
