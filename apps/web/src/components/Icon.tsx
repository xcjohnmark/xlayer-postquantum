import type { IconData } from "../icons/types";

/**
 * A Phosphor icon from the design record (brand.md §7.1): Regular in the interface, Fill only for the selected tab.
 * 20px inline, 24px (`lg`) for navigation and quick actions. Always decorative: the control around it has the name.
 */
export function Icon({
  icon,
  weight = "regular",
  size,
  className,
}: {
  icon: IconData;
  weight?: "regular" | "fill";
  size?: "lg";
  className?: string;
}) {
  const cls = ["icon", size === "lg" ? "icon-lg" : "", className ?? ""].filter(Boolean).join(" ");
  return (
    <svg className={cls} viewBox="0 0 256 256" fill="currentColor" aria-hidden="true" focusable="false">
      {icon[weight].map((d) => (
        <path key={d} d={d} />
      ))}
    </svg>
  );
}
