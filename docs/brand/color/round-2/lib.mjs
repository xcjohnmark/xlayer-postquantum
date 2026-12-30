// OKLab/OKLCH <-> sRGB (Bjorn Ottosson), WCAG 2 contrast, APCA-W3 0.1.9 Lc.
export const toGamma = c => c <= 0.0031308 ? 12.92 * c : 1.055 * Math.pow(c, 1 / 2.4) - 0.055;
export const toLinear = c => c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
export function labToLin([L, a, b]) {
  const l_ = L + 0.3963377774 * a + 0.2158037573 * b, m_ = L - 0.1055613458 * a - 0.0638541728 * b, s_ = L - 0.0894841775 * a - 1.2914855480 * b;
  const l = l_ ** 3, m = m_ ** 3, s = s_ ** 3;
  return [4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s, -0.0041960863 * l - 0.7034186147 * m + 1.7076147010 * s];
}
export function linToLab([r, g, b]) {
  const l = Math.cbrt(0.4122214708 * r + 0.5363288310 * g + 0.0514459929 * b), m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b), s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [0.2104542553 * l + 0.7936177850 * m - 0.0040720468 * s, 1.9779984951 * l - 2.4285922050 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * m - 0.8086757660 * s];
}
const lch2lab = (L, C, h) => [L, C * Math.cos(h * Math.PI / 180), C * Math.sin(h * Math.PI / 180)];
const inGamut = lin => lin.every(v => v >= -1e-7 && v <= 1 + 1e-7);
export function maxC(L, h) { let lo = 0, hi = 0.4; for (let i = 0; i < 32; i++) { const m = (lo + hi) / 2; inGamut(labToLin(lch2lab(L, m, h))) ? lo = m : hi = m; } return lo; }
const linToHex = lin => '#' + lin.map(v => Math.round(Math.min(1, Math.max(0, toGamma(v))) * 255).toString(16).padStart(2, '0')).join('').toUpperCase();
export function oklch(L, C, h) { const mc = maxC(L, h), c = Math.min(C, mc); return { hex: linToHex(labToLin(lch2lab(L, c, h))), L: +L.toFixed(3), C: +c.toFixed(3), h: +h.toFixed(1) }; }
export const rgb = hex => { const n = parseInt(hex.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
export function toLab(hex) { return linToLab(rgb(hex).map(v => toLinear(v / 255))); }
export function toOklch(hex) { const [L, a, b] = toLab(hex); return { L: +L.toFixed(3), C: +Math.hypot(a, b).toFixed(3), h: +((Math.atan2(b, a) * 180 / Math.PI + 360) % 360).toFixed(1) }; }
export function mixLab(h1, h2, t) { const a = toLab(h1), b = toLab(h2); return linToHex(labToLin(a.map((v, i) => v + (b[i] - v) * t))); }
const lum = hex => { const [r, g, b] = rgb(hex).map(v => toLinear(v / 255)); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
export function wcag(fg, bg) { const a = lum(fg), b = lum(bg); return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05); }
export function apca(txt, bg) {
  const Y = hex => { const [r, g, b] = rgb(hex).map(v => Math.pow(v / 255, 2.4)); let y = 0.2126729 * r + 0.7151522 * g + 0.0721750 * b; return y < 0.022 ? y + Math.pow(0.022 - y, 1.414) : y; };
  const yt = Y(txt), yb = Y(bg); if (Math.abs(yb - yt) < 0.0005) return 0;
  if (yb > yt) { const s = (Math.pow(yb, 0.56) - Math.pow(yt, 0.57)) * 1.14; return s < 0.1 ? 0 : (s - 0.027) * 100; }
  const s = (Math.pow(yb, 0.65) - Math.pow(yt, 0.62)) * 1.14; return s > -0.1 ? 0 : (s + 0.027) * 100;
}
// Darkest-first search: the lightest L at hue h whose color reaches `min` WCAG against every bg.
export function textL(h, cProp, bgs, min = 4.6, start = 0.75) {
  for (let L = start; L > 0.15; L -= 0.005) { const c = oklch(L, maxC(L, h) * cProp, h); if (bgs.every(b => wcag(c.hex, b) >= min)) return c; }
}
