"use client";

import { type ReactNode, useEffect, useRef } from "react";

/**
 * A bottom sheet on phones and a centred dialog from 900px (brand.md §6.2). Built on the native modal <dialog>: the page
 * behind is inert, focus stays inside, and Escape closes it. A drag down on its handle closes it too, past half its
 * height or with a flick. `onClose` runs however it closes.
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
  const drag = useRef<{ y: number; at: number; by: number } | null>(null);
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);
  const settle = (now: number) => {
    const d = ref.current;
    const was = drag.current;
    drag.current = null;
    if (!d || !was) return;
    d.removeAttribute("data-dragging");
    d.style.removeProperty("translate");
    if (was.by > d.offsetHeight / 2 || was.by / Math.max(1, now - was.at) > 0.6) d.close();
  };
  return (
    // biome-ignore lint/a11y/useKeyWithClickEvents: the native dialog closes on Escape by itself
    <dialog
      ref={ref}
      className="sheet"
      aria-label={label}
      onClose={onClose}
      // A press on the backdrop lands on the dialog itself, outside its content.
      onClick={(e) => {
        if (e.target !== e.currentTarget) return;
        const box = e.currentTarget.getBoundingClientRect();
        const inside =
          e.clientY >= box.top && e.clientY <= box.bottom && e.clientX >= box.left && e.clientX <= box.right;
        if (!inside) e.currentTarget.close();
      }}
    >
      <i
        className="grab"
        aria-hidden="true"
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          drag.current = { y: e.clientY, at: e.timeStamp, by: 0 };
          ref.current?.setAttribute("data-dragging", "");
        }}
        onPointerMove={(e) => {
          const d = drag.current;
          if (!d || !ref.current) return;
          d.by = e.clientY - d.y;
          // Up is held back: there is nothing above.
          ref.current.style.translate = `0 ${d.by > 0 ? d.by : d.by / 5}px`;
        }}
        onPointerUp={(e) => settle(e.timeStamp)}
        onPointerCancel={(e) => settle(e.timeStamp)}
      />
      {children}
    </dialog>
  );
}
