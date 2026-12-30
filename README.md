# Pouch

Spend tokenized stocks on X Layer like cash, from an account protected by post-quantum signatures.

You hold stock. The person you pay gets exact dollars. Pouch sells just enough stock, in the same transaction, to make that happen.

**Status:** in development for the X Layer Post-Quantum Ecosystem Hackathon. Not deployed yet, and not audited. Don't use it with money you can't lose.

## What works

- **Pay:** the recipient always gets dollars, from your cash or by selling a wrapped xStock.
- **Send:** moves the stock or cash itself.
- **Sell:** turns stock into your own cash.
- **Price protection:** you sign the most stock a sale may take. The app refuses to sell when the pool is more than 2% from the issuer's price.

Not built yet: the recovery screen, Activity, Buy, payment links and most of Settings.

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

**1. Site and wallet** (Cloudflare Pages). This works on its own; payments stay off until steps 2 and 3.

```sh
npx wrangler login
npx wrangler pages project create pouch --production-branch main
npm run deploy:web
```

Then add `usepouch.xyz` under the project's custom domains.

**2. Contracts** (X Layer mainnet), from a wallet holding a little OKB. `npm run abi:export` after `forge build` must leave `packages/shared/src/abi` unchanged, or the app will look for the factory at the wrong address.

```sh
cd contracts
forge build
forge script script/Deploy.s.sol --rpc-url xlayer --account <keystore name> --broadcast
```

**3. Relayer** (Cloudflare Worker at `api.usepouch.xyz`). Set `FEE_TO` in `apps/api/wrangler.toml` first. The key belongs to a separate wallet that only pays network fees.

```sh
npm run deploy:api
cd apps/api && npx wrangler secret put RELAYER_PRIVATE_KEY
```

## What was reused

Pouch began as a project by the same author for another chain, which never launched. The brand, the interface components and some shared unit maths come from it. The quantum-safe accounts, the contracts, the relayer, the xStocks support and the payment screens were built for X Layer during the hackathon.

Some documents in `docs/` still describe the earlier version and are being rewritten.
