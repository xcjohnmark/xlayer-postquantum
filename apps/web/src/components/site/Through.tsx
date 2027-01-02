"use client";

/**
 * "Get paid with a link", in one picture: what people pay with goes into the pouch, and dollars come out. Two copies of
 * one row of cards lie exactly on top of each other, each cut off at the middle, and a slab covers the cut (site.css).
 */

import { formatUsd, STOCKS } from "@app/shared";
import { useRef, useState } from "react";
import { PouchSymbol } from "../Logo";
import { CashDisc, StockTile } from "../StockTile";
import { four, PAID_WITH, soldFor } from "./samples";
import { useSeen } from "./useSeen";

const CARDS = PAID_WITH.map(({ stock, usdcRaw }) => ({
  key: stock.ticker,
  token: stock.token,
  name: STOCKS.find((s) => s.token === stock.token)?.name ?? "",
  gives: `${four(soldFor(usdcRaw, stock))} shares`,
  gets: formatUsd(usdcRaw),
}));
/** Enough that neither end shows in any window. */
const COPIES = [0, 1, 2];

export function Through() {
  const box = useRef<HTMLDivElement>(null);
  const seen = useSeen(box, 0.1);
  const [off, setOff] = useState(false);
  const [resting, setResting] = useState(false);
  const first = CARDS[0];
  return (
    <>
      <div
        ref={box}
        className="through"
        role="img"
        aria-label={`People pay with what they hold, and you get dollars. For example, ${first?.gives} of ${first?.name} go in, and ${first?.gets} comes out.`}
        data-still={!seen || off || resting ? "" : undefined}
        onPointerEnter={(e) => e.pointerType === "mouse" && setResting(true)}
        onPointerLeave={() => setResting(false)}
      >
        <div className="way in">
          <div className="cards">
            {COPIES.map((n) =>
              CARDS.map((c) => (
                <span key={`${n}${c.key}`} className="pass">
                  <StockTile token={c.token} />
                  <span>
                    <b>{c.name}</b>
                    {c.gives}
                  </span>
                </span>
              )),
            )}
          </div>
        </div>
        <div className="way out">
          <div className="cards">
            {COPIES.map((n) =>
              CARDS.map((c) => (
                <span key={`${n}${c.key}`} className="pass">
                  <CashDisc />
                  <span>
                    <b>{c.gets}</b>
                    received
                  </span>
                </span>
              )),
            )}
          </div>
        </div>
        <div className="slab">
          <PouchSymbol size={64} />
        </div>
      </div>
      <div className="through-foot">
        <p>Sample money</p>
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
          <span className="visually-hidden"> the moving cards</span>
        </button>
      </div>
    </>
  );
}
