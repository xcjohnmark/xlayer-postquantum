"use client";

import { useEffect, useState } from "react";
import { PouchSymbol } from "../Logo";
import { SECTIONS } from "./sections";

/** Clear on the sky, frosted after 24px. On phones it leaves on the way down and returns on the way up. */
export function SiteHeader() {
  const [scrolled, setScrolled] = useState(false);
  const [away, setAway] = useState(false);
  useEffect(() => {
    let last = scrollY;
    const onScroll = () => {
      const y = scrollY;
      setScrolled(y > 24);
      setAway(y > last && y > 120);
      last = y;
    };
    onScroll();
    addEventListener("scroll", onScroll, { passive: true });
    return () => removeEventListener("scroll", onScroll);
  }, []);
  return (
    <header className="site-hdr" data-scrolled={scrolled || undefined} data-away={away || undefined}>
      <div className="wrap">
        <a className="site-brand" href="#top" aria-label="Pouch, back to top">
          <PouchSymbol />
          Pouch
        </a>
        <nav className="site-nav" aria-label="Sections">
          {SECTIONS.map((s) => (
            <a key={s.href} href={s.href}>
              {s.label}
            </a>
          ))}
        </nav>
        <span className="soon">Coming soon</span>
      </div>
    </header>
  );
}
