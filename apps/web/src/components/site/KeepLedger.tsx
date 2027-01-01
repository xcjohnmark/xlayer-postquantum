"use client";

import { formatUsd } from "@app/shared";
import { type ReactNode, useEffect, useLayoutEffect, useRef, useState } from "react";
import { Figure } from "../Money";
import { AAPL, four, soldFor } from "./samples";
import { isCalm, useSeen } from "./useSeen";

const BOOK = [
  ["Café Mila", 24_000_000n],
  ["Groceries", 61_400_000n],
  ["Kofi", 40_000_000n],
  ["Airtime", 5_000_000n],
  ["Landlord", 350_000_000n],
  ["Bus fare", 2_500_000n],
  ["Lunch", 12_800_000n],
] as const;
const SHOWN = 4;

/** What is left after the first `n` payments. After the last one the book starts again. */
function keptAfter(n: number): bigint {
  const done = ((n - 1) % BOOK.length) + 1;
  return BOOK.slice(0, done).reduce((raw, [, usdcRaw]) => raw - soldFor(usdcRaw, AAPL), AAPL.raw);
}

/** Payments land on a list and press it down, and the number of shares kept turns to what is left. */
export function KeepLedger({ children }: { children: ReactNode }) {
  const box = useRef<HTMLDivElement>(null);
  const list = useRef<HTMLUListElement>(null);
  const seen = useSeen(box, 0.3);
  const [n, setN] = useState(SHOWN);
  useEffect(() => {
    if (!seen || isCalm()) return;
    const t = setInterval(() => !document.hidden && setN((x) => x + 1), 2_400);
    return () => clearInterval(t);
  }, [seen]);
  const first = useRef(true);
  // biome-ignore lint/correctness/useExhaustiveDependencies: a new payment is what moves the list
  useLayoutEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    const rows = [...(list.current?.children ?? [])] as HTMLElement[];
    const h = rows[0]?.offsetHeight ?? 0;
    rows.forEach((r, i) => {
      const frames = i
        ? [{ transform: `translateY(${-h}px)` }, { transform: "translateY(6px)", offset: 0.7 }, { transform: "none" }]
        : [
            { transform: `translateY(${-h}px)`, opacity: 0 },
            { transform: "none", opacity: 1 },
          ];
      r.animate(frames, { duration: 480, easing: "cubic-bezier(.2,0,0,1)" });
    });
  }, [n]);
  return (
    <div ref={box} className="wrap">
      <p className="say">You keep</p>
      <p className="keep-num">
        <Figure text={four(keptAfter(n))} /> AAPL
      </p>
      <div className="two two-top">
        <div className="stack">{children}</div>
        <ul ref={list} className="ledger">
          {Array.from({ length: SHOWN }, (_, i) => n - 1 - i).map((k) => {
            const [who, usdcRaw] = BOOK[k % BOOK.length] ?? BOOK[0];
            return (
              <li key={k}>
                <span>{who}</span>
                <span>−{formatUsd(usdcRaw)}</span>
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}
