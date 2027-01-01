"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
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
import { ErrorNote } from "./ErrorNote";
import { Field } from "./Field";
import { KeyArt } from "./KeyArt";
import { PouchSymbol } from "./Logo";
import { RecoveryCode } from "./RecoveryCode";
import { SetupStep } from "./SetupStep";
import { StockDoors } from "./StockDoors";

export const MIN_PASSWORD = 12;

/**
 * Creates the account: a quantum-safe everyday key behind a passkey (or a password), then the recovery code. The account
 * is saved only after the person says they have kept the code, so nobody ends up with money and no way back.
 */
export function WelcomeScreen() {
  const router = useRouter();
  const [at, setAt] = useState<"hello" | "country" | "key" | "stocks" | "open">();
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
    setAt("hello");
    // Made before any press: a passkey prompt must follow its press at once.
    let here = true;
    void newRecovery().then((r) => here && setRecovery(r));
    return () => {
      here = false;
    };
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
  const finish = (account: StoredAccount, fresh = false) => {
    saveAccount(account);
    const next = takeNext();
    // Someone who came to pay goes back to paying. Everyone else is asked where their stocks are.
    if (fresh && next === "/home") {
      setMade(undefined);
      setAt("stocks");
      return;
    }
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

  if (at === undefined) return <div aria-busy="true" />;
  const note = error ? <ErrorNote text={error} /> : null;
  const go = (to: typeof at) => {
    setError(undefined);
    setAt(to);
  };

  if (at === "hello") {
    return (
      <div className="setup">
        <div className="welcome-mark">
          <PouchSymbol size={112} />
          <h1 className="title">Your stocks, spendable.</h1>
        </div>
        <div className="stack-panels">
          <Button variant="primary" size="lg" block onClick={() => go(loadTerms() ? "key" : "country")}>
            Create account
          </Button>
          <Button size="lg" block onClick={() => go("open")}>
            Open my account
          </Button>
        </div>
      </div>
    );
  }

  if (at === "open") {
    return (
      <SetupStep
        back={() => go("hello")}
        title="Welcome back"
        detail="Your passkey opens your account on any device it syncs to."
        foot={
          <>
            {note}
            <Button variant="primary" size="lg" block busy={busy} onClick={() => run(open)}>
              Use my passkey
            </Button>
            <Link className="btn btn-ghost btn-block" href="/onboarding/recovery">
              I lost my passkey or password
            </Link>
          </>
        }
      >
        <KeyArt reading={busy} />
      </SetupStep>
    );
  }

  if (at === "country") return <CountryStep onBack={() => go("hello")} onDone={() => go("key")} />;

  if (at === "stocks") {
    return (
      <SetupStep
        step={4}
        title="Where are your stocks?"
        foot={
          <Link className="btn btn-ghost btn-block" href="/home">
            Do this later
          </Link>
        }
      >
        <StockDoors />
      </SetupStep>
    );
  }

  if (made && recovery) {
    return (
      <SetupStep
        step={3}
        title="Save your recovery code"
        detail="It's the way back if you lose your key, after a 3-day wait. Pouch has no copy and can't show it again."
        foot={
          <>
            {note}
            <Button
              variant="primary"
              size="lg"
              block
              disabled={!kept}
              busy={busy}
              onClick={() => run(async () => finish(made, true))}
            >
              Continue
            </Button>
          </>
        }
      >
        {made.method === "password" ? (
          <div className="banner banner-warning">
            <span>
              Your key is only in this browser. Clearing its data, or losing this device, removes the key. This code is
              then the only way back.
            </span>
          </div>
        ) : null}
        <RecoveryCode recovery={recovery} account={made} kept={kept} onKept={setKept} />
      </SetupStep>
    );
  }

  const weak = password.length < MIN_PASSWORD;
  const withPassword = () => {
    if (recovery && !weak) void run(async () => setMade(await createWithPassword(recovery.hash, password)));
  };
  return (
    <SetupStep
      step={2}
      back={() => go("hello")}
      title={usePassword ? "Lock it with a password" : "Lock it with your face or fingerprint"}
      detail={
        <>
          Only you can move your money: every payment needs your quantum-safe key.{" "}
          <Link href="/settings/about">What that covers</Link>
        </>
      }
      foot={
        <>
          {note}
          {usePassword ? (
            <Button variant="primary" size="lg" block disabled={!recovery || weak} busy={busy} onClick={withPassword}>
              Create account
            </Button>
          ) : (
            <Button
              variant="primary"
              size="lg"
              block
              disabled={!recovery}
              busy={busy}
              onClick={() => recovery && run(async () => setMade(await createWithPasskey(recovery.hash)))}
            >
              Create passkey
            </Button>
          )}
          <Button variant="ghost" block disabled={busy} onClick={() => setUsePassword(!usePassword)}>
            {usePassword ? "Use a passkey instead" : "Use a password instead"}
          </Button>
        </>
      }
    >
      {usePassword ? (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            withPassword();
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
        </form>
      ) : (
        <KeyArt reading={busy} />
      )}
    </SetupStep>
  );
}
