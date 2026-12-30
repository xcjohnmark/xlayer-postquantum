import { encode } from "uqr";
import { PouchSymbol } from "./Logo";

const CELL = 8;
const INK = "#0A1015";
// uqr's module kinds: 0 data, 2 finder ("position").
const DATA = 0;

/**
 * The modules to draw and the square left clear for the symbol. Error correction H recovers 30% of the code, and the
 * clear square stays under 9% of it, only over data modules (never finder, timing or alignment patterns).
 */
export function qrLayout(value: string) {
  const qr = encode(value, { ecc: "H", border: 0 });
  const n = qr.size;
  let hole = (n * 28 - ((n * 28) % 100)) / 100;
  if (hole % 2 === 0) hole -= 1;
  const from = (n - hole) / 2;
  const inHole = (x: number, y: number) => x >= from && x < from + hole && y >= from && y < from + hole;
  const inFinder = (x: number, y: number) => (x < 7 && y < 7) || (x >= n - 7 && y < 7) || (x < 7 && y >= n - 7);
  const modules: [number, number][] = [];
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      if (!qr.data[y]?.[x] || inFinder(x, y)) continue;
      if (inHole(x, y) && qr.types[y]?.[x] === DATA) continue;
      modules.push([x, y]);
    }
  }
  return { size: n, hole, from, modules };
}

function Finder({ x, y }: { x: number; y: number }) {
  return (
    <>
      <rect x={x * CELL} y={y * CELL} width={7 * CELL} height={7 * CELL} rx="12" fill={INK} />
      <rect x={(x + 1) * CELL} y={(y + 1) * CELL} width={5 * CELL} height={5 * CELL} rx="8" fill="#fff" />
      <rect x={(x + 2) * CELL} y={(y + 2) * CELL} width={3 * CELL} height={3 * CELL} rx="5" fill={INK} />
    </>
  );
}

/**
 * A QR code on its white card (brand.md §9.1 QR code display): rounded finders and the Pouch symbol in the middle,
 * dark on white in both themes so every scanner reads it. `label` names it for screen readers, e.g. "QR code for
 * your receive address"; show the address or link as text beside it too.
 */
export function QrCode({ value, label }: { value: string; label: string }) {
  const { size, hole, from, modules } = qrLayout(value);
  const px = size * CELL;
  const pad = CELL;
  return (
    <div className="qr">
      <svg className="qr-art" viewBox={`0 0 ${px} ${px}`} role="img" aria-label={label}>
        {modules.map(([x, y]) => (
          <rect
            key={`${x},${y}`}
            x={x * CELL + 0.5}
            y={y * CELL + 0.5}
            width={CELL - 1}
            height={CELL - 1}
            rx="2.5"
            fill={INK}
          />
        ))}
        <Finder x={0} y={0} />
        <Finder x={size - 7} y={0} />
        <Finder x={0} y={size - 7} />
        <g color={INK}>
          <PouchSymbol x={from * CELL + pad} y={from * CELL + pad} size={hole * CELL - 2 * pad} />
        </g>
      </svg>
    </div>
  );
}
