import type { ReactNode } from "react";

/** The top of every app screen (brand.md §9 Screen top): the safe area, the bar and the headline. */
export function Cap({ wide, children }: { wide?: boolean; children: ReactNode }) {
  return (
    <header className="cap">
      <div className={wide ? "cap-in wide" : "cap-in"}>{children}</div>
    </header>
  );
}
