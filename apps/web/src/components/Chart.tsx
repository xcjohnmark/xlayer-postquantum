"use client";

import { useEffect, useRef } from "react";

/**
 * The one Pouch chart (brand.md §8): a line, where it began, and a tint above or below that. It draws with the page's own
 * elements, moves its parts from code, and never needs a style attribute, which the Content-Security-Policy forbids.
 * Places on it are found with floating point; every amount it is given or says stays exact.
 */
export interface ChartProps {
  values: readonly bigint[];
  /** Changing this bends the old line into the new one. */
  range: string;
  /** Where the person's own money moved. */
  marks?: readonly number[];
  /** Stretches when the US market was shut, as places on the line. */
  shut?: readonly (readonly [number, number])[];
  /** Puts lime on the last point: this is your money. */
  yours?: boolean;
  /** Labels the highest and lowest points. */
  hilo?: (value: bigint) => string;
  /** Only part of it is in yet. */
  rough?: boolean;
  label: string;
  /** A moment in words, for screen readers. */
  say: (i: number) => string;
  /** The moment under the finger, or null when it is let go. */
  onHold: (i: number | null) => void;
}

const SVG = "http://www.w3.org/2000/svg";
/** Room on the right for the last point, so it never touches the edge. */
const END = 16;
const EASE = (q: number) => 1 - (1 - q) ** 3;

/** Lengths of motion come from the design's own tokens, so slowing them down slows this too. */
const beats = (el: Element, name: string) => {
  const v = getComputedStyle(el).getPropertyValue(name).trim();
  const n = Number.parseFloat(v.match(/[\d.]+/)?.[0] ?? "0"); // r1-ok: milliseconds
  return v.startsWith("calc") ? n : v.endsWith("ms") ? n : n * 1000;
};
const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

/** The same line with another number of points, so that one can bend into the other. */
export function resample(ys: readonly number[], n: number): number[] {
  if (ys.length === n) return [...ys];
  return Array.from({ length: n }, (_, i) => {
    const x = n === 1 ? 0 : (i / (n - 1)) * (ys.length - 1);
    const a = Math.floor(x); // r1-ok: a pixel
    const [p, q] = [ys[a] ?? 0, ys[Math.min(a + 1, ys.length - 1)] ?? 0];
    return p + (q - p) * (x - a);
  });
}

/** How far down each value sits, between the padding. A flat line sits in the middle. */
export function heights(values: readonly bigint[], height: number, pad: number): number[] {
  let [lo, hi] = [values[0] ?? 0n, values[0] ?? 0n];
  for (const v of values) {
    if (v < lo) lo = v;
    if (v > hi) hi = v;
  }
  // A quiet day looks quiet: the height stands for 1% of the amount, or more.
  const short = (values.at(-1) ?? 0n) / 100n - (hi - lo);
  if (short > 0n) [lo, hi] = [lo - short / 2n, hi + short / 2n];
  if (hi === lo) return values.map(() => height / 2);
  return values.map((v) => {
    const share = Number(((hi - v) * 1_000_000n) / (hi - lo)) / 1_000_000; // r1-ok: a place on the screen
    return pad + share * (height - pad * 2);
  });
}

type Point = readonly [number, number];
/** The part of the line on one side of where it began, with the exact crossing points. */
function side(pts: readonly Point[], base: number, up: boolean): Point[] {
  const on = (y: number) => (up ? y <= base : y >= base);
  return pts.flatMap(([x, y], i): Point[] => {
    const before = pts[i - 1];
    const here: Point = [x, on(y) ? y : base];
    if (!before || on(before[1]) === on(y) || before[1] === y) return [here];
    const t = (base - before[1]) / (y - before[1]);
    return [[before[0] + (x - before[0]) * t, base], here];
  });
}
const path = (pts: readonly Point[]) => pts.map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join("L"); // r1-ok: pixels

class Drawing {
  held: number | null = null;
  private raf = 0;
  private w = 0;
  private h = 0;
  private pts: Point[] = [];

  constructor(
    private readonly el: HTMLElement,
    private p: ChartProps,
  ) {}

  get last() {
    return this.p.values.length - 1;
  }
  private q<T extends Element = HTMLElement>(s: string) {
    return this.el.querySelector(s) as T;
  }
  private get pad() {
    return this.p.hilo ? 28 : 10;
  }
  private x(i: number) {
    return this.last ? (i / this.last) * (this.w - END) : this.w - END;
  }

  measure() {
    this.w = this.el.offsetWidth;
    this.h = this.el.offsetHeight;
    if (!this.w) return;
    this.q("svg").setAttribute("viewBox", `0 0 ${this.w} ${this.h}`);
    this.paint();
  }

  /** New figures. A new range or a fuller line bends into place; a refresh just takes effect. */
  update(p: ChartProps) {
    const turned = p.range !== this.p.range || p.values.length !== this.p.values.length;
    const from = this.pts.map(([, y]) => y);
    const same = p.values === this.p.values && p.marks === this.p.marks && p.shut === this.p.shut;
    this.p = p;
    if (same && !turned) return;
    if (turned) this.free();
    if (this.held !== null && this.held > this.last) this.free();
    cancelAnimationFrame(this.raf);
    this.el.removeAttribute("data-turning");
    if (!turned || !this.w || calm() || !from.length) return this.paint();
    const a = resample(from, p.values.length);
    const b = heights(p.values, this.h, this.pad);
    const length = beats(this.el, "--t-sheet") || 360;
    const start = performance.now();
    this.el.removeAttribute("data-drawing");
    this.el.setAttribute("data-turning", "");
    this.shut();
    const step = (now: number) => {
      const z = EASE(Math.min(1, (now - start) / length));
      if (z === 1) {
        this.el.removeAttribute("data-turning");
        return this.paint();
      }
      this.line(a.map((y, i) => y + ((b[i] ?? y) - y) * z));
      this.raf = requestAnimationFrame(step);
    };
    this.raf = requestAnimationFrame(step);
  }

  private line(ys: readonly number[]) {
    this.pts = ys.map((y, i) => [this.x(i), y] as const);
    const base = ys[0] ?? 0;
    const end = this.x(this.last);
    for (const t of this.el.querySelectorAll(".trace")) t.setAttribute("d", `M${path(this.pts)}`);
    const tint = (up: boolean) => `M0 ${base.toFixed(1)}L${path(side(this.pts, base, up))}L${end} ${base.toFixed(1)}Z`; // r1-ok: pixels
    this.q(".above").setAttribute("d", tint(true));
    this.q(".below").setAttribute("d", tint(false));
    const start = this.q(".start");
    for (const [k, v] of Object.entries({ x1: 0, x2: this.w, y1: base, y2: base })) start.setAttribute(k, `${v}`);
    this.spot(this.last);
  }

  private paint() {
    if (!this.w || !this.p.values.length) return;
    this.line(heights(this.p.values, this.h, this.pad));
    this.shut();
    this.names();
    const marks = this.el.querySelectorAll<HTMLElement>(".marks i");
    (this.p.marks ?? []).forEach((i, n) => {
      const at = this.pts[i];
      const m = marks[n];
      if (at && m) m.style.transform = `translate(${at[0] - 4}px,${at[1] - 4}px)`;
    });
    if (this.held !== null) this.hold(this.held, true);
    this.tell(this.held ?? this.last);
  }

  private names() {
    const { hilo, values } = this.p;
    if (!hilo) return;
    let [lo, hi] = [0, 0];
    values.forEach((v, i) => {
      if (v < (values[lo] as bigint)) lo = i;
      if (v > (values[hi] as bigint)) hi = i;
    });
    for (const [s, i, up] of [
      ["[data-at=hi]", hi, true],
      ["[data-at=lo]", lo, false],
    ] as const) {
      const e = this.q(s);
      e.textContent = lo === hi ? "" : hilo(values[i] as bigint);
      const [x, y] = this.pts[i] as Point;
      const w = e.offsetWidth;
      const left = Math.min(this.w - w - END, Math.max(END, x - w / 2));
      e.style.transform = `translate(${left}px,${up ? y - 24 : y + 6}px)`;
    }
  }

  private shut() {
    const spans = this.p.shut ?? [];
    this.q(".shut").replaceChildren(
      ...spans.map(([a, z]) => {
        const r = document.createElementNS(SVG, "rect");
        const x = this.x(a);
        const box = { x, y: this.h - 3, width: Math.max(0, this.x(z) - x), height: 3, rx: 1.5 };
        for (const [k, v] of Object.entries(box)) r.setAttribute(k, `${v}`);
        return r;
      }),
    );
    const widest = [...spans].sort((p, q) => q[1] - q[0] - (p[1] - p[0]))[0];
    const name = this.q(".label-shut");
    const room = widest ? this.x(widest[1]) - this.x(widest[0]) : 0;
    name.textContent = room > 96 ? "Market closed" : "";
    if (widest) name.style.transform = `translateX(${Math.max(END, this.x(widest[0]))}px)`;
  }

  private spot(i: number) {
    const [x, y] = this.pts[i] ?? [0, 0];
    const half = this.held === null ? 5 : 6;
    this.q(".now").style.transform = `translate(${Math.max(2, x - half)}px,${y - half}px)`;
  }

  private tell(i: number) {
    this.el.setAttribute("aria-valuenow", `${i}`);
    this.el.setAttribute("aria-valuetext", this.p.say(i));
  }

  hold(i: number, quiet = false) {
    if (i === this.held && !quiet) return;
    this.held = i;
    const x = this.pts[i]?.[0] ?? 0;
    this.el.removeAttribute("data-drawing");
    this.el.setAttribute("data-held", "");
    this.q<SVGElement>("svg").style.setProperty("--x", `${(x / this.w) * 100}%`);
    const hair = this.q(".hair");
    for (const [k, v] of Object.entries({ x1: x, x2: x, y1: 0, y2: this.h })) hair.setAttribute(k, `${v}`);
    this.spot(i);
    if (quiet) return;
    this.tell(i);
    this.p.onHold(i);
  }

  free() {
    if (this.held === null) return;
    this.held = null;
    this.el.removeAttribute("data-held");
    this.spot(this.last);
    this.tell(this.last);
    this.p.onHold(null);
  }

  /** The nearest moment to a finger. Within two steps of your own money, it is that one. */
  near(clientX: number): number {
    const box = this.el.getBoundingClientRect();
    const share = Math.min(1, Math.max(0, ((clientX - box.left) / box.width) * (this.w / (this.w - END))));
    const i = Math.round(share * this.last); // r1-ok: which point
    return (this.p.marks ?? []).find((m) => Math.abs(m - i) <= 2) ?? i;
  }

  stop() {
    cancelAnimationFrame(this.raf);
  }
}

const STEP: Record<string, number> = {
  ArrowLeft: -1,
  ArrowDown: -1,
  ArrowRight: 1,
  ArrowUp: 1,
  PageDown: -12,
  PageUp: 12,
};

export function Chart(p: ChartProps) {
  const ref = useRef<HTMLDivElement>(null);
  const drawing = useRef<Drawing>(null);
  const last = p.values.length - 1;

  // biome-ignore lint/correctness/useExhaustiveDependencies: made once; the next effect hands it every change
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const d = new Drawing(el, p);
    drawing.current = d;
    const watch = new ResizeObserver(() => d.measure());
    watch.observe(el);
    d.measure();
    // The labels are measured, so they wait for their font.
    void document.fonts?.ready.then(() => d.measure());
    let done: ReturnType<typeof setTimeout> | undefined;
    if (!calm()) {
      el.setAttribute("data-drawing", "");
      done = setTimeout(() => el.removeAttribute("data-drawing"), 1_000);
    }
    return () => {
      clearTimeout(done);
      watch.disconnect();
      d.stop();
      drawing.current = null;
    };
  }, []);
  useEffect(() => drawing.current?.update(p));

  return (
    <div
      ref={ref}
      className="chart"
      data-yours={p.yours ? "" : undefined}
      data-rough={p.rough ? "" : undefined}
      role="slider"
      tabIndex={0}
      aria-label={p.label}
      aria-valuemin={0}
      aria-valuemax={last}
      aria-valuenow={last}
      onPointerDown={(e) => {
        // A finger keeps the line even when it drifts off it.
        if (e.pointerType !== "mouse") e.currentTarget.setPointerCapture(e.pointerId);
        const d = drawing.current;
        d?.hold(d.near(e.clientX));
      }}
      onPointerMove={(e) => {
        const d = drawing.current;
        if (d && (e.pointerType === "mouse" || d.held !== null)) d.hold(d.near(e.clientX));
      }}
      onPointerUp={(e) => e.pointerType !== "mouse" && drawing.current?.free()}
      onPointerCancel={() => drawing.current?.free()}
      onPointerLeave={(e) => e.pointerType === "mouse" && drawing.current?.free()}
      onBlur={() => drawing.current?.free()}
      onKeyDown={(e) => {
        const d = drawing.current;
        const by = STEP[e.key];
        const to =
          e.key === "Home"
            ? 0
            : e.key === "End"
              ? last
              : by
                ? Math.min(last, Math.max(0, (d?.held ?? last) + by))
                : undefined;
        if (to === undefined) return;
        e.preventDefault();
        d?.hold(to);
      }}
    >
      <svg aria-hidden="true">
        <g className="shut" />
        <line className="start" />
        <path className="above" />
        <path className="below" />
        <path className="trace" />
        <path className="trace rest" />
        <line className="hair" />
      </svg>
      <span className="label" data-at="hi" aria-hidden="true" />
      <span className="label" data-at="lo" aria-hidden="true" />
      <span className="label label-shut" aria-hidden="true" />
      <span className="marks">
        {(p.marks ?? []).map((i) => (
          <i key={i} />
        ))}
      </span>
      <i className="now" />
    </div>
  );
}
