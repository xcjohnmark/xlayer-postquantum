"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { iconNext } from "../icons/generated";
import type { IconData } from "../icons/types";
import { useAhead } from "../lib/useMedia";
import { Icon } from "./Icon";

/** One of a few ways to go on: a whole row that is the link (brand.md §9). */
export function Door({
  href,
  icon,
  mark,
  title,
  detail,
  replace,
}: {
  href: string;
  icon?: IconData;
  /** In place of an icon: a logo or a tile. */
  mark?: ReactNode;
  title: string;
  detail: string;
  replace?: boolean;
}) {
  const ahead = useAhead();
  return (
    <Link className="row" prefetch={ahead} href={href} {...(replace ? { replace } : {})}>
      {mark ?? <span className="disc">{icon ? <Icon icon={icon} /> : null}</span>}
      <span className="row-main">
        <b>{title}</b>
        <small>{detail}</small>
      </span>
      <span className="chev">
        <Icon icon={iconNext} />
      </span>
    </Link>
  );
}
