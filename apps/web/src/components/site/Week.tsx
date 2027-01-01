"use client";

import { useEffect, useRef, useState } from "react";
import { useSeen } from "./useSeen";

const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"] as const;
const HOURS = Array.from({ length: 24 }, (_, h) => h);
const clock = (h: number) => `${h % 12 === 0 ? 12 : h % 12} ${h < 12 ? "am" : "pm"}`;

/** What is open in an hour of an ordinary week, New York time: the market from 9:30 am to 4 pm, Pouch always. */
function kind(day: number, h: number): "market" | "half" | undefined {
  if (day > 4) return undefined;
  return h === 9 ? "half" : h > 9 && h < 16 ? "market" : undefined;
}
const SAYS = { market: "market and Pouch open", half: "market opens at 9:30" };
/** From Friday 8 pm to Sunday 8 pm no stock is sold (technical.md §11.6), so people pay from dollars. */
const weekend = (day: number, h: number) => (day === 4 && h >= 20) || day === 5 || (day === 6 && h < 20);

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

/** The 168 hours of a week, filled in the order they pass. */
export function Week() {
  const grid = useRef<HTMLDivElement>(null);
  const tip = useRef<HTMLDivElement>(null);
  const seen = useSeen(grid, 0.35, true);
  const [now, setNow] = useState<{ day: string; h: number }>();
  const [over, setOver] = useState<{ day: number; h: number }>();
  useEffect(() => {
    // The Content-Security-Policy allows no style attributes in the page, so each hour's turn is set from here.
    for (const c of grid.current?.querySelectorAll<HTMLElement>("i") ?? []) {
      c.style.setProperty("--turn", `${+(c.dataset.h ?? 0) + +(c.dataset.day ?? 0) * 10}`);
    }
    setNow(newYork());
    const t = setInterval(() => setNow(newYork()), 60_000);
    return () => clearInterval(t);
  }, []);
  const isNow = (day: number, h: number) => now?.day === DAYS[day] && now?.h === h;
  const k = over && kind(over.day, over.h);
  return (
    <div className="week-box">
      <div
        ref={grid}
        className="week"
        data-on={seen ? "" : undefined}
        role="img"
        aria-label="The 168 hours of a week. The US market is open Monday to Friday from 9:30 am to 4 pm New York time, 32.5 hours. Pouch works in all 168, from your dollars on weekends."
        onPointerMove={(e) => {
          const c = (e.target as Element).closest<HTMLElement>("i");
          setOver(c ? { day: +(c.dataset.day ?? 0), h: +(c.dataset.h ?? 0) } : undefined);
          const box = grid.current?.getBoundingClientRect();
          if (!c || !box || !tip.current) return;
          const r = c.getBoundingClientRect();
          const half = tip.current.offsetWidth / 2;
          const x = Math.min(box.width - half, Math.max(half, r.left + r.width / 2 - box.left));
          tip.current.style.transform = `translate(${x - half}px, ${r.top - box.top - 44}px)`;
        }}
        onPointerLeave={() => setOver(undefined)}
      >
        <span className="hr" />
        {[0, 6, 12, 18].map((h) => (
          <span key={h} className="hr hr-six">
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
              data-now={isNow(day, h) ? "" : undefined}
            />
          )),
        ])}
      </div>
      <div ref={tip} className="week-tip" data-on={over ? "" : undefined} aria-hidden="true">
        {over
          ? `${DAYS[over.day]} ${clock(over.h)}: ${k ? SAYS[k] : weekend(over.day, over.h) ? "Pouch open, paying from dollars" : "only Pouch open"}`
          : ""}
      </div>
      <div className="week-key">
        <span data-k="both">US market and Pouch open</span>
        <span data-k="pouch">Only Pouch open</span>
        {now ? (
          <span data-k="now">
            Now in New York: {now.day} {clock(now.h)}
          </span>
        ) : null}
      </div>
    </div>
  );
}
