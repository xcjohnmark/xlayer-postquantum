"use client";

/** Says what became of a payment the app lost sight of, for example because it was closed too soon. */

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { forget, isFollowed, outcomes, type Pending, remembered } from "../lib/pending";
import { useAccount } from "../lib/queries";
import { Button } from "./Button";

export function EarlierPayments() {
  const account = useAccount();
  const queries = useQueryClient();
  const address = account?.address;
  const { data } = useQuery({
    queryKey: ["earlier", address ?? "none"],
    enabled: !!address,
    refetchInterval: 5_000,
    queryFn: async () => {
      if (!address) return [];
      const list = remembered(address).filter((p) => !isFollowed(p.paymentId));
      const seen = await outcomes(address, list).catch(() =>
        list.map((pending) => ({ pending, is: "unread" as const })),
      );
      // One that was refused and now can't happen is exactly what the person was told.
      for (const s of seen) if (s.pending.refused && s.is === "dead") forget(s.pending.paymentId);
      return seen.filter((s) => !s.pending.refused || s.is === "paid");
    },
  });
  const dismiss = (p: Pending) => {
    forget(p.paymentId);
    void queries.invalidateQueries({ queryKey: ["earlier"] });
  };
  if (!data?.length) return null;
  return (
    <div className="notices">
      {data.map(({ pending, is }) => (
        <div key={pending.paymentId} className={is === "paid" ? "banner" : "banner banner-warning"} role="status">
          <span>
            {is === "paid"
              ? `Your earlier ${pending.what} went through.`
              : is === "dead"
                ? `Your earlier ${pending.what} didn't go through. Your money hasn't moved.`
                : is === "open"
                  ? `Checking your earlier ${pending.what}. It may still go through.`
                  : `We can't check your earlier ${pending.what} right now. Don't send it again yet.`}
          </span>
          {is === "paid" || is === "dead" ? <Button onClick={() => dismiss(pending)}>OK</Button> : null}
        </div>
      ))}
    </div>
  );
}
