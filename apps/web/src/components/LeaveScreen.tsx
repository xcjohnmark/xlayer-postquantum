"use client";

/** Signing out, and deleting what this browser holds (product.md §5.3). Neither touches the money. */

import { useState } from "react";
import { forgetEverything, signOut } from "../lib/device";
import { turnOff } from "../lib/notices";
import { remembered } from "../lib/pending";
import { useAccount } from "../lib/queries";
import type { StoredAccount } from "../lib/vault";
import { Button } from "./Button";
import { ScreenCap } from "./ScreenCap";
import { Sheet } from "./Sheet";

/** How this person gets back in, in words. */
export const wayBack = (method: StoredAccount["method"]) =>
  method === "passkey"
    ? "Your passkey opens this account again, on any device it syncs to."
    : "Your key is only in this browser. Without your recovery code you could never open this account again.";

// A full load, so nothing about the account stays in memory.
const leave = async () => {
  await turnOff();
  window.location.replace("/");
};

export function SignOut({ account }: { account: StoredAccount }) {
  const [open, setOpen] = useState(false);
  const [sure, setSure] = useState(false);
  return (
    <>
      <Button block onClick={() => setOpen(true)}>
        Sign out of this device
      </Button>
      <Sheet open={open} onClose={() => setOpen(false)} label="Sign out">
        <div className="stack-panels">
          <h2 className="h2">Sign out?</h2>
          <p>Your money stays in your account. {wayBack(account.method)}</p>
          <label className="check-line">
            <input type="checkbox" checked={sure} onChange={(e) => setSure(e.target.checked)} />
            <span>
              {account.method === "passkey"
                ? "I still have my passkey or my recovery code"
                : "I have everything I saved: my code, address and key ID"}
            </span>
          </label>
          <Button
            variant="danger"
            size="lg"
            block
            disabled={!sure}
            onClick={() => {
              signOut();
              void leave();
            }}
          >
            Sign out
          </Button>
          <Button block onClick={() => setOpen(false)}>
            Stay signed in
          </Button>
        </div>
      </Sheet>
    </>
  );
}

export function DeleteScreen() {
  const account = useAccount();
  const [sure, setSure] = useState(false);
  const waiting = account ? remembered(account.address).filter((p) => !p.refused).length : 0;
  return (
    <>
      <ScreenCap path="/settings/delete" />
      <div className="content">
        <div className="content-in">
          <div className="flow stack-panels">
            <p>
              This removes everything Pouch keeps in this browser: your account's key, your country, your settings and
              the payments and requests it is following. Payments already made stay on X Layer, where they're public.
            </p>
            {account ? (
              <div className="banner banner-danger" role="alert">
                <span>{wayBack(account.method)}</span>
              </div>
            ) : null}
            {waiting ? (
              <div className="banner banner-warning" role="alert">
                <span>A payment is still being confirmed. Wait for its result first, so you don't pay twice.</span>
              </div>
            ) : null}
            <label className="check-line">
              <input type="checkbox" checked={sure} onChange={(e) => setSure(e.target.checked)} />
              <span>I can get back into my account, or I have no money in it</span>
            </label>
            <Button
              variant="danger"
              size="lg"
              block
              disabled={!sure || waiting > 0}
              onClick={() => {
                forgetEverything();
                void leave();
              }}
            >
              Delete my data
            </Button>
          </div>
        </div>
      </div>
    </>
  );
}
