/** Answers to what goes wrong most, in the order people meet it (product.md §5.3). */

import { formatUsd, MAX_ORDER_USDC } from "@app/shared";
import Link from "next/link";
import type { ReactNode } from "react";
import { ScreenCap } from "./ScreenCap";

const ANSWERS: { q: string; a: ReactNode }[] = [
  {
    q: "I sent money here and it doesn't show",
    a: "Check in the wallet you sent it from that you chose X Layer, and that the payment has finished. Pouch shows USDC, USDG, USDT0 and the stocks it lists. Anything else is still in your account, but Pouch can't show or move it yet.",
  },
  {
    q: "My payment didn't get an answer",
    a: "Don't pay again yet. Open Activity: if the payment is there, it went through. Pouch keeps following it, and tells you once it is safe to try again.",
  },
  {
    q: "I paid the wrong person",
    a: "Nobody can undo a payment on X Layer, and that includes us. Ask the person to send it back.",
  },
  {
    q: "I lost my passkey or password",
    a: (
      <>
        <Link href="/onboarding/recovery">Use your recovery code</Link>. It gives your account a new key after 3 days.
        Without the code or a synced passkey, nobody can open the account.
      </>
    ),
  },
  {
    q: "It says a recovery has started, and it wasn't me",
    a: (
      <>
        Someone may have your code. Open <Link href="/settings/security">Security</Link> and choose to stop it and get a
        new code. You have 3 days from when it began.
      </>
    ),
  },
  {
    q: "Pouch won't sell or swap my stock",
    a: "That happens when its issuer has paused it, when prices disagree by more than 2%, or when it trades only during US market hours. You can still send the stock itself, unless it's paused.",
  },
  {
    q: "What does Pouch charge?",
    a: "0.5% of each payment, sale, swap or purchase. You see it before you sign. Pouch pays the network fee.",
  },
  {
    q: "How much can I pay?",
    a: `Up to ${formatUsd(MAX_ORDER_USDC)} at a time while Pouch is new.`,
  },
  {
    q: "Someone from Pouch messaged me",
    a: "We never ask for your recovery code or password, and never ask you to send money to fix a problem. Anyone who does is a thief.",
  },
];

export function HelpScreen() {
  return (
    <>
      <ScreenCap path="/settings/help" />
      <div className="content">
        <div className="content-in">
          <div className="flow stack-panels">
            {ANSWERS.map(({ q, a }) => (
              <details key={q} className="card card-pad">
                <summary>{q}</summary>
                <p>{a}</p>
              </details>
            ))}
            <a
              className="btn btn-block"
              href="https://github.com/xcjohnmark/xlayer-postquantum/issues"
              target="_blank"
              rel="noopener noreferrer"
            >
              Report a problem on GitHub
            </a>
            <p className="muted">
              Reports there are public. Leave out your address, and never include your recovery code.
            </p>
          </div>
        </div>
      </div>
    </>
  );
}
