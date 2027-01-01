"use client";

/** Saved addresses (product.md §5.3): names for the people you pay, kept on this device. */

import { checkAddress } from "@app/shared";
import { useEffect, useState } from "react";
import { iconDelete } from "../icons/generated";
import { recipientError } from "../lib/paying";
import { useAccount } from "../lib/queries";
import { forgetPerson, MAX_NAME, type Saved, savedPeople, savePerson } from "../lib/saved";
import { Button } from "./Button";
import { Field } from "./Field";
import { Icon } from "./Icon";
import { Page } from "./Page";
import { Address, Avatar } from "./Recipient";

export function SavedScreen() {
  const account = useAccount();
  const [list, setList] = useState<Saved[]>();
  const [name, setName] = useState("");
  const [to, setTo] = useState("");
  useEffect(() => setList(savedPeople()), []);
  const checked = checkAddress(to);
  const error = recipientError(to, account?.address ?? "");
  return (
    <Page path="/settings/saved">
      {list?.length ? (
        <section className="card" aria-label="Saved people">
          {list.map((s) => (
            <div key={s.address} className="row">
              <Avatar name={s.name} />
              <span className="row-main">
                <b>{s.name}</b>
                <small>
                  <Address address={s.address} short />
                </small>
              </span>
              <button
                type="button"
                className="btn btn-icon"
                aria-label={`Remove ${s.name}`}
                onClick={() => {
                  forgetPerson(s.address);
                  setList(savedPeople());
                }}
              >
                <Icon icon={iconDelete} />
              </button>
            </div>
          ))}
        </section>
      ) : null}
      <form
        className="stack-panels"
        onSubmit={(e) => {
          e.preventDefault();
          if (!checked.ok || error || !name.trim()) return;
          savePerson(checked.address, name);
          setList(savedPeople());
          setName("");
          setTo("");
        }}
      >
        <h2 className="h2">Add someone</h2>
        <Field
          label="Name"
          value={name}
          maxLength={MAX_NAME}
          autoComplete="off"
          onChange={(e) => setName(e.target.value)}
        />
        <Field
          label="Address"
          placeholder="0x…"
          value={to}
          autoComplete="off"
          spellCheck={false}
          onChange={(e) => setTo(e.target.value)}
          error={error}
        />
        <Button type="submit" variant="primary" size="lg" block disabled={!checked.ok || !!error || !name.trim()}>
          Save
        </Button>
      </form>
      <p className="muted">These names stay on this device. Check an address with the person before you save it.</p>
    </Page>
  );
}
