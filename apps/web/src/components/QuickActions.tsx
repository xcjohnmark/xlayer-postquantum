import Link from "next/link";
import { iconBuy, iconPay, iconReceive, iconSend } from "../icons/generated";
import { Icon } from "./Icon";

export const QUICK_ACTIONS = [
  { href: "/pay", label: "Pay", icon: iconPay, primary: true },
  { href: "/send", label: "Send", icon: iconSend, primary: false },
  { href: "/receive", label: "Receive", icon: iconReceive, primary: false },
  { href: "/buy", label: "Buy", icon: iconBuy, primary: false },
] as const;

/** The four quick actions (brand.md §9.1): 44px tiles with the label below; Pay is the one solid tile. */
export function QuickActions() {
  return (
    <div className="quick-row">
      {QUICK_ACTIONS.map((a) => (
        <Link key={a.href} href={a.href} className={a.primary ? "quick primary" : "quick"}>
          <span className="tile">
            <Icon icon={a.icon} size="lg" />
          </span>
          {a.label}
        </Link>
      ))}
    </div>
  );
}
