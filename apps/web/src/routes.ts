/**
 * Every screen of the wallet (product.md §5.2, §5.3; plan 8.3.3). One table, so navigation, titles and the static
 * export agree. `session`: needs a signed-in wallet. `public`: reachable from a shared link without Pouch.
 * Paths with an id (`/pay/{requestId}`, `/stocks/{token}`) are rewritten by `_redirects` to a static page that reads
 * the id in the browser; other detail screens take `?id=`. `/` is not here: it is the public site (plan W1.0), which has
 * no app shell.
 */

export type Section = "home" | "pay" | "holdings" | "activity" | "settings" | "onboarding" | "public";

export interface Screen {
  path: string;
  title: string;
  section: Section;
  /** Where Back goes when there is no history (a deep link). */
  parent?: string;
  session: boolean;
}

export const SCREENS = [
  { path: "/home", title: "Home", section: "home", session: true },
  { path: "/welcome", title: "Welcome", section: "onboarding", session: false },
  { path: "/onboarding/country", title: "Country and age", section: "onboarding", parent: "/welcome", session: true },
  {
    path: "/onboarding/recovery",
    title: "Recover your account",
    section: "onboarding",
    parent: "/welcome",
    session: false,
  },
  { path: "/bring", title: "Bring your stocks", section: "onboarding", parent: "/home", session: false },
  { path: "/pay", title: "Pay", section: "pay", parent: "/home", session: true },
  { path: "/pay-link", title: "Pay request", section: "public", parent: "/home", session: false },
  { path: "/checkout-link", title: "Checkout", section: "public", parent: "/home", session: false },
  { path: "/scan", title: "Scan", section: "pay", parent: "/home", session: true },
  { path: "/send", title: "Send", section: "pay", parent: "/home", session: true },
  { path: "/receive", title: "Receive", section: "home", parent: "/home", session: true },
  { path: "/request", title: "Request money", section: "home", parent: "/home", session: true },
  { path: "/requests", title: "My requests", section: "home", parent: "/home", session: true },
  { path: "/business", title: "Business", section: "settings", parent: "/settings", session: true },
  { path: "/add-money", title: "Add money", section: "home", parent: "/home", session: true },
  { path: "/buy", title: "Buy", section: "holdings", parent: "/home", session: true },
  { path: "/sell", title: "Sell", section: "holdings", parent: "/home", session: true },
  { path: "/swap", title: "Swap", section: "holdings", parent: "/home", session: true },
  { path: "/holdings", title: "Stocks", section: "holdings", session: true },
  { path: "/holdings/cash", title: "Cash", section: "home", parent: "/home", session: true },
  { path: "/holdings/other", title: "Other assets", section: "holdings", parent: "/holdings", session: true },
  { path: "/holdings/hidden", title: "Hidden tokens", section: "holdings", parent: "/holdings", session: true },
  { path: "/stock", title: "Stock", section: "holdings", parent: "/holdings", session: true },
  { path: "/activity", title: "Activity", section: "activity", session: true },
  { path: "/receipt", title: "Receipt", section: "activity", parent: "/activity", session: true },
  { path: "/notifications", title: "Notifications", section: "activity", parent: "/home", session: true },
  { path: "/settings", title: "Settings", section: "settings", parent: "/home", session: true },
  {
    path: "/settings/profile",
    title: "Pouch name",
    section: "settings",
    parent: "/settings",
    session: true,
  },
  { path: "/settings/wallets", title: "Wallets", section: "settings", parent: "/settings", session: true },
  { path: "/settings/spending", title: "Spending", section: "settings", parent: "/settings", session: true },
  { path: "/settings/receive", title: "When I get paid", section: "settings", parent: "/settings", session: true },
  { path: "/settings/limits", title: "Limits and tier", section: "settings", parent: "/settings", session: true },
  { path: "/settings/after-hours", title: "After hours", section: "settings", parent: "/settings", session: true },
  { path: "/settings/saved", title: "Saved addresses", section: "settings", parent: "/settings", session: true },
  { path: "/settings/currency", title: "Display currency", section: "settings", parent: "/settings", session: true },
  { path: "/settings/language", title: "Language", section: "settings", parent: "/settings", session: true },
  { path: "/settings/notifications", title: "Notifications", section: "settings", parent: "/settings", session: true },
  { path: "/settings/security", title: "Security", section: "settings", parent: "/settings", session: true },
  {
    path: "/settings/country",
    title: "Country and disclosures",
    section: "settings",
    parent: "/settings",
    session: true,
  },
  { path: "/settings/help", title: "Help and support", section: "settings", parent: "/settings", session: false },
  { path: "/settings/about", title: "About", section: "settings", parent: "/settings", session: false },
  { path: "/settings/delete", title: "Delete my data", section: "settings", parent: "/settings", session: true },
  { path: "/developers", title: "Developers", section: "public", session: false },
  { path: "/developers/quickstart", title: "Quickstart", section: "public", parent: "/developers", session: false },
  { path: "/developers/webhooks", title: "Webhooks", section: "public", parent: "/developers", session: false },
  { path: "/developers/api", title: "API reference", section: "public", parent: "/developers", session: false },
  { path: "/developers/security", title: "Security", section: "public", parent: "/developers", session: false },
  { path: "/numbers", title: "Numbers", section: "public", session: false },
  { path: "/offline", title: "Offline", section: "public", session: false },
] as const satisfies readonly Screen[];

export type ScreenPath = (typeof SCREENS)[number]["path"];

export function screen(path: ScreenPath): Screen {
  return SCREENS.find((s) => s.path === path) as Screen;
}

/**
 * The `_redirects` rewrites (plan 8.3.3): a path with an id is served by one static page that reads the id from the
 * URL in the browser. Keeping one page per screen keeps `_headers` (one CSP rule per page) within Cloudflare's limits.
 */
export const REWRITES = [
  { from: "/pay/:id", to: "/pay-link" },
  { from: "/checkout/:id", to: "/checkout-link" },
  { from: "/stocks/:token", to: "/stock" },
] as const;

/** The screen a browser path shows, following the rewrites (`/pay/0x…` is the `/pay-link` page). */
export function screenAt(pathname: string | null): Screen | undefined {
  const path = (pathname ?? "/").replace(/\/+$/, "") || "/";
  const direct = SCREENS.find((s) => s.path === path);
  if (direct) return direct;
  const rewrite = REWRITES.find((r) => path.startsWith(r.from.replace(/:[a-z]+$/i, "")));
  return rewrite ? SCREENS.find((s) => s.path === rewrite.to) : undefined;
}

/** The website, its docs and the developer guide: for anyone to read, laid out by themselves, without the app around them. */
export const isSite = (pathname: string | null) =>
  pathname === "/" || /^\/(docs|developers)(\/|$)/.test(pathname ?? "");

export const sectionOf = (pathname: string | null): Section | undefined => screenAt(pathname)?.section;

/**
 * Screens without navigation: Welcome and the rest of setup, the camera, the hosted pay page, and Offline.
 */
export function isBare(pathname: string | null): boolean {
  const s = screenAt(pathname);
  return !s || s.section === "onboarding" || s.section === "public" || s.path === "/scan";
}

/** The three places in the navigation. On a phone every other screen is one task, without the tabs. */
const TABS = ["/home", "/holdings", "/activity"];
export const isTab = (pathname: string | null) => TABS.includes(screenAt(pathname)?.path ?? "");

function depth(pathname: string | null): number {
  let n = 0;
  let s = screenAt(pathname);
  while (s?.parent && n < 5) {
    n += 1;
    s = screenAt(s.parent);
  }
  return n;
}

/** How a new screen arrives (brand.md §6.5): deeper comes in from the right, back from the left, tabs change in place. */
export function wayBetween(from: string | null, to: string | null): "in" | "out" | "tab" {
  if (isTab(from) && isTab(to)) return "tab";
  return depth(to) < depth(from) ? "out" : "in";
}
