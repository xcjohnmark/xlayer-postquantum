# Hackathon submission (draft)

For the form. **[Fill in]** marks what waits for the deployment. Nothing here may claim more than is live when it is sent.

## Short description

Pouch lets you spend tokenized stocks on X Layer like cash, from an account that only post-quantum signatures can move.
You hold Apple; the person you pay gets exact dollars. Pouch sells just enough stock in the same transaction.

## The problem, and who has it

People keep stocks for years. A wallet key made today has to outlast today's cryptography: a public key shown on a chain
now can be attacked later, when quantum computers are strong enough. Holders of tokenized stocks are the clearest case,
because they buy to hold. They also have nowhere to spend them without selling first, moving the dollars and paying
network fees in a third token.

**First users:** people outside the US who hold xStocks or dollars on X Layer, and the people they pay. The person being
paid needs nothing: they open a link.

## How post-quantum technology is used

- **Every payment** needs an ML-DSA-65 signature, checked by X Layer's own verifier precompile inside the account
  contract. No ordinary key can move money, ours included.
- **Recovery** uses a second, different standard: SLH-DSA-SHA2-128s, with a three-day wait the owner can stop.
- **Payment requests** are signed with the same ML-DSA key. The link holds the fingerprint of the request, X Layer's
  verifier checks it when it is made, and the payer's app checks it again on the device. A changed link, or a dishonest
  server, can't redirect a payment.
- **Pouch names** (`@ada`) are signed with that key too, and the payer's device checks it, so a dishonest server can't
  point a name at another account.
- Keys come from a passkey, so nobody handles a 4,000-byte key. Signing uses OKX's `xlayer-pqc` library.
- **What it doesn't cover** is said in the app: X Layer itself and the token issuers still use ordinary signatures.

## Business model

0.5% of each payment, sale, swap or purchase, shown before signing and paid to one address. Pouch pays the network fee,
which is a small fraction of a cent. Businesses take payments the same way, in person or on a website, through checkouts tied to a profile they signed.

## What was made during the event

New: the account contract and its factory, the post-quantum keys, signing and recovery, the relayer, xStocks support,
paying, selling, swapping and buying, requests and pay links, activity and charts read from the chain, bringing stocks in
from OKX Wallet, the checks before signing, notices, signed names, business payments (signed profiles, checkouts, webhooks and an SDK),
and the whole current design.
**Reused** from an earlier project by the same author that never launched: the name, the logo, the first version of the
interface components and some unit maths.

## Team

The form requires this. **[Fill in, owner: names, roles and a contact you are happy to share with the judges]**

## Links

| | |
|---|---|
| App | https://usepouch.xyz |
| Code | https://github.com/xcjohnmark/xlayer-postquantum |
| Factory | `0x493730b1b8e65fbba7a241252196f386eb112556` **[Fill in: OKLink page with the source]** |
| First payments | **[Fill in: transaction links]** |
| Real usage | https://usepouch.xyz/numbers **[Fill in: run `scripts/checks/numbers.mjs`]** |
| Video | **[Fill in]** |

## How to check it

1. `npm run test:live` runs real signatures through X Layer's real verifier, against its real tokens and pools. It sends
   nothing and needs no wallet.
2. `node scripts/checks/deployed.mjs` compares the deployed contract with this code.
3. Or use it: open the app, make an account, ask a friend to pay a request.

## What isn't done

No independent audit. Payments are limited to $250. On weekends and US market holidays, or whenever the issuer gives no
price, stock can't be bought, sold or swapped; paying from dollars and sending a stock as it is still work. Weekend
trading, and bringing stocks in from wallets other than OKX Wallet come next.

## Video script (2 to 3 minutes, on a phone, live app and real money)

Record it while the US market is open (9:30 to 16:00 in New York): shot 3 sells stock.

| Shot | Show | Say |
|---|---|---|
| 1 | Home with a stock and its value | "This is Apple stock on X Layer. I want to buy lunch with it, not sell it first." |
| 2 | A friend's pay link opens: amount, note, address | "My friend sent a request. Their account signed it with a post-quantum key, and my phone just checked that signature." |
| 3 | Pay from Apple, the confirm sheet, passkey | "They get the exact dollars they asked for. I sign the most stock that can be sold. One passkey, no network fee." |
| 4 | Paid, then the transaction on OKLink | "That's one transaction. X Layer's own verifier checked the ML-DSA signature inside it." |
| 5 | The friend's screen: Paid | "They have dollars, and never needed to know it was stock." |
| 6 | Security, then the recovery check | "If I lose my phone, a second kind of post-quantum key brings the account back after three days." |
| 7 | "What it doesn't protect" page | "We say what this doesn't cover, too." |
| 8 | Numbers page | "These are real payments. Check every one yourself." |
