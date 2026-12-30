/** Appearance (brand.md §4.6): "Match device" is no stored choice. public/boot.js applies the choice before first paint. */
export type Appearance = "device" | "light" | "dark";

const KEY = "pouch-appearance";
const META_ID = "pouch-theme-color";
const THEME_COLOR = { light: "#F3F6F9", dark: "#0A1015" } as const;

export function currentAppearance(): Appearance {
  const t = document.documentElement.dataset.theme;
  return t === "light" || t === "dark" ? t : "device";
}

/** Applies and remembers a choice; does the same to the page as public/boot.js does on the next load. */
export function setAppearance(choice: Appearance): void {
  document.getElementById(META_ID)?.remove();
  if (choice === "device") delete document.documentElement.dataset.theme;
  else {
    document.documentElement.dataset.theme = choice;
    const meta = document.createElement("meta");
    meta.name = "theme-color";
    meta.id = META_ID;
    meta.content = THEME_COLOR[choice];
    document.head.prepend(meta);
  }
  try {
    if (choice === "device") localStorage.removeItem(KEY);
    else localStorage.setItem(KEY, choice);
  } catch {
    // Storage is blocked: the choice lasts for this visit.
  }
}
