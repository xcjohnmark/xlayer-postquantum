// Draws the app icons and favicons: the flat white pouch on black (brand.md §3). `node docs/brand/logo/build.mjs`,
// then `node apps/web/scripts/icons.mjs` copies them into the app.
import { writeFileSync } from "node:fs";
import sharp from "sharp";

const out = new URL("final/", import.meta.url);
const BODY = "M50 32C56 32 60 32.5 63 34C77 40 88 54 88 70.5C88 85.5 72 93 50 93C28 93 12 85.5 12 70.5C12 54 23 40 37 34C40 32.5 44 32 50 32Z";
const TIE = "M36 25.5C30.5 23.5 30.5 15 37 14C40 13.5 42 15 44 15.6C46 10.6 54 10.6 56 15.6C58 15 60 13.5 63 14C69.5 15 69.5 23.5 64 25.5C58 28.2 42 28.2 36 25.5Z";
/** @param size canvas @param share how much of it the pouch takes @param radius corner radius, 0 for full bleed
 *  @param ground its colour, or nothing for a transparent one @param pouch the pouch's colour */
const icon = (size, share, radius = 0, ground = "#000", pouch = "#fff") => {
  const s = size * share, at = (size - s) / 2;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${size} ${size}" width="${size}" height="${size}"><title>Pouch</title>${ground ? `<rect width="${size}" height="${size}" rx="${radius}" fill="${ground}"/>` : ""}<svg x="${at}" y="${at}" width="${s}" height="${s}" viewBox="-1.33 2.52 100 100"><g transform="rotate(-8 50 62)" fill="${pouch}"><path d="${BODY}"/><path d="${TIE}"/></g></svg></svg>\n`;
};
const files = {
  "favicon.svg": icon(32, 0.72, 7),
  "pouch-app-icon.svg": icon(1024, 0.6),
  "pouch-app-icon-maskable.svg": icon(1024, 0.48),
};
for (const [name, svg] of Object.entries(files)) writeFileSync(new URL(name, out), svg);
/** The pouch alone at 256 × 256, for forms and profiles, in each colouring brand.md §3 allows. */
const logos = {
  "white-on-black": icon(256, 0.72),
  "black-on-white": icon(256, 0.72, 0, "#fff", "#000"),
  "black-on-lime": icon(256, 0.72, 0, "#C8FF45", "#000"),
  "black-transparent": icon(256, 1, 0, "", "#000"),
  "white-transparent": icon(256, 1, 0, "", "#fff"),
};
const png = (svg, size, name) => sharp(Buffer.from(svg), { density: 144 }).resize(size, size).png({ compressionLevel: 9 }).toFile(new URL(`png/${name}`, out).pathname.replace(/^\/([A-Z]:)/, "$1"));
await Promise.all([
  ...[32, 48].map((s) => png(files["favicon.svg"], s, `favicon-${s}.png`)),
  ...[192, 512].flatMap((s) => [png(files["pouch-app-icon.svg"], s, `icon-${s}.png`), png(files["pouch-app-icon-maskable.svg"], s, `icon-maskable-${s}.png`)]),
  png(files["pouch-app-icon.svg"], 180, "apple-touch-icon.png"),
  png(files["pouch-app-icon.svg"], 1024, "app-icon-1024.png"),
  ...Object.entries(logos).map(([name, svg]) => png(svg, 256, `logo-256-${name}.png`)),
]);
