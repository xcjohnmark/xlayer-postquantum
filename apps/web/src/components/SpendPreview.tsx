import type { ReactNode } from "react";

export interface PreviewLine {
  /** Stable name of the line ("sell", "price", "fees"). */
  id: string;
  label: string;
  value: ReactNode;
  /** The line's value as a plain string, compared across quote refreshes to flag what moved. */
  compare?: string;
  changed?: boolean;
}

/**
 * Marks the lines whose `compare` value differs from the previous quote (brand.md §9.1 Quote timer: "highlight changed
 * lines"). Lines new in this quote aren't marked: nothing moved, it simply appeared.
 */
export function markChanged(previous: readonly PreviewLine[] | undefined, next: readonly PreviewLine[]): PreviewLine[] {
  const before = new Map((previous ?? []).map((l) => [l.id, l.compare]));
  return next.map((l) => ({ ...l, changed: before.has(l.id) && before.get(l.id) !== l.compare }));
}

/**
 * The spend preview, Pouch's core component (brand.md §9.1): what you pay, sell, the price and the fees, one line each.
 * A changed line flashes for 1.6 s; keying it by its value restarts the flash if it moves again.
 */
export function SpendPreview({ lines, bare }: { lines: readonly PreviewLine[]; bare?: boolean }) {
  const body = (
    <div className="preview">
      {lines.map((l) => (
        <div key={l.changed ? `${l.id}:${l.compare}` : l.id} className={l.changed ? "line changed" : "line"}>
          <span>{l.label}</span>
          <b>{l.value}</b>
        </div>
      ))}
    </div>
  );
  return bare ? body : <section className="card">{body}</section>;
}

/** "You keep", on every pay, send, sell and swap preview, and on the success screen (brand.md §10.2). */
export function YouKeep({ shares, usd }: { shares: ReactNode; usd: ReactNode }) {
  return (
    <div className="keep">
      <span>You keep</span>
      <b>
        {shares}
        <small>{usd}</small>
      </b>
    </div>
  );
}
