import { type InputHTMLAttributes, type ReactNode, useId } from "react";

/** A labelled text field with its hint or error under it (brand.md §9.1 Input). */
export function Field({
  label,
  hint,
  error,
  ...input
}: { label: string; hint?: ReactNode; error?: string | undefined } & InputHTMLAttributes<HTMLInputElement>) {
  const id = useId();
  const note = error ?? hint;
  return (
    <div className="field" data-invalid={error ? "" : undefined}>
      <label htmlFor={id}>{label}</label>
      <div className="input">
        <input
          id={id}
          aria-invalid={error ? true : undefined}
          aria-describedby={note ? `${id}-note` : undefined}
          {...input}
        />
      </div>
      {note ? (
        <p className="hint" id={`${id}-note`} role={error ? "alert" : undefined}>
          {note}
        </p>
      ) : null}
    </div>
  );
}
