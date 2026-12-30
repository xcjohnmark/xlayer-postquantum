"use client";

import { QueryClientProvider } from "@tanstack/react-query";
import { usePathname } from "next/navigation";
import { type ReactNode, useEffect, useState } from "react";
import { makeQueryClient } from "../lib/queries";
import { installDefaultPolicy, serviceWorkerUrl } from "../lib/trustedTypes";

installDefaultPolicy();

export function Providers({ children }: { children: ReactNode }) {
  const [client] = useState(makeQueryClient);
  const onSite = usePathname() === "/";
  useEffect(() => {
    // It precaches the whole app, so visitors who only read the public site don't download it.
    if (onSite) return;
    // The service worker exists only in the production build (scripts/postbuild.mjs writes it).
    if (process.env.NODE_ENV === "production" && "serviceWorker" in navigator) {
      navigator.serviceWorker.register(serviceWorkerUrl(), { scope: "/" }).catch(() => undefined);
    }
  }, [onSite]);
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}
