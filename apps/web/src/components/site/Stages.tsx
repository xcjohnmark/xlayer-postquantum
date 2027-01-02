"use client";

/**
 * A list with one panel of the app beside it (brand.md §10.4): one item is open, with a sentence about it and a link to
 * read more. On a phone the panel sits inside the open item.
 */

import Link from "next/link";
import { useId, useState } from "react";
import { flushSync } from "react-dom";
import { Pane, type Show } from "./Pane";

export interface Stage {
  title: string;
  text: string;
  more: { href: string; label: string };
  show: Show;
}

export function Stages({ items }: { items: readonly Stage[] }) {
  const id = useId();
  const [at, setAt] = useState(0);
  return (
    <ol className="stages">
      {items.map((s, i) => {
        const open = i === at;
        return (
          <li key={s.title} data-open={open ? "" : undefined}>
            <h3 className="d3">
              <button
                type="button"
                aria-expanded={open}
                aria-controls={`${id}${i}`}
                onClick={(e) => {
                  const was = e.currentTarget.getBoundingClientRect().top;
                  flushSync(() => setAt(i));
                  // What closed above it took its height with it: the item stays under the finger.
                  const by = e.currentTarget.getBoundingClientRect().top - was;
                  if (Math.abs(by) > 1) scrollBy({ top: by, behavior: "instant" });
                }}
              >
                {s.title}
              </button>
            </h3>
            <div id={`${id}${i}`} className="stage-in" inert={!open}>
              <div className="stage-say">
                <p>{s.text}</p>
                <Link prefetch={false} className="go" href={s.more.href}>
                  {s.more.label}
                </Link>
              </div>
              {open ? <Pane show={s.show} /> : null}
            </div>
          </li>
        );
      })}
    </ol>
  );
}
