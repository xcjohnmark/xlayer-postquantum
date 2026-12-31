"use client";

import { STOCKS } from "@app/shared";
import Link from "next/link";
import { useEffect, useState } from "react";
import { Cap } from "../../components/Cap";
import { OneStock } from "../../components/HoldingsScreen";
import { Icon } from "../../components/Icon";
import { iconBack } from "../../icons/generated";
import { displayTicker } from "../../lib/display";
import { isAddress, pathParam } from "../../lib/pathParam";

/** `/stocks/{token}`: stocks are identified by address only (R9), and only allowlisted ones have a page. */
export function StockScreen() {
  const [token, setToken] = useState<string | null | undefined>(undefined);
  useEffect(() => {
    const t = pathParam(window.location.pathname, "/stocks/");
    setToken(isAddress(t) ? t.toLowerCase() : null);
  }, []);
  const stock = token ? STOCKS.find((s) => s.token === token) : undefined;
  return (
    <>
      <Cap>
        <div className="top">
          <Link className="btn btn-icon" href="/holdings" aria-label="Back to Holdings">
            <Icon icon={iconBack} />
          </Link>
        </div>
        <h1 className="title cap-title" aria-busy={token === undefined}>
          {token === undefined ? "" : stock ? displayTicker(stock.ticker) : "Stock not found"}
        </h1>
      </Cap>
      {stock ? (
        <div className="content">
          <div className="content-in">
            <div className="flow stack-panels">
              <OneStock token={stock.token} />
            </div>
            <nav className="flow stack-panels" aria-label={`Use your ${displayTicker(stock.ticker)}`}>
              <Link className="btn btn-primary btn-block" href="/pay">
                Pay with it
              </Link>
              <Link className="btn btn-block" href={`/buy?stock=${stock.token}`}>
                Buy more
              </Link>
              <Link className="btn btn-block" href="/swap">
                Swap
              </Link>
              <Link className="btn btn-block" href="/sell">
                Sell
              </Link>
              <Link className="btn btn-block" href="/send">
                Send
              </Link>
            </nav>
          </div>
        </div>
      ) : null}
    </>
  );
}
