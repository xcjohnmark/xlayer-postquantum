"use client";

import { useEffect, useRef } from "react";
import { iconCheck } from "../icons/generated";
import { Dots } from "./Button";
import { Icon } from "./Icon";

const SIZE = 240;
const CELL = 12;

/**
 * Money on its way, then landed (brand.md §6.5). Three squares take turns until X Layer confirms; only then does the disc
 * turn lime, and a ring of lime squares leaves it. It never plays on a guess: the screen passes `landed` from the chain.
 */
export function Landing({ landed }: { landed: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current;
    const x = c?.getContext("2d");
    if (!landed || !c || !x || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const dpr = Math.min(devicePixelRatio || 1, 2);
    c.width = SIZE * dpr;
    c.height = SIZE * dpr;
    x.scale(dpr, dpr);
    x.fillStyle = getComputedStyle(c).getPropertyValue("--color-signal").trim();
    const start = performance.now();
    let raf = 0;
    const step = (now: number) => {
      const p = (now - start) / 720;
      x.clearRect(0, 0, SIZE, SIZE);
      for (let gy = 0; gy < SIZE; gy += CELL) {
        for (let gx = 0; gx < SIZE; gx += CELL) {
          const far = Math.hypot(gx + CELL / 2 - SIZE / 2, gy + CELL / 2 - SIZE / 2) / (SIZE / 2);
          if (far > 1) continue;
          // A ring travels out: each square grows as it passes and shrinks behind it.
          const q = 1 - Math.abs(p * 1.35 - far) * 4;
          const z = CELL * 0.9 * Math.max(0, q) * (1 - far * 0.6);
          if (z > 0.5) x.fillRect(gx + (CELL - z) / 2, gy + (CELL - z) / 2, z, z);
        }
      }
      if (p < 1.1) raf = requestAnimationFrame(step);
      else x.clearRect(0, 0, SIZE, SIZE);
    };
    raf = requestAnimationFrame(step);
    navigator.vibrate?.(12);
    return () => cancelAnimationFrame(raf);
  }, [landed]);
  return (
    <span className="landing" aria-hidden="true">
      <canvas ref={ref} />
      {landed ? (
        <span className="landed">
          <Icon icon={iconCheck} />
        </span>
      ) : (
        <span className="landing-wait">
          <Dots />
        </span>
      )}
    </span>
  );
}
