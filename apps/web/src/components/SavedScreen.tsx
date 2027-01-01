"use client";

/** Saved addresses (product.md §5.3): names for the people you pay, kept on this device. */

import { checkAddress } from "@app/shared";
import { useEffect, useState } from "react";
import { useAccount } from "../lib/queries";
import { forgetPerson, MAX_NAME, type Saved, savedPeople, savePerson } from "../lib/saved";
import { Button } from "./Button";
import { Field } from "./Field";
import { Address } from "./Recipient";
import { ScreenCap } from "./ScreenCap";
import { recipientError } from "./SendScreen";

export function SavedScreen() {
  const account = useAccount();
  const [list, setList] = useState<Saved[]>();
  const [name, setName] = useState("");
  const [to, setTo] = useState("");
  useEffect(() => setList(savedPeople()), []);
  const checked = checkAddress(to);
  const error = recipientError(to, account?.address ?? "");
  return (
    <>
      <ScreenCap path="/settings/saved" />
      <div className="content">
        <div className="content-in">
          <div className="flow stack-panels">
            {list?.map((s) => (
              <section key={s.address} className="card card-pad stack-panels">
                <h2 className="h3">{s.name}</h2>
                <Address address={s.address} />
                <Button
                  variant="ghost"
                  block
                  onClick={() => {
                    forgetPerson(s.address);
                    setList(savedPeople());
                  }}
                >
                  Remove {s.name}
                </Button>
              </section>
            ))}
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
            <p className="muted">
              These names stay on this device. Check an address with the person before you save it.
            </p>
          </div>
        </div>
      </div>
    </>
  );
}
