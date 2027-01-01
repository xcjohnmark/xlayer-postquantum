"use client";

import { useEffect, useRef, useState } from "react";
import { Player, type Start } from "./Player";
import type { Step } from "./tour";
import { isCalm, useSeen } from "./useSeen";

const STEPS: { title: string; text: string; start: Start; steps: Step[] }[] = [
  {
    title: "Create your account",
    text: "One passkey and one recovery code.",
    start: "passkey",
    steps: [{ tap: "Create passkey", wait: 1_200 }],
  },
  {
    title: "Bring your stocks",
    text: "From OKX Wallet, another wallet or an exchange.",
    start: "where",
    steps: [
      { tap: "In OKX Wallet", wait: 1_000 },
      { tap: "Connect", wait: 1_200 },
      { tap: "Move", wait: 1_100 },
    ],
  },
  {
    title: "Pay",
    text: "Type an amount. See what you keep. Confirm.",
    start: "amount",
    steps: [
      { tap: "2", wait: 1_000 },
      { tap: "4", wait: 250 },
      { tap: "Continue", wait: 900 },
      { tap: "Pay $24.00", wait: 1_300 },
    ],
  },
];

/** The three steps of starting, each played on the phone. The line under a step says how long it has left (site.css). */
export function Walk() {
  const box = useRef<HTMLDivElement>(null);
  const seen = useSeen(box, 0.35);
  const [at, setAt] = useState(0);
  const [auto, setAuto] = useState(false);
  useEffect(() => setAuto(seen && !isCalm()), [seen]);
  const step = STEPS[at] ?? STEPS[0];
  return (
    <div ref={box} className="wrap two two-top">
      <div>
        <h2 className="d2">Bring the stocks you already hold</h2>
        <ol className="walk">
          {STEPS.map((s, i) => (
            <li
              key={s.title}
              data-run={auto && i === at ? "" : undefined}
              onAnimationEnd={(e) => e.pseudoElement === "::after" && setAt((i + 1) % STEPS.length)}
            >
              <button type="button" aria-expanded={i === at} onClick={() => setAt(i)}>
                <span>{i + 1}</span>
                <span className="d3">{s.title}</span>
                <span className="more">
                  <span>{s.text}</span>
                </span>
              </button>
            </li>
          ))}
        </ol>
      </div>
      {/* Touching the phone is taking over: the steps stop moving on by themselves. */}
      <div className="shot" onClickCapture={(e) => e.isTrusted && setAuto(false)}>
        {step ? <Player key={at} start={step.start} theme="dark" steps={step.steps} once /> : null}
      </div>
    </div>
  );
}
