"use client";

import { useEffect, useState } from "react";
import { iconCheck, iconCopy } from "../../icons/generated";
import { Icon } from "../Icon";

/** Copies one sample. The icon turns into a check for a moment once it is copied. */
export function CopyCode({ text, what }: { text: string; what: string }) {
  const [on, setOn] = useState(false);
  useEffect(() => {
    if (!on) return;
    const t = setTimeout(() => setOn(false), 2_000);
    return () => clearTimeout(t);
  }, [on]);
  return (
    <button
      type="button"
      onClick={() => {
        navigator.clipboard.writeText(text).then(
          () => setOn(true),
          () => setOn(false),
        );
      }}
    >
      <span className="swap-icon" data-on={on ? "" : undefined}>
        <Icon icon={iconCopy} />
        <Icon icon={iconCheck} />
      </span>
      <span className="visually-hidden" aria-live="polite">
        {on ? "Copied" : `Copy: ${what}`}
      </span>
    </button>
  );
}
