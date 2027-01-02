"use client";

import { STOCKS } from "@app/shared";
import { useState } from "react";
import { displayTicker } from "../../lib/display";
import { StockTile } from "../StockTile";

/** Enough that the strip has no end at any width: each copy is at least a third of the window (site.css). */
const COPIES = [0, 1, 2, 3];

/**
 * The stocks Pouch takes, going by from right to left without end (brand.md §6.5). It rests under a pointer or a
 * keyboard, and the button stops it for good, for anyone on a touch screen too. Without motion it is a plain list.
 */
export function SupportedStocks() {
  const [off, setOff] = useState(false);
  const [resting, setResting] = useState(false);
  return (
    <>
      <div className="wrap">
        <h2>Supported stocks</h2>
        <button
          type="button"
          onFocus={(e) => e.currentTarget.matches(":focus-visible") && setResting(true)}
          onBlur={() => setResting(false)}
          onClick={() => {
            setOff(!off);
            setResting(false);
          }}
        >
          {off ? "Play" : "Pause"}
          <span className="visually-hidden"> the moving list</span>
        </button>
      </div>
      <div
        className="strip"
        data-still={off || resting ? "" : undefined}
        onPointerEnter={(e) => e.pointerType === "mouse" && setResting(true)}
        onPointerLeave={() => setResting(false)}
      >
        {COPIES.map((n) => (
          <ul key={n} aria-hidden={n > 0 || undefined} aria-label={n ? undefined : "Supported stocks"}>
            {STOCKS.map((s) => (
              <li key={s.token}>
                <StockTile token={s.token} />
                {displayTicker(s.ticker)}
              </li>
            ))}
          </ul>
        ))}
      </div>
    </>
  );
}
