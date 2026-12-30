"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { iconActivity, iconHome, iconPay, iconYou } from "../icons/generated";
import type { IconData } from "../icons/types";
import { sectionOf } from "../routes";
import { Icon } from "./Icon";
import { PouchSymbol, Wordmark } from "./Logo";

const ITEMS: { href: string; label: string; icon: IconData; section: string }[] = [
  { href: "/home", label: "Home", icon: iconHome, section: "home" },
  { href: "/activity", label: "Activity", icon: iconActivity, section: "activity" },
  { href: "/pay", label: "Pay", icon: iconPay, section: "pay" },
  { href: "/settings", label: "You", icon: iconYou, section: "settings" },
];

/** Floating tab bar on phones, rail from 768px, sidebar with the wordmark from 1024px (brand.md §6.2). */
export function Nav() {
  const section = sectionOf(usePathname());
  return (
    <nav className="nav" aria-label="Main">
      <Link className="brand" href="/home" aria-label="Pouch home">
        <PouchSymbol className="icon-lg" />
        <span className="wm">
          <Wordmark />
        </span>
      </Link>
      {ITEMS.map((item) => {
        const current = item.section === section;
        return (
          <Link key={item.href} href={item.href} aria-current={current ? "page" : undefined}>
            <Icon icon={item.icon} size="lg" className="i-off" />
            <Icon icon={item.icon} size="lg" weight="fill" className="i-on" />
            <span>{item.label}</span>
          </Link>
        );
      })}
    </nav>
  );
}
