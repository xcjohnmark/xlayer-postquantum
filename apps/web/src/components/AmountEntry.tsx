"use client";

import { type AmountInput, type AmountUnit, typeKey } from "@app/shared";
import type { KeyboardEvent, ReactNode } from "react";
import { iconBackspace } from "../icons/generated";
import { Icon } from "./Icon";

const KEYS = ["1", "2", "3", "4", "5", "6", "7", "8", "9", ".", "0"] as const;

const group = (whole: string) => whole.replace(/\B(?=(\d{3})+(?!\d))/g, ",");

/** The typed text as shown: "$1,234.5" for dollars, "0.2" for shares (the ticker sits beside it). */
export function shownAmount(input: AmountInput): string {
  const [whole = "", frac] = input.text.split(".");
  const text = `${group(whole === "" ? "0" : whole)}${frac === undefined ? "" : `.${frac}`}`;
  return input.unit === "usd" ? `$${text}` : text;
}

/**
 * The big amount and its keypad (brand.md §9.1 Amount input + keypad). The unit is part of the value and is always
 * visible inside it; the keypad's keys are real buttons, and a hardware keyboard works too. Parsing stays in
 * `@app/shared` (`typeKey`, `amountValue`), so the value is exact (R1).
 */
export function AmountEntry({
  input,
  onInput,
  ticker,
  hint,
}: {
  input: AmountInput;
  onInput: (next: AmountInput) => void;
  /** The ticker shown inside a share amount: "AAPL". */
  ticker?: string;
  /** "≈ $45.48 · $227.41 per share" */
  hint?: ReactNode;
}) {
  const press = (key: string) => onInput(typeKey(input, key));
  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const key = e.key === "Backspace" ? "backspace" : e.key === "," ? "." : e.key;
    if (key === "backspace" || key === "." || /^\d$/.test(key)) {
      e.preventDefault();
      press(key);
    }
  };
  const shown = shownAmount(input);
  const unit = input.unit === "shares" ? ticker : undefined;
  return (
    // biome-ignore lint/a11y/useSemanticElements: a fieldset brings a border and legend the design doesn't draw
    <div className="amount-entry" role="group" aria-label="Amount" onKeyDown={onKeyDown}>
      <div className="amount-big">
        <output className="money" aria-live="polite">
          {shown}
          {unit ? <span className="unit">{unit}</span> : null}
        </output>
        {hint ? <p className="hint muted">{hint}</p> : null}
      </div>
      <div className="keypad">
        {KEYS.map((k) => (
          <button key={k} type="button" onClick={() => press(k)} aria-label={k === "." ? "Point" : undefined}>
            {k}
          </button>
        ))}
        <button type="button" onClick={() => press("backspace")} aria-label="Delete">
          <Icon icon={iconBackspace} size="lg" />
        </button>
      </div>
    </div>
  );
}

/** Dollars or shares (brand.md §9.1 segmented control). Switching clears the amount (`switchUnit`). */
export function UnitSwitch({
  unit,
  onUnit,
  ticker,
}: {
  unit: AmountUnit;
  onUnit: (unit: AmountUnit) => void;
  ticker: string;
}) {
  return (
    <Segmented
      label="Amount in"
      value={unit}
      onValue={onUnit}
      options={[
        { value: "usd", label: "Dollars" },
        { value: "shares", label: `${ticker} shares` },
      ]}
    />
  );
}

/** A segmented control: one choice of a few, each a pressed-or-not button (brand.md §9.1, P2). */
export function Segmented<T extends string>({
  label,
  value,
  onValue,
  options,
}: {
  label: string;
  value: T;
  onValue: (v: T) => void;
  options: readonly { value: T; label: string }[];
}) {
  return (
    // biome-ignore lint/a11y/useSemanticElements: a fieldset brings a border and legend the design doesn't draw
    <div className="segmented" role="group" aria-label={label}>
      {options.map((o) => (
        <button key={o.value} type="button" aria-pressed={o.value === value} onClick={() => onValue(o.value)}>
          {o.label}
        </button>
      ))}
    </div>
  );
}
