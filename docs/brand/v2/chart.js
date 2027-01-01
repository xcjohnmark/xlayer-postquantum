// The one Pouch chart. One line, no axes. Used on Home and on each stock's page.
// The tint shows above or below where the range began. On a stock's page a thin track under the line marks hours the
// US market was shut; everywhere, holding a moment in those hours says so.
// Squares on the line are your own money moving. Everything here is in cents and milliseconds.
window.C = (() => {
  const P0 = window.PRICES, N = 96, H = 3600e3, D = 24 * H;
  const RANGES = { "1D": "past 24 hours", "4D": "past 4 days", "1W": "past week", "1M": "past month", All: "since the start" };
  const time = (r, i) => P0.now - P0.span[r] + (P0.span[r] * i) / N;
  // US market days off in the sample period. The app uses the calendar in packages/shared.
  const OFF = ["2026-11-26", "2026-12-25", "2027-01-01"];
  const shutDay = (t) => { const d = new Date(t - 5 * H); return [0, 6].includes(d.getUTCDay()) || OFF.includes(d.toISOString().slice(0, 10)); };
  const inSession = (t) => { const m = ((t - 5 * H) % D) / 60e3; return !shutDay(t) && m >= 570 && m < 960; };
  /* On one day, the hours outside the session. On longer ranges, only whole days off: a stripe for every night would be noise. */
  function shut(r) {
    const out = []; let from = null; const S = P0.span[r], steps = 480, off = r === "1D" ? (t) => !inSession(t) : shutDay;
    for (let i = 0; i <= steps; i++) {
      const x = i / steps, o = off(P0.now - S + S * x);
      if (o && from === null) from = x;
      if ((!o || i === steps) && from !== null) { out.push([from, x]); from = null; }
    }
    return out;
  }
  const when = (r, i) => {
    if (i === N) return "Now";
    const d = new Date(time(r, i)), tz = { timeZone: "America/New_York" };
    const hm = d.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", ...tz }), day = (x) => new Date(x).toLocaleDateString("en-US", tz);
    if (r === "1D") return `${day(d) === day(P0.now) ? "Today" : "Yesterday"}, ${hm}`;
    if (r === "4D" || r === "1W") return `${d.toLocaleDateString("en-GB", { weekday: "short", ...tz })}, ${hm}`;
    return d.toLocaleDateString("en-GB", { day: "numeric", month: "short", ...tz });
  };

  const closed = (r, i) => !inSession(time(r, i));
  const since = (r) => { const d = new Date(time(r, 0)), tz = { timeZone: "America/New_York" }; return r === "1D" ? `since ${when(r, 0).toLowerCase()}` : r === "4D" ? `since ${d.toLocaleDateString("en-GB", { weekday: "long", ...tz })}` : `since ${d.toLocaleDateString("en-GB", { day: "numeric", month: "short", ...tz })}`; };

  /* draw({ r, ys, marks, big }) -> HTML. ys: 97 values. marks: [{ i, t }]. `yours` puts lime on the last point. */
  function draw({ r, ys, marks = [], yours, label, hilo, h = 120 }) {
    return `<div class="ch${yours ? " yours" : ""}" style="--h:${h}px" data-ch tabindex="0" role="slider" aria-label="${label}" aria-valuemin="0" aria-valuemax="${N}" aria-valuenow="${N}"><svg aria-hidden="true"><g class="off"></g><line class="base"/><path class="fu"/><path class="fd"/><path class="ln"/><path class="ln rest"/><line class="xh"/></svg><span class="hl hi"></span><span class="hl lo"></span><span class="sh"></span><span class="mks">${marks.map((m) => `<i data-i="${m.i}"></i>`).join("")}</span><i class="pt"></i></div>`;
  }

  /* Makes a drawn chart live. at(i, mark) is called while someone holds or drags, and at(null) when they let go. */
  function mount(el, { r, ys, marks = [], fmt, hilo, say, at }) {
    const $ = (q) => el.querySelector(q), svg = $("svg"), calm = M.calm; const END = 16; let W = 0, B = 0, HH = 0, cur = null, raf = 0, Y = ys, R = r, MK = marks, HL = hilo, pts = [];
    const pad = () => (HL ? 28 : 10);
    function lay(v) {
      const lo = Math.min(...v), hi = Math.max(...v), flat = hi - lo < 1e-9, p = pad();
      const y = (n) => (flat ? HH / 2 : p + (1 - (n - lo) / (hi - lo)) * (HH - p * 2)); return { y, lo, hi };
    }
    function paint(v = Y) {
      const { y, lo, hi } = lay(v), x = (i) => (i / N) * B; pts = v.map((n, i) => [x(i), y(n)]); const b = y(v[0]);
      trace(b);
      if (HL) for (const [q, n, up] of [[".hi", hi, 1], [".lo", lo, 0]]) { const i = v.indexOf(n), e = $(q), [a, c] = pts[i]; e.textContent = fmt(n); const w = e.offsetWidth; e.style.transform = `translate(${Math.min(W - w - 16, Math.max(16, a - w / 2))}px,${up ? c - 24 : c + 6}px)`; }
      el.querySelectorAll(".mks i").forEach((m) => { const [a, c] = pts[m.dataset.i]; m.style.transform = `translate(${a - 4}px,${c - 4}px)`; });
      spot(cur ?? N);
    }
    // Draws the line, the dotted start and both tints from pts
    function trace(b) {
      const f = (v) => v.map(([a, c]) => `${a.toFixed(1)} ${c.toFixed(1)}`).join("L"), side = (up) => `M0 ${b.toFixed(1)}L${f(crossed(b, up))}L${B} ${b.toFixed(1)}Z`, bl = $(".base");
      $(".ln").setAttribute("d", "M" + f(pts)); $(".rest").setAttribute("d", "M" + f(pts)); $(".fu").setAttribute("d", side(true)); $(".fd").setAttribute("d", side(false));
      bl.setAttribute("x1", 0); bl.setAttribute("x2", W); bl.setAttribute("y1", b); bl.setAttribute("y2", b);
    }
    // The part of the line above (or below) where it began, with the exact crossing points
    function crossed(b, up) {
      const out = [], on = (c) => (up ? c <= b : c >= b);
      pts.forEach(([a, c], i) => { const p = pts[i - 1]; if (p && on(p[1]) !== on(c) && p[1] !== c) { const t = (b - p[1]) / (c - p[1]); out.push([p[0] + (a - p[0]) * t, b]); } out.push([a, on(c) ? c : b]); });
      return out;
    }
    function spot(i) { const [a, c] = pts[i], s = i === N && cur === null ? 5 : 6; $(".pt").style.transform = `translate(${Math.max(2, a - s)}px,${c - s}px)`; }
    function bands() { const off = HL && !["1M", "All"].includes(R) ? shut(R) : []; $(".off").innerHTML = off.map(([a, z]) => `<rect x="${(a * B).toFixed(1)}" width="${((z - a) * B).toFixed(1)}" y="${HH - 3}" height="3" rx="1.5"/>`).join(""); const wide = off.filter(([a, z]) => (z - a) * B > 96).sort((p, q) => q[1] - q[0] - (p[1] - p[0]))[0], s = $(".sh"); s.textContent = wide && HL ? "Market closed" : ""; if (wide) s.style.transform = `translateX(${wide[0] * B + Math.max(0, 16 - wide[0] * B)}px)`; }
    function hold(i, quiet) {
      if (i === cur) return; cur = i; const [a] = pts[i]; el.classList.remove("draw"); el.classList.add("on");
      svg.style.setProperty("--x", `${(a / W) * 100}%`); const l = $("line.xh"); l.setAttribute("x1", a); l.setAttribute("x2", a); l.setAttribute("y1", 0); l.setAttribute("y2", HH); spot(i);
      const m = MK.find((q) => q.i === i); el.setAttribute("aria-valuenow", i); el.setAttribute("aria-valuetext", say(i, m)); if (!quiet) at(i, m);
    }
    function free() { if (cur === null) return; cur = null; el.classList.remove("on"); spot(N); el.setAttribute("aria-valuenow", N); el.setAttribute("aria-valuetext", say(N)); at(null); }
    const near = (e) => { const b = el.getBoundingClientRect(), i = Math.round(Math.min(1, Math.max(0, ((e.clientX - b.left) / b.width) * (W / B))) * N), m = MK.find((q) => Math.abs(q.i - i) <= 2); return m ? m.i : i; };
    el.addEventListener("pointerdown", (e) => { if (e.pointerType !== "mouse") el.setPointerCapture?.(e.pointerId); hold(near(e)); });
    el.addEventListener("pointermove", (e) => { if (e.pointerType === "mouse" || cur !== null) hold(near(e)); });
    for (const n of ["pointerup", "pointercancel"]) el.addEventListener(n, (e) => e.pointerType !== "mouse" && free());
    el.addEventListener("pointerleave", (e) => e.pointerType === "mouse" && free()); el.addEventListener("blur", free);
    el.addEventListener("keydown", (e) => { const d = { ArrowLeft: -1, ArrowRight: 1, ArrowDown: -1, ArrowUp: 1, PageDown: -12, PageUp: 12 }[e.key]; const to = e.key === "Home" ? 0 : e.key === "End" ? N : d ? Math.min(N, Math.max(0, (cur ?? N) + d)) : null; if (to === null) return; e.preventDefault(); hold(to); });
    const size = () => { W = el.offsetWidth; B = W - END; HH = el.offsetHeight; if (!W) return; svg.setAttribute("viewBox", `0 0 ${W} ${HH}`); bands(); paint(); };
    new ResizeObserver(size).observe(el); size(); document.fonts?.ready.then(size); el.setAttribute("aria-valuetext", say(N));
    if (!calm.matches) { el.classList.add("draw"); setTimeout(() => el.classList.remove("draw"), 1000 * M.k); }
    return {
      /* A new range: the old line bends into the new one. */
      set({ r: nr, ys: ny, marks: nm = [] }) {
        cur = null; el.classList.remove("on", "draw"); const from = Y, scaleA = lay(from), a = from.map((n) => scaleA.y(n)); R = nr; Y = ny; MK = nm;
        const old = el.querySelector(".mks"); old.innerHTML = nm.map((m) => `<i data-i="${m.i}"></i>`).join(""); bands(); cancelAnimationFrame(raf); el.setAttribute("aria-valuetext", say(N));
        if (calm.matches || !W) return paint();
        const b = ny.map((n) => lay(ny).y(n)), t0 = performance.now(), dur = M.ms(3); el.classList.add("turn");
        const f = (now) => { const q = Math.min(1, (now - t0) / dur), z = 1 - (1 - q) ** 3; if (q === 1) { el.classList.remove("turn"); return paint(); } bend(a.map((y, i) => y + (b[i] - y) * z)); raf = requestAnimationFrame(f); }; raf = requestAnimationFrame(f);
      },
    };
    function bend(py) { pts = py.map((y, i) => [(i / N) * B, y]); trace(py[0]); spot(N); }
  }
  return { RANGES, N, time, when, since, closed, draw, mount, prices: P0, inSession };
})();
