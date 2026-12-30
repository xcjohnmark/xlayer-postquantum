"use client";

import { useSyncExternalStore } from "react";

/** Whether a media query matches, kept up to date. `false` in the static HTML and until hydration. */
export function useMedia(query: string): boolean {
  return useSyncExternalStore(
    (changed) => {
      const m = matchMedia(query);
      m.addEventListener("change", changed);
      return () => m.removeEventListener("change", changed);
    },
    () => matchMedia(query).matches,
    () => false,
  );
}

export const MOTION_OK = "(prefers-reduced-motion: no-preference)";
