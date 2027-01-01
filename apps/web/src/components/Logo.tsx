/** The pouch and its tie, before the 8° tilt. The website draws the same two shapes in squares. */
export const BODY =
  "M50 32C56 32 60 32.5 63 34C77 40 88 54 88 70.5C88 85.5 72 93 50 93C28 93 12 85.5 12 70.5C12 54 23 40 37 34C40 32.5 44 32 50 32Z";
export const TIE =
  "M36 25.5C30.5 23.5 30.5 15 37 14C40 13.5 42 15 44 15.6C46 10.6 54 10.6 56 15.6C58 15 60 13.5 63 14C69.5 15 69.5 23.5 64 25.5C58 28.2 42 28.2 36 25.5Z";

/** The C3 symbol (the tilted pouch) and the wordmark, from docs/brand/logo/final (brand.md §3). */
export function PouchSymbol({ className, x, y, size }: { className?: string; x?: number; y?: number; size?: number }) {
  return (
    <svg
      className={className}
      x={x}
      y={y}
      width={size}
      height={size}
      viewBox="-1.33 2.52 100 100"
      aria-hidden="true"
      focusable="false"
    >
      <g transform="rotate(-8 50 62)" fill="currentColor">
        <path d={BODY} />
        <path d={TIE} />
      </g>
    </svg>
  );
}

export function Wordmark() {
  return (
    <svg viewBox="-10 -10 337 125" height="20" aria-hidden="true" focusable="false">
      <Letters />
    </svg>
  );
}

function Letters() {
  return (
    <g fill="none" stroke="currentColor" strokeWidth="18" strokeLinecap="round" strokeLinejoin="round">
      <path d="M7 30V105" />
      <circle cx="30.5" cy="55" r="23.5" />
      <circle cx="102" cy="55" r="24" />
      <path d="M150 30V58A20 20 0 0 0 190 58V30M190 30V80" />
      <path d="M255 38A24 24 0 1 0 255 72" />
      <path d="M276 0V80M276 52A20 20 0 0 1 316 52V80" />
    </g>
  );
}

/** Symbol and name, side by side. The link or heading around it says "Pouch". */
export function Lockup({ height }: { height: number }) {
  return (
    <svg viewBox="0 0 483 128" height={height} aria-hidden="true" focusable="false">
      <PouchSymbol size={128} />
      <svg x="146" width="337" height="128" viewBox="-10 -10 337 125" aria-hidden="true">
        <Letters />
      </svg>
    </svg>
  );
}

/** OKX Wallet's mark on its tile, only where that wallet itself is meant (brand.md §3). */
export function OkxMark({ size }: { size?: "lg" }) {
  return (
    <span className={size ? "tk tk-lg okx" : "tk okx"} aria-hidden="true">
      <svg viewBox="0 0 5 5" fill="#fff" aria-hidden="true" focusable="false">
        <path d="M1 1h1v1H1zM3 1h1v1H3zM2 2h1v1H2zM1 3h1v1H1zM3 3h1v1H3z" />
      </svg>
    </span>
  );
}
