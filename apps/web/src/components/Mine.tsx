"use client";

import { type ReactNode, useState } from "react";
import { iconHide, iconShow } from "../icons/generated";
import { hideAmounts, useHidden } from "../lib/hidden";
import { Icon } from "./Icon";

/** One rounded asterisk, 13 wide with its gap. */
const ARMS = [
  [5, 1, 5, 9],
  [1.54, 3, 8.46, 7],
  [1.54, 7, 8.46, 3],
] as const;
const marks = (n: number) =>
  Array.from(
    { length: n },
    (_, i) => ARMS.map(([x, y, a, b]) => `M${(x + i * 13).toFixed(2)} ${y}L${(a + i * 13).toFixed(2)} ${b}`).join(""), // r1-ok: where a mark is drawn, never an amount
  ).join("");

/**
 * An amount that is the person's own (brand.md §5.4). While amounts are hidden it shows the same few marks whatever the
 * amount, because one for each digit would give away its size.
 */
export function Mine({ children, count = 3 }: { children: ReactNode; count?: number }) {
  const hidden = useHidden();
  return (
    <span className="mine">
      {hidden ? (
        <span key="hidden">
          <svg className="veil" viewBox={`0 0 ${count * 13 - 3} 10`} aria-hidden="true">
            <path d={marks(count)} />
          </svg>
          <span className="visually-hidden">Amount hidden</span>
        </span>
      ) : (
        <span key="shown">{children}</span>
      )}
    </span>
  );
}

/** The eye: puts every amount away, or brings them back. */
export function See() {
  const hidden = useHidden();
  return (
    <button
      type="button"
      className="see"
      aria-label={hidden ? "Show amounts" : "Hide amounts"}
      onClick={() => hideAmounts(!hidden)}
    >
      <span className="swap-icon" data-on={hidden ? "" : undefined}>
        <Icon icon={iconShow} />
        <Icon icon={iconHide} />
      </span>
    </button>
  );
}

/** What someone has, in a sentence on a paying screen. Arriving with amounts hidden, the eye comes with it. */
export function Have({ children }: { children: ReactNode }) {
  const hidden = useHidden();
  const [offer] = useState(hidden);
  return (
    <>
      <span>{children}</span>
      {hidden || offer ? <See /> : null}
    </>
  );
}

/** The same switch, in Settings. */
export function HideSwitch() {
  const hidden = useHidden();
  return (
    <label className="switch-line">
      <span>
        <b>Hide amounts</b>
        <small className="muted small">What you own and what has moved, on this device</small>
      </span>
      <input
        type="checkbox"
        // biome-ignore lint/a11y/useAriaPropsForRole: a real checkbox already says whether it is checked
        role="switch"
        className="switch"
        checked={hidden}
        onChange={(e) => hideAmounts(e.target.checked)}
      />
    </label>
  );
}
