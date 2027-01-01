"use client";

import {
  type Address as Addr,
  accountAddress,
  checkAddress,
  FACTORY_ADDRESS,
  IMPLEMENTATION_ADDRESS,
  PouchApiError,
} from "@app/shared";
import { useRouter } from "next/navigation";
import { useEffect, useId, useState } from "react";
import type { Hex } from "viem";
import { type KeyState, readKeys } from "../lib/chain";
import { recoveryHashOf } from "../lib/recoveryKey";
import { finishRecovery, startRecovery } from "../lib/relay";
import {
  finishRecovering,
  forgetRecovering,
  loadAccount,
  newKeyFor,
  parseRecoveryKit,
  type StoredAccount,
  saveAccount,
  VaultError,
} from "../lib/vault";
import { when } from "./ActivityList";
import { Button } from "./Button";
import { ErrorNote } from "./ErrorNote";
import { Field } from "./Field";
import { Address } from "./Recipient";
import { SetupStep } from "./SetupStep";
import { Wait } from "./Status";
import { MIN_PASSWORD } from "./WelcomeScreen";

class Problem extends Error {}

interface Found {
  address: Addr;
  recoveryHash: Hex;
  seed: Uint8Array;
  /** The lost key's ID, needed only while the account isn't on X Layer yet. */
  lostSignerHash: Hex | null;
}

/** Checks a saved code against the account before asking the person to do anything else. */
export async function matchKit(
  kit: { seed: Uint8Array | null; address: Addr | null; signerHash: Hex | null },
  keys: Pick<KeyState, "recoveryHash"> | null,
): Promise<Found> {
  if (!kit.seed) throw new Problem("That recovery code isn't complete. It has 24 groups of four letters and numbers.");
  if (!kit.address) throw new Problem("Add your account address too.");
  const recoveryHash = await recoveryHashOf(kit.seed);
  const wrong = "That code doesn't belong to this account. Check both.";
  if (keys) {
    if (keys.recoveryHash !== recoveryHash) throw new Problem(wrong);
    return { address: kit.address, recoveryHash, seed: kit.seed, lostSignerHash: null };
  }
  if (!kit.signerHash) {
    throw new Problem("This account has never made a payment, so we also need the key ID you saved with your code.");
  }
  const made = accountAddress(FACTORY_ADDRESS, IMPLEMENTATION_ADDRESS, kit.signerHash, recoveryHash).toLowerCase();
  if (made !== kit.address) throw new Problem(wrong);
  return { address: kit.address, recoveryHash, seed: kit.seed, lostSignerHash: kit.signerHash };
}

/** Where a recovery started in this browser stands, from the account itself. */
export function progress(next: StoredAccount, keys: KeyState | null): "done" | "ready" | "waiting" | "none" {
  if (keys?.signerHash === next.signerHash) return "done";
  if (!keys || keys.pendingSignerHash !== next.signerHash) return "none";
  return keys.chainTime >= keys.recoveryReadyAt ? "ready" : "waiting";
}

/**
 * Replaces a lost everyday key with the recovery code (product.md §4.2.1). The new key is saved in this browser before
 * anything is sent, so closing the page during the 3-day wait loses nothing.
 */
export function RecoverScreen() {
  const router = useRouter();
  const [next, setNext] = useState<StoredAccount | null>();
  const [keys, setKeys] = useState<KeyState | null>(null);
  const [found, setFound] = useState<Found>();
  const [saved, setSaved] = useState("");
  const [address, setAddress] = useState("");
  const [usePassword, setUsePassword] = useState(false);
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState<string>();
  const [error, setError] = useState<string>();
  const kitId = useId();

  const run = async (label: string, work: () => Promise<void>) => {
    setBusy(label);
    setError(undefined);
    try {
      await work();
    } catch (e) {
      const known = e instanceof Problem || e instanceof VaultError || e instanceof PouchApiError;
      setError(known ? e.message : "X Layer couldn't be reached. Try again in a moment.");
      if (e instanceof VaultError && e.code === "PASSKEY_UNSUPPORTED") setUsePassword(true);
    }
    setBusy(undefined);
  };

  const check = (account: StoredAccount) =>
    run("Checking X Layer", async () => {
      setKeys(await readKeys(account.address));
      setNext(account);
    });

  // biome-ignore lint/correctness/useExhaustiveDependencies: once, when the page opens
  useEffect(() => {
    const waiting = loadAccount("recovering");
    if (waiting) void check(waiting);
    else setNext(null);
  }, []);

  const kit = parseRecoveryKit(saved);
  const typed = checkAddress(address);
  const find = () =>
    run("Checking your code", async () => {
      const at = kit.address ?? (typed.ok ? typed.address : null);
      const current = loadAccount();
      if (current && at && current.address !== at) {
        throw new Problem("This browser already holds a different account. Recover this one in another browser.");
      }
      setFound(await matchKit({ ...kit, address: at }, at ? await readKeys(at) : null));
      setSaved("");
    });

  const begin = () =>
    run("Signing with your recovery code. This takes about 15 seconds", async () => {
      if (!found) return;
      // After a failed attempt, reuse the key already made: the first attempt may still arrive.
      const key =
        next?.address === found.address
          ? next
          : await newKeyFor(found.address, found.recoveryHash, usePassword ? password : undefined);
      saveAccount(key, "recovering");
      setNext(key);
      setPassword("");
      // Let the message above appear before signing holds up the page.
      await new Promise((r) => setTimeout(r, 60));
      const after = await startRecovery(key, found.seed, found.lostSignerHash);
      if (after?.pendingSignerHash !== key.signerHash) throw new Problem("X Layer refused this. Nothing has changed.");
      found.seed.fill(0);
      setKeys(after);
      setFound(undefined);
    });

  const complete = () =>
    run("Finishing", async () => {
      if (!next) return;
      let now = await readKeys(next.address);
      if (progress(next, now) !== "done") now = await finishRecovery(next.address);
      if (now?.signerHash !== next.signerHash) throw new Problem("X Layer refused this. Nothing has changed.");
      finishRecovering(next);
      router.replace("/home");
    });

  const note = (
    <>
      {error ? <ErrorNote text={error} /> : null}
      {busy ? <Wait text={busy} /> : null}
    </>
  );

  if (next === undefined) {
    return (
      <SetupStep
        title="Recover your account"
        foot={
          error ? (
            <Button size="lg" block onClick={() => window.location.reload()}>
              Try again
            </Button>
          ) : null
        }
      >
        {note}
      </SetupStep>
    );
  }

  const state = next && !found ? progress(next, keys) : "none";
  if (next && state !== "none") {
    return (
      <SetupStep
        title={state === "waiting" ? "Your recovery has started" : "Your new key is ready"}
        detail={
          state === "waiting"
            ? `You can finish on ${when(keys?.recoveryReadyAt ?? 0n)}. The wait gives the owner time to stop a recovery they didn't ask for.`
            : "The 3-day wait is over. Finish now to open your account with your new key."
        }
        foot={
          <>
            {note}
            {state === "waiting" ? (
              <Button size="lg" block busy={!!busy} onClick={() => check(next)}>
                Check again
              </Button>
            ) : (
              <Button variant="primary" size="lg" block busy={!!busy} onClick={complete}>
                Finish recovery
              </Button>
            )}
          </>
        }
      >
        <section className="card card-pad stack-panels">
          <Address address={next.address} />
          <p className="muted">
            {next.method === "passkey"
              ? "Your new key is behind the passkey you just made."
              : "Your new key is in this browser only. Come back here to finish, and don't clear its data."}
          </p>
        </section>
      </SetupStep>
    );
  }

  if (found) {
    const made = next?.address === found.address;
    const weak = password.length < MIN_PASSWORD;
    return (
      <SetupStep
        {...(made ? {} : { back: () => setFound(undefined) })}
        title="Choose your new key"
        detail="Your code is right. This new quantum-safe key replaces the lost one after 3 days. Until then your money stays where it is."
        foot={
          <>
            {note}
            <Button
              variant="primary"
              size="lg"
              block
              disabled={usePassword && !made && weak}
              busy={!!busy}
              onClick={begin}
            >
              {made ? "Try again" : usePassword ? "Start recovery" : "Start with a new passkey"}
            </Button>
            {made ? null : (
              <Button variant="ghost" block disabled={!!busy} onClick={() => setUsePassword(!usePassword)}>
                {usePassword ? "Use a passkey instead" : "Use a password instead"}
              </Button>
            )}
          </>
        }
      >
        <section className="card card-pad">
          <Address address={found.address} />
        </section>
        {usePassword && !made ? (
          <Field
            label="Choose a new password"
            type="password"
            autoComplete="new-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            hint={`At least ${MIN_PASSWORD} characters. It locks your key in this browser only.`}
          />
        ) : null}
      </SetupStep>
    );
  }

  return (
    <SetupStep
      back={() => router.push(loadAccount() ? "/settings/security" : "/welcome")}
      title="Recover your account"
      detail="Your recovery code gives your account a new key after a 3-day wait."
      foot={
        <>
          {note}
          <Button
            variant="primary"
            size="lg"
            block
            disabled={!kit.seed || !(kit.address || typed.ok)}
            busy={!!busy}
            onClick={find}
          >
            Continue
          </Button>
        </>
      }
    >
      {next ? (
        <div className="banner banner-warning" role="status">
          <span>The recovery you started here isn't under way. It was stopped, or it never reached X Layer.</span>
          <button
            className="btn"
            type="button"
            onClick={() => {
              forgetRecovering();
              setNext(null);
            }}
          >
            Dismiss
          </button>
        </div>
      ) : null}
      <div className="field">
        <label htmlFor={kitId}>Recovery code</label>
        <div className="input input-area">
          <textarea
            id={kitId}
            rows={5}
            autoComplete="off"
            spellCheck={false}
            value={saved}
            onChange={(e) => setSaved(e.target.value)}
            aria-describedby={`${kitId}-note`}
          />
        </div>
        <p className="hint" id={`${kitId}-note`}>
          Paste everything you saved, or type just the code.
        </p>
      </div>
      {kit.address ? (
        <section className="card card-pad">
          <Address address={kit.address} />
        </section>
      ) : (
        <Field
          label="Account address"
          placeholder="0x…"
          autoComplete="off"
          spellCheck={false}
          value={address}
          onChange={(e) => setAddress(e.target.value)}
          error={address && !typed.ok ? "That isn't an X Layer address." : undefined}
        />
      )}
      <p className="muted small">Pouch will never ask you for this code in a message or a call.</p>
    </SetupStep>
  );
}
