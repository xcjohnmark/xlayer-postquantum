"use client";

import { type Recovery, recoveryFile } from "../lib/vault";
import { CopyButton, DownloadButton } from "./CopyButton";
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
  const file = recoveryFile(account, recovery.code);
  const groups = recovery.code.split(/[\s-]+/).filter(Boolean);
  return (
    <>
      <section className="card card-pad" aria-label="Your recovery code">
        <p className="visually-hidden">{recovery.code}</p>
        <ol className="recovery-code" aria-hidden="true">
          {groups.map((g, i) => (
            // biome-ignore lint/suspicious/noArrayIndexKey: two groups can be the same, and the order never changes
            <li key={i}>{g}</li>
          ))}
        </ol>
      </section>
      <div className="pair">
        <DownloadButton text={file} name="pouch-recovery.txt" label="Download" />
        <CopyButton text={file} label="Copy" />
      </div>
      <details className="muted small fold">
        <summary>Your address and key ID are saved with it</summary>
        <p>
          <Address address={account.address} />
        </p>
        <p>
          Key ID: <span className="addr">{account.signerHash}</span>. You need it only if you lose your key before your
          first payment.
        </p>
      </details>
      <label className="check-line">
        <input type="checkbox" checked={kept} onChange={(e) => onKept(e.target.checked)} />
        <span>I've saved it somewhere private</span>
      </label>
    </>
  );
}
