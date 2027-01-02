"use client";

import { PouchApiError } from "@app/shared";
import { useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useId, useState } from "react";
import type { KeyState } from "../lib/chain";
import { useAccount, useKeys, useLive } from "../lib/queries";
import { recoveryHashOf } from "../lib/recoveryKey";
import { maybeSent, prepareRecoveryKey, replaceRecoveryKey } from "../lib/relay";
import { newRecovery, parseRecoveryKit, type Recovery, type StoredAccount, unlock, VaultError } from "../lib/vault";
import { when } from "./ActivityList";
import { Button } from "./Button";
import { ErrorNote } from "./ErrorNote";
import { Field } from "./Field";
import { NoAccount, NotLive } from "./Gate";
import { Page } from "./Page";
import { KeyValues, PasskeySheet } from "./PasskeySheet";
import { Address } from "./Recipient";
import { RecoveryCode } from "./RecoveryCode";

/** What the account itself says is wrong, if anything. Shown on Home and on Security. */
export function keyAlert(account: StoredAccount, keys: KeyState | null | undefined): "replaced" | "recovering" | null {
  if (!keys) return null;
  if (keys.signerHash !== account.signerHash) return "replaced";
  return keys.recoveryReadyAt > 0n ? "recovering" : null;
}

export function SecurityAlert({ account }: { account: StoredAccount }) {
  const keys = useKeys(account.address);
  const alert = keyAlert(account, keys.data);
  if (!alert) return null;
  return (
    <div className="banner banner-danger" role="alert">
      <span>
        {alert === "replaced"
          ? "This browser's key no longer opens your account, because the key was replaced."
          : `Someone is replacing your key, and can finish ${when(keys.data?.recoveryReadyAt ?? 0n)}. If it isn't you, stop it now.`}
      </span>
      <Link className="btn" href={alert === "replaced" ? "/onboarding/recovery" : "/settings/security"}>
        {alert === "replaced" ? "Recover" : "Stop it"}
      </Link>
    </div>
  );
}

export function SecurityScreen() {
  const account = useAccount();
  const live = useLive();
  return (
    <Page path="/settings/security">
      {account === null ? <NoAccount /> : null}
      {account && !live.data ? <NotLive checking={live.isPending} failed={!!live.error} /> : null}
      {account && live.data ? <Security account={account} /> : null}
    </Page>
  );
}

function Security({ account }: { account: StoredAccount }) {
  const queries = useQueryClient();
  const keys = useKeys(account.address);
  const [fresh, setFresh] = useState<Recovery>();
  const [making, setMaking] = useState(false);
  const [kept, setKept] = useState(false);
  const [at, setAt] = useState<{ nonce: bigint; deadline: bigint }>();
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  const [done, setDone] = useState(false);

  const run = async (work: () => Promise<void>) => {
    setBusy(true);
    setError(undefined);
    try {
      await work();
    } catch (e) {
      // Either code may be the one that works now, so the advice to keep both goes first.
      const known = e instanceof VaultError || (e instanceof PouchApiError && !maybeSent(e));
      setError(known ? e.message : "We couldn't confirm that. Keep both codes until this page shows the change.");
    }
    setBusy(false);
  };
  const confirm = () =>
    run(async () => {
      if (!fresh || !at) return;
      const key = await unlock(account, password);
      let ok: boolean;
      try {
        ok = await replaceRecoveryKey(account, key, fresh.hash, at);
      } finally {
        key.secretKey.fill(0);
      }
      setPassword("");
      setAt(undefined);
      void queries.invalidateQueries({ queryKey: ["keys"] });
      if (ok) {
        setFresh(undefined);
        setKept(false);
        setDone(true);
      } else setError("X Layer refused this. Your old recovery code still works.");
    });

  if (fresh) {
    return (
      <>
        <h2 className="h2">Save your new recovery code</h2>
        <p className="muted">
          Your old code stops working once you confirm. Pouch doesn't have a copy and can't show this again.
        </p>
        <RecoveryCode recovery={fresh} account={account} kept={kept} onKept={setKept} />
        {error && !at ? <ErrorNote text={error} /> : null}
        <Button
          variant="primary"
          size="lg"
          block
          disabled={!kept}
          busy={busy && !at}
          onClick={() => run(async () => setAt(await prepareRecoveryKey(account.address)))}
        >
          Use this code
        </Button>
        <Button variant="ghost" block disabled={busy} onClick={() => setFresh(undefined)}>
          Keep my old code
        </Button>
        <PasskeySheet
          open={!!at}
          title="Replace recovery code"
          rows={[
            { label: "Account", value: <Address address={account.address} short /> },
            { label: "Old code", value: "Stops working" },
            { label: "Recovery under way", value: keyAlert(account, keys.data) === "recovering" ? "Stopped" : "None" },
            { label: "Fee", value: "Paid by Pouch" },
          ]}
          busy={busy}
          confirmLabel="Replace it"
          passkey={account.method === "passkey"}
          onConfirm={confirm}
          onClose={() => {
            if (!busy) setAt(undefined);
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
      </>
    );
  }

  const alert = keyAlert(account, keys.data);
  return (
    <>
      {alert === "recovering" ? (
        <div className="banner banner-danger" role="alert">
          <span>
            Someone with your recovery code is replacing your key. They can finish{" "}
            {when(keys.data?.recoveryReadyAt ?? 0n)}. Getting a new code stops them and makes the old code useless.
          </span>
        </div>
      ) : null}
      {alert === "replaced" ? <SecurityAlert account={account} /> : null}
      {done ? (
        <div className="banner" role="status">
          <span>Done. Only your new recovery code works now.</span>
        </div>
      ) : null}
      {account.method === "password" ? (
        <div className="banner banner-warning">
          <span>
            Your key is only in this browser, so clearing its data removes it. Your recovery code is then the only way
            back. If you didn't keep it, replace it now.
          </span>
        </div>
      ) : null}
      {keys.error ? <ErrorNote text="We can't check your keys on X Layer right now." /> : null}
      <section className="card card-pad">
        <KeyValues
          rows={[
            { label: "Payments need", value: "Your quantum-safe key (ML-DSA-65)" },
            { label: "Unlocked by", value: account.method === "passkey" ? "Your passkey" : "Your password, here only" },
            { label: "Lost key", value: "Recovery code (SLH-DSA), 3-day wait" },
          ]}
        />
      </section>
      {alert === "replaced" ? null : (
        <Button
          variant={alert === "recovering" ? "danger" : "secondary"}
          size="lg"
          block
          busy={making}
          disabled={!keys.isSuccess}
          onClick={() => {
            setDone(false);
            setMaking(true);
            void newRecovery().then((r) => {
              setFresh(r);
              setMaking(false);
            });
          }}
        >
          {alert === "recovering" ? "Stop it and get a new code" : "Replace recovery code"}
        </Button>
      )}
      <PracticeCheck recoveryHash={keys.data?.recoveryHash ?? account.recoveryHash} />
      <Link className="btn btn-ghost btn-block" href="/onboarding/recovery">
        I lost my passkey or password
      </Link>
    </>
  );
}

/** Whether what was saved holds this account's recovery code, or undefined while it isn't a whole code yet. */
export async function codeWorks(saved: string, recoveryHash: string): Promise<boolean | undefined> {
  const { seed } = parseRecoveryKit(saved);
  if (!seed) return undefined;
  const works = (await recoveryHashOf(seed)) === recoveryHash;
  seed.fill(0);
  return works;
}

/** Proves that the saved code is the right one, before it is ever needed. Nothing is signed or sent. */
function PracticeCheck({ recoveryHash }: { recoveryHash: string }) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const [saved, setSaved] = useState("");
  const [works, setWorks] = useState<boolean>();
  const [checking, setChecking] = useState(false);
  if (!open) {
    return (
      <Button block onClick={() => setOpen(true)}>
        Check that my recovery code works
      </Button>
    );
  }
  const whole = !!parseRecoveryKit(saved).seed;
  return (
    <section className="card card-pad stack-panels">
      <div className="field">
        <label htmlFor={id}>Your saved recovery code</label>
        <div className="input input-area">
          <textarea
            id={id}
            rows={4}
            autoComplete="off"
            spellCheck={false}
            value={saved}
            onChange={(e) => {
              setSaved(e.target.value);
              setWorks(undefined);
            }}
          />
        </div>
        <p className="hint">This stays in this browser. Nothing is sent, and your code stays the same.</p>
      </div>
      {works === false ? (
        <ErrorNote text="That code doesn't open this account. Look for a newer one, or replace it." />
      ) : null}
      {works ? (
        <div className="banner" role="status">
          <span>Your code works. Put it back somewhere private.</span>
        </div>
      ) : null}
      <Button
        block
        busy={checking}
        disabled={!whole && !checking}
        onClick={() => {
          setChecking(true);
          void codeWorks(saved, recoveryHash).then((ok) => {
            setWorks(ok);
            setChecking(false);
          });
          setSaved("");
        }}
      >
        Check
      </Button>
    </section>
  );
}
