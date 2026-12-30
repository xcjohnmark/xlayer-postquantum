# Pouch

Spend tokenized stocks on X Layer like cash, from an account protected by post-quantum signatures.

You hold stock. The person you pay gets exact dollars. Pouch sells just enough stock, in the same transaction, to make that happen.

**Status:** in development for the X Layer Post-Quantum Ecosystem Hackathon. Not deployed yet, and not audited. Don't use it with money you can't lose.

## What works

- **Pay:** the recipient always gets dollars: from your cash, from one xStock in either form, or from everything you hold in one signed payment.
- **Send:** moves the stock or cash itself.
- **Sell:** turns stock into your own cash.
- **Swap:** turns one stock into another in one signed step, with one fee.
- **Activity:** money in and out, read from X Layer itself, with a receipt for each payment.
- **Recovery:** a saved code replaces a lost key after 3 days. The owner is warned, and can stop it.
- **Price protection:** you sign the most stock a sale may take. The app refuses to sell when the pool is more than 2% from the issuer's price.

Not built yet: Buy, payment links and most of Settings.

## How post-quantum signing is used

Each account is a smart contract that only moves money for a valid **ML-DSA-65** signature, checked by X Layer's own verifier precompile. A separate **SLH-DSA-SHA2-128s** recovery key can replace the signing key. No elliptic-curve key can move an account's money.

A relayer submits signed payments and pays the network fee. It uses an ordinary key for that, but it can't change a payment: the signature covers every field.

## Layout

| Folder | What |
|---|---|
| `contracts/` | `QuantumAccount`, its factory and the precompile wrapper (Foundry) |
| `packages/shared` | Addresses, unit maths, keys and message formats |
| `apps/api` | The relayer (Cloudflare Worker) |
| `apps/web` | The wallet (Next.js static export) |
| `tests/live` | Checks real signatures and sales against X Layer mainnet's state, without sending a transaction |

## Run the checks

Needs Node 22 or newer and Foundry.

```sh
git submodule update --init --recursive
npm install
npm run lint
npm run typecheck
npm test
npm run test:contracts
npm run test:live
npm run build:web
```

## What was reused

Pouch began as a project by the same author for another chain, which never launched. The brand, the interface components and some shared unit maths come from it. The quantum-safe accounts, the contracts, the relayer, the xStocks support and the payment screens were built for X Layer during the hackathon.
