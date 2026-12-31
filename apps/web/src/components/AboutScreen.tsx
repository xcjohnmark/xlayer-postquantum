"use client";

/** What "quantum-safe" covers and what it doesn't (brand.md §1.7). Every line must stay true of the contract. */

import { ScreenCap } from "./ScreenCap";

export function AboutScreen() {
  return (
    <>
      <ScreenCap path="/settings/about" />
      <div className="content">
        <div className="content-in">
          <div className="flow stack-panels">
            <h2 className="h2">What quantum-safe means here</h2>
            <p>
              Most wallets are protected by a kind of signature that a powerful enough quantum computer could forge. No
              such computer exists today. Savings can sit for many years, so your account doesn't wait to find out.
            </p>
            <section className="card card-pad stack-panels">
              <h3>What it protects</h3>
              <ul className="facts">
                <li>
                  Only your ML-DSA-65 key can move money out of your account. X Layer checks each signature itself.
                </li>
                <li>Your recovery code uses SLH-DSA, a second and different kind of quantum-safe signature.</li>
                <li>No ordinary key, ours included, has any power over your account.</li>
              </ul>
            </section>
            <section className="card card-pad stack-panels">
              <h3>What it doesn't protect</h3>
              <ul className="facts">
                <li>X Layer itself and the dollar and stock tokens still rely on ordinary signatures.</li>
                <li>
                  Pouch's delivery wallet does too. Someone who broke it could delay payments, but not change them or
                  take your money.
                </li>
                <li>
                  Anyone who can unlock your phone and use your passkey, or who has your password and this browser.
                </li>
                <li>Sending money to the wrong person. Check who you're paying: a payment can't be undone.</li>
              </ul>
            </section>
            <p className="muted">
              ML-DSA and SLH-DSA are public standards from the US standards institute, NIST (FIPS 204 and FIPS 205).
            </p>
            <a
              className="btn btn-block"
              href="https://github.com/xcjohnmark/xlayer-postquantum"
              target="_blank"
              rel="noopener noreferrer"
            >
              Read the code
            </a>
          </div>
        </div>
      </div>
    </>
  );
}
