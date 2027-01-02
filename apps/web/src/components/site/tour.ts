"use client";

import { type RefObject, useEffect, useRef } from "react";

/**
 * What the finger does: waits, then presses the control with these words, or holds the chart from one place to another
 * (shares of its width). It presses the phone's real buttons, so what plays is what the app does.
 */
export type Step = { tap: string; wait?: number } | { hold: readonly [from: number, to: number]; wait?: number };

const sleep = (ms: number) => new Promise<void>((done) => setTimeout(done, ms));

/** The control a step means, by the words on it or its name for a screen reader. */
export function find(root: Element, words: string): HTMLElement | undefined {
  return [...root.querySelectorAll<HTMLElement>("button, a, label")].find(
    (e) =>
      [e.textContent, e.getAttribute("aria-label")].some((says) => says?.trim().startsWith(words)) &&
      !e.matches(":disabled, [aria-busy=true]"),
  );
}

/** Plays the steps while the phone is on screen. It stops at once when it leaves, or when `off`. */
export function useTour(
  box: RefObject<HTMLDivElement | null>,
  steps: readonly Step[] | undefined,
  { off, once, again }: { off: boolean; once: boolean; again: () => void },
): RefObject<HTMLSpanElement | null> {
  const dot = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const [root, finger] = [box.current, dot.current];
    if (!root || !finger || !steps?.length || off || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let run = 0;

    const point = (x: number, y: number) => {
      const at = root.getBoundingClientRect();
      const scale = at.width / root.offsetWidth || 1;
      const edge = root.clientLeft + 22;
      finger.style.translate = `${(x - at.left) / scale - edge}px ${(y - at.top) / scale - edge}px`;
    };
    const play = async (mine: number) => {
      const on = () => mine === run;
      const seek = async (words: string) => {
        for (let i = 0; i < 50 && on(); i++) {
          const e = find(root, words);
          if (e) return e;
          await sleep(100);
        }
        return undefined;
      };
      do {
        for (const s of steps) {
          await sleep(s.wait ?? 700);
          if (!on()) return;
          if ("hold" in s) {
            const chart = root.querySelector<HTMLElement>(".chart");
            if (!chart) return;
            const r = chart.getBoundingClientRect();
            const [from, to] = s.hold;
            point(r.left + r.width * from, r.top + r.height / 2);
            finger.dataset.on = "";
            await sleep(420);
            finger.dataset.down = "";
            for (let i = 0; i <= 40 && on(); i++) {
              const now = chart.getBoundingClientRect();
              const clientX = now.left + now.width * (from + (to - from) * (1 - (1 - i / 40) ** 2));
              point(clientX, now.top + now.height / 2);
              chart.dispatchEvent(new PointerEvent("pointermove", { bubbles: true, pointerType: "mouse", clientX }));
              await sleep(32);
            }
            if (on()) await sleep(1_500);
            delete finger.dataset.down;
            chart.dispatchEvent(new FocusEvent("focusout", { bubbles: true }));
          } else {
            const e = await seek(s.tap);
            if (!e || !on()) return;
            const r = e.getBoundingClientRect();
            point(r.left + r.width / 2, r.top + r.height / 2);
            finger.dataset.on = "";
            await sleep(420);
            if (!on()) return;
            finger.dataset.down = "";
            await sleep(130);
            delete finger.dataset.down;
            if (!on()) return;
            e.click();
            await sleep(160);
          }
          delete finger.dataset.on;
        }
        if (once) return;
        await sleep(3_000);
        if (on()) again();
      } while (on());
    };
    const halt = () => {
      run += 1;
      delete finger.dataset.on;
      delete finger.dataset.down;
    };
    let shown = false;
    const watch = new IntersectionObserver(
      ([e]) => {
        const now = !!e?.isIntersecting;
        if (now === shown) return;
        shown = now;
        halt();
        if (now) void play(run);
        else again();
      },
      { threshold: 0.4 },
    );
    watch.observe(root);
    return () => {
      halt();
      watch.disconnect();
    };
  }, [box, steps, off, once, again]);
  return dot;
}
