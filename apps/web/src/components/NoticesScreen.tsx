"use client";

/** Which notices this device gets (product.md §5.6). Security notices have no switch. */

import { PouchApiError } from "@app/shared";
import { useQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { iconNotifications } from "../icons/generated";
import {
  type Choices,
  canNotify,
  choices,
  isApplePhone,
  noticesOffered,
  signIn,
  subscribe,
  turnOff,
  turnOn,
} from "../lib/notices";
import { useAccount } from "../lib/queries";
import { type StoredAccount, unlock, VaultError } from "../lib/vault";
import { Button } from "./Button";
import { Field } from "./Field";
import { PasskeySheet } from "./PasskeySheet";
import { NoAccount } from "./ReceiveScreen";
import { ScreenCap } from "./ScreenCap";
import { ErrorNote } from "./WelcomeScreen";

export function NoticesScreen() {
  const account = useAccount();
  return (
    <>
      <ScreenCap path="/settings/notifications" />
      <div className="content">
        <div className="content-in">
          <div className="flow stack-panels">
            {account === null ? <NoAccount /> : null}
            {account ? <Notices account={account} /> : null}
          </div>
        </div>
      </div>
    </>
  );
}

function Notices({ account }: { account: StoredAccount }) {
  const [on, setOn] = useState<Choices | null>();
  const [able, setAble] = useState(true);
  const [waiting, setWaiting] = useState<{ sub: PushSubscription; want: Choices }>();
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  const offered = useQuery({ queryKey: ["notices"], queryFn: noticesOffered });
  useEffect(() => {
    setAble(canNotify());
    setOn(choices(account.address));
  }, [account.address]);

  const attempt = async (work: () => Promise<void>) => {
    setBusy(true);
    setError(undefined);
    try {
      await work();
    } catch (e) {
      const known = e instanceof PouchApiError || e instanceof VaultError;
      setError(known ? e.message : "That didn't work. Nothing was changed.");
    }
    setBusy(false);
  };
  const save = async (sub: PushSubscription, want: Choices) => {
    await turnOn(account.address, sub, want);
    setOn(want);
    setWaiting(undefined);
  };
  /** A session from an earlier visit is enough. Without one, the person signs in. */
  const ask = (want: Choices) =>
    attempt(async () => {
      const sub = await subscribe(offered.data ?? "");
      try {
        await save(sub, want);
      } catch (e) {
        if (!(e instanceof PouchApiError && e.code === "UNAUTHORIZED")) throw e;
        setWaiting({ sub, want });
      }
    });

  if (on === undefined) return null;
  if (!able) {
    return (
      <p>
        {isApplePhone()
          ? "On an iPhone or iPad, add Pouch to your Home Screen first: tap Share, then Add to Home Screen. Open it from there and come back to this page."
          : "This browser can't show notices. Try Chrome, Edge, Firefox or Safari."}
      </p>
    );
  }
  return (
    <>
      <p>
        If someone starts a recovery of your account, you have 3 days to stop it. A notice tells you within a minute or
        two, even while Pouch is closed.
      </p>
      {on ? (
        <>
          <section className="card card-pad stack-panels">
            <Switch
              label="Money arrives"
              on={on.incoming}
              busy={busy}
              onChange={(incoming) => ask({ ...on, incoming })}
            />
            <Switch
              label="Money is paid or traded"
              on={on.outgoing}
              busy={busy}
              onChange={(outgoing) => ask({ ...on, outgoing })}
            />
            <p className="muted">Notices about recovery and keys are always on.</p>
          </section>
          <Button
            block
            busy={busy}
            onClick={() =>
              attempt(async () => {
                await turnOff();
                setOn(null);
              })
            }
          >
            Turn off on this device
          </Button>
        </>
      ) : offered.data ? (
        <Button
          variant="primary"
          size="lg"
          block
          icon={iconNotifications}
          busy={busy && !waiting}
          onClick={() => ask({ incoming: true, outgoing: true })}
        >
          Turn on notices
        </Button>
      ) : (
        <p className="muted">
          {offered.isPending
            ? "Checking…"
            : "Notices aren't available yet. Until they are, open Pouch now and then: it warns you if a recovery has started."}
        </p>
      )}
      {error && !waiting ? <ErrorNote text={error} /> : null}
      <p className="muted">They never show an amount or a name, because others can see your lock screen.</p>
      <PasskeySheet
        open={!!waiting}
        title="Confirm it's your account"
        rows={[
          { label: "This lets Pouch", value: "Send this device notices about your account" },
          { label: "It can't", value: "Move your money" },
        ]}
        busy={busy}
        confirmLabel={account.method === "passkey" ? "Sign with passkey" : "Sign in"}
        onClose={() => {
          if (!busy) setWaiting(undefined);
        }}
        onConfirm={() =>
          attempt(async () => {
            if (!waiting) return;
            const key = await unlock(account, password);
            try {
              await signIn(account, key);
            } finally {
              key.secretKey.fill(0);
            }
            setPassword("");
            await save(waiting.sub, waiting.want);
          })
        }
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

function Switch(p: { label: string; on: boolean; busy: boolean; onChange: (on: boolean) => void }) {
  return (
    <label className="check-line">
      <input type="checkbox" checked={p.on} disabled={p.busy} onChange={(e) => p.onChange(e.target.checked)} />
      <span>{p.label}</span>
    </label>
  );
}
