import type { Metadata } from "next";
// Italics are for the site only (brand.md §5.1).
import "@fontsource-variable/fraunces/opsz-italic.css";
import "../styles/site.css";
import { Icon } from "../components/Icon";
import { PouchSymbol } from "../components/Logo";
import { MarketChip } from "../components/MarketChip";
import { Money } from "../components/Money";
import { Avatar } from "../components/Recipient";
import { AppearancePicker } from "../components/site/AppearancePicker";
import { Faq } from "../components/site/Faq";
import { HeroPhone } from "../components/site/HeroPhone";
import { HowItWorks } from "../components/site/HowItWorks";
import { SiteHeader } from "../components/site/SiteHeader";
import { SiteRoot } from "../components/site/SiteRoot";
import { SkyCards } from "../components/site/SkyCards";
import { CAFE } from "../components/site/samples";
import { SECTIONS } from "../components/site/sections";
import { TryIt } from "../components/site/TryIt";
import { iconChart, iconCheck, iconKey, iconPasskey, iconSafe } from "../icons/generated";

const TITLE = "Pouch · Spend your stocks like cash";
const DESCRIPTION =
  "Pay and send from your xStocks on X Layer, signed with a quantum-safe key. They get dollars. You keep the rest of your stock.";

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

/** usepouch.xyz (plan W1): docs/brand/web/index.html on the app's tokens and components. */
export default function Page() {
  return (
    <SiteRoot>
      <a className="skip" href="#main">
        Skip to content
      </a>
      <SiteHeader />
      <main id="main">
        <section className="hero">
          <div className="on-sky">
            <MarketChip />
          </div>
          <h1>
            Spend your stocks <em>like cash</em>
          </h1>
          <p className="sub">
            Pay anyone from your xStocks on X Layer, signed with a quantum-safe key. They get dollars. You keep the rest
            of your stock.
          </p>
          <div className="actions">
            <a className="pill pill-solid" href="#how">
              See how it works
            </a>
            <a className="pill pill-frost" href="#try">
              Try it here
            </a>
          </div>
          <HeroPhone />
          <p className="sample-note">Phone screens show sample money.</p>
        </section>

        <section className="blk" id="hours">
          <div className="wrap">
            <div data-reveal="">
              <span className="eyebrow">Any hour</span>
              <h2>
                Markets close. <em>Your money doesn’t.</em>
              </h2>
              <p className="lede">
                Every sale is checked against a fair price. On weeknights you agree to after-hours pricing first. On
                weekends and US market holidays, you pay from your dollars.
              </p>
            </div>
            <SkyCards />
          </div>
        </section>

        <section className="blk" id="how">
          <div className="wrap">
            <div data-reveal="">
              <span className="eyebrow">How it works</span>
              <h2>
                Three steps, <em>one signature</em>
              </h2>
            </div>
          </div>
          <HowItWorks />
        </section>

        <section className="blk" id="try">
          <div className="wrap">
            <div data-reveal="">
              <span className="eyebrow">Try it</span>
              <h2>
                Spend a stock <em>right here</em>
              </h2>
              <p className="lede">
                A working copy of the app with sample money. Pay a café, send to a friend, switch the market and watch
                the rules change.
              </p>
            </div>
            <TryIt />
          </div>
        </section>

        <section className="blk" id="quantum">
          <div className="wrap">
            <div data-reveal="">
              <span className="eyebrow">Quantum-safe</span>
              <h2>
                Built for the day <em>old keys break</em>
              </h2>
              <p className="lede">
                A large enough quantum computer could work out the key behind most wallets. Your Pouch account doesn’t
                accept that kind of key.
              </p>
            </div>
            <div className="trust">
              <div className="tile-card" data-reveal="">
                <Icon icon={iconKey} />
                <h3>A post-quantum signature</h3>
                <p>
                  Every payment is signed with ML-DSA-65, a NIST standard. X Layer’s built-in verifier checks it before
                  any money moves.
                </p>
              </div>
              <div className="tile-card" data-reveal="">
                <Icon icon={iconSafe} />
                <h3>A backup on different maths</h3>
                <p>
                  Your recovery key uses a second standard, SLH-DSA. Recovery takes three days, and your everyday key
                  can cancel one you didn’t start.
                </p>
              </div>
              <div className="tile-card" data-reveal="">
                <Icon icon={iconCheck} />
                <h3>Nothing to tamper with</h3>
                <p>
                  Whoever delivers your payment to the network can’t change who gets paid, how much, or the fee. You
                  signed all of it.
                </p>
              </div>
            </div>
          </div>
        </section>

        <section className="blk" id="business">
          <div className="wrap">
            <div data-reveal="">
              <span className="eyebrow">Get paid</span>
              <h2>
                Ask for money <em>with a link</em>
              </h2>
              <p className="lede">
                Anyone can pay a Pouch link, from Pouch or any X Layer wallet, in stocks or cash. You receive what you
                chose.
              </p>
            </div>
            <div className="two">
              <div className="tile-card" data-reveal="">
                <h3>Pay links and QR codes</h3>
                <p>
                  Set an amount and a note, share the link. It opens a pay page in any browser, and the preview in chats
                  shows who’s asking and how much. Never your balance.
                </p>
                <div className="og-mini" aria-hidden="true">
                  <div className="og-sky" />
                  <div className="og-in">
                    <Avatar name={CAFE.who} />
                    <div>
                      <small>{CAFE.who} asks</small>
                      <Money usdcRaw={CAFE.usdcRaw} />
                    </div>
                  </div>
                  <span className="og-url">usepouch.xyz</span>
                </div>
              </div>
              <div className="tile-card" data-reveal="">
                <h3>For businesses and developers</h3>
                <p>
                  Show a code at the counter, or add a Pay with stocks button to your website. Your customer spends
                  whatever they hold; you receive dollars on X Layer, and pay no fee.
                </p>
                <code>{"<PayWithStocks href={checkout.url} />"}</code>
                <span className="pws" aria-hidden="true">
                  <PouchSymbol size={18} />
                  Pay with stocks
                </span>
              </div>
            </div>
          </div>
        </section>

        <section className="blk" id="trust">
          <div className="wrap">
            <div data-reveal="">
              <span className="eyebrow">Trust</span>
              <h2>
                Your stocks <em>stay yours</em>
              </h2>
            </div>
            <div className="trust">
              <div className="tile-card" data-reveal="">
                <Icon icon={iconPasskey} />
                <h3>Only you can move it</h3>
                <p>
                  Pouch never holds your money. Every payment is one signature from your quantum-safe key, and the app
                  shows what you’re signing.
                </p>
              </div>
              <div className="tile-card" data-reveal="">
                <Icon icon={iconChart} />
                <h3>Prices you can check</h3>
                <p>
                  Every conversion is checked against a reference price. If the price is unusual, you see the gap before
                  you confirm.
                </p>
              </div>
              <div className="tile-card" data-reveal="">
                <Icon icon={iconSafe} />
                <h3>What we never do</h3>
                <p>
                  No lending your stocks, no hidden spread, no pre-ticked boxes. The fee is 0.5% of what’s converted,
                  shown every time.
                </p>
              </div>
            </div>
          </div>
        </section>

        <section className="blk" id="faq">
          <div className="wrap faq-grid">
            <div className="faq-head" data-reveal="">
              <span className="eyebrow">FAQ</span>
              <h2>
                Questions, <em>answered</em>
              </h2>
              <p className="lede">
                The short version: your stocks stay yours, the fee is 0.5%, and you see what you keep before you sign.
              </p>
            </div>
            <Faq />
          </div>
        </section>

        <section className="final" data-reveal="">
          <h2>
            Your stocks, <em>spendable.</em>
          </h2>
          <p className="soon">Coming soon</p>
        </section>
      </main>

      <footer className="site-ftr">
        <div className="wrap">
          <a className="site-brand" href="#top" aria-label="Pouch, back to top">
            <PouchSymbol />
            Pouch
          </a>
          <nav aria-label="Footer">
            {SECTIONS.map((s) => (
              <a key={s.href} href={s.href}>
                {s.label}
              </a>
            ))}
          </nav>
          <AppearancePicker />
          <span className="built-on">Built on X Layer</span>
          <p className="fine">
            xStocks are tokens on X Layer that track US stocks and are issued by Backed Assets (JE) Limited; they are
            not shares in the companies. Not available to US persons, or in the UK, Canada, Australia or sanctioned
            countries. Pouch is non-custodial software: it never holds your money, and nothing here is investment
            advice. Prices outside US market hours come from the last close and can differ from the next open.
          </p>
          <p className="fine">
            Phone frame rendered from{" "}
            <a href="https://sketchfab.com/3d-models/iphone-17-pro-4541aa8a28324b33a2baaf81d263aaec">“iPhone 17 Pro”</a>{" "}
            by <a href="https://sketchfab.com/Ranguel">Ranguel</a>,{" "}
            <a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>; recoloured, screen and island removed.
            iPhone is a trademark of Apple Inc. Pouch is not affiliated with Apple.
          </p>
        </div>
      </footer>
    </SiteRoot>
  );
}
