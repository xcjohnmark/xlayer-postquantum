"use client";

import { useEffect, useState } from "react";
import { isRequestId, pathParam } from "../../lib/pathParam";

/** `/pay/{requestId}` (plan 8.3.3, TC8.7): the pay page, resolved in the browser. Built in Stage 12. */
export function PayLink() {
  const [id, setId] = useState<string | null | undefined>(undefined);
  useEffect(() => {
    const p = pathParam(window.location.pathname, "/pay/");
    setId(isRequestId(p) ? p.toLowerCase() : null);
  }, []);
  if (id === undefined) return <div aria-busy="true" />;
  return <h1 className="title">{id ? "Pay request" : "This link isn't valid"}</h1>;
}
