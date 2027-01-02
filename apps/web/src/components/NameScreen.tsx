"use client";

/** A Pouch name: what people can type instead of this account's address (product.md §5.3). */

import { MAX_POUCH_NAME, nameFrom, nameProblem, PouchApiError } from "@app/shared";
import { useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useState } from "react";
import { saveOwnName } from "../lib/names";
import { useAccount, useKeys, useLive, useOwnName } from "../lib/queries";
import type { StoredAccount } from "../lib/vault";
import { Button } from "./Button";
import { CopyButton } from "./CopyButton";
import { ErrorNote } from "./ErrorNote";
import { Field } from "./Field";
import { NoAccount, NotLive } from "./Gate";
import { KeySheet } from "./KeySheet";
import { Page } from "./Page";
import { Address, Avatar } from "./Recipient";
import { Wait } from "./Status";

export function NameScreen() {
  const account = useAccount();
  const live = useLive();
  return (
    <Page path="/settings/profile">
      {account === null ? <NoAccount /> : null}
      {account && !live.data ? <NotLive checking={live.isPending} failed={!!live.error} /> : null}
      {account && live.data ? <Loaded account={account} /> : null}
    </Page>
  );
}

function Loaded({ account }: { account: StoredAccount }) {
  const queries = useQueryClient();
  const keys = useKeys(account.address);
  const own = useOwnName(account.address);
  const [text, setText] = useState("");
  /** What is being signed: a name, or "" to give it up. */
  const [asking, setAsking] = useState("");
  const [open, setOpen] = useState(false);
  const ask = (name: string) => {
    setAsking(name);
    setOpen(true);
  };
  if (own.isPending || keys.isPending) return <Wait text="Loading your name" />;
  const failed = own.error ?? keys.error;
  if (failed) {
    return (
      <>
        <ErrorNote text={failed instanceof PouchApiError ? failed.message : "Your name couldn't be loaded."} />
        <Button
          block
          onClick={() => {
            void own.refetch();
            void keys.refetch();
          }}
        >
          Try again
        </Button>
      </>
    );
  }
  if (!keys.data) {
    return (
      <section className="empty">
        <p>You can choose a name after your first payment. That payment creates your account on X Layer.</p>
        <Link className="btn btn-primary btn-lg" href="/pay">
          Pay someone
        </Link>
      </section>
    );
  }
  const now = own.data;
  const name = nameFrom(text);
  const problem = text.trim().replace(/^@/, "").length >= 3 || text.includes(" ") ? nameProblem(text) : undefined;
  return (
    <>
      {now ? (
        <section className="card card-pad stack-panels" aria-label="Your name">
          <div className="whoami">
            <Avatar name={now.name} size="lg" />
            <span>
              <b>@{now.name}</b> <Address address={account.address} short />
            </span>
          </div>
          {now.stale ? (
            <>
              <ErrorNote text="Your key has changed since you chose this name, so nobody can pay it. Confirm it again." />
              <Button variant="primary" size="lg" block onClick={() => ask(now.name)}>
                Confirm @{now.name}
              </Button>
            </>
          ) : (
            <CopyButton text={`@${now.name}`} label="Copy name" />
          )}
          <Button variant="ghost" block onClick={() => ask("")}>
            Give up this name
          </Button>
        </section>
      ) : (
        <p>People can pay your name instead of copying your address.</p>
      )}
      <form
        className="stack-panels"
        onSubmit={(e) => {
          e.preventDefault();
          if (name && !problem && name !== now?.name) ask(name);
        }}
      >
        <Field
          label={now ? "Change your name" : "Your name"}
          placeholder="@ada"
          value={text}
          maxLength={MAX_POUCH_NAME + 1}
          autoComplete="off"
          autoCapitalize="none"
          spellCheck={false}
          onChange={(e) => setText(e.target.value)}
          error={problem}
          hint={
            now
              ? "Your old name stops working at once. Nobody else can have it for 30 days."
              : "Anyone who knows it can see your address, and what your address holds."
          }
        />
        <Button type="submit" variant="primary" size="lg" block disabled={!name || !!problem || name === now?.name}>
          Continue
        </Button>
      </form>
      <KeySheet
        account={account}
        open={open}
        title={asking ? `Use @${asking}?` : `Give up @${now?.name ?? ""}?`}
        rows={[
          { label: asking ? "Name" : "Giving up", value: `@${asking || now?.name || ""}` },
          { label: asking ? "Pays" : "Account", value: <Address address={account.address} /> },
        ]}
        confirmLabel={asking ? "Sign name" : "Give up name"}
        work={async (key) => {
          await saveOwnName(account, asking, key);
          setText("");
          await queries.invalidateQueries({ queryKey: ["own-name"] });
        }}
        onClose={() => setOpen(false)}
      />
    </>
  );
}
