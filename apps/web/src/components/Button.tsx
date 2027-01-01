import type { ButtonHTMLAttributes, ReactNode } from "react";
import type { IconData } from "../icons/types";
import { Icon } from "./Icon";

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  /** primary: the one main action on a screen. secondary (default), ghost, danger. */
  variant?: "primary" | "secondary" | "ghost" | "danger" | undefined;
  /** The one main action: 56px. Everything else is 44px (brand.md §6.4). */
  size?: "lg" | undefined;
  block?: boolean | undefined;
  /** Three squares take turns; it keeps the button's size and ignores presses (the press already happened). */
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
      {typeof children === "string" ? <span>{children}</span> : children}
      {busy ? <Dots /> : null}
    </button>
  );
}

/** Waiting, everywhere: three squares taking turns (brand.md §6.5). */
export function Dots() {
  return (
    <span className="dots" aria-hidden="true">
      <i />
      <i />
      <i />
    </span>
  );
}
