// Runs before first paint (plan 8.3.2). Kept as a file, not inline, so the CSP needs no hash for it.
// 1. Appearance (brand.md §4.6): "light" or "dark" when the person chose one in Settings › Appearance; otherwise the
//    CSS follows the device, and dark when the device states no preference. The theme colour follows the choice.
// 2. A first guess at the market state for the sky cap (§4.5), from the clock in New York, so the right sky shows before
//    the app loads. The app replaces it with the exact state from the holiday calendar.
(() => {
  const root = document.documentElement;
  try {
    const theme = localStorage.getItem("pouch-appearance");
    if (theme === "light" || theme === "dark") {
      root.dataset.theme = theme;
      // The browser's bars follow the chosen appearance too, not the device (layout.tsx THEME_COLOR). The first
      // matching theme-color meta wins, so one without a media query goes first in <head>; React's own metas stay
      // untouched, so hydration matches them.
      const meta = document.createElement("meta");
      meta.name = "theme-color";
      meta.id = "pouch-theme-color";
      meta.content = theme === "light" ? "#F3F6F9" : "#0A1015";
      document.head.prepend(meta);
    }
  } catch {}
  try {
    const parts = Object.fromEntries(
      new Intl.DateTimeFormat("en-US", {
        timeZone: "America/New_York",
        weekday: "short",
        hour: "numeric",
        minute: "numeric",
        hourCycle: "h23",
      })
        .formatToParts(new Date())
        .map((p) => [p.type, p.value]),
    );
    const minutes = Number(parts.hour) * 60 + Number(parts.minute);
    const weekend = parts.weekday === "Sat" || parts.weekday === "Sun";
    root.dataset.market =
      weekend || minutes < 240 || minutes >= 1200 ? "closed" : minutes < 570 ? "pre" : minutes < 960 ? "open" : "after";
  } catch {}
})();
