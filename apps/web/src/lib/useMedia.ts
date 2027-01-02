"use client";

import { createContext, useContext, useSyncExternalStore } from "react";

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

/** True inside the phones on the website: a screen there keeps its phone layout, however wide the window is. */
export const InPhone = createContext(false);

/** Whether the window is at least this wide (brand.md §6.1). */
export function useWide(px: 900 | 1180): boolean {
  const wide = useMedia(`(min-width: ${px}px)`);
  return !useContext(InPhone) && wide;
}

/** What a link asks for in advance: what Next.js decides, but nothing inside a phone on the website. */
export const useAhead = (): false | null => (useContext(InPhone) ? false : null);

/** A screen's own title is the page's main heading in the app, and one of many on the website. */
export const useTitleTag = (): "h1" | "h4" => (useContext(InPhone) ? "h4" : "h1");
