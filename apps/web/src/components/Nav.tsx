"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { iconActivity, iconChart, iconHome, iconPerson, iconSwap } from "../icons/generated";
import { sectionOf } from "../routes";
import { Icon } from "./Icon";
import { Lockup } from "./Logo";

const TABS = [
  { href: "/home", label: "Home", icon: iconHome, section: "home" },
  { href: "/holdings", label: "Stocks", icon: iconChart, section: "holdings" },
  { href: "/activity", label: "Activity", icon: iconActivity, section: "activity" },
] as const;

/** The three places, with the one you are in marked. The website's phones show them too. */
export const Tabs = ({ at }: { at: string | undefined }) =>
  TABS.map((t, i) => (
    <Link key={t.href} href={t.href} data-tab={i} aria-current={t.section === at ? "page" : undefined}>
      <Icon icon={t.icon} size="lg" className="i-off" />
      <Icon icon={t.icon} size="lg" weight="fill" className="i-on" />
      <span>{t.label}</span>
    </Link>
  ));

/** Three places (brand.md §10.1): tabs along the bottom, or a sidebar with Swap and the account from 900px. */
export function Nav() {
  const path = usePathname();
  const section = sectionOf(path);
  return (
    <nav className="nav" aria-label="Main">
      <Link className="brand" href="/home" aria-label="Pouch home">
        <Lockup height={26} />
      </Link>
      <Tabs at={path === "/swap" ? undefined : section} />
      <Link className="wide-only" href="/swap" aria-current={path === "/swap" ? "page" : undefined}>
        <Icon icon={iconSwap} size="lg" />
        <span>Swap</span>
      </Link>
      <Link className="me" href="/settings" aria-current={section === "settings" ? "page" : undefined}>
        <span className="disc disc-you">
          <Icon icon={iconPerson} />
        </span>
        <span>Settings</span>
      </Link>
    </nav>
  );
}
