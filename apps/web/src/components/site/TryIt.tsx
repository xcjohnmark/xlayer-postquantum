"use client";

import { lazy, Suspense, useEffect, useRef, useState } from "react";
import { useMarket } from "../../lib/useMarket";
import type { SimMarket } from "./simulation";

const Simulator = lazy(() => import("./Simulator").then((m) => ({ default: m.Simulator })));

/** Holds the simulator's place, so nothing jumps when it arrives. */
const Waiting = () => (
  <div className="try" aria-busy="true">
    <div className="side" />
    <div className="sim-frame">
      <div className="phone phone-sim">
        <span className="island" />
        <div className="screen">
          <div className="app on" />
        </div>
      </div>
      <div className="sim-foot" />
    </div>
  </div>
);

/** The simulator, loaded only when someone scrolls near it (plan W2.1). It starts in the live market's state. */
export function TryIt() {
  const box = useRef<HTMLDivElement>(null);
  const [near, setNear] = useState(false);
  const live = useMarket()?.state;
  useEffect(() => {
    if (!box.current) return;
    const io = new IntersectionObserver(
      ([e]) => {
        if (!e?.isIntersecting) return;
        setNear(true);
        io.disconnect();
      },
      { rootMargin: "800px 0px" },
    );
    io.observe(box.current);
    return () => io.disconnect();
  }, []);
  const market: SimMarket = live === "open" || live === "closed" ? live : "after";
  return (
    <div ref={box}>
      {near && live ? (
        <Suspense fallback={<Waiting />}>
          <Simulator market={market} />
        </Suspense>
      ) : (
        <Waiting />
      )}
    </div>
  );
}
