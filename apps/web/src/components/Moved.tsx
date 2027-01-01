import { formatUsd } from "@app/shared";
import type { ReactNode } from "react";
import { useHidden } from "../lib/hidden";
import { percentText } from "../lib/worth";
import { Mine } from "./Mine";

/**
 * How far something moved, in a sentence: "▼ $18.00 (0.29%) past 24 hours" (brand.md §8). The arrow, the word a screen
 * reader hears and the colour all say the same thing, so none is needed alone.
 */
export function Moved({
  usdcRaw,
  growthWad,
  words,
  mine,
}: {
  usdcRaw: bigint;
  growthWad: bigint | null;
  words: string;
  /** What the person owns moved, not a price: only the percentage shows while amounts are hidden. */
  mine?: boolean;
}) {
  const hidden = useHidden() && mine;
  const down = usdcRaw < 0n;
  const size = down ? -usdcRaw : usdcRaw;
  // Less than half a cent shows as $0.00, which isn't a move.
  if (size < 5_000n) {
    return (
      <>
        No change <span className="muted">{words}</span>
      </>
    );
  }
  return (
    <>
      <Way down={down}>
        {hidden ? growthWad === null ? <Mine>{null}</Mine> : percentText(growthWad) : formatUsd(size)}
        {hidden || growthWad === null ? "" : ` (${percentText(growthWad)})`}
      </Way>{" "}
      <span className="muted">{words}</span>
    </>
  );
}

/** An arrow, a word and a figure. */
export function Way({ down, children }: { down: boolean; children: ReactNode }) {
  return (
    <span className="mv" data-way={down ? "down" : "up"}>
      <i />
      <span className="visually-hidden">{down ? "Down " : "Up "}</span>
      {children}
    </span>
  );
}
