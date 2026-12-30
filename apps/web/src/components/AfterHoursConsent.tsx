import type { ReactNode } from "react";
import { iconWarning } from "../icons/generated";
import { Icon } from "./Icon";

/**
 * The after-hours consent block (brand.md §9.1, product.md §5.3): the price gap in plain words, then a box the person
 * ticks. The screen keeps Pay disabled until it is ticked (brand.md §10.2).
 */
export function AfterHoursConsent({
  checked,
  onChange,
  warning,
  usesUpTo,
}: {
  checked: boolean;
  onChange: (checked: boolean) => void;
  /** "Market closed. You're selling at the weekend trading price, $1.31 below Friday's close." */
  warning?: ReactNode;
  /** "This payment uses up to 0.1066 AAPL." */
  usesUpTo: ReactNode;
}) {
  return (
    <>
      {warning ? (
        <div className="banner banner-warning">
          <Icon icon={iconWarning} />
          <span>{warning}</span>
        </div>
      ) : null}
      <label className="consent">
        <input type="checkbox" checked={checked} onChange={(e) => onChange(e.currentTarget.checked)} />
        <span>
          <b>I accept after-hours pricing</b>
          <small>{usesUpTo}</small>
        </span>
      </label>
    </>
  );
}
