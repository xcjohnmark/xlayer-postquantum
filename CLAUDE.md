# Pouch: notes for Claude sessions

Pouch lets people spend tokenized stocks (xStocks) on X Layer like cash, from an account that only post-quantum
signatures can move. Four parts: Solidity contracts, a wallet app, an API, and a 0.5% fee. People keep savings here for
years, which is why the key has to outlast today's cryptography. Read before changing anything:

- What and why: `docs/product.md`. How: `docs/technical.md` (its §6 hard rules are law). Build order: `docs/plan.md`.
- What the public reads: `docs/public`, shown at `/docs`. It describes only what works, and links to nothing internal.
- Owner steps (accounts, keys, money): `docs/setup-plan.md`. Brand: `docs/brand.md`. Hackathon form: `docs/submission.md`.

**The hackathon this is for** (co-hosts: X Layer and Pump.fun): products for the post-quantum era that serve real users and
deliver real business value. Lead with the product, spending stocks like cash, and make the post-quantum part easy to
find and true. Rules and deadline: the Hackathon track in `docs/plan.md`.

## Commands

| What | Command |
|---|---|
| Lint, typecheck, unit tests | `npm run check` |
| Contract unit tests | `npm run test:contracts` |
| Live tests: real signatures, verifiers, tokens and pools on mainnet. Sends nothing, costs nothing | `npm run test:live` (run `forge build` in `contracts/` first; optional `XLAYER_RPC_URL`) |
| Export the ABI, bytecode and addresses to `packages/shared` after a contract change | `cd contracts && forge build && cd .. && npm run abi:export` |
| Wallet app: static export, `_headers`, `sw.js`, then the secrets scan | `npm run build:web` |
| Wallet app in development | `npm run dev -w @app/web` |
| Relayer locally | `npm run dev -w @app/api` |
| Wallet with the component gallery at `/gallery` | `NEXT_PUBLIC_GALLERY=1 npm run build -w @app/web` |
| Regenerate the app's icons after a design change | `node apps/web/scripts/icons.mjs` |
| Measure the colours after changing a token | `node docs/brand/system/build/contrast.mjs` |
| See the approved design | open `docs/brand/v2/index.html` |

Toolchain: Node 22+, Foundry 1.10.1 (`~/.foundry/bin`), Solidity 0.8.39 with via-IR. After cloning:
`git submodule update --init --recursive`, then `npm install`.

## Layout

`contracts/` the account and its factory (Foundry) · `packages/shared` addresses, ABI, signing, unit maths and domain
rules used by everything · `packages/sdk` what a business's server installs · `apps/api` the relayer: a light
Cloudflare Worker in front of Durable Objects that do the work (technical.md §12.1) · `apps/web` the wallet and the
website · `apps/web/content/developers` the developer guide's words (tests run every sample in it) · `tests/live` checks
against mainnet · `scripts/` checks of the deployment, prices and usage, key making and
lint rules · `vendor/xlayer-sdk` OKX's post-quantum library.

`docs/brand/system` the tokens, components, icons and stock logos the app imports as they are (change the design there
first) · `docs/brand/v2` the approved design · `docs/brand/v1` the old one, for history only.

## Hard rules (technical.md §6), the short version

- R1–R5 Amounts, prices and rates are integers: `bigint` in TypeScript, decimal strings in JSON and TEXT columns.
  Never a JS `number`. Every field names its unit (`rawAmount`, `usdcRaw`, `priceE8`, `multiplierWad`). Shares are for
  display only. Chainlink prices one wrapped token (rate included); the issuer prices one share.
- R6–R8 Round against the payer by one unit at most, never against the recipient. Multiply before dividing.
- R9–R12 Identify tokens only by address (the reviewed list in `addresses.ts`), never by ticker. Lowercase storage,
  checksummed display. Never send to a token, a pool, the factory or zero. Chain ID 196 everywhere.
- R13–R16 Never convert on a stale, paused, frozen or non-positive price. Time is `block.timestamp`. Market open needs
  the calendar and freshness. Every instruction expires.
- R17–R22 Only the user's post-quantum signature moves funds. The preview is built from the exact instruction being
  signed. No standing approvals. Exactly-once `paymentId`. Simulate before sending; only the account's own `Paid`
  event in a receipt means paid.
- R23–R25 The relayer's key holds a little OKB and can't touch user funds. API keys stay server-side. No personal data
  to third parties.

## Working rules

- The specs win. If code needs a different rule, change the spec first (logged decision), then the code.
- **Accounts can't be upgraded.** Anything the first release needs from the contract goes in before mainnet deployment
  (plan 1.6 to 1.9).
- The owner does everything that needs an account, a key, a signature or money. Never ask for a secret in chat.
- Say "quantum-safe" only about who can move money out of an account (`docs/brand.md` §1.7).
- No AI agents or AI-driven automation in the product. Rule-based programs that execute terms a user signed are fine.
- No dates, durations or deadline schedules in plans and docs, apart from the hackathon's own deadline.
- Commit with explicit paths; other sessions may be editing the same folder. This repository is public: commit with the
  owner's GitHub no-reply address.

## Working with the owner

- Check before asking: read `docs/brand.md` §13 (decision log) and `docs/plan.md` first. Don't reopen settled choices.
  When a decision lands, close its open question straight away.
- When the owner gives a public value or a decision, record it in `docs/plan.md`. Secrets never go there.
