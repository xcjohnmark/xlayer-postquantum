"use client";

import { type Recovery, recoveryFile } from "../lib/vault";
import { CopyButton } from "./CopyButton";
import { Address } from "./Recipient";

/** The recovery code, shown once, with everything else recovery needs. The parent decides what the tick allows. */
export function RecoveryCode({
  recovery,
  account,
  kept,
  onKept,
}: {
  recovery: Recovery;
  account: { address: string; signerHash: string };
  kept: boolean;
  onKept: (kept: boolean) => void;
}) {
  return (
    <>
      <section className="card card-pad stack-panels">
        <p className="addr recovery-code">{recovery.code}</p>
        <p className="muted">
          Account: <Address address={account.address} />
        </p>
        <p className="muted">
          Key ID: <span className="addr">{account.signerHash}</span>
        </p>
      </section>
      <CopyButton text={recoveryFile(account, recovery.code)} label="Copy all three" />
      <p className="muted">You need the key ID only if you lose your key before your first payment.</p>
      <label className="check-line">
        <input type="checkbox" checked={kept} onChange={(e) => onKept(e.target.checked)} />
        <span>I've saved these somewhere private</span>
      </label>
    </>
  );
}
