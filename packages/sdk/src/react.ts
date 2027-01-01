/** `<PayWithStocks href={checkout.url} />`: a plain link that looks like Pouch. It loads nothing and tracks nobody. */

import { type AnchorHTMLAttributes, createElement, type ReactElement } from "react";

export interface PayWithStocksProps extends AnchorHTMLAttributes<HTMLAnchorElement> {
  /** The checkout's `url`. */
  href: string;
}

const look = {
  display: "inline-flex",
  alignItems: "center",
  justifyContent: "center",
  minHeight: 48,
  padding: "0 24px",
  borderRadius: 999,
  background: "#15181d",
  color: "#fff",
  font: "500 16px/1.2 system-ui, sans-serif",
  textDecoration: "none",
} as const;

export function PayWithStocks({ children, style, ...rest }: PayWithStocksProps): ReactElement {
  return createElement("a", { ...rest, style: { ...look, ...style } }, children ?? "Pay with stocks");
}
