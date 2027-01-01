// Pouch v2 screens, shared by every page. app.js makes them live, motion.js moves them.
// Sample money throughout. Every screen is a function that returns HTML.
window.P = (() => {
  const I = window.ICONS;
  const ic = (n, s = 22, w = "regular") => `<svg class="ico" width="${s}" height="${s}" viewBox="0 0 256 256" fill="currentColor" aria-hidden="true">${I[w][n]}</svg>`;
  const nav = (n, on) => `<svg class="ico" width="24" height="24" viewBox="0 0 256 256" fill="currentColor" aria-hidden="true">${on ? I.fill[n] : I[n]}</svg>`;
  const BODY = "M50 32C56 32 60 32.5 63 34C77 40 88 54 88 70.5C88 85.5 72 93 50 93C28 93 12 85.5 12 70.5C12 54 23 40 37 34C40 32.5 44 32 50 32Z";
  const TIE = "M36 25.5C30.5 23.5 30.5 15 37 14C40 13.5 42 15 44 15.6C46 10.6 54 10.6 56 15.6C58 15 60 13.5 63 14C69.5 15 69.5 23.5 64 25.5C58 28.2 42 28.2 36 25.5Z";
  const shape = `<g transform="rotate(-8 50 62)"><path d="${BODY}"/><path d="${TIE}"/></g>`;
  const mark = (s = 24) => `<svg class="mark" width="${s}" height="${s}" viewBox="-1.33 2.52 100 100" fill="currentColor" aria-hidden="true">${shape}</svg>`;
  const lockup = (h = 28) => `<svg class="mark" height="${h}" width="${(h * 483) / 128}" viewBox="0 0 483 128" fill="currentColor" role="img" aria-label="Pouch"><svg width="128" height="128" viewBox="-1.33 2.52 100 100">${shape}</svg><svg x="146" width="337" height="128" viewBox="-10 -10 337 125"><g fill="none" stroke="currentColor" stroke-width="18" stroke-linecap="round" stroke-linejoin="round"><path d="M7 30V105"/><circle cx="30.5" cy="55" r="23.5"/><circle cx="102" cy="55" r="24"/><path d="M150 30V58A20 20 0 0 0 190 58V30M190 30V80"/><path d="M255 38A24 24 0 1 0 255 72"/><path d="M276 0V80M276 52A20 20 0 0 1 316 52V80"/></g></svg></svg>`;
  const flag = window.FLAG.replace('width="512" height="512"', 'width="28" height="28" aria-hidden="true"').replaceAll('"a"', '"ngf"').replace("#a", "#ngf");

  // The eight stocks Pouch lists. Real logos: the token issuer's own files, kept in logos/.
  const S = Object.fromEntries(Object.entries({ AAPL: "Apple", NVDA: "Nvidia", SPCX: "SpaceX", META: "Meta", MSFT: "Microsoft", QQQ: "the Nasdaq 100", SPY: "the S&P 500", TSLA: "Tesla" }).map(([t, co]) => [t, { co, price: C.prices[t]["1D"][C.N] / 100 }]));
  const OWN = ["AAPL", "NVDA", "SPCX"];
  const WHO = { mila: { n: "Café Mila", i: "CM", a: "0x41c9…3e7A" }, kofi: { n: "kofi", i: "K", a: "0x9b02…a7D1", t: "NVDA" }, rent: { n: "Landlord", i: "LL", a: "0x5d1E…08f3" } };
  const NGN = 1550;
  // One sample account. Every live preview starts from its own copy.
  const fresh = (o) => ({ amt: "24", src: "AAPL", who: "mila", cur: "USD", stk: "AAPL", h: { AAPL: [10, 3391.2], NVDA: [12, 1639.56], SPCX: [8, 1212.16] }, cash: 0, log: [["receive", "AAPL", "From your wallet", "+10"], ["receive", "NVDA", "From your wallet", "+12"], ["receive", "SPCX", "From your wallet", "+8"]], sw: { from: "AAPL", to: "NVDA", amt: 500 }, pick: OWN, hr: "1D", rng: "1W", ...o });
  const money = (n) => n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const usd = (n) => "$" + money(n);
  const total = (s) => Object.values(s.h).reduce((t, [, v]) => t + v, s.cash);
  const show = (s, cur = s.cur) => cur === "USD" ? usd(total(s)) : "₦" + Math.round(total(s) * NGN).toLocaleString("en-US");
  const px = (s) => s.closed ? Math.round(S[s.src].price * 0.988 * 100) / 100 : S[s.src].price;
  function sums(s) {
    const a = +s.amt || 0, fee = Math.ceil(Math.round(a * 0.5 * 1e4) / 1e4) / 100, use = Math.ceil(Math.round(((a + fee) / px(s)) * 1e8) / 1e4) / 1e4, has = s.h[s.src][0];
    return { a, fee, use, keep: Math.max(0, has - use), max: Math.floor((s.h[s.src][1] / 1.005) * 100) / 100 };
  }
  const n4 = (n) => n.toFixed(4);
  // Stocks are square tiles, people and cash are circles, so the shape alone says which it is.
  const disc = (t, f) => t === "USD" ? `<span class="disc"${f ? ` data-f="${f}"` : ""}>$</span>` : `<span class="disc tk"${f ? ` data-f="${f}"` : ""}><img src="logos/${t}.svg" alt="" width="44" height="44"></span>`;
  const okx = `<span class="disc tk okx"><svg viewBox="0 0 5 5" width="24" height="24" fill="#fff" aria-hidden="true"><path d="M1 1h1v1H1zM3 1h1v1H3zM2 2h1v1H2zM1 3h1v1H1zM3 3h1v1H3z"/></svg></span>`;
  const stockRow = (s, t, end) => `<button class="row" data-stock="${t}" data-row="${t}">${disc(t, s.stk === t ? "stk" : "")}<span><b>${t}</b><small>Tracks ${S[t].co}</small></span><span class="end">${end}</span></button>`;
  const back = (to) => `<button class="round" data-go="${to}" data-back aria-label="Back">${ic("back")}</button>`;
  const steps = (n) => `<span class="steps" role="img" aria-label="Step ${n} of 4">${[1, 2, 3, 4].map((i) => `<i class="${i < n ? "on" : i === n ? "on now" : ""}"></i>`).join("")}</span>`;
  const setup = (n, to, body, foot) => `<div class="scr"><div class="topbar">${to ? back(to) : "<span></span>"}${steps(n)}<span style="width:44px"></span></div>${body}<div class="grow"></div><div class="stack">${foot}</div></div>`;
  const bar = (to, t, right = '<span style="width:44px"></span>') => `<div class="topbar">${back(to)}<b class="ttl">${t}</b>${right}</div>`;
  const head = (h, p) => `<div class="stack"><h2 class="h">${h}</h2>${p ? `<p class="lead">${p}</p>` : ""}</div>`;
  const TABS = [["home", "Home", "home"], ["stocks", "Stocks", "chart"], ["activity", "Activity", "activity"]];
  const tabs = (on) => `<nav class="nav" aria-label="Main">${TABS.map(([go, l, i]) => `<button data-go="${go}"${on === go ? ' aria-current="page"' : ""}><span class="ni">${nav(i, false)}${nav(i, true)}</span>${l}</button>`).join("")}</nav>`;
  const spend = `<div class="capr"><p class="sec" data-hwhen>Spendable</p><button class="eye" data-eye aria-label="Hide amounts">${ic("show", 18)}${ic("hide", 18)}</button></div>`;
  const topHome = `<div class="topbar"><button class="disc disc-act" data-go="settings" aria-label="Settings">A</button><span style="display:flex;gap:8px"><button class="round" data-go="news" aria-label="Notifications">${ic("notifications")}</button><button class="round" data-go="scan" aria-label="Scan a code">${ic("scan")}</button></span></div>`;
  const act = ([i, t, s, v]) => `<button class="row" data-go="receipt"><span class="disc">${ic(i, 20)}</span><span><b>${t}</b><small>${s}</small></span><span class="end"><b class="own">${v}</b></span></button>`;
  const door = (go, i, t, s) => `<button class="row" data-go="${go}">${i[0] === "<" ? i : `<span class="disc">${ic(i)}</span>`}<span><b>${t}</b><small>${s}</small></span>${ic("next", 18)}</button>`;
  const copyBtn = (label, cls = "btn btn-2 btn-s", st = "width:100%") => `<button class="${cls}" style="${st}" data-copy><span class="lb">${label}</span><span class="cp">${ic("copy", 18)}${ic("check", 18)}</span></button>`;
  const paybtn = (t, needs) => `<button class="btn btn-1 paybtn" data-pay${needs ? ` data-needs="${needs}"` : ""}><span class="pl">${ic("passkey")}<span>${t}</span></span><span class="dots" aria-hidden="true"><i></i><i></i><i></i></span></button>`;
  const sw = (l, on, sub) => `<label class="row">${`<span class="tx"><b>${l}</b>${sub ? `<small>${sub}</small>` : ""}</span>`}<input class="sw" type="checkbox" role="switch"${on ? " checked" : ""}></label>`;
  const setRow = (l, v, go = "") => `<button class="row"${go ? ` data-go="${go}"` : ""}><span class="tx"><b>${l}</b></span><span class="end sec">${v}</span>${ic("next", 18)}</button>`;
  const CODE = "7F3A 91C2 0B5E D846 A17C 33F9 6E20 C4B8 58D1 9A07 F2E3 4C6B 81AF 05D9 E76C 2B48 B390 1DF5 6A8E C721 90B4 3E5D F816 47A2".split(" ");
  const keys = `<div class="keys">${["1", "2", "3", "4", "5", "6", "7", "8", "9", ".", "0", "del"].map((k) => `<button data-key="${k}"${k === "del" ? ' aria-label="Delete"' : ""}>${k === "del" ? ic("backspace", 26) : k}</button>`).join("")}</div>`;
  const kv = (rows) => `<div class="card pad kvs">${rows.map(([a, b, c]) => `<div class="kv"><span>${a}</span><span${c ? ` ${c}` : ""}>${b}</span></div>`).join("")}</div>`;
  const keepBar = (v, l = "You keep") => `<div class="keep" data-f="keep"><span>${l}</span><b class="num num-m own">${v}</b></div>`;
  // What a chart says in words: up or down, by how much, over how long. An arrow and a word, so it never depends on colour.
  const cents = (c) => usd(Math.abs(c) / 100);
  const moved = (d, from, words) => Math.round(d) === 0 ? `No change <span class="sec">${words}</span>` : `<span class="mv ${d < 0 ? "dn" : "up"}"><i></i><span class="vh">${d < 0 ? "Down" : "Up"} </span><span class="cash">${cents(d)} (</span>${(Math.abs(d / from) * 100).toFixed(2)}%<span class="cash">)</span></span> <span class="sec">${words}</span>`;
  const line = (t, r) => C.prices[t][r];
  // Home's line: what you hold now, at each past price. Money you added or spent is a square on the line, never a jump in it.
  const worth = (s, r) => Array.from({ length: C.N + 1 }, (_, i) => Object.entries(s.h).reduce((n, [t, [q, v]]) => n + (q ? v * 100 * (line(t, r)[i] / line(t, r)[C.N]) : 0), s.cash * 100));
  const HMARK = { "1D": [{ i: 61, t: "You paid Café Mila $6.50" }], "4D": [{ i: 30, t: "kofi paid you $40.00" }, { i: 87, t: "You paid Café Mila $6.50" }], "1W": [{ i: 58, t: "kofi paid you $40.00" }, { i: 91, t: "You paid Café Mila $6.50" }], "1M": [{ i: 22, t: "You paid Landlord $300.00" }, { i: 87, t: "kofi paid you $40.00" }] };
  const SMARK = { AAPL: { "1D": [{ i: 61, t: "You paid Café Mila $6.50" }], "4D": [{ i: 87, t: "You paid Café Mila $6.50" }], "1W": [{ i: 91, t: "You paid Café Mila $6.50" }], "1M": [{ i: 22, t: "You paid Landlord $300.00" }], All: [{ i: 53, t: "You paid Landlord $300.00" }] } };
  const homeChart = (s, h = 104) => C.draw({ r: s.hr, ys: worth(s, s.hr), marks: HMARK[s.hr], yours: true, label: "Your stocks over time", h });
  const ranges = (list, on, what) => `<div class="seg thin" role="group" aria-label="Time range" data-${what}>${list.map((x) => `<button class="${x === on ? "on" : ""}" aria-label="${C.RANGES[x]}">${x}</button>`).join("")}</div>`;
  const homeMove = (s) => { const y = worth(s, s.hr); return moved(y[C.N] - y[0], y[0], C.RANGES[s.hr]); };
  const signed = (c) => `${c < 0 ? "−" : "+"}${cents(c)}`;
  const dayMove = (t) => { const y = line(t, "1D"), d = ((y[C.N] - y[0]) / y[0]) * 100; return `<span class="mv ${d < 0 ? "dn" : "up"}"><i></i><span class="vh">${d < 0 ? "Down" : "Up"} </span>${Math.abs(d).toFixed(2)}%</span>`; };
  const HR = ["1D", "4D", "1W", "1M"], SR = [...HR, "All"];
  const qrLive = (hole) => {
    const n = window.QR.n, c = (n - 1) / 2, rings = {};
    window.QR.d.replace(/M(\d+) (\d+)h1v1h-1z/g, (m, x, y) => { const r = Math.round(Math.hypot(x - c, y - c)); (rings[r] ??= []).push(m); });
    return `<div class="qr" role="img" aria-label="Sample QR code"${hole ? ` data-f="${hole}"` : ""}><svg viewBox="0 0 ${n} ${n}" shape-rendering="crispEdges">${Object.entries(rings).map(([r, d]) => `<path style="--i:${r}" d="${d.join("")}"/>`).join("")}</svg></div>`;
  };

  const screens = {
    // Setup
    welcome: () => `<div class="scr"><div class="mid"><span class="mk" style="margin-bottom:20px" data-f="pouch">${mark(112)}</span><h2 class="h" style="font-size:36px;letter-spacing:-.04em">Your stocks, spendable.</h2></div><div class="stack"><button class="btn btn-1" data-go="country">Create account</button><button class="btn btn-2" data-go="signin">Open my account</button></div></div>`,
    signin: () => `<div class="scr">${bar("welcome", "")}<div class="mid"><span class="fp">${ic("passkey", 112)}${ic("passkey", 112)}</span><h2 class="h" style="margin-top:20px">Welcome back</h2></div><div class="stack"><button class="btn btn-1" data-fp="home">Use my passkey</button><button class="btn btn-0" data-go="recover">I lost my passkey</button></div></div>`,
    recover: () => `<div class="scr">${bar("signin", "")}${head("Enter your recovery code", "You saved it when you opened your account.")}<div class="card pad code fill">${CODE.map((c, i) => `<span style="--i:${i}" data-c="${c}">····</span>`).join("")}</div><button class="btn btn-2 btn-s" style="width:100%" data-paste>Paste</button><div class="grow"></div><button class="btn btn-1" data-go="home" disabled>Get my account back</button></div>`,
    country: () => setup(1, "welcome", `${head("Where do you live?")}<label class="field">${flag}<select aria-label="Country"><option>Nigeria</option><option>India</option><option>Philippines</option><option>Ghana</option></select>${ic("expand", 18)}</label><label class="check"><input type="checkbox" data-id="agree"><span>I’m 18 or older, and I’ve read <u>what a stock token is</u>.</span></label>`, `<button class="btn btn-1" data-go="passkey" data-needs="agree">Continue</button>`),
    passkey: () => setup(2, "country", `<div class="mid" style="padding:36px 0 12px"><span class="fp">${ic("passkey", 112)}${ic("passkey", 112)}</span></div>${head("Lock it with your face or fingerprint", "No password to remember. Only you can move your money.")}`, `<button class="btn btn-1" data-fp="code">Create passkey</button><button class="btn btn-0">Use a password</button>`),
    code: () => setup(3, "passkey", `${head("Save your recovery code", "It’s the way back if you lose your passkey. We can’t show it again.")}<div class="card pad code">${CODE.map((c, i) => `<span style="--i:${i}">${c}</span>`).join("")}</div><div class="pair"><button class="btn btn-2 btn-s" style="width:100%" data-copy><span class="lb">Download</span><span class="cp">${ic("receive", 18)}${ic("check", 18)}</span></button>${copyBtn("Copy")}</div><label class="check"><input type="checkbox" data-id="saved"><span>I’ve saved it somewhere private</span></label>`, `<button class="btn btn-1" data-go="where" data-needs="saved">Continue</button>`),
    where: () => setup(4, "code", `${head("Where are your stocks?")}<div class="card">${door("connect", okx, "In OKX Wallet", "Connect once and pick")}${door("send", "wallet", "In another wallet", "Send to your address")}${door("send", "globe", "On an exchange", "Withdraw to your address")}${door("send", "coins", "I don’t have any yet", "Start with dollars")}</div>`, `<button class="btn btn-0" data-go="empty">Do this later</button>`),
    connect: () => setup(4, "where", `<div class="mid join" style="flex:none;padding:28px 0 8px" aria-hidden="true">${okx}<span class="dots"><i></i><i></i><i></i></span><span class="disc big disc-act">${mark(34)}</span></div>${head("Connect OKX Wallet once", "Tick the stocks you want in Pouch. Nothing stays connected.")}<ul class="card vows"><li>${ic("check", 20)}You confirm every move in OKX Wallet</li><li>${ic("lock", 20)}We never ask for a recovery phrase</li><li>${ic("safe", 20)}It disconnects when your stocks arrive</li></ul>`, `<button class="btn btn-1" data-connect>Connect</button><button class="btn btn-0" data-go="send">Use my address instead</button>`),
    handoff: () => setup(4, "connect", `${head("Carry on in OKX Wallet", "It opens a Pouch page there and asks for this code.")}<div class="card pad four" role="img" aria-label="Your code is 7 3 1 4">${[..."7314"].map((c, i) => `<span class="num num-l" style="--i:${i}">${c}</span>`).join("")}</div><p class="sec sm" style="text-align:center">Type it only in OKX Wallet. Nobody from Pouch will ask you for it.</p>`, `<button class="btn btn-1" data-go="bring">Open OKX Wallet</button><button class="btn btn-0" data-go="send">Use my address instead</button>`),
    bring: () => `<div class="scr"><div class="topbar" style="justify-content:center">${lockup(26)}</div>${head("Is this your Pouch account?", "Your stocks will go here.")}<div class="card"><div class="row"><span class="disc disc-act">A</span><span><b>amara</b><small>0x7a3F…c21E</small></span></div></div><div class="stack" style="gap:12px"><p><b style="font-weight:600">Type the code from your Pouch</b></p><div class="four typed" data-code>${[0, 1, 2, 3].map(() => `<span class="num num-l"></span>`).join("")}</div><p class="sec sm">Did someone send you this page, or a code? Close it. Your stocks would go to them.</p></div><div class="grow"></div>${keys}</div>`,
    needokb: () => setup(4, "pick", `<div class="mid" style="flex:none;padding:28px 0 8px">${okx.replace("okx", "okx big")}</div>${head("Add a little OKB first", "X Layer takes its network fee in OKB. A few cents covers all three moves.")}${kv([["In OKX Wallet", "0 OKB"], ["Needed", "About 0.0004 OKB"]])}`, `<button class="btn btn-1" data-go="pick" data-back>Check again</button><button class="btn btn-0" data-go="empty">Do this later</button>`),
    wrongnet: () => setup(4, "connect", `<div class="mid" style="flex:none;padding:28px 0 8px">${okx.replace("okx", "okx big")}</div>${head("No stocks found on X Layer", "This wallet’s stocks may be on another network. Pouch only takes xStocks on X Layer.")}`, `<button class="btn btn-1" data-go="connect" data-back>Choose another wallet</button><button class="btn btn-0" data-go="send">Use my address instead</button>`),
    pick: (s) => setup(4, "connect", `${head("Choose what to move", "Found in OKX Wallet")}<div class="card">${OWN.map((t) => `<label class="row" style="cursor:pointer">${disc(t)}<span><b>${t}</b><small>${fresh().h[t][0]} shares</small></span><span class="end">${usd(fresh().h[t][1])}</span><span class="check"><input type="checkbox" data-pick="${t}"${s.pick.includes(t) ? " checked" : ""} aria-label="Move ${t}"></span></label>`).join("")}</div>`, `<p class="sec" style="font-size:14px;text-align:center;padding-bottom:4px">Anyone can see transfers on X Layer.</p><button class="btn btn-1" data-go="moving" data-movebtn><span>Move</span><span data-roll="mv">${usd(s.pick.reduce((a, t) => a + fresh().h[t][1], 0))}</span></button>`),
    send: () => setup(4, "where", `${head("Send to this address", "On the X Layer network only")}${qrLive()}${copyBtn("0x7a3F…c21E", "field cpf", "justify-content:space-between;font-weight:500")}`, `<p class="wait" style="min-height:56px">Waiting for your stocks</p><button class="btn btn-0" data-go="arrived">Prototype only: they arrive</button>`),
    moving: (s) => `<div class="scr"><div class="topbar"></div><div class="stack"><h2 class="h" role="status" data-mvt>Confirm 1 of ${s.pick.length} in OKX Wallet</h2><p class="lead">Each stock is its own move. You can stop at any time.</p></div><div class="card">${s.pick.map((t, i) => `<div class="row" data-mv="${i}">${disc(t)}<span><b>${t}</b><small>${fresh().h[t][0]} shares</small></span><span class="mvs"><span class="dots" aria-hidden="true"><i></i><i></i><i></i></span></span></div>`).join("")}</div><div class="grow"></div><p class="sec sm" style="text-align:center">To 0x7a3F…c21E, your Pouch account</p></div>`,
    arrived: (s) => `<div class="scr"><div class="mid"><span class="drum"><i></i><canvas class="fillup" width="180" height="180" aria-hidden="true"></canvas></span><h2 class="num num-l" data-roll="arr" style="margin-top:12px">${usd(s.pick.reduce((a, t) => a + fresh().h[t][1], 0))}</h2><p class="lead got">${s.pick.map((t, i) => `<span style="--i:${i}">${fresh().h[t][0]} ${t}</span>`).join("")}</p></div><button class="btn btn-1" data-go="home">Go to Home</button></div>`,

    // Every day
    empty: () => `<div class="scr">${topHome}<div class="bal"><p class="sec">Spendable</p><p class="num num-xl">$0.00</p></div><button class="btn btn-1" data-go="where">Add your stocks</button><div class="mid sec"><p>Your stocks will show here</p></div>${tabs("home")}</div>`,
    home: (s) => `<div class="scr hm">${topHome}<div class="run"><div class="bal">${spend}<p class="num num-xl fit own" data-roll="bal">${show(s)}</p><button class="pill" data-cur aria-label="Switch currency"><span class="own" data-roll="alt">${show(s, s.cur === "USD" ? "NGN" : "USD")}</span>${ic("swap", 15)}</button><p class="tab mvl" data-hmove>${homeMove(s)}</p></div><div class="bleed">${homeChart(s)}</div>${ranges(HR, s.hr, "hrange")}<div class="pair"><button class="btn btn-1" data-go="who">Pay</button><button class="btn btn-3" data-sheet="add">Add</button></div><div class="card list">${s.cash ? `<div class="row" data-row="USD">${disc("USD")}<span><b>Cash</b><small>Digital dollars</small></span><span class="end"><span class="own">${usd(s.cash)}</span></span></div>` : ""}${OWN.map((t) => stockRow(s, t, `<span class="own" data-roll="v-${t}">${usd(s.h[t][1])}</span>`)).join("")}</div></div>${tabs("home")}</div>`,
    who: (s) => `<div class="scr">${bar("home", "Pay", `<button class="round" data-go="scan" aria-label="Scan a code">${ic("scan")}</button>`)}<label class="field">${ic("search", 20)}<input data-find placeholder="Name or address" aria-label="Name or address" autocomplete="off"></label><div class="card people">${Object.entries(WHO).map(([k, w]) => `<button class="row" data-who="${k}">${`<span class="disc"${s.who === k ? ' data-f="who"' : ""}>${w.i}</span>`}<span><b>${w.n}</b><small>${w.a}</small></span></button>`).join("")}</div></div>`,
    amount: (s) => { const w = WHO[s.who], c = sums(s); return `<div class="scr"><div class="topbar">${back("who")}<span class="whoami"><span class="disc" data-f="who">${w.i}</span><b class="ttl">${w.n}</b></span><span style="width:44px"></span></div><div class="mid"><p class="num num-xl amt" data-amt data-f="amt">$${s.amt || "0"}</p><button class="pill" style="margin-top:8px" data-sheet="source">From <span data-src>${s.src}</span> ${ic("expand", 14)}</button><p class="sec tab hint" data-hint>You keep <span class="own" data-roll="hint">${n4(c.keep)}</span></p></div>${keys}<button class="btn btn-1" data-go="review" data-amount>Continue</button></div>`; },
    review: (s) => { const w = WHO[s.who], c = sums(s), gets = w.t ? `${n4(Math.floor((c.a / S[w.t].price) * 1e4) / 1e4)} ${w.t}` : usd(c.a);
      return `<div class="scr rev"><div class="topbar">${back("amount")}${s.closed ? '<span class="pill">Market closed</span><span style="width:44px"></span>' : ""}</div><div class="bal" style="padding-top:0"><span class="disc big" data-f="who">${w.i}</span><p class="nm" data-f="nm"><b>${w.n}</b> <span class="sec">${w.a}</span></p><p class="num num-xl" data-f="amt">${usd(c.a)}</p></div>${kv([["They get", gets + (w.t ? '<small>Their choice</small>' : "")], ["You use", `${n4(c.use)} ${s.src}<small><i class="qt" title="Price held for 30 seconds"></i>at <span data-roll="px">${usd(px(s))}</span></small>`], ["Fee", usd(c.fee)]])}${s.closed ? `<div class="warnbox"><p><b>1.2% below Friday’s price</b><br>${usd(px(s))} now, ${usd(S[s.src].price)} at the close.</p><label class="check"><input type="checkbox" data-id="ok"><span>I accept this price</span></label></div>` : ""}${keepBar(`${n4(c.keep)} ${s.src}`)}<div class="grow"></div><p class="oops" role="alert" hidden></p>${paybtn(`Pay ${usd(c.a)}`, s.closed ? "ok" : "")}</div>`; },
    paid: (s) => { const w = WHO[s.who], c = sums(s.last ? { ...s, ...s.last } : s); return `<div class="scr"><div class="topbar"></div><div class="bal" style="padding-top:0"><span class="disc big landed" data-f="who">${ic("check", 30)}</span><p class="nm" data-f="nm"><b>${w.n}</b> <span class="sec">${w.a}</span></p><p class="num num-xl" data-f="amt">${usd(c.a)}</p><p class="lead" role="status">Paid</p></div>${keepBar(`${n4(c.keep)} ${s.src}`)}<div class="grow"></div><div class="pair"><button class="btn btn-2" data-go="receipt">Receipt</button><button class="btn btn-1" data-go="home">Done</button></div></div>`; },
    receipt: (s) => { const c = sums(s.last ? { ...s, ...s.last } : s), w = WHO[s.who]; return `<div class="scr">${bar(s.last ? "home" : "activity", "Receipt")}<div class="slip"><div class="paper card pad"><div class="bal" style="padding:12px 0 20px"><span class="disc">${w.i}</span><p><b style="font-weight:600">${w.n}</b></p><p class="num num-l">${usd(c.a)}</p></div>${[["You used", `${n4(c.use)} ${s.src}`], ["Price", usd(px(s))], ["Fee", usd(c.fee)], ["When", "Today, 9:41"], ["Transaction", "0x9f2c…41d8"]].map(([a, b]) => `<div class="kv"><span>${a}</span><span>${b}</span></div>`).join("")}</div></div><div class="grow"></div><button class="btn btn-1" data-copy><span class="lb">Share</span><span class="cp">${ic("share", 18)}${ic("check", 18)}</span></button></div>`; },
    stock: (s) => { const t = s.stk, r = s.rng, y = line(t, r), q = s.h[t]?.[0] ?? 0;
      return `<div class="scr">${`<div class="topbar">${back(OWN.includes(t) ? "home" : "stocks")}<span class="whoami">${disc(t, "stk")}<b class="ttl">${t}</b></span><span style="width:44px"></span></div>`}<div class="stack" style="gap:8px"><p class="sec" data-when>Tracks ${S[t].co}</p><p class="num num-xl" data-price>${usd(S[t].price)}</p><p class="tab mvl" data-delta>${moved(y[C.N] - y[0], y[0], C.RANGES[r])}</p></div><div class="bleed">${C.draw({ r, ys: y, marks: q ? SMARK[t]?.[r] : [], label: `${t} price over time`, hilo: true, h: 200 })}</div>${ranges(SR, r, "range")}${q ? `<div class="card pad kvs mine"><div class="kv"><span>You have</span><span>${n4(q).replace(/\.?0+$/, "")} shares</span></div><div class="kv"><span data-worthl>Worth</span><span data-worth>${usd(s.h[t][1])}</span></div><div class="kv"><span data-minel>Moved, ${C.RANGES[r]}</span><span data-mine>${signed((y[C.N] - y[0]) * q)}</span></div></div>` : ""}<div class="grow"></div>${q ? `<div class="pair"><button class="btn btn-1" data-go="who" data-use="${t}">Pay with it</button><button class="btn btn-2" data-go="swap">Swap</button></div>` : `<button class="btn btn-1" data-go="swap" data-to="${t}">Swap for ${t}</button>`}</div>`; },
    stocks: (s) => `<div class="scr hm"><div class="topbar"><h2 class="h">Stocks</h2><button class="round" aria-label="Search">${ic("search")}</button></div><div class="run"><p class="sec">Yours</p><div class="card list">${OWN.map((t) => stockRow(s, t, `<b>${usd(S[t].price)}</b><small>${dayMove(t)}</small>`)).join("")}</div><p class="sec">More on X Layer</p><div class="card list">${Object.keys(S).filter((t) => !OWN.includes(t)).map((t) => stockRow(s, t, `<b>${usd(S[t].price)}</b><small>${dayMove(t)}</small>`)).join("")}</div><p class="sec sm">Tokens that track a price. They aren’t shares, and the companies aren’t involved.</p></div>${tabs("stocks")}</div>`,
    activity: (s) => `<div class="scr"><div class="topbar"><h2 class="h">Activity</h2><button class="round" aria-label="Search">${ic("search")}</button></div><p class="sec">Today</p><div class="card list log">${s.log.slice(0, 6).map(act).join("")}</div>${tabs("activity")}</div>`,
    swap: (s) => { const { from, to, amt } = s.sw, p = (t) => t === "USD" ? 1 : S[t].price, u = (t, v) => t === "USD" ? usd(v) : `${n4(v / p(t))} ${t}`; const side = (t, l, v, id) => `<div class="card pad side" data-f="sw-${t}" data-side="${id}"><span class="sec">${l}</span><div class="sl">${disc(t)}<b>${t === "USD" ? "Cash" : t}</b><span class="num num-m">${u(t, v)}</span></div></div>`;
      return `<div class="scr">${bar("home", "Swap")}<div class="mid" style="flex:none;padding:16px 0"><p class="num num-xl">${usd(amt)}</p></div><div class="sides">${side(from, "From", amt, "a")}<button class="round flip" data-flip aria-label="Switch the two around">${ic("swap", 22)}</button>${side(to, "To", amt * 0.995, "b")}</div>${kv([["Fee", usd(amt * 0.005)]])}${keepBar(from === "USD" ? usd(Math.max(0, s.cash - amt)) : `${n4(Math.max(0, s.h[from][0] - amt / p(from)))} ${from}`)}<div class="grow"></div>${paybtn(`Swap ${usd(amt)}`).replace("data-pay", "data-swap")}</div>`; },
    receive: () => `<div class="scr">${bar("home", "Receive")}<div class="mid" style="gap:20px">${qrLive()}<div><p style="font-size:24px;font-weight:600;letter-spacing:-.03em">amara</p><p class="sec">0x7a3F…c21E</p></div></div><p class="sec sm" style="text-align:center">Dollars or xStocks, on X Layer only</p><div class="pair"><button class="btn btn-2" data-copy><span class="lb">Copy</span><span class="cp">${ic("copy", 18)}${ic("check", 18)}</span></button><button class="btn btn-1">Share</button></div></div>`,
    request: (s) => `<div class="scr">${bar("home", "Ask for a payment")}<div class="mid"><p class="num num-xl">$350.00</p><p class="lead">Used laptop</p><p class="lead tab" data-gets>You get <b style="color:var(--text);font-weight:600" data-roll="gets">${s.nvda ? "2.5616 NVDA" : "$350.00"}</b></p></div><div class="seg" role="group" aria-label="Receive as" data-recv><button class="${s.nvda ? "" : "on"}">Cash</button><button class="${s.nvda ? "on" : ""}">NVDA</button></div><button class="btn btn-1" data-copy><span class="lb">Copy link</span><span class="cp">${ic("link", 18)}${ic("check", 18)}</span></button></div>`,
    link: () => `<div class="scr"><div class="topbar" style="justify-content:center">${lockup(26)}</div><div class="mid"><span class="disc big disc-act">A</span><p class="lead" style="margin-top:8px"><b style="color:var(--text);font-weight:600">amara</b> asks for</p><p class="num num-xl">$350.00</p><p class="lead">Used laptop</p></div><div class="stack"><button class="btn btn-1" data-go="review" data-use="AAPL">${mark(24)} Pay with Pouch</button><button class="btn btn-2">Use another wallet</button></div></div>`,
    scan: () => `<div class="scr cam" data-t="dark"><div class="topbar"><button class="round" data-go="home" data-back aria-label="Close">${ic("close", 20)}</button></div><div class="mid"><div class="look">${qrLive()}<i></i><i></i><i></i><i></i></div></div><p class="lead" style="text-align:center" role="status">Point at a Pouch code</p><button class="btn btn-2">Paste a link</button></div>`,
    news: () => `<div class="scr">${bar("home", "Notifications")}<div class="card list">${[["receive", "kofi paid you", "$40.00", "2 min ago"], ["success", "AAPL dividend", "Your shares grew by 0.005", "Yesterday"], ["safe", "New passkey added", "On this phone", "Monday"]].map(([i, t, b, w], n) => `<div class="row nw" style="--i:${n}"><span class="disc">${ic(i, 20, I.regular[i] ? "regular" : "fill")}</span><span><b>${t}</b><small>${b}</small></span><span class="end sec sm">${w}</span></div>`).join("")}</div></div>`,
    settings: (s) => `<div class="scr">${bar("home", "Settings")}<div class="who2"><span class="disc big disc-act">A</span><div><b>amara</b><p class="sec">0x7a3F…c21E</p></div></div><div class="card list">${setRow("When I get paid", s.nvda ? "NVDA" : "Cash", "request")}${sw("Use cash first", true)}${sw("App lock", false)}</div><div class="card pad" style="display:grid;gap:12px"><b style="font-weight:600">Appearance</b><div class="seg" role="group" aria-label="Appearance" data-theme-pick><button>Light</button><button>Dark</button></div></div><div class="card list">${setRow("Security", "", "code")}${setRow("Limits", "$1,000 a day")}${setRow("Help", "")}</div></div>`,
    till: () => `<div class="scr till"><div class="topbar" style="justify-content:center"><b class="ttl">Café Mila</b></div><div class="mid" style="gap:20px"><p class="num num-xl" data-f="amt">$24.00</p>${qrLive()}</div><p class="wait" role="status" style="min-height:56px">Waiting for payment</p><button class="btn btn-0" data-till>Prototype only: they pay</button></div>`,
    offline: () => `<div class="scr">${topHome}<div class="toast on stay" role="status">${ic("offline", 20)}<span>You’re offline. Nothing has been sent.</span></div><div class="bal" style="padding-top:64px"><p class="sec">Last seen today, 9:41</p><p class="num num-xl" style="color:var(--sec)">$6,242.92</p></div><div class="pair"><button class="btn btn-1" disabled>Pay</button><button class="btn btn-3" disabled>Add</button></div><div class="grow"></div>${tabs("home")}</div>`,
  };
  const sheets = {
    add: () => ["Add", door("where", "wallet", "Bring your stocks", "From a wallet or exchange") + door("receive", "coins", "Add dollars", "USDC, USDG or USDT0") + door("request", "link", "Ask for a payment", "Share a link or QR code")],
    source: (s) => ["Pay from", OWN.map((t) => `<button class="row" data-pickfrom="${t}" aria-pressed="${s.src === t}">${disc(t)}<span><b>${t}</b><small>${usd(s.h[t][1])}</small></span><span class="rad">${ic("check", 16)}</span></button>`).join("")],
  };
  /* The square pouch: the logo drawn in squares. Size carries the light, so it has volume with no gradient.
     The light drifts slowly; pay() lifts out a few squares and the rest stay. */
  function pouch(canvas, { color = "#fff", cols = 62, drift = true } = {}) {
    const cx = canvas.getContext("2d"), body = new Path2D(BODY), tie = new Path2D(TIE);
    const calm = matchMedia("(prefers-reduced-motion: reduce)");
    const cells = [], a = (-8 * Math.PI) / 180, step = 100 / cols;
    for (let gy = 0; gy < cols; gy++) for (let gx = 0; gx < cols; gx++) {
      const X = -1.33 + (gx + .5) * step - 50, Y = 2.52 + (gy + .5) * step - 62;
      const x = X * Math.cos(-a) - Y * Math.sin(-a) + 50, y = X * Math.sin(-a) + Y * Math.cos(-a) + 62;
      const b = cx.isPointInPath(body, x, y), t = !b && cx.isPointInPath(tie, x, y);
      if (!b && !t) continue;
      const [ox, oy, rx, ry] = b ? [50, 63, 40, 33] : [50, 20, 19, 10.5];
      const nx = (x - ox) / rx, ny = (y - oy) / ry;
      cells.push({ gx, gy, nx, ny, nz: Math.sqrt(Math.max(.02, 1 - nx * nx - ny * ny)), k: 1, out: 0, t: 0, j: Math.random() });
    }
    let W = 0, dpr = 1, raf = 0, seen = true, flying = [], px = null, wash = null, near = null;
    const size = () => { dpr = Math.min(devicePixelRatio || 1, 2); W = canvas.clientWidth; canvas.width = canvas.height = Math.round(W * dpr); draw(performance.now()); };
    function draw(now) {
      const s = (W / cols) * dpr, t = calm.matches || !drift ? 0 : now / 4200;
      const lx = px ?? -.5 + Math.sin(t) * .28, ly = -.62, lz = .62, len = Math.hypot(lx, ly, lz);
      cx.clearRect(0, 0, canvas.width, canvas.height); cx.fillStyle = color; cx.beginPath();
      const lit = [];
      for (const c of cells) {
        if (c.k < 1 && !c.out) c.k = Math.min(1, c.k + .03);
        if (c.k <= 0 || now < c.t) continue;
        const l = Math.max(0, (c.nx * lx + c.ny * ly + c.nz * lz) / len), z = s * Math.min(.96, .16 + .76 * l + (near ? .5 * Math.max(0, 1 - Math.hypot(c.gx / cols - near[0], c.gy / cols - near[1]) * 7) : 0)) * c.k;
        // Falling: plain gravity, then one small rebound when it lands
        let y = c.gy * s;
        if (c.t) { const q = (now - c.t) / 1000, h = y + s * 4, g = canvas.height * 9, tl = Math.sqrt((2 * h) / g); if (q < tl) y = -s * 4 + (g * q * q) / 2; else { const r = q - tl; y -= Math.max(0, r * (.1 - r)) * canvas.height * 6; if (r > .3) c.t = 0; } }
        const box = [c.gx * s + (s - z) / 2, y + (s - z) / 2, z, z];
        if (wash && now - wash.t > (cols - c.gy) * wash.d) lit.push(box); else cx.rect(...box);
      }
      cx.fill();
      if (lit.length) { cx.fillStyle = wash.c; cx.beginPath(); lit.forEach((b) => cx.rect(...b)); cx.fill(); cx.fillStyle = color; }
      flying = flying.filter((f) => {
        const p = Math.min(1, Math.max(0, (now - f.t) / 900)), e = 1 - (1 - p) ** 3, z = s * .8 * (1 - p * .35);
        const x = f.x + (f.tx - f.x) * e, y = f.y + (f.ty - f.y) * e - Math.sin(p * Math.PI) * 40 * dpr;
        if (p > 0) cx.fillRect(x, y, z, z);
        return p < 1;
      });
    }
    const loop = (n) => { draw(n); raf = seen && !calm.matches ? requestAnimationFrame(loop) : 0; };
    new ResizeObserver(size).observe(canvas);
    new IntersectionObserver(([e]) => { seen = e.isIntersecting; if (seen && !raf && !calm.matches) raf = requestAnimationFrame(loop); }).observe(canvas);
    return {
      light: (v) => { px = v; },
      touch: (x, y) => { near = x === undefined ? null : [x, y]; },
      /* Squares drop in and stack from the bottom, in as many loads as there are stocks. Resolves when they have settled. */
      fill(loads = 1, gap = 620) {
        if (calm.matches) return Promise.resolve();
        const now = performance.now(), low = [...cells].sort((a, b) => b.gy + b.j * 2 - (a.gy + a.j * 2)), per = Math.ceil(low.length / loads);
        low.forEach((c, i) => { const load = Math.floor(i / per); c.k = 1; c.t = now + (load * gap + ((i % per) / per) * gap * .8) * M.k; });
        return M.wait(loads * gap + 420);
      },
      wash(c) { wash = c ? { c, t: performance.now(), d: 14 * M.k } : null; if (calm.matches) draw(performance.now()); },
      pay(tx = 1, ty = .25, n = 16) {
        if (calm.matches) return;
        const s = (W / cols) * dpr, now = performance.now();
        const near = cells.filter((c) => c.nx > .1 && c.ny < -.2 && c.k === 1).sort((p, q) => q.nx - q.ny - (p.nx - p.ny)).slice(0, 60).sort(() => Math.random() - .5).slice(0, n);
        near.forEach((c, i) => { c.k = 0; c.out = 1; flying.push({ x: c.gx * s, y: c.gy * s, tx: tx * W * dpr, ty: ty * W * dpr, t: now + i * 22 }); setTimeout(() => { c.out = 0; }, 3600 + i * 30); });
      },
    };
  }
  return { spend, ic, mark, lockup, nav, screens, sheets, pouch, disc, S, WHO, fresh, sums, total, show, usd, n4, px, line, worth, moved, signed, homeMove, homeChart, ranges, HMARK, SMARK, HR, SR, OWN, okx, act, stockRow, paybtn, keepBar, TABS, I };
})();
