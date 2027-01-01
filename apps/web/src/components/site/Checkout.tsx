"use client";

import { useEffect, useRef, useState } from "react";
import { iconCheck } from "../../icons/generated";
import { Dots } from "../Button";
import { Icon } from "../Icon";
import { PouchSymbol } from "../Logo";
import { CAFE } from "./samples";
import { isCalm, useSeen } from "./useSeen";

const NEXT = { waiting: ["confirming", 1_900], confirming: ["paid", 1_300], paid: ["waiting", 3_400] } as const;
type At = keyof typeof NEXT;

/** A café's checkout with the button from our developer kit, paid again and again while someone looks at it. */
export function Checkout() {
  const box = useRef<HTMLDivElement>(null);
  const seen = useSeen(box, 0.8);
  const [at, setAt] = useState<At>("waiting");
  useEffect(() => {
    if (!seen || isCalm()) return;
    const [next, ms] = NEXT[at];
    const t = setTimeout(() => setAt(next), ms);
    return () => clearTimeout(t);
  }, [seen, at]);
  return (
    <div
      ref={box}
      className="order"
      data-theme="light"
      data-at={at}
      role="img"
      aria-label="A checkout for $48.00 at Café Mila with a Pay with stocks button. After paying, Café Mila has the money."
    >
      <div className="order-top">
        <span>Order 1042</span>
        <span>
          {CAFE}
          <span className="disc">{at === "paid" ? <Icon icon={iconCheck} /> : "CM"}</span>
        </span>
      </div>
      <p className="money money-xl">$48.00</p>
      <span className="btn btn-primary btn-lg btn-block" aria-busy={at === "confirming"}>
        <span>
          <PouchSymbol size={24} /> Pay with stocks
        </span>
        {at === "confirming" ? <Dots /> : null}
      </span>
      <p className="order-note">
        {at === "waiting" ? "Waiting for payment" : at === "confirming" ? "Confirming" : `${CAFE} received $48.00`}
      </p>
    </div>
  );
}
