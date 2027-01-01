"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { iconPasskey } from "../icons/generated";
import { readKeys } from "../lib/chain";
import { loadTerms, takeNext } from "../lib/device";
import {
  createWithPasskey,
  createWithPassword,
  loadAccount,
  newRecovery,
  openWithPasskey,
  type Recovery,
  type StoredAccount,
  saveAccount,
  VaultError,
} from "../lib/vault";
import { Button } from "./Button";
import { CountryStep } from "./CountryScreen";
import { Field } from "./Field";
import { RecoveryCode } from "./RecoveryCode";

export const MIN_PASSWORD = 12;

/**
 * Creates the account: a quantum-safe everyday key behind a passkey (or a password), then the recovery code. The account
 * is saved only after the person says they have kept the code, so nobody ends up with money and no way back.
 */
export function WelcomeScreen() {
  const router = useRouter();
  const [agreed, setAgreed] = useState<boolean>();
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
    setAgreed(!!loadTerms());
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
    const next = takeNext();
    // A request's page is served through a rewrite, so it needs a full load.
    if (next === "/home") router.replace(next);
    else window.location.replace(next);
  };

  const open = async () => {
    const account = await openWithPasskey();
    const keys = await readKeys(account.address);
    if (keys?.pendingSignerHash === account.signerHash) {
      saveAccount(account, "recovering");
      router.replace("/onboarding/recovery");
    } else if (keys ? keys.signerHash !== account.signerHash : account.recovered) {
      throw new VaultError("WRONG_PASSKEY", "That passkey doesn't open this account any more.");
    } else finish(account);
  };

  if (agreed === undefined) return <div aria-busy="true" />;
  if (!agreed) return <CountryStep onDone={() => setAgreed(true)} />;

  if (made && recovery) {
    return (
      <div className="flow stack-panels">
        <h1 className="title">Keep your recovery code</h1>
        <p className="muted">
          If you lose your passkey or password, this code can replace your key after a 3-day wait. Pouch doesn't have a
          copy and can't show it again.
        </p>
        {made.method === "password" ? (
          <div className="banner banner-warning">
            <span>
              Your key is only in this browser. Clearing its data, or losing this device, removes the key. This code is
              then the only way back.
            </span>
          </div>
        ) : null}
        <RecoveryCode recovery={recovery} account={made} kept={kept} onKept={setKept} />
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
        quantum computer that breaks today's wallets still can't spend from it.{" "}
        <Link href="/settings/about">What this covers</Link>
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
      <Button variant="ghost" block disabled={busy} onClick={() => run(open)}>
        I already have a Pouch passkey
      </Button>
      <Link className="btn btn-ghost btn-block" href="/onboarding/recovery">
        I lost my passkey or password
      </Link>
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
