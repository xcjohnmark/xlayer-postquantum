// Builds the design-system reference (index.html) and the responsive app-shell demo (shell.html).
// Run after colors.mjs and assets.mjs: node docs/brand/system/build/showcase.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
const SYS = fileURLToPath(new URL('..', import.meta.url));
const MAP = JSON.parse(readFileSync(SYS + 'assets/icons/map.json', 'utf8'));
const CONTRAST = JSON.parse(readFileSync(SYS + 'contrast.json', 'utf8'));

const icon = (name, w = 'regular', cls = 'icon') => readFileSync(`${SYS}assets/icons/${w}/${name}.svg`, 'utf8')
  .replace('<svg xmlns="http://www.w3.org/2000/svg"', `<svg class="${cls}" aria-hidden="true" focusable="false" xmlns="http://www.w3.org/2000/svg"`);
const SYMBOL = `<svg class="icon-lg" viewBox="-1.33 2.52 100 100" aria-hidden="true"><g transform="rotate(-8 50 62)" fill="currentColor"><path d="M50 32C56 32 60 32.5 63 34C77 40 88 54 88 70.5C88 85.5 72 93 50 93C28 93 12 85.5 12 70.5C12 54 23 40 37 34C40 32.5 44 32 50 32Z"/><path d="M36 25.5C30.5 23.5 30.5 15 37 14C40 13.5 42 15 44 15.6C46 10.6 54 10.6 56 15.6C58 15 60 13.5 63 14C69.5 15 69.5 23.5 64 25.5C58 28.2 42 28.2 36 25.5Z"/></g></svg>`;
const WORDMARK = `<svg viewBox="-10 -10 337 125" height="20" aria-label="Pouch" role="img"><g fill="none" stroke="currentColor" stroke-width="18" stroke-linecap="round" stroke-linejoin="round"><path d="M7 30V105"/><circle cx="30.5" cy="55" r="23.5"/><circle cx="102" cy="55" r="24"/><path d="M150 30V58A20 20 0 0 0 190 58V30M190 30V80"/><path d="M255 38A24 24 0 1 0 255 72"/><path d="M276 0V80M276 52A20 20 0 0 1 316 52V80"/></g></svg>`;
const money = (whole, cents, cls = 'money-xl') => `<span class="money ${cls}">${whole}<span class="cents">.${cents}</span></span>`;
const HEAD = (title, extra = '') => `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>${title}</title><link rel="icon" href="../../logo/final/favicon.svg">
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Geist:wght@400..700&family=Geist+Mono:wght@400..600&family=Fraunces:ital,opsz,wght@0,9..144,300..500;1,9..144,300..500&display=swap" rel="stylesheet">
<link rel="stylesheet" href="tokens.colors.css"><link rel="stylesheet" href="tokens.foundations.css"><link rel="stylesheet" href="components.css">${extra}</head>`;

const stocks = [['AAPL', 'Apple', '21.40', '4,866', '57', '+1.24%', 1], ['NVDA', 'Nvidia', '18.00', '2,541', '60', '−0.82%', 0], ['TSLA', 'Tesla', '3.00', '1,023', '11', '+0.31%', 1]];
const holdings = `<section class="card" aria-labelledby="h-stocks"><div class="card-head"><span id="h-stocks">Your stocks</span><span>3</span></div>
${stocks.map(([t, n, q, w, c, ch, up]) => `<a class="row" href="#"><span class="tk">${t.slice(0, 2)}</span><span class="row-main"><b class="ticker">${t}</b><small>Tracks ${n} · ${q}</small></span><span class="row-end">$${w}.${c}<small class="change ${up ? 'up' : 'down'}"><span aria-hidden="true">${up ? '▲' : '▼'}</span> ${ch}<span class="visually-hidden"> today</span></small></span></a>`).join('')}
</section>`;
const activity = `<section class="card" aria-labelledby="h-act"><div class="card-head"><span id="h-act">Today</span><a class="muted" href="#">See all</a></div>
<a class="row" href="#"><span class="avatar" data-c="3">C</span><span class="row-main"><b>Café Mila</b><small>From AAPL · 2:14 PM</small></span><span class="row-end">−$24.00<small class="chip chip-paid">${icon('check', 'regular', 'icon')}Paid</small></span></a>
<a class="row" href="#"><span class="avatar" data-c="6">T</span><span class="row-main"><b>Tolu</b><small>Into NVDA · 11:02 AM</small></span><span class="row-end">+$50.00<small class="muted">Received</small></span></a>
<a class="row" href="#"><span class="avatar" data-c="1">B</span><span class="row-main"><b>Bolt</b><small>From TSLA · 9:40 AM</small></span><span class="row-end">−$8.40<small class="chip">${icon('pending')}Pending</small></span></a>
</section>`;
const NAV = [['home', 'Home'], ['activity', 'Activity'], ['pay', 'Pay'], ['you', 'You']];
const nav = `<nav class="nav" aria-label="Main"><a class="brand" href="#" aria-label="Pouch home">${SYMBOL}<span class="wm">${WORDMARK}</span></a>
${NAV.map(([k, l], i) => `<a href="#"${i === 0 ? ' aria-current="page"' : ''}>${icon(k, 'regular', 'icon-lg i-off')}${icon(k, 'fill', 'icon-lg i-on')}<span>${l}</span></a>`).join('')}</nav>`;

// ---------------- shell.html: the real responsive Home
const shell = `${HEAD('Pouch · Home (responsive shell)', '')}
<body class="pouch"><div class="shell">${nav}
<main class="main">
  <header class="cap" data-state="after"><div class="cap-in">
    <div class="top"><span class="market"><i></i>After hours</span><span class="me"><button class="btn btn-icon" aria-label="Scan a code">${icon('scan')}</button><button class="btn btn-icon" aria-label="Notifications">${icon('notifications')}</button></span></div>
    <div class="cap-row">
      <div class="bal"><span class="cap-lbl">Spendable</span>${money('$8,431', '28')}
        <div class="loc"><span class="cap-delta">${icon('gain')}$41.20 · 0.49% this week</span><span class="cap-lbl"><img class="flag" src="assets/flags/ng.svg" alt="" style="vertical-align:-4px;margin-right:6px">≈ ₦13,051,620</span></div></div>
      <div class="quick-row">
        <button class="quick primary"><span class="tile">${icon('pay', 'regular', 'icon-lg')}</span>Pay</button>
        <button class="quick"><span class="tile">${icon('send', 'regular', 'icon-lg')}</span>Send</button>
        <button class="quick"><span class="tile">${icon('receive', 'regular', 'icon-lg')}</span>Receive</button>
        <button class="quick"><span class="tile">${icon('buy', 'regular', 'icon-lg')}</span>Buy</button>
      </div>
    </div>
  </div></header>
  <div class="content"><div class="content-in">
    <div class="home">${holdings}${activity}</div>
  </div></div>
</main></div></body></html>`;
writeFileSync(SYS + 'shell.html', shell);

// ---------------- index.html: the reference
const COLOR_TOKENS = [
  ['Surfaces', ['bg-page', 'bg-card', 'bg-sheet', 'bg-control', 'bg-control-pressed', 'bg-changed']],
  ['Lines', ['border-divider', 'border', 'border-input', 'focus-ring']],
  ['Text', ['text-primary', 'text-secondary', 'text-disabled', 'text-on-sky']],
  ['Main action', ['accent-solid', 'accent-solid-pressed', 'accent-on-solid', 'danger-solid', 'danger-on-solid']],
  ['Money', ['gain-text', 'gain-subtle', 'loss-text', 'loss-subtle', 'warning-text', 'warning-subtle']],
  ['User avatars', [1, 2, 3, 4, 5, 6, 7, 8].map(i => `avatar-${i}`)],
];
const table = pairs => `<table class="ct"><thead><tr><th>Pair</th><th>WCAG 2</th><th>APCA Lc</th></tr></thead><tbody>${pairs.map(p => `<tr><td><span class="pv" style="background:${p.bg};color:${p.fg}">Aa</span>${p.label}</td><td class="${p.pass ? 'ok' : 'bad'}">${p.ratio}:1 <small>/ ${p.need}</small></td><td class="${p.lcPass ? 'ok' : 'soft'}">${p.lc} <small>/ ${p.lcNeed}</small></td></tr>`).join('')}</tbody></table>`;
const TYPE = [['amount-xl', 'money', '$8,431<span class="cents">.28</span>'], ['amount-lg', 'money', '$24<span class="cents">.00</span>'], ['h1', 'title', 'Pay Café Mila'],
  ['h2', 'h2', 'Your stocks'], ['h3', 'h3', 'Spend preview'], ['body-lg', '', 'You keep 21.294 AAPL'], ['body', '', 'The price can move before the market opens.'],
  ['body-sm', 'muted', 'Tracks Apple · 21.40'], ['caption', 'muted', 'Today, 2:14 PM'], ['label', '', '<b>Pay $24.00</b>'], ['mono', 'mono', '0x7a3f…9c21']];
const CUR = [['ng', 'NGN'], ['gh', 'GHS'], ['ke', 'KES'], ['za', 'ZAR'], ['eg', 'EGP'], ['ph', 'PHP'], ['id', 'IDR'], ['vn', 'VND'], ['in', 'INR'], ['pk', 'PKR'], ['br', 'BRL'], ['mx', 'MXN'], ['ar', 'ARS'], ['co', 'COP'], ['tr', 'TRY'], ['ae', 'AED'], ['gb', 'GBP'], ['eu', 'EUR']];
const sec = (id, title, lede, body) => `<section class="ds" id="${id}"><header><h2 class="title">${title}</h2>${lede ? `<p class="muted">${lede}</p>` : ''}</header>${body}</section>`;

const index = `${HEAD('Pouch · Design system', `<style>
.ds-wrap{max-width:1200px;margin:0 auto;padding:var(--space-12) var(--gutter) var(--space-20)}
.ds-top{display:flex;flex-wrap:wrap;justify-content:space-between;align-items:flex-end;gap:var(--space-4);margin-bottom:var(--space-10)}
.ds-top h1{font:300 var(--text-display)/1 var(--font-display);letter-spacing:-.025em;margin:0 0 var(--space-3)}
.ds-top p{margin:0;max-width:60ch}
.toc{display:flex;flex-wrap:wrap;gap:var(--space-2);margin:0 0 var(--space-10)}.toc a{color:inherit;text-decoration:none}
.ds{padding:var(--space-10) 0;border-top:var(--hairline)}.ds>header{margin-bottom:var(--space-6);max-width:70ch}.ds>header p{margin:var(--space-2) 0 0}
.grid{display:grid;gap:var(--space-4);grid-template-columns:repeat(auto-fill,minmax(var(--min,260px),1fr))}
.tile{background:var(--color-bg-card);border-radius:var(--radius-lg);padding:var(--space-5);display:flex;flex-direction:column;gap:var(--space-3);min-width:0}
.tile>h3{font-size:var(--text-body-sm);color:var(--color-text-secondary);font-weight:500;margin:0}
.wrap{display:flex;flex-wrap:wrap;gap:var(--space-3);align-items:center}
.sw{display:flex;flex-direction:column;gap:4px;font-size:var(--text-caption)}.sw i{height:44px;border-radius:12px;box-shadow:inset 0 0 0 1px rgb(127 127 127 / .25)}
.sw b{font-weight:500}.sw code{font:var(--text-caption) var(--font-mono);color:var(--color-text-secondary)}
.ct{border-collapse:collapse;width:100%;font-size:var(--text-body-sm)}.ct th{text-align:left;color:var(--color-text-secondary);font-weight:500;padding:6px 8px;border-bottom:var(--hairline)}
.ct td{padding:6px 8px;border-bottom:var(--hairline)}.ct td:first-child{display:flex;gap:10px;align-items:center}.ct small{color:var(--color-text-secondary)}
.ct .ok{color:var(--color-gain-text)}.ct .bad{color:var(--color-loss-text);font-weight:700}.ct .soft{color:var(--color-warning-text)}
.pv{width:34px;height:22px;border-radius:6px;display:inline-grid;place-items:center;font-weight:600;font-size:12px;box-shadow:inset 0 0 0 1px rgb(127 127 127 / .3);flex-shrink:0}
.cols{display:grid;gap:var(--space-6);grid-template-columns:repeat(auto-fit,minmax(min(100%,460px),1fr))}
.spec{display:grid;grid-template-columns:7rem 1fr;gap:var(--space-2) var(--space-4);align-items:baseline}.spec code{font:var(--text-caption) var(--font-mono);color:var(--color-text-secondary)}
.ic{display:flex;flex-direction:column;align-items:center;gap:6px;padding:var(--space-3) var(--space-1);border-radius:var(--radius-md);background:var(--color-bg-card);font-size:11px;color:var(--color-text-secondary);text-align:center}
.ic svg{width:24px;height:24px;color:var(--color-text-primary)}
.bar{height:12px;border-radius:3px;background:var(--color-accent-solid)}
.rad{width:72px;height:56px;background:var(--color-bg-control);border:1px solid var(--color-border)}
.frames{display:flex;gap:var(--space-6);align-items:flex-start;overflow-x:auto;padding-bottom:var(--space-4)}
.frame figcaption{font-size:var(--text-body-sm);color:var(--color-text-secondary);margin-top:var(--space-2)}
.frame .clip{overflow:hidden;border-radius:18px;box-shadow:0 0 0 1px var(--color-border)}
.frame iframe{border:0;transform-origin:0 0;display:block;background:var(--color-bg-page)}
.demo-sheet{position:relative;background:var(--color-bg-sheet);border-radius:var(--radius-xl);padding:var(--space-2) var(--space-5) var(--space-5)}
.demo-sheet .grab{display:block;width:2.25rem;height:5px;border-radius:99px;background:var(--color-border);margin:0 auto var(--space-3)}
.lic li{margin-bottom:var(--space-2)}
</style>`)}
<body class="pouch"><div class="ds-wrap">
<div class="ds-top"><div><h1>Pouch design system</h1><p class="muted">Slate, dark by default. Every token below is live CSS: switch the theme and the whole page follows. Generated from <span class="mono">docs/brand/system/build</span>.</p></div>
<div class="segmented" role="group" aria-label="Theme"><button aria-pressed="true" data-t="">System</button><button aria-pressed="false" data-t="dark">Dark</button><button aria-pressed="false" data-t="light">Light</button></div></div>
<nav class="toc" aria-label="Sections">${[['color', 'Color'], ['type', 'Type'], ['foundations', 'Space, shape, motion'], ['icons', 'Icons'], ['imagery', 'Imagery'], ['components', 'Components'], ['responsive', 'Responsive shell'], ['sources', 'Sources']].map(([h, l]) => `<a class="chip" href="#${h}">${l}</a>`).join('')}</nav>

${sec('color', 'Color: Slate', 'Cool slate surfaces that get lighter as they rise, an off-white pill for the main action, and no accent hue: the only color is the sky and your money. Light mode is derived and remeasured, never a reversed dark ramp.',
  `<div class="grid" style="--min:300px">${COLOR_TOKENS.map(([g, ts]) => `<div class="tile"><h3>${g}</h3><div class="grid" style="--min:84px;gap:10px">${ts.map(t => `<span class="sw"><i style="background:var(--color-${t})"></i><b>${t}</b><code data-var="--color-${t}"></code></span>`).join('')}</div></div>`).join('')}</div>
  <div class="cols" style="margin-top:var(--space-6)"><div class="tile"><h3>Dark, measured</h3>${table(CONTRAST.dark)}</div><div class="tile"><h3>Light, measured</h3>${table(CONTRAST.light)}</div></div>
  <p class="muted" style="font-size:var(--text-body-sm)">WCAG 2 is the bar every pair must pass. APCA Lc is the aim (60 for text), because WCAG 2 overrates light text on dark. Amber APCA cells are below the aim but pass WCAG 2: loss red stops at Lc 50 on dark because red can't reach 60 without turning pink, so it always carries the − sign and ▼.</p>`)}

${sec('skies', 'The sky shows the market', 'Four skies, one per market state. On dark they glow at the top of Home and fade into the page; in light mode they sit in a card. Each is kept only down to where off-white text still reaches 4.6:1.',
  `<div class="grid" style="--min:220px">${[['pre', 'dawn', 'Pre-market'], ['open', 'day', 'Market open'], ['after', 'dusk', 'After hours'], ['closed', 'night', 'Closed']].map(([s, k, l]) => `<div class="sky-card grain on-sky" style="background:var(--sky-${k});min-height:150px;display:flex;flex-direction:column;justify-content:space-between"><span class="market" data-state="${s}"><i></i>${l}</span><span>${money('$8,431', '28', 'money-lg')}</span></div>`).join('')}</div>`)}

${sec('type', 'Type', 'Fraunces Light for money and screen titles: big, thin and warm, with optical sizes that sharpen it in headlines and sturdy it in small amounts. Geist for everything else, Geist Mono for addresses. All SIL OFL, self-hosted. Every number uses tabular figures so amounts don’t jump when they update.',
  `<div class="tile"><div class="spec">${TYPE.map(([t, c, s]) => `<code>${t}</code><span class="${c}" style="font-size:var(--text-${t})">${s}</span>`).join('')}</div></div>`)}

${sec('foundations', 'Space, shape, depth, motion', 'A 4px grid. Corners get rounder as things get bigger. Depth comes from lighter surfaces; only floating things (tab bar, sheets, toasts) cast a shadow. Motion is fast and only moves transform and opacity; reduced motion turns movement off.',
  `<div class="grid"><div class="tile"><h3>Space</h3>${[1, 2, 3, 4, 5, 6, 8, 10, 12, 16, 20].map(n => `<div class="wrap" style="gap:12px"><code class="mono" style="width:5.5rem">space-${n}</code><span class="bar" style="width:var(--space-${n})"></span><small class="muted">${n * 4}px</small></div>`).join('')}</div>
  <div class="tile"><h3>Radius</h3><div class="wrap">${[['sm', '8'], ['md', '14'], ['lg', '22'], ['xl', '30'], ['full', 'pill']].map(([r, v]) => `<div class="sw"><span class="rad" style="border-radius:var(--radius-${r})"></span><b>radius-${r}</b><code>${v}</code></div>`).join('')}</div>
  <h3 style="margin-top:var(--space-4)">Depth</h3><div class="wrap"><span class="toast">Floating: tab bar, toast</span></div></div>
  <div class="tile"><h3>Motion</h3><div class="spec"><code>fast 120ms</code><span>Press, toggle, chip</span><code>base 220ms</code><span>Fades, number roll</span><code>sheet 360ms</code><span>Sheets and dialogs in</span><code>exit 200ms</code><span>Everything out is faster than in</span><code>ease-out</code><span class="mono">cubic-bezier(0.23, 1, 0.32, 1)</span><code>press</code><span>scale 0.97 on every button</span></div>
  <p class="muted" style="margin:0;font-size:var(--text-body-sm)">"Paid" appears the moment the chain confirms, with no artificial pause.</p></div></div>`)}

${sec('icons', 'Icons: Phosphor', 'Phosphor (MIT, 1,512 icons in six weights). Regular for the interface, Fill only for the selected tab, Duotone only inside spot illustrations. Rounded joins match the pouch mark. 20px inline, 24px for navigation and quick actions. Each Pouch action maps to one icon, so Pay always looks the same.',
  `<div class="tile" style="margin-bottom:var(--space-4)"><h3>Regular · Fill · Duotone</h3><div class="wrap" style="gap:var(--space-6)">${['home', 'pay', 'send', 'receive', 'scan', 'you'].map(k => `<span class="wrap" style="gap:8px">${['regular', 'fill', 'duotone'].map(w => icon(k, w, 'icon-lg')).join('')}<small class="muted">${k}</small></span>`).join('')}</div></div>
  <div class="grid" style="--min:96px;gap:8px">${Object.entries(MAP).map(([k, v]) => `<div class="ic" title="Phosphor: ${v}">${icon(k)}<span>${k}</span></div>`).join('')}</div>`)}

${sec('imagery', 'Imagery, flags and avatars', 'No stock illustrations of people: they make a money app look like a template. Spot illustrations are our own: a sky disc, a duotone glyph and a little grain. Flags show the local currency. Stocks get ticker avatars, never company logos.',
  `<div class="grid" style="--min:150px">${['empty-activity', 'no-stocks', 'offline', 'paid', 'market-closed', 'safe'].map(s => `<div class="tile" style="align-items:center"><img src="assets/spots/${s}.svg" width="120" height="120" alt=""><small class="muted">${s}</small></div>`).join('')}</div>
  <div class="grid" style="margin-top:var(--space-4)">
  <div class="tile"><h3>Local currency (circle-flags, MIT)</h3><div class="wrap">${CUR.map(([f, c]) => `<span class="chip" style="padding-left:4px"><img class="flag" src="assets/flags/${f}.svg" alt="">${c}</span>`).join('')}</div></div>
  <div class="tile"><h3>Ticker avatars: one neutral for every stock</h3><div class="wrap">${['AA', 'NV', 'TS', 'MS', 'GO', 'CO'].map(t => `<span class="tk">${t}</span>`).join('')}</div>
  <h3>User avatars: eight hues, none near gain, loss or warning</h3><div class="wrap">${'ABCDEFGH'.split('').map((l, i) => `<span class="avatar" data-c="${i + 1}">${l}</span>`).join('')}</div></div></div>`)}

${sec('components', 'Components', 'The P0 set from brand.md §9, every state shown. Reference CSS for apps/web to port into React components.',
  `<div class="grid" style="--min:320px">
  <div class="tile"><h3>Buttons</h3><div class="wrap"><button class="btn btn-primary">Pay $24.00</button><button class="btn">Add money</button><button class="btn btn-ghost">Cancel</button></div>
    <div class="wrap"><button class="btn btn-primary" aria-busy="true">Paying</button><button class="btn btn-primary" disabled>Pay</button><button class="btn btn-danger">Remove</button><button class="btn btn-icon" aria-label="Share">${icon('share')}</button></div>
    <button class="btn btn-primary btn-lg btn-block">Pay $24.00</button></div>
  <div class="tile"><h3>Quick actions</h3><div class="cap" data-state="open" style="border-radius:var(--radius-lg);padding:var(--space-4)"><div class="quick-row">${[['pay', 'Pay', 1], ['send', 'Send'], ['receive', 'Receive'], ['buy', 'Buy']].map(([k, l, p]) => `<button class="quick${p ? ' primary' : ''}"><span class="tile">${icon(k, 'regular', 'icon-lg')}</span>${l}</button>`).join('')}</div></div>
    <small class="muted">Tiles sit on the sky cap: frosted, with the primary action solid. Off the sky they use the control fill.</small>
    <h3>Chips and changes</h3><div class="wrap"><span class="chip chip-paid">${icon('check')}Paid</span><span class="chip">${icon('pending')}Pending</span><span class="chip chip-failed">${icon('close')}Failed</span><span class="chip chip-warning">${icon('warning')}Paused</span></div>
    <div class="wrap"><span class="change up">▲ +1.24%</span><span class="change down">▼ −0.82%</span><span class="change up">▲ +$41.20 today</span></div>
    <h3>Market chip</h3><div class="wrap"><span class="market" data-state="pre"><i></i>Pre-market</span><span class="market" data-state="open"><i></i>Open</span><span class="market" data-state="after"><i></i>After hours</span><span class="market" data-state="closed"><i></i>Closed · prices from Fri</span></div></div>
  <div class="tile"><h3>Holdings</h3>${holdings}</div>
  <div class="tile"><h3>Spend preview + "You keep" + quote timer</h3>
    <div class="preview"><div class="line"><span>You pay</span><b>$24.00</b></div><div class="line"><span>Paid with</span><b><span class="tk tk-sm">AA</span>0.106 AAPL</b></div>
    <div class="line changed"><span>Price</span><b>$227.41 per share</b></div><div class="line"><span>Price held for</span><b class="timer"><span class="ring" style="--p:.4"></span>0:12</b></div>
    <div class="keep"><span>You keep</span><b>21.294 AAPL<small>$4,842.57</small></b></div></div></div>
  <div class="tile"><h3>After-hours consent (never pre-ticked)</h3><div class="banner banner-warning">${icon('warning')}<span><b>After hours.</b> AAPL closed at $227.41. It can open higher or lower.</span></div>
    <label class="consent"><input type="checkbox"><span><b>I accept after-hours pricing</b><small>You could get up to $1.20 less than the closing price.</small></span></label></div>
  <div class="tile"><h3>Inputs</h3><div class="field"><label for="f1">Pouch name or address</label><div class="input">${icon('search')}<input id="f1" placeholder="tolu or 0x…"></div></div>
    <div class="field" data-invalid><label for="f2">Amount</label><div class="input"><input id="f2" value="9,999" inputmode="decimal"><span class="unit">USD</span></div><span class="hint">${icon('warning')}That’s more than your $8,431.28 spendable.</span></div></div>
  <div class="tile"><h3>Amount entry and keypad</h3><div class="amount-entry">${money('$24', '00', 'money-xl')}<button class="chip swap"><img class="flag" src="assets/flags/ng.svg" alt="">≈ ₦37,152</button></div>
    <div class="keypad">${['1', '2', '3', '4', '5', '6', '7', '8', '9', '.', '0'].map(k => `<button>${k}</button>`).join('')}<button aria-label="Delete">${icon('backspace', 'regular', 'icon-lg')}</button></div></div>
  <div class="tile"><h3>Status: Sending → Paid</h3><div class="steps"><div class="step" data-state="done"><span class="dot">${icon('check')}</span>Price locked</div><div class="step" data-state="done"><span class="dot">${icon('check')}</span>0.106 AAPL sold</div><div class="step" data-state="now"><span class="dot"></span>Sending $24.00 to Café Mila</div><div class="step"><span class="dot"></span>Paid</div></div></div>
  <div class="tile"><h3>Recipient row and activity</h3>${activity}</div>
  <div class="tile"><h3>Sheet (bottom sheet on phones, dialog from 768px)</h3><div class="demo-sheet"><i class="grab"></i><div class="wrap" style="margin-bottom:var(--space-4)"><span class="avatar" data-c="3">C</span><span><b>Café Mila</b><br><small class="muted">Lekki, Lagos</small></span></div>
    <div style="text-align:center;margin-bottom:var(--space-4)">${money('$24', '00', 'money-lg')}</div><button class="btn btn-primary btn-lg btn-block">${icon('passkey')}Confirm with passkey</button></div></div>
  <div class="tile"><h3>Toast, segmented, switch</h3><span class="toast">Removed Tolu from favourites<button class="btn">Undo</button></span>
    <div class="segmented" role="group" aria-label="Range"><button aria-pressed="false">1D</button><button aria-pressed="true">1W</button><button aria-pressed="false">1M</button><button aria-pressed="false">1Y</button><button aria-pressed="false">All</button></div>
    <label class="wrap" style="justify-content:space-between;width:100%">Hide balances<input type="checkbox" class="switch" role="switch" checked></label></div>
  <div class="tile"><h3>Empty, loading, offline</h3><div class="empty"><img src="assets/spots/empty-activity.svg" alt=""><b>No payments yet</b><p>When you pay or get paid, it shows up here.</p><button class="btn btn-primary">Pay someone</button></div>
    <div class="wrap"><span class="skeleton" style="width:40px;height:40px;border-radius:50%"></span><span style="flex:1;display:grid;gap:6px"><span class="skeleton" style="height:14px;width:60%"></span><span class="skeleton" style="height:12px;width:40%"></span></span></div>
    <div class="banner">${icon('offline')}<span>You’re offline. Nothing has been sent.</span></div></div>
  <div class="tile"><h3>QR and scanner frames</h3><div class="wrap" style="gap:var(--space-6)"><div class="qr" aria-label="QR code placeholder"><svg width="120" height="120" viewBox="0 0 120 120" aria-hidden="true"><rect width="120" height="120" fill="#fff"/><g fill="#0A1015"><rect x="6" y="6" width="34" height="34" rx="8"/><rect x="80" y="6" width="34" height="34" rx="8"/><rect x="6" y="80" width="34" height="34" rx="8"/></g><g fill="#fff"><rect x="12" y="12" width="22" height="22" rx="5"/><rect x="86" y="12" width="22" height="22" rx="5"/><rect x="12" y="86" width="22" height="22" rx="5"/></g><g fill="#0A1015"><rect x="17" y="17" width="12" height="12" rx="3"/><rect x="91" y="17" width="12" height="12" rx="3"/><rect x="17" y="91" width="12" height="12" rx="3"/></g><g fill="#0A1015" transform="translate(44 44)">${SYMBOL.replace('class="icon-lg"', 'width="32" height="32" x="0" y="0"')}</g></svg></div>
    <div class="scanner" style="width:140px;background:var(--sky-night)"></div></div><small class="muted">The QR shows the pouch mark in the middle; the code itself comes from the app.</small></div>
  </div>`)}

${sec('responsive', 'Responsive shell', 'One web app, three layouts. Phones get a floating tab bar and bottom sheets. Tablets get a navigation rail and centered dialogs. Desktops get a sidebar with the wordmark, and Home puts Activity beside your stocks. Money flows (Pay, Send, Request) never grow wider than 560px. These frames are the real shell.html.',
  `<div class="frames">${[[390, 844, .62, 'Phone · 390px'], [820, 1000, .42, 'Tablet · 820px'], [1280, 860, .42, 'Desktop · 1280px']].map(([w, h, s, l]) => `<figure class="frame" style="margin:0"><div class="clip" style="width:${Math.round(w * s)}px;height:${Math.round(h * s)}px"><iframe src="shell.html" title="${l}" width="${w}" height="${h}" style="transform:scale(${s})" loading="lazy"></iframe></div><figcaption>${l}</figcaption></figure>`).join('')}</div>
  <p class="muted" style="font-size:var(--text-body-sm)">Open <a href="shell.html" style="color:inherit">shell.html</a> on its own and resize the window to watch it change at 768px and 1024px.</p>`)}

${sec('sources', 'Sources and licenses', '', `<ul class="lic muted"><li><b>Phosphor Icons</b> 2.1.1, MIT. <span class="mono">@phosphor-icons/react</span> in the app. License in assets/icons.</li>
<li><b>circle-flags</b> 2.8.3 by HatScripts, MIT. License in assets/flags.</li>
<li><b>Geist</b> and <b>Geist Mono</b> (Vercel) and <b>Fraunces</b> (Undercase Type), SIL Open Font License 1.1. Self-host with <span class="mono">@fontsource-variable/geist</span>, <span class="mono">/geist-mono</span>, <span class="mono">/fraunces</span>; this page loads them from Google Fonts for preview only.</li>
<li>Spot illustrations, skies, ticker and user avatars: ours, built from the brand skies.</li></ul>`)}
</div>
<script>
const root=document.documentElement,btns=[...document.querySelectorAll('[data-t]')];
const fill=()=>document.querySelectorAll('[data-var]').forEach(c=>{c.textContent=getComputedStyle(document.body).getPropertyValue(c.dataset.var).trim()});
btns.forEach(b=>b.addEventListener('click',()=>{btns.forEach(x=>x.setAttribute('aria-pressed',String(x===b)));if(b.dataset.t)root.dataset.theme=b.dataset.t;else delete root.dataset.theme;
document.querySelectorAll('iframe').forEach(f=>{try{const d=f.contentDocument.documentElement;if(b.dataset.t)d.dataset.theme=b.dataset.t;else delete d.dataset.theme}catch(e){}});fill()}));
fill();
</script></body></html>`;
writeFileSync(SYS + 'index.html', index);
console.log('wrote index.html and shell.html');
