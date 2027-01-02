"use client";

import { useEffect, useRef, useState } from "react";
import { useSeen } from "./useSeen";

const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"] as const;
const HOURS = Array.from({ length: 24 }, (_, h) => h);
const clock = (h: number) => `${h % 12 === 0 ? 12 : h % 12} ${h < 12 ? "am" : "pm"}`;

/**
 * What an hour of an ordinary week is like, New York time. The market keeps 9:30 am to 4 pm on weekdays. From Friday 8 pm
 * to Sunday 8 pm no stock is sold (technical.md §11.6), so people pay from dollars.
 */
function kind(day: number, h: number): "market" | "half" | "dollars" | undefined {
  if (day === 5 || (day === 4 && h >= 20) || (day === 6 && h < 20)) return "dollars";
  if (day === 6) return undefined;
  return h === 9 ? "half" : h > 9 && h < 16 ? "market" : undefined;
}

function newYork(): { day: string; h: number } {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "America/New_York",
    weekday: "short",
    hour: "numeric",
    hourCycle: "h23",
  }).formatToParts(new Date());
  const of = (type: string) => parts.find((p) => p.type === type)?.value ?? "";
  return { day: of("weekday"), h: HOURS.find((h) => h === +of("hour")) ?? 0 };
}

/** The 168 hours of a week, filled in the order they pass, and what each shade means. */
export function Week() {
  const grid = useRef<HTMLDivElement>(null);
  const seen = useSeen(grid, 0.35, true);
  const [now, setNow] = useState<{ day: string; h: number }>();
  useEffect(() => {
    // The Content-Security-Policy allows no style attributes in the page, so each hour's turn is set from here.
    for (const c of grid.current?.querySelectorAll<HTMLElement>("i") ?? []) {
      c.style.setProperty("--turn", `${+(c.dataset.h ?? 0) + +(c.dataset.day ?? 0) * 10}`);
    }
    setNow(newYork());
    const t = setInterval(() => setNow(newYork()), 60_000);
    return () => clearInterval(t);
  }, []);
  return (
    <div className="week-box">
      <div
        ref={grid}
        className="week"
        data-on={seen ? "" : undefined}
        role="img"
        aria-label="The 168 hours of a week in New York, shaded by what you can pay from. The list beside it says the same."
      >
        <span />
        {[0, 6, 12, 18].map((h) => (
          <span key={h} className="hr">
            {clock(h)}
          </span>
        ))}
        {DAYS.map((d, day) => [
          <span key={d} className="day">
            {d}
          </span>,
          ...HOURS.map((h) => (
            <i
              key={`${d}${h}`}
              data-day={day}
              data-h={h}
              data-k={kind(day, h)}
              data-now={now?.day === d && now.h === h ? "" : undefined}
            />
          )),
        ])}
      </div>
      <ul className="week-key">
        <li data-k="market">
          <b>Any stock</b>
          Monday to Friday, 9:30 am to 4 pm
        </li>
        <li>
          <b>Most stocks</b>
          Weeknights, once you accept the after-hours price
        </li>
        <li data-k="dollars">
          <b>Dollars only</b>
          Friday 8 pm to Sunday 8 pm, and US market holidays
        </li>
        {/* Only the visitor's clock knows this one. Its room is kept until then, so nothing below it moves. */}
        <li data-k="now" data-wait={now ? undefined : ""}>
          <b>Now</b>
          {now ? `${now.day} ${clock(now.h)} ` : ""}in New York
        </li>
      </ul>
    </div>
  );
}
