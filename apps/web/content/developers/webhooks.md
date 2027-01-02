# Webhooks

Pouch sends your server a signed message as soon as it sees your payment on X Layer. Mark orders paid from this message, never from the customer's screen.

## Set your address

In [Business](/business), put your server's address under **Tell my server when I'm paid** and press **Save address**. It must be a public `https://` address, with no port number, password or IP address in it.

Pouch then shows your **signing secret** once. Saving again makes a new secret, and the old one stops at once.

## What Pouch sends

| Type | When |
|---|---|
| `payment.settled` | X Layer has the payment for one of your checkouts |
| `test` | You pressed **Send a test**. Its `data` is empty |

```json title="payment.settled"
{
  "id": "evt_5f0c...e1",
  "type": "payment.settled",
  "createdAt": 1799077500,
  "data": {
    "checkoutId": "0x5f0c...e1",
    "order": "8812",
    "usdMicros": "140000000",
    "paymentId": "0x91ab...07",
    "txHash": "0x77d2...4c",
    "payer": "0xabab...ab",
    "recipient": "0x41c9...7a",
    "deliveredToken": "0xb6ce...61",
    "deliveredRaw": "140000000"
  }
}
```

| Field | What it is |
|---|---|
| `id` | The same each time this message is sent. Skip one you've handled |
| `createdAt` | When Pouch saw the payment, in Unix seconds |
| `checkoutId` | The `id` you saved when you made the checkout |
| `order` | Your order number |
| `usdMicros` | What you asked for, in millionths of a dollar: `"140000000"` is $140 |
| `paymentId` | The payment's own ID on X Layer |
| `txHash` | The transaction on X Layer. Look it up on any explorer |
| `payer` | The customer's Pouch account |
| `recipient` | Your account |
| `deliveredToken` | Which dollar arrived: the address of USDC, USDG or USDT0 |
| `deliveredRaw` | How much of it arrived, in millionths |

Payments you take in person, from the Business screen, send the same message. So skip any order your server doesn't know.

## Receive it

The [quickstart](/developers/quickstart#5-mark-the-order-paid) has the code for web requests.

### Express

Use `express.raw` on this route, and put the route **above** `app.use(express.json())`. Otherwise Express reads the message first and the signature no longer matches.

```js title="Express"
import express from "express";
import { verifyWebhook, SIGNATURE_HEADER } from "@pouch/sdk";

const app = express();

app.post("/pouch", express.raw({ type: "application/json" }), async (req, res) => {
  let event;
  try {
    event = await verifyWebhook(
      process.env.POUCH_WEBHOOK_SECRET,
      req.get(SIGNATURE_HEADER),
      req.body.toString("utf8"),
    );
  } catch {
    return res.status(400).send("Not from Pouch");
  }
  if (event.type === "payment.settled") {
    await markOrderPaid(event.data.order, event.data.checkoutId);
  }
  res.send("ok");
});
```

## Three rules

1. **Check the signature on the exact text that arrived.** JSON that was read and written again won't match.
2. **Answer within 8 seconds.** Save the payment, answer, then send emails and do other slow work.
3. **Expect repeats.** The same message can arrive twice, so handling it twice must change nothing.

## When your server is down

Any answer from 200 to 299 means you have it. Anything else counts as a miss, including a redirect.

After a miss Pouch tries again about 1 minute later, then 2, 4, 8 and so on, never more than 6 hours apart, for a day. Then it stops.

To catch up after that, or if no address was saved when the payment arrived, ask for the checkout:

```js title="Read a checkout"
const { status, payment } = await pouch.getCheckout(checkout.id);
// status is "open", "paid" or "expired". payment.txHash is on X Layer.
```

## Try it on your own computer

Pouch can't reach `localhost`. This sends your server a message signed with your own secret, just as Pouch would:

```js title="Send yourself a message"
import { createHmac } from "node:crypto";

const body = JSON.stringify({
  id: "evt_local_1",
  type: "payment.settled",
  createdAt: 1799077500,
  data: { order: "8812", checkoutId: "0x...", usdMicros: "140000000" },
});
const t = Math.floor(Date.now() / 1000);
const v1 = createHmac("sha256", process.env.POUCH_WEBHOOK_SECRET).update(`${t}.${body}`).digest("hex");

const answer = await fetch("http://localhost:3000/pouch", {
  method: "POST",
  headers: { "content-type": "application/json", "Pouch-Signature": `t=${t},v1=${v1}` },
  body,
});
console.log(answer.status); // 200
```

Change one character of `body` after signing it, and your server should answer 400.

## Check the signature without the SDK

The `Pouch-Signature` header looks like `t=1799077500,v1=5257a8...`. In any language:

1. Take `t` and `v1` from the header.
2. Join `t`, a full stop and the exact text of the message: `1799077500.{"id":...`
3. Work out the HMAC-SHA256 of that with your whole signing secret, `whsec_` included, as lowercase hex.
4. Compare it with `v1` using a constant-time comparison.
5. Refuse it if `t` is more than 300 seconds from your clock.

`verifyWebhook` does all of this. When it refuses, the error's `code` says why:

| Code | What it means |
|---|---|
| `MALFORMED` | The header is missing or isn't Pouch's |
| `TOO_OLD` | It was signed more than 5 minutes ago, or your server's clock is wrong |
| `BAD_SIGNATURE` | The secret is wrong, or the text changed on the way |

Next: [API reference](/developers/api)
