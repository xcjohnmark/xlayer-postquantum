"use client";

import { type AmountInput, type AmountUnit, typeKey } from "@app/shared";
import { type KeyboardEvent, type ReactNode, useEffect, useRef } from "react";
import { iconBackspace, iconExpand } from "../icons/generated";
import { useWide } from "../lib/useMedia";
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
 * visible inside it; the keypad's keys are real buttons, and a hardware keyboard works too. Wide screens have no
 * keypad. Parsing stays in
 * `@app/shared` (`typeKey`, `amountValue`), so the value is exact (R1).
 */
export function AmountEntry({
  input,
  onInput,
  ticker,
  hint,
  over,
  pick,
  takesFocus,
}: {
  input: AmountInput;
  onInput: (next: AmountInput) => void;
  /** The ticker shown inside a share amount: "AAPL". */
  ticker?: string;
  /** "≈ $45.48 · $227.41 per share" */
  hint?: ReactNode;
  /** More than there is: the hint says how much can go. */
  over?: boolean;
  /** What pays, as a button under the amount. */
  pick?: ReactNode;
  /** This step replaced the one that held the keyboard's focus, so the focus comes here and not to the top of the page. */
  takesFocus?: boolean;
}) {
  // With room for a sidebar there is a keyboard too, so the amount is typed into the figure itself.
  const keypad = !useWide(900);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (takesFocus) (box.current?.querySelector("input") ?? box.current)?.focus();
  }, [takesFocus]);
  const press = (key: string) => onInput(typeKey(input, key));
  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (!keypad) return;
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
    <div className="amount-entry" ref={box} tabIndex={-1} role="group" aria-label="Amount" onKeyDown={onKeyDown}>
      <div className="amount-big" data-over={over ? "" : undefined}>
        {keypad ? (
          <output
            className="money money-xl"
            aria-live="polite"
            data-long={shown.length + (unit?.length ?? 0) > 7 ? "" : undefined}
            data-empty={input.text ? undefined : ""}
          >
            {shown}
            {unit ? <span className="unit">{unit}</span> : null}
          </output>
        ) : (
          <input
            className="money money-xl"
            inputMode="decimal"
            autoComplete="off"
            aria-label="Amount"
            data-long={shown.length > 7 ? "" : undefined}
            data-empty={input.text ? undefined : ""}
            value={shown}
            onChange={(e) => onInput(typedAmount(input, e.target.value))}
          />
        )}
        {pick}
        <p className="hint muted" aria-live={over ? "polite" : undefined}>
          {hint}
        </p>
      </div>
      {keypad ? <Keypad onKey={press} /> : null}
    </div>
  );
}

/** Reads a whole typed amount back through the same rules as the keypad, so nothing else can get in. */
export function typedAmount(input: AmountInput, text: string): AmountInput {
  const empty: AmountInput = { unit: input.unit, text: "" };
  return [...text.replace(/[^\d.]/g, "")].reduce((a, c) => typeKey(a, c), empty);
}

/** Twelve real buttons. */
export function Keypad({ onKey, point = true }: { onKey: (key: string) => void; point?: boolean }) {
  return (
    <div className="keypad">
      {KEYS.map((k) =>
        k === "." && !point ? (
          <span key={k} />
        ) : (
          <button key={k} type="button" onClick={() => onKey(k)} aria-label={k === "." ? "Point" : undefined}>
            {k}
          </button>
        ),
      )}
      <button type="button" onClick={() => onKey("backspace")} aria-label="Delete">
        <Icon icon={iconBackspace} size="lg" />
      </button>
    </div>
  );
}

/** What pays, or what to get, as a small button that opens the device's own list. */
export function Pick({
  label,
  mark,
  text,
  value,
  onValue,
  options,
}: {
  label: string;
  mark?: ReactNode;
  /** What the button says now. */
  text: ReactNode;
  value: string;
  onValue: (value: string) => void;
  options: readonly { value: string; label: string }[];
}) {
  return (
    <span className="pick">
      {mark}
      <span>{text}</span>
      {options.length > 1 ? (
        <>
          <Icon icon={iconExpand} />
          <select aria-label={label} value={value} onChange={(e) => onValue(e.target.value)}>
            {options.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
        </>
      ) : null}
    </span>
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
  /** Undefined until it is known. */
  value: T | undefined;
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
