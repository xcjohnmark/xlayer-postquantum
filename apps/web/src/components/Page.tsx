import type { ReactNode } from "react";
import type { ScreenPath } from "../routes";
import { ScreenCap } from "./ScreenCap";

/** An ordinary screen: its top, then one column, 480 at most (brand.md §6.2). `wide` is a list's 640. */
export function Page({
  path,
  title,
  end,
  onBack,
  wide,
  children,
}: {
  path: ScreenPath;
  title?: ReactNode;
  end?: ReactNode;
  /** For a screen with steps: goes back one step instead of leaving. */
  onBack?: (() => void) | undefined;
  wide?: boolean;
  children: ReactNode;
}) {
  return (
    <>
      <ScreenCap path={path} title={title} end={end} onBack={onBack} wide={wide} />
      <div className="content">
        <div className={wide ? "content-in wide" : "content-in"}>
          <div className={wide ? "stack-panels" : "flow stack-panels"}>{children}</div>
        </div>
      </div>
    </>
  );
}
