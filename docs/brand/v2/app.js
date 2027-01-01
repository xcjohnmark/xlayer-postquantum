// Makes the screens live: P.app(element, { start, theme, phone, tour, state }). Every preview on every page uses this.
P.app = (root, { start = "welcome", theme, phone = true, tour, loop = true, state = {}, onTheme, exit } = {}) => {
  const { sums, show, usd, n4, total, S, WHO } = P, { roll, thumb, mark, carry, nod, land, send, wait, ms, calm } = M;
  let s, at, busy = false, lock = 0, timers = [], over = null, touring;
  root.classList.add("ui"); if (theme) root.dataset.t = theme;
  if (phone) { root.classList.add("phone"); root.innerHTML = '<div class="bar" aria-hidden="true"><span>9:41</span><i></i></div><div class="view"></div>'; }
  const view = root.querySelector(".view"), $ = (q) => view.querySelector(q), $$ = (q) => [...view.querySelectorAll(q)];
  const after = (t, fn) => timers.push(setTimeout(fn, t * M.k));
  const TAB = P.TABS.map(([g]) => g), SETUP = ["welcome", "country", "passkey", "code", "where", "connect", "handoff", "bring", "needokb", "wrongnet", "pick", "send", "moving", "arrived"];
  const buzz = () => navigator.userActivation?.hasBeenActive && navigator.vibrate?.(10);
  const quiet = () => { timers.forEach(clearTimeout); timers = []; lock++; busy = false; };

  function go(to, { back = false, still = false } = {}) {
    $$(".ghost").forEach((g) => g.remove()); quiet();
    const mine = lock, was = at, old = still || calm.matches ? null : $(".scr"), hadNav = !!$(".nav"), before = still ? new Map() : mark(view); at = to; over = null;
    view.classList.remove("recede"); view.innerHTML = P.screens[to](s) + (exit?.wide?.(to, s) ?? "");
    $$(".seg").forEach((g) => thumb(g, Math.max(0, [...g.children].filter((x) => x.matches("button")).findIndex((b) => b.classList.contains("on"))), false));
    const nav = $(".nav"); if (nav) { const i = TAB.indexOf(to), j = TAB.indexOf(was); if (j >= 0 && j !== i && !still) { thumb(nav, j, false); void nav.offsetWidth; thumb(nav, i); } else thumb(nav, Math.max(0, i), false); }
    const tab = TAB.includes(to) && TAB.includes(was); // tabs are opened all day, so their content is simply there
    if (!still && !tab) {
      carry(view, before, { shift: SETUP.includes(to) && SETUP.includes(was) ? (back ? -20 : 20) : 0, nav: hadNav });
      // The old screen fades out on top, so there is never an empty frame between the two
      if (old) { old.classList.add("ghost"); old.inert = true; old.querySelectorAll("[data-f]").forEach((e) => { if ($(`[data-f="${e.dataset.f}"]`)) e.style.visibility = "hidden"; }); view.append(old); old.animate([{ opacity: 1 }, { opacity: 0 }], { duration: ms(1), fill: "forwards" }).finished.then(() => old.remove(), () => old.remove()); }
    }
    eye(); gate(); enter(to, was, mine); exit?.change?.(to, s);
  }

  // Amounts put away stay away on every screen until the eye brings them back
  const eye = () => { const off = root.classList.contains("veiled"); $$("[data-eye]").forEach((e) => e.setAttribute("aria-label", off ? "Show amounts" : "Hide amounts")); $$(".own").forEach((e) => e.toggleAttribute("aria-hidden", off)); };

  // What each screen does on arrival
  function enter(to, was, mine) {
    const still = () => mine === lock;
    if (to === "arrived") {
      const c = $(".fillup"), pou = P.pouch(c, { cols: 26, drift: false, color: getComputedStyle(root).getPropertyValue("--text").trim() }), h = P.fresh().h; let sum = 0;
      if (!calm.matches) { roll($("[data-roll=arr]"), "$0.00", { from: "$0.00", beats: 0 }); s.pick.forEach((t, i) => after(i * 620 + 420, () => { sum += h[t][1]; roll($("[data-roll=arr]"), usd(sum)); })); }
      pou.fill(s.pick.length).then(() => { if (!still()) return; c.parentNode.classList.add("ok"); pou.wash(getComputedStyle(root).getPropertyValue("--on-signal").trim()); });
    }
    if (to === "moving") moving();
    if (to === "bring") s.code = "";
    if (to === "scan" && !s.noScan) after(1500, () => { $(".look").classList.add("lock"); after(720, () => { s.who = "mila"; s.amt = "24"; go("review"); }); });
    if (to === "home") {
      homeChart(view);
      if (was === "arrived" || was === "empty") return;
      if (s.last && !s.last.seen) {
        s.last.seen = true; const v = { ...s, ...s.last };
        $$("[data-roll=bal]").forEach((e) => roll(e, show(s), { from: show(v), beats: 6 })); $$("[data-roll=alt]").forEach((e) => { const o = s.cur === "USD" ? "NGN" : "USD"; roll(e, show(s, o), { from: show(v, o), beats: 6 }); });
        const e = $(`[data-roll="v-${s.src}"]`); if (e && v.h[s.src]) roll(e, usd(s.h[s.src][1]), { from: usd(v.h[s.src][1]), beats: 6 });
      }
      if (s.incoming) after(1300, arrive);
    }
    if (to === "activity" && was && s.last && !s.last.logged) { s.last.logged = true; drop($(".log")); }
    if (to === "review") {
      const q = $(".qt"); q?.addEventListener("animationiteration", () => { const p = $("[data-roll=px]"), b = P.px(s); roll(p, usd(b + (Math.random() * 6 - 3) / 100)); });
    }
    if (to === "stock") chart();
    if (to === "till" && s.autoTill) after(1800, tillPaid);
    if (to === "settings") thumb($("[data-theme-pick]"), root.dataset.t === "dark" ? 1 : 0, false);
  }

  // A new row lands on the list and pushes it down
  function drop(list) {
    if (!list || calm.matches) return;
    const [first, ...rest] = list.children, h = first.offsetHeight;
    first.animate([{ transform: `translateY(${-h}px)`, opacity: 0 }, { transform: "none", opacity: 1 }], { duration: ms(3), easing: M.EASE });
    rest.forEach((r) => r.animate([{ transform: `translateY(${-h}px)` }, { transform: "translateY(5px)", offset: 0.7 }, { transform: "none" }], { duration: ms(4), easing: M.EASE }));
  }
  function arrive() {
    if (at !== "home" || $(".toast")) return;
    const t = document.createElement("div"); t.className = "toast"; t.setAttribute("role", "status");
    t.innerHTML = `<span class="disc">${P.ic("check", 20)}</span><span>kofi paid you $40.00</span>`; view.append(t); void t.offsetWidth; t.classList.add("on");
    s.cash += 40; s.log.unshift(["receive", "kofi", "Cash", "+$40.00"]);
    after(300, () => {
      const list = $(".scr .list"), had = $('[data-row="USD"]'); $$("[data-roll=bal]").forEach((e) => roll(e, show(s), { beats: 6 })); $$("[data-roll=alt]").forEach((e) => roll(e, show(s, s.cur === "USD" ? "NGN" : "USD"), { beats: 6 }));
      if (!had && list) { list.insertAdjacentHTML("afterbegin", `<div class="row" data-row="USD">${P.disc("USD")}<span><b>Cash</b><small>Digital dollars</small></span><span class="end">${usd(s.cash)}</span></div>`); drop(list); }
      exit?.change?.("home", s, true);
    });
    after(3000, () => t.classList.remove("on")); after(3400, () => t.remove());
  }

  // Paying: the button closes, the money crosses, lime marks where it landed
  async function pay(btn, box = view, to = box.querySelector('[data-f="who"]'), done = () => go("paid")) {
    if (busy) return; busy = true; const mine = lock, fail = s.fail; s.fail = false;
    btn.classList.add("shut"); btn.setAttribute("aria-label", "Sending"); box.querySelector(".oops")?.setAttribute("hidden", "");
    if (box === view) M.go($(".topbar"), [{ opacity: 1 }, { opacity: 0 }], 1, { fill: "forwards" });
    await wait(s.hold ?? 1300); if (mine !== lock) return;
    btn.classList.add("gone"); if (fail) {
      await send(root, btn, to, { back: true }); if (mine !== lock) return;
      btn.classList.remove("gone", "shut"); btn.removeAttribute("aria-label"); btn.querySelector(".pl span").textContent = "Try again"; const o = $(".oops"); o.hidden = false; o.textContent = "X Layer is having a hiccup. No money has moved."; M.go(o, [{ opacity: 0 }, { opacity: 1 }], 2); M.go($(".topbar"), [{ opacity: 0 }, { opacity: 1 }], 1, { fill: "forwards" }); busy = false; return;
    }
    await send(root, btn, to); if (mine !== lock) return;
    buzz(); land(to.closest(".field,.side") ?? to); settle(); done();
  }
  function settle() {
    const c = sums(s); s.last = { h: structuredClone(s.h), cash: s.cash, amt: s.amt };
    s.h[s.src] = [Math.round(c.keep * 1e4) / 1e4, Math.max(0, s.h[s.src][1] - c.a - c.fee)]; s.log.unshift(["shop", WHO[s.who].n, `From ${s.src}`, `−${usd(c.a)}`]);
  }
  async function swap(btn) {
    if (busy) return; busy = true; const mine = lock, { from, to, amt } = s.sw, d = $('[data-side="b"] .disc'), p = (t) => (t === "USD" ? 1 : S[t].price);
    btn.classList.add("shut"); await wait(1200); if (mine !== lock) return; btn.classList.add("gone");
    await send(root, $('[data-side="a"] .disc'), d); if (mine !== lock) return;
    d.innerHTML = P.ic("check", 22); d.classList.add("landed"); land($('[data-side="b"]'));
    s.last = { h: structuredClone(s.h), cash: s.cash }; const take = (t, v) => { if (t === "USD") s.cash = Math.max(0, s.cash + v); else { const [q, w] = s.h[t] ?? [0, 0]; s.h[t] = [Math.max(0, q + v / p(t)), Math.max(0, w + v)]; } }; take(from, -amt); take(to, amt * 0.995); s.log.unshift(["swap", `${from} to ${to === "USD" ? "cash" : to}`, "Swap", usd(amt)]);
    btn.classList.remove("gone", "shut"); btn.removeAttribute("data-swap"); btn.dataset.go = "home"; btn.querySelector(".pl").textContent = "Done"; busy = false;
  }
  async function tillPaid() {
    const old = $(".wipe"); if (old || at !== "till") return;
    const c = document.createElement("canvas"); c.className = "wipe"; view.append(c); const x = c.getContext("2d"), w = c.clientWidth, h = c.clientHeight, g = 26, mine = lock; c.width = w; c.height = h;
    x.fillStyle = getComputedStyle(root).getPropertyValue("--signal").trim(); const cx = w / 2, cy = h * 0.55, far = Math.hypot(w, h) * 0.62;
    const end = () => { x.fillRect(0, 0, w, h); const d = document.createElement("div"); d.className = "tillok"; d.innerHTML = `${P.ic("check", 64)}<p class="num num-xl">$24.00</p><p style="font-size:20px;font-weight:500" role="status">Paid by amara</p>`; view.append(d); M.go(d, [{ opacity: 0, transform: "translateY(12px)" }, { opacity: 1, transform: "none" }], 2); buzz(); };
    if (calm.matches) return end();
    const t0 = performance.now(), f = (t) => { if (mine !== lock) return; const p = (t - t0) / ms(5); x.clearRect(0, 0, w, h); let full = true; for (let yy = 0; yy < h; yy += g) for (let xx = 0; xx < w; xx += g) { const q = Math.min(1, Math.max(0, p * 1.5 - Math.hypot(xx + g / 2 - cx, yy + g / 2 - cy) / far) * 2.4); if (q < 1) full = false; const z = g * q; x.fillRect(xx + (g - z) / 2, yy + (g - z) / 2, z + (q === 1 ? 0.5 : 0), z + (q === 1 ? 0.5 : 0)); } full ? end() : requestAnimationFrame(f); }; requestAnimationFrame(f);
  }

  // Two currencies change places. They never roll into each other: halfway would show an amount nobody has.
  function trade(big, bigText, small, smallText) {
    const A = big.getBoundingClientRect(), B = small.getBoundingClientRect(), z = M.scaleOf(root);
    for (const [e, t, from] of [[big, bigText, B], [small, smallText, A]]) {
      e._v = undefined; e.textContent = t; if (calm.matches) continue;
      const c = e.getBoundingClientRect(), k = from.height / c.height; e.style.display = "inline-block";
      e.animate([{ transform: `translate(${(from.left + from.width / 2 - c.left - c.width / 2) / z}px,${(from.top + from.height / 2 - c.top - c.height / 2) / z}px) scale(${k})`, opacity: e === big ? 1 : 0.35 }, { transform: "none", opacity: 1 }], { duration: ms(3), easing: M.EASE });
    }
  }

  function gate() {
    $$("[data-needs]").forEach((b) => { b.disabled = !$(`[data-id="${b.dataset.needs}"]`)?.checked; });
    const b = $("[data-amount]"); if (b) { const c = sums(s); b.disabled = !(c.a > 0) || c.a > c.max; }
    const m = $("[data-movebtn]"); if (m) m.disabled = !s.pick.length;
  }
  function type(key) {
    const code = $("[data-code]"); if (code) return digit(code, key);
    const el = $("[data-amt]"); if (!el) return; const v = s.amt; let n = v;
    if (key === "del") n = v.slice(0, -1); else if (key === ".") n = v.includes(".") ? v : (v || "0") + "."; else if (!/\.\d\d$/.test(v) && v.length < 8) n = (v === "0" ? "" : v) + key;
    if (n === v) return void nod(el);
    s.amt = n; const t = "$" + (n || "0").replace(/^\d+/, (d) => d.replace(/\B(?=(\d{3})+$)/g, ",")); el.dataset.n = t.length; el.innerHTML = [...t].map((ch, i) => `<span${key !== "del" && i === t.length - 1 ? ' class="tin"' : ""}>${ch}</span>`).join(""); el.style.color = n ? "" : "var(--off)";
    const c = sums(s), h = $("[data-hint]"), over = c.a > c.max;
    const kn = $("[data-keepnum]"); if (kn && !over) { roll(kn, n4(c.keep), { beats: 3 }); $("[data-fee]").textContent = usd(c.fee); $("[data-pay] .pl span").textContent = `Pay ${usd(c.a)}`; }
    if (kn) $(".wide [data-pay]").disabled = !(c.a > 0) || over;
    if (over) { if (!h.dataset.over) nod(el); h.dataset.over = 1; h.textContent = `You can spend up to ${usd(c.max)}`; h.style.color = "var(--down)"; }
    else { if (h.dataset.over) { delete h.dataset.over; h.style.color = ""; h.innerHTML = kn ? "" : 'You keep <span data-roll="hint"></span>'; if (!kn) $("[data-roll=hint]").textContent = n4(c.keep); } if (!kn) roll($("[data-roll=hint]"), n4(c.keep), { beats: 3 }); }
    gate();
  }

  // The four-digit check on the page that opens inside OKX Wallet
  function digit(box, key) {
    if (key === ".") return void nod(box); s.code = key === "del" ? s.code.slice(0, -1) : (s.code + key).slice(0, 4);
    [...box.children].forEach((c, i) => { const had = c.textContent; c.textContent = s.code[i] ?? ""; if (!had && s.code[i]) c.innerHTML = `<span class="tin">${s.code[i]}</span>`; });
    if (s.code.length < 4) return; if (s.code === "7314") return after(260, () => go("pick"));
    nod(box); after(420, () => { s.code = ""; [...box.children].forEach((c) => { c.textContent = ""; }); });
  }

  // Sheets open over the page and follow the finger
  function sheet(name) {
    const [t, body] = P.sheets[name](s); const o = document.createElement("div"); o.className = "over"; o.innerHTML = `<div class="sheet" role="dialog" aria-label="${t}"><span class="grab"></span><div class="topbar"><h2 class="h" style="font-size:24px">${t}</h2><button class="round" data-shut aria-label="Close">${P.ic("close", 20)}</button></div><div class="card" style="margin:0 -16px">${body}</div></div>`;
    (exit?.over ?? view).append(o); over = o; void o.offsetWidth; o.classList.add("open"); view.classList.add("recede");
    const sh = o.firstChild; let y0 = null, t0 = 0, dy = 0;
    sh.addEventListener("pointerdown", (e) => { if (e.target.closest("button")) return; y0 = e.clientY; t0 = e.timeStamp; sh.setPointerCapture(e.pointerId); o.classList.add("drag"); });
    sh.addEventListener("pointermove", (e) => { if (y0 === null) return; dy = (e.clientY - y0) / M.scaleOf(sh); sh.style.setProperty("--dy", `${dy > 0 ? dy : dy / 5}px`); });
    const up = (e) => { if (y0 === null) return; o.classList.remove("drag"); const v = dy / Math.max(1, e.timeStamp - t0); y0 = null; sh.style.setProperty("--dy", "0px"); if (dy > sh.offsetHeight / 2 || v > 0.6) shut(); dy = 0; };
    sh.addEventListener("pointerup", up); sh.addEventListener("pointercancel", up);
    o.addEventListener("click", (e) => { if (e.target === o || e.target.closest("[data-shut]")) shut(); });
    if (document.activeElement !== document.body && !touring) sh.querySelector("button").focus({ preventScroll: true });
  }
  function shut() { const o = over; if (!o) return; over = null; o.classList.remove("open"); view.classList.remove("recede"); setTimeout(() => o.remove(), 220 * M.k); }

  // Home's line. While someone holds it, the number above is what they had at that moment.
  function homeChart(box) {
    const el = box.querySelector("[data-ch]"); if (!el) return; const all = (q) => box.querySelectorAll(q), cents = (c) => usd(c / 100), fx = (c, cur = s.cur) => (cur === "USD" ? cents(c) : "₦" + Math.round((c / 100) * 1550).toLocaleString("en-US"));
    let ys = P.worth(s, s.hr); const label = [...all("[data-hwhen]")].map((e) => e.textContent);
    const ch = C.mount(el, { r: s.hr, ys, marks: P.HMARK[s.hr], fmt: cents, say: (i, m) => `${C.when(s.hr, i)}: ${cents(ys[i])}${m ? `. ${m.t}` : ""}`,
      at: (i, m) => { all("[data-hwhen]").forEach((e, j) => { e.textContent = i === null ? label[j] : C.when(s.hr, i) + (C.closed(s.hr, i) ? ", market closed" : ""); }); all("[data-roll=bal]").forEach((e) => { e._v = undefined; e.textContent = i === null ? show(s) : fx(ys[i]); }); all("[data-roll=alt]").forEach((e) => { const o = s.cur === "USD" ? "NGN" : "USD"; e._v = undefined; e.textContent = i === null ? show(s, o) : fx(ys[i], o); }); all("[data-hmove]").forEach((e) => { e.innerHTML = i === null ? P.homeMove(s) : m ? `<span class="mkl"><i></i>${m.t}</span>` : P.moved(ys[i] - ys[0], ys[0], C.since(s.hr)); }); } });
    const seg = box.querySelector("[data-hrange]");
    seg.addEventListener("click", (e) => { const b = e.target.closest("button"); if (!b) return; s.hr = b.textContent; ys = P.worth(s, s.hr); ch.set({ r: s.hr, ys, marks: P.HMARK[s.hr] }); all("[data-hmove]").forEach((x) => { x.innerHTML = P.homeMove(s); M.go(x, [{ opacity: 0.2 }, { opacity: 1 }], 1); }); });
  }

  // A stock's line. The price, your worth and your gain all answer for the moment under the finger.
  function chart() {
    const t = s.stk, el = $("[data-ch]"), q = s.h[t]?.[0] ?? 0, set = (k, v) => { const e = $(k); if (e) e.textContent = v; }; let ys = P.line(t, s.rng); const mk = () => (q ? P.SMARK[t]?.[s.rng] ?? [] : []);
    const rest = () => { const d = ys[C.N] - ys[0]; $("[data-delta]").innerHTML = P.moved(d, ys[0], C.RANGES[s.rng]); set("[data-worthl]", "Worth"); set("[data-worth]", q ? usd(s.h[t][1]) : ""); set("[data-minel]", `Moved, ${C.RANGES[s.rng]}`); set("[data-mine]", P.signed(d * q)); };
    const ch = C.mount(el, { r: s.rng, ys, marks: mk(), hilo: true, fmt: (c) => usd(c / 100), say: (i, m) => `${C.when(s.rng, i)}: ${usd(ys[i] / 100)}${m ? `. ${m.t}` : ""}`,
      at: (i, m) => { const pr = $("[data-price]"); pr._v = undefined; if (i === null) { pr.textContent = usd(S[t].price); $("[data-when]").textContent = `Tracks ${S[t].co}`; return rest(); }
        pr.textContent = usd(ys[i] / 100); $("[data-when]").textContent = C.when(s.rng, i) + (C.closed(s.rng, i) ? ", market closed" : ""); const d = ys[i] - ys[0]; $("[data-delta]").innerHTML = m ? `<span class="mkl"><i></i>${m.t}</span>` : P.moved(d, ys[0], C.since(s.rng)); set("[data-worthl]", "Worth then"); set("[data-worth]", usd((ys[i] * q) / 100)); set("[data-minel]", "Moved by then"); set("[data-mine]", P.signed(d * q)); } });
    $("[data-range]").addEventListener("click", (e) => { const b = e.target.closest("button"); if (!b) return; s.rng = b.textContent; ys = P.line(t, s.rng); ch.set({ r: s.rng, ys, marks: mk() }); rest(); M.go($("[data-delta]"), [{ opacity: 0.2 }, { opacity: 1 }], 1); });
  }

  // OKX Wallet: one confirmation for each stock, and each row turns lime when that stock has landed
  function moving() {
    const rows = $$("[data-mv]"), n = rows.length, mine = lock;
    rows.forEach((r, i) => { if (i) r.classList.add("idle"); after(1300 * (i + 1), () => { if (mine !== lock) return; r.querySelector(".mvs").innerHTML = `<span class="tick landed">${P.ic("check", 16)}</span>`; buzz(); land(r, 3); rows[i + 1]?.classList.remove("idle"); $("[data-mvt]").textContent = i + 1 < n ? `Confirm ${i + 2} of ${n} in OKX Wallet` : "All moved"; if (i + 1 === n) after(700, () => go("arrived")); }); });
  }

  root.addEventListener("click", async (e) => {
    const on = (q) => e.target.closest(q), el = e.target; let b;
    if (el.closest(".over") && !on("button")) return;
    if ((b = on("[data-key]"))) return type(b.dataset.key);
    if ((b = on(".seg button"))) {
      const g = b.parentNode; thumb(g, [...g.querySelectorAll("button")].indexOf(b));
      if (g.matches("[data-recv]")) { s.nvda = b.textContent === "NVDA"; const x = $("[data-roll=gets]"); M.go(x, [{ opacity: 0, transform: "translateY(4px)" }, { opacity: 1, transform: "none" }], 2); x.textContent = s.nvda ? "2.5616 NVDA" : "$350.00"; }
      if (g.matches("[data-theme-pick]")) { root.classList.add("flat"); root.dataset.t = b.textContent.toLowerCase(); void root.offsetWidth; requestAnimationFrame(() => root.classList.remove("flat")); onTheme?.(root.dataset.t); }
      return;
    }
    if ((b = on("[data-pay]"))) return b.disabled ? 0 : exit?.pay && !b.closest(".scr") ? exit.pay(b, pay) : pay(b);
    if ((b = on("[data-swap]"))) return swap(b);
    if (on("[data-connect]")) return go(s.ext || !phone && innerWidth >= 900 ? "pick" : "handoff"); // an extension answers here; a phone hands over to the app
    if ((b = on("[data-till]"))) return tillPaid();
    if ((b = on("[data-copy]"))) { if (b.classList.contains("did")) return; const c = $(".code"); if (c) { c.classList.remove("sweep"); void c.offsetWidth; c.classList.add("sweep"); } return M.swapIcon(b, 0, 0, /ownload/.test(b.textContent) ? "Saved" : /hare/.test(b.textContent) ? "Shared" : "Copied"); }
    if ((b = on("[data-paste]"))) { const c = $(".code"); c.querySelectorAll("span").forEach((x) => { x.textContent = x.dataset.c; x.classList.add("got"); }); b.disabled = true; return after(650, () => { $(".btn-1").disabled = false; }); }
    if (on("[data-eye]")) { root.classList.toggle("veiled"); eye(); $$(".own, .cash").forEach((e) => M.go(e, [{ opacity: 0 }, { opacity: 1 }], 2)); return; }
    if ((b = on("[data-cur]"))) { const v = show(s); s.cur = s.cur === "USD" ? "NGN" : "USD"; trade($("[data-roll=bal]"), show(s), $("[data-roll=alt]"), v); return; }
    if ((b = on("[data-flip]"))) { const m = mark(view), { from, to } = s.sw; s.sw.from = to; s.sw.to = from; const was = view.querySelector(".sides"), n = document.createElement("div"); n.innerHTML = P.screens.swap(s); was.querySelectorAll(".side").forEach((x) => x.remove()); const [x, y] = n.querySelectorAll(".side"); was.prepend(x); was.append(y); $(".keep").replaceWith(n.querySelector(".keep")); s.turn = (s.turn ?? 0) + 180; b.style.rotate = `${s.turn}deg`; view.querySelectorAll(".side").forEach((c) => { const o = m.get(c.dataset.f), r = c.getBoundingClientRect(); if (o && !calm.matches) c.animate([{ transform: `translateY(${(o.top - r.top) / M.scaleOf(root)}px)` }, { transform: "none" }], { duration: ms(3), easing: M.EASE }); }); return; }
    if ((b = on("[data-fp]"))) { const f = $(".fp"); b.disabled = true; f.classList.add("armed"); void f.offsetWidth; f.classList.add("read"); await wait(860); f.innerHTML = `<span class="done landed">${P.ic("check", 44)}</span>`; f.classList.remove("armed"); await wait(520); return go(b.dataset.fp); }
    if ((b = on("[data-pickfrom]"))) { b.parentNode.querySelectorAll("[data-pickfrom]").forEach((x) => x.setAttribute("aria-pressed", x === b)); s.src = b.dataset.pickfrom; $("[data-src]").textContent = s.src; if (at !== "amount") { shut(); return exit?.change?.(at, s); } const h = $("[data-hint]"); h.innerHTML = 'You keep <span class="own" data-roll="hint"></span>'; h.style.color = ""; delete h.dataset.over; $("[data-roll=hint]").textContent = n4(sums(s).keep); gate(); return after(220, shut); }
    if ((b = on("[data-sheet]"))) return sheet(b.dataset.sheet);
    if ((b = on("[data-who]"))) { s.who = b.dataset.who; s.amt = ""; $$("[data-f=who]").forEach((x) => x.removeAttribute("data-f")); b.querySelector(".disc").dataset.f = "who"; return go("amount"); }
    if ((b = on("[data-stock]"))) { s.stk = b.dataset.stock; $$("[data-f=stk]").forEach((x) => x.removeAttribute("data-f")); b.querySelector(".disc").dataset.f = "stk"; return go("stock"); }
    if ((b = on("[data-go]")) && !b.disabled) { if (b.dataset.use) s.src = b.dataset.use; const to = b.dataset.go; if (b.dataset.to) s.sw = { from: "AAPL", to: b.dataset.to, amt: 500 }; if (over) { shut(); await wait(160); } if (to === "home" && at === "paid") s.amt = "24"; go(to, { back: "back" in b.dataset }); }
  });
  root.addEventListener("change", (e) => {
    const p = e.target.dataset.pick; if (p) { s.pick = P.OWN.filter((t) => (t === p ? e.target.checked : s.pick.includes(t))); const h = P.fresh().h; roll($("[data-roll=mv]"), usd(s.pick.reduce((a, t) => a + h[t][1], 0)), { beats: 3 }); }
    gate();
  });
  root.addEventListener("input", (e) => { if ("find" in e.target.dataset) { const q = e.target.value.toLowerCase(); $$("[data-who]").forEach((r) => { r.style.display = WHO[r.dataset.who].n.toLowerCase().includes(q) ? "" : "none"; }); } });
  const keydown = (e) => { if (e.key === "Escape") return shut(); if (e.target.matches("input,select")) return; if ((at === "amount" || at === "bring" || exit?.typing?.(at)) && (/^[0-9.]$/.test(e.key) || e.key === "Backspace")) { e.preventDefault(); const k = e.key === "Backspace" ? "del" : e.key, b = $(`[data-key="${k}"]`); b?.classList.add("is-press"); setTimeout(() => b?.classList.remove("is-press"), 110); type(k); } };
  (phone ? root : document).addEventListener("keydown", keydown);

  const reset = () => { quiet(); root.classList.remove("veiled"); s = P.fresh(structuredClone(state)); at = undefined; go(start, { still: true }); if (state.ticked) { $$(".check input").forEach((c) => { c.checked = true; }); gate(); } };
  reset(); if (tour) touring = M.tour(root, tour, { loop, reset });
  return { go, reset, pay, homeChart, arrive, tillPaid, get s() { return s; }, get at() { return at; }, stop: () => touring?.stop() };
};
