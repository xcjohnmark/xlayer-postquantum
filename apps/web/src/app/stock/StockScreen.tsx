"use client";

import { STOCKS, type StockConfig } from "@app/shared";
import Link from "next/link";
import { useEffect, useState } from "react";
import { FormsNote } from "../../components/HoldingsScreen";
import { Page } from "../../components/Page";
import { StockView } from "../../components/StockView";
import { homeStocks } from "../../lib/chain";
import type { RangeKey } from "../../lib/chartWords";
import { isAddress, pathParam } from "../../lib/pathParam";
import { useAccount, useActivity, useAssets, useHistory, useLive, useNameOf } from "../../lib/queries";

const NONE: never[] = [];

/** `/stocks/{token}`: stocks are identified by address only (R9), and only allowlisted ones have a page. */
export function StockScreen() {
  const [token, setToken] = useState<string | null | undefined>(undefined);
  useEffect(() => {
    const t = pathParam(window.location.pathname, "/stocks/");
    setToken(isAddress(t) ? t.toLowerCase() : null);
  }, []);
  const stock = token ? STOCKS.find((s) => s.token === token) : undefined;
  if (stock) return <StockPage stock={stock} />;
  return (
    <Page path="/stock" title={token === undefined ? "" : "Stock not found"}>
      {token === null || (token && !stock) ? (
        <section className="empty">
          <p>Pouch doesn't list a stock at this address.</p>
          <Link className="btn btn-primary btn-lg" href="/holdings">
            See all stocks
          </Link>
        </section>
      ) : null}
    </Page>
  );
}

function StockPage({ stock }: { stock: StockConfig }) {
  const account = useAccount();
  const live = useLive();
  const assets = useAssets(account?.address);
  const [range, setRange] = useState<RangeKey>("1W");
  const start = range === "All" ? stock.poolBlock : undefined;
  const history = useHistory(account?.address, range, start, account !== undefined);
  const { feed } = useActivity(live.data ? account?.address : undefined);
  const nameOf = useNameOf();
  const forms = (assets.data ?? []).filter((a) => a.stock === stock.token && a.raw > 0n);
  return (
    <StockView
      stock={stock}
      history={history.data}
      failed={history.isError}
      priceNow={assets.data?.find((a) => a.stock === stock.token)?.shareE8 ?? null}
      priceFailed={assets.isError}
      range={range}
      onRange={setRange}
      yours={homeStocks(assets.data ?? []).find((s) => s.token === stock.token)}
      payFrom={forms[0]?.token}
      items={feed.data?.items ?? NONE}
      nameOf={nameOf}
      note={<FormsNote held={forms} />}
    />
  );
}
