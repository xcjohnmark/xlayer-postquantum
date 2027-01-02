"use client";

/**
 * A list with one large picture beside it (brand.md §10.4): one item is open, with a line or two about it, and the
 * picture is that part of the app. On a phone the picture sits inside the open item.
 */

import Link from "next/link";
import { useEffect, useId, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { Player, type Start } from "./Player";
import type { Step } from "./tour";
import { isCalm, useSeen } from "./useSeen";

export interface Stage {
  title: string;
  text: string;
  more?: { href: string; label: string };
  start: Start;
  steps: readonly Step[];
}

export function Stages({
  items,
  theme,
  timed,
}: {
  items: readonly Stage[];
  theme: "light" | "dark";
  /** Numbered, and each moves on to the next when its time is up (site.css), until someone chooses one. */
  timed?: boolean;
}) {
  const box = useRef<HTMLOListElement>(null);
  const seen = useSeen(box, 0.35);
  const id = useId();
  const [at, setAt] = useState(0);
  const [auto, setAuto] = useState(false);
  const chosen = useRef(false);
  useEffect(() => {
    // On a phone the picture is inside the list, so moving on would move what someone is reading.
    setAuto(!!timed && seen && !chosen.current && !isCalm() && matchMedia("(min-width: 900px)").matches);
  }, [timed, seen]);
  const stop = () => {
    chosen.current = true;
    setAuto(false);
  };
  return (
    <ol ref={box} className={timed ? "stages timed" : "stages"}>
      {items.map((s, i) => {
        const open = i === at;
        return (
          <li
            key={s.title}
            data-open={open ? "" : undefined}
            data-run={auto && open ? "" : undefined}
            // Only its own time running out counts, not something that moved inside its phone.
            onAnimationEnd={(e) => e.animationName === "stage-time" && setAt((i + 1) % items.length)}
          >
            <h3 className="d3">
              <button
                type="button"
                aria-expanded={open}
                aria-controls={`${id}${i}`}
                onClick={(e) => {
                  const was = e.currentTarget.getBoundingClientRect().top;
                  flushSync(() => {
                    stop();
                    setAt(i);
                  });
                  // What closed above it took its height with it: the item stays under the finger.
                  const by = e.currentTarget.getBoundingClientRect().top - was;
                  if (Math.abs(by) > 1) scrollBy({ top: by, behavior: "instant" });
                }}
              >
                {timed ? <span className="n">{i + 1}</span> : null}
                {s.title}
              </button>
            </h3>
            <div id={`${id}${i}`} className="stage-in" inert={!open}>
              <div className="stage-say">
                <p>{s.text}</p>
                {s.more ? (
                  <Link prefetch={false} className="go" href={s.more.href}>
                    {s.more.label}
                  </Link>
                ) : null}
              </div>
              {/* Touching the phone is taking over: the steps stop moving on by themselves. */}
              {open ? (
                <div className="shot" data-theme={theme} onClickCapture={(e) => e.isTrusted && stop()}>
                  <Player start={s.start} theme={theme} steps={s.steps} once />
                </div>
              ) : null}
            </div>
          </li>
        );
      })}
    </ol>
  );
}
