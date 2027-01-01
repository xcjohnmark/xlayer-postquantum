"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { iconBack } from "../icons/generated";
import { type ScreenPath, screen } from "../routes";
import { Cap } from "./Cap";
import { Icon } from "./Icon";

/**
 * The cap for every screen but Home: Back (to the screen's parent, so deep links work), the breadcrumb on desktop, and
 * the title. `headline` holds the screen's big line (a stock's price, a business's amount).
 */
export function ScreenCap({ path, end, headline }: { path: ScreenPath; end?: ReactNode; headline?: ReactNode }) {
  const s = screen(path);
  const parent = s.parent ? screen(s.parent as ScreenPath) : undefined;
  return (
    <Cap>
      <div className="top">
        {parent ? (
          <Link className="btn btn-icon" href={parent.path} aria-label={`Back to ${parent.title}`}>
            <Icon icon={iconBack} />
          </Link>
        ) : (
          <span />
        )}
        {end ? <span className="me">{end}</span> : null}
      </div>
      {parent ? (
        <nav className="crumb" aria-label="Breadcrumb">
          <Link href={parent.path}>{parent.title}</Link>
        </nav>
      ) : null}
      <h1 className="title cap-title">{s.title}</h1>
      {headline}
    </Cap>
  );
}
