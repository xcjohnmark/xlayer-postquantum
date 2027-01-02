# Developer guide

Add Pouch to your website's checkout. Your customer pays from stocks or dollars, and you receive dollars in your own account on X Layer.

## 1. Get your key

In Pouch, open [Business](https://usepouch.xyz/business), sign your profile, and make an API key. The key can only make checkouts that pay you. It can't move money, but keep it on your server.

## 2. Install

```bash
npm install https://usepouch.xyz/sdk/pouch-sdk.tgz
```

## 3. Make a checkout

```js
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

The link is the fingerprint of your account, the amount and the order. The SDK works it out again before it gives it to you, and so does the customer's device. So nobody can change where the money goes, including Pouch.

In React, the button is one line:

```jsx
import { PayWithStocks } from "@pouch/sdk/react";

<PayWithStocks href={checkout.url} />
```

## 4. Know when you're paid

Save your server's address in Business. Pouch sends it a signed message once X Layer has the payment, and tries again for a day if your server is down.

Mark an order paid from this message, never from the customer's screen. The same message can arrive twice, so skip an `id` you have handled.

```js
import { verifyWebhook, SIGNATURE_HEADER } from "@pouch/sdk";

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
}
```

You can also ask at any time:

```js
const { status, payment } = await pouch.getCheckout(checkout.id);
// status is "open", "paid" or "expired". payment.txHash is on X Layer.
```

## Without JavaScript

Any language can call the API. Amounts are text, in millionths of a dollar: `140000000` is $140.

```bash
curl https://api.usepouch.xyz/v1/checkouts \
  -H "Authorization: Bearer $POUCH_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{"usdMicros":"140000000","order":"8812","expiry":"'$(($(date +%s)+900))'"}'
```

## Limits

- A checkout can be up to $250 for now.
- It stays open from 1 minute to 24 hours.
- You can make 300 checkouts a minute.

## Errors

| Code | What it means |
| --- | --- |
| `UNAUTHORIZED` | The API key is wrong, or was replaced. |
| `BAD_REQUEST` | Something in the checkout isn't allowed. The message says what. |
| `LIMIT_REACHED` | More than 300 checkouts in a minute. Wait and try again. |
| `OFFLINE` | Pouch couldn't be reached. Trying again is safe. |
| `MISMATCH` | The answer didn't match your account and order. Don't use it, and tell us. |
