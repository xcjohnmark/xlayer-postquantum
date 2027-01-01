/** The guide for a business's developer (technical.md §13.2). Its code is run by tests, so it can't go stale. */

import Link from "next/link";
import { FEE_TO } from "../lib/api";

export const INSTALL = "npm install https://usepouch.xyz/sdk/pouch-sdk.tgz";
export const CREATE = `import { Pouch } from "@pouch/sdk";

const pouch = new Pouch({
  apiKey: process.env.POUCH_API_KEY,
  account: process.env.POUCH_ACCOUNT, // your Pouch address
});

const checkout = await pouch.createCheckout({
  amountUsd: "140.00",
  order: "8812",
  returnUrl: "https://example.com/orders/8812",
});
// Save checkout.id with your order, then send the customer to checkout.url`;
export const HOOK = `import { verifyWebhook, SIGNATURE_HEADER } from "@pouch/sdk";

export async function POST(request) {
  const event = await verifyWebhook(
    process.env.POUCH_WEBHOOK_SECRET,
    request.headers.get(SIGNATURE_HEADER),
    await request.text(), // the exact text, before any JSON parsing
  );
  if (event.type === "payment.settled") {
    await markOrderPaid(event.data.order, event.data.checkoutId);
  }
  return new Response("ok");
}`;
export const READ = `const { status, payment } = await pouch.getCheckout(checkout.id);
// status is "open", "paid" or "expired". payment.txHash is on X Layer.`;
export const REACT = `import { PayWithStocks } from "@pouch/sdk/react";

<PayWithStocks href={checkout.url} />`;
export const CURL = `curl https://api.usepouch.xyz/v1/checkouts \\
  -H "Authorization: Bearer $POUCH_API_KEY" \\
  -H "Content-Type: application/json" \\
  -d '{"usdMicros":"140000000","order":"8812","expiry":"'$(($(date +%s)+900))'"}'`;

const Code = ({ children, label }: { children: string; label: string }) => (
  // biome-ignore lint/a11y/noNoninteractiveTabindex: a scrolling block must be reachable from the keyboard
  <section className="codeblock" tabIndex={0} aria-label={label}>
    <pre>
      <code>{children}</code>
    </pre>
  </section>
);

const ERRORS = [
  ["UNAUTHORIZED", "The API key is wrong, or was replaced."],
  ["BAD_REQUEST", "Something in the checkout isn't allowed. The message says what."],
  ["LIMIT_REACHED", "More than 300 checkouts in a minute. Wait and try again."],
  ["OFFLINE", "Pouch couldn't be reached. Trying again is safe."],
  ["MISMATCH", "The answer didn't match your account and order. Don't use it, and tell us."],
] as const;

export function Developers() {
  return (
    <div className="flow stack-panels">
      <h1 className="title">Take payments on your website</h1>
      <p>
        Your customer pays from stocks or dollars. You receive dollars on X Layer, in your own account. You pay no fee:
        the customer pays 0.5%.
      </p>
      {FEE_TO ? null : (
        <div className="banner" role="status">
          <span>Pouch payments aren't switched on yet. This guide is ready for when they are.</span>
        </div>
      )}
      <h2 className="h2">1. Get your key</h2>
      <p>
        In Pouch, open <Link href="/business">Business</Link>, sign your profile, and make an API key. The key can only
        make checkouts that pay you. It can't move money, but keep it on your server.
      </p>
      <h2 className="h2">2. Install</h2>
      <Code label="Install command">{INSTALL}</Code>
      <h2 className="h2">3. Make a checkout</h2>
      <Code label="Making a checkout">{CREATE}</Code>
      <p>
        The link is the fingerprint of your account, the amount and the order. The SDK works it out again before it
        gives it to you, and so does the customer's device. So nobody can change where the money goes, not even Pouch.
      </p>
      <p>In React, the button is one line:</p>
      <Code label="React button">{REACT}</Code>
      <h2 className="h2">4. Know when you're paid</h2>
      <p>
        Save your server's address in Business. Pouch sends it a signed message once X Layer has the payment, and tries
        again for a day if your server is down. Mark an order paid from this message, never from the customer's screen.
        The same message can arrive twice, so skip an <code>id</code> you have handled.
      </p>
      <Code label="Receiving the message">{HOOK}</Code>
      <p>Or ask at any time:</p>
      <Code label="Reading a checkout">{READ}</Code>
      <h2 className="h2">Without JavaScript</h2>
      <p>
        Any language can call the API. Amounts are text, in millionths of a dollar: <code>140000000</code> is $140.
      </p>
      <Code label="Calling the API with curl">{CURL}</Code>
      <h2 className="h2">Good to know</h2>
      <ul className="facts">
        <li>A checkout can be up to $250 for now, and stays open from 1 minute to 24 hours.</li>
        <li>To refund someone, send them a payment from your account.</li>
        <li>No website? Business also has a code to show customers at the counter.</li>
      </ul>
      <h2 className="h2">Errors</h2>
      <ul className="facts">
        {ERRORS.map(([code, text]) => (
          <li key={code}>
            <code>{code}</code> {text}
          </li>
        ))}
      </ul>
      <Link className="btn btn-primary btn-lg btn-block" href="/business">
        Open Business
      </Link>
      <Link className="btn btn-ghost btn-block" href="/">
        What is Pouch?
      </Link>
    </div>
  );
}
