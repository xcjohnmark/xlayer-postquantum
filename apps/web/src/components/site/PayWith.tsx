"use client";

import { formatUsd, pouchFee } from "@app/shared";
import { useState } from "react";
import { Segmented } from "../AmountEntry";
import { Figure } from "../Money";
import { AAPL, four, NVDA, soldFor } from "./samples";

const ASKED = 120_000_000n;
const WITH = {
  cash: () => formatUsd(ASKED + pouchFee(ASKED)),
  aapl: () => `${four(soldFor(ASKED, AAPL))} AAPL`,
  nvda: () => `${four(soldFor(ASKED, NVDA))} NVDA`,
};

/** Whatever they pay with, the same dollars arrive. */
export function PayWith() {
  const [from, setFrom] = useState<keyof typeof WITH>("aapl");
  return (
    <div className="pay-with">
      <Segmented
        label="They pay with"
        value={from}
        onValue={setFrom}
        options={[
          { value: "aapl", label: "AAPL" },
          { value: "nvda", label: "NVDA" },
          { value: "cash", label: "Cash" },
        ]}
      />
      <dl aria-live="polite">
        <div>
          <dt>They spend</dt>
          <dd>
            <Figure text={WITH[from]()} />
          </dd>
        </div>
        <div>
          <dt>You get</dt>
          <dd>{formatUsd(ASKED)}</dd>
        </div>
      </dl>
    </div>
  );
}
