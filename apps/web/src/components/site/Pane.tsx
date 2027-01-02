"use client";

/**
 * One part of the app, alone, at the size people will use it (brand.md §10.4). It works from the start by mouse, touch
 * and keyboard, on sample money. Nothing in it signs, sends, stores or asks the network for anything.
 */

import { InPhone } from "../../lib/useMedia";
import { Screens, type Start } from "./Screens";
import { Try } from "./Try";

export type Show = "pay" | "send" | Extract<Start, "pick" | "stock" | "till">;

const LABEL: Record<Show, string> = {
  pay: "Try it: pay Café Mila from a stock",
  send: "Try it: send Ada some NVDA",
  pick: "Try it: choose which stocks to bring in from OKX Wallet",
  stock: "Try it: the price of AAPL over time, and what you hold of it",
  till: "Try it: a code at the counter for a $9.50 payment",
};

export function Pane({ show }: { show: Show }) {
  return (
    <figure className="pane-box">
      <section className="phone pane" aria-label={LABEL[show]}>
        <div className="phone-screen">
          <InPhone value={true}>
            {show === "pay" || show === "send" ? <Try give={show === "send"} /> : <Screens start={show} alone />}
          </InPhone>
        </div>
      </section>
      <figcaption>Sample money</figcaption>
    </figure>
  );
}
