import { RANGE_WORDS, type RangeKey } from "../lib/chartWords";

/** How far back a chart looks: a quiet row of choices under it. */
export function Ranges<R extends RangeKey>({
  options,
  value,
  onValue,
}: {
  options: readonly R[];
  value: R;
  onValue: (r: R) => void;
}) {
  return (
    // biome-ignore lint/a11y/useSemanticElements: a fieldset brings a border and legend the design doesn't draw
    <div className="segmented ranges" role="group" aria-label="Time range">
      {options.map((r) => (
        <button
          key={r}
          type="button"
          aria-pressed={r === value}
          // The letters on the button come first, so asking for "1D" by voice finds it.
          aria-label={`${r}, ${RANGE_WORDS[r]}`}
          onClick={() => onValue(r)}
        >
          {r}
        </button>
      ))}
    </div>
  );
}
