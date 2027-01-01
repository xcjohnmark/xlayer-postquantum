"use client";

/** Country, age and what a stock token is (product.md §5.3, §10.4). Asked once, before an account is made. */

import { NOT_OFFERED, RESTRICTED_COUNTRIES } from "@app/shared";
import Link from "next/link";
import { useEffect, useId, useState } from "react";
import { countries, loadTerms, saveTerms, type Terms } from "../lib/device";
import { Button } from "./Button";
import { ScreenCap } from "./ScreenCap";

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
      <label htmlFor={id}>Where do you live?</label>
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

export function CountryStep({ onDone }: { onDone: () => void }) {
  const [country, setCountry] = useState("");
  const [adult, setAdult] = useState(false);
  const [read, setRead] = useState(false);
  const blocked = notOffered(country);
  return (
    <div className="flow stack-panels">
      <h1 className="title">Before you start</h1>
      <CountrySelect value={country} onChange={setCountry} />
      {blocked ? (
        <NotHere />
      ) : (
        <>
          <section className="card card-pad">
            <StockFacts />
          </section>
          <label className="check-line">
            <input type="checkbox" checked={adult} onChange={(e) => setAdult(e.target.checked)} />
            <span>I'm 18 or older, and not a US person</span>
          </label>
          <label className="check-line">
            <input type="checkbox" checked={read} onChange={(e) => setRead(e.target.checked)} />
            <span>I've read this and understand it</span>
          </label>
        </>
      )}
      <Button
        variant="primary"
        size="lg"
        block
        disabled={!country || blocked || !adult || !read}
        onClick={() => {
          saveTerms(country);
          onDone();
        }}
      >
        Continue
      </Button>
      <p className="muted">Your answer stays in this browser.</p>
      <Link className="btn btn-ghost btn-block" href="/onboarding/recovery">
        I lost my passkey or password
      </Link>
    </div>
  );
}

export function CountrySettings() {
  const [terms, setTerms] = useState<Terms | null>();
  useEffect(() => setTerms(loadTerms()), []);
  return (
    <>
      <ScreenCap path="/settings/country" />
      <div className="content">
        <div className="content-in">
          <div className="flow stack-panels">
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
            <h2 className="h2">What you hold</h2>
            <section className="card card-pad">
              <StockFacts />
            </section>
          </div>
        </div>
      </div>
    </>
  );
}
