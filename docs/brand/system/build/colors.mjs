// Pouch color system: Slate (chosen 11 Dec 2026). Dark is the default; light is derived and remeasured, not reversed.
// Run: node docs/brand/system/build/colors.mjs  -> writes ../tokens.colors.css and ../contrast.json
import { oklch, maxC, wcag, apca, mixLab, toOklch, rgb } from './lib.mjs';
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
const HERE = fileURLToPath(new URL('..', import.meta.url));

const hexOf = h => ({ hex: h.toUpperCase(), ...toOklch(h) });
const lcOk = (x, bgs, lc) => !lc || bgs.every(b => Math.abs(apca(x, b)) >= lc);
const meets = (x, bgs, min, lc) => bgs.every(b => wcag(x, b) >= min) && lcOk(x, bgs, lc);
// dark: search upward from `start`; light: search downward
const search = (dir, mk, bgs, min, start, lc = 0) => { for (let L = start; dir > 0 ? L < 0.995 : L > 0.05; L += 0.005 * dir) { const x = mk(L); if (meets(x.hex, bgs, min, lc)) return x; } throw new Error('no color meets target'); };
const over = (fg, bg, a) => '#' + rgb(fg).map((v, i) => Math.round(v * a + rgb(bg)[i] * (1 - a)).toString(16).padStart(2, '0')).join('').toUpperCase();

const H = 240, C = 0.014;                 // Slate neutral: steel hue, low chroma
const STATUS = { gain: 152, loss: 25, warning: 60 };
const SPROP = { gain: 0.9, loss: 1, warning: 0.95 };
const AVATAR_HUES = [95, 125, 185, 210, 240, 300, 325, 350]; // all >= 15 deg from gain, loss and warning; none at Base blue 263 or indigo 277
const SKIES = {
  dawn: [['#1B1236', 0], ['#5A2C70', .40], ['#D9735A', .80], ['#F2C9A4', 1]],
  day: [['#0D2747', 0], ['#2A66AE', .48], ['#5E9FDB', .86], ['#9CCAF0', 1]],
  dusk: [['#110D24', 0], ['#46205A', .38], ['#BE456A', .76], ['#EFA27E', 1]],
  night: [['#07081A', 0], ['#171A45', .42], ['#353C8C', .80], ['#7880CC', 1]],
};
const at = (stops, p) => { for (let i = 1; i < stops.length; i++) { const [c0, p0] = stops[i - 1], [c1, p1] = stops[i]; if (p <= p1) return mixLab(c0, c1, (p - p0) / (p1 - p0)); } return stops.at(-1)[0]; };

function build(mode) {
  const dark = mode === 'dark', n = {};
  const N = (L, k = 1) => oklch(L, C * k, H);
  if (dark) Object.assign(n, { page: N(.17), card: N(.215), sheet: N(.25), control: N(.29, 1.15), pressed: N(.33, 1.15), divider: N(.27), border: N(.34) });
  else Object.assign(n, { page: N(.972, .35), card: hexOf('#FFFFFF'), sheet: hexOf('#FFFFFF'), control: N(.942, .5), pressed: N(.905, .6), divider: N(.925, .5), border: N(.87, .6) });
  n.text = dark ? oklch(0.955, 0.006, H) : N(0.205, 1.1);
  const surf = [n.page.hex, n.card.hex, n.sheet.hex, n.control.hex];
  n.text2 = dark ? search(1, L => N(L, 1.4), surf, 4.6, .5, 58) : search(-1, L => N(L, 1.6), surf, 4.6, .6, 60);
  n.disabled = dark ? N(.48) : N(.70, .6);
  n.edge = dark ? search(1, L => N(L), [n.card.hex, n.sheet.hex], 3.05, .3, 30) : search(-1, L => N(L), [n.card.hex, n.page.hex], 3.05, .8, 30);
  n.focus = n.text;                                  // 2px ring, 2px offset in the page color
  n.fill = n.text; n.fillPressed = dark ? oklch(n.text.L - .07, n.text.C, H) : N(.32, 1.1); n.onFill = dark ? n.page : hexOf('#FFFFFF');
  n.changed = dark ? oklch(n.card.L + .06, .035, H) : oklch(.93, .03, H); // "quote changed" flash behind re-quoted lines
  const s = {};
  for (const [k, h] of Object.entries(STATUS)) {
    const sL = dark ? n.card.L + .045 : .955, subtle = oklch(sL, Math.min(dark ? .045 : .04, maxC(sL, h) * .6), h);
    const lc = dark && k === 'loss' ? 50 : 60;        // red cannot reach Lc 60 on dark without turning pink
    const prop = !dark && k === 'loss' ? .85 : SPROP[k], mk = L => oklch(L, maxC(L, h) * prop, h);
    const text = dark ? search(1, mk, [n.card.hex, n.sheet.hex, subtle.hex], 4.6, .5, lc) : search(-1, mk, [n.card.hex, n.page.hex, subtle.hex], 4.6, .65, lc);
    s[k] = { subtle, text };
  }
  // destructive solid button (Delete, Remove): measured label
  const dSolid = dark ? oklch(.77, maxC(.77, 25) * .85, 25) : oklch(.55, maxC(.55, 25) * .9, 25);
  s.dangerSolid = dSolid; s.onDanger = dark ? n.page : hexOf('#FFFFFF');
  const avatars = AVATAR_HUES.map(h => dark ? oklch(.42, Math.min(.09, maxC(.42, h) * .6), h) : oklch(.86, Math.min(.07, maxC(.86, h) * .6), h));
  // skies: card crop (both modes) and dark hero (fades into the page). Text on a sky is always the dark-mode off-white.
  const skyText = '#EDF1F4';
  const sky = {};
  for (const [k, st] of Object.entries(SKIES)) {
    let p = 1;
    const ok = w => meets(skyText, [w], 4.6, 60) && meets(over(skyText, w, .85), [w], 4.6, 60) && meets(skyText, [over('#FFFFFF', w, .12)], 4.6, 60);
    while (p > .25 && !ok(at(st, p))) p -= .01;
    const worst = at(st, p), G = .68;
    const kept = stops => stops.filter(([, q]) => q < p).map(([c, q]) => [c, q / p]).concat([[worst, 1]]);
    const card = `linear-gradient(in oklab 180deg, ${kept(st).map(([c, q]) => `${c} ${Math.round(q * 100)}%`).join(', ')})`;
    const hero = dark ? `linear-gradient(in oklab 180deg, ${kept(st).map(([c, q]) => `${c} ${Math.round(q * G * 100)}%`).join(', ')}, ${n.page.hex} 100%)` : card;
    sky[k] = { p: +p.toFixed(2), worst, card, hero };
  }
  const P = (label, fg, bg, kind) => { const r = wcag(fg, bg), lc = Math.round(Math.abs(apca(fg, bg))); const need = { text: 4.5, large: 3, ui: 3 }[kind], lcNeed = { text: 60, large: 45, ui: 30 }[kind];
    return { label, fg, bg, ratio: +r.toFixed(2), lc, need, lcNeed, pass: r >= need, lcPass: lc >= lcNeed }; };
  const pairs = [
    P('Main text on page', n.text.hex, n.page.hex, 'text'), P('Main text on card', n.text.hex, n.card.hex, 'text'), P('Main text on sheet', n.text.hex, n.sheet.hex, 'text'),
    P('Secondary text on page', n.text2.hex, n.page.hex, 'text'), P('Secondary text on card', n.text2.hex, n.card.hex, 'text'), P('Secondary text on button / input', n.text2.hex, n.control.hex, 'text'),
    P('Primary button label', n.onFill.hex, n.fill.hex, 'text'), P('Secondary button label', n.text.hex, n.control.hex, 'text'),
    P('Destructive button label', s.onDanger.hex, s.dangerSolid.hex, 'text'),
    P('Gain on card', s.gain.text.hex, n.card.hex, 'text'), P('Loss on card', s.loss.text.hex, n.card.hex, 'text'), P('Warning on its banner', s.warning.text.hex, s.warning.subtle.hex, 'text'),
    P('Gain on its chip', s.gain.text.hex, s.gain.subtle.hex, 'text'), P('Loss on its chip', s.loss.text.hex, s.loss.subtle.hex, 'text'),
    P('Text on "quote changed" flash', n.text.hex, n.changed.hex, 'text'),
    P('Input edge on card', n.edge.hex, n.card.hex, 'ui'), P('Focus ring on page', n.focus.hex, n.page.hex, 'ui'), P('Primary button against page', n.fill.hex, n.page.hex, 'ui'),
    ...Object.entries(sky).map(([k, v]) => P(`Off-white on the ${k} sky (brightest point)`, skyText, v.worst, 'large')),
    ...avatars.map((a, i) => P(`Avatar ${i + 1} initial`, n.text.hex, a.hex, 'text')),
  ];
  return { n, s, avatars, sky, pairs };
}

const D = build('dark'), L = build('light');
const block = (m, sel) => {
  const { n, s, avatars, sky } = m;
  const v = [
    ['bg-page', n.page], ['bg-card', n.card], ['bg-sheet', n.sheet], ['bg-control', n.control], ['bg-control-pressed', n.pressed], ['bg-changed', n.changed],
    ['border-divider', n.divider], ['border', n.border], ['border-input', n.edge], ['focus-ring', n.focus],
    ['text-primary', n.text], ['text-secondary', n.text2], ['text-disabled', n.disabled],
    ['accent-solid', n.fill], ['accent-solid-pressed', n.fillPressed], ['accent-on-solid', n.onFill],
    ['gain-text', s.gain.text], ['gain-subtle', s.gain.subtle], ['loss-text', s.loss.text], ['loss-subtle', s.loss.subtle],
    ['warning-text', s.warning.text], ['warning-subtle', s.warning.subtle], ['danger-solid', s.dangerSolid], ['danger-on-solid', s.onDanger],
    ...avatars.map((a, i) => [`avatar-${i + 1}`, a]),
  ].map(([k, c]) => `  --color-${k}: ${c.hex}; /* oklch(${c.L} ${c.C} ${c.h}) */`);
  const skies = Object.entries(sky).flatMap(([k, x]) => [`  --sky-${k}: ${x.card};`, `  --sky-${k}-hero: ${x.hero};`]);
  return `${sel} {\n${v.join('\n')}\n  --color-text-on-sky: #EDF1F4;\n  --color-text-on-sky-secondary: rgb(237 241 244 / 0.78); /* labels on the sky cap; measured 4.6:1 or better where labels sit */\n  --color-bg-on-sky: rgb(255 255 255 / 0.16); /* frosted tiles and icon buttons on the sky cap */\n  --color-bg-on-sky-pressed: rgb(255 255 255 / 0.26);\n  --color-network-base: #0000FF; /* Base Blue, locked by Base's brand guide; only on Base marks, never as text on dark */\n  --color-scrim: ${m === D ? 'rgb(0 0 0 / 0.6)' : 'rgb(10 16 21 / 0.4)'};\n${skies.join('\n')}\n}`;
};
const css = `/* Pouch color tokens: Slate. Generated by build/colors.mjs; do not edit by hand. Every pair is measured in contrast.json. */
/* Dark is the default. Light applies when the person's system asks for it, or when data-theme="light" is set (SDK, pay page). */
${block(D, ':root, [data-theme="dark"]')}

@media (prefers-color-scheme: light) {
${block(L, '  :root:not([data-theme="dark"])').replace(/\n/g, '\n  ')}
}
${block(L, '[data-theme="light"]')}

:root { color-scheme: dark; }
@media (prefers-color-scheme: light) { :root:not([data-theme="dark"]) { color-scheme: light; } }
[data-theme="light"] { color-scheme: light; }
`;
writeFileSync(HERE + 'tokens.colors.css', css);
writeFileSync(HERE + 'contrast.json', JSON.stringify({ dark: D.pairs, light: L.pairs, skies: Object.fromEntries(Object.entries(D.sky).map(([k, v]) => [k, { keptTop: v.p, brightest: v.worst }])) }, null, 2));
for (const [name, m] of [['dark', D], ['light', L]]) {
  console.log(`\n${name}: page ${m.n.page.hex} card ${m.n.card.hex} control ${m.n.control.hex} text ${m.n.text.hex} text2 ${m.n.text2.hex} edge ${m.n.edge.hex} gain ${m.s.gain.text.hex} loss ${m.s.loss.text.hex} warn ${m.s.warning.text.hex} danger ${m.s.dangerSolid.hex}`);
  console.log('  avatars', m.avatars.map(a => a.hex).join(' '));
  for (const p of m.pairs) if (!p.pass || !p.lcPass) console.log(`  ${p.pass ? 'apca-low' : 'FAIL'}: ${p.label} ${p.ratio}:1 Lc ${p.lc}`);
}
