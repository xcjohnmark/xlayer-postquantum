"use client";

import type { ReactNode } from "react";
import { iconPasskey } from "../icons/generated";
import { Button } from "./Button";
import { Icon } from "./Icon";
import { Sheet } from "./Sheet";

export interface KeyValue {
  label: string;
  value: ReactNode;
}

/** Label-and-value lines, as on the passkey sheet and the receipt. */
export function KeyValues({ rows }: { rows: readonly KeyValue[] }) {
  return (
    <dl className="kv">
      {rows.map((r) => (
        <div key={r.label}>
          <dt>{r.label}</dt>
          <dd>{r.value}</dd>
        </div>
      ))}
    </dl>
  );
}

interface ConfirmProps {
  title: string;
  rows: readonly KeyValue[];
  confirmLabel?: string;
  /** Between the facts and the button: a password field, or an error. */
  children?: ReactNode;
  busy?: boolean;
  onConfirm: () => void;
  onClose: () => void;
}

/** What the confirm sheet holds: the site's simulator shows it inside its phone. */
export function PasskeyConfirm({
  title,
  rows,
  confirmLabel = "Confirm with passkey",
  children,
  busy,
  onConfirm,
  onClose,
}: ConfirmProps) {
  return (
    <>
      <div className="sheet-head">
        <span className="pk-disc">
          <Icon icon={iconPasskey} size="lg" />
        </span>
        <h2 className="h3">{title}</h2>
      </div>
      <section className="card">
        <KeyValues rows={rows} />
      </section>
      {children}
      <div className="sheet-actions">
        <Button variant="primary" size="lg" block icon={iconPasskey} busy={busy} onClick={onConfirm}>
          {confirmLabel}
        </Button>
        <Button variant="ghost" block onClick={onClose}>
          Cancel
        </Button>
      </div>
    </>
  );
}

/**
 * The confirm sheet before the wallet asks for a passkey (brand.md §9.1 Passkey confirm sheet). It repeats only what
 * the wallet will sign: the screen builds `rows` from the decoded calldata (R18), never from the quote alone.
 * `onConfirm` must call the wallet straight away, with nothing awaited first (plan 9.1.7, the popup rule).
 */
export function PasskeySheet({ open, ...confirm }: ConfirmProps & { open: boolean }) {
  return (
    <Sheet open={open} onClose={confirm.onClose} label={confirm.title}>
      <PasskeyConfirm {...confirm} />
    </Sheet>
  );
}
