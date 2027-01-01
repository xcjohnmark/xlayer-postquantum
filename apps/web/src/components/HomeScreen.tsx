"use client";

import Link from "next/link";
import { useState } from "react";
import { iconBuy, iconCoins, iconRequest, iconWallet } from "../icons/generated";
import { homeStocks } from "../lib/chain";
import type { RangeKey } from "../lib/chartWords";
import { spendableOf, usable } from "../lib/paying";
import { useAccount, useActivity, useAssets, useHistory, useLive, useNameOf } from "../lib/queries";
import { useWide } from "../lib/useMedia";
import { ActivityList } from "./ActivityList";
import { Door } from "./Door";
import { type HomeData, HomeView } from "./HomeView";
import { SecurityAlert } from "./SecurityScreen";
import { PayPanel } from "./SendScreen";
import { Sheet } from "./Sheet";

const NONE: never[] = [];

export function HomeScreen() {
  const account = useAccount();
  const live = useLive();
  const assets = useAssets(account?.address);
  const held = assets.data;
  const holds = !!held?.some((a) => a.raw > 0n);
  const [range, setRange] = useState<RangeKey>("1D");
  const [adding, setAdding] = useState(false);
  const history = useHistory(account?.address, range, undefined, !!account && holds);
  const { feed } = useActivity(live.data ? account?.address : undefined);
  const nameOf = useNameOf();
  const roomy = useWide(900);
  const widest = useWide(1180);
  const items = feed.data?.items ?? NONE;

  let data: HomeData;
  if (account === null) data = { kind: "signed-out" };
  else if (held) {
    const cash = held.filter((a) => a.kind === "cash").reduce((n, a) => n + a.raw, 0n);
    data = { kind: "ready", spendableUsdcRaw: spendableOf(held), cashUsdcRaw: cash, stocks: homeStocks(held) };
  } else if (assets.error) data = { kind: "error" };
  else data = { kind: "loading" };

  const paying = held?.filter((a) => usable("/pay", a));
  return (
    <>
      <HomeView
        data={data}
        line={{ range, onRange: setRange, history: history.data, failed: history.isError, items, nameOf }}
        onRetry={() => void assets.refetch()}
        onAdd={() => setAdding(true)}
        notice={account ? <SecurityAlert account={account} /> : null}
        activity={
          roomy && items.length ? (
            <section className="card" aria-labelledby="h-activity">
              <div className="card-head">
                <h2 id="h-activity" className="day">
                  Activity
                </h2>
                <Link href="/activity">See all</Link>
              </div>
              <ActivityList items={items.slice(0, 4)} nameOf={nameOf} />
            </section>
          ) : null
        }
        side={widest && account && live.data && paying?.length ? <PayPanel account={account} held={paying} /> : null}
      />
      <Sheet open={adding} onClose={() => setAdding(false)} label="Add">
        <div className="sheet-head">
          <h2 className="h2">Add</h2>
        </div>
        <nav aria-label="Ways to add">
          <Door href="/bring" icon={iconWallet} title="Bring your stocks" detail="From a wallet or an exchange" />
          <Door href="/add-money" icon={iconCoins} title="Add dollars" detail="USDC, USDG or USDT0" />
          <Door href="/buy" icon={iconBuy} title="Buy a stock" detail="With the dollars you hold" />
          <Door href="/request" icon={iconRequest} title="Ask for a payment" detail="Share a link or a QR code" />
        </nav>
      </Sheet>
    </>
  );
}
