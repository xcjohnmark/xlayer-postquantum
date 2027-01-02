"use client";

/**
 * The phone on the website (brand.md §10.4). It runs the app's own screens on sample money and presses its own buttons
 * while someone looks at it. A click hands it over: from then on it is theirs to try. Nothing in it signs, sends, stores
 * or asks the network for anything.
 */

import { type RefObject, useCallback, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { InPhone } from "../../lib/useMedia";
import { Screens, type Start } from "./Screens";
import { StatusBar } from "./StatusBar";
import { type Step, useTour } from "./tour";

const LABEL = "Pouch on a phone: one balance, how it moved, and the stocks and cash it is made of";

export function Player({
  start = "home",
  theme,
  steps,
}: {
  start?: Start;
  theme: "light" | "dark";
  steps?: readonly Step[];
}) {
  const box = useRef<HTMLDivElement>(null);
  const [live, setLive] = useState(false);
  const [run, setRun] = useState(0);
  const again = useCallback(() => setRun((n) => n + 1), []);
  const dot = useTour(box, steps, { off: live, again });
  return (
    // biome-ignore lint/a11y/noStaticElementInteractions: a picture that plays itself. A keyboard has the real app
    // biome-ignore lint/a11y/useKeyWithClickEvents: one link away, and nothing here is needed to read the page
    // biome-ignore lint/a11y/useAriaPropsSupportedByRole: it is a picture or a group, and both can have a name
    <div
      ref={box}
      className="phone"
      data-theme={theme}
      role={live ? "group" : "img"}
      aria-label={LABEL}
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
