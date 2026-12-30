# Pouch

Spend tokenized stocks on X Layer like cash, from an account protected by post-quantum signatures.

You hold stock. The person you pay gets exact dollars. Pouch sells just enough stock, in the same transaction, to make that happen.

**Status:** in development for the X Layer Post-Quantum Ecosystem Hackathon. The site is live at [usepouch.xyz](https://usepouch.xyz); the contracts and relayer are not deployed yet, so payments are off. Not audited. Don't use it with money you can't lose.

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

**2. Contracts** (X Layer mainnet), from a wallet holding a little OKB (about 0.00015 OKB of gas). The script must print the same factory address as `packages/shared/src/abi/quantumAccount.ts`, or the app will look for it in the wrong place.

```sh
cd contracts
forge script script/Deploy.s.sol --rpc-url xlayer --account <keystore name> --broadcast
```

**3. Relayer** (Cloudflare Worker at `api.usepouch.xyz`). Set `FEE_TO` in `apps/api/wrangler.toml` first. The key belongs to a separate wallet that only pays network fees.

```sh
npm run deploy:api
cd apps/api && npx wrangler secret put RELAYER_PRIVATE_KEY
```

## What was reused

Pouch began as a project by the same author for another chain, which never launched. The brand, the interface components and some shared unit maths come from it. The quantum-safe accounts, the contracts, the relayer, the xStocks support and the payment screens were built for X Layer during the hackathon.
