# Pouch: Setup Plan

> **Version:** 1.0 · 30 December 2026
> **Goal:** take Pouch from this repository to live on **X Layer mainnet**, on a **$0/month** hosting budget (technical.md §1.4 L9, §18.2).
> **Who does what:** **You** = the owner. **Me** = Claude, working in this project folder. The build itself is in [plan.md](plan.md); this file covers accounts, keys, money and the steps only you can do.

---

## Ground rules for working together

- **You own every account, key and signature.** I never create accounts, type passwords or API keys, hold a private key, or sign a transaction. When a step needs one of these, I prepare everything and tell you exactly what to click or run.
- **Secrets never go in chat or in files.** You enter them yourself, either in a dashboard or with `npx wrangler secret put NAME`, which asks for the value in your terminal.
- **Anything that costs money or touches mainnet waits for your yes**, each time.
- **I build and test; you approve.** Each phase ends with something you can see working before we move on.

## What this costs

| Item | Cost |
|---|---|
| Hosting, database, API, scheduled jobs (Cloudflare free) | $0/month |
| RPC (X Layer's public one, plus a free provider plan) | $0/month |
| Domain `usepouch.xyz` | Already paid; yearly renewal at Pxxl |
| **OKB for deploying the contracts** | **Cents, once.** At today's price the deployment costs about a cent. $0.50 leaves plenty to spare |
| **OKB for the relayer** | Pouch pays users' network fees: about **$0.001 a payment**. Start with $1, which covers about a thousand, and top it up |
| **Small real amounts for your own first payments** | **About $3** of USDG or USDC. The smallest purchase is $1.00. It stays yours: it moves between your own accounts, minus fees and a few cents of trading cost |

---

## Phase 0 · Accounts (you)

None of them needs a card on the free plan. If one asks for a card, stop and tell me.

| # | Account | What to do there | What to tell me (never secrets) |
|---|---|---|---|
| 0.1 | **GitHub** | Done: `xcjohnmark/xlayer-postquantum` (public) | n/a |
| 0.2 | **Cloudflare** (dash.cloudflare.com) | Done: the free plan. If you haven't yet, turn on two-factor sign-in: whoever controls this account controls the website | n/a |
| 0.3 | **An RPC provider for X Layer** | I'll compare free plans and give you one name (technical.md T8). Create an app for X Layer mainnet | Tell me when done; the URL contains a key, so keep it to yourself |

You don't need a wallet-connection or email-login service: a Pouch account is made on the user's device, by the user, and OKX Wallet is reached directly when someone brings their stocks in. There is nothing to sign up for.

## Phase 1 · Domain (you, with my instructions)

**Done:** the domain is active and the app is live at `usepouch.xyz`. The steps are kept for reference.

1. In Cloudflare: **Add a domain** → `usepouch.xyz` → Free plan. Cloudflare shows two nameservers.
2. In Pxxl's domain panel: replace the nameservers for `usepouch.xyz` with Cloudflare's two.
   - **If Pxxl has no nameserver setting**, tell me. We'll use `app.usepouch.xyz` instead.
3. Wait until Cloudflare shows the domain as **Active**.

**Do this before anyone makes a real account.** Passkeys belong to the exact web address they were made on. Changing the address later would lock people out (technical.md §10.11).

## Phase 2 · Your two wallets (you)

Pouch's contracts have no admin, so there is no admin key to protect. You need two ordinary wallets, for example two accounts in OKX Wallet:

| Wallet | What it does | What to put in it |
|---|---|---|
| **Fee wallet** | Receives Pouch's 0.5%. Its address is public. Its key never goes near a server | Nothing. Send me the **address** |
| **Relayer wallet** | Pays the network fee for every payment. **Make a new wallet only for this**: its private key goes into Cloudflare as a secret | About $1 of OKB on X Layer, topped up as needed |

The relayer wallet also deploys the contracts, so only one key ever leaves your wallet app. The deployer has no special rights afterwards.

**Done:** the fee wallet is `0x65ae77a747c666e43278ec7d905379407de26b3f` and the relayer wallet is `0x88690c9a75a7db52c0a1d5a2cd8a4286db137d56`. OKX Wallet writes the same addresses with `XKO` in place of `0x`.

**Never** paste a recovery phrase or a private key into a website, a chat (including this one) or a file.

## Phase 3 · Project foundation (me)

Done: the repository, the shared library, the contracts, the relayer, the app and their tests. CI runs on GitHub on every push, and the live tests daily (plan 0.1.3).

## Phase 4 · The contracts (I build and test; you deploy)

1. **Done:** the account contract is finished, reviewed, approved by you and frozen as the tag `account-v1` (plan 1.9). Accounts can't be upgraded, so nothing in it changes from here. [contracts/DEPLOY.md](../contracts/DEPLOY.md) is the checklist for the next steps.
2. **Done.** You store the relayer wallet's key in Foundry's encrypted keystore, once. It asks for the key and for a password, in your own terminal:

   ```powershell
   & "$HOME\.foundry\bin\cast.exe" wallet import pouch-relayer --interactive
   ```

3. A rehearsal that sends nothing. Run it in the `contracts` folder:

   ```powershell
   & "$HOME\.foundry\bin\forge.exe" script script/Deploy.s.sol --rpc-url xlayer --account pouch-relayer
   ```

   It prints the factory's address. It must equal `FACTORY_ADDRESS` in `packages/shared/src/abi/quantumAccount.ts`.
4. **Done: it is live, in block 80139249.** You deploy. The same command with `--broadcast`:

   ```powershell
   & "$HOME\.foundry\bin\forge.exe" script script/Deploy.s.sol --rpc-url xlayer --account pouch-relayer --broadcast
   ```

5. I check the deployed code against this repository and run the live tests again (done), and prepare its source for OKLink.

**You see:** Pouch's factory on OKLink, with its source.

## Phase 5 · The API and relayer on Cloudflare (me, with three steps from you)

1. **You** run this once in the `apps/api` folder. It opens Cloudflare in your browser and you approve:

   ```powershell
   npx.cmd wrangler login
   ```

2. I set the public settings in `apps/api/wrangler.toml`: `APP_ORIGIN = "https://usepouch.xyz"`, `RPC_URL`, `FEE_TO` = your fee wallet's address, and `INDEX_FROM` = the block the contract was deployed in. The same fee address goes into the app, as `FEE_TO_ADDRESS` in `packages/shared/src/addresses.ts`: the app signs nothing until it is there, and refuses a server that names another.
3. **You** pass on the relayer wallet's private key. It asks for the wallet's password in Foundry's keystore, and the key
   goes straight into Cloudflare without being shown. Deploy first (step 5), so that the Worker exists:

   ```powershell
   cmd /c "%USERPROFILE%\.foundry\bin\cast.exe wallet private-key --account pouch-relayer | npx wrangler secret put RELAYER_PRIVATE_KEY"
   ```

   Don't use PowerShell's own pipe for keys: Windows PowerShell can put an invisible character in front, and the stored
   key is then broken. `cmd` passes it on untouched. `npx.cmd` is needed because Windows PowerShell blocks `npx.ps1`.

4. **You** make the key that signs notices to people's phones. The private half goes straight into Cloudflare; send me only the `VAPID_PUBLIC_KEY` line it prints, which is public:

   ```powershell
   cmd /c "node ../../scripts/keys/vapid-keys.mjs | npx wrangler secret put VAPID_PRIVATE_KEY"
   ```

   Do the same for the secret that signs messages to businesses. Nothing is printed, and nobody needs to see it:

   ```powershell
   cmd /c "node -e process.stdout.write(require('crypto').randomBytes(32).toString('hex')) | npx wrangler secret put WEBHOOK_SECRET"
   ```

5. With your yes, I deploy and connect `api.usepouch.xyz`.
   Then set the repository variable `API_LIVE` to `1` on GitHub (Settings, Secrets and variables, Actions, Variables). It starts the hourly health check, and GitHub emails you if the relayer's OKB runs low.

**You see:** `https://api.usepouch.xyz/v1/relay` answering that payments are on.

## Phase 6 · The app (me)

**Done.** Payments stay off until Phases 4 and 5 are finished.

1. With your yes, I deploy the app to a Cloudflare Worker at `usepouch.xyz`. After that, every push to `main` deploys by itself.
2. The build gets one public setting: the API's address. It contains no secrets, and a scan checks that every time.

**You see:** the app on your phone.

## Phase 7 · Real-money rehearsal (you act, I watch the results)

With low limits and only your own accounts:

1. Create your account on your phone with a passkey. **Write the recovery code down.**
2. Send it about $3 of USDG or USDC from OKX Wallet or an exchange that supports X Layer, and buy a little stock with it in Pouch. **Never send OKB to a Pouch account:** the app can't send it out yet.
3. Make a second account on your laptop, with a password.
4. Run each flow once between them. Buying, selling, swapping and paying from a stock need a US trading day, and are surest while the US market is open (9:30 to 16:00 in New York): on weekends and US market holidays the app trades no stock.
   - send dollars;
   - pay dollars from a stock;
   - send a stock as it is;
   - sell; buy; swap;
   - make a plain xStock spendable;
   - a request paid by the other account.
5. Start a recovery on the second account, then cancel it. Start it again and finish it after 3 days.
6. I check every receipt, the fees in your fee wallet, and the relayer's balance.

## Phase 8 · Before opening to everyone (both)

- [ ] Contracts frozen, reviewed, deployed and verified on OKLink
- [ ] Every Phase 7 flow correct on mainnet, including a full recovery
- [ ] Low limits per payment and per day
- [ ] The feeds, the issuer's price and the pools watched over a weekend before after-hours selling is on (technical.md T1)
- [ ] Alerts on the relayer's OKB, failed payments and free-plan limits
- [ ] Terms, privacy and disclosures published, including the countries where xStocks aren't offered; a lawyer's review if at all possible
- [ ] `SECURITY.md` with a contact address
- [ ] The app tested on a real iPhone and a real Android phone
- [ ] Independent audit: not affordable now. Launch with low limits and raise them only after weeks of clean running and an audit

---

## Order and dependencies

```text
Phase 0 (accounts) ──> Phase 1 (domain) ──────────────┐
Phase 2 (wallets) ───> Phase 4 (contracts) ───────────┼──> Phase 7 ──> Phase 8
                       Phase 5 (API) ──> Phase 6 (app) ┘
```

**What only you can do, in order:** Cloudflare account and domain, the two wallets, the deployment, the relayer's key, the first real payments.
