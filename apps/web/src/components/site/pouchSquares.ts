/**
 * The pouch drawn in squares (brand.md §6.4). The size of a square carries the light, so it has volume without a
 * gradient. It fills once, then a payment lifts a few squares out and the rest stay.
 */

import { BODY, TIE } from "../Logo";

interface Cell {
  gx: number;
  gy: number;
  nx: number;
  ny: number;
  nz: number;
  /** How much of its size it has now. */
  size: number;
  out: boolean;
  /** When it starts to fall, or 0 once it rests. */
  falls: number;
  jitter: number;
}
interface Flight {
  x: number;
  y: number;
  tx: number;
  ty: number;
  at: number;
}

const TILT = (-8 * Math.PI) / 180;

function cellsOf(cx: CanvasRenderingContext2D, cols: number): Cell[] {
  const [body, tie] = [new Path2D(BODY), new Path2D(TIE)];
  const step = 100 / cols;
  const cells: Cell[] = [];
  for (let gy = 0; gy < cols; gy++) {
    for (let gx = 0; gx < cols; gx++) {
      const X = -1.33 + (gx + 0.5) * step - 50;
      const Y = 2.52 + (gy + 0.5) * step - 62;
      const x = X * Math.cos(-TILT) - Y * Math.sin(-TILT) + 50;
      const y = X * Math.sin(-TILT) + Y * Math.cos(-TILT) + 62;
      const inBody = cx.isPointInPath(body, x, y);
      if (!inBody && !cx.isPointInPath(tie, x, y)) continue;
      const [ox, oy, rx, ry] = inBody ? ([50, 63, 40, 33] as const) : ([50, 20, 19, 10.5] as const);
      const [nx, ny] = [(x - ox) / rx, (y - oy) / ry];
      const nz = Math.sqrt(Math.max(0.02, 1 - nx * nx - ny * ny));
      cells.push({ gx, gy, nx, ny, nz, size: 1, out: false, falls: 0, jitter: Math.random() });
    }
  }
  return cells;
}

export class PouchSquares {
  /** Where the light comes from, side to side: -1 to 1, or null to let it drift. */
  light: number | null = null;
  /** Where the pointer is, as shares of the drawing. */
  near: readonly [number, number] | null = null;

  private readonly cx: CanvasRenderingContext2D;
  private readonly cells: Cell[];
  private readonly calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  private flights: Flight[] = [];
  private width = 0;
  private dpr = 1;
  private raf = 0;
  private seen = true;
  private readonly timers = new Set<ReturnType<typeof setTimeout>>();
  private readonly resize = new ResizeObserver(() => this.measure());
  private readonly watch = new IntersectionObserver(([e]) => {
    this.seen = !!e?.isIntersecting;
    if (this.seen && !this.raf && !this.calm) this.raf = requestAnimationFrame(this.loop);
  });

  constructor(
    private readonly canvas: HTMLCanvasElement,
    private readonly cols: number,
  ) {
    this.cx = canvas.getContext("2d") as CanvasRenderingContext2D;
    this.cells = cellsOf(this.cx, cols);
    this.resize.observe(canvas);
    this.watch.observe(canvas);
  }

  stop() {
    cancelAnimationFrame(this.raf);
    this.resize.disconnect();
    this.watch.disconnect();
    for (const t of this.timers) clearTimeout(t);
  }

  private measure() {
    this.dpr = Math.min(devicePixelRatio || 1, 2);
    this.width = this.canvas.clientWidth;
    this.canvas.width = Math.round(this.width * this.dpr); // r1-ok: pixels
    this.canvas.height = this.canvas.width;
    this.draw(performance.now());
  }

  private readonly loop = (now: number) => {
    this.draw(now);
    this.raf = this.seen ? requestAnimationFrame(this.loop) : 0;
  };

  /** Where a falling square is: plain gravity, then one small rebound. */
  private drop(c: Cell, now: number, rest: number, s: number): number {
    const t = (now - c.falls) / 1000;
    const g = this.canvas.height * 9;
    const lands = Math.sqrt((2 * (rest + s * 4)) / g);
    if (t < lands) return -s * 4 + (g * t * t) / 2;
    const after = t - lands;
    if (after > 0.3) c.falls = 0;
    return rest - Math.max(0, after * (0.1 - after)) * this.canvas.height * 6;
  }

  private draw(now: number) {
    const { cx, canvas, cols } = this;
    const s = (this.width / cols) * this.dpr;
    const drift = this.calm ? 0 : now / 4200;
    const lx = this.light ?? -0.5 + Math.sin(drift) * 0.28;
    const [ly, lz] = [-0.62, 0.62];
    const len = Math.hypot(lx, ly, lz);
    cx.clearRect(0, 0, canvas.width, canvas.height);
    cx.fillStyle = "#fff";
    cx.beginPath();
    for (const c of this.cells) {
      if (c.size < 1 && !c.out) c.size = Math.min(1, c.size + 0.03);
      if (c.size <= 0 || now < c.falls) continue;
      const lit = Math.max(0, (c.nx * lx + c.ny * ly + c.nz * lz) / len);
      const reach = this.near ? 1 - Math.hypot(c.gx / cols - this.near[0], c.gy / cols - this.near[1]) * 7 : 0;
      const z = s * Math.min(0.96, 0.16 + 0.76 * lit + 0.5 * Math.max(0, reach)) * c.size;
      const y = c.falls ? this.drop(c, now, c.gy * s, s) : c.gy * s;
      cx.rect(c.gx * s + (s - z) / 2, y + (s - z) / 2, z, z);
    }
    cx.fill();
    this.flights = this.flights.filter((f) => {
      const p = Math.min(1, Math.max(0, (now - f.at) / 900));
      const e = 1 - (1 - p) ** 3;
      const z = s * 0.8 * (1 - p * 0.35);
      const lift = Math.sin(p * Math.PI) * 40 * this.dpr;
      if (p > 0) cx.fillRect(f.x + (f.tx - f.x) * e, f.y + (f.ty - f.y) * e - lift, z, z);
      return p < 1;
    });
  }

  /** Squares drop in and stack from the bottom, in a few loads. Says how long that takes. */
  fill(loads: number, gap: number): number {
    if (this.calm) return 0;
    const now = performance.now();
    const low = [...this.cells].sort((a, b) => b.gy + b.jitter * 2 - (a.gy + a.jitter * 2));
    const per = Math.ceil(low.length / loads); // r1-ok: how many squares
    low.forEach((c, i) => {
      c.falls = now + Math.floor(i / per) * gap + ((i % per) / per) * gap * 0.8; // r1-ok: a time
    });
    return loads * gap + 420;
  }

  /** A few squares leave for a place given in shares of the drawing, and come back later: there is always more. */
  pay(tx: number, ty: number, n = 16) {
    if (this.calm) return;
    const s = (this.width / this.cols) * this.dpr;
    const now = performance.now();
    const ready = this.cells.filter((c) => c.nx > 0.1 && c.ny < -0.2 && c.size === 1);
    const edge = ready.sort((p, q) => q.nx - q.ny - (p.nx - p.ny)).slice(0, 60);
    const some = edge.sort(() => Math.random() - 0.5).slice(0, n);
    some.forEach((c, i) => {
      c.size = 0;
      c.out = true;
      const to = { tx: tx * this.width * this.dpr, ty: ty * this.width * this.dpr };
      this.flights.push({ x: c.gx * s, y: c.gy * s, ...to, at: now + i * 22 });
      const t = setTimeout(
        () => {
          c.out = false;
          this.timers.delete(t);
        },
        3_600 + i * 30,
      );
      this.timers.add(t);
    });
  }
}
