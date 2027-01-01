"use client";

import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { isBare } from "../routes";
import { EarlierPayments } from "./EarlierPayments";
import { Nav } from "./Nav";

/** The app shell (brand.md §6.2): navigation plus main on app screens; bare screens get neither (§4.5). */
export function AppFrame({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  // The public site and the gallery lay out their own page.
  if (pathname === "/" || pathname?.startsWith("/gallery")) return <>{children}</>;
  if (isBare(pathname)) return <main className="bare">{children}</main>;
  return (
    <div className="shell">
      <Nav />
      <main className="main">
        <EarlierPayments />
        {children}
      </main>
    </div>
  );
}
