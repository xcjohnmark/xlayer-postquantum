// Screens round 2: the six screen sets the build plan still needed. Imported by build.mjs, which passes its helpers.
// Sample data. Prices: AAPL $227.41, NVDA $141.20, TSLA $341.04, MSFT $478.20. NGN rate 1,548 per USD.
export function round2(h) {
  const { I, SYMBOL, WORDMARK, $, tk, btn, bar, back, close, market, phone, tablet, desktop, tabbar, rail, side, shot, flowSec, passkeySheet } = h;
  const light = html => html.replace('class="dev ', 'data-theme="light" class="dev ');
  const card = inner => `<section class="card">${inner}</section>`;
  const lines = (rows, cls = '') => `<section class="card ${cls}"><div class="preview">${rows.map(([k, v, c = '']) => `<div class="line ${c}"><span>${k}</span><b>${v}</b></div>`).join('')}</div></section>`;
  const keep = (a, b) => `<div class="keep" style="align-self:stretch"><span>You keep</span><b>${a}<small>${b}</small></b></div>`;
  const big = (n, unit = '') => `<span class="money" style="font-size:var(--text-amount-lg)">${n}${unit ? `<span class="unit" style="font:400 .42em var(--font-sans);color:var(--color-text-secondary);margin-left:.25em">${unit}</span>` : ''}</span>`;
  const usd = (w, c) => `<span class="money" style="font-size:var(--text-amount-lg)">${w}<span class="cents">.${c}</span></span>`;
  const av = (l, c, s = 40) => `<span class="avatar" data-c="${c}" style="width:${s}px;height:${s}px;font-size:${Math.round(s * .4)}px">${l}</span>`;
  const row = (lead, title, sub, end = I('next', 'regular', 'icon muted'), cls = '') => `<a class="row ${cls}">${lead}<span class="row-main"><b>${title}</b>${sub ? `<small>${sub}</small>` : ''}</span>${typeof end === 'string' ? `<span class="row-end">${end}</span>` : ''}</a>`;
  const path = (a, b) => `<div class="path">${tk(a, 'tk-sm')}<b>${a}</b>${I('arrow')}<span class="usd">$</span>${I('arrow')}${tk(b, 'tk-sm')}<b>${b}</b></div>`;
  const timer = (p, t) => `<b class="timer"><span class="ring" style="--p:${p}"></span>${t}</b>`;
  const sw = (on = false) => `<input type="checkbox" class="switch" role="switch"${on ? ' checked' : ''}>`;
  const radio = on => `<span class="radio${on ? ' on' : ''}" aria-hidden="true"></span>`;
  const mweb = (url, inner, theme = 'light') => phone(`<div class="scr scr-web">${inner}</div><div class="mweb-bar"><span class="mweb-url">${I('lock')}${url}</span></div>`);

  // ===================================================================== FLOW 6: Send, recipient gets a different stock
  const sendAmt = phone(`<div class="scr scr-pad">${bar(close, 'Send')}<div class="body stack">
    <div class="between"><button class="pill-sel">${tk('NVDA', 'tk-sm')}From NVDA · suggested${I('expand')}</button>${market('open', 'Open')}</div>
    <div class="center"><div class="segmented" role="group" aria-label="Amount in"><button aria-pressed="true">Dollars</button><button aria-pressed="false">NVDA shares</button></div></div>
    <div class="amount-big"><span class="money">$50<span class="caret"></span></span><div class="muted small" style="margin-top:6px">≈ ₦77,400</div></div>
    <div class="grow"></div><div class="keypad">${['1', '2', '3', '4', '5', '6', '7', '8', '9', '.', '0'].map(k => `<button>${k}</button>`).join('')}<button aria-label="Delete">${I('backspace', 'regular', 'icon-lg')}</button></div>
    </div><div class="foot">${btn('Continue', 'btn-primary btn-lg btn-block')}</div></div>`);
  const lucasCard = `<div class="resolved">${'<div class="hstack">' + av('L', 6) + '<span class="grow"><b>@lucas</b> <span class="chip" style="min-height:22px;margin-left:4px">Pouch</span><br><span class="addr"><b>0x2C7e</b>91fa04b6e3d82c15a9f0<b>D3b9</b></span></span></div>'}
    <div class="deliver">${I('info')}<span>@lucas receives <b>AAPL</b>, as they chose. Pouch converts your NVDA to AAPL in the same transaction.</span></div>
    ${path('NVDA', 'AAPL')}</div>`;
  const sendTo2 = phone(`<div class="scr scr-pad">${bar(back, 'Send to')}<div class="body stack">
    <div class="input" style="border-color:var(--color-text-primary);box-shadow:0 0 0 1px var(--color-text-primary)">${I('search')}<input value="lucas" aria-label="Pouch name or address"></div>
    ${lucasCard}<p class="sec-title">Recent</p>${card(row(av('K', 7), '@kofi', 'Receives AAPL') + row(av('C', 3), 'Café Mila', 'Receives cash'))}
    </div><div class="foot">${btn('Continue', 'btn-primary btn-lg btn-block')}</div></div>`);
  const srcRow = (t, sub, on, tag = '') => `<a class="row">${radio(on)}${tk(t, 'tk-sm')}<span class="row-main"><b>${t}${tag}</b><small>${sub}</small></span></a>`;
  const sources = `<section class="card">${row(`<span class="tk">${I('coins')}</span>`, 'Cash', 'No cash in this wallet', '<span class="muted small">$0.00</span>')}
    ${srcRow('NVDA', 'Sells 0.3559 of 18.00', true, ' <span class="chip" style="min-height:20px;font-size:11px;margin-left:6px">Suggested</span>')}
    ${srcRow('AAPL', 'Sends 0.2198 of 21.40 as it is', false, ' <span class="chip chip-paid" style="min-height:20px;font-size:11px;margin-left:6px">No conversion</span>')}
    ${srcRow('TSLA', 'Sells 0.1474 of 3.00', false)}</section>`;
  const sendSrc = phone(`<div class="scr scr-pad dim">${bar(back, 'Send to')}<div class="body stack">${lucasCard}</div></div><div class="f-scrim"></div>
    <div class="f-sheet"><i class="grab"></i><div class="between"><b style="font-size:1.125rem">Pay from</b><button class="btn btn-ghost" style="min-height:36px">Split</button></div>${sources}
    <p class="tiny muted" style="margin:0">Paying from AAPL needs no conversion and no price check. Change the order in Settings → Spending.</p>${btn('Use NVDA', 'btn-primary btn-lg btn-block')}</div>`);
  const prev6Rows = [['Sell', '0.3559 NVDA at $141.19'], ['Price', '0.01% below reference'], ['Buy for @lucas', '0.2198 AAPL at $227.41'], ['They receive', '0.2198 AAPL · $50.00'], ['Pouch fee (0.5%)', '$0.25'], ['Network fee', 'under $0.01'], ['Note', 'Happy birthday!'], ['Price held for', timer(.6, '0:18')]];
  const prev6Body = `<div class="center stack gap-2" style="padding:4px 0"><span class="muted small">You pay</span>${usd('$50', '00')}${path('NVDA', 'AAPL').replace('class="path"', 'class="path" style="margin:4px auto 0"')}</div>${lines(prev6Rows)}${keep('17.6441 NVDA', '$2,491.35')}`;
  const send6Prev = phone(`<div class="scr scr-pad">${bar(back, 'Check and send')}<div class="body stack gap-3">${prev6Body}</div><div class="foot">${btn('Send $50.00', 'btn-primary btn-lg btn-block')}</div></div>`);
  const send6Done = phone(`<div class="scr scr-pad">${bar('<span class="sp"></span>', '', close)}<div class="body stack center" style="justify-content:center;gap:14px">
    <img src="../system/assets/spots/paid.svg" width="132" height="132" alt=""><h2 class="title">Sent</h2>${usd('$50', '00')}<p style="margin:0">@lucas received <b>0.2198 AAPL</b></p>
    <div class="steps" style="text-align:left;width:100%;max-width:300px"><div class="step" data-state="done"><span class="dot">${I('check')}</span>Sold 0.3559 NVDA</div><div class="step" data-state="done"><span class="dot">${I('check')}</span>Bought 0.2198 AAPL</div><div class="step" data-state="done"><span class="dot">${I('check')}</span>Delivered to @lucas · one transaction</div></div>
    ${keep('17.6441 NVDA', '$2,491.35')}</div><div class="foot">${btn('Receipt', 'btn-lg btn-block', 'receipt')}${btn('Done', 'btn-primary btn-lg btn-block')}</div></div>`);
  const lucasSide = phone(`<div class="scr scr-pad">${bar(back, 'Received')}<div class="f-toast" style="top:56px;width:94%"><span class="toast" style="width:100%;border-radius:22px;padding:12px 14px;align-items:flex-start">${SYMBOL('icon-lg')}<span class="grow small"><b>Pouch</b> · now<br>You received 0.2198 AAPL ($50.00) from @amara · Happy birthday!</span></span></div>
    <div class="body stack gap-3"><div class="center stack gap-2">${av('A', 5, 56)}<b>From @amara</b>${big('+0.2198', 'AAPL')}<span class="muted small">$50.00 · “Happy birthday!”</span><span class="chip chip-paid">${I('check')}Received</span></div>
    ${lines([['Into', 'AAPL, your choice'], ['They paid with', 'NVDA (converted)'], ['Fees', 'None for you'], ['Date', 'Thu 10 Dec, 3:05 PM']])}
    <p class="small muted center" style="margin:0">Lucas’s view. Receiving is free and needs no signature.</p></div></div>`);
  const send6Tab = tablet(`${rail('pay')}<div class="scr with-rail scr-pad"><div class="body stack" style="padding-top:12px;opacity:.35">${bar(close, 'Send')}</div></div><div class="f-scrim"></div>
    <div class="f-dialog wide" style="width:760px"><div>${bar(back, 'Check and send')}${prev6Body.replace('class="keep"', 'class="keep" style="margin-top:auto"')}${btn('Send $50.00', 'btn-primary btn-lg btn-block', 'passkey')}</div><div><b>Pay from</b>${sources}<p class="tiny muted" style="margin:0">Paying from AAPL needs no conversion.</p></div></div>`);
  const send6Desk = desktop('/send', `${side('pay')}<div class="page with-side"><div class="page-in" style="max-width:1040px"><div class="crumb">Home ${I('next')} <b>Send</b></div><h1 class="title">Send</h1>
    <div class="cols" style="grid-template-columns:1fr 420px"><div class="stack gap-4"><div class="panel">
      <div class="field"><label>Amount</label><div class="input"><span class="unit">$</span><input value="50.00"><span class="unit">USD</span></div><span class="hint">≈ ₦77,400</span></div>
      <div class="field"><label>To</label><div class="input">${I('search')}<input value="@lucas"></div></div>${lucasCard.replace(path('NVDA', 'AAPL'), '')}</div>
      <div class="panel"><div class="between"><h3>Pay from</h3><button class="btn btn-ghost" style="min-height:34px">Split across stocks</button></div>${sources.replace('<section class="card">', '<section>')}</div></div>
    <div class="panel" style="background:var(--color-bg-sheet);position:sticky;top:0"><div class="between"><h3>Preview</h3>${market('open', 'Open')}</div>${prev6Body.replace('<section class="card ">', '<section>')}${btn('Send $50.00', 'btn-primary btn-lg btn-block', 'passkey')}</div></div></div></div>`);
  const flow6 = flowSec(6, 'convert', 'Send when they want a different stock',
    'Thursday afternoon, market open. Amara sends Lucas $50 for a birthday. Lucas set Pouch to receive AAPL, and Amara’s spending order starts with NVDA, so one transaction sells NVDA, buys AAPL and delivers it. Amara never chooses what Lucas gets.',
    [shot(sendAmt, '1 · Amount in dollars', 'Typed in dollars with the local amount under it. The source is suggested from the spending order.'),
     shot(sendTo2, '2 · Recipient', 'The Pouch name resolves, and the card states the conversion plainly with a NVDA → $ → AAPL path.'),
     shot(sendSrc, '3 · Pay from', 'Change sources. Each option says exactly how much it uses, and AAPL is flagged as needing no conversion. Split spreads it across stocks.'),
     shot(send6Prev, '4 · Preview, two legs', 'Both legs with their prices, the gap to the reference, what Lucas receives, the fee, the quote timer and what Amara keeps.'),
     shot(send6Done, '5 · Sent', 'All three steps happened in one transaction, so they confirm together.'),
     shot(lucasSide, '6 · What Lucas sees', 'Lucas gets the stock they chose, a notification with the note, and no fee.')],
    [shot(send6Tab, 'Preview with sources', 'A wide dialog: the preview on the left, the source picker beside it, so changing a source updates the preview in place.')],
    [shot(send6Desk, 'Send page', 'Amount, recipient and note, then the source picker, with the live preview pinned on the right.')]);

  // ===================================================================== FLOW 7: Pay page for people without Pouch (light)
  const ADDR = `<span class="addr" style="color:inherit"><b>0x41c9</b>…<b>3e7A</b></span>`;
  const TO = `<span class="hstack" style="gap:6px"><b>@chidi</b>${ADDR}</span>`;
  const REQ = `<div class="stack center gap-2"><span class="avatar" data-c="4" style="width:56px;height:56px;font-size:22px">C</span><span class="muted small"><b style="color:var(--color-text-primary)">@chidi</b> · ${ADDR} requests</span>${usd('$350', '00')}<span>MacBook Air, 13 inch</span></div>`;
  const reqFacts = `<section class="card"><div class="kv" style="padding:14px 16px">${[['Chidi receives', 'NVDA, about 2.479'], ['To', TO], ['Expires', 'Mon 21 Dec'], ['Request', 'Signed by Chidi’s wallet']].map(([k, v]) => `<span>${k}</span><b>${v}</b>`).join('')}</div></section>`;
  const pageHead = `<div class="between" style="padding:6px var(--gutter) 0"><span style="width:76px;color:var(--color-text-primary)">${WORDMARK}</span>${market('pre', 'Pre-market')}</div>`;
  const pay7a = light(mweb('usepouch.xyz/pay/r_8hX2kq', `${pageHead}<div class="body stack gap-4" style="padding-top:22px">${REQ}${reqFacts}
    <div class="stack gap-2">${btn('Connect a wallet to pay', 'btn-primary btn-lg btn-block', 'connect')}${btn('Open in Pouch', 'btn-lg btn-block')}</div>
    <p class="tiny muted center" style="margin:0">Pay from USDC or Coinbase stock tokens on Base. Not available to US persons.</p></div>`));
  const wallets = ['Coinbase Smart Wallet', 'MetaMask', 'Rabby', 'Coinbase Wallet', 'WalletConnect'];
  const walletList = card(wallets.map((w, i) => row(`<span class="avatar" data-c="${[5, 2, 6, 5, 4][i]}" style="border-radius:12px">${w[0]}</span>`, w, i === 4 ? 'Any wallet app, by QR code' : '')).join(''));
  const pay7b = light(mweb('usepouch.xyz/pay/r_8hX2kq', `${pageHead}<div class="body stack gap-4 dim" style="padding-top:22px">${REQ}</div><div class="f-scrim"></div>
    <div class="f-sheet" style="bottom:0"><i class="grab"></i><b style="font-size:1.125rem">Connect a wallet</b>${walletList}<p class="tiny muted" style="margin:0">Pouch only reads your balances. Nothing moves until you confirm in your wallet.</p></div>`));
  const p7rows = (c = '') => [['Pay from', `<span class="hstack" style="gap:6px"><span class="tk tk-sm">$</span>USDC · 820.00</span>`], ['To', TO], ['Price', '$141.36 · 0.11% above reference', c], ['Chidi receives', '2.4787 NVDA · $350.00'], ['Pouch fee (0.5%)', '$1.75'], ['Network fee', 'under $0.01, in ETH'], ['Price held for', timer(.3, '0:09')]];
  const consentPre = on => `<div class="banner banner-warning small">${I('market-pre')}<span><b>Pre-market.</b> NVDA is bought at the pre-market trading price, 0.11% above Friday’s close.</span></div>
    <label class="consent"><input type="checkbox"${on ? ' checked' : ''}><span><b>I accept after-hours pricing</b><small>You pay at most $352.14.</small></span></label>`;
  const p7mob = [['You pay', '$352.14 USDC'], ['To', TO], ['Chidi receives', '2.4787 NVDA · $350.00'], ['Price', '$141.36 · 0.11% above Fri'], ['Fees', '$1.75 + under $0.01'], ['Price held for', timer(.3, '0:09')]];
  const pay7c = light(mweb('usepouch.xyz/pay/r_8hX2kq', `${pageHead}<div class="body stack gap-3" style="padding-top:14px">
    <div class="between small"><span class="hstack" style="gap:8px">${av('M', 2, 28)}<span>0x9e2D…41b8 · 820.00 USDC</span></span><a class="muted">Change</a></div>
    ${lines(p7mob)}<label class="consent"><input type="checkbox" checked><span><b>I accept after-hours pricing</b><small>Pre-market: NVDA costs 0.11% more than at Friday’s close.</small></span></label>${keep('467.86 USDC', 'in this wallet')}</div>
    <div class="foot" style="padding-bottom:12px">${btn('Pay $352.14 in MetaMask', 'btn-primary btn-lg btn-block')}</div>`));
  const pay7d = light(mweb('usepouch.xyz/pay/r_8hX2kq', `${pageHead}<div class="body stack center" style="justify-content:center;gap:14px">
    <img src="../system/assets/spots/paid.svg" width="128" height="128" alt=""><h2 class="title">Paid</h2>${usd('$350', '00')}<p style="margin:0">to <b>@chidi</b> · ${ADDR}<br>Chidi received 2.4787 NVDA</p>
    <span class="chip chip-paid">${I('check')}Confirmed · 2 s</span><a class="btn btn-ghost">${I('external')}View on Basescan</a>
    <section class="card card-pad" style="width:100%;text-align:left"><b>Hold stocks? Spend them like cash.</b><p class="small muted" style="margin:4px 0 12px">Pouch lets you pay anyone from Coinbase stock tokens, any hour.</p>${btn('Get Pouch', 'btn-block')}</section></div>`));
  const pay7e = light(mweb('usepouch.xyz/pay/r_8hX2kq', `${pageHead}<div class="body stack gap-3" style="padding-top:14px">
    <div class="banner small">${I('info')}<span>Your wallet can’t run the Pouch payment. You can send USDC directly instead.</span></div>
    <div class="qr-card" style="width:180px;padding:12px;box-shadow:0 0 0 1px var(--color-border-divider)">${h.qr(9)}</div>
    ${lines([['Send', '350.00 USDC'], ['To', '<span class="addr" style="color:inherit"><b>0x41c9</b>…<b>3e7A</b></span>'], ['Network', `<span class="hstack" style="gap:6px">${h.SQ}Base only</span>`]])}
    <div class="banner banner-warning small">${I('warning')}<span><b>Chidi will receive USDC, not NVDA,</b> and the request won’t show as paid: a direct transfer can’t carry the request ID. Other networks may be lost.</span></div>
    <div class="hstack">${btn('Copy address', 'grow', 'copy')}${btn('Copy amount', 'grow', 'copy')}</div></div>`));
  const pay7Tab = light(tablet(`<div class="scr scr-pad" style="align-items:center">${pageHead.replace('padding:6px var(--gutter) 0', 'padding:14px 28px 0;width:100%')}
    <div class="panel" style="width:520px;margin-top:40px;padding:28px;gap:18px">${REQ}${reqFacts}${lines(p7rows()).replace('Pay from', 'Pay from')}${consentPre(false)}${btn('Pay in MetaMask', 'btn-primary btn-lg btn-block" disabled data-x="')}<p class="tiny muted center" style="margin:0">Tick the box to pay before the market opens.</p></div></div>`));
  const pay7Desk = light(desktop('/pay/r_8hX2kq', `<div class="scr" style="background:var(--color-bg-page)"><div class="between" style="padding:18px 40px;border-bottom:1px solid var(--color-border-divider)"><span style="width:90px">${WORDMARK}</span><span class="hstack small">${market('pre', 'Pre-market · opens 9:30 AM ET')}<a class="btn" style="min-height:36px">Get Pouch</a></span></div>
    <div class="cols" style="grid-template-columns:1fr 460px;max-width:1080px;margin:36px auto 0;width:100%;padding:0 40px;gap:32px"><div class="stack gap-4">${REQ.replace('stack center gap-2', 'stack gap-2')}${reqFacts}
    <div class="banner small">${I('safe')}<span>This page only shows what Chidi signed. Your wallet will show the same amount and recipient before you confirm.</span></div></div>
    <div class="panel" style="gap:14px"><div class="between"><h3>Pay</h3><span class="hstack small" style="gap:8px">${av('M', 2, 26)}0x9e2D…41b8</span></div>${lines(p7rows()).replace('<section class="card ">', '<section>')}${consentPre(true)}${keep('467.86 USDC', 'in this wallet')}${btn('Pay $352.14 in MetaMask', 'btn-primary btn-lg btn-block')}<a class="small muted center">My wallet can’t do this: send USDC directly</a></div></div></div>`));
  const flow7 = flowSec(7, 'paypage', 'The pay page, for people without Pouch',
    'Monday 9:12 AM ET, before the market opens. Tunde doesn’t use Pouch. Tunde opens Chidi’s request link from flow 4 in a phone browser, connects MetaMask and pays from USDC; the same router buys NVDA for Chidi. The page is Pouch-branded and always light, like the SDK.',
    [shot(pay7a, '1 · The request', 'Who asks, how much, for what, and what Chidi receives. Two ways in: connect any Base wallet, or open Pouch.'),
     shot(pay7b, '2 · Connect a wallet', 'Wallets by initials, never logos. A line says connecting only reads balances.'),
     shot(pay7c, '3 · Preview and consent', 'The same preview rules as the app: the buy leg, the gap, the fee, consent before the market opens, and what stays in the wallet.'),
     shot(pay7d, '4 · Paid', 'Confirmed, with a Basescan link and one quiet invitation to try Pouch.'),
     shot(pay7e, 'Fallback · Plain USDC transfer', 'For wallets that can’t sign the Pouch call. It says honestly that Chidi gets USDC, not NVDA, and the request won’t be marked paid.')],
    [shot(pay7Tab, 'One centered card', 'Request, preview and consent in one column; Pay stays disabled until consent is ticked.')],
    [shot(pay7Desk, 'Request beside the payment', 'Request details and a safety note on the left; the connected wallet, preview and consent on the right.')]);

  // ===================================================================== FLOW 8: Demo shop with <PayWithStocks />
  const SHOE = `<svg viewBox="0 0 220 120" aria-hidden="true" style="width:100%;height:auto"><rect width="220" height="120" rx="18" fill="#EFE9E1"/><path d="M28 84c0-16 10-24 24-26l26-4c10-15 22-21 34-19l14 4c6 13 22 20 42 24 16 3 26 9 26 21z" fill="#D9573F"/><path d="M78 54l12 12M90 48l12 12M102 44l10 12" stroke="#F6EEE6" stroke-width="4" stroke-linecap="round"/><rect x="24" y="84" width="172" height="13" rx="6.5" fill="#FBF8F4" stroke="#D8CFC3" stroke-width="2"/></svg>`;
  const PWS = (cls = '') => `<button class="pws ${cls}">${SYMBOL('')}Pay with stocks</button>`;
  const shopHead = `<div class="shop-head"><b class="shop-logo">PASO</b><span class="hstack" style="gap:6px">${I('bag')}1</span></div>`;
  const shopSummary = `<div class="shop-item">${SHOE}<div><b>Paso Runner 2</b><br><small>Clay · size 42</small></div><b>$140.00</b></div>
    <div class="shop-kv"><span>Shipping</span><b>Free</b><span>Total</span><b>$140.00</b></div>`;
  const shopPay = `<p class="shop-sub">Pay with</p><button class="shop-btn">Card</button>${PWS()}<p class="pws-note">Spend Coinbase stock tokens. The shop receives dollars.</p>`;
  const shop8a = light(mweb('paso.example/checkout', `<div class="shop shop-m">${shopHead}<h1 class="shop-h">Checkout</h1>${shopSummary}${shopPay}</div>`));
  const shopReq = `<div class="hstack"><span class="avatar" data-c="1" style="border-radius:14px">P</span><span class="grow"><b>Paso</b><br><small class="muted">Order #8812 · verified shop · from paso.example</small></span></div>
    <div class="center">${usd('$140', '00')}<div class="muted small">They’ll receive cash (their request)</div></div>`;
  const p8 = t => t === 'NVDA' ? [['Pay from', `${tk('NVDA', 'tk-sm')}NVDA <span class="muted" style="font-weight:400">Change</span>`], ['Sell', '0.9965 NVDA'], ['Price', '$141.19 · 0.01% below reference'], ['Fees', '$0.70 + under $0.01'], ['Price held for', timer(.5, '0:15')]]
    : [['Pay from', `${tk('TSLA', 'tk-sm')}TSLA <span class="muted" style="font-weight:400">Change</span>`, 'changed'], ['Sell', '0.4126 TSLA', 'changed'], ['Price', '$341.00 · 0.01% below reference', 'changed'], ['Fees', '$0.70 + under $0.01'], ['Price held for', timer(1, '0:30')]];
  const shop8b = phone(`<div class="scr scr-pad">${bar(close, 'Pay', market('open', 'Open'))}<div class="body stack gap-3">${shopReq}${lines(p8('NVDA'))}${keep('17.0035 NVDA', '$2,400.90')}</div><div class="foot">${btn('Pay $140.00', 'btn-primary btn-lg btn-block')}</div></div>`);
  const shop8c = phone(`<div class="scr scr-pad">${bar(close, 'Pay', market('open', 'Open'))}<div class="body stack gap-3">${shopReq}${lines(p8('TSLA'))}${keep('2.5874 TSLA', '$882.42')}</div><div class="foot">${btn('Pay $140.00', 'btn-primary btn-lg btn-block')}</div></div>`);
  const shop8d = phone(`<div class="scr scr-pad">${bar('<span class="sp"></span>', '', close)}<div class="body stack center" style="justify-content:center;gap:14px"><img src="../system/assets/spots/paid.svg" width="132" height="132" alt=""><h2 class="title">Paid</h2>${usd('$140', '00')}<p style="margin:0">to <b>Paso</b> · Order #8812</p><span class="chip chip-paid">${I('check')}Confirmed · 2 s</span>${keep('2.5874 TSLA', '$882.42')}</div>
    <div class="foot">${btn('Back to Paso', 'btn-primary btn-lg btn-block', 'external')}${btn('Stay in Pouch', 'btn-ghost btn-block')}</div></div>`);
  const shopDone = `<div style="width:56px;height:56px;border-radius:50%;background:#E3F3E8;color:#1E7C44;display:grid;place-items:center;margin-bottom:8px">${I('check', 'regular', 'icon-lg')}</div><h1 class="shop-h" style="margin:0">Order #8812 confirmed</h1>
    <p style="margin:0;color:#5E6B75">Paid $140.00 with stocks via Pouch. We’ll email you when it ships.</p>${shopSummary}`;
  const shop8e = light(mweb('paso.example/orders/8812', `<div class="shop shop-m">${shopHead}${shopDone}</div>`));
  const shopForm = `<p class="shop-sub">Contact</p><div class="shop-in">buyer@example.com</div><p class="shop-sub">Ship to</p><div class="shop-in">Defensa 1200</div><div class="cols cols-even" style="gap:10px"><div class="shop-in">Buenos Aires</div><div class="shop-in">C1143</div></div><div class="shop-in">Argentina</div>`;
  const shopTab = light(tablet(`<div class="scr shop" style="padding:28px 40px">${shopHead}<div class="cols cols-even" style="gap:32px;margin-top:20px"><div class="stack gap-3"><h1 class="shop-h">Checkout</h1>${shopSummary}${shopForm}</div><div class="stack gap-3" style="padding-top:56px">${shopPay}</div></div></div>`));
  const sdkModal = `<div class="f-scrim"></div><div class="f-dialog sdk" data-theme="light" style="width:720px;padding:0;flex-direction:row;gap:0">
    <div style="flex:1;padding:28px;display:flex;flex-direction:column;gap:14px;align-items:center;text-align:center"><span style="width:84px">${WORDMARK}</span><b style="font-size:1.25rem">Pay Paso $140.00</b><span class="small muted">Order #8812</span><div class="qr-card" style="width:190px;padding:12px;box-shadow:0 0 0 1px var(--color-border-divider)">${h.qr(21)}</div><span class="small">Scan with Pouch on your phone</span></div>
    <div style="flex:1;padding:28px;background:var(--color-bg-control);display:flex;flex-direction:column;gap:12px"><div class="between"><b>Or connect a wallet</b>${close}</div>${walletList}<p class="tiny muted" style="margin:0">The shop never sees your holdings. Pouch never holds your funds.</p></div></div>`;
  const shopDeskPage = `<div class="scr shop" style="top:44px;padding:28px 80px">${shopHead}<div class="cols" style="grid-template-columns:1fr 420px;gap:56px;margin-top:24px;max-width:1100px"><div class="stack gap-3"><h1 class="shop-h">Checkout</h1>${shopSummary}${shopForm}</div><div class="stack gap-3" style="padding-top:60px">${shopPay}</div></div></div>`;
  const shopDeskA = light(desktop('', shopDeskPage).replace('<b>usepouch.xyz</b>', '<b>paso.example</b>/checkout'));
  const shopDeskB = light(desktop('', shopDeskPage + sdkModal).replace('<b>usepouch.xyz</b>', '<b>paso.example</b>/checkout'));
  const kit = `<div class="kit"><div class="kit-l"><span class="kit-t">On light pages</span>${PWS()}${PWS('pws-sm')}${PWS('pws-busy').replace('Pay with stocks', 'Opening Pouch…')}</div><div class="kit-d"><span class="kit-t">On dark pages</span>${PWS('pws-dark')}${PWS('pws-dark pws-sm')}${PWS('pws-dark').replace('class="pws pws-dark"', 'class="pws pws-dark" disabled')}</div>
    <div class="kit-spec"><b>&lt;PayWithStocks /&gt; button kit</b><br>Height 48 (44 small), full radius, 16/500 Geist, pouch mark 22px. Slate black on light pages, off-white on dark. Label is fixed: “Pay with stocks”. States: default, hover (8% lighter), pressed (scale .97), busy (“Opening Pouch…”), disabled (40%). Styles live in a shadow root, so nothing leaks into or out of the shop’s page.</div></div>`;
  const flow8 = flowSec(8, 'shop', 'A shop checkout with Pay with stocks',
    'Paso, a sneaker shop in Buenos Aires (a demo, not a real brand), adds <PayWithStocks /> to its checkout. Amara taps it on a phone: Pouch opens with the shop’s $140 request, suggests NVDA, and Amara switches to TSLA. The shop gets dollars and marks the order paid from the webhook.',
    [shot(shop8a, '1 · Shop checkout', 'The shop’s own design; only the button is Pouch’s. One line under it explains it.'),
     shot(shop8b, '2 · Pouch opens the request', 'The shop, the order and its domain, verified. The shop receives cash; NVDA is suggested.'),
     shot(shop8c, '3 · Switched to TSLA', 'After "Change", the changed lines flash and the timer restarts.'),
     shot(shop8d, '4 · Paid', 'One button returns to the shop.'),
     shot(shop8e, '5 · Back at the shop', 'The shop shows the order as paid once the webhook arrives, not when the button is pressed.')],
    [shot(shopTab, 'Shop checkout', 'The button holds its size in a two-column checkout.')],
    [shot(shopDeskA, 'Shop checkout', 'Desktop checkout with the button in the payment options.'),
     shot(shopDeskB, 'The SDK dialog', 'On a computer the button opens a small light dialog: scan with Pouch on a phone, or connect a wallet.'),
     `<figure class="shot" style="--cap:720px">${kit}<figcaption><b>Button kit</b>The component the SDK ships, on light and dark pages.</figcaption></figure>`]);

  // ===================================================================== FLOW 9: Buy, Sell, Swap
  const LIST = [['MSFT', 'Microsoft', '$478.20', '+0.62%', 1, 31, 'A'], ['GOOGL', 'Alphabet', '$196.80', '+1.10%', 1, 37, 'A'], ['AMZN', 'Amazon', '$231.55', '−0.24%', 0, 41, 'A'], ['META', 'Meta', '$702.10', '+0.35%', 1, 43, 'B'], ['COIN', 'Coinbase', '$289.40', '−1.80%', 0, 47, 'B']];
  const listRows = LIST.map(([t, n, p, c, up, sd, tier]) => `<a class="row">${tk(t)}<span class="row-main"><b class="ticker">${t}</b><small>${n} · Tier ${tier}</small></span>${h.spark(sd, up)}<span class="row-end">${p}<small class="change ${up ? 'up' : 'down'}">${up ? '▲' : '▼'} ${c}</small></span></a>`).join('')
    + `<a class="row" style="opacity:.5">${tk('XYZ')}<span class="row-main"><b class="ticker">XYZ</b><small>No price feed · can’t be bought</small></span><span class="row-end">DEX price only</span></a>`;
  const buyList = phone(`<div class="scr scr-pad">${bar(close, 'Buy')}<div class="body stack gap-3"><div class="input">${I('search')}<input placeholder="Search name or ticker" aria-label="Search stocks"></div>
    <div class="spendable"><span class="muted">${I('coins')}</span><span class="grow"><b>$500.00</b> cash available</span></div><p class="sec-title">All stocks</p>${card(listRows)}</div>${tabbar()}</div>`);
  const tradeHead = (verb, t, sub) => `<div class="hstack">${tk(t)}<span class="grow"><b style="font-size:1.125rem">${verb} ${t}</b><br><small class="muted">${sub}</small></span>${market('open', 'Open')}</div>`;
  const buyRows = [['You spend', '$300.00 cash'], ['Price', '$478.71 · 0.11% above reference'], ['Pouch fee', '$1.50, included'], ['You get at least', '0.6229 MSFT'], ['Expected', '0.6235 MSFT'], ['Price held for', timer(.7, '0:21')]];
  const buyPrev = phone(`<div class="scr scr-pad">${bar(back, '')}<div class="body stack gap-3">${tradeHead('Buy', 'MSFT', 'Microsoft · Tier A · $478.20')}
    <div class="amount-big"><span class="money">$300</span><div class="muted small">of $500.00 cash · ≈ ₦464,400</div></div>
    <div class="segmented" style="width:100%"><button aria-pressed="false" style="flex:1">$100</button><button aria-pressed="true" style="flex:1">$300</button><button aria-pressed="false" style="flex:1">$500</button><button aria-pressed="false" style="flex:1">Other</button></div>
    ${lines(buyRows)}<div class="keep"><span>Cash after</span><b>$200.00</b></div></div><div class="foot">${btn('Buy MSFT', 'btn-primary btn-lg btn-block')}</div></div>`);
  const sellRows = [['You sell', '1.3192 AAPL'], ['Price', '$227.30 · 0.05% below reference'], ['Pouch fee', '$1.50'], ['Cash you get at least', '$297.90'], ['Expected', '$298.35'], ['Price held for', timer(.4, '0:12')]];
  const sellPrev = phone(`<div class="scr scr-pad">${bar(back, '')}<div class="body stack gap-3">${tradeHead('Sell', 'AAPL', 'You hold 21.40 · $4,866.57')}
    <div class="amount-big"><span class="money">$300</span><div class="muted small">≈ 1.3192 AAPL · <a>Sell all</a></div></div>${lines(sellRows)}${keep('20.0808 AAPL', '$4,566.57')}
    <p class="tiny muted" style="margin:0">Selling may be taxable where you live. Your receipt keeps the price and date.</p></div><div class="foot">${btn('Sell AAPL', 'btn-primary btn-lg btn-block')}</div></div>`);
  const swapRows = [['Sell', '2.1987 AAPL at $227.30'], ['Buy', 'NVDA at $141.27'], ['Your rate', '1 AAPL = 1.6090 NVDA'], ['Reference rate', '1 AAPL = 1.6106 NVDA'], ['Pouch fee', '$2.50'], ['You get at least', '3.5291 NVDA']];
  const swapPrev = phone(`<div class="scr scr-pad">${bar(back, 'Swap')}<div class="body stack gap-3">
    <div class="swap-box"><div class="between"><span class="muted small">From</span><span class="muted small">21.40 held</span></div><div class="between"><button class="pill-sel">${tk('AAPL', 'tk-sm')}AAPL${I('expand')}</button><span class="money" style="font-size:2rem">$500</span></div></div>
    <div class="swap-mid"><span>${I('swap')}</span></div>
    <div class="swap-box"><div class="between"><span class="muted small">To</span><span class="muted small">18.00 held</span></div><div class="between"><button class="pill-sel">${tk('NVDA', 'tk-sm')}NVDA${I('expand')}</button><span class="money" style="font-size:2rem">3.5362</span></div></div>
    ${lines(swapRows)}${keep('19.2013 AAPL', 'NVDA after: 21.5362')}</div><div class="foot">${btn('Swap', 'btn-primary btn-lg btn-block')}</div></div>`);
  const buyDone = phone(`<div class="scr scr-pad">${bar('<span class="sp"></span>', '', close)}<div class="body stack center" style="justify-content:center;gap:14px"><img src="../system/assets/spots/paid.svg" width="132" height="132" alt=""><h2 class="title">Bought</h2>${big('0.6235', 'MSFT')}<p style="margin:0" class="small">for $300.00 at $478.71</p><span class="chip chip-paid">${I('check')}Confirmed · 2 s</span>
    <section class="card" style="width:100%;text-align:left">${row(tk('MSFT'), 'MSFT', 'New in your stocks', '$298.17')}</section></div><div class="foot">${btn('See MSFT', 'btn-lg btn-block')}${btn('Done', 'btn-primary btn-lg btn-block')}</div></div>`);
  const noCash = phone(`<div class="scr scr-pad">${bar(back, '')}<div class="body stack gap-3">${tradeHead('Buy', 'MSFT', 'Microsoft · Tier A · $478.20')}
    <div class="empty" style="padding-top:20px"><img src="../system/assets/spots/no-stocks.svg" alt=""><b style="font-size:1.125rem">No cash to buy with</b><p>Add money, or swap from a stock you already hold.</p>${btn('Swap from AAPL, NVDA or TSLA', 'btn-primary btn-lg', 'swap')}${btn('Add money', 'btn-ghost', 'add')}</div></div></div>`);
  const tradePanel = (tab, body, cta) => `<div class="panel" style="background:var(--color-bg-sheet)"><div class="segmented" style="width:100%">${['Buy', 'Sell', 'Swap'].map(t => `<button aria-pressed="${t === tab}" style="flex:1">${t}</button>`).join('')}</div>${body}${btn(cta, 'btn-primary btn-lg btn-block')}</div>`;
  const buyBody = `${tradeHead('Buy', 'MSFT', 'Microsoft · Tier A')}<div class="field"><label>Amount</label><div class="input"><span class="unit">$</span><input value="300.00"><span class="unit">of $500.00</span></div></div>${lines(buyRows).replace('<section class="card ">', '<section>')}<div class="keep"><span>Cash after</span><b>$200.00</b></div>`;
  const tradeTab = tablet(`${rail()}<div class="scr with-rail scr-pad"><div class="body stack gap-4" style="padding-top:12px">${bar(close, 'Buy')}<div class="cols cols-even"><div class="stack gap-3"><div class="input">${I('search')}<input placeholder="Search name or ticker"></div>${card(listRows.replace('<a class="row">', '<a class="row hl">'))}${h.holdings({ title: 'You hold' })}</div>${tradePanel('Buy', buyBody, 'Buy MSFT')}</div></div></div>`);
  const tradeDesk = desktop('/trade', `${side()}<div class="page with-side"><div class="page-in"><div class="between"><h1 class="title">Trade</h1><span class="spendable" style="padding:8px 14px"><b>$500.00</b>&nbsp;cash</span></div>
    <div class="cols cols-2"><div class="panel" style="padding:8px"><div class="input" style="margin:8px 8px 4px">${I('search')}<input placeholder="Search name or ticker"></div><table class="tbl"><thead><tr><th>Stock</th><th>Tier</th><th>1 day</th><th class="r">Price</th><th class="r">Today</th></tr></thead><tbody>
    ${LIST.map(([t, n, p, c, up, sd, tier], i) => `<tr${i === 0 ? ' style="background:var(--color-bg-control)"' : ''}><td><span class="hstack" style="gap:10px">${tk(t, 'tk-sm')}<span><b>${t}</b><br><small class="muted">${n}</small></span></span></td><td>${tier}</td><td>${h.spark(sd, up)}</td><td class="r"><b>${p}</b></td><td class="r"><span class="change ${up ? 'up' : 'down'}">${up ? '▲' : '▼'} ${c}</span></td></tr>`).join('')}</tbody></table></div>
    ${tradePanel('Buy', buyBody, 'Buy MSFT')}</div></div></div>`);
  const flow9 = flowSec(9, 'trade', 'Buy, sell and swap',
    'Monday, market open. Amara was paid $500 by a client and puts $300 of it into MSFT. The same screens sell AAPL for cash and swap AAPL into NVDA. Every preview shows the worst case ("at least"), the gap to the reference price and what you keep.',
    [shot(buyList, '1 · Stock list', 'Search, cash available, then each stock with price, today’s change, a 1-day sparkline and its tier. Stocks without a price feed are visible but can’t be bought.'),
     shot(buyPrev, '2 · Buy', 'Quick amounts, then the preview: the price against the reference, the fee and the minimum you get. Cash after replaces "You keep".'),
     shot(buyDone, '3 · Bought', 'What you got, at what price, and the new holding.'),
     shot(sellPrev, '4 · Sell', 'The minimum cash you get and the shares you keep, with the tax note from the spec.'),
     shot(swapPrev, '5 · Swap', 'From and to, your rate beside the reference rate, and both holdings after.'),
     shot(noCash, 'Edge · No cash', 'Buy with no cash offers a swap from what you hold, or adding money.')],
    [shot(tradeTab, 'List beside the trade panel', 'Pick on the left, trade on the right; Buy, Sell and Swap are one panel with tabs.')],
    [shot(tradeDesk, 'Trade', 'A sortable stock table beside the same trade panel.')]);

  // ===================================================================== FLOW 10: Activity
  const ITEMS = [
    ['Today · Sat 12 Dec', [[av('B', 1), 'Bolt', 'Paid · from TSLA · 9:02 PM', '−$8.40', `<small class="chip">${I('pending')}Pending</small>`],
      [av('C', 3), 'Café Mila', 'Paid · from AAPL · 8:47 PM', '−$24.00', `<small class="chip chip-paid">${I('check')}Paid</small>`],
      [av('L', 6), 'Lucas', 'Received · into AAPL · 6:10 PM', '+0.2000 AAPL', '<small class="muted">$45.48</small>'],
      [av('R', 2), 'Ride Co', 'Payment failed · nothing moved', '$12.00', `<small class="chip chip-failed">${I('failed')}Failed</small>`]]],
    ['Thu 10 Dec', [[av('L', 6), '@lucas', 'Sent · NVDA → AAPL · 3:05 PM', '−$50.00', '<small class="muted">0.3559 NVDA</small>'],
      [av('K', 7), '@kofi', 'Sent · AAPL · 2:41 PM', '−0.2000 AAPL', '<small class="muted">$45.48</small>']]],
    ['Fri 14 Nov', [[`<span class="tk" style="background:var(--color-gain-subtle);color:var(--color-gain-text)">${I('coins')}</span>`, 'Dividend', 'AAPL · paid as shares', '+0.04 AAPL', '<small class="muted">$9.10</small>']]]];
  const feed = (groups = ITEMS, hl = -1) => groups.map(([d, items]) => `<p class="sec-title">${d}</p>${card(items.map(([l, t, s, a, e], i) => `<a class="row${t === '@lucas' && hl === 1 ? ' hl' : ''}">${l}<span class="row-main"><b>${t}</b><small>${s}</small></span><span class="row-end">${a}${e}</span></a>`).join(''))}`).join('');
  const chips = on => `<div class="hstack" style="gap:6px;overflow:hidden">${['All', 'Paid', 'Received', 'Bought', 'Sold', 'Swapped'].map(c => `<button class="chip"${c === on ? ' style="background:var(--color-text-primary);color:var(--color-bg-page)"' : ''}>${c}</button>`).join('')}</div>`;
  const act1 = phone(`<div class="scr scr-pad">${bar('<span class="sp"></span>', 'Activity', `<button class="btn btn-icon" aria-label="Search">${I('search', 'regular', 'icon-lg')}</button>`)}<div class="body stack gap-2">${chips('All')}${feed()}</div>${tabbar('activity')}</div>`);
  const act2 = phone(`<div class="scr scr-pad">${bar(back, 'Search')}<div class="body stack gap-3"><div class="input" style="border-color:var(--color-text-primary);box-shadow:0 0 0 1px var(--color-text-primary)">${I('search')}<input value="birthday"><button class="btn btn-icon" style="min-height:32px;width:32px;background:none" aria-label="Clear">${I('close')}</button></div>${chips('All')}
    <p class="small muted" style="margin:0">2 results for “birthday”, in names, notes, and amounts</p>${card(`<a class="row">${av('L', 6)}<span class="row-main"><b>@lucas</b><small>Note: Happy <mark>birthday</mark>! · Thu</small></span><span class="row-end">−$50.00</span></a><a class="row">${av('K', 7)}<span class="row-main"><b>@kofi</b><small>Note: Happy <mark>birthday</mark>! · Thu</small></span><span class="row-end">−0.2000 AAPL</span></a>`)}</div>${tabbar('activity')}</div>`);
  const rcptRows = [['Status', `<span class="chip chip-paid" style="min-height:22px">${I('check')}Sent</span>`], ['Date', 'Thu 10 Dec, 3:05 PM'], ['Leg 1', 'Sold 0.3559 NVDA at $141.19'], ['Leg 2', 'Bought 0.2198 AAPL at $227.41'], ['Delivered', '0.2198 AAPL to @lucas'], ['Reference prices', 'NVDA $141.20 · AAPL $227.41, 3:05 PM ET'], ['Market', 'Open · gap 0.01%'], ['Pouch fee', '$0.25'], ['Network fee', '$0.006'], ['Note', 'Happy birthday!']];
  const rcptBody = `<div class="center stack gap-2">${av('L', 6, 52)}<b>Sent to @lucas</b>${usd('$50', '00')}${path('NVDA', 'AAPL').replace('class="path"', 'class="path" style="margin:0 auto"')}</div>${card(`<div class="kv" style="padding:12px 16px">${rcptRows.map(([k, v]) => `<span>${k}</span><b>${v}</b>`).join('')}</div>`)}`;
  const act3 = phone(`<div class="scr scr-pad">${bar(back, 'Receipt', `<button class="btn btn-icon" aria-label="Share">${I('share', 'regular', 'icon-lg')}</button>`)}<div class="body stack gap-3">${rcptBody}<a class="btn btn-block">${I('external')}View on Basescan</a></div></div>`);
  const act4 = phone(`<div class="scr scr-pad">${bar(back, 'Payment failed')}<div class="body stack gap-3"><div class="center stack gap-2">${av('R', 2, 52)}<b>Ride Co</b>${usd('$12', '00')}<span class="chip chip-failed">${I('failed')}Failed · nothing moved</span></div>
    <div class="banner banner-danger">${I('warning')}<span><b>The TSLA price moved past your limit before Base confirmed,</b> so the payment was stopped. Your TSLA is untouched.</span></div>
    ${card(`<div class="kv" style="padding:12px 16px">${[['Tried', 'Sat 12 Dec, 7:30 PM'], ['From', 'TSLA'], ['Fees charged', 'Network fee $0.004 only'], ['Request', 'Still open']].map(([k, v]) => `<span>${k}</span><b>${v}</b>`).join('')}</div>`)}</div>
    <div class="foot">${btn('Get a new quote', 'btn-primary btn-lg btn-block', 'refresh')}${btn('Get help', 'btn-ghost btn-block', 'help')}</div></div>`);
  const actTab = tablet(`${rail('activity')}<div class="scr with-rail scr-pad"><div class="body stack gap-3" style="padding-top:16px"><div class="between"><h1 class="title">Activity</h1><div class="input" style="width:260px">${I('search')}<input placeholder="Search"></div></div>${chips('All')}
    <div class="cols cols-even"><div class="stack gap-2">${feed(ITEMS, 1)}</div><div class="panel" style="background:var(--color-bg-sheet);gap:12px">${rcptBody}</div></div></div></div>`);
  const tblRows = ITEMS.flatMap(([d, items]) => items.map(it => [d.replace('Today · ', ''), ...it]));
  const actDesk = desktop('/activity', `${side('activity')}<div class="page with-side"><div class="page-in" style="max-width:1120px"><div class="between"><h1 class="title">Activity</h1><span class="hstack"><div class="input" style="width:280px">${I('search')}<input placeholder="Search names, notes, amounts"></div><button class="btn">${I('filter')}Filter</button></span></div>${chips('All')}
    <div class="cols" style="grid-template-columns:1fr 380px"><div class="panel" style="padding:6px"><table class="tbl"><thead><tr><th>Date</th><th>Who</th><th>What</th><th class="r">Amount</th><th class="r">Status</th></tr></thead><tbody>
    ${tblRows.map(([d, l, t, s, a, e]) => `<tr${t === '@lucas' ? ' style="background:var(--color-bg-control)"' : ''}><td class="muted">${d}</td><td><span class="hstack" style="gap:10px">${l.replace(/width:\d+px;height:\d+px;font-size:\d+px/, 'width:28px;height:28px;font-size:12px').replace('class="tk"', 'class="tk tk-sm"')}<b>${t}</b></span></td><td class="muted">${s.split(' · ').slice(0, 2).join(' · ')}</td><td class="r"><b>${a}</b></td><td class="r">${e.replace('<small class="muted">', '<small class="muted" style="display:none">')}</td></tr>`).join('')}</tbody></table></div>
    <div class="panel" style="background:var(--color-bg-sheet);gap:12px">${rcptBody}<div class="hstack">${btn('Share', 'grow', 'share')}${btn('Basescan', 'grow', 'external')}</div></div></div></div></div>`);
  const flow10 = flowSec(10, 'activity', 'Activity and receipts',
    'Saturday night. Amara checks what happened this week: a pending ride, the café, a failed payment, the sends from flows 1 and 6, and a dividend. Labels say what happened in words; amounts say what moved.',
    [shot(act1, '1 · Feed by day', 'Filters for each kind, then the feed. Pending is neutral with a clock; Failed says nothing moved.'),
     shot(act2, '2 · Search', 'Searches names, notes and amounts; the match is highlighted.'),
     shot(act3, '3 · Receipt with two legs', 'Every leg, both reference prices and their time, the market state and gap, fees and the note.'),
     shot(act4, '4 · Failed', 'Why it failed, that nothing moved, the only cost, and a fresh quote one tap away.')],
    [shot(actTab, 'Feed beside the receipt', 'Selecting an item shows its receipt on the right instead of a new screen.')],
    [shot(actDesk, 'Activity table', 'A table you can scan by date, who, what and status, with the selected receipt beside it.')]);

  // ===================================================================== FLOW 11: Settings
  const set = (i, t, v = '', more = true) => `<a class="row"><span class="tk">${I(i)}</span><span class="row-main"><b>${t}</b></span><span class="row-end" style="flex-direction:row;align-items:center;gap:6px"><span class="muted">${v}</span>${more ? I('next', 'regular', 'icon muted') : ''}</span></a>`;
  const setGroups = [['Payments', [['request', 'When I get paid', 'Cash'], ['coins', 'Spending', 'NVDA first'], ['market-closed', 'After hours', 'Ask each time'], ['lock', 'Limits and tier', 'Standard']]],
    ['Account', [['you', 'Pouch name', '@amara'], ['wallet', 'Wallets', '1'], ['person', 'Saved addresses', '4'], ['currency', 'Display currency', 'NGN'], ['language', 'Language', 'English'], ['appearance', 'Appearance', 'Match device']]],
    ['Security', [['passkey', 'Passkeys and recovery', '2 passkeys'], ['faceid', 'App lock', 'On'], ['notifications', 'Notifications', '']]],
    ['About', [['globe', 'Country and disclosures', 'Nigeria'], ['help', 'Help and support', ''], ['signout', 'Sign out', ''], ['delete', 'Delete my data', '']]]];
  const setList = (gs = setGroups) => gs.map(([g, items]) => `<p class="sec-title">${g}</p>${card(items.map(a => set(...a)).join(''))}`).join('') + (gs.at(-1)[0] === 'About' ? `<p class="center" style="margin:10px 0 0">${h.BUILT}</p>` : '');
  const profile = `<div class="hstack" style="padding:4px 0 6px">${av('A', 7, 52)}<span class="grow"><b style="font-size:1.125rem">@amara</b><br><span class="addr">0x7a3F…9C21</span></span><button class="btn" style="min-height:36px">Edit</button></div>`;
  const set1 = phone(`<div class="scr scr-pad">${bar('<span class="sp"></span>', 'Settings')}<div class="body stack gap-2">${profile}${setList(setGroups.slice(0, 3))}</div>${tabbar('you')}</div>`);
  const getPaidBody = `<p class="muted" style="margin:0">What arrives when someone pays you with Pouch, and the default for new requests.</p>
    ${card(`<a class="row">${radio(true)}<span class="tk">$</span><span class="row-main"><b>Cash</b><small>US dollars (USDC)</small></span></a><a class="row">${radio(false)}<span class="tk">${I('chart')}</span><span class="row-main"><b>A stock</b><small>Choose which</small></span></a>`)}
    <div class="hstack" style="gap:8px;flex-wrap:wrap;opacity:.45">${['AAPL', 'NVDA', 'TSLA', 'MSFT'].map(t => `<span class="chip">${tk(t, 'tk-sm')}${t}</span>`).join('')}</div>
    <label class="between small" style="padding:4px 2px;gap:16px"><span><b>When markets are closed, I also accept the stock they pay with</b><br><span class="muted">So you get paid right away instead of waiting for a price.</span></span>${sw(false)}</label>
    <div class="banner small">${I('info')}<span>If someone sends you $50, you get <b>$50.00 in cash</b>. A request can still ask for something else.</span></div>`;
  const set2 = phone(`<div class="scr scr-pad">${bar(back, 'When I get paid')}<div class="body stack gap-3">${getPaidBody}</div></div>`);
  const spendBody = `<label class="between" style="padding:2px"><span><b>Cash first</b><br><small class="muted">Spend cash before selling stock</small></span>${sw(true)}</label>
    <p class="sec-title">Spending order</p>${card(['NVDA', 'TSLA', 'AAPL'].map((t, i) => `<a class="row"><span class="muted small" style="width:14px">${i + 1}</span>${tk(t, 'tk-sm')}<span class="row-main"><b>${t}</b></span>${I('drag', 'regular', 'icon muted')}</a>`).join(''))}
    <p class="tiny muted" style="margin:0">Drag to reorder, or use the arrow keys after selecting a row. Pouch suggests from the top and you can always change it per payment.</p>
    <p class="sec-title">Never spend</p>${card(`<a class="row"><span class="tk">${I('lock')}</span><span class="row-main"><b>MSFT</b><small>Long-term hold</small></span><button class="btn btn-ghost" style="min-height:32px">Remove</button></a><a class="row"><span class="tk">${I('add')}</span><span class="row-main"><b>Add a stock</b></span></a>`)}`;
  const set3 = phone(`<div class="scr scr-pad">${bar(back, 'Spending')}<div class="body stack gap-3">${spendBody}</div></div>`);
  const secBody = `${card(`<div class="card-head"><span>Passkeys</span><span>Add</span></div>` + row(`<span class="tk">${I('phone')}</span>`, 'This iPhone', 'Created 11 Dec · used today', '') + row(`<span class="tk">${I('laptop')}</span>`, 'MacBook', 'Backup · added 11 Dec', ''))}
    <div class="banner small">${I('success')}<span>Recovery is set: either passkey can get you back in.</span></div>
    <label class="between" style="padding:2px"><span><b>App lock</b><br><small class="muted">Face ID to open Pouch. Every payment still needs your passkey.</small></span>${sw(true)}</label>
    <div class="disc-card">${I('safe')}<span>Pouch support never asks you to send money, share a code or sign anything.</span></div>`;
  const set4 = phone(`<div class="scr scr-pad">${bar(back, 'Passkeys and recovery')}<div class="body stack gap-3">${secBody}</div></div>`);
  const set5 = phone(`<div class="scr scr-pad dim">${bar('<span class="sp"></span>', 'Settings')}<div class="body stack gap-2">${setList(setGroups.slice(3))}</div></div><div class="f-scrim"></div>
    <div class="f-sheet"><i class="grab"></i><b style="font-size:1.25rem">Delete my Pouch data?</b>
    <div class="disc-card" style="background:var(--color-bg-control)">${I('delete')}<span><b>Deleted:</b> your profile, Pouch name, settings, saved addresses, and requests.</span></div>
    <div class="disc-card" style="background:var(--color-bg-control)">${I('wallet')}<span><b>Not touched:</b> your wallet and everything in it.</span></div>
    <p class="small muted" style="margin:0">Your stocks and cash stay onchain under your passkey. You can open the wallet again later, in Pouch or any Base wallet. This can’t be undone.</p>
    ${btn('Delete my data', 'btn-danger btn-lg btn-block', 'delete')}${btn('Keep my data', 'btn-ghost btn-block')}</div>`);
  const setNav = on => `<div class="stack gap-2">${profile}${setGroups.map(([g, items]) => `<p class="sec-title">${g}</p>${card(items.map(a => set(...a).replace('<a class="row">', a[1] === on ? '<a class="row hl">' : '<a class="row">')).join(''))}`).join('')}</div>`;
  const setTab = tablet(`${rail('you')}<div class="scr with-rail scr-pad"><div class="body" style="padding-top:16px"><h1 class="title">Settings</h1><div class="cols" style="grid-template-columns:330px 1fr;gap:28px;height:100%"><div style="overflow:hidden">${setNav('When I get paid').replace(/<p class="sec-title">About<\/p>[\s\S]*$/, '</div>')}</div><div class="stack gap-3"><h2 class="title" style="font-size:1.6rem">When I get paid</h2>${getPaidBody}</div></div></div></div>`);
  const setDesk = desktop('/settings/spending', `${side('settings')}<div class="page with-side"><div class="page-in" style="max-width:1040px"><h1 class="title">Settings</h1><div class="cols" style="grid-template-columns:320px 1fr;gap:32px">
    <div>${setNav('Spending').replace(/<p class="sec-title">Security<\/p>[\s\S]*$/, '</div>')}</div><div class="panel" style="gap:14px"><h3 style="font-size:1.25rem">Spending</h3>${spendBody}</div></div></div></div>`);
  const flow11 = flowSec(11, 'settings', 'Settings',
    'The rules Pouch follows on Amara’s behalf: what to receive, what to spend first, what never to spend, and how the wallet is protected. Each setting says what it changes in one sentence, with an example where money is involved.',
    [shot(set1, '1 · Settings', 'Grouped by what they affect: payments first, then account and security. Each row shows its current value.'),
     shot(set2, '2 · When I get paid', 'Cash or a stock, the closed-market option, and a worked example of what arrives.'),
     shot(set3, '3 · Spending', 'Cash first, a reorderable spending order (keyboard too) and a never-spend list.'),
     shot(set4, '4 · Passkeys and recovery', 'Devices, recovery status, app lock, and the support promise repeated where it matters.'),
     shot(set5, '5 · Delete my data', 'States exactly what is deleted and what isn’t: the wallet and its funds stay with Amara.')],
    [shot(setTab, 'List and detail', 'Settings list on the left, the open setting on the right.')],
    [shot(setDesk, 'Settings', 'The same two-pane layout inside the app sidebar.')]);

  return { flows: flow6 + flow7 + flow8 + flow9 + flow10 + flow11,
    toc: [['convert', '6 Send, different stock'], ['paypage', '7 Pay page'], ['shop', '8 Shop checkout'], ['trade', '9 Buy, sell, swap'], ['activity', '10 Activity'], ['settings', '11 Settings']] };
}
