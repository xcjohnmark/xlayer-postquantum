/* usepouch.xyz prototype: header, reveals, live market sky, sky cards, pinned "How it works", and the Try it simulator.
   The simulator is client-only: sample money, local quotes, no network calls, no wallet. Amounts are BigInt
   (cents and micro-shares) and round against the payer, as the app does (technical §6, R1–R7). */
(() => {
'use strict';
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const ICONS = window.POUCH_ICONS || {};
const ic = (n, cls = '') => `<svg class="ic ${cls}" viewBox="0 0 256 256" aria-hidden="true" focusable="false">${ICONS[n] || ''}</svg>`;
$$('i.ic[data-ic]').forEach(el => { el.outerHTML = ic(el.dataset.ic); });

/* ---------- iPhone frames: the island, and the frame width for this viewport ---------- */
const phones = $$('.phone');
phones.forEach(p => p.insertAdjacentHTML('afterbegin', '<span class="island"></span>'));
function sizePhones() {
  phones.forEach(p => {
    let w = +(innerWidth < 768 && p.dataset.wSm ? p.dataset.wSm : p.dataset.w);
    if ('fit' in p.dataset) w = Math.min(w, document.documentElement.clientWidth - 32);
    if ('hfit' in p.dataset) w = Math.min(w, Math.floor((innerHeight - (innerWidth < 900 ? 330 : 190)) * 420 / 892));
    p.style.setProperty('--w', String(Math.max(180, w)));
  });
}
sizePhones(); addEventListener('resize', sizePhones);

/* ---------- US market state from the clock (the real site asks the API: getMarketState, which knows holidays) ---------- */
function marketNow() {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', weekday: 'short', hour: 'numeric', minute: 'numeric', hourCycle: 'h23' })
    .formatToParts(new Date()).map(x => [x.type, x.value]));
  if (p.weekday === 'Sat' || p.weekday === 'Sun') return 'closed';
  const m = +p.hour * 60 + +p.minute;
  if (m >= 240 && m < 570) return 'pre';
  if (m >= 570 && m < 960) return 'open';
  if (m >= 960 && m < 1200) return 'after';
  return 'closed';
}
const SKY = { pre: 'var(--sky-dawn)', open: 'var(--sky-day)', after: 'var(--sky-dusk)', closed: 'var(--sky-night)' };
const CHIP = { pre: 'Pre-market · US stocks', open: 'US market open', after: 'After hours · US stocks', closed: 'US market closed' };
const live = marketNow();
document.documentElement.style.setProperty('--hero-sky', SKY[live]);
const chip = $('#heroChip'); chip.dataset.state = live; $('span', chip).textContent = CHIP[live];
const cards = $('#skycards'), nowCard = $(`.skycard[data-sky="${live}"]`, cards);
cards.classList.add('has-now'); nowCard.classList.add('now');
if (cards.scrollWidth > cards.clientWidth) cards.scrollLeft = nowCard.offsetLeft - (cards.clientWidth - nowCard.offsetWidth) / 2;   // phones: start the carousel on "Now"

/* ---------- header: frosted after 24px; on phones it hides on the way down ---------- */
const hdr = $('#hdr'), sticky = $('#stickyCta'), hero = $('.hero'), tryEl = $('#try');
let lastY = scrollY;
function onScroll() {
  const y = scrollY;
  hdr.classList.toggle('scrolled', y > 24);
  if (innerWidth < 768) hdr.classList.toggle('hide', y > lastY && y > 120); else hdr.classList.remove('hide');
  const over = el => { const r = el.getBoundingClientRect(); return r.top < innerHeight && r.bottom > 0; };
  const overTry = over(tryEl) || over($('#stack'));   // never cover the simulator or the How it works cards
  sticky.classList.toggle('on', !overTry && y > hero.offsetHeight - 200 && y < document.body.scrollHeight - innerHeight - 400);
  lastY = y;
}
addEventListener('scroll', onScroll, { passive: true }); onScroll();

/* ---------- reveals (once), touch drift on sky cards ---------- */
const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }), { rootMargin: '0px 0px -10% 0px' });
$$('.reveal').forEach(el => reduce ? el.classList.add('in') : io.observe(el));
if (!matchMedia('(hover: hover)').matches && !reduce) {
  const dio = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { setTimeout(() => e.target.classList.add('drift'), 250); dio.unobserve(e.target); } }), { threshold: 0.6 });
  $$('.skycard').forEach(c => dio.observe(c));
}

/* ---------- theme (Settings › Appearance on the web: Match device, Light, Dark) ---------- */
function paintTheme() { const t = document.documentElement.dataset.theme || ''; $$('.theme-pick button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.t === t))); }
$$('.theme-pick button').forEach(b => b.addEventListener('click', () => {
  if (b.dataset.t) document.documentElement.dataset.theme = b.dataset.t; else delete document.documentElement.dataset.theme;
  try { b.dataset.t ? localStorage.setItem('pouch-theme', b.dataset.t) : localStorage.removeItem('pouch-theme'); } catch (e) {}
  paintTheme();
}));
paintTheme();

/* =====================================================================================================
   Simulator model. Cents and micro-shares as BigInt. Fee 0.5%, rounded up. Shares to sell rounded up.
   ===================================================================================================== */
const STOCKS = {
  AAPL: { name: 'Apple', priceE2: 22741n },
  NVDA: { name: 'Nvidia', priceE2: 14120n },
  TSLA: { name: 'Tesla', priceE2: 34104n },
};
const GAP_BPS = { open: 0n, after: 36n, closed: 42n };            // how far the banded price sits below the last close
const START = { AAPL: 21_400000n, NVDA: 18_000000n, TSLA: 3_000000n };
const ceilDiv = (a, b) => (a + b - 1n) / b;
const usd = c => { const neg = c < 0n; c = neg ? -c : c; const d = (c / 100n).toLocaleString('en-US'), r = String(c % 100n).padStart(2, '0'); return `${neg ? '−' : ''}$${d}.${r}`; };
const usdParts = c => { const s = usd(c); const i = s.lastIndexOf('.'); return `${s.slice(0, i)}<span class="cents">${s.slice(i)}</span>`; };
const sh = (m, up) => { const q = up ? ceilDiv(m, 100n) : m / 100n; return `${q / 10000n}.${String(q % 10000n).padStart(4, '0')}`; };
const priceAt = (t, mkt) => STOCKS[t].priceE2 * (10000n - GAP_BPS[mkt]) / 10000n;   // rounds down: against the payer
const valueOf = (t, m) => m * STOCKS[t].priceE2 / 1_000000n;
const feeOf = c => ceilDiv(c * 5n, 1000n);

function quote(st, amount, from, mkt) {
  const fee = feeOf(amount), price = priceAt(from, mkt);
  const sell = ceilDiv((amount + fee) * 1_000000n, price);
  return { amount, fee, price, sell, keep: st.hold[from] - sell, ok: sell <= st.hold[from] };
}

const fresh = () => ({
  screen: 'home', mkt: live === 'open' ? 'open' : live === 'closed' ? 'closed' : 'after',
  hold: { ...START }, activity: [], done: {},
  pay: { from: 'AAPL', consent: false }, send: { amount: 2500n, from: 'TSLA', to: 'USDC', consent: false },
  ttl: 30, sheet: false, step: 0, receipt: null, toast: '',
});
let S = fresh();

/* ---------- screens ---------- */
const SB = `<div class="sb" aria-hidden="true"><span class="sb-t">9:41</span><span></span><span class="sb-i">`
  + `<svg width="19" height="12" viewBox="0 0 19 12"><rect x="0" y="8" width="3.2" height="4" rx="1"/><rect x="5" y="5.5" width="3.2" height="6.5" rx="1"/><rect x="10" y="3" width="3.2" height="9" rx="1"/><rect x="15" y="0" width="3.2" height="12" rx="1"/></svg>`
  + `<svg width="17" height="12" viewBox="0 0 17 12"><path d="M8.5 2.3c2.4 0 4.6.9 6.3 2.5l1.2-1.2A10.6 10.6 0 0 0 8.5.6 10.6 10.6 0 0 0 1 3.6l1.2 1.2a8.9 8.9 0 0 1 6.3-2.5Zm0 3.4c1.5 0 2.9.6 3.9 1.5l1.2-1.2a7.3 7.3 0 0 0-10.2 0l1.2 1.2c1-.9 2.4-1.5 3.9-1.5Zm0 3.4c.6 0 1.1.2 1.5.6L8.5 11.2 7 9.7c.4-.4.9-.6 1.5-.6Z"/></svg>`
  + `<svg width="27" height="13" viewBox="0 0 27 13"><rect x=".5" y=".5" width="23" height="12" rx="3.8" fill="none" stroke="currentColor" opacity=".4"/><rect x="2" y="2" width="20" height="9" rx="2.5"/><path d="M25 4.5v4c.8-.3 1.3-1.1 1.3-2s-.5-1.7-1.3-2Z" opacity=".45"/></svg></span></div>`;
const TABS = cur => `<nav class="tabbar" aria-label="App tabs">${[['home', 'Home'], ['activity', 'Activity'], ['pay', 'Pay'], ['you', 'You']].map(([k, l]) =>
  `<button data-act="${k === 'pay' ? 'go-pay' : k === 'home' ? 'home' : 'not-here'}" ${k === cur ? 'aria-current="page"' : ''}>${ic(k === cur ? k + '-fill' : k)}${l}</button>`).join('')}</nav>`;
const MK = { open: ['open', 'Market open'], after: ['after', 'After hours'], closed: ['closed', 'Market closed'] };
const mchip = m => `<span class="market on-sky" data-state="${MK[m][0]}"><i></i>${MK[m][1]}</span>`;
const tk = t => `<span class="tk">${t.slice(0, 2)}</span>`;
const spendable = st => Object.keys(STOCKS).reduce((a, t) => a + valueOf(t, st.hold[t]), 0n);

function home(st) {
  const rows = Object.keys(STOCKS).map(t => `<div class="row" data-t="${t}">${tk(t)}<span class="row-main"><b>${t}</b><small>Tracks ${STOCKS[t].name} · ${sh(st.hold[t])}</small></span><span class="row-end">${usd(valueOf(t, st.hold[t]))}</span></div>`).join('');
  const acts = st.activity.length ? st.activity.map(a => actRow(a)).join('')
    : `<p class="note empty" style="text-align:left;padding:8px 0 12px">Nothing yet today.</p>`;
  const req = st.done.pay ? '' : `<div class="rq-wrap"><div><div class="panel"><div class="lbl"><span>Requests</span><span>1</span></div><button class="rq" data-act="go-pay"><span class="avatar" data-c="3">C</span><span class="row-main"><b>Café Mila</b><small>Flat white ×2</small></span><span class="row-end">${usd(2400n)}<small>Pay</small></span></button></div></div></div>`;
  return `<div class="app on has-tabs"><header class="cap" data-state="${MK[st.mkt][0]}" style="background:${SKY[st.mkt]}">${SB}
    <div class="bar">${mchip(st.mkt)}<span style="display:flex;gap:8px"><button class="ib" aria-label="Scan" data-act="go-pay">${ic('scan')}</button><button class="ib" aria-label="Notifications" data-act="not-here">${ic('notifications')}</button></span></div>
    <span class="cap-lbl" style="display:block;margin-top:16px">Spendable</span><span class="money money-xl" data-bal>${usdParts(spendable(st))}</span>
    <div class="quick-row"><button class="quick primary" data-act="go-pay"><span class="tile">${ic('pay')}</span>Pay</button><button class="quick" data-act="go-send"><span class="tile">${ic('send')}</span>Send</button><button class="quick" data-act="not-here"><span class="tile">${ic('receive')}</span>Receive</button><button class="quick" data-act="not-here"><span class="tile">${ic('buy')}</span>Buy</button></div>
  </header><div class="body">${req}<div class="panel"><div class="lbl"><span>Your stocks</span><span>3</span></div>${rows}</div><div class="panel today"><div class="lbl"><span>Today</span></div>${acts}</div></div>
  ${TABS('home')}<div class="toast-in${st.toast ? ' on' : ''}" role="status">${st.toast}</div></div>`;
}
function actRow(a, cls = '') {
  return `<div class="row ${cls}"><span class="avatar" data-c="${a.c}">${a.who.replace('@', '')[0].toUpperCase()}</span><span class="row-main"><b>${a.who}</b><small>From ${a.from} · just now</small></span><span class="row-end">−${usd(a.amount)}<small class="ok">Confirmed</small></span></div>`;
}

function capTop(st, title, back = true) {
  return `<header class="cap" style="background:${SKY[st.mkt]}">${SB}<div class="bar">${back ? `<button class="ib" aria-label="Back" data-act="home">${ic('back')}</button>` : '<span></span>'}<b>${title}</b>${mchip(st.mkt)}</div>`;
}
function ahNotice(st, t, consentKey) {
  if (st.mkt === 'open') return '';
  const pct = (Number(GAP_BPS[st.mkt]) / 100).toFixed(2);
  const when = st.mkt === 'closed' ? 'Friday’s 4:00 PM price' : 'the 4:00 PM close';
  const on = consentKey === 'pay' ? st.pay.consent : st.send.consent;
  return `<div class="banner banner-warning">${t} is selling ${pct}% below ${when}. Limits are lower until the market opens.</div>
  <label class="consent"><input type="checkbox" data-act="consent-${consentKey}" ${on ? 'checked' : ''}><span><b>I accept after-hours pricing</b><small>Only for this payment.</small></span></label>`;
}
const timer = st => `<span class="timer"><span class="ring" style="--p:${st.ttl / 30}"></span>${st.ttl > 0 ? `${st.ttl} s` : 'Expired'}</span>`;

function payScreen(st) {
  const q = quote(st, 2400n, st.pay.from, st.mkt);
  const needOk = st.mkt === 'open' || st.pay.consent;
  const seg = Object.keys(STOCKS).map(t => `<button data-act="from-${t}" aria-pressed="${t === st.pay.from}">${t}</button>`).join('');
  const expired = st.ttl <= 0;
  return `<div class="app on">${capTop(st, 'Pay')}
    <div class="hdr-mid"><span class="avatar" data-c="3">C</span><small>Café Mila asks</small><span class="money money-lg">${usdParts(2400n)}</span><small>Flat white ×2</small></div></header>
  <div class="body">
    <div class="panel panel-pad"><div class="lbl" style="padding-top:0"><span>Pay with</span></div><div class="seg">${seg}</div></div>
    <div class="panel"><div class="preview">
      <div class="line"><span>You pay</span><b>${usd(q.amount)}</b></div>
      <div class="line" data-k="sell"><span>Sell</span><b>${sh(q.sell, true)} ${st.pay.from} at ${usd(q.price)}</b></div>
      <div class="line"><span>Pouch fee · 0.5%</span><b>${usd(q.fee)}</b></div>
      <div class="line"><span>Network fee</span><b>Paid by Pouch</b></div></div>
      <div class="keep"><span>You keep</span><b>${sh(q.keep)} ${st.pay.from}<small>${usd(valueOf(st.pay.from, q.keep))}</small></b></div></div>
    ${ahNotice(st, st.pay.from, 'pay')}
  </div>
  <div class="cta"><button class="btn btn-primary btn-block btn-lg" data-act="${expired ? 'requote' : 'confirm'}" ${!expired && !needOk ? 'disabled' : ''}>${expired ? 'Get a new quote' : 'Pay ' + usd(2400n)}</button>
    <p class="note">${timer(st)} · Café Mila gets dollars (USDC)</p></div>
  ${sheet(st, 'Café Mila', 2400n)}</div>`;
}

function sendScreen(st) {
  const s = st.send, q = quote(st, s.amount, s.from, st.mkt);
  const needOk = st.mkt === 'open' || s.consent, expired = st.ttl <= 0;
  const chips = [1000n, 2500n, 5000n].map(a => `<button data-act="amt-${a}" aria-pressed="${a === s.amount}">${usd(a).replace('.00', '')}</button>`).join('');
  const from = Object.keys(STOCKS).map(t => `<button data-act="sfrom-${t}" aria-pressed="${t === s.from}" ${t === s.to ? 'disabled' : ''}>${t}</button>`).join('');
  const to = ['USDC', ...Object.keys(STOCKS)].map(t => `<button data-act="sto-${t}" aria-pressed="${t === s.to}" ${t === s.from ? 'disabled' : ''}>${t === 'USDC' ? 'Dollars' : t}</button>`).join('');
  const gets = s.to === 'USDC' ? `${usd(s.amount)} in USDC` : `${sh(s.amount * 1_000000n / STOCKS[s.to].priceE2)} ${s.to}`;
  return `<div class="app on">${capTop(st, 'Send')}
    <div class="hdr-mid"><span class="avatar" data-c="5">K</span><small>To @kofi</small><span class="money money-lg">${usdParts(s.amount)}</span></div></header>
  <div class="body">
    <div class="panel panel-pad" style="display:grid;gap:10px"><div class="amt-chips">${chips}</div>
      <div class="lbl" style="padding:0"><span>Pay from</span></div><div class="seg">${from}</div>
      <div class="lbl" style="padding:0"><span>Kofi gets</span></div><div class="seg" style="grid-template-columns:repeat(4,1fr)">${to}</div></div>
    <div class="panel"><div class="preview">
      <div class="line"><span>Sell</span><b>${sh(q.sell, true)} ${s.from}</b></div>
      <div class="line"><span>Pouch fee · 0.5%</span><b>${usd(q.fee)}</b></div>
      <div class="line"><span>Kofi gets</span><b>${gets}</b></div></div>
      <div class="keep"><span>You keep</span><b>${sh(q.keep)} ${s.from}<small>${usd(valueOf(s.from, q.keep))}</small></b></div></div>
    ${ahNotice(st, s.from, 'send')}
  </div>
  <div class="cta"><button class="btn btn-primary btn-block btn-lg" data-act="${expired ? 'requote' : 'confirm'}" ${!expired && !needOk ? 'disabled' : ''}>${expired ? 'Get a new quote' : 'Send ' + usd(s.amount)}</button>
    <p class="note">${timer(st)} · Pouch pays the network fee</p></div>
  ${sheet(st, '@kofi', s.amount)}</div>`;
}

function sheet(st, who, amount) {
  return `<div class="scrim${st.sheet ? ' on' : ''}" data-act="sheet-close"></div><div class="sheet${st.sheet === 'on' ? ' on' : ''}" role="dialog" aria-label="Confirm with passkey">
    <span class="grab"></span><div class="center" style="display:grid;gap:10px;justify-items:center;padding:6px 0 4px">
    <span class="land" style="background:var(--color-bg-control);color:var(--color-text-primary);width:64px;height:64px;margin:0">${ic('passkey')}</span>
    <b style="font-size:17px;font-weight:500">Confirm with your passkey</b><span class="muted" style="font-size:14px;color:var(--color-text-secondary)">${who === '@kofi' ? 'Send' : 'Pay'} ${usd(amount)} to ${who}. In the app your device asks for Face ID or your fingerprint.</span>
    <button class="btn btn-primary btn-block btn-lg" data-act="sign">Use passkey</button><button class="btn btn-ghost btn-block" data-act="sheet-close">Cancel</button></div></div>`;
}

function working(st) {
  const r = st.receipt;
  const steps = [`Selling ${r.sold} ${r.from}`, `Sending to ${r.who}`, 'Confirming onchain'];
  return `<div class="app on">${capTop(st, r.kind === 'pay' ? 'Paying' : 'Sending', false)}<div style="height:8px"></div></header>
  <div class="body" style="justify-content:center"><div class="panel panel-pad" style="display:grid;gap:18px">
    <div class="cascade">${tk(r.from)}<span class="dots" aria-hidden="true"><i></i><i></i><i></i></span><span class="tk" style="background:var(--color-accent-solid);color:var(--color-accent-on-solid)">$</span><span class="dots" aria-hidden="true"><i></i><i></i><i></i></span><span class="avatar" data-c="${r.c}">${r.who.replace('@', '')[0].toUpperCase()}</span></div>
    <div class="steps">${steps.map((s, i) => `<div class="step" data-state="${i < st.step ? 'done' : i === st.step ? 'now' : 'todo'}"><span class="dot">${i < st.step ? ic('check') : ''}</span>${s}</div>`).join('')}</div>
  </div></div></div>`;
}

function confirmed(st) {
  const r = st.receipt;
  return `<div class="app on">${capTop(st, 'Receipt', false)}<div style="height:8px"></div></header>
  <div class="body"><div class="panel panel-pad center" style="display:grid;gap:4px;justify-items:center">
    <span class="land go">${ic('check')}</span><span style="color:var(--color-text-secondary)">${r.kind === 'pay' ? 'Paid' : 'Sent to'} ${r.who}</span>
    <span class="money money-lg">${usdParts(r.amount)}</span><span class="chip chip-paid">${ic('check')}Confirmed · 2 s</span></div>
    <div class="panel"><div class="preview">
      <div class="line"><span>Sold</span><b>${r.sold} ${r.from}</b></div><div class="line"><span>They got</span><b>${r.gets}</b></div>
      <div class="line"><span>Pouch fee</span><b>${usd(r.fee)}</b></div><div class="line"><span>OKLink</span><b style="color:var(--color-text-secondary)">Not in the simulator</b></div></div>
      <div class="keep"><span>You keep</span><b>${r.keep} ${r.from}</b></div></div></div>
  <div class="cta"><button class="btn btn-primary btn-block btn-lg" data-act="home">Done</button></div></div>`;
}

const VIEWS = { home, pay: payScreen, send: sendScreen, working, confirmed };

/* ---------- hero: stock cards floating on the sky (sample prices; the live site reads them from the price API) ---------- */
MK.pre = ['pre', 'Pre-market']; GAP_BPS.pre = 36n;
const TICK = [
  { t: 'AAPL', n: 'Apple', p: 22741n, ch: 84, x: '5%', y: '16%', z: 18, d: '6.5s' },
  { t: 'NVDA', n: 'Nvidia', p: 14120n, ch: 152, x: '10%', y: '50%', z: 30, d: '7.5s' },
  { t: 'TSLA', n: 'Tesla', p: 34104n, ch: -63, r: '5%', y: '13%', z: 24, d: '7s' },
  { t: 'MSFT', n: 'Microsoft', p: 43812n, ch: 41, r: '9.5%', y: '47%', z: 14, d: '6s' },
  { t: 'GOOGL', n: 'Alphabet', p: 17653n, ch: 118, x: '17%', y: '82%', z: 22, d: '8s' },
];
function spark(seed, up) {   // a deterministic squiggle for the card's line; shape only, not data
  let v = 50, r = seed; const pts = [];
  for (let i = 0; i < 28; i++) { r = (r * 9301 + 49297) % 233280; v += (r / 233280 - 0.5) * 14 + (up ? 0.9 : -0.9); pts.push(v); }
  const mn = Math.min(...pts), mx = Math.max(...pts);
  return pts.map((y, i) => `${i ? 'L' : 'M'}${(i * 100 / 27).toFixed(1)} ${(27 - (y - mn) / (mx - mn) * 25).toFixed(1)}`).join(' ');
}
const tcard = (c, i, dup) => `<div class="tcard${dup ? ' dup' : ''}" ${dup ? 'aria-hidden="true"' : ''} style="--i:${i};--z:${c.z};--d:${c.d};${c.x ? `--x:${c.x};` : ''}${c.r ? `--r:${c.r};` : ''}--y:${c.y}">
  <div class="tcard-in"><div class="top">${tk(c.t)}<span class="nm"><b>${c.t}</b><small>Tracks ${c.n}</small></span><span class="px"><b>${usd(c.p)}</b><small class="${c.ch >= 0 ? 'up' : 'dn'}">${c.ch >= 0 ? '+' : '−'}${(Math.abs(c.ch) / 100).toFixed(2)}%</small></span></div>
  <svg viewBox="0 0 100 28" preserveAspectRatio="none" aria-hidden="true"><path d="${spark(i * 7919 + 13, c.ch >= 0)}" stroke="rgb(237 241 244 / 0.62)"/></svg></div></div>`;
const tickers = $('#tickers');
tickers.innerHTML = `<div class="tickers-track">${TICK.map((c, i) => tcard(c, i)).join('')}${TICK.map((c, i) => tcard(c, i, true)).join('')}</div>`;
if (matchMedia('(hover: hover)').matches && !reduce) {
  hero.addEventListener('pointermove', e => {
    if (innerWidth < 1200) return;
    const r = hero.getBoundingClientRect();
    tickers.style.setProperty('--px', (((e.clientX - r.left) / r.width - 0.5) * -2).toFixed(3));
    tickers.style.setProperty('--py', (((e.clientY - r.top) / r.height - 0.5) * -2).toFixed(3));
  });
  hero.addEventListener('pointerleave', () => { tickers.style.setProperty('--px', '0'); tickers.style.setProperty('--py', '0'); });
}

/* ---------- sky cards: lift, tilt toward the pointer, and a soft shine where it is ---------- */
$$('.skycard').forEach(c => c.insertAdjacentHTML('beforeend', '<span class="shine" aria-hidden="true"></span>'));
if (matchMedia('(hover: hover)').matches && !reduce) $$('.skycard').forEach(c => {
  c.addEventListener('pointermove', e => {
    const r = c.getBoundingClientRect(), x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
    c.classList.add('tilting');
    c.style.setProperty('--ry', `${((x - 0.5) * 8).toFixed(2)}deg`); c.style.setProperty('--rx', `${((0.5 - y) * 6).toFixed(2)}deg`);
    c.style.setProperty('--mx', `${(x * 100).toFixed(1)}%`); c.style.setProperty('--my', `${(y * 100).toFixed(1)}%`);
  });
  c.addEventListener('pointerleave', () => { c.classList.remove('tilting'); c.style.removeProperty('--rx'); c.style.removeProperty('--ry'); });
});

/* ---------- hero phone: Home under the live sky; a payment lands in Today, on a loop ---------- */
const heroScr = $('#heroScreen');
let heroT = [], heroOn = false;
function heroRun() {
  heroT.forEach(clearTimeout); heroT = [];
  const st = { ...fresh(), mkt: live, hold: { ...START } };
  heroScr.innerHTML = home(st);
  const app = $('.app', heroScr); app.inert = true; app.setAttribute('aria-hidden', 'true');
  if (reduce) return;
  app.classList.add('fade-swap');
  const at = (ms, f) => heroT.push(setTimeout(f, ms));
  const countTo = (a, b) => {
    const el = $('[data-bal]', app), t0 = performance.now(), D = 900;
    const step = now => { const k = Math.min(1, (now - t0) / D), e = 1 - (1 - k) ** 3;
      el.innerHTML = usdParts(a + (b - a) * BigInt(Math.round(e * 1000)) / 1000n); if (k < 1) requestAnimationFrame(step); };
    requestAnimationFrame(step);
  };
  const pay = (who, c, from, amount) => {
    const before = spendable(st), q = quote(st, amount, from, st.mkt);
    st.hold[from] = q.keep; countTo(before, spendable(st));
    const row = $(`.row[data-t="${from}"]`, app);
    if (row) { $('small', row).textContent = `Tracks ${STOCKS[from].name} · ${sh(st.hold[from])}`; $('.row-end', row).textContent = usd(valueOf(from, st.hold[from]));
      row.classList.remove('flash'); void row.offsetWidth; row.classList.add('flash'); }
    const today = $('.today', app); $('.empty', today)?.remove();
    $('.lbl', today).insertAdjacentHTML('afterend', actRow({ who, c, from, amount }, 'new'));
  };
  at(1500, () => $('.rq', app)?.classList.add('pressed'));
  at(2000, () => { $('.rq-wrap', app)?.classList.add('gone'); pay('Café Mila', 3, 'AAPL', 2400n); });
  at(5400, () => pay('@kofi', 5, 'TSLA', 2500n));
  at(9600, () => { if (heroOn) heroRun(); });
}
heroRun();
if (!reduce) new IntersectionObserver(([e]) => {
  if (e.isIntersecting && !heroOn) { heroOn = true; heroRun(); }
  else if (!e.isIntersecting) { heroOn = false; heroT.forEach(clearTimeout); heroT = []; }
}).observe(heroScr);

/* ---------- How it works: each card rises over the last; the last steps aside and dims ---------- */
const demo = { ...fresh(), mkt: 'open', pay: { from: 'AAPL', consent: false } };
(() => {
  const q = quote(demo, 2400n, 'AAPL', 'open');
  const rc = { kind: 'pay', who: 'Café Mila', c: 3, from: 'AAPL', sold: sh(q.sell, true), keep: sh(q.keep), amount: 2400n, fee: q.fee, gets: '$24.00 in USDC' };
  const pay = payScreen({ ...demo, screen: 'pay' });
  $('#howS1').innerHTML = pay.replace('class="app on"', 'class="app on hl-seg"');
  $('#howS2').innerHTML = pay.replace('class="app on"', 'class="app on hl-keep"');
  $('#howS3').innerHTML = working({ ...demo, receipt: rc, step: 1 }) + confirmed({ ...demo, receipt: rc }).replace('class="app on"', 'class="app"');
  $$('#stack .app').forEach(a => { a.inert = true; a.setAttribute('aria-hidden', 'true'); });
  const keepBody = $('#howS2 .body'); requestAnimationFrame(() => { keepBody.scrollTop = keepBody.scrollHeight; });
  const s3apps = $$('#howS3 .app'), s3show = i => s3apps.forEach((a, j) => a.classList.toggle('on', j === i));
  if (reduce) { s3show(1); return; }

  const stack = $('#stack'), cards = $$('.hcard', stack), N = cards.length, bars = $$('.hprog i');
  let cur = 0, raf = 0, s3 = null, s3Done = false;
  const target = () => {
    const total = stack.offsetHeight - innerHeight, raw = Math.min(1, Math.max(0, -stack.getBoundingClientRect().top / total));
    return Math.min(N - 1, Math.max(0, raw * (N + 0.3) - 0.45));
  };
  function paint(p) {
    const vh = innerHeight, side = Math.min(90, innerWidth * 0.07);
    cards.forEach((c, i) => {
      const d = p - i;
      if (d < 0) {
        const e = Math.min(1, -d);
        c.style.transform = `translate3d(0, ${(e * vh * 0.95).toFixed(1)}px, 0) scale(${(1 - e * 0.08).toFixed(4)}) rotate(${(e * 3).toFixed(2)}deg)`;
        c.style.setProperty('--dim', '0');
      } else {
        c.style.transform = `translate3d(${(-d * side).toFixed(1)}px, ${(-d * 26).toFixed(1)}px, 0) scale(${(1 - d * 0.07).toFixed(4)}) rotate(${(-d * 2.2).toFixed(2)}deg)`;
        c.style.setProperty('--dim', Math.min(0.55, d * 0.45).toFixed(3));
      }
      c.style.zIndex = String(10 + i);
      c.style.visibility = d <= -1 ? 'hidden' : '';
    });
    bars.forEach((b, i) => b.style.setProperty('--f', Math.max(0, Math.min(1, p - i + 1)).toFixed(3)));
    if (p > 1.6 && !s3Done) {
      s3Done = true; clearTimeout(s3);
      s3 = setTimeout(() => { s3show(1); const land = $('.land', s3apps[1]); land.classList.remove('go'); void land.offsetWidth; land.classList.add('go'); }, 1200);
    }
    if (p < 1.3 && s3Done) { s3Done = false; clearTimeout(s3); s3show(0); }
  }
  function loop() {
    const t = target(); cur += (t - cur) * 0.14;
    if (Math.abs(t - cur) < 0.0005) cur = t;
    paint(cur);
    raf = cur !== t ? requestAnimationFrame(loop) : 0;
  }
  const kick = () => { if (!raf) raf = requestAnimationFrame(loop); };
  addEventListener('scroll', kick, { passive: true }); addEventListener('resize', kick);
  cur = target(); paint(cur);
})();

/* ---------- FAQ: one answer open at a time ---------- */
$$('.qa button').forEach(b => b.addEventListener('click', () => {
  const qa = b.closest('.qa'), open = !qa.classList.contains('open');
  $$('.qa.open').forEach(o => { if (o !== qa) { o.classList.remove('open'); $('button', o).setAttribute('aria-expanded', 'false'); } });
  qa.classList.toggle('open', open); b.setAttribute('aria-expanded', String(open));
}));

/* ---------- the live simulator ---------- */
const sim = $('#sim');
let tick = null;
let lastScreen = '';
function render() {
  const keep = lastScreen === S.screen ? ($('.body', sim)?.scrollTop || 0) : 0;
  sim.innerHTML = VIEWS[S.screen](S); lastScreen = S.screen;
  const body = $('.body', sim); if (body) body.scrollTop = keep;
  if (S.sheet === true) requestAnimationFrame(() => requestAnimationFrame(() => { S.sheet = 'on'; $('.sheet', sim)?.classList.add('on'); }));
  $$('#mktOpts button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.m === S.mkt)));
  $$('.task').forEach(b => b.dataset.done = String(!!S.done[b.dataset.task]));
}
function startQuote() {
  clearInterval(tick); S.ttl = 30;
  tick = setInterval(() => {
    if (!(S.screen === 'pay' || S.screen === 'send') || S.sheet) return;
    S.ttl = Math.max(0, S.ttl - 1);
    const t = $('.timer', sim); if (t) t.outerHTML = timer(S);
    if (S.ttl === 0) render();
  }, 1000);
}
function go(screen) { S.screen = screen; S.sheet = false; lastScreen = ''; if (screen === 'pay' || screen === 'send') startQuote(); render(); }
function flashChanged() { if (reduce) return; $$('.preview .line', sim).forEach(l => l.classList.add('flash')); }

function finish() {
  const kind = S.screen, isPay = kind === 'pay';
  const from = isPay ? S.pay.from : S.send.from, amount = isPay ? 2400n : S.send.amount;
  const q = quote(S, amount, from, S.mkt);
  const to = isPay ? 'USDC' : S.send.to;
  S.receipt = { kind, who: isPay ? 'Café Mila' : '@kofi', c: isPay ? 3 : 5, from, sold: sh(q.sell, true), keep: sh(q.keep), amount, fee: q.fee,
    gets: to === 'USDC' ? `${usd(amount)} in USDC` : `${sh(amount * 1_000000n / STOCKS[to].priceE2)} ${to}` };
  S.hold[from] = q.keep;
  S.activity.unshift({ who: S.receipt.who, c: S.receipt.c, from, amount });
  S.done[isPay ? 'pay' : (S.send.to === 'USDC' ? 'send' : 'swap')] = true;
  clearInterval(tick); S.sheet = false; S.step = 0; S.screen = 'working'; render();
  const adv = () => { S.step++; if (S.step < 3) { render(); setTimeout(adv, reduce ? 50 : 750); } else { S.screen = 'confirmed'; render(); } };
  setTimeout(adv, reduce ? 50 : 750);
}

sim.addEventListener('click', e => {
  const el = e.target.closest('[data-act]'); if (!el || el.disabled) return;
  const a = el.dataset.act;
  if (a === 'home') { clearInterval(tick); S.toast = ''; go('home'); }
  else if (a === 'go-pay') { if (S.done.pay) { S.toast = 'Café Mila is paid. Try sending to @kofi.'; render(); setTimeout(() => { S.toast = ''; render(); }, 2600); } else go('pay'); }
  else if (a === 'go-send') go('send');
  else if (a === 'not-here') { S.toast = 'That part is in the app. Here you can pay and send.'; render(); setTimeout(() => { S.toast = ''; render(); }, 2600); }
  else if (a.startsWith('from-')) { S.pay.from = a.slice(5); render(); flashChanged(); }
  else if (a.startsWith('sfrom-')) { S.send.from = a.slice(6); render(); flashChanged(); }
  else if (a.startsWith('sto-')) { S.send.to = a.slice(4); render(); flashChanged(); }
  else if (a.startsWith('amt-')) { S.send.amount = BigInt(a.slice(4)); render(); flashChanged(); }
  else if (a === 'requote') { startQuote(); render(); flashChanged(); }
  else if (a === 'confirm') { S.sheet = true; render(); }
  else if (a === 'sheet-close') { S.sheet = false; render(); }
  else if (a === 'sign') { el.disabled = true; el.textContent = 'Checking…'; setTimeout(finish, reduce ? 50 : 600); }
});
sim.addEventListener('change', e => {
  const a = e.target.dataset.act;
  if (a === 'consent-pay') S.pay.consent = e.target.checked;
  if (a === 'consent-send') S.send.consent = e.target.checked;
  render();
});
$$('#mktOpts button').forEach(b => b.addEventListener('click', () => { S.mkt = b.dataset.m; S.pay.consent = false; S.send.consent = false; if (S.screen === 'pay' || S.screen === 'send') startQuote(); render(); flashChanged(); }));
$$('.task').forEach(b => b.addEventListener('click', () => {
  const t = b.dataset.task;
  if (t === 'pay') { if (S.done.pay) { S.hold = { ...START }; S.done.pay = false; S.activity = S.activity.filter(x => x.who !== 'Café Mila'); } S.pay.consent = false; go('pay'); }
  if (t === 'send') { S.send = { amount: 2500n, from: 'TSLA', to: 'USDC', consent: false }; go('send'); }
  if (t === 'swap') { S.send = { amount: 2500n, from: 'TSLA', to: 'NVDA', consent: false }; go('send'); }
  if (innerWidth < 900) sim.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'center' });
}));
$('#reset').addEventListener('click', () => { clearInterval(tick); S = fresh(); render(); });
render();
})();
