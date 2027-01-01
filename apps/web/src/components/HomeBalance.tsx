"use client";

import { type ActivityItem, formatUsd } from "@app/shared";
import { type ReactNode, useMemo, useState } from "react";
import { HOME_RANGES, marketShut, RANGE_WORDS, type RangeKey, sinceWhen, whenWas } from "../lib/chartWords";
import { useHidden } from "../lib/hidden";
import { spendableOf } from "../lib/paying";
import type { History } from "../lib/queries";
import { assetsThen, heldStill, marksOn, worthOver } from "../lib/worth";
import { itemWords } from "./ActivityList";
import { Chart } from "./Chart";
import { See } from "./Mine";
import { Money } from "./Money";
import { Moved } from "./Moved";
import { Ranges } from "./Ranges";

export interface HomeLine {
  range: RangeKey;
  onRange: (r: RangeKey) => void;
  history: History | undefined;
  failed: boolean;
  items: readonly ActivityItem[];
  nameOf?: ((i: ActivityItem) => string | undefined) | undefined;
}

/**
 * Home's one number and its line (product.md §5.8). While someone holds the line, the number is what they could spend
 * at that moment and the sentence says how far the market had moved it by then.
 */
export function HomeBalance({ usdcRaw, line, end }: { usdcRaw: bigint; line?: HomeLine | undefined; end?: ReactNode }) {
  const [held, setHeld] = useState<number | null>(null);
  const hidden = useHidden();
  const moments = line?.history?.moments;
  const drawn = useMemo(() => {
    if (!moments?.length) return undefined;
    const worth = worthOver(moments);
    const all = worth.moved.at(-1) ?? 0n;
    // Walks back from the balance now, undoing each move. Your own payments never bend it.
    return { ...worth, values: worth.moved.map((m) => usdcRaw - all + m) };
  }, [moments, usdcRaw]);
  const marks = useMemo(() => (moments ? marksOn(moments, line?.items ?? []) : []), [moments, line?.items]);
  const places = useMemo(() => marks.map((m) => m.i), [marks]);

  const last = moments?.at(-1);
  const at = held === null ? undefined : moments?.[held];
  const now = last?.time ?? 0;
  const range = line?.range ?? "1D";
  const then = (i: number) => {
    const m = moments?.[i];
    return m && i < (moments?.length ?? 0) - 1 ? spendableOf(assetsThen(m)) : usdcRaw;
  };
  const words = (i: number) => {
    const t = moments?.[i]?.time;
    return t === undefined || t === now ? "Now" : whenWas(range, t, now);
  };
  const said = (i: number) => {
    const mark = marks.find((m) => m.i === i);
    return mark ? itemWords(mark.items, line?.nameOf, hidden) : undefined;
  };
  const mark = held === null ? undefined : said(held);
  const i = held ?? (moments?.length ?? 1) - 1;
  return (
    <>
      <div className={at ? "bal live" : "bal"}>
        <div className="bal-top">
          <div className="cap-row">
            <h1 className="cap-lbl">
              {at && held !== null ? `${words(held)}${marketShut(at.time) ? ", market closed" : ""}` : "Spendable"}
            </h1>
            <See />
          </div>
          {end}
        </div>
        <Money usdcRaw={held === null ? usdcRaw : then(held)} size="xl" mine />
        <p className="moved">
          {mark ? (
            <span className="mark-line">
              <i />
              {mark}
            </span>
          ) : drawn && moments && (!line?.history?.rough || heldStill(moments)) ? (
            <Moved
              usdcRaw={drawn.moved[i] ?? 0n}
              growthWad={drawn.growthWad[i] ?? null}
              mine
              words={at && moments?.[0] ? sinceWhen(range, moments[0].time, now) : RANGE_WORDS[range]}
            />
          ) : null}
        </p>
      </div>
      {line ? (
        <div className="bleed">
          {drawn ? (
            <Chart
              values={drawn.values}
              range={range}
              marks={places}
              yours
              {...(line.history?.rough ? { rough: true } : {})}
              label="What you hold, over time"
              say={(n) =>
                `${words(n)}: ${hidden ? "amount hidden" : formatUsd(then(n))}${said(n) ? `. ${said(n)}` : ""}`
              }
              onHold={setHeld}
            />
          ) : (
            <div className="chart-none">{line.failed ? "Chart not available right now" : null}</div>
          )}
        </div>
      ) : null}
      {line ? (
        <Ranges
          options={HOME_RANGES}
          value={range as "1D"}
          onValue={(r) => {
            setHeld(null);
            line.onRange(r);
          }}
        />
      ) : null}
    </>
  );
}
