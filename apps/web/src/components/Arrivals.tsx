"use client";

import type { Address as Addr } from "@app/shared";
import { useEffect, useState } from "react";
import type { Asset } from "../lib/chain";
import { useAssets } from "../lib/chainQueries";
import { Mine } from "./Mine";
import { tokenAmount } from "./OrderReview";
import { Wait } from "./Status";

/** Says what arrived while this screen was open, read from the account itself. */
export function Arrivals({ address }: { address: Addr }) {
  const { data } = useAssets(address);
  const [before, setBefore] = useState<readonly Asset[]>();
  useEffect(() => setBefore((b) => b ?? data), [data]);
  const came = (data ?? []).flatMap((a) => {
    const had = before?.find((b) => b.token === a.token)?.raw ?? 0n;
    return before && a.raw > had ? [tokenAmount(a.token, a.raw - had, data ?? [])] : [];
  });
  return came.length ? (
    <div className="keep" role="status">
      <span>Arrived</span>
      <b>
        <Mine>{came.join(", ")}</Mine>
      </b>
    </div>
  ) : (
    <Wait text="Waiting for it to arrive" />
  );
}
