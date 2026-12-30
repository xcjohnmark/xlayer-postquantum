"use client";

import { type ReactNode, useEffect, useRef } from "react";

/**
 * A bottom sheet on phones and a centered dialog from 768px (brand.md §9.1 Sheet). Built on the native modal
 * <dialog>: the page behind is inert, focus stays inside, and Escape closes it. `onClose` runs however it closes.
 */
export function Sheet({
  open,
  onClose,
  label,
  children,
}: {
  open: boolean;
  onClose: () => void;
  /** The dialog's accessible name, usually its visible title. */
  label: string;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);
  return (
    // biome-ignore lint/a11y/useKeyWithClickEvents: the native dialog closes on Escape by itself
    <dialog
      ref={ref}
      className="sheet"
      aria-label={label}
      onClose={onClose}
      // A press on the backdrop lands on the dialog itself, outside its content.
      onClick={(e) => {
        if (e.target === e.currentTarget) e.currentTarget.close();
      }}
    >
      <i className="grab" aria-hidden="true" />
      {children}
    </dialog>
  );
}
