import type { ReactNode } from "react";
import { iconBack } from "../icons/generated";
import { useTitleTag } from "../lib/useMedia";
import { Icon } from "./Icon";

const STEPS = [1, 2, 3, 4] as const;

/**
 * One question of the setup (brand.md §10.2): what it asks, what it means in a line, and one main button that stays at
 * the bottom. The bars show how far along it is; a screen outside the four steps leaves them out.
 */
export function SetupStep({
  step,
  back,
  title,
  detail,
  children,
  foot,
}: {
  step?: 1 | 2 | 3 | 4;
  /** Left out where going back would lose something, such as a recovery code. */
  back?: (() => void) | undefined;
  title: string;
  detail?: ReactNode;
  children?: ReactNode;
  foot?: ReactNode;
}) {
  const Title = useTitleTag();
  return (
    <div className="setup page" data-way="in" key={title}>
      <div className="top bar">
        {back ? (
          <button type="button" className="btn btn-icon" onClick={back} aria-label="Back">
            <Icon icon={iconBack} />
          </button>
        ) : (
          <span />
        )}
        {step ? (
          <span className="progress" role="img" aria-label={`Step ${step} of 4`}>
            {STEPS.map((n) => (
              <i key={n} data-on={n < step ? "" : n === step ? "now" : undefined} />
            ))}
          </span>
        ) : null}
      </div>
      <div className="setup-head">
        <Title className="title">{title}</Title>
        {detail ? <p>{detail}</p> : null}
      </div>
      {children}
      <div className="stack-panels">{foot}</div>
    </div>
  );
}
