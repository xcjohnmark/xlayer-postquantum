"use client";

/** Country, age and what a stock token is (product.md §5.3, §10.4). Asked once, before an account is made. */

import { NOT_OFFERED, RESTRICTED_COUNTRIES } from "@app/shared";
import { useEffect, useId, useState } from "react";
import { countries, loadTerms, saveTerms, type Terms } from "../lib/device";
import { Button } from "./Button";
import { Page } from "./Page";
import { SetupStep } from "./SetupStep";
import { Sheet } from "./Sheet";

/** The facts behind the tick. Shown again in Settings. */
export function StockFacts() {
  return (
    <ul className="facts">
      <li>A stock here is a token that tracks a share's price. It isn't the share, and it gives you no vote.</li>
      <li>Backed Assets (JE) Limited issues these tokens. It can pause one, or block an address from using it.</li>
      <li>Prices go up and down, and trades made while the US market is closed can cost more.</li>
      <li>Nobody can undo a payment, and nobody at Pouch can open your account for you.</li>
      <li>Pouch is new. Its contracts haven't been checked by an outside auditor, so start with small amounts.</li>
    </ul>
  );
}

function CountrySelect({ value, onChange }: { value: string; onChange: (code: string) => void }) {
  const id = useId();
  return (
    <div className="field">
      <label htmlFor={id}>Country</label>
      <div className="input">
        <select id={id} autoComplete="country" value={value} onChange={(e) => onChange(e.target.value)}>
          <option value="">Choose a country</option>
          {countries().map((c) => (
            <option key={c.code} value={c.code}>
              {c.name}
            </option>
          ))}
        </select>
      </div>
    </div>
  );
}

export const notOffered = (country: string) => RESTRICTED_COUNTRIES.has(country);

function NotHere() {
  return (
    <div className="banner banner-warning" role="alert">
      <span>{NOT_OFFERED}</span>
    </div>
  );
}

export function CountryStep({ onBack, onDone }: { onBack: () => void; onDone: () => void }) {
  const [country, setCountry] = useState("");
  const [agreed, setAgreed] = useState(false);
  const [reading, setReading] = useState(false);
  const id = useId();
  const blocked = notOffered(country);
  return (
    <SetupStep
      step={1}
      back={onBack}
      title="Where do you live?"
      detail="Your answer stays in this browser."
      foot={
        <Button
          variant="primary"
          size="lg"
          block
          disabled={!country || blocked || !agreed}
          onClick={() => {
            saveTerms(country);
            onDone();
          }}
        >
          Continue
        </Button>
      }
    >
      <CountrySelect value={country} onChange={setCountry} />
      {blocked ? (
        <NotHere />
      ) : (
        <div className="check-line">
          <input id={id} type="checkbox" checked={agreed} onChange={(e) => setAgreed(e.target.checked)} />
          <span>
            <label htmlFor={id}>I'm 18 or older, I'm not a US person, and I've read</label>{" "}
            <button type="button" className="text-link" onClick={() => setReading(true)}>
              what a stock token is
            </button>
          </span>
        </div>
      )}
      <Sheet open={reading} onClose={() => setReading(false)} label="What a stock token is">
        <div className="sheet-head">
          <h2 className="h2">What a stock token is</h2>
        </div>
        <StockFacts />
        <div className="sheet-actions">
          <Button
            variant="primary"
            size="lg"
            block
            onClick={() => {
              setAgreed(true);
              setReading(false);
            }}
          >
            I understand
          </Button>
        </div>
      </Sheet>
    </SetupStep>
  );
}

export function CountrySettings() {
  const [terms, setTerms] = useState<Terms | null>();
  useEffect(() => setTerms(loadTerms()), []);
  return (
    <Page path="/settings/country">
      {terms === undefined ? null : (
        <CountrySelect
          value={terms?.country ?? ""}
          onChange={(code) => {
            if (!code) return;
            saveTerms(code);
            setTerms(loadTerms());
          }}
        />
      )}
      {terms && notOffered(terms.country) ? <NotHere /> : null}
      <h2 className="group-title">What a stock token is</h2>
      <section className="card card-pad">
        <StockFacts />
      </section>
    </Page>
  );
}
