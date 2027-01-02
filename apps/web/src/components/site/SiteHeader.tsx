"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Lockup } from "../Logo";
import { SECTIONS } from "./sections";

/** Takes the colours of the section under it. It steps aside on the way down and comes back on the way up. */
export function SiteHeader() {
  const ref = useRef<HTMLElement>(null);
  const [theme, setTheme] = useState("dark");
  const [solid, setSolid] = useState(false);
  const [away, setAway] = useState(false);
  useEffect(() => {
    const parts = [...document.querySelectorAll<HTMLElement>(".site > main > section, .site > footer")];
    let last = scrollY;
    const look = () => {
      const under = parts.find((p) => {
        const r = p.getBoundingClientRect();
        return r.top <= 40 && r.bottom > 40;
      });
      setTheme(under?.dataset.theme ?? "dark");
      if (ref.current) ref.current.dataset.ground = under?.dataset.ground ?? "page";
      setSolid(scrollY > 40);
      const by = scrollY - last;
      if (Math.abs(by) < 6) return;
      setAway(by > 0 && scrollY > 200);
      last = scrollY;
    };
    look();
    addEventListener("scroll", look, { passive: true });
    return () => removeEventListener("scroll", look);
  }, []);
  return (
    <header
      ref={ref}
      className="site-top"
      data-theme={theme}
      data-solid={solid ? "" : undefined}
      data-away={away ? "" : undefined}
    >
      <a className="site-home" href="#top" aria-label="Pouch, back to the top">
        <Lockup height={30} />
      </a>
      <nav aria-label="Site">
        {SECTIONS.map((s) => (
          <a key={s.href} href={s.href}>
            {s.label}
          </a>
        ))}
        <Link prefetch={false} href="/docs">
          Docs
        </Link>
        <Link prefetch={false} href="/developers">
          Developers
        </Link>
      </nav>
      <Link prefetch={false} className="btn btn-primary" href="/home">
        Open app
      </Link>
    </header>
  );
}
