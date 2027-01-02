"use client";

import { type Address, formatUsd, STOCKS } from "@app/shared";
import { useEffect, useRef, useState } from "react";
import { displayTicker } from "../../lib/display";
import { marketNow } from "../../lib/market";
import { StockTile } from "../StockTile";
import { PouchSquares } from "./pouchSquares";
import { RISING } from "./samples";
import { isCalm } from "./useSeen";

const EVERY = 60_000;
const AGAIN = 10_000;

/** What one share costs now, read from X Layer once the page has settled and again every minute it is in view. */
function useSharePrices(box: React.RefObject<HTMLElement | null>) {
  const [read, setRead] = useState<{ e8: ReadonlyMap<Address, bigint>; live: boolean }>();
  useEffect(() => {
    let here = true;
    let seen = false;
    let last = 0;
    const stocks = STOCKS.filter((s) => RISING.some((r) => r.token === s.token));
    const look = async () => {
      if (!seen || document.hidden || Date.now() - last < EVERY) return;
      last = Date.now();
      // Its own file, asked for after the page is drawn: the first screen never waits for a price.
      const found = await import("../../lib/chain").then((c) => c.readSharePrices(stocks)).catch(() => []);
      if (!here) return;
      const e8 = new Map(stocks.flatMap((s, i) => (found[i] ? [[s.token, found[i]] as const] : [])));
      // A price that can't be read again is taken away, never left to grow old.
      if (!e8.size) last += AGAIN - EVERY;
      setRead(e8.size ? { e8, live: marketNow(Date.now()).state === "open" } : undefined);
    };
    const watch = new IntersectionObserver(([e]) => {
      seen = !!e?.isIntersecting;
      void look();
    });
    const start = setTimeout(() => box.current && watch.observe(box.current), 300);
    const again = setInterval(look, 5_000);
    return () => {
      here = false;
      clearTimeout(start);
      clearInterval(again);
      watch.disconnect();
    };
  }, [box]);
  return read;
}

const share = (at: number, from: number, to: number) => Math.min(1, Math.max(0, (at - from) / (to - from)));
/** Leaves quickly and settles. */
const settle = (t: number) => 1 - (1 - t) ** 3;
const smooth = (t: number) => t * t * (3 - 2 * t);

/** Where a stock rests, from the middle of the window: an arc around the pouch, or two rows over it on a phone. */
function rest(i: number, { width, drawn, rim, tall }: { width: number; drawn: number; rim: number; tall: number }) {
  const from = i - (RISING.length - 1) / 2;
  const out = Math.abs(from);
  if (width >= 900) {
    const top = Math.max(88, rim - tall - drawn * 0.06);
    return { x: from * Math.min(320, drawn * 0.46), y: top + drawn * (out > 1 ? 0.46 : out * 0.15) };
  }
  const across = Math.min(132, width * 0.315);
  const low = rim - tall - 20;
  const high = low - tall - 28;
  const spare = Math.max(0, high - 110) * 0.3;
  if (out === 1) return { x: from * across * 0.56, y: low - spare };
  return { x: (from / 2) * across, y: high - spare - (out ? 0 : 26) };
}
/** The order they come out in, lowest place first. */
const TURN = RISING.map((_, i) => i).sort((a, b) => Math.abs(b - 2) - Math.abs(a - 2) || a - b);

/** The pouch opens as the page scrolls, and the stocks in it rise out (brand.md §10.4). Scrolling back closes it. */
export function HeroPouch({ payments }: { payments: boolean }) {
  const stage = useRef<HTMLDivElement>(null);
  const prices = useSharePrices(stage);
  useEffect(() => {
    const box = stage.current;
    const hero = box?.parentElement;
    const [back, front] = box?.querySelectorAll("canvas") ?? [];
    const list = [...(box?.querySelectorAll<HTMLElement>("li") ?? [])];
    const note = box?.querySelector<HTMLElement>(".hero-note");
    if (!box || !hero || !back || !front || !note) return;
    const calm = isCalm();
    const pouch = new PouchSquares(back, front, Math.min(76, Math.max(46, Math.round(back.clientWidth / 8.4)))); // r1-ok: how many squares
    let at = { width: 0, high: 0, drawn: 0, first: 0, top: 0, tall: 0, hero: 0, way: 1 };
    let asked = 0;

    const draw = () => {
      asked = 0;
      const { width, drawn, first, top, tall, hero: starts, way } = at;
      const p = calm ? 1 : share(scrollY - starts, 0, way);
      const y = first + (top - first) * smooth(share(p, 0, 0.5));
      back.style.transform = front.style.transform = `translate(-50%, ${y}px)`;
      pouch.set(smooth(share(p, 0.06, 0.42)));
      const mouth = y + drawn * 0.3;
      const rim = top + drawn * 0.15;
      TURN.forEach((i, n) => {
        const li = list[i];
        if (!li) return;
        const t = share(p, 0.26 + n * 0.085, 0.62 + n * 0.085);
        const to = rest(i, { width, drawn, rim, tall });
        // Out through the mouth, over the edge, and down to its place: one curve through a point above the pouch.
        const e = settle(t);
        const over = { x: to.x * 0.3, y: Math.min(to.y, rim - tall) - drawn * 0.1 };
        const x = 2 * (1 - e) * e * over.x + e * e * to.x;
        const up = (1 - e) ** 2 * mouth + 2 * (1 - e) * e * over.y + e * e * to.y;
        li.style.transform = `translate(-50%, 0) translate(${x}px, ${up}px) scale(${0.5 + 0.5 * e})`;
        li.style.opacity = t > 0 ? "1" : "0";
        li.style.setProperty("--said", `${share(t, 0.55, 0.9)}`);
      });
      note.style.opacity = `${share(p, 0.7, 0.9)}`;
    };
    const ask = () => {
      if (!asked) asked = requestAnimationFrame(draw);
    };
    const measure = () => {
      const [width, high, drawn] = [box.clientWidth, box.clientHeight, back.clientWidth];
      const say = hero.querySelector<HTMLElement>(".wrap");
      const words = !calm && say ? say.offsetTop + say.offsetHeight : 0;
      // The tie starts a little under the top of the drawing, and the pouch ends a little above its bottom.
      const top = high - note.offsetHeight - 36 - drawn * 0.91;
      const first = Math.max(top, words + 14 - drawn * 0.07);
      const way = Math.max(1, hero.offsetHeight - high);
      at = { width, high, drawn, first, top, tall: list[0]?.offsetHeight ?? 0, hero: hero.offsetTop, way };
      pouch.size(drawn);
      draw();
    };
    const sized = new ResizeObserver(measure);
    sized.observe(box);
    // A price arriving makes them taller.
    if (list[0]) sized.observe(list[0]);
    measure();
    if (!calm && scrollY < 40) pouch.fill(3, 300);

    const lean = (e: PointerEvent) => {
      if (e.pointerType === "touch") return;
      const r = front.getBoundingClientRect();
      pouch.lean([(e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height]);
    };
    const away = () => pouch.lean(null);
    addEventListener("scroll", ask, { passive: true });
    if (!calm) hero.addEventListener("pointermove", lean);
    hero.addEventListener("pointerleave", away);
    return () => {
      cancelAnimationFrame(asked);
      sized.disconnect();
      removeEventListener("scroll", ask);
      hero.removeEventListener("pointermove", lean);
      hero.removeEventListener("pointerleave", away);
      pouch.stop();
    };
  }, []);
  return (
    <div ref={stage} className="hero-stage">
      <div aria-hidden="true">
        <canvas className="hero-pouch" />
      </div>
      <ul aria-label="An example of what a Pouch can hold">
        {RISING.map((s) => {
          const e8 = prices?.e8.get(s.token);
          return (
            <li key={s.token}>
              <StockTile token={s.token} size="lg" />
              <b>
                {s.shares} {displayTicker(s.ticker)}
              </b>
              {e8 ? <span>{formatUsd(e8 / 100n)} a share</span> : null}
            </li>
          );
        })}
      </ul>
      <div aria-hidden="true">
        <canvas className="hero-pouch" />
      </div>
      <p className="hero-note">
        {payments ? "" : "Payments aren’t switched on yet. "}
        {prices ? (prices.live ? "Live prices. " : "Last prices: the US market is closed. ") : ""}
        The amounts held are an example.
      </p>
    </div>
  );
}
