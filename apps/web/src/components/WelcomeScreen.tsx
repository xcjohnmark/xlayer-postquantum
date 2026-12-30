"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { iconPasskey } from "../icons/generated";
import {
  createWithPasskey,
  createWithPassword,
  loadAccount,
  newRecovery,
  openWithPasskey,
  type Recovery,
  recoveryFile,
  type StoredAccount,
  saveAccount,
  VaultError,
} from "../lib/vault";
import { Button } from "./Button";
import { CopyButton } from "./CopyButton";
import { Field } from "./Field";
import { Address } from "./Recipient";

const MIN_PASSWORD = 12;

/**
 * Creates the account: a quantum-safe everyday key behind a passkey (or a password), then the recovery code. The account
 * is saved only after the person says they have kept the code, so nobody ends up with money and no way back.
 */
export function WelcomeScreen() {
  const router = useRouter();
  const [recovery, setRecovery] = useState<Recovery>();
  const [made, setMade] = useState<StoredAccount>();
  const [usePassword, setUsePassword] = useState(false);
  const [password, setPassword] = useState("");
  const [kept, setKept] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();

  useEffect(() => {
    // One account per browser: making another would hide the first.
    if (loadAccount()) {
      router.replace("/home");
      return;
    }
    // Made after the first paint, before any press: a passkey prompt must follow its press at once.
    const t = setTimeout(() => setRecovery(newRecovery()), 50);
    return () => clearTimeout(t);
  }, [router]);

  const run = async (work: () => Promise<void>) => {
    setBusy(true);
    setError(undefined);
    try {
      await work();
    } catch (e) {
      setError(e instanceof VaultError ? e.message : "Something went wrong. Nothing was created.");
      if (e instanceof VaultError && e.code === "PASSKEY_UNSUPPORTED") setUsePassword(true);
    }
    setBusy(false);
  };
  const finish = (account: StoredAccount) => {
    saveAccount(account);
    router.replace("/home");
  };

  if (made && recovery) {
    return (
      <div className="flow stack-panels">
        <h1 className="title">Keep your recovery code</h1>
        <p className="muted">
          If you lose your passkey or password, this code can replace your key after a 3-day wait. Pouch doesn't have a
          copy and can't show it again.
        </p>
        <section className="card card-pad stack-panels">
          <p className="addr recovery-code">{recovery.code}</p>
          <p className="muted">
            Account: <Address address={made.address} />
          </p>
        </section>
        <CopyButton text={recoveryFile(made.address, recovery.code)} label="Copy code and account" />
        <label className="check-line">
          <input type="checkbox" checked={kept} onChange={(e) => setKept(e.target.checked)} />
          <span>I've saved both somewhere private</span>
        </label>
        {error ? <ErrorNote text={error} /> : null}
        <Button
          variant="primary"
          size="lg"
          block
          disabled={!kept}
          busy={busy}
          onClick={() => run(async () => finish(made))}
        >
          Open Pouch
        </Button>
      </div>
    );
  }

  const weak = password.length < MIN_PASSWORD;
  return (
    <div className="flow stack-panels">
      <h1 className="title">Money only your quantum-safe key can move</h1>
      <p className="muted">
        Your account lives on X Layer. Every payment needs a post-quantum signature that X Layer checks itself, so a
        quantum computer that breaks today's wallets still can't spend from it.
      </p>
      {usePassword ? (
        <form
          className="stack-panels"
          onSubmit={(e) => {
            e.preventDefault();
            if (recovery && !weak) void run(async () => setMade(await createWithPassword(recovery.hash, password)));
          }}
        >
          <Field
            label="Choose a password"
            type="password"
            autoComplete="new-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            hint={`At least ${MIN_PASSWORD} characters. It locks your key in this browser only.`}
          />
          <Button type="submit" variant="primary" size="lg" block disabled={!recovery || weak} busy={busy}>
            Create account
          </Button>
        </form>
      ) : (
        <Button
          variant="primary"
          size="lg"
          block
          icon={iconPasskey}
          disabled={!recovery}
          busy={busy}
          onClick={() => recovery && run(async () => setMade(await createWithPasskey(recovery.hash)))}
        >
          Create account with a passkey
        </Button>
      )}
      {error ? <ErrorNote text={error} /> : null}
      <Button block onClick={() => setUsePassword(!usePassword)}>
        {usePassword ? "Use a passkey instead" : "Use a password instead"}
      </Button>
      <Button variant="ghost" block disabled={busy} onClick={() => run(async () => finish(await openWithPasskey()))}>
        I already have a Pouch passkey
      </Button>
    </div>
  );
}

export function ErrorNote({ text }: { text: string }) {
  return (
    <div className="banner banner-danger" role="alert">
      <span>{text}</span>
    </div>
  );
}
