// Pouch screens: five core flows at phone, tablet and desktop size, built from the design system.
// Run: node docs/brand/screens/build.mjs  -> docs/brand/screens/index.html
// Sample data only. Story times: Send on a Thursday afternoon (market open), the stock position and the
// shop payment on a Saturday night in Lagos (market closed), the request on a Monday morning (pre-market).
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { round2 } from './flows2.mjs';
const BUILT = `<span class="built-on">Built on X Layer</span>`;
const HERE = fileURLToPath(new URL('.', import.meta.url));
const SYS = HERE + '../system/';

// ---------- primitives
const I = (n, w = 'regular', cls = 'icon') => readFileSync(`${SYS}assets/icons/${w}/${n}.svg`, 'utf8')
  .replace('<svg xmlns="http://www.w3.org/2000/svg"', `<svg class="${cls}" aria-hidden="true" focusable="false" xmlns="http://www.w3.org/2000/svg"`);
const SYMBOL = (cls = 'icon-lg') => `<svg class="${cls}" viewBox="-1.33 2.52 100 100" aria-hidden="true"><g transform="rotate(-8 50 62)" fill="currentColor"><path d="M50 32C56 32 60 32.5 63 34C77 40 88 54 88 70.5C88 85.5 72 93 50 93C28 93 12 85.5 12 70.5C12 54 23 40 37 34C40 32.5 44 32 50 32Z"/><path d="M36 25.5C30.5 23.5 30.5 15 37 14C40 13.5 42 15 44 15.6C46 10.6 54 10.6 56 15.6C58 15 60 13.5 63 14C69.5 15 69.5 23.5 64 25.5C58 28.2 42 28.2 36 25.5Z"/></g></svg>`;
const LIT = `<svg class="lit-mark" viewBox="-7.33 -1.48 112 112" aria-hidden="true"><defs><radialGradient id="lb" cx=".38" cy=".35" r=".8"><stop offset="0" stop-color="#FFFFFF"/><stop offset=".55" stop-color="#E4EAF0"/><stop offset="1" stop-color="#AEB9C3"/></radialGradient></defs><g transform="rotate(-8 50 62)" fill="url(#lb)"><path d="M50 32C56 32 60 32.5 63 34C77 40 88 54 88 70.5C88 85.5 72 93 50 93C28 93 12 85.5 12 70.5C12 54 23 40 37 34C40 32.5 44 32 50 32Z"/><path d="M36 25.5C30.5 23.5 30.5 15 37 14C40 13.5 42 15 44 15.6C46 10.6 54 10.6 56 15.6C58 15 60 13.5 63 14C69.5 15 69.5 23.5 64 25.5C58 28.2 42 28.2 36 25.5Z"/></g></svg>`;
const WORDMARK = `<svg viewBox="-10 -10 337 125" aria-label="Pouch" role="img"><g fill="none" stroke="currentColor" stroke-width="18" stroke-linecap="round" stroke-linejoin="round"><path d="M7 30V105"/><circle cx="30.5" cy="55" r="23.5"/><circle cx="102" cy="55" r="24"/><path d="M150 30V58A20 20 0 0 0 190 58V30M190 30V80"/><path d="M255 38A24 24 0 1 0 255 72"/><path d="M276 0V80M276 52A20 20 0 0 1 316 52V80"/></g></svg>`;
const $ = (w, c, cls = 'money-xl') => `<span class="money ${cls}">${w}<span class="cents">.${c}</span></span>`;
const flag = c => `<img class="flag" src="../../system/assets/flags/${c}.svg" alt="">`;
const tk = (t, cls = '') => `<span class="tk ${cls}">${t.slice(0, 2)}</span>`;
const btn = (label, cls = '', icon = '') => `<button class="btn ${cls}">${icon ? I(icon) : ''}${label}</button>`;
const bar = (left, title, right = '<span class="sp"></span>') => `<div class="bar">${left}<span class="t">${title}</span>${right}</div>`;
const back = `<button class="btn btn-icon" aria-label="Back">${I('back', 'regular', 'icon-lg')}</button>`;
const close = `<button class="btn btn-icon" aria-label="Close">${I('close', 'regular', 'icon-lg')}</button>`;
const market = (s, txt) => `<span class="market" data-state="${s}"><i></i>${txt}</span>`;
const SKY = { pre: 'dawn', open: 'day', after: 'dusk', closed: 'night' };
// The sky cap's sky follows each flow's story time (market state).
const CAPSKY = { send: 'day', stock: 'night', pay: 'night', request: 'dawn', start: 'day', convert: 'day', paypage: 'dawn', shop: 'day', trade: 'day', activity: 'night', settings: 'day' };

// ---------- the sky cap: every app screen starts with one. Headers (app bar, breadcrumb, page title) are lifted into it.
// elEnd finds where an element that starts at i closes, counting nested tags of the same name.
const elEnd = (h, i) => { const tag = h.slice(i + 1).match(/^[a-z0-9]+/)[0], re = new RegExp(`<${tag}\\b|</${tag}>`, 'g'); re.lastIndex = i; let d = 0, m;
  while ((m = re.exec(h))) { d += m[0][1] === '/' ? -1 : 1; if (!d) return m.index + m[0].length; } return h.length; };
const HEAD = { bar: /^<div class="bar">/, crumb: /^<div class="crumb">/, h1: /^<h1 class="title"/, between: /^<div class="between"[^>]*>\s*<h1 class="title"/ };
const takeHeads = (h, i, kinds) => { const out = []; let j = i;
  const next = () => { while (/\s/.test(h[j])) j++; if (h[j] !== '<') return null; const e = elEnd(h, j), el = h.slice(j, e); return { el, e }; };
  const a = next(); if (!a || !kinds.some(k => HEAD[k].test(a.el))) return [out, i];
  out.push(a.el); j = a.e;
  if (HEAD.crumb.test(a.el)) { const b = next(); if (b && (HEAD.h1.test(b.el) || HEAD.between.test(b.el))) { out.push(b.el); j = b.e; } }
  return [out, j]; };
const lift = (h, re, kinds, wrap) => { let o = '', last = 0, m; re.lastIndex = 0;
  while ((m = re.exec(h))) { if (h.slice(m.index + m[0].length, m.index + m[0].length + 40).includes('class="cap"')) continue;
    const [heads, j] = takeHeads(h, m.index + m[0].length, kinds); if (!heads.length) continue;
    o += h.slice(last, m.index) + wrap(m, heads.join('')); last = j; } return o + h.slice(last); };
const capPhone = h => lift(h, /<div class="scr scr-pad[^"]*"[^>]*>/g, ['bar'], (m, hd) => `${m[0]}<header class="cap">${hd}</header>`);
const capTablet = h => lift(h, /(<div class="scr with-rail scr-pad"[^>]*>)(<div class="body[^"]*"[^>]*>)/g, ['bar', 'h1', 'between'], (m, hd) => `${m[1]}<header class="cap">${hd}</header>${m[2]}`);
const capDesk = h => lift(h, /<div class="page with-side">(<div class="page-in"[^>]*>)/g, ['crumb', 'h1', 'between'], (m, hd) => `<div class="page with-side"><header class="cap">${m[1]}${hd}</div></header>${m[1]}`);

// seeded random, for repeatable sample data
let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const walk = (n, vol, s) => { seed = s; const a = [0]; for (let i = 1; i < n; i++) a.push(a[i - 1] + (rnd() - 0.5) * vol); return a; };
const fit = (a, from, to) => { const k = a.length - 1; return a.map((v, i) => from + (v - a[0]) - (a[k] - a[0]) * i / k + (to - from) * i / k); };

// ---------- charts (dataviz: 2px line, 10% wash, hairline grid, closed periods shaded, crosshair + tooltip)
function stockSeries() {
  // Trading-time axis: each weekday session (9:30 AM-4:00 PM ET) is one unit wide; the closed hours between
  // sessions become a narrow shaded gap, and the weekend so far a wider one. The reference price is frozen
  // whenever the market is closed; the 24/7 trading price (dotted) keeps moving.
  const PER = 48, GAP = 0.14, WKND = 0.7, pts = [], closed = [], labels = [];
  const raw = walk(PER * 5, 0.55, 11), sm = raw.map((_, i) => { let s = 0, n = 0; for (let j = i - 3; j <= i + 3; j++) if (raw[j] != null) { s += raw[j]; n++; } return s / n; });
  const w = fit(sm, 225.28, 227.41);
  let x0 = 0;
  for (let d = 0; d < 5; d++) {
    for (let i = 0; i < PER; i++) pts.push([x0 + i / (PER - 1), w[d * PER + i]]);
    labels.push([['Mon', 'Tue', 'Wed', 'Thu', 'Fri'][d], x0 + 0.5]);
    x0 += 1;
    if (d < 4) { closed.push([x0, x0 + GAP]); x0 += GAP; }
  }
  const friClose = pts.length - 1;
  closed.push([x0, x0 + WKND]); labels.push(['Sat', x0 + WKND / 2]);
  const end = x0 + WKND; pts.push([end, 227.41]);
  const o = fit(walk(30, 0.5, 29), 0, -1.31), over = o.map((v, i) => [x0 + WKND * i / 29, 227.41 + v]);
  return { pts, over, closed, end, labels, friClose };
}
const S = stockSeries();
function chart({ w, h, overlay = false, scrub = null, compact = false, color = 'var(--color-text-primary)', bands = true }) {
  const pad = { t: 14, b: compact ? 4 : 24, l: 0, r: compact ? 0 : 44 };
  const all = S.pts.map(p => p[1]).concat(overlay ? S.over.map(p => p[1]) : []);
  const lo = Math.min(...all) - .4, hi = Math.max(...all) + .4;
  const X = x => pad.l + (w - pad.l - pad.r) * x / S.end, Y = v => pad.t + (h - pad.t - pad.b) * (1 - (v - lo) / (hi - lo));
  const path = arr => arr.map(([x, v], i) => `${i ? 'L' : 'M'}${X(x).toFixed(1)} ${Y(v).toFixed(1)}`).join('');
  const line = path(S.pts), area = `${line}L${X(S.end).toFixed(1)} ${h - pad.b}L${X(0)} ${h - pad.b}Z`;
  const id = 'g' + Math.round(rnd() * 1e6);
  let s = `<svg viewBox="0 0 ${w} ${h}" role="img" aria-label="AAPL reference price this week, from $225.28 to $227.41${overlay ? ', with the 24/7 trading price at $226.10' : ''}"><defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${color}" stop-opacity=".10"/><stop offset="1" stop-color="${color}" stop-opacity="0"/></linearGradient></defs>`;
  if (bands) s += S.closed.map(([a, b]) => `<rect x="${X(a).toFixed(1)}" y="${pad.t - 6}" width="${(X(b) - X(a)).toFixed(1)}" height="${h - pad.b - pad.t + 6}" fill="var(--color-bg-control)" opacity=".55"/>`).join('');
  if (!compact) {
    for (let v = Math.ceil(lo); v < hi; v++) s += `<line x1="0" x2="${w - pad.r + 4}" y1="${Y(v).toFixed(1)}" y2="${Y(v).toFixed(1)}" stroke="var(--color-border-divider)" stroke-width="1"/><text x="${w - pad.r + 10}" y="${(Y(v) + 4).toFixed(1)}" font-size="11" fill="var(--color-text-secondary)" font-family="var(--font-sans)">${v}</text>`;
    s += S.labels.map(([l, lx]) => `<text x="${X(lx).toFixed(1)}" y="${h - 6}" font-size="11" text-anchor="middle" fill="var(--color-text-secondary)" font-family="var(--font-sans)">${l}</text>`).join('');
  }
  s += `<path d="${area}" fill="url(#${id})"/><path d="${line}" fill="none" stroke="${color}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>`;
  if (overlay) s += `<path d="${path(S.over)}" fill="none" stroke="var(--color-text-secondary)" stroke-width="2" stroke-dasharray="0 5" stroke-linecap="round"/>`;
  const lx = X(S.end), ly = Y((overlay ? S.over : S.pts).at(-1)[1]);
  s += `<circle cx="${lx}" cy="${ly}" r="4.5" fill="${overlay ? 'var(--color-text-secondary)' : color}" stroke="var(--color-bg-page)" stroke-width="2"/>`;
  let tip = '';
  if (scrub != null) {
    const p = S.pts[scrub], x = X(p[0]), y = Y(p[1]);
    s += `<line x1="${x}" x2="${x}" y1="${pad.t - 6}" y2="${h - pad.b}" stroke="var(--color-text-secondary)" stroke-width="1"/><circle cx="${x}" cy="${y}" r="5" fill="${color}" stroke="var(--color-bg-page)" stroke-width="2"/>`;
    tip = `<div class="tip" style="left:${(x / w * 100).toFixed(1)}%;top:${((y - 12) / h * 100).toFixed(1)}%"><b>$${p[1].toFixed(2)}</b><br>Fri 4:00 PM ET · reference</div>`;
  }
  return `<div class="chart">${s}</svg>${tip}</div>`;
}
const spark = (sd, up) => { const a = walk(24, 1, sd), lo = Math.min(...a), hi = Math.max(...a), f = fit(a, a[0], a[0] + (up ? 1 : -1) * (hi - lo) * .6);
  const l2 = Math.min(...f), h2 = Math.max(...f); return `<svg class="spark" viewBox="0 0 56 24" aria-hidden="true"><path d="${f.map((v, i) => `${i ? 'L' : 'M'}${(i * 56 / 23).toFixed(1)} ${(2 + 20 * (1 - (v - l2) / (h2 - l2 || 1))).toFixed(1)}`).join('')}" fill="none" stroke="var(--color-text-secondary)" stroke-width="1.5" stroke-linejoin="round" stroke-linecap="round"/></svg>`; };

// QR art: decorative pattern with finder squares and the pouch mark. Real codes come from the app.
const qr = (sd = 3) => { seed = sd; const n = 25, c = 8; let r = '';
  const finder = (x, y) => `<rect x="${x * c}" y="${y * c}" width="${7 * c}" height="${7 * c}" rx="12" fill="#0A1015"/><rect x="${x * c + c}" y="${y * c + c}" width="${5 * c}" height="${5 * c}" rx="8" fill="#fff"/><rect x="${x * c + 2 * c}" y="${y * c + 2 * c}" width="${3 * c}" height="${3 * c}" rx="5" fill="#0A1015"/>`;
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const inF = (x < 8 && y < 8) || (x > 16 && y < 8) || (x < 8 && y > 16), mid = x > 8 && x < 16 && y > 8 && y < 16; if (!inF && !mid && rnd() > .52) r += `<rect x="${x * c + .5}" y="${y * c + .5}" width="${c - 1}" height="${c - 1}" rx="2.5" fill="#0A1015"/>`; }
  return `<svg class="qr-art" viewBox="0 0 ${n * c} ${n * c}" aria-label="QR code (sample)" role="img">${r}${finder(0, 0)}${finder(18, 0)}${finder(0, 18)}<g transform="translate(76 74) scale(.5)" color="#0A1015">${SYMBOL('').replace('class=""', 'width="96" height="96"')}</g></svg>`; };

// ---------- device frames
const SB = sky => `<div class="sb${sky ? ' on-sky-sb' : ''}${sky === 'hero' ? ' hero-sb' : ''}"><span>9:41</span><span class="r"><span class="sig"><i style="height:4px"></i><i style="height:6px"></i><i style="height:8px"></i><i style="height:11px"></i></span>${I('globe', 'regular', 'icon')}<span class="bat"><i></i></span></span></div>`;
const phone = (inner, { sky = false } = {}) => `<div class="dev dev-m">${capPhone(inner)}${SB(sky)}<i class="hi"></i></div>`;
const tablet = inner => `<div class="z-t"><div class="dev dev-t">${capTablet(inner)}${SB(false).replace('9:41', '9:41 AM')}</div></div>`;
const desktop = (url, inner) => `<div class="z-d"><div class="dev dev-d"><div class="chrome"><span class="dots"><i></i><i></i><i></i></span><span class="url">${I('lock')}<b>usepouch.xyz</b>${url}</span></div>${capDesk(inner)}</div></div>`;
const NAV = [['home', 'Home'], ['activity', 'Activity'], ['pay', 'Pay'], ['you', 'You']];
const tabbar = (on = 'home') => `<nav class="f-tabbar">${NAV.map(([k, l]) => `<a class="${k === on ? 'on' : ''}">${I(k, k === on ? 'fill' : 'regular')}${l}</a>`).join('')}</nav>`;
const rail = (on = 'home') => `<nav class="f-rail"><span class="logo">${SYMBOL('')}</span>${NAV.map(([k, l]) => `<a class="${k === on ? 'on' : ''}">${I(k, k === on ? 'fill' : 'regular')}${l}</a>`).join('')}</nav>`;
const side = (on = 'home') => `<nav class="f-side"><span class="logo">${WORDMARK}</span>${[...NAV, ['settings', 'Settings']].map(([k, l]) => `<a class="${k === on ? 'on' : ''}">${I(k, k === on ? 'fill' : 'regular')}${l}</a>`).join('')}
  <span class="me"><span class="avatar" data-c="5" style="width:32px;height:32px">A</span><span><b>@amara</b><br><small class="muted">0x41c…3e7A</small></span></span></nav>`;

// Home hero: the portfolio value this week, one smooth line on the sky, no axes (the number above is the read-out).
const heroLine = w => { const h = 64, a = fit(walk(60, 1.2, 21), 0, 4); const lo = Math.min(...a), hi = Math.max(...a);
  const pts = a.map((v, i) => [i * (w - 6) / 59, 4 + (h - 10) * (1 - (v - lo) / (hi - lo))]);
  const d = pts.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`).join(''), [lx, ly] = pts.at(-1);
  return `<svg viewBox="0 0 ${w} ${h}" style="display:block;width:100%;height:auto" role="img" aria-label="Total value this week, up $41.20"><path d="${d}L${lx} ${h}L0 ${h}Z" fill="var(--color-text-on-sky)" opacity=".08"/><path d="${d}" fill="none" stroke="var(--color-text-on-sky)" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/><circle cx="${lx}" cy="${ly}" r="4" fill="var(--color-text-on-sky)"/></svg>`; };

// ---------- shared blocks
const STOCKS = [['AAPL', 'Apple', '21.40', '4,866', '57', '+0.95%', 1, 4], ['NVDA', 'Nvidia', '18.00', '2,541', '60', '−0.82%', 0, 9], ['TSLA', 'Tesla', '3.00', '1,023', '11', '+0.31%', 1, 15]];
const holdings = ({ hl = null, title = 'Your stocks', period = 'this week' } = {}) => `<section class="card"><div class="card-head"><span>${title}</span><span>$8,431.28</span></div>
${STOCKS.map(([t, n, q, w, c, ch, up, sd]) => `<a class="row${hl === t ? ' hl' : ''}">${tk(t)}<span class="row-main"><b class="ticker">${t}</b><small>${q} shares</small></span>${spark(sd, up)}<span class="row-end">$${w}.${c}<small class="change ${up ? 'up' : 'down'}">${up ? '▲' : '▼'} ${ch}</small></span></a>`).join('')}</section>`;
const ACT = [['C', 3, 'Café Mila', 'Paid · from AAPL', '−$24.00', 'paid'], ['L', 6, 'Lucas', 'Received · into AAPL', '+0.2000 AAPL', 'recv'], ['B', 1, 'Bolt', 'Paid · from TSLA', '−$8.40', 'pending']];
const activity = (n = 3, title = 'Recent') => `<section class="card"><div class="card-head"><span>${title}</span><span>See all</span></div>
${ACT.slice(0, n).map(([l, c, nm, sub, amt, st]) => `<a class="row"><span class="avatar" data-c="${c}">${l}</span><span class="row-main"><b>${nm}</b><small>${sub}</small></span><span class="row-end">${amt}${st === 'paid' ? `<small class="chip chip-paid">${I('check')}Paid</small>` : st === 'pending' ? `<small class="chip">${I('pending')}Pending</small>` : '<small class="muted">Received</small>'}</span></a>`).join('')}</section>`;
const QUICK = [['pay', 'Pay'], ['send', 'Send'], ['receive', 'Receive'], ['buy', 'Buy']]; // Scan lives in the cap's top bar
const quick = (on = 'pay', list = QUICK) => `<div class="quick-row" style="--quick-n:${list.length}">${list.map(([k, l]) => `<button class="quick${k === on ? ' primary' : ''}"><span class="tile">${I(k, 'regular', 'icon-lg')}</span>${l}</button>`).join('')}</div>`;
const spendable = state => `<div class="spendable"><span class="muted">${I('wallet')} </span><span class="grow"><b>${state === 'closed' ? '$6,240' : '$8,431'}</b> spendable now${state === 'closed' ? '<br><small class="muted">Market closed: after-hours limits apply</small>' : ''}</span>${I('next', 'regular', 'icon muted')}</div>`;

// Home: the sky cap holds the market state, the balance, the week's line and the four main actions.
const capTop = state => `<div class="cap-top">${market(state, state === 'closed' ? 'Closed · prices from Fri 4:00 PM ET' : 'US market open')}<span class="hstack"><button class="btn btn-icon" aria-label="Scan a code">${I('scan')}</button><button class="btn btn-icon" aria-label="Notifications">${I('notifications')}</button></span></div>`;
const capBal = () => `<div class="cap-bal"><span class="cap-lbl">Total value</span>${$('$8,431', '28')}<div class="cap-sub"><span class="cap-delta">${I('gain')}$41.20 · 0.49% this week</span><span class="cap-lbl hstack" style="gap:6px">${flag('ng')}≈ ₦13,051,620</span></div></div>`;
const homePhone = (state = 'open', hl = null) => phone(`<div class="scr scr-pad"><header class="cap" data-state="${state}">${capTop(state)}${capBal()}<div class="cap-line">${heroLine(358)}</div>${quick('pay')}</header>
  <div class="body stack gap-2">${spendable(state)}${holdings({ hl })}</div>${tabbar()}</div>`, { sky: 'hero' });

// ---------- the board pieces
const shot = (dev, title, note, cap) => `<figure class="shot" style="--cap:${cap || 390}px"><div class="zoomer" tabindex="0" role="button" aria-label="Enlarge: ${title.replace(/<[^>]+>/g, '')}">${dev}</div><figcaption><b>${title}</b>${note}</figcaption></figure>`;
const flowSec = (n, id, title, story, mobile, tab, desk) => `<section class="flow-sec" id="${id}" style="--cap-sky:var(--sky-${CAPSKY[id] || 'day'})"><div class="flow-head"><span class="n">${n}</span><h2>${title}</h2><p>${story}</p></div>
<div class="size-label">Mobile · 390 × 844</div><div class="strip">${mobile.join('')}</div>
<div class="size-label">Tablet · 834 × 1194 (shown at 50%)</div><div class="strip">${tab.map(t => t.replace('<figure class="shot" style="--cap:390px">', '<figure class="shot" style="--cap:417px">')).join('')}</div>
<div class="size-label">Desktop · 1440 × 900 (shown at 50%)</div><div class="strip">${desk.map(t => t.replace('<figure class="shot" style="--cap:390px">', '<figure class="shot" style="--cap:720px">')).join('')}</div></section>`;

// =====================================================================================
// FLOW 1: Send shares to an address (Thursday, market open)
const sendAmount = phone(`<div class="scr scr-pad">${bar(close, 'Send')}
  <div class="body stack">
    <div class="between"><button class="pill-sel">${tk('AAPL', 'tk-sm')}From AAPL · 21.40 shares${I('expand')}</button>${market('open', 'Open')}</div>
    <div class="center stack gap-2" style="margin-top:6px"><div class="segmented" role="group" aria-label="Amount in"><button aria-pressed="false">Dollars</button><button aria-pressed="true">AAPL shares</button></div></div>
    <div class="amount-big"><span class="money">0.2<span class="caret"></span><span class="unit">AAPL</span></span><div class="muted small" style="margin-top:6px">≈ $45.48 · $227.41 per share</div></div>
    <div class="center"><button class="chip">Max 21.40</button></div>
    <div class="grow"></div>
    <div class="keypad">${['1', '2', '3', '4', '5', '6', '7', '8', '9', '.', '0'].map(k => `<button>${k}</button>`).join('')}<button aria-label="Delete">${I('backspace', 'regular', 'icon-lg')}</button></div>
  </div><div class="foot">${btn('Continue', 'btn-primary btn-lg btn-block')}</div></div>`);
const recipientCard = (pad = '') => `<div class="resolved" ${pad}><div class="hstack"><span class="avatar" data-c="7">K</span><span class="grow"><b>@kofi</b> <span class="chip" style="min-height:22px;margin-left:4px">Pouch</span><br><span class="addr"><b>0x7a3F</b>4e1b02c9d8a6f53b1e70<b>9C21</b></span></span></div>
  <div class="deliver">${I('info')}<span>@kofi receives <b>AAPL</b>, as they chose. You’re sending AAPL, so nothing is converted.</span></div>
  <div class="small muted hstack" style="gap:6px">${I('pending')}First time paying this address</div></div>`;
const sendTo = phone(`<div class="scr scr-pad">${bar(back, 'Send to')}
  <div class="body stack">
    <div class="input" style="border-color:var(--color-text-primary);box-shadow:0 0 0 1px var(--color-text-primary)">${I('search')}<input value="0x7a3F4e1b02c9d8a6f53b1e709C21" aria-label="Pouch name or address" style="font-family:var(--font-mono);font-size:14px"><button class="btn btn-icon" aria-label="Scan" style="min-height:36px;width:36px;background:none">${I('scan')}</button></div>
    ${recipientCard()}
    <p class="sec-title">Saved</p>
    <section class="card"><a class="row"><span class="avatar" data-c="2">M</span><span class="row-main"><b>Mum</b><small class="addr">0x93b1…E4a0</small></span>${I('next', 'regular', 'icon muted')}</a><a class="row"><span class="avatar" data-c="4">L</span><span class="row-main"><b>Landlord</b><small class="addr">0x1F0c…77d2</small></span>${I('next', 'regular', 'icon muted')}</a></section>
  </div><div class="foot">${btn('Continue', 'btn-primary btn-lg btn-block')}</div></div>`);
const sendPreviewBody = `<div class="center stack gap-2" style="padding:6px 0 4px"><span class="muted small">You send</span><span class="money" style="font-size:var(--text-amount-lg)">0.2000<span class="unit" style="font:400 .42em var(--font-sans);color:var(--color-text-secondary);margin-left:.25em">AAPL</span></span><span class="muted small">≈ $45.48</span></div>
  <section class="card"><div class="preview">
    <div class="line"><span>To</span><b><span class="avatar" data-c="7" style="width:24px;height:24px;font-size:11px">K</span>@kofi · 0x7a3F…9C21</b></div>
    <div class="line"><span>They receive</span><b>0.2000 AAPL</b></div>
    <div class="line"><span>Pouch fee (0.5%)</span><b>0.0010 AAPL · $0.23</b></div>
    <div class="line"><span>Network fee</span><b>under $0.01</b></div>
    <div class="line"><span>Note</span><b>Happy birthday!</b></div>
  </div></section>
  <div class="keep"><span>You keep</span><b>21.199 AAPL<small>$4,820.86</small></b></div>
  <div class="small muted hstack" style="gap:6px">${I('info')}Same stock in, same stock out: no price check needed.</div>`;
const sendPreview = phone(`<div class="scr scr-pad">${bar(back, 'Check and send')}<div class="body stack gap-3">${sendPreviewBody}</div>
  <div class="foot">${btn('Send 0.2000 AAPL', 'btn-primary btn-lg btn-block')}</div></div>`);
const passkeySheet = (title, lines, cta = 'Confirm with passkey') => `<div class="f-scrim"></div><div class="f-sheet"><i class="grab"></i>
  <div class="center stack gap-2"><span class="pk-disc">${I('passkey', 'regular', 'icon-lg')}</span><b style="font-size:1.125rem">${title}</b></div>
  <section class="card"><div class="kv" style="padding:10px 0">${lines.map(([k, v]) => `<span>${k}</span><b>${v}</b>`).join('')}</div></section>
  ${btn(cta, 'btn-primary btn-lg btn-block', 'passkey')}${btn('Cancel', 'btn-ghost btn-block')}</div>`;
const sendPasskey = phone(`<div class="scr scr-pad dim">${bar(back, 'Check and send')}<div class="body stack gap-3">${sendPreviewBody}</div></div>
  ${passkeySheet('Send 0.2000 AAPL to @kofi', [['They receive', '0.2000 AAPL'], ['Fees', '$0.23'], ['You keep', '21.199 AAPL']])}`);
const sendSending = phone(`<div class="scr scr-pad">${bar('<span class="sp"></span>', 'Sending')}<div class="body stack center" style="justify-content:center;gap:28px">
  <span class="money" style="font-size:var(--text-amount-lg)">0.2000<span class="unit" style="font:400 .42em var(--font-sans);color:var(--color-text-secondary);margin-left:.25em">AAPL</span></span>
  <div class="steps" style="text-align:left;width:100%;max-width:300px"><div class="step" data-state="done"><span class="dot">${I('check')}</span>Signed with your quantum-safe key</div><div class="step" data-state="now"><span class="dot"></span>Confirming on X Layer</div><div class="step"><span class="dot"></span>Sent to @kofi</div></div>
  <p class="small muted" style="max-width:30ch;margin:0">This takes a few seconds. We’ll never send it twice.</p></div></div>`);
const sendDone = phone(`<div class="scr scr-pad">${bar('<span class="sp"></span>', '', close)}<div class="body stack center" style="justify-content:center;gap:14px">
  <img src="../system/assets/spots/paid.svg" width="140" height="140" alt="">
  <h2 class="title">Sent</h2><p style="margin:0">0.2000 AAPL to <b>@kofi</b></p><span class="chip chip-paid">${I('check')}Confirmed · 3 s</span>
  <div class="keep" style="width:100%"><span>You keep</span><b>21.199 AAPL<small>$4,820.86</small></b></div></div>
  <div class="foot">${btn('Share receipt', 'btn-lg btn-block', 'share')}${btn('Done', 'btn-primary btn-lg btn-block')}</div></div>`);
const receipt = phone(`<div class="scr scr-pad">${bar(back, 'Receipt', `<button class="btn btn-icon" aria-label="Share">${I('share', 'regular', 'icon-lg')}</button>`)}<div class="body stack gap-3">
  <div class="center stack gap-2"><span class="avatar" data-c="7" style="width:56px;height:56px;font-size:22px">K</span><b>Sent to @kofi</b><span class="money" style="font-size:var(--text-amount-lg)">0.2000<span class="unit" style="font:400 .42em var(--font-sans);color:var(--color-text-secondary);margin-left:.25em">AAPL</span></span><span class="chip chip-paid">${I('check')}Sent</span></div>
  <section class="card"><div class="kv" style="padding:12px 0">${[['Date', 'Thu 10 Dec, 2:41 PM'], ['Value', '$45.48'], ['Reference price', '$227.41 · 2:41 PM ET'], ['Market', 'Open'], ['Pouch fee', '0.0010 AAPL'], ['Network fee', 'Paid by Pouch'], ['Note', 'Happy birthday!'], ['To', '0x7a3F…9C21']].map(([k, v]) => `<span>${k}</span><b>${v}</b>`).join('')}</div></section>
  <a class="btn btn-block">${I('external')}View on OKLink</a><p class="tiny muted center" style="margin:0">Shared receipts show amounts, date, note and link. Never your balance.</p></div></div>`);

// tablet + desktop
const homeTablet = (state = 'open', overlay = '') => tablet(`${rail()}<div class="scr with-rail scr-pad"><header class="cap" data-state="${state}">${capTop(state)}
  <div class="between" style="align-items:flex-end;gap:24px">${capBal()}${quick('pay').replace('style="', 'style="margin-top:0;')}</div><div class="cap-line">${heroLine(690)}</div></header>
  <div class="body stack gap-2">${spendable(state)}<div class="cols cols-even" style="gap:8px">${holdings()}${activity()}</div></div></div>${overlay}`);
const homeDesk = (state = 'open', overlay = '') => desktop('/home', `${side()}<div class="page with-side"><header class="cap" data-state="${state}"><div class="page-in">${capTop(state)}
  <div class="cols cols-2" style="align-items:end">${capBal().replace('class="cap-bal"', 'class="cap-bal" style="margin-top:0"')}${quick('pay').replace('style="', 'style="margin-top:0;justify-content:end;')}</div><div class="cap-line" style="margin-top:4px">${heroLine(1080)}</div></div></header>
  <div class="page-in" style="gap:8px"><div class="cols cols-2" style="gap:8px"><div class="stack gap-2">${spendable(state)}${holdings()}</div>${activity()}</div></div></div>${overlay}`);
const sendTabletA = homeTablet('open', `<div class="f-scrim"></div><div class="f-dialog" style="width:520px">${bar(close, 'Send')}
  <div class="between"><button class="pill-sel">${tk('AAPL', 'tk-sm')}From AAPL · 21.40 shares${I('expand')}</button><div class="segmented"><button aria-pressed="false">$</button><button aria-pressed="true">Shares</button></div></div>
  <div class="amount-big"><span class="money">0.2<span class="unit">AAPL</span></span><div class="muted small">≈ $45.48</div></div>
  <div class="field"><label>To</label><div class="input">${I('search')}<input value="0x7a3F4e1b02c9d8a6f53b1e709C21" style="font-family:var(--font-mono);font-size:14px"></div></div>${recipientCard()}
  ${btn('Continue', 'btn-primary btn-lg btn-block')}</div>`);
const sendTabletB = homeTablet('open', `<div class="f-scrim"></div><div class="f-dialog" style="width:520px">${bar(back, 'Check and send')}${sendPreviewBody}${btn('Send 0.2000 AAPL', 'btn-primary btn-lg btn-block')}</div>`);
const sendDeskA = desktop('/send', `${side('pay')}<div class="page with-side"><div class="page-in" style="max-width:1000px">
  <div class="crumb">Home ${I('next')} <b>Send</b></div><h1 class="title">Send</h1>
  <div class="cols cols-even" style="grid-template-columns:1fr 420px">
   <div class="panel">
    <div class="field"><label>From</label><button class="select" style="color:inherit;font:inherit">${tk('AAPL', 'tk-sm')}<span class="grow">AAPL · 21.40 shares · $4,866.57</span>${I('expand')}</button></div>
    <div class="field"><label>Amount</label><div class="input"><input value="0.2"><div class="segmented"><button aria-pressed="false">$</button><button aria-pressed="true">AAPL shares</button></div></div><span class="hint">≈ $45.48 · $227.41 per share · Max 21.40</span></div>
    <div class="field"><label>To</label><div class="input">${I('search')}<input value="0x7a3F4e1b02c9d8a6f53b1e709C21" style="font-family:var(--font-mono);font-size:14px"></div></div>${recipientCard()}
    <div class="field"><label>Note (optional)</label><div class="input"><input value="Happy birthday!"></div></div>
   </div>
   <div class="panel" style="background:var(--color-bg-sheet)"><div class="between"><h3>Preview</h3>${market('open', 'Open')}</div>${sendPreviewBody.replace('<section class="card">', '<section>')}${btn('Send 0.2000 AAPL', 'btn-primary btn-lg btn-block', 'passkey')}</div>
  </div></div></div>`);
const sendDeskB = homeDesk('open', `<div class="f-scrim"></div><div class="f-dialog">${bar('<span class="sp"></span>', '', close)}<div class="stack center gap-3"><img src="../system/assets/spots/paid.svg" width="120" height="120" alt=""><h2 class="title">Sent</h2><p style="margin:0">0.2000 AAPL to <b>@kofi</b></p><span class="chip chip-paid">${I('check')}Confirmed · 3 s</span></div>
  <div class="keep"><span>You keep</span><b>21.199 AAPL<small>$4,820.86</small></b></div><div class="hstack">${btn('Share receipt', 'grow', 'share')}${btn('Done', 'btn-primary grow')}</div></div>`);

const flow1 = flowSec(1, 'send', 'Send shares to an address',
  'Amara sends Kofi 0.2 AAPL as a birthday gift, on a Thursday afternoon with the market open. Amara pastes Kofi’s address; Pouch recognises it as a Pouch user who receives AAPL, so the shares go across as they are: no conversion, no price check, just the 0.5% fee.',
  [shot(homePhone('open'), '1 · Home', 'Send is one tap from Home. The sky shows the market is open.'),
   shot(sendAmount, '2 · Amount', 'Switch between dollars and shares; the unit always sits inside the number, and switching clears it.'),
   shot(sendTo, '3 · Recipient', 'A pasted address is checked and resolved. The first and last characters are bold to make look-alikes obvious. What they receive is their choice, shown read-only.'),
   shot(sendPreview, '4 · Preview', 'The spend preview: what goes, what they get, every fee, and what you keep.'),
   shot(sendPasskey, '5 · Confirm', 'One passkey confirmation signs the whole thing. The sheet repeats the three numbers that matter.'),
   shot(sendSending, '6 · Sending', 'Honest progress. "Sent" only appears once X Layer confirms.'),
   shot(sendDone, '7 · Sent', 'Success with the "You keep" line again, then share or done.'),
   shot(receipt, '8 · Receipt', 'Every leg, the reference price and its time, fees and the OKLink link. Shared receipts never show balances.')],
  [shot(sendTabletA, 'Amount and recipient in one dialog', 'On tablet the first two steps share a centered dialog over Home; the rail stays visible.'),
   shot(sendTabletB, 'Preview', 'Same preview content as mobile, in the dialog.')],
  [shot(sendDeskA, 'Send page: form beside a live preview', 'On desktop there are no steps: the form is on the left and the preview updates live on the right. The button signs with the passkey.'),
   shot(sendDeskB, 'Sent', 'A small success dialog over Home.')]);

// =====================================================================================
// FLOW 2: View a stock position (Saturday night, market closed)
const stockHead = `<div class="hstack">${tk('AAPL')}<span class="grow"><h1 class="title" style="font-size:1.5rem">AAPL</h1><small class="muted">Tracks Apple Inc. · Tier A</small></span></div>
  ${market('closed', 'Closed · price from Fri 4:00 PM ET')}
  <div><span class="money" style="font-size:var(--text-amount-lg)">$227<span class="cents">.41</span></span><div class="change up" style="margin-top:2px">▲ $2.13 (0.95%) this week</div></div>`;
const stockHeadCap = stockHead.replace('<div class="change up" style="margin-top:2px">▲ $2.13 (0.95%) this week</div>', `<span class="cap-delta" style="margin-top:8px">${I('gain')}$2.13 · 0.95% this week</span>`);
const ranges = (on = '1W') => `<div class="segmented" role="group" aria-label="Range" style="width:100%;justify-content:space-between">${['1D', '1W', '1M', '1Y', 'All'].map(r => `<button aria-pressed="${r === on}" style="flex:1">${r}</button>`).join('')}</div>`;
const position = `<section class="card card-pad"><div class="between" style="margin-bottom:10px"><h3 class="h3">Your position</h3><span class="muted small">57.7% of your total</span></div>
  <div class="kv" style="font-size:15px"><span>Shares</span><b>21.40 AAPL</b><span>Value</span><b>$4,866.57</b><span>This week</span><b class="change up">▲ +$45.58</b><span>Spend right now</span><b>Up to $3,200</b></div></section>`;
const stockActions = quick('pay', [['pay', 'Spend'], ['send', 'Send'], ['buy', 'Buy more'], ['sell', 'Sell'], ['swap', 'Swap']]);
const stockA = phone(`<div class="scr scr-pad"><header class="cap" data-state="closed">${bar(back, '', `<button class="btn btn-icon" aria-label="More">${I('more', 'regular', 'icon-lg')}</button>`)}<div class="stack gap-3" style="margin-top:6px">${stockHeadCap}</div></header><div class="body stack gap-3">
  ${chart({ w: 358, h: 190 })}${ranges()}<label class="between small"><span class="muted">Show 24/7 trading price</span><input type="checkbox" class="switch" role="switch"></label>${stockActions}</div>${tabbar()}</div>`);
const stockB = phone(`<div class="scr scr-pad"><header class="cap" data-state="closed">${bar(back, '', `<button class="btn btn-icon" aria-label="More">${I('more', 'regular', 'icon-lg')}</button>`)}<div class="stack gap-3" style="margin-top:6px">${stockHeadCap}</div></header><div class="body stack gap-3">
  ${chart({ w: 358, h: 190, overlay: true, scrub: S.friClose })}<div class="hstack" style="gap:16px"><span class="key"><i></i>Reference price</span><span class="key"><i class="dot"></i>24/7 trading price</span></div>${ranges()}<label class="between small"><span>Show 24/7 trading price</span><input type="checkbox" class="switch" role="switch" checked></label>
  <div class="banner small">${I('info')}<span>Over the weekend AAPL traded around <b>$226.10</b> (0.6% below Friday). Pouch prices after-hours payments with a limit, and asks you first.</span></div></div>${tabbar()}</div>`);
const KEY = '<div class="hstack" style="gap:16px"><span class="key"><i></i>Reference price</span><span class="key"><i class="dot"></i>24/7 trading price</span></div>';
const aaplActivity = `<section class="card"><div class="card-head"><span>AAPL activity</span><span>See all</span></div>
   <a class="row"><span class="avatar" data-c="6">L</span><span class="row-main"><b>Lucas</b><small>Received · Sat 6:10 PM</small></span><span class="row-end">+0.2000<small class="muted">AAPL</small></span></a>
   <a class="row"><span class="avatar" data-c="3">C</span><span class="row-main"><b>Café Mila</b><small>Paid · sold 0.1062</small></span><span class="row-end">−$24.00<small class="chip chip-paid">${I('check')}Paid</small></span></a>
   <a class="row"><span class="tk" style="background:var(--color-gain-subtle);color:var(--color-gain-text)">${I('coins')}</span><span class="row-main"><b>Dividend</b><small>14 Nov</small></span><span class="row-end">+0.04<small class="muted">AAPL</small></span></a></section>`;
const stockC = phone(`<div class="scr scr-pad">${bar(back, 'AAPL', `<button class="btn btn-icon" aria-label="More">${I('more', 'regular', 'icon-lg')}</button>`)}<div class="body stack gap-3">${position}
  <div class="banner">${I('coins')}<span><b>Dividends grow your shares.</b> Your 21.36 AAPL became 21.40 AAPL on 14 Nov (after 30% US withholding and the issuer’s 5% fee).</span></div>
  ${aaplActivity}
  <section class="card card-pad small"><b>About this token</b><p class="muted" style="margin:6px 0 0">AAPL in Pouch is AAPLx, a token issued by Backed Assets (JE) Limited that tracks one Apple share. It isn’t the share itself, and only customers the issuer has verified can redeem it.</p></section></div>${tabbar()}</div>`);
const stockTablet = tablet(`${rail()}<div class="scr with-rail scr-pad"><header class="cap" data-state="closed">${bar(back, '', `<button class="btn btn-icon" aria-label="More">${I('more', 'regular', 'icon-lg')}</button>`)}
  <div class="between" style="align-items:flex-end;margin-top:6px"><div class="stack gap-3">${stockHeadCap.replace(/<div><span class="money"[\s\S]*$/, '')}</div><div style="text-align:right">${stockHeadCap.match(/<div><span class="money"[\s\S]*$/)[0]}</div></div></header><div class="body stack gap-4">
  <div class="hstack" style="justify-content:flex-end">${KEY}</div>
  ${chart({ w: 700, h: 300, overlay: true })}
  <div class="between">${ranges().replace('width:100%', 'width:360px')}<label class="hstack small">Show 24/7 trading price<input type="checkbox" class="switch" role="switch" checked></label></div>
  <div class="cols cols-even">${position}<section class="card card-pad stack gap-3"><h3 class="h3">Use AAPL</h3>${stockActions.replace('style="--quick-n:5"', 'style="--quick-n:5;grid-template-columns:repeat(5,minmax(0,1fr))"')}</section></div>
  <div class="cols cols-even">${aaplActivity}<section class="card card-pad small"><b>About this token</b><p class="muted">AAPL in Pouch is AAPLx, a token issued by Backed Assets (JE) Limited that tracks one Apple share. Dividends arrive as extra shares.</p><div class="banner">${I('coins')}<span>21.36 → 21.40 AAPL on 14 Nov (dividend).</span></div></section></div></div></div>`);
const stockDesk = desktop('/stocks/aapl', `${side()}<div class="page with-side"><header class="cap" data-state="closed"><div class="page-in">
  <div class="crumb">Home ${I('next')} <b>AAPL</b></div>
  <div class="between" style="align-items:flex-end"><div class="stack gap-3">${stockHeadCap.replace(/<div><span class="money"[\s\S]*$/, '')}</div><div style="text-align:right">${stockHeadCap.match(/<div><span class="money"[\s\S]*$/)[0]}</div></div></div></header><div class="page-in">
  <div class="cols cols-2"><div class="panel" style="gap:14px">${KEY}
    ${chart({ w: 640, h: 260, overlay: true, scrub: S.friClose })}<div class="between">${ranges().replace('width:100%', 'width:340px')}<label class="hstack small">Show 24/7 trading price<input type="checkbox" class="switch" role="switch" checked></label></div></div>
  <div class="stack gap-3">${position}<div class="panel"><h3>Use AAPL</h3><div class="stack gap-2">${btn('Spend from AAPL', 'btn-primary btn-block', 'pay')}<div class="hstack">${btn('Send', 'grow', 'send')}${btn('Buy more', 'grow', 'buy')}</div><div class="hstack">${btn('Sell', 'grow', 'sell')}${btn('Swap', 'grow', 'swap')}</div></div></div></div></div>
  <div class="cols cols-2">${aaplActivity}<div class="panel small"><h3>About this token</h3><p class="muted" style="margin:0">AAPLx is a token issued by Backed Assets (JE) Limited that tracks one Apple share. Dividends arrive as extra shares; only customers the issuer has verified can redeem it.</p></div></div></div></div>`);
const flow2 = flowSec(2, 'stock', 'View a stock position',
  'Saturday night in Lagos. Amara opens AAPL from Home. The market is closed, so the reference price is frozen at Friday’s close and the chart shades closed periods; the 24/7 trading price shows how it moved over the weekend.',
  [shot(homePhone('closed', 'AAPL'), '1 · Home', 'Night sky: market closed. Spendable now drops to the after-hours limit. AAPL is tapped.'),
   shot(stockA, '2 · Stock detail', 'Price, change for the range, and one simple line. Shaded bands are closed periods. Actions sit under the chart.'),
   shot(stockB, '3 · Read a point + 24/7 price', 'Tap and hold reads any point. The 24/7 switch adds a dotted trading-price line with a legend, so identity is never color alone.'),
   shot(stockC, '4 · Your position', 'Shares, value, share of total, how much can be spent instantly, the dividend story in plain words, and this stock’s activity.')],
  [shot(stockTablet, 'Stock detail, two columns', 'Chart on the left, position and actions on the right; activity and the token explainer below.')],
  [shot(stockDesk, 'Stock detail', 'A large chart with the reading tooltip, the position and every action in the right column.')]);

// =====================================================================================
// FLOW 3: Pay a shop by scanning (Saturday night, closed, after-hours consent)
const camQR = `<div class="scan-frame"><i class="corner c1"></i><i class="corner c2"></i><i class="corner c3"></i><i class="corner c4"></i><div class="qrp">${qr(5)}</div></div>`;
const scan = phone(`<div class="camera"></div>${camQR}<div class="cam-ui scr-pad">${bar(close.replace('btn btn-icon', 'btn btn-icon solid'), 'Scan', `<button class="btn btn-icon solid" aria-label="Torch">${I('torch', 'regular', 'icon-lg')}</button>`)}
  <div class="grow"></div><p class="center" style="margin:0 0 18px;padding:0 40px">Point at a Pouch request or an X Layer address</p>
  <div class="foot" style="flex-direction:row;justify-content:center"><button class="btn glass">${I('paste')}Paste a link</button><button class="btn glass">${I('photo')}From photos</button></div></div>`, { sky: true });
const payHeader = `<div class="hstack"><span class="avatar" data-c="3" style="border-radius:14px">C</span><span class="grow"><b>Café Mila</b><br><small class="muted">Request · Order #418 · verified</small></span></div>
  <div class="center"><span class="money" style="font-size:var(--text-amount-lg)">$24<span class="cents">.00</span></span><div class="muted small">≈ ₦37,152 · They’ll receive cash (their request)</div></div>`;
const payLines = (changed = false) => `<section class="card"><div class="preview">
  <div class="line"><span>Pay from</span><b>${tk('AAPL', 'tk-sm')}AAPL <span class="muted" style="font-weight:400">Change</span></b></div>
  <div class="line${changed ? ' changed' : ''}"><span>Sell</span><b>${changed ? '0.1066' : '0.1062'} AAPL</b></div>
  <div class="line${changed ? ' changed' : ''}"><span>Price</span><b>$${changed ? '225.71' : '226.10'} · ${changed ? '0.75' : '0.58'}% below Fri</b></div>
  <div class="line"><span>Fees</span><b>$0.12</b></div>
  <div class="line"><span>Price held for</span><b class="timer"><span class="ring" style="--p:${changed ? 1 : .4}"></span>0:${changed ? '30' : '12'}</b></div></div></section>
  <div class="keep"><span>You keep</span><b>${changed ? '21.293' : '21.294'} AAPL<small>$4,842.36</small></b></div>`;
const consent = (on = false, warn = true) => `${warn ? `<div class="banner banner-warning">${I('warning')}<span><b>Market closed.</b> You’re selling at the weekend trading price, $1.31 below Friday’s close.</span></div>` : ''}
  <label class="consent"><input type="checkbox"${on ? ' checked' : ''}><span><b>I accept after-hours pricing</b><small>This payment uses up to 0.1066 AAPL.</small></span></label>`;
const payA = phone(`<div class="scr scr-pad"><header class="cap">${bar(close, 'Pay', market('closed', 'Closed'))}<div class="stack gap-3" style="margin-top:4px">${payHeader}</div></header><div class="body stack gap-2">${payLines()}${consent(false)}</div>
  <div class="foot">${btn('Pay $24.00', 'btn-primary btn-lg btn-block" disabled data-x="')}<p class="tiny muted center" style="margin:0">Tick the box above to pay after hours.</p></div></div>`);
const payB = phone(`<div class="scr scr-pad"><header class="cap">${bar(close, 'Pay', market('closed', 'Closed'))}<div class="stack gap-3" style="margin-top:4px">${payHeader}</div></header><div class="body stack gap-3"><div class="banner" role="status">${I('refresh')}<span><b>Prices moved.</b> Check the new lines and confirm again.</span></div>${payLines(true)}${consent(true, false)}</div>
  <div class="foot">${btn('Pay $24.00', 'btn-primary btn-lg btn-block')}</div></div>`);
const payC = phone(`<div class="scr scr-pad dim"><header class="cap">${bar(close, 'Pay', market('closed', 'Closed'))}<div class="stack gap-3" style="margin-top:4px">${payHeader}</div></header><div class="body stack gap-3">${payLines(true)}</div></div>
  ${passkeySheet('Pay Café Mila $24.00', [['They receive', '$24.00 cash'], ['You sell', 'up to 0.1066 AAPL'], ['After hours', 'Accepted']])}`);
const payD = phone(`<div class="scr scr-pad">${bar('<span class="sp"></span>', '', close)}<div class="body stack center" style="justify-content:center;gap:14px">
  <img src="../system/assets/spots/paid.svg" width="140" height="140" alt=""><h2 class="title">Paid</h2>${$('$24', '00', 'money-lg')}<p style="margin:0">to <b>Café Mila</b> · Order #418</p>
  <span class="chip chip-paid">${I('check')}Confirmed · 2 s</span><div class="keep" style="width:100%"><span>You keep</span><b>21.293 AAPL<small>$4,842.36</small></b></div></div>
  <div class="foot">${btn('Receipt', 'btn-lg btn-block', 'request')}${btn('Done', 'btn-primary btn-lg btn-block')}</div></div>`);
const payE = phone(`<div class="scr scr-pad"><header class="cap">${bar(close, 'Pay', market('closed', 'Closed'))}<div class="stack gap-3" style="margin-top:4px">${payHeader.replace('$24<span class="cents">.00</span>', '$900<span class="cents">.00</span>').replace('₦37,152', '₦1,393,200')}</div></header><div class="body stack gap-3">
  <div class="banner banner-warning">${I('warning')}<span><b>There isn’t enough AAPL trading right now to sell $900 at a fair price.</b></span></div>
  <p class="sec-title">You can</p><section class="card">
   <a class="row"><span class="tk">${I('swap')}</span><span class="row-main"><b>Split across AAPL and NVDA</b><small>Uses 2.01 AAPL + 3.38 NVDA</small></span>${I('next', 'regular', 'icon muted')}</a>
   <a class="row"><span class="tk">${I('pay')}</span><span class="row-main"><b>Pay $400 now</b><small>Ask Café Mila for the rest later</small></span>${I('next', 'regular', 'icon muted')}</a>
   <a class="row"><span class="tk">${I('market-pre')}</span><span class="row-main"><b>Wait for Monday</b><small>Opens Mon 2:30 PM, Lagos time</small></span>${I('next', 'regular', 'icon muted')}</a></section></div></div>`);
const payTabletA = tablet(`${rail('pay')}<div class="scr with-rail scr-pad"><div class="camera"></div><div class="scan-frame" style="top:40%;width:320px;height:320px"><i class="corner c1"></i><i class="corner c2"></i><i class="corner c3"></i><i class="corner c4"></i><div class="qrp">${qr(5)}</div></div>
  <div class="cam-ui">${bar(close.replace('btn btn-icon', 'btn btn-icon solid'), 'Scan', '<span class="sp"></span>')}<div class="grow"></div><div class="foot" style="flex-direction:row;justify-content:center"><button class="btn glass">${I('paste')}Paste a link</button></div></div></div>`);
const payTabletB = homeTablet('closed', `<div class="f-scrim"></div><div class="f-dialog" style="width:520px">${bar(close, 'Pay', market('closed', 'Closed'))}${payHeader}${payLines(false)}${consent(true)}${btn('Pay $24.00', 'btn-primary btn-lg btn-block', 'passkey')}</div>`);
const payDeskA = desktop('/pay/8hX2kq', `${side('pay')}<div class="page with-side"><div class="page-in" style="max-width:980px"><div class="crumb">Pay ${I('next')} <b>Request from Café Mila</b></div>
  <div class="cols" style="grid-template-columns:1fr 440px"><div class="panel">${payHeader}<div class="kv"><span>Request</span><b>Order #418</b><span>Expires</span><b>in 12 minutes</b><span>Signed by</span><b class="addr" style="color:inherit">0x5b2E…A01c</b></div>
  <div class="banner">${I('safe')}<span>This request is signed by the shop’s wallet and hasn’t been paid yet.</span></div></div>
  <div class="panel" style="background:var(--color-bg-sheet)"><div class="between"><h3>Preview</h3>${market('closed', 'Closed')}</div>${payLines(false).replace('<section class="card">', '<section>')}${consent(true)}${btn('Pay $24.00', 'btn-primary btn-lg btn-block', 'passkey')}</div></div></div></div>`);
const payDeskB = desktop('/pay/8hX2kq', `${side('pay')}<div class="page with-side"><header class="cap" data-state="closed"><div class="page-in"><div class="crumb">Pay ${I('next')} <b>Request from Café Mila</b></div><h1 class="title">Paid</h1></div></header><div class="page-in" style="max-width:560px;align-items:center;text-align:center;padding-top:12px">
  <img src="../system/assets/spots/paid.svg" width="150" height="150" alt="">${$('$24', '00', 'money-lg')}<p style="margin:0">to <b>Café Mila</b> · Order #418 · the shop has been told</p>
  <div class="keep" style="width:100%"><span>You keep</span><b>21.293 AAPL<small>$4,842.36</small></b></div><div class="hstack" style="width:100%">${btn('Receipt', 'grow', 'request')}${btn('Back to Home', 'btn-primary grow')}</div></div></div>`);
const flow3 = flowSec(3, 'pay', 'Pay a shop after hours',
  'The “stranded on a Saturday night” story. Amara has no cash, only stocks. Amara scans Café Mila’s QR at the counter. The market is closed, so Pouch asks Amara to accept after-hours pricing before anything is signed, and refreshes the quote every 30 seconds.',
  [shot(scan, '1 · Scan', 'Full-bleed camera with a calm frame. Paste and photos are fallbacks; codes for other networks are refused.'),
   shot(payA, '2 · Preview, consent needed', 'The shop decides what it receives (cash). Pouch suggests AAPL; "Change" picks other sources. Pay stays disabled until after-hours pricing is accepted. Consent is never pre-ticked.'),
   shot(payB, '3 · Prices moved', 'The 30-second quote refreshed and moved more than 0.5%: changed lines flash and Amara confirms again.'),
   shot(payC, '4 · Confirm', 'Passkey sheet restates what they get, the most Amara sells, and that after-hours pricing is accepted.'),
   shot(payD, '5 · Paid', '"Paid" only after X Layer confirms. The receipt is one tap away.'),
   shot(payE, 'Edge · Not enough liquidity', 'Every error offers a way forward: split sources, pay part now, or wait for the open, with the local time.')],
  [shot(payTabletA, 'Scan', 'Tablets have cameras too: same scan screen, larger frame, and the rail stays in place.'), shot(payTabletB, 'Preview with consent', 'The preview in a dialog over Home, consent accepted, passkey button ready.')],
  [shot(payDeskA, 'Pay a request from a link', 'Desktops rarely scan, so a request opens from its link: details on the left, the live preview and consent on the right.'), shot(payDeskB, 'Paid', 'Full-page success that confirms the shop has been notified.')]);

// =====================================================================================
// FLOW 4: Get paid into a stock: Receive and Request (Monday morning, pre-market)
const receive = phone(`<div class="scr scr-pad">${bar(close, 'Receive')}<div class="body stack gap-4 center">
  <div class="segmented" style="margin:0 auto"><button aria-pressed="true">Receive</button><button aria-pressed="false">Request</button></div>
  <div class="qr-card">${qr(9)}</div><div class="stack gap-2 center"><b style="font-size:1.25rem">@chidi</b><span class="addr"><b>0x41c9</b>a07e2b55f0d13c68e1<b>3e7A</b></span></div>
  <div class="hstack" style="justify-content:center">${btn('Copy', '', 'copy')}${btn('Share', '', 'share')}</div>
  <div class="banner banner-warning small" style="text-align:left">${I('warning')}<span>Send USDG, USDC, USDT0 or xStocks, <b>on X Layer only</b>. Other tokens won’t appear in Pouch, and other networks may be lost.</span></div>
  <div class="spendable" style="width:100%"><span class="grow" style="text-align:left">When I get paid, I receive<br><b>Cash</b></span>${I('next', 'regular', 'icon muted')}</div></div></div>`);
const reqForm = phone(`<div class="scr scr-pad">${bar(close, 'Request')}<div class="body stack gap-3">
  <div class="center"><div class="segmented"><button aria-pressed="true">Fixed amount</button><button aria-pressed="false">Open amount</button></div></div>
  <div class="amount-big"><span class="money">$350<span class="caret"></span></span><div class="muted small">≈ ₦541,800</div></div>
  <div class="field"><label>Note</label><div class="input"><input value="MacBook Air, 13 inch"></div></div>
  <div class="field"><label>I want to receive</label><button class="select" style="color:inherit;font:inherit">${tk('NVDA', 'tk-sm')}<span class="grow" style="text-align:left">NVDA</span>${I('expand')}</button><span class="hint">Just for this request. Your default is Cash.</span></div>
  <label class="between small" style="padding:4px 2px"><span>When markets are closed, I also accept the stock they pay with</span><input type="checkbox" class="switch" role="switch"></label>
  <div class="kv" style="padding:4px 2px"><span>Can be paid</span><b>Once</b><span>Expires</span><b>In 7 days</b></div></div>
  <div class="foot">${btn('Create request', 'btn-primary btn-lg btn-block', 'passkey')}</div></div>`);
const reqReady = phone(`<div class="scr scr-pad">${bar(close, 'Request ready')}<div class="body stack gap-3 center">
  <div class="qr-card" style="width:210px">${qr(13)}</div>${$('$350', '00', 'money-lg')}<p style="margin:0" class="small">MacBook Air, 13 inch · you receive <b>about 2.479 NVDA</b></p>
  <div class="input" style="width:100%">${I('link')}<input value="usepouch.xyz/pay/r_8hX2kq" style="font-family:var(--font-mono);font-size:13px"><button class="btn" style="min-height:34px">Copy</button></div>
  <div class="hstack" style="width:100%">${btn('Share link', 'grow', 'share')}${btn('Done', 'btn-primary grow')}</div>
  <p class="tiny muted" style="margin:0">Anyone can pay it, with Pouch or any wallet on X Layer. Expires Mon 21 Dec.</p></div></div>`);
const reqList = `<section class="card"><div class="card-head"><span>My requests</span><span>See all</span></div>
   <a class="row">${tk('NVDA')}<span class="row-main"><b>MacBook Air, 13 inch</b><small>Paid by Tunde · 9:12 AM</small></span><span class="row-end">$350.00<small class="chip chip-paid">${I('check')}Paid</small></span></a>
   <a class="row"><span class="tk">$</span><span class="row-main"><b>Dinner split</b><small>Open · expires Fri</small></span><span class="row-end">$30.00<small class="chip">${I('pending')}Open</small></span></a>
   <a class="row"><span class="tk">$</span><span class="row-main"><b>Tips jar</b><small>Reusable · 4 payments</small></span><span class="row-end">Open amount<small class="muted">$46.50 so far</small></span></a>
   <a class="row"><span class="tk">$</span><span class="row-main"><b>Design invoice #26</b><small>Expired 2 Dec</small></span><span class="row-end">$120.00<small class="muted">Expired</small></span></a></section>`;
const reqPaid = phone(`<div class="scr scr-pad">${bar(back, 'My requests')}<div class="f-toast" style="top:auto;bottom:40px;width:92%"><span class="toast" style="width:100%">${I('check')}<span class="grow">Tunde paid your $350 request · +2.479 NVDA</span></span></div><div class="body stack gap-3">
  <div class="segmented"><button aria-pressed="true">All</button><button aria-pressed="false">Open</button><button aria-pressed="false">Paid</button></div>
  ${reqList.replace('<div class="card-head"><span>My requests</span><span>See all</span></div>', '')}
  <div class="small muted center">${I('market-pre')} Pre-market: NVDA was bought at the 9:12 AM reference price.</div></div></div>`);
const reqTablet = tablet(`${rail('home')}<div class="scr with-rail scr-pad"><div class="body stack gap-4" style="padding-top:12px">${bar(close, 'Request money')}
  <div class="cols cols-even"><div class="stack gap-3"><div class="segmented"><button aria-pressed="true">Fixed amount</button><button aria-pressed="false">Open amount</button></div>
   <div class="field"><label>Amount</label><div class="input"><span class="unit">$</span><input value="350.00"><span class="unit">USD</span></div></div>
   <div class="field"><label>Note</label><div class="input"><input value="MacBook Air, 13 inch"></div></div>
   <div class="field"><label>I want to receive</label><button class="select" style="color:inherit;font:inherit">${tk('NVDA', 'tk-sm')}<span class="grow" style="text-align:left">NVDA</span>${I('expand')}</button></div>
   <label class="between small"><span>When markets are closed, I also accept the stock they pay with</span><input type="checkbox" class="switch" role="switch"></label>
   <div class="kv"><span>Can be paid</span><b>Once</b><span>Expires</span><b>In 7 days</b></div>${btn('Create request', 'btn-primary btn-lg btn-block', 'passkey')}</div>
  <div class="panel center" style="background:var(--color-bg-sheet)"><span class="muted small">Live preview</span><div class="qr-card" style="width:220px;opacity:.35">${qr(13)}</div>${$('$350', '00', 'money-lg')}<p class="small" style="margin:0">You receive about <b>2.479 NVDA</b> at the price when they pay.</p></div></div>${reqList}</div></div>`);
const reqDesk = desktop('/requests', `${side('home')}<div class="page with-side"><div class="page-in"><div class="between"><h1 class="title">Requests</h1>${btn('New request', 'btn-primary', 'add')}</div>
  <div class="cols cols-2"><div class="panel" style="padding:8px 8px"><table class="tbl"><thead><tr><th>Request</th><th>Receive as</th><th>Status</th><th class="r">Amount</th></tr></thead><tbody>
   <tr><td><b>MacBook Air, 13 inch</b><br><small class="muted">Paid by Tunde · Mon 9:12 AM</small></td><td><span class="hstack" style="gap:8px">${tk('NVDA', 'tk-sm')}NVDA</span></td><td><span class="chip chip-paid">${I('check')}Paid</span></td><td class="r"><b>$350.00</b><br><small class="change up">+2.479 NVDA</small></td></tr>
   <tr><td><b>Dinner split</b><br><small class="muted">Expires Fri</small></td><td>Cash</td><td><span class="chip">${I('pending')}Open</span></td><td class="r"><b>$30.00</b></td></tr>
   <tr><td><b>Tips jar</b><br><small class="muted">Reusable · 4 payments</small></td><td>Cash</td><td><span class="chip">${I('pending')}Open</span></td><td class="r"><b>$46.50</b></td></tr>
   <tr><td><b>Design invoice #26</b><br><small class="muted">2 Dec</small></td><td>TSLA</td><td><span class="chip">Expired</span></td><td class="r"><b>$120.00</b></td></tr></tbody></table></div>
  <div class="panel center"><span class="muted small">Your receive code</span><div class="qr-card" style="width:200px">${qr(9)}</div><b>@chidi</b><span class="addr">0x41c9…3e7A</span><div class="hstack">${btn('Copy', '', 'copy')}${btn('Share', '', 'share')}</div><div class="spendable" style="width:100%;background:var(--color-bg-control)"><span class="grow" style="text-align:left">When I get paid, I receive <b>Cash</b></span>${I('next')}</div></div></div></div></div>`);
const flow4 = flowSec(4, 'request', 'Get paid straight into a stock',
  'Chidi sells a laptop for $350 on Monday morning and wants the money to stay invested. Chidi shows a receive code, then makes a request that pays out in NVDA whatever the buyer holds.',
  [shot(receive, '1 · Receive', 'Name, address and QR, with the X Layer-only warning. Chidi’s default ("When I get paid, I receive Cash") is right there.'),
   shot(reqForm, '2 · Request', 'Fixed or open amount, a note, and what to receive, changed to NVDA just for this request. The wallet signs it.'),
   shot(reqReady, '3 · Share', 'QR for in person, a link for chat. The link works for people without Pouch.'),
   shot(reqPaid, '4 · Paid', 'A toast when it’s paid, and My requests with every status: Paid, Open, reusable, Expired.')],
  [shot(reqTablet, 'Request with live preview', 'Form on the left, the request card updating on the right.')],
  [shot(reqDesk, 'Requests', 'All requests in a table with status and what they pay out as; the receive code stays on the right.')]);

// =====================================================================================
// FLOW 5: Get started (onboarding, create an account)
const welcome = phone(`<div class="welcome-sky grain"></div><div class="scr scr-pad" style="z-index:1"><div class="body stack center" style="justify-content:center;gap:18px;padding-top:120px">
  ${LIT}<span style="color:var(--color-text-on-sky);width:120px">${WORDMARK}</span></div>
  <div class="foot" style="gap:12px"><h1 class="title center" style="font-size:2.25rem;font-weight:300;margin-bottom:6px">Your stocks, spendable.</h1>
  ${btn('Create an account', 'btn-primary btn-lg btn-block')}${btn('Open my account', 'btn-lg btn-block')}<p class="tiny muted center" style="margin:6px 0 0">Not available to US persons.</p></div></div>`, { sky: true });
const create = phone(`<div class="scr scr-pad">${bar(back, '')}<div class="body stack gap-4"><div class="stepper"><i class="on"></i><i></i><i></i><i></i></div>
  <h1 class="title">Create your account</h1><p class="muted" style="margin:0">Your account only accepts a quantum-safe signature. The key is made on this phone and unlocked by your passkey.</p>
  <div class="grow"></div><div class="center"><span class="pk-disc" style="width:96px;height:96px">${I('passkey', 'regular', 'icon-lg')}</span></div><div class="grow"></div></div>
  <div class="foot">${btn('Create with passkey', 'btn-primary btn-lg btn-block', 'passkey')}${btn('Use a password instead', 'btn-lg btn-block', 'key')}<p class="tiny muted center" style="margin:4px 0 0">Pouch never asks for another wallet’s recovery phrase or private key.</p></div></div>`);
const discl = phone(`<div class="scr scr-pad">${bar(back, '')}<div class="body stack gap-3"><div class="stepper"><i class="on"></i><i class="on"></i><i class="on"></i><i></i></div>
  <h1 class="title">A few things first</h1>
  <div class="field"><label>Country you live in</label><button class="select" style="color:inherit;font:inherit">${flag('ng')}<span class="grow" style="text-align:left">Nigeria</span>${I('expand')}</button></div>
  <label class="consent" style="padding:12px 14px"><input type="checkbox" checked><span><b>I’m 18 or older</b></span></label>
  ${[['coins', 'A stock token tracks a real share. It’s issued by Backed Assets (JE) Limited, and it isn’t the share itself.'], ['globe', 'Pouch isn’t available to US persons, or in the UK, Canada, Australia or sanctioned countries.'], ['lock', 'Only customers the issuer has verified can redeem tokens.'], ['info', 'Selling may be taxable where you live.']].map(([i, t]) => `<div class="disc-card">${I(i)}<span>${t}</span></div>`).join('')}</div>
  <div class="foot">${btn('I understand', 'btn-primary btn-lg btn-block')}</div></div>`);
const pname = phone(`<div class="scr scr-pad">${bar(back, '', '<button class="btn btn-ghost">Skip</button>')}<div class="body stack gap-3"><div class="stepper"><i class="on"></i><i class="on"></i><i class="on"></i><i class="on"></i></div>
  <h1 class="title">Pick a Pouch name</h1><p class="muted" style="margin:0">People can pay <b style="color:var(--color-text-primary)">@amara</b> instead of a long address. You can change it later.</p>
  <div class="input" style="border-color:var(--color-text-primary);box-shadow:0 0 0 1px var(--color-text-primary)"><span class="unit">@</span><input value="amara"><span class="ok-line">${I('check')}</span></div><span class="ok-line">${I('check')}amara is available</span>
  <div class="resolved"><div class="hstack"><span class="avatar" data-c="7">A</span><span class="grow"><b>@amara</b><br><span class="addr">0x7a3F…9C21</span></span></div><span class="small muted">Your account signs the name, so nobody can point it at a different address.</span></div>
  <p class="sec-title">Avatar colour</p><div class="hstack" style="gap:10px">${[1, 2, 3, 4, 5, 6, 7, 8].map(c => `<span class="avatar" data-c="${c}" style="width:32px;height:32px;${c === 7 ? 'box-shadow:0 0 0 2px var(--color-bg-page),0 0 0 4px var(--color-text-primary)' : ''}"></span>`).join('')}</div></div>
  <div class="foot">${btn('Continue', 'btn-primary btn-lg btn-block')}</div></div>`);
const recovery = phone(`<div class="scr scr-pad">${bar(back, '')}<div class="body stack gap-3"><div class="stepper"><i class="on"></i><i class="on"></i><i></i><i></i></div>
  <img src="../system/assets/spots/safe.svg" width="120" height="120" alt="" style="margin:8px auto 0">
  <h1 class="title">Keep your recovery code</h1><p class="muted" style="margin:0">If you lose your passkey, this code can replace your key after a 3-day wait. Pouch doesn’t have a copy and can’t show it again.</p>
  <section class="card card-pad stack gap-2"><span class="addr" style="font-size:15px;line-height:1.7;word-spacing:.35em;word-break:normal;overflow-wrap:normal">SAMP LEON LY00 0000 0000 0000 0000 0000 0000 0000 0000 0000</span></section>
  ${btn('Copy code and account', 'btn-block', 'copy')}
  <label class="consent" style="padding:12px 14px"><input type="checkbox" checked><span><b>I’ve saved both somewhere private</b></span></label></div>
  <div class="foot">${btn('Continue', 'btn-primary btn-lg btn-block')}</div></div>`);
const ready = phone(`<div class="scr scr-pad">
  <header class="cap" data-state="open">${capTop('open')}<div class="cap-bal"><span class="cap-lbl">Total value</span>${$('$0', '00')}<div class="cap-sub"><span class="cap-lbl">Welcome, @amara</span></div></div></header>
  <div class="body stack gap-3"><div class="empty" style="padding-top:8px"><img src="../system/assets/spots/no-stocks.svg" alt=""><b style="font-size:1.125rem">Add money to get started</b><p>Send dollars or xStocks on X Layer to your address, then buy your first stock.</p>
  ${btn('Add money', 'btn-primary btn-lg', 'add')}${btn('Bring stocks from another wallet', 'btn-ghost')}</div></div>${tabbar()}</div>`, { sky: 'hero' });
const obTablet = tablet(`<div class="welcome-sky grain"></div><div class="scr scr-pad" style="z-index:1;align-items:center"><div class="stack center" style="flex:1;justify-content:center;gap:22px;color:var(--color-text-on-sky)">${LIT.replace('class="lit-mark"', 'class="lit-mark" style="width:132px;height:132px"')}<span style="width:150px">${WORDMARK}</span></div>
  <div class="stack gap-3" style="width:440px;padding-bottom:72px"><h1 class="title center" style="font-size:2.75rem;font-weight:300;margin:0">Your stocks, spendable.</h1><p class="muted center" style="margin:0 0 12px">Pay anyone from the stocks you hold, any hour. They get cash, or the stock they choose.</p>
  ${btn('Create an account', 'btn-primary btn-lg btn-block')}${btn('Open my account', 'btn-lg btn-block')}<p class="tiny muted center" style="margin:0">Not available to US persons.</p></div></div>`);
const obDeskA = desktop('/welcome', `<div class="scr" style="flex-direction:row"><div style="position:relative;flex:1.15"><div class="welcome-sky grain" style="background:var(--sky-day)"></div><div style="position:absolute;inset:0;display:grid;place-items:center;color:var(--color-text-on-sky)"><div class="stack center">${LIT}<span style="width:150px">${WORDMARK}</span><p style="margin:18px 0 0;font:300 1.5rem var(--font-display)">Spend your stocks like cash.</p></div></div></div>
  <div style="flex:1;display:flex;flex-direction:column;justify-content:center;padding:0 96px;gap:14px"><h1 class="title" style="font-size:3rem;font-weight:300">Your stocks, spendable.</h1><p class="muted" style="margin:0 0 14px">Create a quantum-safe account with a passkey, or open the one you already have.</p>
  ${btn('Create an account', 'btn-primary btn-lg btn-block')}<p class="sec-title">I already have an account</p><section class="card">${[['passkey', 'Open with my passkey', 'On a device where your passkeys sync'], ['key', 'Use my recovery code', 'Replaces a lost key after 3 days']].map(([i, t, d]) => `<a class="row"><span class="tk">${I(i)}</span><span class="row-main"><b>${t}</b><small>${d}</small></span>${I('next', 'regular', 'icon muted')}</a>`).join('')}</section><p class="tiny muted" style="margin:0">Not available to US persons.</p></div></div>`);
const obDeskB = desktop('/welcome/checks', `<div class="scr" style="align-items:center;justify-content:center;background:var(--color-bg-page)"><div class="panel" style="width:520px;padding:32px;background:var(--color-bg-card)"><div class="stepper"><i class="on"></i><i class="on"></i><i></i><i></i></div><h1 class="title">A few things first</h1>
  <div class="field"><label>Country you live in</label><button class="select" style="color:inherit;font:inherit;background:var(--color-bg-page)">${flag('ng')}<span class="grow" style="text-align:left">Nigeria</span>${I('expand')}</button></div>
  <label class="consent"><input type="checkbox" checked><span><b>I’m 18 or older</b></span></label>
  ${[['coins', 'A stock token tracks a real share. It’s issued by Backed Assets (JE) Limited, and it isn’t the share itself.'], ['globe', 'Pouch isn’t available to US persons, or in the UK, Canada, Australia or sanctioned countries.'], ['lock', 'Only customers the issuer has verified can redeem tokens.'], ['info', 'Selling may be taxable where you live.']].map(([i, t]) => `<div class="disc-card" style="background:var(--color-bg-control)">${I(i)}<span>${t}</span></div>`).join('')}${btn('I understand', 'btn-primary btn-lg btn-block')}</div></div>`);
const flow5 = flowSec(5, 'start', 'Get started',
  'Amara opens Pouch for the first time. Amara creates a quantum-safe account with a passkey, saves the recovery code, confirms the country they live in and picks a Pouch name.',
  [shot(welcome, '1 · Welcome', 'The lit pouch on a day sky. Two clear choices; the US restriction is stated up front.'),
   shot(create, '2 · Create', 'A passkey, or a password where passkeys can’t protect the key. Pouch never shows a field for another wallet’s recovery phrase or key.'),
   shot(recovery, '3 · Recovery code', 'Shown once. It can replace a lost key after three days, and Continue stays off until it’s saved.'),
   shot(discl, '4 · Country and disclosures', 'Plain-language facts about what a stock token is, one per card. Nothing hidden behind a link.'),
   shot(pname, '5 · Pouch name', 'Optional. Live availability, and a preview of how others will see you.'),
   shot(ready, '6 · Home, empty', 'A real empty state: one job (add money), with a path for people who already hold stocks elsewhere.')],
  [shot(obTablet, 'Welcome', 'The same calm sky as mobile, with the choices held to a 440px column so lines stay short.')],
  [shot(obDeskA, 'Welcome with ways back in', 'On desktop the two ways into an account you already have are visible right away: a synced passkey, or the recovery code.'), shot(obDeskB, 'Checks', 'Each onboarding step is a centered card.')]);

// =====================================================================================
const R2 = round2({ I, SYMBOL, WORDMARK, $, tk, btn, bar, back, close, market, phone, tablet, desktop, tabbar, rail, side, shot, flowSec, passkeySheet, qr, spark, holdings, BUILT });

const html = `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Pouch · Screens: five core flows</title><link rel="icon" href="../../logo/final/favicon.svg">
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Geist:wght@400..700&family=Geist+Mono:wght@400..600&family=Fraunces:ital,opsz,wght@0,9..144,300..500;1,9..144,300..500&display=swap" rel="stylesheet">
<link rel="stylesheet" href="../system/tokens.colors.css"><link rel="stylesheet" href="../system/tokens.foundations.css"><link rel="stylesheet" href="../system/components.css?v=${Date.now()}"><link rel="stylesheet" href="screens.css?v=${Date.now()}">
</head><body class="pouch board" data-theme="dark"><div class="board-wrap">
<div class="board-head"><div><h1>Screens</h1><p>Eleven flows, high fidelity, at phone, tablet and desktop size. Built with the real tokens and component CSS, so what you see is what ships. Sample data. Click any screen to enlarge it.</p></div>
<div class="segmented" role="group" aria-label="Theme"><button aria-pressed="true" data-t="dark">Dark</button><button aria-pressed="false" data-t="light">Light</button></div></div>
<nav class="toc" style="display:flex;flex-wrap:wrap;gap:8px;margin-bottom:8px">${[['send', '1 Send shares'], ['stock', '2 Stock position'], ['pay', '3 Pay a shop'], ['request', '4 Get paid in a stock'], ['start', '5 Get started'], ...R2.toc].map(([h, l]) => `<a class="chip" href="#${h}" style="text-decoration:none">${l}</a>`).join('')}</nav>
${flow1}${flow2}${flow3}${flow4}${flow5}${R2.flows}
</div>
<script>
document.querySelectorAll('[data-t]').forEach(b=>b.addEventListener('click',()=>{document.querySelectorAll('[data-t]').forEach(x=>x.setAttribute('aria-pressed',String(x===b)));document.body.dataset.theme=b.dataset.t;}));
const open=z=>{const v=document.createElement('div');v.className='focus-view';v.appendChild(z.cloneNode(true));v.addEventListener('click',()=>v.remove());document.addEventListener('keydown',function k(e){if(e.key==='Escape'){v.remove();document.removeEventListener('keydown',k)}});document.body.appendChild(v);};
document.querySelectorAll('.zoomer').forEach(z=>{z.addEventListener('click',()=>open(z));z.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();open(z)}})});
</script></body></html>`;
writeFileSync(HERE + 'index.html', html);
console.log('screens:', (html.match(/class="shot"/g) || []).length);
