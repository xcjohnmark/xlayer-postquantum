/** The C3 symbol (the tilted pouch) and the wordmark, from docs/brand/system/shell.html (brand.md §3). */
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
        <path d="M50 32C56 32 60 32.5 63 34C77 40 88 54 88 70.5C88 85.5 72 93 50 93C28 93 12 85.5 12 70.5C12 54 23 40 37 34C40 32.5 44 32 50 32Z" />
        <path d="M36 25.5C30.5 23.5 30.5 15 37 14C40 13.5 42 15 44 15.6C46 10.6 54 10.6 56 15.6C58 15 60 13.5 63 14C69.5 15 69.5 23.5 64 25.5C58 28.2 42 28.2 36 25.5Z" />
      </g>
    </svg>
  );
}

export function Wordmark() {
  return (
    <svg viewBox="-10 -10 337 125" height="20" aria-hidden="true" focusable="false">
      <g fill="none" stroke="currentColor" strokeWidth="18" strokeLinecap="round" strokeLinejoin="round">
        <path d="M7 30V105" />
        <circle cx="30.5" cy="55" r="23.5" />
        <circle cx="102" cy="55" r="24" />
        <path d="M150 30V58A20 20 0 0 0 190 58V30M190 30V80" />
        <path d="M255 38A24 24 0 1 0 255 72" />
        <path d="M276 0V80M276 52A20 20 0 0 1 316 52V80" />
      </g>
    </svg>
  );
}
