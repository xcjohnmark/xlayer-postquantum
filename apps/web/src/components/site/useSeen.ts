"use client";

import { type RefObject, useEffect, useState } from "react";

/** Whether enough of it is on screen now. With `once`, it stays true. */
export function useSeen(ref: RefObject<Element | null>, share = 0.3, once = false): boolean {
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    if (!ref.current) return;
    const watch = new IntersectionObserver(
      ([e]) => {
        const now = !!e?.isIntersecting;
        setSeen((was) => now || (once && was));
        if (now && once) watch.disconnect();
      },
      { threshold: share },
    );
    watch.observe(ref.current);
    return () => watch.disconnect();
  }, [ref, share, once]);
  return seen;
}

export const isCalm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
