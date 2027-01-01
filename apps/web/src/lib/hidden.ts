/**
 * Whether this device shows amounts (brand.md §5.4). What someone owns and what has moved can be put away; an amount
 * being typed, asked for or signed always shows. The choice stays in this browser.
 */
import { useSyncExternalStore } from "react";

const KEY = "pouch.hidden";
const listeners = new Set<() => void>();
/** For a browser that blocks storage, and for the website: the choice lasts for this visit. */
let here = false;
/** The website shows the real Home on sample money. Trying the eye there changes nothing in the app. */
const sample = () => location.pathname === "/";

export function amountsHidden(): boolean {
  if (sample()) return here;
  try {
    return localStorage.getItem(KEY) === "1";
  } catch {
    return here;
  }
}

let settle: ReturnType<typeof setTimeout> | undefined;
export function hideAmounts(hide: boolean): void {
  here = hide;
  try {
    if (!sample()) {
      if (hide) localStorage.setItem(KEY, "1");
      else localStorage.removeItem(KEY);
    }
  } catch {}
  // Amounts fade across only when someone asks, never as a screen opens (components.css).
  const root = document.documentElement;
  root.dataset.swap = "";
  clearTimeout(settle);
  settle = setTimeout(() => delete root.dataset.swap, 400);
  for (const tell of listeners) tell();
}

function subscribe(tell: () => void): () => void {
  listeners.add(tell);
  // Another tab changed it.
  window.addEventListener("storage", tell);
  return () => {
    listeners.delete(tell);
    window.removeEventListener("storage", tell);
  };
}

export const useHidden = (): boolean => useSyncExternalStore(subscribe, amountsHidden, () => false);
