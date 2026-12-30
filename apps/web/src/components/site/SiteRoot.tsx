"use client";

import { type ReactNode, useEffect, useRef } from "react";
import { useMarket } from "../../lib/useMarket";

/**
 * The site's root: it carries the live market state, which sets the sky of the hero, the final call and the accents
 * (plan W1.2: the app's `marketNow`, no API call; public/boot.js guesses until it is known). It also reveals sections
 * as they scroll in. The static HTML is fully visible; only what starts below the fold is hidden, once script runs.
 */
export function SiteRoot({ children }: { children: ReactNode }) {
  const root = useRef<HTMLDivElement>(null);
  const market = useMarket();
  useEffect(() => {
    if (!root.current || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (!e.isIntersecting) continue;
          delete (e.target as HTMLElement).dataset.wait;
          io.unobserve(e.target);
        }
      },
      { rootMargin: "0px 0px -10% 0px" },
    );
    for (const el of root.current.querySelectorAll<HTMLElement>("[data-reveal]")) {
      if (el.getBoundingClientRect().top < innerHeight) continue;
      el.dataset.wait = "";
      io.observe(el);
    }
    return () => io.disconnect();
  }, []);
  return (
    <div className="site" id="top" ref={root} data-market={market?.state}>
      {children}
    </div>
  );
}
