// Pouch v2 motion. One beat is 120 ms and every duration is a whole number of beats.
// Nothing bounces. Lime appears only where money has landed.
window.M = (() => {
  const calm = matchMedia("(prefers-reduced-motion: reduce)");
  const EASE = "cubic-bezier(.2,0,0,1)";
  let k = 1;
  const ms = (beats) => beats * 120 * k;
  const wait = (t) => new Promise((r) => setTimeout(r, t * k));
  const speed = (x) => { k = x; document.documentElement.style.setProperty("--k", x); };
  // How much an element is scaled on screen (phones on the board are zoomed)
  const scaleOf = (el) => el.getBoundingClientRect().width / (el.offsetWidth || 1) || 1;
  const go = (el, frames, beats, opt = {}) => el.animate(calm.matches ? [{ opacity: frames[0].opacity ?? 1 }, { opacity: 1 }] : frames, { duration: ms(calm.matches ? 1 : beats), easing: EASE, ...opt });

  /* Digits roll like a counter. Call it again mid-roll and each column turns to its new number from where it is. */
  const isD = (c) => c >= "0" && c <= "9";
  const STRIP = [..."0123456789"].map((d) => `<i>${d}</i>`).join("");
  function roll(el, to, { from, beats = 5 } = {}) {
    to = String(to);
    const old = el._v ?? from ?? el.textContent;
    if (from !== undefined) el._v = undefined;
    if (calm.matches) { el.textContent = to; el._v = to; return; }
    const cols = el.querySelectorAll(".dg"), same = el._v !== undefined && cols.length && old.length === to.length && [...old].every((c, i) => isD(c) === isD(to[i]) && (isD(c) || c === to[i]));
    if (!same) {
      const pad = to.length - old.length;
      el.innerHTML = `<span class="vh"></span><span class="roll" aria-hidden="true">${[...to].map((c, i) => {
        const was = pad < 0 ? c : old[i - pad]; // fewer digits than before: step to the new number, a roll would pass through a false one
        return isD(c) ? `<span class="dg${was === undefined ? " new" : ""}"><span class="st" style="--n:${isD(was ?? "") ? was : from === undefined ? c : 0}">${STRIP}</span></span>` : `<span>${c}</span>`;
      }).join("")}</span>`;
      void el.offsetWidth;
    }
    if (!same && to.length < old.length) go(el.lastChild, [{ opacity: 0.2 }, { opacity: 1 }], 1);
    el._v = to;
    el.querySelector(".vh").textContent = to;
    const ds = [...to].filter(isD), n = ds.length;
    el.querySelectorAll(".st").forEach((s, i) => {
      s.style.transitionDuration = `${ms(beats)}ms`;
      s.style.transitionDelay = `${(1 - 0.72 ** (n - 1 - i)) * 140 * k}ms`; // small places turn first, gaps shrink
      s.style.setProperty("--n", ds[i]);
    });
  }

  /* The selected pill. The front edge leaves first and the back edge catches up, so it stretches as it travels. */
  function thumb(box, i, animate = true) {
    let t = box.querySelector(":scope>.th");
    const n = box.querySelectorAll(":scope>button").length, was = box._i ?? i;
    if (!t) { t = document.createElement("span"); t.className = "th"; box.prepend(t); }
    const [lead, trail] = [`${ms(2)}ms`, `${ms(3)}ms`];
    const set = (j) => { t.style.setProperty("--l", `${(j / n) * 100}%`); t.style.setProperty("--r", `${((n - 1 - j) / n) * 100}%`); };
    t.style.transitionDuration = !animate || calm.matches ? "0s" : i > was ? `${trail},${lead}` : `${lead},${trail}`;
    set(i); box._i = i;
    box.querySelectorAll(":scope>button").forEach((b, j) => { b.classList.toggle("on", j === i); if (!b.hasAttribute("data-go")) b.setAttribute("aria-pressed", j === i); });
  }

  /* Things that exist on both screens travel between them. The rest fades in. */
  const mark = (root) => { const m = new Map(); root.querySelectorAll("[data-f]").forEach((e) => e.dataset.f && e.offsetWidth && m.set(e.dataset.f, e.getBoundingClientRect())); return m; };
  function carry(root, before, { shift = 0, nav = false } = {}) {
    const z = scaleOf(root); let hit = 0;
    const kept = [...root.querySelectorAll("[data-f]")].filter((e) => before.has(e.dataset.f));
    kept.forEach((e) => {
      const a = before.get(e.dataset.f), b = e.getBoundingClientRect(); hit++;
      if (!b.width || calm.matches) return;
      e.animate([{ transformOrigin: "0 0", transform: `translate(${(a.left - b.left) / z}px,${(a.top - b.top) / z}px) scale(${a.width / b.width},${a.height / b.height})` }, { transformOrigin: "0 0", transform: "none" }], { duration: ms(3), easing: EASE });
    });
    const walk = (n) => [...n.children].forEach((c) => {
      if (kept.includes(c)) return;
      if (kept.some((e) => c.contains(e))) return walk(c);
      if (nav && c.classList.contains("nav")) return;
      go(c, [{ opacity: 0, transform: shift && !c.classList.contains("topbar") ? `translateX(${shift}px)` : "none" }, { opacity: 1, transform: "none" }], 2);
    });
    walk(root);
    return hit;
  }

  const nod = (el) => !calm.matches && el.animate([0, -7, 5, -3, 0].map((x) => ({ transform: `translateX(${x}px)` })), { duration: ms(3), easing: "ease-out" });
  /* Something lands on something: a short push down, then rest. */
  const land = (el, px = 5) => !calm.matches && el.animate([{ transform: "none" }, { transform: `translateY(${px}px)`, offset: 0.35 }, { transform: "none" }], { duration: ms(3), easing: "ease-out" });

  /* Money moving: squares leave one place and arrive at another. `back` sends them home again (nothing was sent). */
  function send(root, a, b, { n = 25, back = false, color } = {}) {
    if (calm.matches) return wait(back ? 0 : 60);
    const z = scaleOf(root), R = root.getBoundingClientRect(), side = Math.round(Math.sqrt(n)), size = 7;
    const mid = (e) => { const r = e.getBoundingClientRect(); return [(r.left + r.width / 2 - R.left) / z, (r.top + r.height / 2 - R.top) / z]; };
    const [ax, ay] = mid(a), [bx, by] = mid(b), all = [];
    for (let i = 0; i < n; i++) {
      const s = document.createElement("span"); s.className = "bit"; if (color) s.style.background = color; root.append(s);
      const gx = (i % side - (side - 1) / 2) * 9, gy = (Math.floor(i / side) - (side - 1) / 2) * 9;
      const x0 = ax + gx - size / 2, y0 = ay + gy - size / 2, x1 = bx + gx * 0.35 - size / 2, y1 = by + gy * 0.35 - size / 2;
      const order = Math.hypot(gx, gy + (by < ay ? 18 : -18)), delay = order * 7 * k, bow = gx * 1.6;
      const at = (x, y, sc) => `translate(${x}px,${y}px) scale(${sc})`;
      const frames = back
        ? [{ transform: at(x0, y0, 1) }, { transform: at(x0 + (x1 - x0) * 0.45 + bow, y0 + (y1 - y0) * 0.45, 1), offset: 0.5, easing: "cubic-bezier(.5,0,.6,1)" }, { transform: at(x0, y0, 1) }]
        : [{ transform: at(x0, y0, 1), easing: "cubic-bezier(.5,0,.7,.6)" }, { transform: at((x0 + x1) / 2 + bow, (y0 + y1) / 2, 1), offset: 0.55, easing: "cubic-bezier(.3,.5,.3,1)" }, { transform: at(x1, y1, 0.7) }];
      const run = s.animate(frames, { duration: ms(back ? 6 : 4), delay, fill: "both" });
      all.push(run.finished.then(() => s.remove(), () => s.remove()));
    }
    const first = Promise.race(all);
    return back ? Promise.all(all) : first; // the landing shows as the first squares arrive
  }

  /* A finger for the self-playing previews. It taps real buttons, so what you see is what people get. */
  function tour(root, steps, { loop = true, reset } = {}) {
    if (calm.matches) return { stop() {} };
    const dot = document.createElement("span"); dot.className = "touch"; dot.setAttribute("aria-hidden", "true"); root.append(dot);
    let on = false, live = true, busy = false;
    const until = async (t) => { for (let left = t; left > 0; left -= 60) { await wait(60); while (live && !on) await wait(200); if (!live) return; } };
    const find = async (sel) => { for (let i = 0; i < 60 && live; i++) { const e = root.querySelector(sel); if (e && !e.disabled) return e; await wait(100); } };
    async function play() {
      if (busy) return; busy = true;
      do {
        for (const [sel, hold = 700] of steps) {
          await until(hold); if (!live) return;
          const e = await find(sel); if (!e || !live) break;
          const z = scaleOf(root), R = root.getBoundingClientRect(), r = e.getBoundingClientRect();
          dot.style.translate = `${(r.left + r.width / 2 - R.left) / z - 22}px ${(r.top + r.height / 2 - R.top) / z - 22}px`;
          dot.classList.add("on"); await until(420); if (!live) return;
          dot.classList.add("down"); e.classList.add("is-press"); await wait(130);
          e.classList.remove("is-press"); dot.classList.remove("down"); if (!live) return;
          e.click(); await wait(160); dot.classList.remove("on");
        }
        await until(2600); if (live) reset?.();
      } while (loop && live);
    }
    const stop = () => { live = false; dot.remove(); };
    root.addEventListener("pointerdown", (e) => e.isTrusted && stop(), { once: true });
    new IntersectionObserver(([e]) => { on = e.isIntersecting; if (on && live) play(); }, { threshold: 0.4 }).observe(root);
    return { stop };
  }

  const swapIcon = async (btn, a, b, label) => { btn.classList.add("did"); const l = btn.querySelector(".lb"), was = l?.textContent; if (l && label) l.textContent = label; await wait(1600); btn.classList.remove("did"); if (l) l.textContent = was; };

  return { calm, ms, wait, speed, roll, thumb, mark, carry, nod, land, send, tour, go, swapIcon, EASE, scaleOf, get k() { return k; } };
})();
