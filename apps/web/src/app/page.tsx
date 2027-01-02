import { STOCKS } from "@app/shared";
import type { Metadata, Viewport } from "next";
import Link from "next/link";
import "../styles/site.css";
import { Lockup } from "../components/Logo";
import { StockTile } from "../components/StockTile";
import { Checkout } from "../components/site/Checkout";
import { FeeTry } from "../components/site/FeeTry";
import { HeroPouch } from "../components/site/HeroPouch";
import { KeepLedger } from "../components/site/KeepLedger";
import { Lattice } from "../components/site/Lattice";
import { PayWith } from "../components/site/PayWith";
import { Player } from "../components/site/Player";
import { QUESTIONS } from "../components/site/questions";
import { SiteHeader } from "../components/site/SiteHeader";
import { SECTIONS } from "../components/site/sections";
import { Walk } from "../components/site/Walk";
import { Week } from "../components/site/Week";
import { displayTicker } from "../lib/display";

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
const PAY_STEPS = [{ tap: "Pay $24.00", wait: 1_600 }] as const;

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
              <a className="btn btn-lg" href="#how">
                See how it works
              </a>
            </div>
          </div>
          <HeroPouch />
        </section>

        <section className="from" data-theme="dark" aria-label="The stocks you can spend from">
          <div className="wrap">
            <span>Spend from</span>
            <ul>
              {STOCKS.map((s) => (
                <li key={s.token}>
                  <StockTile token={s.token} />
                  {displayTicker(s.ticker)}
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section className="room" data-theme="light" data-ground="card" id="how">
          <div className="wrap two">
            <div>
              <h2 className="d2">One number. All of it spendable.</h2>
              <dl className="figures">
                <div>
                  <dt>{STOCKS.length}</dt>
                  <dd>stocks and funds to spend from</dd>
                </div>
                <div>
                  <dt>0.5%</dt>
                  <dd>fee, shown before you pay</dd>
                </div>
                <div>
                  <dt>24/7</dt>
                  <dd>from your dollars on weekends and holidays</dd>
                </div>
              </dl>
            </div>
            <div className="pics">
              <div className="rise">
                <Player start="home" theme="light" steps={HOME_STEPS} />
              </div>
              <div className="rise rise-less">
                <Player start="check" theme="dark" steps={PAY_STEPS} />
              </div>
            </div>
          </div>
        </section>

        <section className="room" data-theme="dark" id="hours">
          <div className="wrap">
            <div className="week-head">
              <h2 className="d2">Wall Street opens 32.5 hours a week. Pouch opens 168.</h2>
              <p className="say">
                On weeknights you agree to after-hours pricing first. On weekends and US market holidays, you pay from
                your dollars.
              </p>
            </div>
            <Week />
          </div>
        </section>

        <section className="room" data-theme="light" data-ground="card" id="keep">
          <KeepLedger>
            <h2 className="d2 d2-less">Sell only what the payment needs</h2>
            <p className="say">A coffee costs a sliver of a share. The rest stays where it is.</p>
          </KeepLedger>
        </section>

        <section className="inset" data-theme="light" id="paid">
          <div className="panel lime">
            <div className="panel-say">
              <h2 className="d2">Get paid with a link</h2>
              <p className="say">They pay with whatever they hold. You get dollars.</p>
              <PayWith />
            </div>
            <Player start="request" theme="light" />
          </div>
        </section>

        <section className="lattice" data-theme="dark" id="safe">
          <Lattice />
          <div className="wrap">
            <h2 className="d2">Only you can move your money</h2>
            <p className="say">
              Your account accepts quantum-safe signatures and nothing else. We can’t move your money, and neither can
              anyone who breaks today’s keys.
            </p>
          </div>
        </section>

        <section className="room" data-theme="dark" id="quantum">
          <div className="wrap">
            <div className="stack">
              <h2 className="d2">
                Built for the <span className="whole">post-quantum</span> era
              </h2>
              <p className="say">
                People hold stocks for decades, so the key has to last as long. A large enough quantum computer could
                work out the key behind most wallets. None exists today, and your Pouch account doesn’t accept that kind
                of key.
              </p>
            </div>
            <dl className="proofs">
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
            <Link prefetch={false} className="btn btn-lg" href="/settings/about">
              What it protects, in full
            </Link>
          </div>
        </section>

        <section className="room" data-theme="light" data-ground="card" id="start">
          <Walk />
        </section>

        <section className="room" data-theme="light" id="price">
          <div className="wrap">
            <h2 className="d2">One fee. That’s it.</h2>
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
              <p className="say">Add one button. They pay from their Pouch, you receive dollars.</p>
              <Link prefetch={false} className="btn btn-primary btn-lg" href="/developers">
                Read the guide
              </Link>
            </div>
            <Checkout />
          </div>
        </section>

        <section className="room" data-theme="light" id="help">
          <div className="wrap asks">
            <h2 className="d2 d2-less">Questions</h2>
            <div>
              {QUESTIONS.map((x, i) => (
                <details key={x.q} className="fold" name="help" open={i === 0}>
                  <summary>{x.q}</summary>
                  <p>{x.a}</p>
                </details>
              ))}
            </div>
          </div>
        </section>

        <section className="last" data-theme="dark" id="open">
          <div className="wrap">
            <h2 className="d1">Open your Pouch</h2>
            <Start />
            <Player start="check" theme="dark" steps={PAY_STEPS} />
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
            </nav>
            <nav aria-label="Your account">
              <h2>Account</h2>
              <Link prefetch={false} href="/welcome">
                Create account
              </Link>
              <Link prefetch={false} href="/home">
                Open app
              </Link>
            </nav>
            <nav aria-label="For businesses">
              <h2>Business</h2>
              <Link prefetch={false} href="/business">
                Take payments
              </Link>
              <Link prefetch={false} href="/developers">
                Developers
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
            <p>The phones and amounts on this page are examples on sample money. Built on X Layer.</p>
          </div>
        </div>
      </footer>
    </div>
  );
}
