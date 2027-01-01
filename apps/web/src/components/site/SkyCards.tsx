"use client";

import { type PointerEvent, useEffect, useRef } from "react";
import { useMarket } from "../../lib/useMarket";
import { MOTION_OK } from "../../lib/useMedia";

const LATE = { price: "Within 2% of the issuer’s", ok: "You tick to accept", limits: "Normal" };
const CARDS = [
  {
    sky: "pre",
    when: "Pre-market",
    title: "Before the bell",
    what: "Coffee at 8, paid from AAPL.",
    from: "4:00",
    to: "to 9:30 AM ET",
    ...LATE,
  },
  {
    sky: "open",
    when: "Market open",
    title: "Live",
    what: "Live prices, no extra step.",
    from: "9:30",
    to: "to 4:00 PM ET",
    price: "Live reference",
    ok: "Not needed",
    limits: "Normal",
  },
  {
    sky: "after",
    when: "After hours",
    title: "After the close",
    what: "Dinner at 7, your limit shown first.",
    from: "4:00",
    to: "to 8:00 PM ET",
    ...LATE,
  },
  {
    sky: "closed",
    when: "Market closed",
    title: "Nights and weekends",
    what: "Stocks on weeknights, dollars at weekends.",
    from: "8:00",
    to: "PM to 4:00 AM ET",
    ...LATE,
  },
] as const;

/** Tilt and shine follow a mouse, through CSS variables set in the CSSOM (the CSP forbids style attributes). */
function tilt(e: PointerEvent<HTMLElement>) {
  if (e.pointerType !== "mouse" || !matchMedia(MOTION_OK).matches) return;
  const card = e.currentTarget;
  const r = card.getBoundingClientRect();
  const x = (e.clientX - r.left) / r.width;
  const y = (e.clientY - r.top) / r.height;
  card.dataset.tilting = "";
  card.style.setProperty("--ry", `${(x - 0.5) * 8}deg`);
  card.style.setProperty("--rx", `${(0.5 - y) * 6}deg`);
  card.style.setProperty("--mx", `${x * 100}%`);
  card.style.setProperty("--my", `${y * 100}%`);
}

function untilt(e: PointerEvent<HTMLElement>) {
  delete e.currentTarget.dataset.tilting;
  e.currentTarget.style.removeProperty("--rx");
  e.currentTarget.style.removeProperty("--ry");
}

/** The four market states as skies; the current one is lit and tagged. A swipeable row on phones, opened on "Now". */
export function SkyCards() {
  const row = useRef<HTMLUListElement>(null);
  const now = useMarket()?.state;
  useEffect(() => {
    const card = row.current?.querySelector<HTMLElement>("[data-now]");
    if (!row.current || !card || !now) return;
    if (row.current.scrollWidth > row.current.clientWidth)
      row.current.scrollLeft = card.offsetLeft - (row.current.clientWidth - card.offsetWidth) / 2;
  }, [now]);
  return (
    // biome-ignore lint/a11y/noNoninteractiveTabindex: on phones the row scrolls sideways, so the keyboard must reach it
    <ul className="skycards" ref={row} data-lit={now ? "" : undefined} tabIndex={0} aria-label="Market hours">
      {CARDS.map((c) => (
        <li
          key={c.sky}
          className="skycard"
          data-sky={c.sky}
          data-now={c.sky === now ? "" : undefined}
          data-reveal=""
          onPointerMove={tilt}
          onPointerLeave={untilt}
        >
          <div className="art" aria-hidden="true">
            <i />
            <i />
            <i />
          </div>
          <div className="when">
            <span>{c.when}</span>
            {c.sky === now ? <span className="now-tag">Now</span> : null}
          </div>
          <h3>{c.title}</h3>
          <p className="what">{c.what}</p>
          <div className="amt">
            {c.from}
            <small>{c.to}</small>
          </div>
          <dl>
            <div>
              <dt>Price</dt>
              <dd>{c.price}</dd>
            </div>
            <div>
              <dt>Your OK</dt>
              <dd>{c.ok}</dd>
            </div>
            <div>
              <dt>Limits</dt>
              <dd>{c.limits}</dd>
            </div>
          </dl>
          <span className="shine" aria-hidden="true" />
        </li>
      ))}
    </ul>
  );
}
