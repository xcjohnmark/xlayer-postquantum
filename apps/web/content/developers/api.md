# API reference

Every call a business's server can make. The [SDK](#the-sdk) makes them for you in JavaScript.

## Basics

- **Address:** `https://api.usepouch.xyz/v1`
- **Format:** JSON, both ways.
- **Your key:** send `Authorization: Bearer pouch_live_...`. Call from your server only, never from a web page.
- **Money is text**, in millionths of a dollar: `"140000000"` is $140. Never turn it into a floating-point number.
- **Times** are Unix seconds. `expiry` is text, like every large number.
- **Limit:** 300 new checkouts a minute for each business.

## Make a checkout

`POST /v1/checkouts`

| Field | | What it is |
|---|---|---|
| `usdMicros` | Required | The amount, from `"1"` to `"250000000"` ($250) |
| `order` | Required | Your order number, up to 64 characters. The customer sees it |
| `expiry` | Required | When it closes: from 60 to 86400 seconds from now |
| `returnUrl` | Optional | Where the customer can go back to. `https://`, on the website in your profile or part of it, up to 500 characters |
| `salt` | Optional | 32 random bytes, as `0x` and 64 hex characters. Pouch makes one if you don't |

```bash title="Make a checkout with curl"
curl https://api.usepouch.xyz/v1/checkouts \
  -H "Authorization: Bearer $POUCH_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{"usdMicros":"140000000","order":"8812","expiry":"'$(($(date +%s)+900))'"}'
```

```json title="The answer"
{
  "id": "0x5f0c...e1",
  "url": "https://usepouch.xyz/checkout/0x5f0c...e1",
  "checkout": {
    "business": "0x3d08...b2",
    "usdMicros": "140000000",
    "order": "8812",
    "returnUrl": "",
    "expiry": "1799078400",
    "salt": "0x0505...05"
  },
  "business": {
    "account": "0x41c9...7a",
    "name": "Kicks",
    "website": "example.com",
    "issuedAt": "1799000000"
  }
}
```

**Trying again safely:** send your own `salt`. The same salt and terms are always the same checkout, so a repeat can't make a second one.

**Without the SDK**, check that `business.account` is your own account before you use the link. To check the link itself, see [Security](/developers/security#nobody-can-change-a-checkout).

## Read a checkout

`GET /v1/checkouts/{id}`

It needs no key: anyone with the link can read it.

```json title="A paid checkout"
{
  "checkout": {
    "business": "0x3d08...b2",
    "usdMicros": "140000000",
    "order": "8812",
    "returnUrl": "",
    "expiry": "1799078400",
    "salt": "0x0505...05"
  },
  "seller": {
    "business": {
      "account": "0x41c9...7a",
      "name": "Kicks",
      "website": "example.com",
      "issuedAt": "1799000000"
    },
    "recoveryHash": "0x0a0a...0a",
    "publicKey": "0x8e21...",
    "signature": "0xc47b..."
  },
  "payment": {
    "txHash": "0x77d2...4c",
    "payer": "0xabab...ab",
    "token": "0xb6ce...61",
    "amount": "140000000"
  }
}
```

### Status

| It is | When |
|---|---|
| Paid | `payment` isn't `null` |
| Expired | `payment` is `null` and `expiry` has passed |
| Open | Neither |

**An expired checkout can still become paid.** A customer who confirms in the last moment has up to 10 minutes for the payment to go through. So wait 15 minutes after `expiry` before you sell the item to someone else, and always accept a `payment.settled` message.

## List your checkouts

`GET /v1/checkouts`

Your newest 50, including those made in person. It needs your key.

```json title="Your checkouts"
{
  "checkouts": [
    {
      "id": "0x5f0c...e1",
      "usdMicros": "140000000",
      "order": "8812",
      "expiry": "1799078400",
      "txHash": "0x77d2...4c",
      "paidAtMs": 1799077500000
    }
  ]
}
```

`txHash` and `paidAtMs` are `null` until it's paid. `paidAtMs` is in milliseconds.

## Check that Pouch is up

`GET /v1/health` answers 200 when everything works, and 503 when something doesn't. It needs no key.

## Errors

Every error has the same shape. The `code` stays the same, and the `message` is for people to read.

```json title="An error"
{ "error": { "code": "BAD_REQUEST", "message": "A checkout can stay open from 1 minute to 24 hours." } }
```

| Code | HTTP | What to do |
|---|---|---|
| `BAD_REQUEST` | 400 | Something in the checkout isn't allowed. Fix it and send it again |
| `UNAUTHORIZED` | 401 | The key is missing, wrong or replaced. Make a new one in Business |
| `NOT_FOUND` | 404 | No checkout has this ID |
| `TOO_LARGE` | 413 | Send less than 20,000 characters |
| `LIMIT_REACHED` | 429 | More than 300 checkouts in a minute. Wait a minute |
| `INTERNAL` | 500 | Something broke on our side. Try again with the same `salt` |

## The SDK

```bash title="Install the SDK"
npm install https://usepouch.xyz/sdk/pouch-sdk.tgz
```

| Call | What it does |
|---|---|
| `new Pouch({ apiKey, account })` | `account` is your Pouch address. Every checkout is checked against it |
| `pouch.createCheckout({ amountUsd, order, returnUrl, expiresInSec })` | Returns `{ id, url, expiresAt }`. `amountUsd` is text like `"140.00"`. The last two are optional |
| `pouch.getCheckout(id)` | Returns `{ id, status, order, amountUsd, payment }`. `status` is `"open"`, `"paid"` or `"expired"` |
| `verifyWebhook(secret, signature, rawBody)` | Returns the message, or throws. See [Webhooks](/developers/webhooks) |
| `<PayWithStocks href={checkout.url} />` | The button, from `@pouch/sdk/react`. It loads nothing and tracks nobody |

The SDK tries a call twice by itself. When it gives up it throws a `PouchError`, with the `code` above, the `message` and the HTTP `status`. Two codes come from the SDK itself:

| Code | What to do |
|---|---|
| `OFFLINE` | Pouch couldn't be reached. Try again in a moment |
| `MISMATCH` | The answer doesn't match your account and order. Don't send the customer to it, and [tell us](https://github.com/xcjohnmark/xlayer-postquantum/issues) |

Next: [Security](/developers/security)
