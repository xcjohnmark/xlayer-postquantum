"use client";

/**
 * A phone on the website (brand.md §10.4). It runs the app's own screens on sample money and presses its own buttons
 * while someone looks at it. A click hands it over: from then on it is theirs to try. Nothing in it signs, sends, stores
 * or asks the network for anything.
 */

import { type RefObject, useCallback, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { InPhone } from "../../lib/useMedia";
import { Screens, type Start } from "./Screens";
import { StatusBar } from "./StatusBar";
import { type Step, useTour } from "./tour";

export type { Start };

/** What the picture shows, in words. Only the screens a phone on the page starts on. */
const LABEL: Partial<Record<Start, string>> = {
  home: "Pouch on a phone: one balance, how it moved, and the stocks and cash it is made of",
  check: "Pouch on a phone: checking a $24.00 payment to Café Mila, then paying it",
  amount: "Pouch on a phone: typing an amount and paying Café Mila",
  send: "Pouch on a phone: sending Ada 2.5 shares of NVDA as they are",
  stock: "Pouch on a phone: the price of AAPL over time, and what you hold of it",
  request: "Pouch on a phone: a request for $120.00, with its code and link",
  till: "Pouch on a phone: a code at the counter for a $9.50 payment, then Paid",
  passkey: "Pouch on a phone: creating an account with a passkey",
  where: "Pouch on a phone: bringing stocks in from OKX Wallet",
  pick: "Pouch on a phone: choosing which stocks to bring in from OKX Wallet",
};

export function Player({
  start,
  theme,
  steps,
  once,
}: {
  start: Start;
  theme: "light" | "dark";
  steps?: readonly Step[];
  /** Plays once and rests on its last screen. */
  once?: boolean;
}) {
  const box = useRef<HTMLDivElement>(null);
  const [live, setLive] = useState(false);
  const [run, setRun] = useState(0);
  const again = useCallback(() => setRun((n) => n + 1), []);
  const dot = useTour(box, steps, { off: live, once: !!once, again });
  return (
    // biome-ignore lint/a11y/noStaticElementInteractions: a picture that plays itself. A keyboard has the real app
    // biome-ignore lint/a11y/useKeyWithClickEvents: one link away, and nothing here is needed to read the page
    // biome-ignore lint/a11y/useAriaPropsSupportedByRole: it is a picture or a group, and both can have a name
    <div
      ref={box}
      className="phone"
      data-theme={theme}
      role={live ? "group" : "img"}
      aria-label={LABEL[start]}
      onClick={(e) => {
        if (live || !e.isTrusted) return;
        flushSync(() => setLive(true));
        const hit = document.elementFromPoint(e.clientX, e.clientY)?.closest<HTMLElement>("button, a, label");
        if (hit && box.current?.contains(hit)) hit.click();
      }}
    >
      <StatusBar />
      <div className="phone-screen" inert={!live} aria-hidden={!live}>
        <InPhone value={true}>
          <Screens key={run} start={start} />
        </InPhone>
      </div>
      <Finger dot={dot} />
    </div>
  );
}

const Finger = ({ dot }: { dot: RefObject<HTMLSpanElement | null> }) => (
  <span ref={dot} className="finger" aria-hidden="true" />
);
