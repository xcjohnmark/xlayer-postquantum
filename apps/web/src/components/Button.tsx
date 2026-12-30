import type { ButtonHTMLAttributes, ReactNode } from "react";
import type { IconData } from "../icons/types";
import { Icon } from "./Icon";

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  /** primary: the one main action on a screen. secondary (default), ghost, danger. */
  variant?: "primary" | "secondary" | "ghost" | "danger" | undefined;
  /** The main action is 48px with 16px text; a secondary `lg` stays at the 44px minimum (brand.md §6.2). */
  size?: "lg" | undefined;
  block?: boolean | undefined;
  /** Shows a spinner, keeps the button's size and ignores presses (the press already happened). */
  busy?: boolean | undefined;
  icon?: IconData | undefined;
  children?: ReactNode;
}

/** The design system's button (`.btn`, brand.md §9.1). Disabled and busy are different states: see `busy`. */
export function Button({
  variant = "secondary",
  size,
  block,
  busy,
  icon,
  children,
  onClick,
  type,
  ...rest
}: ButtonProps) {
  return (
    <button
      type={type ?? "button"}
      className={[
        "btn",
        variant === "primary"
          ? "btn-primary"
          : variant === "ghost"
            ? "btn-ghost"
            : variant === "danger"
              ? "btn-danger"
              : "",
        size === "lg" ? "btn-lg" : "",
        block ? "btn-block" : "",
        children === undefined ? "btn-icon" : "",
      ].join(" ")}
      aria-busy={busy || undefined}
      onClick={busy ? undefined : onClick}
      {...rest}
    >
      {icon ? <Icon icon={icon} /> : null}
      {children}
    </button>
  );
}
