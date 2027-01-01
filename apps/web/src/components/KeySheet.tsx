"use client";

import { PouchApiError, type PqKey } from "@app/shared";
import { useState } from "react";
import { type StoredAccount, unlock, VaultError } from "../lib/vault";
import { Field } from "./Field";
import { type KeyValue, PasskeySheet } from "./PasskeySheet";
import { ErrorNote } from "./WelcomeScreen";

/** Asks for the account's key, hands it to `work`, and wipes it. Closes when the work is done. */
export function KeySheet({
  account,
  open,
  title,
  rows,
  confirmLabel,
  work,
  onClose,
}: {
  account: StoredAccount;
  open: boolean;
  title: string;
  rows: readonly KeyValue[];
  confirmLabel: string;
  work: (key: PqKey) => Promise<void>;
  onClose: () => void;
}) {
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  const close = () => {
    setPassword("");
    setError(undefined);
    onClose();
  };
  const confirm = async () => {
    setBusy(true);
    setError(undefined);
    try {
      const key = await unlock(account, password);
      try {
        await work(key);
      } finally {
        key.secretKey.fill(0);
      }
      close();
    } catch (e) {
      const known = e instanceof PouchApiError || e instanceof VaultError;
      setError(known ? e.message : "Something went wrong. Nothing was changed.");
    }
    setBusy(false);
  };
  return (
    <PasskeySheet
      open={open}
      title={title}
      rows={rows}
      busy={busy}
      confirmLabel={account.method === "passkey" ? "Sign with passkey" : confirmLabel}
      onConfirm={() => void confirm()}
      onClose={() => {
        if (!busy) close();
      }}
    >
      {account.method === "password" ? (
        <Field
          label="Password"
          type="password"
          autoComplete="current-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />
      ) : null}
      {error ? <ErrorNote text={error} /> : null}
    </PasskeySheet>
  );
}
