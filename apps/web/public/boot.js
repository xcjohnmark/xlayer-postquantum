// Runs before first paint (plan 8.3.2). Kept as a file, not inline, so the CSP needs no hash for it.
// Appearance (brand.md §4.5): "light" or "dark" when the person chose one in Settings › Appearance; otherwise the
// CSS follows the device, and dark when the device states no preference. The theme colour follows the choice.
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
      meta.content = theme === "light" ? "#F4F4F4" : "#000000";
      document.head.prepend(meta);
    }
  } catch {}
})();
