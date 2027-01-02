"use client";

import Link from "next/link";
import {
  iconActivity,
  iconGlobe,
  iconHelp,
  iconInfo,
  iconNotifications,
  iconPerson,
  iconReceive,
  iconSafe,
  iconShop,
} from "../icons/generated";
import { useAccount, useOwnName } from "../lib/queries";
import { AppearancePicker } from "./AppearancePicker";
import { Door } from "./Door";
import { NoAccount } from "./Gate";
import { SignOut } from "./LeaveScreen";
import { HideSwitch } from "./Mine";
import { Page } from "./Page";
import { Address, Avatar } from "./Recipient";
import { SecurityAlert } from "./SecurityScreen";

/** Only settings that work are listed; the rest join as they are built. */
const GROUPS = [
  [
    { href: "/settings/security", title: "Security", detail: "Your key and recovery code", icon: iconSafe },
    {
      href: "/settings/notifications",
      title: "Notifications",
      detail: "Know when something happens",
      icon: iconNotifications,
    },
    { href: "/settings/saved", title: "Saved people", detail: "Names for the people you pay", icon: iconPerson },
  ],
  [
    { href: "/settings/profile", title: "Pouch name", detail: "Be paid by name", icon: iconPerson },
    { href: "/receive", title: "Receive", detail: "Your address and QR code", icon: iconReceive },
    { href: "/activity", title: "Activity", detail: "Money in and out", icon: iconActivity },
    { href: "/business", title: "Business", detail: "Take payments in person or on your website", icon: iconShop },
  ],
  [
    { href: "/settings/about", title: "Quantum-safe", detail: "What it protects, and what it doesn't", icon: iconInfo },
    { href: "/settings/country", title: "Country and disclosures", detail: "What a stock token is", icon: iconGlobe },
    { href: "/settings/help", title: "Help", detail: "When something goes wrong", icon: iconHelp },
  ],
] as const;

export function SettingsScreen() {
  const account = useAccount();
  const name = useOwnName(account?.address).data?.name;
  return (
    <Page path="/settings">
      {account === null ? <NoAccount /> : null}
      {account ? (
        <>
          <SecurityAlert account={account} />
          <div className="whoami">
            <Avatar name={name} size="lg" />
            <span>
              {name ? <b>@{name} </b> : null}
              <Address address={account.address} short />
            </span>
          </div>
          {GROUPS.map((links) => (
            <nav key={links[0].href} className="card" aria-label={links[0].title}>
              {links.map((l) => (
                <Door key={l.href} {...l} />
              ))}
            </nav>
          ))}
          <section className="card card-pad stack-panels" aria-labelledby="h-appearance">
            <h2 className="h3" id="h-appearance">
              Appearance
            </h2>
            <AppearancePicker />
            <HideSwitch />
          </section>
          <SignOut account={account} />
          <Link className="btn btn-ghost btn-block" href="/settings/delete">
            Delete my data
          </Link>
        </>
      ) : null}
    </Page>
  );
}
