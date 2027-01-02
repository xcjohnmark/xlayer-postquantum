/**
 * The pouch drawn in squares (brand.md §6.4, §10.4). The size of a square carries the light, so it has volume without a
 * gradient. It draws on two canvases, the back of the pouch and the front, so things can rise out from between them.
 *
 * How far open it is comes from outside. The same number always gives the same picture, in either direction.
 */

import { BODY, TIE } from "../Logo";

/** The same two shapes with the tie let go: it spreads into the far edge of the mouth, and the near edge dips. */
const BODY_OPEN =
  "M50 39C60 39 69 36.5 74 31C82 41 88 54 88 70.5C88 85.5 72 93 50 93C28 93 12 85.5 12 70.5C12 54 18 41 26 31C31 36.5 40 39 50 39Z";
const TIE_OPEN =
  "M26 30C22 27 24 22.5 30 21C34 20 37 20 41 19.2C45 17 55 17 59 19.2C63 20 66 20 70 21C76 22.5 78 27 74 30C66 24.5 34 24.5 26 30Z";

const TILT = (-8 * Math.PI) / 180;
/** The logo's own frame: where its drawing starts, and the point it leans around. */
const [LEFT, TOP, PX, PY] = [-1.33, 2.52, 50, 62] as const;
/** Ellipses that stand in for the cloth, for the light: middle, then half its width and height. */
const ROUND = { body: [50, 63, 40, 33], tie: [50, 20, 19, 10.5], rim: [50, 25, 28, 9] } as const;

const points = (d: string) => (d.match(/-?[\d.]+/g) ?? []).map((n) => +n);
const SHAPES = { body: [points(BODY), points(BODY_OPEN)], tie: [points(TIE), points(TIE_OPEN)] } as const;
const mix = (a: number, b: number, t: number) => a + (b - a) * t;

function outline(which: keyof typeof SHAPES, open: number): Path2D {
  const [shut, wide] = SHAPES[which];
  const at = (i: number) => mix(shut[i] ?? 0, wide[i] ?? 0, open);
  const path = new Path2D();
  path.moveTo(at(0), at(1));
  for (let i = 2; i < shut.length; i += 6) {
    path.bezierCurveTo(at(i), at(i + 1), at(i + 2), at(i + 3), at(i + 4), at(i + 5));
  }
  path.closePath();
  return path;
}

interface Layer {
  which: keyof typeof SHAPES;
  cx: CanvasRenderingContext2D;
  /** When each square starts to fall, or 0 once it rests. */
  falls: Float64Array;
}

export class PouchSquares {
  /** 0 is tied shut, 1 is wide open. */
  private open = 0;
  /** Where the light comes from, side to side, and where it is going. */
  private light = -0.5;
  private toLight = -0.5;
  private near: readonly [number, number] | null = null;
  private readonly layers: readonly Layer[];
  private readonly ink: CanvasRenderingContext2D;
  private px = 0;
  private raf = 0;

  constructor(
    back: HTMLCanvasElement,
    front: HTMLCanvasElement,
    readonly cols: number,
  ) {
    const layer = (which: Layer["which"], c: HTMLCanvasElement): Layer => ({
      which,
      cx: c.getContext("2d") as CanvasRenderingContext2D,
      falls: new Float64Array(cols * cols),
    });
    this.layers = [layer("tie", back), layer("body", front)];
    // The shape is drawn this small, one pixel for each square, to learn how much of each square it covers.
    const small = document.createElement("canvas");
    small.width = small.height = cols;
    this.ink = small.getContext("2d", { willReadFrequently: true }) as CanvasRenderingContext2D;
  }

  stop() {
    cancelAnimationFrame(this.raf);
  }

  /** `px` is the drawing's width on the page. */
  size(px: number) {
    this.px = Math.round(px * Math.min(devicePixelRatio || 1, 2)); // r1-ok: pixels
    for (const { cx } of this.layers) cx.canvas.width = cx.canvas.height = this.px;
    this.paint(performance.now());
  }

  set(open: number) {
    if (open === this.open) return;
    this.open = open;
    this.wake();
  }

  /** Leans the light toward a pointer, given as shares of the drawing. */
  lean(at: readonly [number, number] | null) {
    this.near = at;
    this.toLight = at ? Math.max(-1, Math.min(1, (at[0] - 0.5) * 2.2)) : -0.5;
    this.wake();
  }

  /** Squares drop in and stack from the bottom, in a few loads. */
  fill(loads: number, gap: number) {
    const now = performance.now();
    const all = this.layers.flatMap((l) => {
      const ink = this.cover(l.which);
      const row = (i: number) => Math.floor(i / this.cols); // r1-ok: a row of squares
      return Array.from(l.falls, (_, i) => ({ l, i, low: row(i) + Math.random() * 2 })).filter(
        (c) => (ink[c.i * 4 + 3] ?? 0) > 0,
      );
    });
    all.sort((a, b) => b.low - a.low);
    const per = Math.ceil(all.length / loads); // r1-ok: how many squares
    all.forEach(({ l, i }, n) => {
      const load = Math.floor(n / per); // r1-ok: which load of squares
      l.falls[i] = now + load * gap + ((n % per) / per) * gap * 0.8;
    });
    this.wake();
  }

  private wake() {
    if (!this.raf) this.raf = requestAnimationFrame(this.frame);
  }
  private readonly frame = (now: number) => {
    this.raf = 0;
    this.light += (this.toLight - this.light) * 0.14;
    const moving = this.paint(now) || Math.abs(this.toLight - this.light) > 0.004;
    if (moving) this.wake();
  };

  private place(cx: CanvasRenderingContext2D, scale: number) {
    cx.setTransform(scale, 0, 0, scale, -LEFT * scale, -TOP * scale);
    cx.translate(PX, PY);
    cx.rotate(TILT);
    cx.translate(-PX, -PY);
  }

  private cover(which: Layer["which"]): Uint8ClampedArray {
    const { ink, cols } = this;
    ink.setTransform(1, 0, 0, 1, 0, 0);
    ink.clearRect(0, 0, cols, cols);
    this.place(ink, cols / 100);
    ink.fill(outline(which, this.open));
    return ink.getImageData(0, 0, cols, cols).data;
  }

  /** Draws everything once, and says whether a square is still falling. */
  private paint(now: number): boolean {
    const { cols, px, open, near } = this;
    if (!px) return false;
    const s = px / cols;
    const [lx, ly, lz] = [this.light, -0.62, 0.62];
    const len = Math.hypot(lx, ly, lz);
    let falling = false;
    for (const { which, cx, falls } of this.layers) {
      const ink = this.cover(which);
      cx.setTransform(1, 0, 0, 1, 0, 0);
      cx.clearRect(0, 0, px, px);
      if (which === "body") {
        // The front hides what is still inside.
        this.place(cx, px / 100);
        cx.fillStyle = "#000";
        cx.fill(outline(which, open));
        cx.setTransform(1, 0, 0, 1, 0, 0);
      }
      const round = ROUND.body.map((n, i) => (which === "body" ? n : mix(ROUND.tie[i] ?? 0, ROUND.rim[i] ?? 0, open)));
      const [ox = 0, oy = 0, rx = 1, ry = 1] = round;
      cx.fillStyle = "#fff";
      cx.beginPath();
      for (let i = 0; i < falls.length; i++) {
        // Half covered is half there, so an edge moves without jumping from square to square.
        const size = Math.min(1, Math.max(0, ((ink[i * 4 + 3] ?? 0) / 255 - 0.2) / 0.5));
        if (!size) continue;
        const gx = i % cols;
        const gy = (i - gx) / cols;
        const X = LEFT + ((gx + 0.5) * 100) / cols - PX;
        const Y = TOP + ((gy + 0.5) * 100) / cols - PY;
        const nx = (X * Math.cos(-TILT) - Y * Math.sin(-TILT) + PX - ox) / rx;
        const ny = (X * Math.sin(-TILT) + Y * Math.cos(-TILT) + PY - oy) / ry;
        const nz = Math.sqrt(Math.max(0.02, 1 - nx * nx - ny * ny));
        const lit = Math.max(0, (nx * lx + ny * ly + nz * lz) / len);
        const reach = near ? Math.max(0, 1 - Math.hypot(gx / cols - near[0], gy / cols - near[1]) * 7) : 0;
        const z = s * Math.min(0.96, 0.16 + 0.76 * lit + 0.5 * reach) * size;
        let y = gy * s;
        const from = falls[i] ?? 0;
        if (from) {
          falling = true;
          if (now < from) continue;
          const t = (now - from) / 1_000;
          const at = (px * 9 * t * t) / 2 - s * 4;
          if (at < y) y = at;
          else falls[i] = 0;
        }
        cx.rect(gx * s + (s - z) / 2, y + (s - z) / 2, z, z);
      }
      cx.fill();
    }
    return falling;
  }
}
