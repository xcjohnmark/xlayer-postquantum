"use client";

import { formatUsd, pouchFee } from "@app/shared";
import { useEffect, useRef, useState } from "react";
import { AAPL, four, soldFor } from "./samples";

const [LEAST, MOST] = [5n, 1_000n];

/** Any amount, its fee, and what would be left of ten shares. */
export function FeeTry() {
  const range = useRef<HTMLInputElement>(null);
  const [dollars, setDollars] = useState(120n);
  const usdcRaw = dollars * 1_000_000n;
  const fee = pouchFee(usdcRaw);
  useEffect(() => {
    range.current?.style.setProperty("--filled", `${((dollars - LEAST) * 1_000n) / (MOST - LEAST)}`);
  }, [dollars]);
  return (
    <div className="card fee-try">
      <label>
        Drag to try an amount
        <input
          ref={range}
          type="range"
          min={5}
          max={1000}
          step={5}
          value={dollars.toString()}
          aria-valuetext={`${formatUsd(usdcRaw)}, fee ${formatUsd(fee)}`}
          onChange={(e) => setDollars(BigInt(e.target.value))}
        />
      </label>
      <p>
        <span>They get</span>
        <b>{formatUsd(usdcRaw)}</b>
      </p>
      <p>
        <span>Fee</span>
        <b>{formatUsd(fee)}</b>
      </p>
      <p>
        <span>You keep</span>
        <b>{four(AAPL.raw - soldFor(usdcRaw, AAPL))} AAPL</b>
      </p>
    </div>
  );
}
