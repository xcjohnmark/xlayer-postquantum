import type { Metadata, Viewport } from "next";
import Link from "next/link";
import "../styles/site.css";
import { Lockup } from "../components/Logo";
import { Checkout } from "../components/site/Checkout";
import { CHECKS } from "../components/site/checks";
import { FeeTry } from "../components/site/FeeTry";
import { HeroPouch } from "../components/site/HeroPouch";
import { Lattice } from "../components/site/Lattice";
import { Player } from "../components/site/Player";
import { QUESTIONS } from "../components/site/questions";
import { SiteHeader } from "../components/site/SiteHeader";
import { Stages } from "../components/site/Stages";
import { SupportedStocks } from "../components/site/SupportedStocks";
import { SECTIONS } from "../components/site/sections";
import { EXPLORE } from "../components/site/stagesList";
import { Through } from "../components/site/Through";
import { Week } from "../components/site/Week";
import { FEE_TO } from "../lib/api";

const TITLE = "Pouch · Spend your stocks like cash";
const DESCRIPTION =
  "Pay anyone in dollars from your xStocks on X Layer, and keep the rest in stock. Only your quantum-safe key can move your money.";

export const metadata: Metadata = {
  title: { absolute: TITLE },
  description: DESCRIPTION,
  robots: { index: true, follow: true },
  alternates: { canonical: "https://usepouch.xyz/" },
  // The preview image comes with plan W3.3.
  openGraph: {
    title: TITLE,
    description: DESCRIPTION,
    url: "https://usepouch.xyz/",
    siteName: "Pouch",
    type: "website",
  },
};
/** The page opens on black in both appearances. */
export const viewport: Viewport = { themeColor: "#000000" };

const HOME_STEPS = [
  { tap: "1W", wait: 1_600 },
  { tap: "1M", wait: 1_300 },
  { tap: "1D", wait: 1_300 },
  { hold: [0.2, 0.71], wait: 1_200 },
] as const;

const Start = () => (
  <Link prefetch={false} className="btn btn-primary btn-lg" href="/welcome">
    Create account
  </Link>
);

/** usepouch.xyz (brand.md §10.4): one statement a section, in black, white and grey, after plasma.org's layout. */
export default function Page() {
  return (
    <div className="site" id="top">
      <a className="skip" href="#main">
        Skip to content
      </a>
      <SiteHeader />
      <main id="main">
        <section className="hero" data-theme="dark">
          <div className="wrap">
            <h1 className="d1">Spend your stocks like cash</h1>
            <p className="say">Pay anyone in dollars. Keep the rest in stock.</p>
            <div className="ctas">
              <Start />
              <a className="go" href="#how">
                See how it works
              </a>
            </div>
          </div>
          <HeroPouch payments={!!FEE_TO} />
        </section>

        <section className="from" data-theme="dark">
          <SupportedStocks />
        </section>

        <section className="show" data-theme="light" data-ground="card" id="how">
          <div className="wrap two">
            <div className="stack">
              <h2 className="d2">
                <span className="line">One number.</span> <span className="line">All of it spendable.</span>
              </h2>
              <p className="say">Your stocks and your dollars, in one balance you can pay from.</p>
            </div>
            <Player theme="light" steps={HOME_STEPS} />
          </div>
        </section>

        <section className="room" data-theme="dark" id="hours">
          <div className="wrap">
            <h2 className="d2">
              <span className="line">Wall Street opens 32.5 hours a week.</span>{" "}
              <span className="line">Pouch opens 168.</span>
            </h2>
            <Week />
          </div>
        </section>

        <section className="room staged" data-theme="light" data-ground="card" id="explore">
          <div className="wrap">
            <h2 className="d2">Explore Pouch</h2>
            <Stages items={EXPLORE} />
          </div>
        </section>

        <section className="inset" data-theme="light" id="paid">
          <div className="panel lime">
            <div className="panel-say">
              <h2 className="d2">Get paid with a link</h2>
              <p className="say">They pay with what they hold. You get dollars.</p>
            </div>
            <Through />
          </div>
        </section>

        <section className="only" data-theme="dark" id="safe">
          <div className="only-top">
            <Lattice />
            <div className="wrap">
              <h2 className="d2">Only you can move your money</h2>
              <p className="say">Our code is public. Each of these links to the part that shows it.</p>
            </div>
          </div>
          <div className="wrap">
            <ul className="columns">
              {CHECKS.map((c) => (
                <li key={c.title}>
                  <h3 className="d3">{c.title}</h3>
                  <p>{c.text}</p>
                  <a className="go" href={c.href} target="_blank" rel="noopener noreferrer">
                    {c.label}
                  </a>
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section className="room" data-theme="dark" data-ground="card" id="quantum">
          <div className="wrap split">
            <div className="stack">
              <h2 className="d2">
                Built for the <span className="whole">post-quantum</span> era
              </h2>
              <p className="say">
                People hold stocks for decades, so the key has to last as long. A large enough quantum computer could
                work out the key behind most wallets. None exists today, and your Pouch account doesn’t accept that kind
                of key.
              </p>
              <Link prefetch={false} className="go" href="/settings/about">
                What it protects, in full
              </Link>
            </div>
            <dl className="rows">
              <div>
                <dt className="d3">Every payment</dt>
                <dd>
                  Signed with ML-DSA-65, a NIST standard. X Layer’s built-in verifier checks it before any money moves.
                </dd>
              </div>
              <div>
                <dt className="d3">Every pay link</dt>
                <dd>Signed the same way, so nobody can change who it pays or what it asks for.</dd>
              </div>
              <div>
                <dt className="d3">Getting back in</dt>
                <dd>
                  Your recovery code uses SLH-DSA, a second standard built on different maths. It takes three days, and
                  you can stop it.
                </dd>
              </div>
              <div>
                <dt className="d3">What it doesn’t cover</dt>
                <dd>X Layer itself, and the stock and dollar tokens, still rely on ordinary signatures.</dd>
              </div>
            </dl>
          </div>
        </section>

        <section className="room" data-theme="light" data-ground="card" id="start">
          <div className="wrap">
            <h2 className="d2">Start in three steps</h2>
            <ol className="columns">
              <li>
                <h3 className="d3">Create your account</h3>
                <p>Lock it with your face or fingerprint, then save a recovery code.</p>
              </li>
              <li>
                <h3 className="d3">Bring your stocks</h3>
                <p>From OKX Wallet, another wallet or an exchange.</p>
              </li>
              <li>
                <h3 className="d3">Pay</h3>
                <p>Type an amount, see what you keep, confirm.</p>
              </li>
            </ol>
          </div>
        </section>

        <section className="room" data-theme="light" id="price">
          <div className="wrap">
            <h2 className="d2">One fee</h2>
            <dl className="prices">
              <div className="card">
                <dt className="d3">Pay, send, buy, sell, swap</dt>
                <dd>
                  <b>0.5%</b>
                  Shown before you confirm
                </dd>
              </div>
              <div className="card">
                <dt className="d3">Receive</dt>
                <dd>
                  <b>Free</b>
                  In cash or stock
                </dd>
              </div>
              <div className="card">
                <dt className="d3">Network fees</dt>
                <dd>
                  <b>$0</b>
                  Pouch pays them
                </dd>
              </div>
            </dl>
            <FeeTry />
          </div>
        </section>

        <section className="inset" data-theme="light" id="business">
          <div className="panel" data-theme="dark">
            <div className="panel-say">
              <h2 className="d2">Let customers pay with stocks</h2>
              <p className="say">Add one button. They pay from their Pouch, and you receive dollars.</p>
              <Link prefetch={false} className="go" href="/docs/business">
                Read the business guide
              </Link>
            </div>
            <Checkout />
          </div>
        </section>

        <section className="room" data-theme="light" id="help">
          <div className="wrap split">
            <h2 className="d2">Questions</h2>
            <div className="asks">
              {QUESTIONS.map((x, i) => (
                <details key={x.q} className="fold" name="help" open={i === 0}>
                  <summary>{x.q}</summary>
                  <p>{x.a}</p>
                </details>
              ))}
            </div>
          </div>
        </section>

        <section className="room open" data-theme="dark" id="open">
          <div className="wrap">
            <h2 className="d1">Open your Pouch</h2>
            <Start />
          </div>
        </section>
      </main>

      <footer data-theme="light">
        <div className="wrap">
          <div className="foot">
            <a className="site-home" href="#top" aria-label="Pouch, back to the top">
              <Lockup height={34} />
            </a>
            <nav aria-label="On this page">
              <h2>Pouch</h2>
              {SECTIONS.map((s) => (
                <a key={s.href} href={s.href}>
                  {s.label}
                </a>
              ))}
              <a href="#help">Questions</a>
            </nav>
            <nav aria-label="Docs">
              <h2>Docs</h2>
              <Link prefetch={false} href="/docs">
                What Pouch is
              </Link>
              <Link prefetch={false} href="/docs/security">
                Security
              </Link>
              <Link prefetch={false} href="/developers">
                Developer guide
              </Link>
              <Link prefetch={false} href="/docs/resources">
                Resources
              </Link>
            </nav>
            <nav aria-label="Your account">
              <h2>Account</h2>
              <Link prefetch={false} href="/welcome">
                Create account
              </Link>
              <Link prefetch={false} href="/home">
                Open app
              </Link>
              <Link prefetch={false} href="/business">
                Take payments
              </Link>
            </nav>
          </div>
          <div className="legal">
            <p>
              Pouch is software, not a bank or a broker. It never holds your money, and nothing here is investment
              advice. Stock tokens are xStocks on X Layer, issued by Backed Assets (JE) Limited. They track the price of
              a stock and are not shares in the company. Their value can fall. Prices outside US market hours can differ
              from the next open. Not available to US persons, or in the UK, Canada, Australia or sanctioned countries.
            </p>
            <p>The phone, the panels and the amounts held on this page are examples. Built on X Layer.</p>
          </div>
        </div>
      </footer>
    </div>
  );
}
