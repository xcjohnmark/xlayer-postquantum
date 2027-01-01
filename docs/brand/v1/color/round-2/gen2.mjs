// Pouch color round 2: dark by default. Every pair in the table is measured from the hex values the board renders.
import { oklch, maxC, wcag, apca, mixLab, toOklch, rgb } from './lib.mjs';
import { writeFileSync, mkdirSync } from 'node:fs';
const OUT = process.argv[2];
mkdirSync(OUT, { recursive: true });

const hexOf = h => ({ hex: h.toUpperCase(), ...toOklch(h) });
// lightest-needed search upward: the darkest L at hue h that reaches `min` against every background
const lcOk = (x, bgs, lc) => !lc || bgs.every(b => Math.abs(apca(x, b)) >= lc);
const up = (h, c, bgs, min, start = 0.3, lc = 0) => { for (let L = start; L < 0.995; L += 0.005) { const x = oklch(L, c, h); if (bgs.every(b => wcag(x.hex, b) >= min) && lcOk(x.hex, bgs, lc)) return x; } return oklch(0.99, c, h); };
const upProp = (h, prop, bgs, min, start = 0.4, lc = 0) => { for (let L = start; L < 0.995; L += 0.005) { const x = oklch(L, maxC(L, h) * prop, h); if (bgs.every(b => wcag(x.hex, b) >= min) && lcOk(x.hex, bgs, lc)) return x; } return oklch(0.95, maxC(0.95, h) * prop, h); };
// alpha compositing the way browsers do it (gamma-encoded sRGB)
const over = (fg, bg, a) => '#' + rgb(fg).map((v, i) => Math.round(v * a + rgb(bg)[i] * (1 - a)).toString(16).padStart(2, '0')).join('').toUpperCase();
const hueDist = (a, b) => { const d = Math.abs(a - b) % 360; return d > 180 ? 360 - d : d; };

const STATUS = { success: 152, danger: 25, warning: 60 };
// Red cannot reach APCA Lc 60 on dark without turning pink, so loss stops at Lc 50 and always carries the minus sign and the down arrow.
const SPROP = { success: 0.9, danger: 1, warning: 0.95 }, SLC = { success: 60, danger: 50, warning: 60 };
const REF = { 'Tech blue': 262.9, 'AI-default indigo': 277.1 };

const SKIES = {
  dawn: [['#1B1236', 0], ['#5A2C70', .40], ['#D9735A', .80], ['#F2C9A4', 1]],
  day: [['#0D2747', 0], ['#2A66AE', .48], ['#5E9FDB', .86], ['#9CCAF0', 1]],
  dusk: [['#110D24', 0], ['#46205A', .38], ['#BE456A', .76], ['#EFA27E', 1]],
  night: [['#07081A', 0], ['#171A45', .42], ['#353C8C', .80], ['#7880CC', 1]],
};
const at = (stops, p) => { for (let i = 1; i < stops.length; i++) { const [c0, p0] = stops[i - 1], [c1, p1] = stops[i]; if (p <= p1) return mixLab(c0, c1, (p - p0) / (p1 - p0)); } return stops.at(-1)[0]; };
// Hero: the sky from the top down to its brightest allowed point (at 68% of the hero), then a fade into the page.
// The crop stops where the hero's three text treatments still reach 4.6:1, so every point of the glow passes.
function hero(stops, text1, page) {
  let p = 1;
  const ok = w => wcag(text1, w) >= 4.6 && wcag(over(text1, w, 0.85), w) >= 4.6 && Math.abs(apca(over(text1, w, 0.85), w)) >= 60 && wcag(text1, over('#FFFFFF', w, 0.12)) >= 4.6 && Math.abs(apca(text1, over('#FFFFFF', w, 0.12))) >= 60;
  while (p > 0.25 && !ok(at(stops, p))) p -= 0.01;
  const worst = at(stops, p), G = 0.68;
  const kept = stops.filter(([, q]) => q < p).map(([c, q]) => [c, q / p * G]); kept.push([worst, G]);
  const css = `linear-gradient(in oklab 180deg, ${kept.map(([c, q]) => `${c} ${Math.round(q * 100)}%`).join(', ')}, ${page} 100%)`;
  return { p: +p.toFixed(2), worst, css };
}

// ---------- the four directions
const LW = { page: .155, surface: .205, raised: .24, control: .28, pressed: .32, sep: .26, border: .33 };
const D = [
  { id: 'A', name: 'Ember', rec: true, ref: 'Plasma: warm near-black, cream type, cream pills, color only from the dusk photo',
    idea: 'Warm near-black with cream type. No accent hue at all: the main button is a cream pill, and the only color on screen is the sky and your money. The calmest of the four, and the closest to Plasma.',
    h: 45, c: 0.008, L: LW, text1: oklch(0.962, 0.012, 80), fill: 'text1' },
  { id: 'B', name: 'Brass', ref: 'Robinhood Banking: warm black with one metal, used sparingly',
    idea: 'Ember’s warm black plus one material accent: soft champagne brass on the main button and the selected tab. Feels like a private bank card. Warning moves to orange so brass never reads as a warning.',
    h: 60, c: 0.010, L: LW, text1: oklch(0.955, 0.014, 80), fill: { L: 0.80, C: 0.075, h: 86 } },
  { id: 'C', name: 'Slate', ref: 'Mercury: cool blue-black surfaces in clear steps',
    idea: 'Cool slate black with crisp off-white. Precise and businesslike. The tint leans steel (hue 240), kept clear of tech blue and the AI-default indigo.',
    h: 240, c: 0.014, L: { page: .17, surface: .215, raised: .25, control: .29, pressed: .33, sep: .27, border: .34 }, text1: oklch(0.955, 0.006, 240), fill: 'text1' },
  { id: 'D', name: 'True black', ref: 'KAST and Revolut: pure black, neutral greys, a white pill',
    idea: 'Pure black, neutral greys and a white pill. The most contrast and the best on OLED screens, but the starkest and least warm of the four.',
    h: 0, c: 0, pageHex: '#000000', L: { page: 0, surface: .19, raised: .225, control: .265, pressed: .305, sep: .25, border: .33 }, text1: hexOf('#F5F5F5'), fill: '#FFFFFF' },
];

const P = (label, fg, bg, kind) => {
  const r = wcag(fg, bg), lc = Math.round(Math.abs(apca(fg, bg)));
  const need = { body: 4.5, label: 4.5, large: 3, ui: 3, adv: 3, info: null }[kind];
  const lcNeed = { body: 75, label: 60, large: 45, ui: 30, adv: 30, info: null }[kind];
  return { label, fg, bg, kind, r: +r.toFixed(2), lc, need, lcNeed, pass: need == null ? null : r >= need, lcPass: lcNeed == null ? null : lc >= lcNeed };
};

for (const d of D) {
  const { h, c, L } = d, n = {};
  for (const k of ['page', 'surface', 'raised', 'control', 'pressed', 'sep', 'border']) n[k] = oklch(L[k], c * (k === 'control' || k === 'pressed' ? 1.15 : 1), h);
  if (d.pageHex) n.page = hexOf(d.pageHex);
  n.text1 = d.text1;
  n.text2 = up(h, Math.min(0.02, c * 1.6), [n.page.hex, n.surface.hex, n.raised.hex, n.control.hex], 4.6, 0.5, 58);
  n.text3 = oklch(0.48, c, h);
  n.edge = up(h, c, [n.surface.hex, n.raised.hex], 3.05, 0.3, 30);
  d.n = n;
  const a = {};
  if (d.fill === 'text1') { a.fill = n.text1; a.sel = n.text1; a.h = null; }
  else if (typeof d.fill === 'string') { a.fill = hexOf(d.fill); a.sel = n.text1; a.h = null; }
  else { a.fill = oklch(d.fill.L, d.fill.C, d.fill.h); a.h = d.fill.h; a.sel = up(d.fill.h, d.fill.C, [n.surface.hex, n.raised.hex, n.control.hex], 4.6, 0.6, 60); }
  a.pressed = oklch(a.fill.L - 0.07, a.fill.C, a.fill.h);
  a.on = n.page.L < 0.05 ? hexOf('#000000') : n.page;
  a.keep = a.h == null ? n.control : oklch(n.raised.L + 0.05, 0.03, a.h);
  d.a = a;
  d.s = Object.fromEntries(Object.entries(STATUS).map(([k, sh]) => {
    const sL = n.surface.L + 0.045, subtle = oklch(sL, Math.min(0.045, maxC(sL, sh) * 0.6), sh);
    return [k, { h: sh, subtle, text: upProp(sh, SPROP[k], [n.surface.hex, n.raised.hex, subtle.hex], 4.6, 0.5, SLC[k]) }];
  }));
  d.skies = Object.fromEntries(Object.entries(SKIES).map(([k, st]) => [k, hero(st, n.text1.hex, n.page.hex)]));
  const w = d.skies.dusk.worst;
  d.near = a.h == null ? [] : [...Object.entries(STATUS), ...Object.entries(REF)].map(([k, hh]) => ({ k, deg: Math.round(hueDist(a.h, hh)) })).sort((x, y) => x.deg - y.deg);
  d.pairs = [
    P('Main text on page', n.text1.hex, n.page.hex, 'body'),
    P('Main text on sheet', n.text1.hex, n.raised.hex, 'body'),
    P('Secondary text on page', n.text2.hex, n.page.hex, 'label'),
    P('Secondary text on card', n.text2.hex, n.surface.hex, 'label'),
    P('Secondary text on button / input', n.text2.hex, n.control.hex, 'label'),
    P('Balance on the sky (brightest point)', n.text1.hex, w, 'large'),
    P('Local amount on the sky (85% opacity)', over(n.text1.hex, w, 0.85), w, 'label'),
    P('Market chip on the sky', n.text1.hex, over('#FFFFFF', w, 0.12), 'label'),
    P('Pay button label', a.on.hex, a.fill.hex, 'label'),
    P('Secondary button label', n.text1.hex, n.control.hex, 'label'),
    P('Selected tab on its pill', a.sel.hex, n.control.hex, 'label'),
    P('"You keep" on its highlight', n.text1.hex, a.keep.hex, 'body'),
    P('Gain text on card', d.s.success.text.hex, n.surface.hex, 'label'),
    P('Gain text on sheet', d.s.success.text.hex, n.raised.hex, 'label'),
    P('Loss text on card', d.s.danger.text.hex, n.surface.hex, 'label'),
    P('Warning text on its banner', d.s.warning.text.hex, d.s.warning.subtle.hex, 'label'),
    P('Input edge on sheet', n.edge.hex, n.raised.hex, 'ui'),
    P('Pay button against the page', a.fill.hex, n.page.hex, 'adv'),
    P('Card against the page (step size, no target)', n.surface.hex, n.page.hex, 'info'),
  ];
}

// ---------- markup
const pouch = `<svg viewBox="-1.33 2.52 100 100" aria-hidden="true"><g transform="rotate(-8 50 62)" fill="currentColor"><path d="M50 32C56 32 60 32.5 63 34C77 40 88 54 88 70.5C88 85.5 72 93 50 93C28 93 12 85.5 12 70.5C12 54 23 40 37 34C40 32.5 44 32 50 32Z"/><path d="M36 25.5C30.5 23.5 30.5 15 37 14C40 13.5 42 15 44 15.6C46 10.6 54 10.6 56 15.6C58 15 60 13.5 63 14C69.5 15 69.5 23.5 64 25.5C58 28.2 42 28.2 36 25.5Z"/></g></svg>`;
const ic = {
  home: '<path d="M4 11.5 12 5l8 6.5V20a1 1 0 0 1-1 1h-4.5v-6h-5v6H5a1 1 0 0 1-1-1z"/>',
  list: '<path d="M5 7h14M5 12h14M5 17h9" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>',
  user: '<circle cx="12" cy="8.5" r="3.5"/><path d="M5 20c0-3.6 3.1-6 7-6s7 2.4 7 6z"/>',
  warn: '<path d="M12 4 2.8 19.5h18.4z" /><path d="M12 10v4.2M12 16.6v.4" stroke="var(--wsub)" stroke-width="2" stroke-linecap="round"/>',
  arrow: '<path d="M12 19V5M6 11l6-6 6 6" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>',
  plus: '<path d="M12 5v14M5 12h14" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/>',
};
const svg = (p, s = 20) => `<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">${p}</svg>`;
const vars = d => {
  const { n, a, s } = d;
  return [['page', n.page], ['surface', n.surface], ['raised', n.raised], ['control', n.control], ['pressed', n.pressed], ['sep', n.sep], ['border', n.border], ['edge', n.edge],
    ['t1', n.text1], ['t2', n.text2], ['t3', n.text3], ['fill', a.fill], ['fillp', a.pressed], ['on', a.on], ['sel', a.sel], ['keep', a.keep],
    ['gain', s.success.text], ['gsub', s.success.subtle], ['loss', s.danger.text], ['lsub', s.danger.subtle], ['wtxt', s.warning.text], ['wsub', s.warning.subtle]]
    .map(([k, v]) => `--${k}:${v.hex}`).join(';');
};
const stocks = [['AAPL', 'Apple', '21.40', '$4,866.57', '+1.24%', 1], ['NVDA', 'Nvidia', '18.00', '$2,541.60', '−0.82%', 0], ['TSLA', 'Tesla', '3.00', '$1,023.11', '+0.31%', 1]];
const sbar = `<div class="sbar"><span>9:41</span><span class="sig"></span></div>`;
const phoneHome = d => `
<div class="phone"><div class="screen">
  <div class="hero" style="background:${d.skies.dusk.css}">
    ${sbar}
    <div class="top"><span class="logo">${pouch}</span><span class="me">AO</span></div>
    <span class="mkt"><i></i>After hours</span>
    <div class="lbl">Spendable</div>
    <div class="bal money">$8,431<small>.28</small></div>
    <div class="loc">≈ ₦13,051,620</div>
  </div>
  <div class="acts"><button class="btn pri">Pay</button><button class="btn sec">${svg(ic.plus, 16)}Add money</button><button class="btn sec ico" aria-label="Receive">${svg(ic.arrow, 18)}</button></div>
  <div class="card list">
    <div class="h"><span>Your stocks</span><em>3</em></div>
    ${stocks.map(([t, nm, q, v, ch, upx]) => `<div class="row"><span class="tk">${t.slice(0, 2)}</span><span class="nm"><b>${t}</b><em>Tracks ${nm} · ${q}</em></span><span class="val"><b>${v}</b><em class="${upx ? 'up' : 'dn'}">${upx ? '▲' : '▼'} ${ch}</em></span></div>`).join('')}
  </div>
  <nav class="tabs"><span class="on">${svg(ic.home, 18)}Home</span><span>${svg(ic.list, 18)}Activity</span><span>${svg(ic.user, 18)}You</span></nav>
</div></div>`;
const phonePay = d => `
<div class="phone"><div class="screen">
  <div class="hero under" style="background:${d.skies.dusk.css}">${sbar}</div>
  <div class="scrim"></div>
  <div class="sheet">
    <i class="grab"></i>
    <div class="to"><span class="mer">CM</span><span class="nm"><b>Café Mila</b><em>Lekki, Lagos</em></span></div>
    <div class="amt"><div class="big money">$24<small>.00</small></div><div class="loc2">≈ ₦37,152</div></div>
    <div class="rows">
      <div class="line"><span>Paid with</span><b><span class="tk sm">AA</span>0.106 AAPL</b></div>
      <div class="line"><span>Price held for</span><b><span class="ring" style="--p:.4"></span>0:12</b></div>
      <div class="keep"><span>You keep</span><b>21.294 AAPL<em>$4,842.57</em></b></div>
    </div>
    <div class="field"><span>Note</span><em>Lunch with Tolu</em></div>
    <div class="banner">${svg(ic.warn, 18)}<span><b>After hours.</b> The price can move before the market opens.</span></div>
    <button class="btn pri wide">Pay $24.00</button>
    <button class="btn ghost wide">Cancel</button>
  </div>
</div></div>`;
const sw = (c, label) => `<span class="sw" title="${label} ${c.hex} · oklch(${c.L} ${c.C} ${c.h})"><i style="background:${c.hex}"></i><em>${label}</em><code>${c.hex}</code></span>`;
const flags = d => d.a.h == null
  ? '<span class="ok">No accent hue, so nothing on screen can be mistaken for gain, loss or warning.</span>'
  : d.near.map(({ k, deg }) => `<span class="${deg < 15 ? 'bad' : deg < 25 ? 'warn' : 'ok'}">Brass is ${deg}° from ${{ success: 'gain green', danger: 'loss red', warning: 'warning orange' }[k] || k}</span>`).join('');
const cell = (ok, txt, soft) => `<td class="${ok == null ? 'i' : ok ? 'p' : soft ? 'w' : 'f'}">${txt}</td>`;
const table = d => `<table><thead><tr><th>Pair (measured)</th><th>WCAG 2</th><th>APCA Lc <small>(advisory)</small></th></tr></thead><tbody>${d.pairs.map(p => `<tr><td><span class="pv" style="background:${p.bg};color:${p.fg}">Aa</span>${p.label}</td>${cell(p.pass, `${p.r}:1${p.need ? ` <small>/ ${p.need}</small>` : ''}`)}${cell(p.lcPass, `${p.lc}${p.lcNeed ? ` <small>/ ${p.lcNeed}</small>` : ''}`, true)}</tr>`).join('')}</tbody></table>`;
const glance = d => `<figure class="gl${d.rec ? ' rec' : ''}" style="${vars(d)}">${phoneHome(d)}<figcaption><b><span class="id">${d.id}</span>${d.name}</b>${d.rec ? '<span class="badge">Recommended</span>' : ''}<span>${d.ref.split(':')[0]}</span></figcaption></figure>`;
const section = d => `
<section class="dir" id="dir-${d.id}" style="${vars(d)}">
  <div class="phones">${phonePay(d)}</div>
  <div class="info">
    <h2><span class="id">${d.id}</span>${d.name}${d.rec ? '<span class="badge">Recommended</span>' : ''}</h2>
    <p class="idea">${d.idea}</p>
    <p class="ref">From ${d.ref}</p>
    <div class="flags">${flags(d)}</div>
    <h4>Surfaces, darkest to lightest</h4><div class="sws">${sw(d.n.page, 'page')}${sw(d.n.surface, 'card')}${sw(d.n.raised, 'sheet')}${sw(d.n.sep, 'divider')}${sw(d.n.control, 'button')}${sw(d.n.pressed, 'pressed')}${sw(d.n.border, 'border')}${sw(d.n.edge, 'input edge')}</div>
    <h4>Text</h4><div class="sws">${sw(d.n.text3, 'disabled')}${sw(d.n.text2, 'secondary')}${sw(d.n.text1, 'main')}</div>
    <h4>Main action</h4><div class="sws">${sw(d.a.fill, 'fill')}${sw(d.a.pressed, 'pressed')}${sw(d.a.on, 'label')}${sw(d.a.sel, 'selected')}${sw(d.a.keep, 'you keep')}</div>
    <h4>Money</h4><div class="sws">${sw(d.s.success.text, 'gain')}${sw(d.s.success.subtle, 'gain bg')}${sw(d.s.danger.text, 'loss')}${sw(d.s.danger.subtle, 'loss bg')}${sw(d.s.warning.text, 'warning')}${sw(d.s.warning.subtle, 'warning bg')}</div>
    <div class="chips"><span class="chip s">✓ Paid</span><span class="chip n">◷ Pending</span><span class="chip d">✕ Failed</span><span class="chip up">▲ +1.24%</span><span class="chip dn">▼ −0.82%</span></div>
    ${table(d)}
  </div>
</section>`;
const A = D[0];
const skyRow = Object.entries(A.skies).map(([k, s], i) => `<figure><div class="skyc" style="background:${s.css}"><span class="mkt"><i></i>${['Pre-market', 'Market open', 'After hours', 'Closed'][i]}</span><span class="lbl">Spendable</span><b class="money">$8,431<small>.28</small></b></div><figcaption><b>${k[0].toUpperCase() + k.slice(1)}</b> · sky kept to its top ${Math.round(s.p * 100)}% · brightest point ${wcag(A.n.text1.hex, s.worst).toFixed(2)}:1</figcaption></figure>`).join('');
const grain = `url("data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='160' height='160'><filter id='n'><feTurbulence type='fractalNoise' baseFrequency='.85' numOctaves='3' stitchTiles='stitch'/><feColorMatrix values='0 0 0 0 .5  0 0 0 0 .5  0 0 0 0 .5  0 0 0 .9 0'/></filter><rect width='100%' height='100%' filter='url(%23n)'/></svg>")`;

const html = `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Pouch · Color round 2 · Dark by default</title><link rel="icon" href="../../../logo/final/favicon.svg">
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Inter:wght@400..700&family=Newsreader:opsz,wght@6..72,200..500&display=swap" rel="stylesheet">
<style>
:root{--grain:${grain};color-scheme:dark}
*{box-sizing:border-box}html{-webkit-font-smoothing:antialiased}
body{margin:0;background:#0C0C0D;color:#EDEBE7;font:400 15px/1.5 Inter,system-ui,"Segoe UI",sans-serif}
main{max-width:1300px;margin:0 auto;padding:56px 24px 120px}
header{max-width:72ch;margin-bottom:36px}
h1{font:300 3rem/1.05 Newsreader,Georgia,serif;letter-spacing:-.02em;margin:0 0 14px}
header p,.note{color:#A8A59F;margin:0 0 8px;text-wrap:pretty}
h3{font-size:1.0625rem;margin:0 0 4px;font-weight:600}
.money{font-family:Newsreader,Georgia,serif;font-weight:300;font-variant-numeric:lining-nums tabular-nums;letter-spacing:-.02em}
.glance{display:grid;grid-template-columns:repeat(auto-fit,minmax(300px,1fr));row-gap:36px;gap:16px;margin:0 0 56px}
.gl{margin:0;display:flex;flex-direction:column;align-items:center;gap:12px}
.gl figcaption{display:flex;flex-direction:column;align-items:center;gap:2px;font-size:13px;color:#A8A59F}
.gl figcaption b{display:flex;align-items:center;gap:8px;font-size:15px;color:#EDEBE7;font-weight:600}
.badge{font-size:11px;font-weight:600;letter-spacing:.02em;padding:2px 8px;border-radius:99px;background:#EDEBE7;color:#0C0C0D;margin-left:8px}
.gl .badge{margin:0}
.id{width:24px;height:24px;border-radius:99px;background:var(--fill);color:var(--on);display:inline-grid;place-items:center;font-size:12.5px;font-weight:700}
/* phone */
.phone{width:290px;height:610px;border-radius:46px;padding:8px;background:#000;box-shadow:0 0 0 1px rgba(255,255,255,.10),0 30px 60px -30px #000;flex-shrink:0}
.screen{height:100%;border-radius:38px;overflow:hidden;background:var(--page);color:var(--t1);display:flex;flex-direction:column;position:relative;font-size:14px;font-variant-numeric:tabular-nums}
.sbar{display:flex;justify-content:space-between;font-size:12px;font-weight:600;padding:13px 24px 4px}.sig{width:40px;height:10px;border-radius:3px;background:currentColor;opacity:.85}
.hero{position:relative;padding:0 18px 30px;color:var(--t1)}
.hero::after,.skyc::after{content:"";position:absolute;inset:0;background:var(--grain);mix-blend-mode:overlay;opacity:.22;pointer-events:none}
.hero>*{position:relative;z-index:1}
.top{display:flex;justify-content:space-between;align-items:center;padding:8px 0 16px}
.logo{width:26px;height:26px}.logo svg{width:100%;height:100%}
.me{width:30px;height:30px;border-radius:99px;background:rgba(255,255,255,.12);display:grid;place-items:center;font-size:11.5px;font-weight:600}
.mkt{display:inline-flex;align-items:center;gap:6px;font-size:11.5px;font-weight:500;background:rgba(255,255,255,.12);padding:3px 10px 3px 5px;border-radius:99px;width:max-content}
.mkt i{width:7px;height:7px;border-radius:99px;background:currentColor;margin-left:3px}
.lbl{display:block;margin-top:22px;font-size:13px;font-weight:500;opacity:.85}
.bal{font-size:50px;line-height:1.05}.bal small,.big small,.skyc b small{font-size:.5em;letter-spacing:0;margin-left:1px}
.loc{font-size:13px;opacity:.85;margin-top:2px}
.acts{display:flex;gap:8px;padding:0 16px 14px;margin-top:-10px;position:relative;z-index:2}
.btn{font:inherit;font-weight:600;font-size:14px;border:0;border-radius:99px;height:44px;padding:0 16px;cursor:pointer;display:inline-flex;align-items:center;justify-content:center;gap:6px;letter-spacing:-.01em}
.btn.pri{background:var(--fill);color:var(--on);flex:1}.btn.pri:active{background:var(--fillp)}
.btn.sec{background:var(--control);color:var(--t1);white-space:nowrap;flex:1}.btn.sec:active{background:var(--pressed)}
.btn.ico{width:44px;padding:0;flex:none}
.btn.ghost{background:transparent;color:var(--t2)}.btn.wide{width:100%;height:50px;font-size:15px;flex:none}
.card{background:var(--surface);border-radius:22px;margin:0 12px;padding:6px 14px}
.list .h{display:flex;justify-content:space-between;font-size:13px;font-weight:500;color:var(--t2);padding:8px 0 4px}.list .h em{font-style:normal}
.row{display:flex;align-items:center;gap:11px;padding:9px 0;border-top:1px solid var(--sep)}.row:nth-child(2){border-top:0}
.tk{width:34px;height:34px;border-radius:99px;background:var(--control);display:grid;place-items:center;font-size:11px;font-weight:700;letter-spacing:.02em;flex-shrink:0}
.tk.sm{width:20px;height:20px;font-size:8px;display:inline-grid;margin-right:6px;vertical-align:-5px}
.nm{flex:1;min-width:0;display:flex;flex-direction:column;line-height:1.3}.nm em{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.nm b{font-size:14px;font-weight:600}.nm em,.val em{font-style:normal;font-size:12px;color:var(--t2)}
.val{display:flex;flex-direction:column;align-items:flex-end;line-height:1.3}.val b{font-size:14px;font-weight:600}
.val em.up,.chip.up{color:var(--gain)}.val em.dn,.chip.dn{color:var(--loss)}
.tabs{position:absolute;left:50%;bottom:16px;transform:translateX(-50%);display:flex;gap:2px;padding:4px;border-radius:99px;background:var(--raised);box-shadow:0 0 0 1px var(--sep),0 12px 30px -8px rgba(0,0,0,.8);z-index:3}
.tabs span{display:flex;flex-direction:column;align-items:center;gap:1px;font-size:10.5px;font-weight:600;color:var(--t2);padding:6px 15px;border-radius:99px}
.tabs span.on{background:var(--control);color:var(--sel)}
/* pay sheet */
.hero.under{height:200px;flex:none}
.scrim{position:absolute;inset:0;background:rgba(0,0,0,.55);z-index:2}
.sheet{position:absolute;left:0;right:0;bottom:0;top:54px;background:var(--raised);border-radius:30px 30px 38px 38px;z-index:3;display:flex;flex-direction:column;padding:8px 16px 12px}
.grab{width:36px;height:5px;border-radius:99px;background:var(--border);margin:0 auto 12px;display:block}
.to{display:flex;align-items:center;gap:10px}
.mer{width:38px;height:38px;border-radius:12px;background:var(--control);display:grid;place-items:center;font-size:12px;font-weight:700}
.amt{text-align:center;padding:14px 0 10px}.big{font-size:56px;line-height:1}.loc2{font-size:13px;color:var(--t2);margin-top:4px}
.rows{display:flex;flex-direction:column}
.line,.keep{display:flex;justify-content:space-between;align-items:center;font-size:14px;padding:9px 2px;border-top:1px solid var(--sep)}
.line span{color:var(--t2)}.line b{font-weight:600;display:flex;align-items:center;gap:6px}
.ring{width:16px;height:16px;border-radius:99px;background:conic-gradient(var(--t1) calc(var(--p)*360deg),var(--control) 0);-webkit-mask:radial-gradient(circle,transparent 4.5px,#000 5px);mask:radial-gradient(circle,transparent 4.5px,#000 5px)}
.keep{background:var(--keep);border:0;border-radius:14px;padding:10px 12px;margin-top:4px}.keep span{font-weight:500}
.keep b{display:flex;flex-direction:column;align-items:flex-end;font-weight:650;line-height:1.25}.keep b em{font-style:normal;font-weight:400;font-size:12px;color:var(--t1);opacity:1}
.field{display:flex;justify-content:space-between;font-size:13px;border:1px solid var(--edge);border-radius:14px;padding:8px 12px;margin-top:10px}.field span{color:var(--t2)}.field em{font-style:normal}
.banner{display:flex;gap:8px;align-items:flex-start;background:var(--wsub);color:var(--wtxt);border-radius:14px;padding:9px 12px;margin:10px 0 auto;font-size:12.5px;line-height:1.35}.banner svg{flex-shrink:0;margin-top:1px}
.wide+.wide{margin-top:2px;height:40px}
/* direction panels */
.dir{display:grid;grid-template-columns:auto minmax(0,1fr);gap:36px;background:var(--page);color:var(--t1);border-radius:32px;padding:32px;margin:0 0 28px;box-shadow:0 0 0 1px rgba(255,255,255,.07)}
.info h2{display:flex;align-items:center;gap:10px;font:300 2.25rem/1.1 Newsreader,Georgia,serif;letter-spacing:-.02em;margin:0 0 10px}
.info h2 .id{width:30px;height:30px;font:700 15px Inter,sans-serif}
.idea{margin:0 0 6px;max-width:62ch;text-wrap:pretty}.ref{color:var(--t2);font-size:14px;margin:0 0 12px}
.flags{display:flex;flex-wrap:wrap;gap:6px;margin-bottom:6px}.flags span{font-size:12.5px;padding:3px 10px;border-radius:99px;background:var(--surface)}
.flags .ok{color:var(--gain)}.flags .warn{color:var(--wtxt)}.flags .bad{color:var(--loss)}
.info h4{font-size:12px;font-weight:600;color:var(--t2);margin:16px 0 6px;letter-spacing:.02em}
.sws{display:flex;flex-wrap:wrap;gap:8px}
.sw{display:flex;flex-direction:column;gap:2px;width:78px;font-size:11.5px}.sw i{height:40px;border-radius:10px;box-shadow:inset 0 0 0 1px rgba(255,255,255,.10)}
.sw em{font-style:normal;color:var(--t1)}.sw code{font:11px ui-monospace,Consolas,monospace;color:var(--t2)}
.chips{display:flex;flex-wrap:wrap;gap:6px;margin:16px 0 4px}
.chip{font-size:12.5px;font-weight:600;padding:4px 10px;border-radius:99px;background:var(--surface)}
.chip.s{background:var(--gsub);color:var(--gain)}.chip.d{background:var(--lsub);color:var(--loss)}.chip.n{color:var(--t2)}
table{border-collapse:collapse;width:100%;margin-top:16px;font-size:13px}
th{text-align:left;font-weight:600;color:var(--t2);font-size:12px;padding:6px 8px;border-bottom:1px solid var(--sep)}
td{padding:5px 8px;border-bottom:1px solid var(--sep)}td:first-child{display:flex;align-items:center;gap:10px}
td.p,td.f,td.i{font-variant-numeric:tabular-nums;white-space:nowrap}td.p{color:var(--gain)}td.f{color:var(--loss);font-weight:700}td.i{color:var(--t2)}td.w{color:var(--wtxt)}td small{color:var(--t2);font-size:11px}
.pv{width:34px;height:22px;border-radius:6px;display:inline-grid;place-items:center;font-size:12px;font-weight:600;box-shadow:inset 0 0 0 1px rgba(255,255,255,.12);flex-shrink:0}
/* shared */
.shared{background:${A.n.page.hex};color:${A.n.text1.hex};border-radius:32px;padding:32px;margin:0 0 28px;box-shadow:0 0 0 1px rgba(255,255,255,.07)}
.shared h2{font:300 2.25rem/1.1 Newsreader,Georgia,serif;letter-spacing:-.02em;margin:0 0 10px}
.shared .note{color:${A.n.text2.hex}}
.skies{display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:14px;margin:18px 0 6px}
.skies figure{margin:0}.skies figcaption{font-size:12px;color:${A.n.text2.hex};margin-top:8px;line-height:1.45}.skies figcaption b{color:${A.n.text1.hex};font-weight:600}
.skyc{position:relative;border-radius:22px;height:170px;padding:14px 16px;color:${A.n.text1.hex};overflow:hidden;display:flex;flex-direction:column;justify-content:flex-start;box-shadow:0 0 0 1px rgba(255,255,255,.06)}
.skyc>*{position:relative;z-index:1}.skyc .lbl{margin-top:auto;font-size:12px}.skyc b{font-size:32px;line-height:1.1}
.rules{display:grid;grid-template-columns:repeat(3,1fr);gap:20px;margin-top:22px}.rules p{margin:0;font-size:14px;color:${A.n.text2.hex}}.rules b{color:${A.n.text1.hex};display:block;font-weight:600;margin-bottom:2px}
</style></head><body><main>
<header>
  <h1>Color round 2. Dark by default.</h1>
  <p>Four dark directions built from the dark-finance brief: near-black with an undertone, off-white text, depth from lighter surfaces, an off-white or metal pill for the main action, and the sky as the only real color. Every text pair below was measured from the exact values on this page.</p>
  <p class="note">Type is a stand-in so the money reads the way it would ship: Newsreader Light for amounts, Inter for everything else. Fonts get their own round next.</p>
</header>
<div class="glance">${D.map(glance).join('')}</div>
${D.map(section).join('')}
<section class="shared">
  <h2>Shared by all four</h2>
  <p class="note">The sky shows the market. On dark it becomes a glow at the top of Home that fades into the page. Each sky is kept only down to the point where the balance, the local amount and the market chip all still reach 4.6:1.</p>
  <div class="skies">${skyRow}</div>
  <div class="rules">
    <p><b>Money colors, retuned for dark</b>Gain green (hue 152), loss red (hue 25) and warning orange (hue 60) are lightened until each reaches 4.6:1 on cards and sheets. They always come with ▲, ▼ or an icon, never color alone. Text must pass WCAG 2 (the legal bar) and aims for APCA Lc 60, because WCAG 2 overrates light text on dark. Red is the one exception: it can’t reach Lc 60 on dark without turning pink, so loss stops at Lc 50 and leans on the − sign and ▼.</p>
    <p><b>Pending is neutral</b>A pending payment uses secondary text and a clock, not amber, so warning keeps one meaning.</p>
    <p><b>No blue, no purple</b>No accent sits near tech blue (hue 263) or the AI-default indigo (hue 277). Phantom's lavender and Robinhood's neon chartreuse are what we avoid.</p>
  </div>
  <p class="note" style="margin-top:18px">Not verified: the grain texture over the sky (22% overlay) and the phone scrim were not measured. Gain and loss follow Western convention here; markets that read red as up get their own tokens later.</p>
</section>
</main></body></html>`;
writeFileSync(`${OUT}/index.html`, html);

// ---------- tokens
const tok = d => ({
  'color-bg-page': d.n.page.hex, 'color-bg-card': d.n.surface.hex, 'color-bg-sheet': d.n.raised.hex, 'color-bg-control': d.n.control.hex, 'color-bg-control-pressed': d.n.pressed.hex,
  'color-border-divider': d.n.sep.hex, 'color-border': d.n.border.hex, 'color-border-input': d.n.edge.hex,
  'color-text-primary': d.n.text1.hex, 'color-text-secondary': d.n.text2.hex, 'color-text-disabled': d.n.text3.hex,
  'color-accent-solid': d.a.fill.hex, 'color-accent-solid-pressed': d.a.pressed.hex, 'color-accent-on-solid': d.a.on.hex, 'color-accent-selected': d.a.sel.hex, 'color-bg-you-keep': d.a.keep.hex,
  'color-gain-text': d.s.success.text.hex, 'color-gain-subtle': d.s.success.subtle.hex, 'color-loss-text': d.s.danger.text.hex, 'color-loss-subtle': d.s.danger.subtle.hex,
  'color-warning-text': d.s.warning.text.hex, 'color-warning-subtle': d.s.warning.subtle.hex,
  ...Object.fromEntries(Object.entries(d.skies).map(([k, s]) => [`sky-hero-${k}`, s.css])),
});
writeFileSync(`${OUT}/tokens.json`, JSON.stringify({ round: 2, mode: 'dark', directions: Object.fromEntries(D.map(d => [`${d.id} ${d.name}`, tok(d)])) }, null, 2));

// ---------- console report
for (const d of D) {
  console.log(`\n${d.id} ${d.name}  page ${d.n.page.hex} card ${d.n.surface.hex} sheet ${d.n.raised.hex} control ${d.n.control.hex} t1 ${d.n.text1.hex} t2 ${d.n.text2.hex} fill ${d.a.fill.hex} sel ${d.a.sel.hex}`);
  console.log(`  gain ${d.s.success.text.hex} loss ${d.s.danger.text.hex} warn ${d.s.warning.text.hex}/${d.s.warning.subtle.hex}  sky crops ${Object.entries(d.skies).map(([k, s]) => k + ' ' + s.p).join(', ')}`);
  if (d.near.length) console.log('  hue distance', d.near.map(x => x.k + ' ' + x.deg).join(', '));
  for (const p of d.pairs) if (p.pass === false || p.lcPass === false) console.log(`  ${p.pass === false ? 'FAIL' : 'apca-low'}: ${p.label} ${p.r}:1 Lc ${p.lc}`);
}
