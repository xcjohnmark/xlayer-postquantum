"use client";

import Link from "next/link";
import { iconActivity, iconNext, iconReceive, iconSafe } from "../icons/generated";
import { useAccount } from "../lib/queries";
import { Icon } from "./Icon";
import { NoAccount } from "./ReceiveScreen";
import { Address } from "./Recipient";
import { ScreenCap } from "./ScreenCap";
import { SecurityAlert } from "./SecurityScreen";

/** Only settings that work are listed; the rest join as they are built. */
const LINKS = [
  { href: "/settings/security", title: "Security", detail: "Your key and recovery code", icon: iconSafe },
  { href: "/receive", title: "Receive", detail: "Your address and QR code", icon: iconReceive },
  { href: "/activity", title: "Activity", detail: "Money in and out", icon: iconActivity },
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
              </>
            ) : null}
          </div>
        </div>
      </div>
    </>
  );
}
