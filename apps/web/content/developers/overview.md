# Take payments with Pouch

Your customer pays from the stocks or dollars they already hold. You receive dollars on X Layer, in your own Pouch account.

## How it works

1. Your server asks Pouch for a **checkout**: an amount in dollars and your order number.
2. You send the customer to its link.
3. They check who they're paying and how much, and confirm with their face, fingerprint or password.
4. X Layer moves the dollars straight into your account, and Pouch sends your server a signed message.

If they pay with stocks, Pouch sells just enough of them in the same transaction. Pouch never holds the money on the way.

## What to expect

| | |
|---|---|
| **You receive** | Exactly the amount you asked for, in USDC, USDG or USDT0 on X Layer |
| **You pay** | Nothing. The customer pays 0.5% on top, and Pouch pays the network fee |
| **Most per checkout** | $250 for now |
| **A checkout stays open** | From 1 minute to 24 hours. You choose |
| **Your customer needs** | A Pouch account. Making one takes about a minute, and they come back to your checkout afterwards |
| **On weekends and US market holidays** | Customers can pay from dollars, but not from stocks |
| **Where it works** | Wherever xStocks are offered. Not for US persons, or in the UK, Canada, Australia or sanctioned countries |

## What it doesn't do

- **No test mode.** Every checkout is for real money. [Try it with one dollar](/developers/quickstart#6-try-it-with-one-dollar) before your customers do.
- **No refund call.** To refund someone, send them a payment from your Pouch account.
- **No saved payment methods.** Customers sign each payment themselves, so you can't charge them again later.

## Start here

- [Quickstart](/developers/quickstart): from an API key to an order marked paid.
- [Webhooks](/developers/webhooks): the message your server gets when you're paid.
- [API reference](/developers/api): every call, field and error, and the SDK.
- [Security](/developers/security): what each key can do, and how to check a payment yourself.

No website? [Business](/business) in the app makes a code to show customers at the counter.

## Using an AI coding tool?

Give it [usepouch.xyz/llms.txt](/llms.txt), which lists these pages as plain text. Each page also has its own text copy: add `.md` to its address.
