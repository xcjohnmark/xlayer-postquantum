"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { iconBack } from "../icons/generated";
import { useTitleTag } from "../lib/useMedia";
import { type ScreenPath, screen } from "../routes";
import { Cap } from "./Cap";
import { Icon } from "./Icon";

/**
 * The top of every screen but Home. A tab (Stocks, Activity) shows its name large. Anything deeper has a bar: Back, to
 * the screen's parent so that deep links work, the name in the middle, and at most one or two round buttons.
 */
export function ScreenCap({
  path,
  end,
  title,
  onBack,
  wide,
}: {
  path: ScreenPath;
  end?: ReactNode;
  title?: ReactNode;
  onBack?: (() => void) | undefined;
  wide?: boolean | undefined;
}) {
  const Title = useTitleTag();
  const s = screen(path);
  const parent = s.parent ? screen(s.parent as ScreenPath) : undefined;
  return (
    <Cap {...(wide ? { wide } : {})}>
      {parent ? (
        <div className="top bar">
          {onBack ? (
            <button type="button" className="btn btn-icon" onClick={onBack} aria-label="Back">
              <Icon icon={iconBack} />
            </button>
          ) : (
            <Link className="btn btn-icon" href={parent.path} aria-label={`Back to ${parent.title}`}>
              <Icon icon={iconBack} />
            </Link>
          )}
          <Title className="bar-title">{title ?? s.title}</Title>
          <span className="me">{end}</span>
        </div>
      ) : (
        <div className="top">
          <Title className="title">{title ?? s.title}</Title>
          <span className="me">{end}</span>
        </div>
      )}
    </Cap>
  );
}
