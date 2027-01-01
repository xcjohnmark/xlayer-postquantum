/** The faces of bringing stocks in: what is connected, what was found, and how far each move has got. */

import { formatShares, formatUsd } from "@app/shared";
import { iconCheck, iconLock, iconSafe } from "../icons/generated";
import type { Asset } from "../lib/chain";
import { displayTicker } from "../lib/display";
import { Dots } from "./Button";
import { Icon } from "./Icon";
import { OkxMark, PouchSymbol } from "./Logo";
import { StockTile } from "./StockTile";

export type Found = Pick<Asset, "token" | "ticker" | "raw" | "multiplierWad" | "valueUsdcRaw" | "both">;
export type Mark = "todo" | "ask" | "moving" | "done";

export function ConnectArt() {
  return (
    <>
      <div className="join" aria-hidden="true">
        <OkxMark size="lg" />
        <Dots />
        <span className="disc disc-lg disc-you">
          <PouchSymbol size={34} />
        </span>
      </div>
      <ul className="card vows">
        <li>
          <Icon icon={iconCheck} />
          You confirm every move in OKX Wallet
        </li>
        <li>
          <Icon icon={iconLock} />
          We never ask for a recovery phrase
        </li>
        <li>
          <Icon icon={iconSafe} />
          It disconnects when your stocks arrive
        </li>
      </ul>
    </>
  );
}

const Held = ({ asset }: { asset: Found }) => (
  <span className="row-main">
    <b>{displayTicker(asset.ticker)}</b>
    <small>
      {formatShares(asset.raw, asset.multiplierWad)} shares{asset.both ? ", wrapped" : ""}
    </small>
  </span>
);

export function StockPicks<T extends Found>({
  found,
  off,
  onFlip,
}: {
  found: readonly T[];
  /** The tokens left behind. */
  off: ReadonlySet<string>;
  onFlip: (a: T) => void;
}) {
  return (
    <div className="card">
      {found.map((a) => (
        <label key={a.token} className="row">
          <StockTile token={a.token} />
          <Held asset={a} />
          <span className="row-end">{a.valueUsdcRaw === null ? "" : formatUsd(a.valueUsdcRaw)}</span>
          <input
            type="checkbox"
            checked={!off.has(a.token)}
            onChange={() => onFlip(a)}
            aria-label={`Move ${displayTicker(a.ticker)}`}
          />
        </label>
      ))}
    </div>
  );
}

export function StockMoves({ list, marks }: { list: readonly Found[]; marks: readonly Mark[] }) {
  return (
    <div className="card">
      {list.map((a, n) => (
        <div key={a.token} className="row">
          <StockTile token={a.token} />
          <Held asset={a} />
          <span className="move-mark" data-state={marks[n]}>
            {marks[n] === "done" ? <Icon icon={iconCheck} /> : marks[n] === "todo" ? null : <Dots />}
          </span>
        </div>
      ))}
    </div>
  );
}
