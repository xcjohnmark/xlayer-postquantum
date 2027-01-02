# Quickstart

Go from an API key to an order marked paid. You need Node 20 or later, and a server that can keep a secret.

## 1. Get your API key

1. In Pouch, open [Business](/business) and sign your profile with your business's name and website.
2. Press **Make an API key**, and copy it. Pouch shows it once.
3. Press **Copy your account address**.

Keep both on your server:

```bash title="Your server's settings"
POUCH_API_KEY=pouch_live_...
POUCH_ACCOUNT=0x...
```

> The key can only make and read checkouts that pay you. It can't move money. Even so, never put it in a web page or an app.

## 2. Install the SDK

```bash title="Install"
npm install https://usepouch.xyz/sdk/pouch-sdk.tgz
```

It has no dependencies, and it's an ES module, so load it with `import`. Not using JavaScript? [Call the API](/developers/api) from any language.

## 3. Make a checkout

Do this on your server, when the customer chooses to pay:

```js title="Make a checkout"
import { Pouch } from "@pouch/sdk";

const pouch = new Pouch({
  apiKey: process.env.POUCH_API_KEY,
  account: process.env.POUCH_ACCOUNT, // your Pouch address
});

const checkout = await pouch.createCheckout({
  amountUsd: "140.00",
  order: "8812",
  returnUrl: "https://example.com/orders/8812",
});
// Save checkout.id with your order, then send the customer to checkout.url
```

**You should see** a `checkout.url` that starts with `https://usepouch.xyz/checkout/0x`.

- `amountUsd` is text, never a number, so no cent is lost to rounding.
- `order` is your own order number. The customer sees it.
- `returnUrl` must be on the website in your business profile.
- It stays open for 15 minutes. Use `expiresInSec` to change that.

> Make one checkout for each order. Two calls make two checkouts, and a customer could pay both. While one is open, send the customer back to the same link.

## 4. Send the customer to it

In React, the button is one line:

```jsx title="React button"
import { PayWithStocks } from "@pouch/sdk/react";

<PayWithStocks href={checkout.url} />
```

Anywhere else, a plain link does the same thing:

```html title="A plain link"
<a href="https://usepouch.xyz/checkout/0x...">Pay with stocks</a>
```

## 5. Mark the order paid

Pouch tells your server when the money has arrived. In [Business](/business):

1. Put your server's address under **Tell my server when I'm paid**, and press **Save address**.
2. Copy the signing secret to your server as `POUCH_WEBHOOK_SECRET`. Pouch shows it once.

Then receive the message. This works in Next.js, Hono, Cloudflare Workers and anything else that uses web requests. [Using Express?](/developers/webhooks#express)

```js title="Receive the message"
import { verifyWebhook, SIGNATURE_HEADER } from "@pouch/sdk";

export async function POST(request) {
  let event;
  try {
    event = await verifyWebhook(
      process.env.POUCH_WEBHOOK_SECRET,
      request.headers.get(SIGNATURE_HEADER),
      await request.text(), // the exact text, before any JSON parsing
    );
  } catch {
    return new Response("Not from Pouch", { status: 400 });
  }
  if (event.type === "payment.settled") {
    await markOrderPaid(event.data.order, event.data.checkoutId);
  }
  return new Response("ok");
}
```

`markOrderPaid` is yours to write. The same message can arrive twice, so it must be safe to run twice.

Now press **Send a test** in Business. **You should see** "Your server answered. It works."

## 6. Try it with one dollar

There is no test mode, so try it with real money and a small amount:

1. Make a checkout for `"1.00"`.
2. Open its link and pay it from a **second** Pouch account. An account can't pay its own checkout.

**You should see** "Paid" in Business, and the order marked paid on your server. The dollar is in your business's account, so the try costs you only the 0.5% fee.

## Before your customers use it

- Mark an order paid only from Pouch's message, or from `getCheckout`. A customer arriving at your `returnUrl` proves nothing.
- Keep the API key and the signing secret on your server only.
- Wait 15 minutes after a checkout expires before you sell the item to someone else. [Here's why](/developers/api#status).
- Offer another way to pay at weekends, when customers can't pay from stocks.

Next: [Webhooks](/developers/webhooks)
