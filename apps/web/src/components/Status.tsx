import { iconCheck } from "../icons/generated";
import { Icon } from "./Icon";

export type StepState = "done" | "now" | "todo";

export interface Step {
  label: string;
  state: StepState;
}

const SPOKEN: Record<StepState, string> = { done: "done", now: "in progress", todo: "not started" };

/**
 * Sending → Paid (brand.md §9.1 Status). The screen passes "done" for the last step only after the chain confirms
 * (R22: only indexed events settle); this component never decides that. The step in progress is announced.
 */
export function StatusSteps({ steps }: { steps: readonly Step[] }) {
  const current = steps.find((s) => s.state === "now");
  return (
    <>
      <ol className="steps">
        {steps.map((s) => (
          <li key={s.label} className="step" data-state={s.state === "todo" ? undefined : s.state}>
            <span className="dot">{s.state === "done" ? <Icon icon={iconCheck} /> : null}</span>
            {s.label}
            <span className="visually-hidden">, {SPOKEN[s.state]}</span>
          </li>
        ))}
      </ol>
      <p className="visually-hidden" aria-live="polite">
        {current ? current.label : ""}
      </p>
    </>
  );
}

/** "Confirmed · 2 s" with a check (brand.md §14 answer: the success chip), from the seconds the chain took. */
export function ConfirmedChip({ seconds, label = "Confirmed" }: { seconds?: number; label?: string }) {
  return (
    <span className="chip chip-paid">
      <Icon icon={iconCheck} />
      {seconds === undefined ? label : `${label} · ${seconds} s`}
    </span>
  );
}
