import type { ReactNode } from "react";
import { iconInfo, iconPending } from "../icons/generated";
import { addressParts, avatarHue } from "../lib/display";
import { Icon } from "./Icon";

/**
 * An address as people should check it (R10, brand.md §13): checksummed, monospace, first and last four marked.
 * `short` shows 0x41c9…3e7A. Screen readers get the full address.
 */
export function Address({ address, short }: { address: string; short?: boolean }) {
  const p = addressParts(address);
  if (!p) return <span className="addr">{address}</span>;
  return (
    <span className="addr" title={p.full}>
      <span aria-hidden="true">
        <b>{p.start}</b>
        {short ? "…" : p.middle}
        <b>{p.end}</b>
      </span>
      <span className="visually-hidden">{p.full}</span>
    </span>
  );
}

/** The first letter of a Pouch name on one of the eight avatar hues (brand.md §7.4). Decorative. */
export function Avatar({ name, seed }: { name: string; seed?: string }) {
  return (
    <span className="avatar" data-c={avatarHue(seed ?? name)} aria-hidden="true">
      {(name.replace(/^@/, "")[0] ?? "?").toUpperCase()}
    </span>
  );
}

/**
 * The recipient card (brand.md §9.1 Recipient row): Pouch name beside the address start and end, what they will
 * receive, and a note when this address is new to you (product.md §15: first-time payment warning).
 */
export function Recipient({
  address,
  name,
  receives,
  firstTime,
}: {
  address: string;
  /** "@kofi", when the address has a Pouch name. */
  name?: string;
  /** "@kofi receives AAPL, as they chose. You're sending AAPL, so nothing is converted." */
  receives?: ReactNode;
  firstTime?: boolean;
}) {
  return (
    <div className="resolved">
      <div className="row">
        <Avatar name={name ?? "0x"} seed={address} />
        <span className="row-main">
          {name ? (
            <span>
              <b>{name}</b> <span className="chip">Pouch</span>
            </span>
          ) : null}
          <Address address={address} />
        </span>
      </div>
      {receives ? (
        <div className="deliver">
          <Icon icon={iconInfo} />
          <span>{receives}</span>
        </div>
      ) : null}
      {firstTime ? (
        <p className="hint muted">
          <Icon icon={iconPending} />
          First time paying this address
        </p>
      ) : null}
    </div>
  );
}
