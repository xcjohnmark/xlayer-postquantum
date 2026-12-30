# Pouch: Setup Plan

> **Version:** 0.1 · 10 December 2026
> **Goal:** take Pouch from the specs (`product.md`, `technical.md`) to a live launch on Base mainnet, on a **$0/month** hosting budget (technical.md §1.4 L9, §18.2).
> **Who does what:** **You** = the owner. **Me** = Claude, working in this project folder.

---

## Ground rules for working together

- **You own every account, key and signature.** I never create accounts, type passwords or API keys, hold a private key, or sign a transaction. When a step needs one of these, I prepare everything and tell you exactly what to click or run.
- **Secrets never go in chat or in files.** You enter them yourself, either in a dashboard or with `wrangler secret put NAME`, which prompts for the value in your terminal. Code reads them from the environment.
- **Anything that costs money or touches mainnet waits for your yes**, each time.
- **I build and test; you approve.** Each phase ends with something you can see working before we move on.

## What this costs

| Item | Cost |
|---|---|
| Hosting, database, API, cron (Cloudflare free) | $0/month |
| RPC (CDP Node free, Alchemy free) | $0/month |
| Domain `usepouch.xyz` | Already paid; yearly renewal at Pxxl |
| **ETH on Base for deploying the contract and creating the Safes** | **About $1–3, one-off.** Base gas is fractions of a cent per transaction, but deploying a contract and three Safes is a few dozen transactions. **This can't be free** |
| **Small real amounts for the final mainnet test** | **About $5–10** of USDC plus a small c-stock position. It stays yours: it only moves between your own wallets and test payments to yourself, minus fees and gas of a few cents |

---

## Phase 0 · Accounts (you)

Create these with your own email. None of them needs a card on the free plan. If any one asks for a card, stop and tell me.

| # | Account | What to do there | What to give me (never secrets) |
|---|---|---|---|
| 0.1 | **GitHub** | Create an account if you don't have one. Create a **private** repository `pouch` | The repository URL |
| 0.2 | **Cloudflare** (dash.cloudflare.com) | Sign up for the free plan | Tell me when done |
| 0.3 | **Coinbase Developer Platform** (portal.cdp.coinbase.com) | Create a project "Pouch". Then: (a) under **Embedded Wallets**, add allowed domains `https://usepouch.xyz` and `http://localhost:3000`; (b) create a **Client API key**; (c) note the **Project ID** | The Project ID (it's public, used in the browser). **Keep the API key to yourself** |
| 0.4 | **Base Builder Code** (dashboard.base.org) | Settings → Project Settings → Builder Code. Register one for Pouch | The code (`bc_…`; it's public) |
| 0.5 | **Alchemy** (alchemy.com) | Free account. Create an app on **Base Mainnet** | Tell me when done; keep the API key to yourself |
| 0.6 | **Sentry** (optional) | Free developer plan, project type "Cloudflare Workers" | The DSN (fine to share) |
| 0.7 | **GitHub settings** (your `pouch` repository) | (a) Settings → Secrets and variables → Actions: add `BASE_RPC_URL` = your Alchemy app's Base Mainnet URL. The pinned-block fork tests read old blocks, so it must serve historical state; I'll confirm on the first run. (b) Branch protection on `main` (pull requests, CI must pass), if your plan offers it for a private repository; if it needs a paid plan, skip it | Tell me when done. The URL contains your key, so it goes only into the GitHub secret |
| 0.8 | **WalletConnect** developer dashboard (the company also uses the name Reown) | Free project for the WalletConnect connector | The project ID (it's public) |

Not needed at launch: 0x (Aero is the main route), a paid RPC, Pxxl hosting.

## Phase 1 · Domain (you, with my instructions)

1. In Cloudflare: **Add a domain** → `usepouch.xyz` → Free plan. Cloudflare shows two nameservers.
2. In Pxxl's domain panel: replace the nameservers for `usepouch.xyz` with Cloudflare's two.
   - **If Pxxl has no nameserver setting**, tell me. We'll use `app.usepouch.xyz` with a CNAME record instead (technical.md T16c).
3. Wait until Cloudflare shows the domain as **Active**. Nameserver changes can take a while to spread; nothing else in the plan waits on it except Phase 6.

## Phase 2 · Your admin wallets (you)

These hold admin power over the router and receive Pouch's fees (technical.md §9.1, L2).

1. Set up **three separate signer wallets**:
   - **Phone:** a mobile wallet app (for example Coinbase Wallet / Base App).
   - **Laptop:** a browser-extension wallet in a **browser profile used only for Pouch admin**.
   - **Offline:** a third wallet whose recovery phrase you **write on paper** and store safely. You use it only to replace a lost device.
2. Put about **$1–3 of ETH on Base** in the laptop wallet. It pays for the Safes and the contract deployment.
3. Pause here. I'll give you exact instructions in Phase 4: creating the Safes happens at app.safe.global, and the addresses need to be ready before deployment.

**Never** paste any recovery phrase into a website, a chat (including this one) or a file on your computer.

## Phase 3 · Project foundation (me) · in this folder

**Status (11 Dec 2026):** git is initialised; the layout, `packages/shared` (addresses and unit maths, 26 tests passing), lint, typecheck and the CI workflow are in place. Foundry 1.10.1 and Base's fork (v1.5.1, Denim) are installed; `contracts/` builds with Solidity 0.8.39, OpenZeppelin 5.7.0 and base-std v2.0.0-Denim; 3 unit tests and 3 mainnet fork tests pass. The first commit is pushed to your private GitHub repository.

1. With your OK, initialise git and connect your GitHub repository.
2. Create the project layout:
   ```
   contracts/      Foundry: PouchRouter, tests (mocks + mainnet fork)
   apps/web/       Next.js static PWA + pay page → Cloudflare Pages
   apps/api/       One Cloudflare Worker: Hono API, cron, queue consumer
   packages/sdk/   @pouch/sdk (TypeScript)
   packages/shared/ Addresses, ABIs, unit helpers (bigint only, R1–R9)
   docs/           product.md, technical.md, this plan
   ```
3. Tooling: npm workspaces (built into Node, nothing global to install), TypeScript, Biome (lint/format), Vitest, Foundry 1.10.1 plus Base's fork (`base-forge` v1.5.1, Denim), Wrangler.
4. CI on GitHub Actions (free for private repos up to 2,000 minutes/month): typecheck, lint, unit tests, Solidity tests.
5. A `.env.example` listing every variable without values, and `.gitignore` rules so secrets can't be committed.

**You see:** the repository on GitHub with green CI.

## Phase 4 · The contract (me builds and tests; you deploy) · the critical path

1. ✅ **Done 11 Dec 2026: the B20 executor policy check (technical.md T1) passed for all 13 Tier 1 stocks** (`scripts/checks/`). It is rerun against the real router address after deployment.
   Also confirmed in Solidity on a mainnet fork with Base's Foundry (`contracts/test/fork/ExecutorPolicy.fork.t.sol`): a newly deployed contract pulls, delivers with a memo and returns NVDAc and AAPLc, and the exact `InsufficientAllowance` error reaches the caller.
   Original step: **first test, before anything else: the B20 executor policy.** On a mainnet fork, check that a contract like PouchRouter is allowed to move each Tier 1 c-stock. **If this fails, the router design has to change**, so it comes first.
2. Write `PouchRouter` exactly to technical.md §9: `pay`, `swap`, `send`, the 0.5% fee (§9.5a), the timelock, the guardian pause, `rescue`.
3. Tests:
   - unit tests with base-std mocks;
   - fork tests against the real NVDAc/AAPLc pools and Chainlink feeds;
   - fuzz and invariant tests ("router balance never changes", "fee never exceeds 1%");
   - gas snapshots (T12).
4. A free automated review: Slither, plus a written self-review against §16 and every hard rule in §6.
5. **You create the Safes** at app.safe.global, with the signers from Phase 2:
   - **Admin:** 2-of-3.
   - **Treasury:** 2-of-3.
   - **Guardian:** 1-of-1, on the phone.

   Send me the three Safe addresses (public).
6. I prepare the deployment script and a written checklist. We rehearse the full deployment on a fork together.
7. **You deploy** by running one command that I give you; it signs with your laptop wallet. I verify the contract on Basescan and Sourcify.

**You see:** the router on Basescan, owned by your timelock, with your Safes in the right roles.

## Phase 5 · Backend on Cloudflare (me, with three steps from you)

1. **You** run `npx wrangler login` once. It opens Cloudflare in your browser and you approve. After that I can create resources and deploy on your account, and I'll ask before each deploy.
2. I create the D1 database (location hint Western Europe), the queue and the Worker. I write the schema (amounts as TEXT, technical.md §14.2) and migrations.
3. I build the API:
   - sign-in (SIWE);
   - token list and prices (on demand);
   - quotes with simulation;
   - requests and names (EIP-712);
   - the receipt-report endpoint;
   - the Alchemy webhook receiver;
   - the paymaster proxy;
   - compliance (US IP block, attestation).
4. I build the cron jobs (technical.md §12.11): the one-minute indexer, five-minute depth/FX and daily jobs.
5. **You** enter the secrets in your own terminal, inside `apps/api`, one at a time. Each one goes straight into Cloudflare; none is shown in chat or saved in a file:
   - `npx wrangler secret put ALCHEMY_RPC_URL`: your Alchemy Base mainnet URL (it contains the key).
   - `npx wrangler secret put ALCHEMY_WEBHOOK_SIGNING_KEY`: the signing key of the Address Activity webhook you create in the Alchemy dashboard (pointed at `https://api.usepouch.xyz/v1/hooks/alchemy`). Its id (`wh_…`, not secret) goes in `wrangler.toml` as `ALCHEMY_WEBHOOK_ID`.
   - `npx wrangler secret put ALCHEMY_NOTIFY_TOKEN`: the auth token at the top of Alchemy's Webhooks page, so new Pouch addresses are added to that webhook.
   - `node ../../scripts/keys/vapid-keys.mjs | npx wrangler secret put VAPID_PRIVATE_KEY`: creates the push key pair on your machine and stores the private half. Paste the public key it prints into `wrangler.toml` as `VAPID_PUBLIC_KEY`.
   - `node ../../scripts/keys/random-key.mjs | npx wrangler secret put WEBHOOK_KEY` and the same for `SESSION_PEPPER`.
   - `npx wrangler secret put SANCTIONS_API_KEY`: your Chainalysis sanctions API key.
6. **You** add one Cloudflare WAF rate-limiting rule in the dashboard with the values I give you (per-IP limits without using the database, technical.md §13.1).
7. We check every route against the free-tier limits: under 10 ms CPU, at most 50 outbound requests (T16a).

**You see:** `api.usepouch.xyz/v1/health` live, and real prices for Tier 1 stocks.

## Phase 6 · The wallet app (me)

1. Onboarding with the two paths (L5): "I already have a wallet" (Coinbase smart wallet / Base App, MetaMask, Rabby, WalletConnect) and "Create a new wallet" (CDP Embedded Wallet). No field for a recovery phrase, ever.
2. Home, holdings, Spendable now, Receive / Add money, the network-fee check (L8), and the transaction decoder plus confirm screen (§10.8).
3. Pay, Send, Request, Scan, Buy, Sell, Swap, Activity, receipts and charts (charts computed on the device).
4. Security headers (`_headers`), PWA install, push notifications.
5. Deployed to Cloudflare Pages at `usepouch.xyz`, with preview links for every branch.

**You see:** the app on your phone, connected to your own wallet.

## Phase 7 · Real-money rehearsal (you act, I watch the logs)

With the router's caps set low and only your own addresses:

1. Connect your phone wallet. Add $5 USDC and a small c-stock position.
2. Run each flow once, sending to your own second wallet:
   - pay cash from stock;
   - send a stock as is;
   - buy;
   - sell;
   - swap;
   - a request paid by the other wallet;
   - after-hours pay (on a weekend).
3. Check each receipt, the fee in the treasury Safe, and that the router's balance stays at zero.
4. Test the guardian pause and unpause.

## Phase 8 · Before opening to users (both)

- [ ] T1 executor-policy test passed for every allowlisted stock
- [ ] All Phase 7 flows passed on mainnet
- [ ] Router caps and daily limits set low (L1)
- [ ] Chainlink contacted about production use of the NAV feeds (technical.md §19 #20)
- [ ] Usage alerts at 70% of free limits working (§18.4)
- [ ] Disclosures, terms and privacy page published (product.md §10); a lawyer's review if at all possible
- [ ] `SECURITY.md` with a contact address
- [ ] Weekly D1 export routine agreed
- [ ] Independent audit: not affordable now. Launch with low caps and raise them only after (a) weeks of clean operation and (b) an audit once fees can pay for one

---

## Order and dependencies

```text
Phase 0 (accounts) ─┬─> Phase 1 (domain) ───────────────┐
                    ├─> Phase 3 (foundation) ─> Phase 4 ─┼─> Phase 7 ─> Phase 8
Phase 2 (wallets) ──┘          └─> Phase 5 ─> Phase 6 ───┘
```

Phase 3 and the first step of Phase 4 (the T1 fork test) need **no accounts**, so I can start them right away. The fork test uses Base's public RPC, which is rate limited. If it's too slow, it waits for your CDP project from step 0.3.
