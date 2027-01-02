# Pouch

Spend tokenized stocks on X Layer like cash, from an account protected by post-quantum signatures.

You hold stock. The person you pay gets exact dollars. Pouch sells just enough stock, in the same transaction, to make that happen.

**Status:** in development for the X Layer Post-Quantum Ecosystem Hackathon. The site is live at [usepouch.xyz](https://usepouch.xyz); the contract is on X Layer mainnet, the relayer is running, and a payment can be up to $250. The first real payments are still to come. Not audited. Don't use it with money you can't lose.

## What works

- **Pay:** the recipient always gets dollars: from your cash, from one xStock in either form, or from everything you hold in one signed payment.
- **Send:** moves the stock or cash itself.
- **Sell:** turns stock into your own cash.
- **Swap:** turns one stock into another in one signed step, with one fee.
- **Activity:** money in and out, read from X Layer itself, with a receipt for each payment.
- **Charts:** how the market moved what you hold, and each stock's price, worked out on the device from X Layer's own past blocks.
- **Bring your stocks:** connect OKX Wallet once, tick what to move, and confirm each move there. Pouch then lets go of it.
- **Hidden amounts:** one tap puts your balance away on every screen.
- **Buy:** turns cash into stock.
- **Request:** a link or QR code, signed by the account it pays. The payer's app checks the signature on their device, so nobody can change who gets paid. Someone without Pouch can pay from any wallet.
- **Names:** be paid as `@ada`. The account signs its name, and the payer's device checks that signature before using it.
- **Business payments:** checkouts tied to a profile the business signed, taken in person or on a website, with API keys, signed webhooks and [an SDK](packages/sdk/README.md). The guide is at [usepouch.xyz/developers](https://usepouch.xyz/developers).
- **Notices:** money in and out, and security warnings, on the device and in a list in the app.
- **Recovery:** a saved code replaces a lost key after 3 days. The owner is warned, and can stop it.
- **Price protection:** you sign the most stock a sale may take. The app refuses to sell when the pool is more than 2% from the issuer's price, or Chainlink's.
- **Honest limits:** $250 a payment while Pouch is new. No stock trading in countries where xStocks aren't offered, on weekends or US market holidays, or whenever the issuer gives no price. Paying from dollars, and sending a stock as it is, still work then.

What needs the relayer (payments, requests, names, notices and business payments) is built and tested, and waits for it to go online.

Not built yet: weekend trading, and bringing stocks in from wallets other than OKX Wallet. [docs/plan.md](docs/plan.md) has the full list.

## How post-quantum signing is used

Each account is a smart contract that only moves money for a valid **ML-DSA-65** signature, checked by X Layer's own verifier precompile. A separate **SLH-DSA-SHA2-128s** recovery key can replace the signing key. No elliptic-curve key can move an account's money.

Payment requests are signed with the same key. The relayer asks X Layer's verifier before it stores one, and the payer's app checks it again with OKX's `xlayer-pqc` library.

A relayer submits signed payments and pays the network fee. It uses an ordinary key for that, but it can't change a payment: the signature covers every field.

## Check it yourself

| Claim | How to check |
|---|---|
| X Layer's own verifier accepts these signatures and refuses altered ones | `npm run test:live`: real signatures, real verifier, real tokens and pools on mainnet's state. It sends nothing and costs nothing |
| Only the account's key moves money | `npm run test:contracts`, and [contracts/REVIEW.md](contracts/REVIEW.md), which lists each rule beside the test that proves it |
| Nobody can change a payment request | `packages/shared/test/request.test.ts` |
| Nobody can point a name at another account | `apps/web/test-node/names.test.ts` |
| The deployed contract (`0x493730b1b8e65fbba7a241252196f386eb112556`) is this code | `cd contracts && forge build`, then `node scripts/checks/deployed.mjs` at the root |
| The usage numbers are real | [usepouch.xyz/numbers](https://usepouch.xyz/numbers) links every transaction. `scripts/checks/numbers.mjs` rebuilds the page from the chain |

## Layout

| Folder | What |
|---|---|
| `contracts/` | `QuantumAccount`, its factory and the precompile wrapper (Foundry) |
| `packages/shared` | Addresses, unit maths, keys and message formats |
| `packages/sdk` | What a business installs on its server |
| `apps/api` | The relayer and API (Cloudflare Worker, Durable Objects and D1) |
| `apps/web` | The wallet and the website (Next.js static export) |
| `tests/live` | Checks real signatures and sales against X Layer mainnet's state, without sending a transaction |
| `scripts/` | Checks of the deployed contract, real usage and prices; key making; lint rules |
| `docs/` | The product, technical and build plans, the brand, and the owner's setup steps |
| `vendor/xlayer-sdk` | OKX's post-quantum library (git submodule) |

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

## Deploy

Hosting is Cloudflare's free plan. `usepouch.xyz` must be a zone in the account: add it there, then change its nameservers at the registrar.

**1. Site and wallet** (a Cloudflare Worker that only serves files, built from GitHub). This works on its own; payments stay off until steps 2 and 3. In the Cloudflare dashboard, create a Worker from this repository:

| Setting | Value |
|---|---|
| Production branch | `main` |
| Build command | `npm run build:web` |
| Deploy command | `npx wrangler deploy` |
| Root directory | leave empty |

Every push to `main` then deploys. `wrangler.toml` connects `usepouch.xyz`; if the deploy fails with code 100117, delete the old DNS record for that name first.

**2. Contracts** (X Layer mainnet), from a wallet holding a little OKB (about 0.00015 OKB of gas). [contracts/DEPLOY.md](contracts/DEPLOY.md) is the checklist. The script must print the same factory address as `packages/shared/src/abi/quantumAccount.ts`, or the app will look for it in the wrong place.

```sh
cd contracts
forge script script/Deploy.s.sol --rpc-url xlayer --account <keystore name> --broadcast
```

**3. Relayer** (Cloudflare Worker at `api.usepouch.xyz`). The key belongs to a separate wallet that only pays network fees. Set these first:

| Setting | Where | What |
|---|---|---|
| `FEE_TO` | `apps/api/wrangler.toml` | The wallet that receives the 0.5% fee |
| `FEE_TO_ADDRESS` | `packages/shared/src/addresses.ts` | The same address, built into the app, which signs nothing until it is set |
| `INDEX_FROM` | `apps/api/wrangler.toml` | The block the contract was deployed in |
| `VAPID_PUBLIC_KEY` | `apps/api/wrangler.toml` | Printed by `scripts/keys/vapid-keys.mjs`; needed only for notices |

```sh
npm run deploy:api
cd apps/api && npx wrangler secret put RELAYER_PRIVATE_KEY
```

`VAPID_PRIVATE_KEY` (notices) and `WEBHOOK_SECRET` (business webhooks) are secrets too: [docs/setup-plan.md](docs/setup-plan.md), Phase 5. Payments work without them. Last, set the repository variable `API_LIVE` to `1`, which starts the hourly health check.

## What was reused

Pouch began as a project by the same author for another chain, which never launched. The brand, the interface components and some shared unit maths come from it. The quantum-safe accounts, the contracts, the relayer, the xStocks support and the payment screens were built for X Layer during the hackathon.
