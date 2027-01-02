"use client";

import dynamic from "next/dynamic";
import { usePathname } from "next/navigation";
import { type ReactNode, useState } from "react";
import { isBare, isSite, isTab, wayBetween } from "../routes";
import { Nav } from "./Nav";

// Loaded with the app's own screens only, so a page without them, like `/bring`, never holds the signing code.
const EarlierPayments = dynamic(() => import("./EarlierPayments").then((m) => m.EarlierPayments), { ssr: false });

/**
 * The app shell (brand.md §6.2): navigation plus main on app screens; bare screens get neither. A new screen arrives
 * from the right when it is deeper, from the left on the way back, and in place between tabs (§6.5).
 */
export function AppFrame({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const [at, setAt] = useState<{ path: string | null; way?: string }>({ path: pathname });
  if (at.path !== pathname) setAt({ path: pathname, way: wayBetween(at.path, pathname) });
  // The public site, its docs, the developer guide and the gallery lay out their own page.
  if (isSite(pathname) || pathname?.startsWith("/gallery")) return <>{children}</>;
  const page = (
    <div key={pathname} className="page" data-way={at.way}>
      {children}
    </div>
  );
  if (isBare(pathname)) return <main className="bare">{page}</main>;
  return (
    <div className={isTab(pathname) ? "shell" : "shell shell-task"}>
      <Nav />
      <main className="main">
        <EarlierPayments />
        {page}
      </main>
    </div>
  );
}
