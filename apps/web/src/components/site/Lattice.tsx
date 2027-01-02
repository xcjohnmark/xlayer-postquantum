"use client";

import { useEffect, useRef } from "react";
import { isCalm } from "./useSeen";

/** The field behind "Only you can move your money". Its points shrink from the pointer: nothing reaches the middle. */
export function Lattice() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current;
    const x = c?.getContext("2d");
    const section = c?.closest("section");
    if (!c || !x || !section) return;
    const calm = isCalm();
    const dpr = Math.min(devicePixelRatio || 1, 2);
    const AWAY = -999;
    let [w, h, raf, shown] = [0, 0, 0, false];
    let [mx, my, tx, ty] = [AWAY, AWAY, AWAY, AWAY];
    const clamp = (n: number) => Math.min(1, Math.max(0, n));

    const draw = (t: number) => {
      mx += (tx - mx) * 0.14;
      my += (ty - my) * 0.14;
      x.clearRect(0, 0, c.width, c.height);
      x.fillStyle = "#fff";
      x.beginPath();
      const small = w < 900;
      const s = (small ? 20 : 26) * dpr;
      const time = calm ? 0 : t / 2600;
      for (let j = 0, Y = s / 2; Y < c.height; Y += s, j++) {
        for (let i = 0, X = s / 2; X < c.width; X += s, i++) {
          const dx = (X - c.width / 2) / (c.width * (small ? 0.62 : 0.4));
          const dy = (Y - c.height / 2) / (c.height * (small ? 0.36 : 0.34));
          // Nothing under the top bar, and nothing that runs into the facts below.
          const edge = Math.min((Y / dpr - 84) / 60, (h - Y / dpr - 12) / 80);
          const clear = clamp((Math.hypot(dx, dy) - 0.86) * 2.4) * clamp(edge);
          if (clear <= 0) continue;
          const v = 0.5 + 0.5 * Math.sin(i * 0.34 + j * 0.2 + time) * Math.cos(j * 0.42 - i * 0.12 - time * 0.7);
          const near = Math.min(1, Math.hypot(X / dpr - mx, Y / dpr - my) / 150);
          const z = s * (0.07 + 0.6 * v * v) * clear * (0.16 + 0.84 * near * near);
          x.rect(X - z / 2, Y - z / 2, z, z);
        }
      }
      x.fill();
    };
    const loop = (t: number) => {
      draw(t);
      raf = shown && !calm ? requestAnimationFrame(loop) : 0;
    };
    const move = (e: PointerEvent) => {
      const b = c.getBoundingClientRect();
      const arriving = tx === AWAY;
      tx = e.clientX - b.left;
      ty = e.clientY - b.top;
      if (arriving) [mx, my] = [tx, ty];
    };
    const leave = () => {
      [tx, ty] = [AWAY, AWAY];
    };
    section.addEventListener("pointermove", move);
    section.addEventListener("pointerleave", leave);
    const size = new ResizeObserver(() => {
      [w, h] = [c.clientWidth, c.clientHeight];
      c.width = Math.round(w * dpr); // r1-ok: pixels
      c.height = Math.round(h * dpr); // r1-ok: pixels
      draw(performance.now());
    });
    size.observe(c);
    const watch = new IntersectionObserver(([e]) => {
      shown = !!e?.isIntersecting;
      if (shown && !raf) raf = requestAnimationFrame(loop);
    });
    watch.observe(c);
    return () => {
      cancelAnimationFrame(raf);
      size.disconnect();
      watch.disconnect();
      section.removeEventListener("pointermove", move);
      section.removeEventListener("pointerleave", leave);
    };
  }, []);
  return (
    <div className="field" aria-hidden="true">
      <canvas ref={ref} />
    </div>
  );
}
