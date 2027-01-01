import { iconCoins, iconGlobe, iconWallet } from "../icons/generated";
import { Door } from "./Door";
import { OkxMark } from "./Logo";

/** The ways stocks get into a new account (product.md §5.3). */
export function StockDoors() {
  return (
    <nav className="card" aria-label="Ways to add your stocks">
      <Door href="/bring" mark={<OkxMark />} title="In OKX Wallet" detail="Connect once and pick" />
      <Door href="/add-money" icon={iconWallet} title="In another wallet" detail="Send to your address" />
      <Door href="/add-money#exchange" icon={iconGlobe} title="On an exchange" detail="Withdraw to your address" />
      <Door href="/add-money" icon={iconCoins} title="I don't have any yet" detail="Start with dollars" />
    </nav>
  );
}
