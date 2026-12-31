/** Pouch's real numbers (plan H.3.2), from scripts/checks/numbers.mjs. Every one can be checked on X Layer. */

import { formatUsd } from "@app/shared";
import Link from "next/link";
import { KeyValues } from "./PasskeySheet";
import { Address } from "./Recipient";

export interface NumbersData {
  /** Unix seconds. 0 until the first count. */
  asOf: number;
  block: string;
  relayer: string;
  payments: { tx: string; time: number; account: string; kind: string; usdcRaw: string; team: boolean }[];
}

/** The team's own payments are left out of every total, and counted on a line of their own. */
export function totals(data: NumbersData) {
  const others = data.payments.filter((p) => !p.team);
  return {
    accounts: new Set(others.map((p) => p.account)).size,
    actions: others.length,
    paid: others.filter((p) => p.kind === "paid").length,
    usdcRaw: others.reduce((n, p) => n + BigInt(p.usdcRaw), 0n),
    team: data.payments.length - others.length,
  };
}

const when = (seconds: number) =>
  new Date(seconds * 1_000).toLocaleString("en-GB", {
    day: "numeric",
    month: "long",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "UTC",
  });

export function Numbers({ data }: { data: NumbersData }) {
  const t = totals(data);
  return (
    <div className="flow stack-panels">
      <h1 className="title">Pouch in numbers</h1>
      {data.asOf ? (
        <>
          <p className="muted">
            Read from X Layer at block {data.block}, {when(data.asOf)} UTC. These count what people outside the team
            did.
          </p>
          <section className="card">
            <KeyValues
              rows={[
                { label: "Accounts used", value: t.accounts },
                { label: "Everything they did", value: t.actions },
                { label: "Payments in dollars", value: t.paid },
                { label: "Dollars paid", value: formatUsd(t.usdcRaw) },
                { label: "The team's own, not counted above", value: t.team },
              ]}
            />
          </section>
          <h2 className="h2">Check them yourself</h2>
          <p>Every transaction below was sent by Pouch's delivery wallet and signed by the account's own key.</p>
          <Address address={data.relayer} />
          <ul className="facts">
            {data.payments.map((p) => (
              <li key={p.tx + p.account}>
                <a href={`https://www.oklink.com/xlayer/tx/${p.tx}`} target="_blank" rel="noopener noreferrer">
                  {p.tx.slice(0, 10)}…{p.tx.slice(-6)}
                </a>
                {p.kind === "paid" ? ` ${formatUsd(BigInt(p.usdcRaw))}` : ""}
                {p.team ? " (team)" : ""}
              </li>
            ))}
          </ul>
        </>
      ) : (
        <p>Nobody has paid with Pouch yet: its contract isn't on X Layer. This page fills in once it is.</p>
      )}
      <Link className="btn btn-ghost btn-block" href="/">
        What is Pouch?
      </Link>
    </div>
  );
}
