"use client";

import Link from "next/link";
import {
  iconActivity,
  iconGlobe,
  iconHelp,
  iconInfo,
  iconNext,
  iconNotifications,
  iconPerson,
  iconReceive,
  iconSafe,
  iconShop,
} from "../icons/generated";
import { useAccount } from "../lib/queries";
import { Icon } from "./Icon";
import { SignOut } from "./LeaveScreen";
import { NoAccount } from "./ReceiveScreen";
import { Address } from "./Recipient";
import { ScreenCap } from "./ScreenCap";
import { SecurityAlert } from "./SecurityScreen";

/** Only settings that work are listed; the rest join as they are built. */
const LINKS = [
  { href: "/settings/security", title: "Security", detail: "Your key and recovery code", icon: iconSafe },
  {
    href: "/settings/notifications",
    title: "Notifications",
    detail: "Know when something happens",
    icon: iconNotifications,
  },
  { href: "/receive", title: "Receive", detail: "Your address and QR code", icon: iconReceive },
  { href: "/activity", title: "Activity", detail: "Money in and out", icon: iconActivity },
  { href: "/business", title: "Business", detail: "Take payments in person or on your website", icon: iconShop },
  { href: "/settings/saved", title: "Saved addresses", detail: "Names for the people you pay", icon: iconPerson },
  { href: "/settings/country", title: "Country and disclosures", detail: "What a stock token is", icon: iconGlobe },
  { href: "/settings/about", title: "Quantum-safe", detail: "What it protects, and what it doesn't", icon: iconInfo },
  { href: "/settings/help", title: "Help", detail: "When something goes wrong", icon: iconHelp },
] as const;

export function SettingsScreen() {
  const account = useAccount();
  return (
    <>
      <ScreenCap path="/settings" />
      <div className="content">
        <div className="content-in">
          <div className="flow stack-panels">
            {account === null ? <NoAccount /> : null}
            {account ? (
              <>
                <SecurityAlert account={account} />
                <section className="card card-pad">
                  <Address address={account.address} />
                </section>
                <section className="card">
                  {LINKS.map((l) => (
                    <Link key={l.href} className="row" href={l.href}>
                      <span className="tk">
                        <Icon icon={l.icon} />
                      </span>
                      <span className="row-main">
                        <b>{l.title}</b>
                        <small>{l.detail}</small>
                      </span>
                      <span className="chev">
                        <Icon icon={iconNext} />
                      </span>
                    </Link>
                  ))}
                </section>
                <SignOut account={account} />
                <Link className="btn btn-ghost btn-block" href="/settings/delete">
                  Delete my data
                </Link>
              </>
            ) : null}
          </div>
        </div>
      </div>
    </>
  );
}
