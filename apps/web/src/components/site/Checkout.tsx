"use client";

import { useEffect, useRef, useState } from "react";
import { iconCheck } from "../../icons/generated";
import { Button } from "../Button";
import { Icon } from "../Icon";
import { PouchSymbol } from "../Logo";
import { CAFE } from "./samples";

type At = "waiting" | "confirming" | "paid";

/** A café's checkout with the button from our developer kit, for a visitor to press. */
export function Checkout() {
  const [at, setAt] = useState<At>("waiting");
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  const press = () => {
    if (at === "paid") return setAt("waiting");
    setAt("confirming");
    timer.current = setTimeout(() => setAt("paid"), 1_300);
  };
  return (
    <figure className="pane-box">
      <section
        className="order"
        data-theme="light"
        data-at={at}
        aria-label="Try it: a checkout for $48.00 at Café Mila"
      >
        <div className="order-top">
          <span>Order 1042</span>
          <span>
            {CAFE}
            <span className="disc" aria-hidden="true">
              {at === "paid" ? <Icon icon={iconCheck} /> : "CM"}
            </span>
          </span>
        </div>
        <p className="money money-xl">$48.00</p>
        <Button
          variant={at === "paid" ? undefined : "primary"}
          size="lg"
          block
          busy={at === "confirming"}
          onClick={press}
        >
          {at === "paid" ? (
            "Try again"
          ) : (
            <>
              <PouchSymbol size={24} /> Pay with stocks
            </>
          )}
        </Button>
        <p className="order-note" role="status">
          {at === "waiting" ? "Waiting for payment" : at === "confirming" ? "Confirming" : `${CAFE} received $48.00`}
        </p>
      </section>
      <figcaption>Sample money</figcaption>
    </figure>
  );
}
