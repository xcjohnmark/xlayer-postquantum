import { iconPerson } from "../icons/generated";
import { addressParts } from "../lib/display";
import { Icon } from "./Icon";

/**
 * An address as people should check it (R10, brand.md §13): checksummed, first and last four marked.
 * `short` shows 0x41c9…3e7A. Screen readers get the full address.
 */
export function Address({ address, short }: { address: string; short?: boolean }) {
  const p = addressParts(address);
  if (!p) return <span className="addr">{address}</span>;
  return (
    <span className="addr" title={p.full}>
      <span aria-hidden="true">
        <b>{p.start}</b>
        {short ? (
          "…"
        ) : (
          // Where it doesn't fit on one line it breaks in the middle, never leaving a letter alone.
          <>
            {p.middle.slice(0, 15)}
            <wbr />
            {p.middle.slice(15)}
          </>
        )}
        <b>{p.end}</b>
      </span>
      <span className="visually-hidden">{p.full}</span>
    </span>
  );
}

/** People are round: the first letters of a saved name, or a person when there is none. Decorative. */
export function Avatar({ name, size }: { name?: string | undefined; size?: "sm" | "md" | "lg" }) {
  const letters = (name ?? "")
    .split(/\s+/)
    .map((w) => w.replace(/^[^\p{L}\p{N}]+/u, "")[0] ?? "")
    .join("")
    .slice(0, 2)
    .toUpperCase();
  return (
    <span className={size ? `disc disc-${size}` : "disc"} aria-hidden="true">
      {letters || <Icon icon={iconPerson} />}
    </span>
  );
}
