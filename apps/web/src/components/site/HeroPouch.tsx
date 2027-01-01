"use client";

import { formatUsd } from "@app/shared";
import { useEffect, useRef, useState } from "react";
import { PouchSquares } from "./pouchSquares";

const SPENT = [
  ["Café Mila", 24_000_000n],
  ["Groceries", 61_400_000n],
  ["Kofi", 40_000_000n],
  ["Airtime", 5_000_000n],
] as const;

/** The pouch fills once. Then a payment leaves it now and then, and what it was for shows beside it. */
export function HeroPouch() {
  const ref = useRef<HTMLCanvasElement>(null);
  const [paid, setPaid] = useState<{ n: number; shown: boolean }>({ n: 0, shown: false });
  useEffect(() => {
    const c = ref.current;
    if (!c) return;
    const small = innerWidth < 900;
    const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const pouch = new PouchSquares(c, small ? 46 : 64);
    if (calm) {
      setPaid({ n: 0, shown: true });
      return () => pouch.stop();
    }
    const timers = new Set<ReturnType<typeof setTimeout>>();
    const later = (ms: number, work: () => void) => timers.add(setTimeout(work, ms));
    let n = 0;
    const spend = () => {
      later(5_200, spend);
      if (document.hidden || c.getBoundingClientRect().bottom < 0) return;
      const now = n++ % SPENT.length;
      pouch.pay(small ? 0.72 : 0.98, small ? 0.12 : 0.3);
      later(620, () => setPaid({ n: now, shown: true }));
      later(3_400, () => setPaid({ n: now, shown: false }));
    };
    later(pouch.fill(3, 300) + 500, spend);

    const hero = c.closest("section");
    const lean = (e: PointerEvent) => {
      if (e.pointerType === "touch") return;
      const r = c.getBoundingClientRect();
      const [x, y] = [(e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height];
      pouch.light = Math.max(-1, Math.min(1, (x - 0.5) * 2.2));
      pouch.near = [x, y];
    };
    const rest = () => {
      pouch.light = null;
      pouch.near = null;
    };
    hero?.addEventListener("pointermove", lean);
    hero?.addEventListener("pointerleave", rest);
    return () => {
      hero?.removeEventListener("pointermove", lean);
      hero?.removeEventListener("pointerleave", rest);
      for (const t of timers) clearTimeout(t);
      pouch.stop();
    };
  }, []);
  const [who, usdcRaw] = SPENT[paid.n] ?? SPENT[0];
  return (
    <div aria-hidden="true">
      <canvas ref={ref} className="hero-pouch" />
      <div className="spent" data-shown={paid.shown ? "" : undefined}>
        <b>{who}</b>
        <span>−{formatUsd(usdcRaw)}</span>
      </div>
    </div>
  );
}
