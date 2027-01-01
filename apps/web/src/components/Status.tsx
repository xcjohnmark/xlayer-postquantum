import { iconCheck } from "../icons/generated";
import { Dots } from "./Button";
import { Icon } from "./Icon";

export type StepState = "done" | "now" | "todo";

export interface Step {
  label: string;
  state: StepState;
}

const SPOKEN: Record<StepState, string> = { done: "done", now: "in progress", todo: "not started" };

/**
 * Something under way, step by step (brand.md §9). The screen passes "done" for the last step only after the chain
 * confirms (R22: only indexed events settle); this component never decides that. The step in progress is announced.
 */
export function StatusSteps({ steps }: { steps: readonly Step[] }) {
  const current = steps.find((s) => s.state === "now");
  return (
    <>
      <ol className="steps">
        {steps.map((s) => (
          <li key={s.label} className="step" data-state={s.state === "todo" ? undefined : s.state}>
            <span className="dot">
              {s.state === "done" ? <Icon icon={iconCheck} /> : s.state === "now" ? <Dots /> : null}
            </span>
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

/** "Confirmed" with a check, in lime: this is on X Layer. */
export function ConfirmedChip({ label = "Confirmed" }: { label?: string }) {
  return (
    <span className="chip chip-paid">
      <Icon icon={iconCheck} />
      {label}
    </span>
  );
}

/** Something is being read or awaited, and what. */
export function Wait({ text }: { text: string }) {
  return (
    <p className="wait" role="status">
      <Dots />
      {text}
    </p>
  );
}
