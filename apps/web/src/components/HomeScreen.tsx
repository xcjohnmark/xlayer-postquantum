"use client";

import { homeStocks } from "../lib/chain";
import { useAccount, useAssets } from "../lib/queries";
import { type HomeData, HomeView } from "./HomeView";
import { SecurityAlert } from "./SecurityScreen";
import { maxFromSale, maxSendable, usable } from "./SendScreen";

export function HomeScreen() {
  const account = useAccount();
  const assets = useAssets(account?.address);
  let data: HomeData;
  if (account === null) data = { kind: "signed-out" };
  else if (assets.data) {
    const cash = assets.data.filter((a) => a.kind === "cash").reduce((n, a) => n + a.raw, 0n);
    // What Pay can deliver after fees: each cash balance, and each stock that can be sold.
    const spendable = assets.data
      .filter((a) => usable("/pay", a))
      .reduce((n, a) => n + (a.kind === "cash" ? maxSendable(a.raw) : maxFromSale(a)), 0n);
    data = { kind: "ready", spendableUsdcRaw: spendable, cashUsdcRaw: cash, stocks: homeStocks(assets.data) };
  } else if (assets.error) data = { kind: "error" };
  else data = { kind: "loading" };
  return (
    <HomeView
      data={data}
      onRetry={() => void assets.refetch()}
      notice={account ? <SecurityAlert account={account} /> : null}
    />
  );
}
