# Pouch: Build Plan

> **Version:** 1.0 · 30 December 2026 · **Status:** the site is live at usepouch.xyz with payments off; the next steps are the contract on X Layer mainnet and the relayer online (§2.2)
> **Companion docs:** [product.md](product.md) (what and why) · [technical.md](technical.md) (how) · [setup-plan.md](setup-plan.md) (owner accounts, keys and money steps) · [brand.md](brand.md) (brand and design decisions) · [design-toolkit.md](design-toolkit.md) (design workflow and skills)
> **Purpose:** the step-by-step build plan for Pouch, from this repository to a public launch on X Layer mainnet. Each stage has one goal and one kind of build work. Stages are split into phases, phases into tasks, and every stage carries its own test cases, reviews, iteration loop and exit gate.
> **Rule:** the specs win. If this plan and `product.md` / `technical.md` disagree, fix the plan. If a spec turns out to be wrong, fix the spec first (as a logged decision), then the plan, then the code.

---

## What Pouch is

**Stocks, spendable like cash.** People hold tokenized stocks (xStocks) on X Layer. Pouch lets them pay anyone straight from those stocks. The person paid gets the exact dollars, or the stock they prefer, in one transaction. Nobody has to sell first, wait for the market to open, or keep a separate cash balance.

**Four parts:**

| Part | What it is | Where |
|---|---|---|
| **1. Solidity contracts** | `QuantumAccount`, the account every user owns, and the factory that creates it. It pays, sells stock to pay exact dollars, and changes or recovers its keys | `contracts/` |
| **2. The wallet app** | Pouch Wallet: a mobile-first web app where people hold, spend, buy and receive | `apps/web/` |
| **3. The API** | Delivers signed payments and pays the network fee; prices, requests, history, webhooks and an SDK for businesses | `apps/api/`, `packages/` |
| **4. The fee** | 0.5% on every outgoing payment, signed by the payer and taken in the same transaction. Receiving is free | technical §9.5 |

**Why it is built quantum-safe.** Stocks are savings. People leave them alone for years, and that is exactly the money a future quantum computer threatens: it could work out an ordinary wallet's private key from what the chain already shows. Cash that is spent this week has little to fear; a pension held for fifteen years does. So a Pouch account never relies on an elliptic-curve key. It obeys only **ML-DSA-65** signatures for everyday use and an **SLH-DSA** key for recovery, both checked by verifiers built into X Layer. That is what makes "spend from your savings" safe to offer, and why Pouch belongs on X Layer.

**Where it runs:** X Layer **mainnet** (chain 196), with real xStocks, real pools and real dollars (USDG, USDC and USDT0). The testnet has no xStocks, so it is used only to check that contracts deploy.

---

## Contents

1. [How to use this plan](#1-how-to-use-this-plan)
2. [Stage map](#2-stage-map)
3. [Baseline: what is in place](#3-baseline-what-is-in-place)
4. [Stage 0: Foundation and ground truth](#stage-0-foundation-and-ground-truth)
5. [Stage 1: The quantum-safe account](#stage-1-the-quantum-safe-account)
6. [Stage 2: Contracts on X Layer mainnet](#stage-2-contracts-on-x-layer-mainnet)
7. [Stage 3: Shared domain core](#stage-3-shared-domain-core)
8. [Stage 4: Backend platform and relayer](#stage-4-backend-platform-and-relayer)
9. [Stage 5: Pricing, quoting and compliance](#stage-5-pricing-quoting-and-compliance)
10. [Stage 6: Requests, receive preferences and names](#stage-6-requests-receive-preferences-and-names)
11. [Stage 7: Indexer, settlement and delivery](#stage-7-indexer-settlement-and-delivery)
12. [Stage 8: Design system and app shell](#stage-8-design-system-and-app-shell)
13. [Stage 9: Accounts, onboarding and home](#stage-9-accounts-onboarding-and-home)
14. [Stage 10: Transaction pipeline: Send and Pay](#stage-10-transaction-pipeline-send-and-pay)
15. [Stage 11: Conversions and after-hours](#stage-11-conversions-and-after-hours)
16. [Stage 12: Requests, scan and the pay page](#stage-12-requests-scan-and-the-pay-page)
17. [Stage 13: Activity, receipts, notifications and settings](#stage-13-activity-receipts-notifications-and-settings)
18. [Stage 14: Market data and charts](#stage-14-market-data-and-charts)
19. [Stage 15: Developer platform](#stage-15-developer-platform)
20. [Stage 16: Hardening and stress testing](#stage-16-hardening-and-stress-testing)
21. [Stage 17: Mainnet rehearsal and launch](#stage-17-mainnet-rehearsal-and-launch)
22. [Website track](#website-track-usepouchxyz-screens-to-try-link-previews)
23. [Hackathon track](#hackathon-track)
24. [Appendix A: Spec traceability](#appendix-a-spec-traceability)
25. [Appendix B: Decisions this plan raises](#appendix-b-decisions-this-plan-raises)
26. [Appendix C: Progress log](#appendix-c-progress-log)

---

## 1. How to use this plan

### 1.1 Structure

- **Stage:** one major build process with one goal, for example "the account contract" or "the transaction pipeline". It ends at an **exit gate**: conditions that must all be true before a stage that depends on it starts.
- **Phase:** a coherent piece of a stage that can be built, tested and reviewed on its own.
- **Task:** one concrete action, written as a checkbox with an ID `stage.phase.task` (for example `5.4.2`). Commit messages name the task IDs they complete.
- **Test cases:** every stage has a table with IDs `TC<stage>.<n>`. The ID goes in the test's name, so a failing test points straight back to this plan.
- **A ticked box means it exists in this repository and its checks pass.** Partly done tasks stay unticked and say what is missing.

Stages are ordered by dependency, and the gates decide when to move on. The one fixed date is the hackathon's deadline, **6 January 2027, 23:59 UTC** ([Hackathon track](#hackathon-track)).

### 1.2 Who does what

- Tasks with no tag are built by **Claude** in this folder.
- **[Owner]** tasks are yours: anything that creates an account, holds a key, signs a transaction, spends money or makes a product or legal call. The ground rules in [setup-plan.md](setup-plan.md) apply: no secrets in chat or in files, and every mainnet or money step waits for your yes, each time.
- **[Decision]** tasks are choices the specs leave open. Claude writes the options and a recommendation; you decide; the decision goes into the spec before any code depends on it. All of them are listed in [Appendix B](#appendix-b-decisions-this-plan-raises).
- **[Port]** tasks have a working version in Pouch's earlier private codebase. It is adapted to X Layer and xStocks and tested again here, not written from nothing.

### 1.3 The loop inside every phase

1. **Read** the spec sections the phase names.
2. **Test first** for anything that touches amounts, prices, addresses or signatures.
3. **Build.**
4. **Check** locally: `npm run check` (lint, typecheck, unit tests), `npm run test:contracts`, and `npm run test:live` for anything that touches contracts, signatures, tokens or pools.
5. **Review** with the reviews the stage lists.
6. **Iterate:** fix, add a regression test for every bug found, run everything again.
7. **Close:** boxes ticked here, specs updated with anything learned, commit naming the task IDs, a line in the [progress log](#appendix-c-progress-log).

### 1.4 Review kinds

| Code | Review | How | Used for |
|---|---|---|---|
| **RV-RULES** | Hard-rule review | Walk technical §6 (R1–R25) against the diff. Every rule the change touches gets the test that enforces it (technical §17.5) | Any change to amounts, prices, addresses, signing or contracts |
| **RV-SPEC** | Spec conformance | Compare the built behaviour with the named spec sections line by line. Resolve every deviation: fix the code, or update the spec as a logged decision | Every stage |
| **RV-CODE** | Code review | `/code-review` on the stage's diff; `/simplify` for cleanups | Every stage that writes code |
| **RV-SEC** | Security review | `/security-review` and the rows of the technical §16.1 threat model that apply | Contracts, keys, signing, requests, webhooks, hardening |
| **RV-DESIGN** | Design review | `better-interface`, `better-accessibility` and `better-writing` on real screens at phone size | Every stage that ships UI |
| **RV-OWNER** | Owner review | You see it working (a demo, a link, a transaction on your phone) and approve | The end of every stage |

### 1.5 Definition of done (every task)

- Code and tests are committed and every check passes.
- No amount, price or multiplier touches a JavaScript `number` or floating point (R1), and every amount field names its unit (R2).
- No secret is in the repository, the client bundle or the logs (R23–R25).
- Every user-facing string uses money language (product §1.6 principle 3): no "token", "gas", "slippage", "bps" or raw hex unless the user asks for it.
- Anything learned that contradicts or completes a spec is written back into it; a resolved ⚠ item is marked resolved in technical §20.

### 1.6 Test layers and conventions

| Layer | Command | Location | Runs |
|---|---|---|---|
| Contract unit and fuzz | `npm run test:contracts` | `contracts/test` | Every change |
| **Live state** (real signatures, verifiers, tokens and pools; sends nothing, costs nothing) | `npm run test:live` | `tests/live` | Every change to contracts, signing, tokens or pools; daily after launch |
| TypeScript unit and property | `npm test` | `packages/*/test`, `apps/*/test-node` | Every change |
| Web build and bundle scan | `npm run build:web` | `apps/web` | Every change to the app |
| Integration | Local Worker with a local database | `tests/integration` | From Stage 4 |
| End to end | Playwright | `apps/web/e2e` | From Stage 10 |
| Device | A written script on a real iPhone and Android phone | `docs/device-tests.md` | Before exiting Stages 9, 10, 12, 13, 16 |
| Mainnet canary | Small payments you make from your own accounts | Runbook in the stage | Stages 2, 10, 11, 12, 17 and every deploy |

- Foundry can't run X Layer's verifiers, so contract unit tests use stand-ins and the live tests prove the real thing (technical §17.1).
- Recorded responses live in `fixtures/`, named with the date they were recorded.

---

## 2. Stage map

| Stage | Name | Goal | Needs | State |
|---|---|---|---|---|
| **0** | Foundation and ground truth | A repository that builds and tests; risky facts checked | n/a | **Mostly done**; the RPC account, two wallets and the weekend price watch left |
| **1** | The quantum-safe account | One contract that enforces every money rule, finished **before** anyone uses it | 0 | **Done**: reviewed, approved and frozen as `account-v1` |
| **2** | Contracts on X Layer mainnet | Deployed, verified, proven with tiny real payments | 1; your wallet | **Deployed and checked.** Left: the source on OKLink, and tiny real payments |
| **3** | Shared domain core | One library of rules for the API, the wallet and the SDK | 0 | **Mostly done** |
| **4** | Backend platform and relayer | The API live on the free tier | 3 | **Online** at `api.usepouch.xyz`. Left: the keys for notices and for messages to businesses |
| **5** | Pricing, quoting and compliance | Correct prices and quotes, or precise errors | 4 | To port. The app quotes on the device; country, sanctions and pause checks came with Stage 4 |
| **6** | Requests, receive preferences and names | Signed data nobody else can alter | 5 | **Requests for dollars built**; receive preferences and names left |
| **7** | Indexer, settlement and delivery | Every payment recorded once; webhooks and push | 5, 6 | **Built**, except feed prices, finality rules for large payments and daily reconciliation |
| **8** | Design system and app shell | Brand, components and a secure installable shell | 0 | **Live at usepouch.xyz**; reviews left |
| **9** | Accounts, onboarding and home | Create a quantum-safe account and see your money | 8 | **Core and recovery done**; checks on real phones left |
| **10** | Transaction pipeline: Send and Pay | Honest one-tap payments | 2, 9 | **Built**; waits for mainnet |
| **11** | Conversions and after-hours | Buy, Sell and Swap, fairly, at any hour | 10 | **Buy, Sell and Swap built**; weekends and US holidays left |
| **12** | Requests, scan and the pay page | Getting paid works end to end | 6, 10 | **Built**; waits for the relayer. "Get paid your way" left |
| **13** | Activity, receipts, notifications and settings | A trustworthy record and every control | 10 | **Activity, sharing receipts and notices built**; spending settings and currency left |
| **14** | Market data and charts | Honest charts and change figures | 9 | To build |
| **15** | Developer platform | Business screen, checkouts, SDK, webhooks | 7, 12 | Built, except what needs Stage 5; real payments wait for the deployment |
| **16** | Hardening and stress testing | Break it before users do | 9–15 | To do |
| **17** | Mainnet rehearsal and launch | A safe public launch with low limits | 16 | To do |

### 2.1 Order

```text
0 ──> 1 ──> 2 ─────────────┐
0 ──> 3 ──> 4 ──> 5 ──> 6 ──> 7
0 ──> 8 ──> 9 ─────────────┴──> 10 ──> 11
6 + 10 ──> 12          10 ──> 13          9 ──> 14
7 + 12 ──> 15          9 … 15 ──> 16 ──> 17
```

The app reads balances and prices from the chain itself, so Stages 9–11 don't wait for Stages 5–7.

### 2.2 The path to the first release

The first release is the hackathon's: a small, honest version of Pouch live on mainnet with real people using it. **This order replaces the stage order until the submission is sent.** The site is live and every money screen works against a copy of X Layer. What is missing is the contract on mainnet, the relayer online, and a way to bring in a second person.

**A. Get it live.** Nothing else counts with the judges until this is done.

| # | Step | Who | Tasks |
|---|---|---|---|
| A1 | **Done.** The contract is approved and tagged `account-v1`, with its deployment checklist (`contracts/DEPLOY.md`) | Claude, then your yes | 1.9.2, 1.9.3, 2.1.2, 2.1.3 |
| A2 | **Next.** Three wallets (deploy, fees, relayer), a little OKB, and the fee wallet's **address** | Owner | 0.2.5 |
| A3 | Deploy the contract; check its code and publish its source | Owner deploys, Claude checks | 2.2 |
| A4 | Put the relayer online | Owner enters the key, Claude deploys | 4.7 |
| A5 | First payments between your own accounts, one of them from a phone with a passkey. Anything that buys or sells stock needs a US trading day | Owner | 0.2.6, 2.3, 9.1.6, 10.7 |

**B. Make it safe for other people.** Claude builds these while A waits for the owner. All of B comes before the first invitation.

| # | Step | Why first | Tasks |
|---|---|---|---|
| B1 | Remember a payment on the device until its result is known | **Built.** Closing the tab could lead someone to pay twice | 10.1.7 |
| B2 | Two payments at the same moment | **Built.** The relayer would have given both the same number, and one would fail | 4.8.2 |
| B3 | The app checks the fee address against one built in | **Built.** A changed server could otherwise redirect the fee | 4.8.6 |
| B4 | Pauses and the sanctions list checked before signing, in words | **Built.** Otherwise people see a failure they can't understand | 4.8.4, 10.1.6 |
| B5 | Country and age confirmation; the warning about losing a password account; signing out | **Built.** xStocks aren't offered everywhere, and a lost key can't be reset | 9.2.3, 9.1.5, 13.4.4 |
| B6 | A low limit on each payment, and a warning when the relayer's OKB runs low | **Built.** Keeps early mistakes small | 17.5, 4.8.5 |

**C. Bring in the next person.**

| # | Step | Tasks |
|---|---|---|
| C1 | **Built.** Request money, the pay link and scanning | 12.0, 3.3.3, 3.4.2, 12.1, 12.3, 12.5 |
| C2 | **Built.** Add money: how to send dollars and stocks from OKX Wallet or an exchange | 9.5.2, H.2.2 |
| C3 | **Built.** An honest explanation of "quantum-safe" in the app | 9.2.4 |
| C4 | **Built for OKX Wallet.** Connect a wallet once to bring stocks in. Nothing can arrive before the contract is live. Its phone hand-off is reviewed (`apps/web/REVIEW.md`). Left: a try on real devices, and other wallets | 9.5.5 to 9.5.8 |

**D. Submit** (before 6 January 2027, 23:59 UTC): invite real people (H.3.1), publish the real numbers (H.3.2), record the video (H.4.1), finish the README (H.4.2), send the form (H.4.3).

**Tied to the calendar:** the price watch (0.3.5) only works while US markets are closed. The 1 January holiday has been seen (technical §20, T1); the 2–3 January weekend is left. Its script (`node scripts/checks/price_watch.mjs`) needs no wallet, only a computer that stays on. **Owner:** run it over the weekend if you can. The submission doesn't need it: until it is done, the app trades no stock on weekends and US market holidays.

**If time runs short,** cut from the end of C, then use a simpler video. Never cut A, B or the tests.

**After the submission,** in this order: what is left of the server (quotes in Stage 5, names and receive preferences in Stage 6, the rest of Stage 7), connecting a wallet (C4) if it isn't in yet, then the rest of Stages 13 to 15. After-hours trading (11.4) follows the price watch. Hardening and the public launch (Stages 16 and 17) stay last.

### 2.3 Milestones

| # | Milestone | Reached when |
|---|---|---|
| **M1** | Accounts live on X Layer mainnet | Stage 2 exits |
| **M2** | First payment from the app, stock to dollars, on mainnet | 10.7 passes |
| **M3** | Hackathon submission | H.4 done |
| **M4** | Getting-paid loop: request, scan, pay page | Stage 12 exits |
| **M5** | The demo script (product §13.3) runs end to end | Stages 11, 12 and 15 exit |
| **M6** | Public launch | Stage 17 exits |

### 2.4 Open questions: where each one is resolved

| Item | Question (short) | Resolved in |
|---|---|---|
| T1 | What the feeds and the issuer's price do outside US sessions | 0.3.5 → 3.5.1, 11.4 |
| T2 | Who can wrap and unwrap, and when it pauses | **Answered:** technical §20 |
| T3 | Pool depth (the 30-minute average: confirmed) | 5.3 |
| T4 | Passkey PRF on phones and browsers | 9.1.6 |
| T5 | "Safe" and "finalized" delays | 7.2.4 |
| T6 | Relayer nonces under load | **Answered:** technical §12.1 |
| T7 | OKX Wallet's post-quantum accounts | H.2.2 |
| T8 | RPC provider | 0.2.4 |
| T9 | Sanctions-screening provider | 5.5.1 |
| T10 | USDG/USDC pool | **Answered:** technical §8.1 |
| T11 | Free-tier fit and terms | 16.3, 17.4 |
| T12 | Money sent on the wrong network | 17.7 |

---

## 3. Baseline: what is in place

Checked part by part on 30 December 2026 and again on 1 January 2027, by comparing the files and running every check. "Carried over" means the same or adapted code from Pouch's earlier design; "Replaced" means built new for X Layer.

| Part | State | What is here | What is not here yet |
|---|---|---|---|
| **Contracts** | **Replaced** | `QuantumAccount`, `QuantumAccountFactory`, `PQVerifier`: pay, sell stock to pay exact dollars, buy, wrap, swap between stocks, pay from several sources, change keys, recover. 67 contract tests; live tests of the account against X Layer's real verifiers, wrappers and pools. Reviewed (`contracts/REVIEW.md`) | Deployment, an independent audit |
| **Rules library** (`packages/shared`) | **Carried over and adapted** | Units, formatting, address safety, payment IDs, trading calendar, market state, planner, errors, webhook signing, typed API client. **New:** post-quantum keys and typed data, signed requests, sign-in and business profiles, relay messages, the account's ABI, and eight stocks with their pools and feeds | Signed preferences and names; 30-minute average maths; two rules that still differ from the spec (3.5.2, 3.5.3) |
| **API** (`apps/api`) | **New, with parts ported** | A Cloudflare Worker that checks, simulates and delivers signed payments, sales, swaps, payments from several stocks and recoveries, pays the network fee and passes on the issuer's price. Database, sign-in, country and sanctions checks, requests, checkouts, indexer, webhooks, notices and a health check | Price engine, quotes, names, receive preferences, market data. Not online yet |
| **Wallet app** (`apps/web`) | **Carried over and connected** | Design system, app shell, offline screen, security headers, the website with the app's own screens in it, charts on Home and on each stock, hidden amounts, bringing stocks in from OKX Wallet (`/bring`). Live at `usepouch.xyz`. Working screens: Welcome, Home, Receive, Add money, Send, Pay (from one stock or everything you hold), Buy, Sell, Swap, Stock, Request, the pay page, Scan, Activity with receipts, notices, recovery, Security, saved addresses, country, Business and its checkout page | "Change sources" (10.2.3), connecting other wallets (9.5.7), and the settings for spending, limits, currency, profile and after hours |
| **Brand** (`docs/brand`, `brand.md`) | **Version 2, approved** | Tokens, components, typefaces, icons, stock logos, every screen and interaction live in `docs/brand/v2`. Version 1 is kept in `docs/brand/v1` | Social card and post templates |
| **Specs** | **Rewritten for X Layer** | `product.md`, `technical.md`, this plan, `setup-plan.md` | |
| **Checks** | **Replaced** | Lint, amounts guard, typecheck, 297 unit tests, 67 contract tests, 67 live tests, web build with a secrets scan. CI runs them on every push to `main`, every pull request and, for the contract and live tests, daily | Integration and end-to-end tests |
| **Business payments, SDK** | Built | Business screen, checkout page, API keys, webhooks, SDK, guide | Reading and quoting methods; a real payment on mainnet |

---

## Stage 0: Foundation and ground truth

**Goal:** a repository where every later stage can build, test and ship; your accounts and keys ready; and every unverified fact that could change the design checked before anything is built on it.
**Out of this stage:** product code.
**Spec:** technical §3, §17, §18.3, §20; setup-plan Phases 0–2.

### Phase 0.1 Repository and tooling

- [x] 0.1.1 Git, npm workspaces (`packages/*`, `apps/*`, X Layer's post-quantum library), TypeScript, Biome, Vitest.
- [x] 0.1.2 `packages/shared`: X Layer addresses (technical Appendix A) and unit maths (technical §6.1–6.2).
- [x] 0.1.3 CI on GitHub (`.github/workflows/ci.yml`): lint, typecheck, unit tests, contract tests, web build with the secrets scan; live tests on every push and daily. *First run green on 30 December 2026.*
- [x] 0.1.4 `.env.example` (names only). `.gitignore` already keeps secrets out.
- [x] 0.1.5 First commit and the GitHub remote (`xcjohnmark/xlayer-postquantum`, public).
- [x] 0.1.6 `CLAUDE.md`: commands, layout, the hard rules on one screen, the owner/Claude split.
- [x] 0.1.7 Foundry 1.10.1; X Layer's post-quantum library as a pinned submodule.
- [x] 0.1.8 The R1 guard: `npm run lint` fails on floating-point helpers in amount-handling code.

### Phase 0.2 Owner accounts, domain and keys [Owner]

Step by step in setup-plan Phases 0–2.

- [x] 0.2.1 GitHub repository.
- [x] 0.2.2 Cloudflare account on the free plan. *`usepouch.xyz` is active on the free plan and the site is served from it.*
- [x] 0.2.3 Domain: add `usepouch.xyz` to Cloudflare and change the nameservers at Pxxl. If Pxxl can't, tell Claude before the first passkey is made: the app would move to `app.usepouch.xyz`.
- [ ] 0.2.4 A free RPC account that covers X Layer mainnet (T8).
- [x] 0.2.5 Two wallets: one that receives fees, one for the relayer. A little OKB for the deployment and the relayer. *Fees: `0x65ae77a747c666e43278ec7d905379407de26b3f`. Relayer: `0x88690c9a75a7db52c0a1d5a2cd8a4286db137d56`, which also deployed the contract, so only one key had to be exported.*
- [ ] 0.2.6 A few dollars on X Layer for your own first payments. About $3 of USDC or USDG is enough: the smallest purchase is $1.00.

### Phase 0.3 Ground-truth checks (read-only)

- [x] 0.3.1 X Layer's two post-quantum verifiers answer on mainnet, with the byte layouts in technical §5.8.
- [x] 0.3.2 Plain and wrapped addresses of eight stocks match the issuer's list; 18 decimals; each wrapper wraps the right stock.
- [x] 0.3.3 Chainlink feeds: six of the eight stocks have one; each is within about 0.05% of its pool.
- [x] 0.3.4 Pools: the factory returns each one; dollars in each; all eight answer a 30-minute average; the USDG/USDC pool exists and is deep.
- [ ] 0.3.5 **Watch the feeds, the issuer's price and the pools over 1 January and the 2–3 January weekend** (T1). A small read-only script that samples every few minutes and writes a CSV. After-hours selling (11.4) and the calendar's weekend edges (3.5.1) wait for its result. *Seen on 1 January, a holiday: the issuer gives no price for any stock (`"quote": null`) and says its next session starts on 4 January at 01:00 UTC; the Chainlink feeds last moved at the end of the 31 December session. Both match our calendar. The recorder stopped on 31 December and was started again on 2 January, so most of the weekend is being sampled.*
- [ ] 0.3.6 Turn 0.3.2–0.3.4 into one script, `scripts/checks/token_list.mjs`, run before a stock is added and daily after launch. *Mostly done by `tests/live/tokenList.test.ts`, daily in CI. Left: compare the addresses with the issuer's own list.*

### Test cases

| ID | Case | Expected |
|---|---|---|
| TC0.1 | A pull request with a lint error | CI fails |
| TC0.2 | `parseFloat(` added in `packages/shared/src` | The R1 guard fails |
| TC0.3 | A commit with a fake key pattern in the web build | The secrets scan fails |
| TC0.4 | Token-list script with one address changed | Fails and names the stock |
| TC0.5 | 1 AAPLx (`1e18`) at $250 | `250000000` ($250.00) |
| TC0.6 | Fee on $200 at 0.5% | `1000000` ($1.00) |

### Exit gate

- [ ] CI green on `main`; owner tasks done; 0.3.5 running or finished.

---

## Stage 1: The quantum-safe account

**Goal:** one contract that enforces every money-protecting rule on the chain: a valid post-quantum signature, exact delivery, a signed limit on what is sold, exactly-once payments, the fee, and recovery. Finished, reviewed and frozen **before** anyone uses it.
**Why it comes first:** accounts have no admin and can't be upgraded. A change to the code changes the factory's address and every account's address. Whatever is missing on the day of deployment stays missing for those accounts.
**Out of this stage:** deployment (Stage 2).
**Spec:** technical §5.8, §6, §8, §9, §16.1; product §4.2.2, §4.5, §7, §9, §10.1.
**Needs:** Stage 0.

### Phase 1.1 Verifiers and storage

- [x] 1.1.1 `PQVerifier`: calls both built-in verifiers and accepts only an exact answer of 1 (fail closed).
- [x] 1.1.2 Keys stored as hashes; two nonces; `paid(paymentId)`; EIP-712 domain tied to the account and to chain 196.
- [x] 1.1.3 The factory: address fixed by the two key hashes; creates the account and makes its first payment in one transaction.

### Phase 1.2 `pay()`

- [x] 1.2.1 Sends any ERC-20 or OKB: exact amount to the recipient, the signed fee to the signed address.
- [x] 1.2.2 Refuses: expired, wrong nonce, wrong key, bad signature, repeated payment ID, unusable recipient.

### Phase 1.3 `sellAndPay()`: stock to exact dollars

- [x] 1.3.1 Exact-output sale in one signed pool; the recipient gets the exact dollars, the fee is raised by the same sale.
- [x] 1.3.2 The signed maximum: the pool can take no more, only once, and only in this transaction.
- [x] 1.3.3 Results checked by balance; cash the account already held never pays for a sale.
- [x] 1.3.4 Selling to yourself keeps the dollars. Swapping the two sides **buys** a stock with dollars (tested with TSLAx and SPYx in their real pools).

### Phase 1.4 Keys and recovery

- [x] 1.4.1 `setKeys`: the everyday key replaces both keys at once.
- [x] 1.4.2 Recovery: the SLH-DSA key starts it, 3 days pass, anyone finishes it, the everyday key can cancel.

### Phase 1.5 Tests against reality

- [x] 1.5.1 Contract tests of every rule, including a pool that cheats in five ways.
- [x] 1.5.2 Live tests with real signatures against mainnet state: pay, sell five stocks, buy two, an altered payment, a payment meant for another chain, a price limit that is too tight, starting recovery.
- [x] 1.5.3 Gas measured (technical §9.8).

### Phase 1.6 `convertAndPay()`: wrapping, swaps and several sources (technical §9.6)

- [x] 1.6.1 [Decision] The shape: one signed instruction made of a short list of typed steps (sell, buy, wrap, unwrap) that ends in one payment. Never an open "call anything" step. **Approved by the owner, 30 December 2026.**
- [x] 1.6.2 **Wrap and unwrap** a plain xStock: an approval for the exact amount, `deposit` or `redeem` to the account itself, the balance checked, no approval left behind. Tested live with all eight stocks (T2 answered).
- [x] 1.6.3 **Stock to stock,** through the USDG/USDC pool when the two stocks use different dollars, with the fee once in dollars. Either an exact amount delivered for a signed maximum, or a whole holding for a signed minimum.
- [x] 1.6.4 **Several sources in one payment:** tested live with cash, plain Apple, QQQ and SPY in one $40 payment.
- [x] 1.6.5 One nonce, one payment ID and one deadline for the whole instruction; every step undone if any fails.
- [x] 1.6.6 **One instruction at a time.** Found while building this: a dishonest pool could keep the stock it was paid, run the owner's next signed sale, and pass that sale's cash off as its own. `sellAndPay` had the same weakness. Every signed function now takes a lock, and `contracts/test/Reentry.t.sol` tries the attack.

### Phase 1.7 Properties and gas

- [x] 1.7.1 The whole instruction fuzzed with random steps, amounts and hostile pools, 3,000 runs each time: either nothing moved, or the recipient got the exact amount, no token lost more than was signed, and no approval survived.
- [x] 1.7.2 Live tests for each new step with real tokens and pools. The largest, five steps and a new account, uses 601,000 gas inside the call; the relayer's cap is 1,500,000.
- [x] 1.7.3 The tests themselves tested: 15 safeguards removed one at a time, and each removal makes at least one test fail.

### Phase 1.8 Review

- [x] 1.8.1 `contracts/REVIEW.md`: every rule of technical §6 and every contract row of §16.1, with the test that proves it.
- [x] 1.8.2 RV-SEC with fresh eyes on `contracts/src`; every finding fixed or answered. *One small fix: the fee can no longer be sent to its own token's contract.*
- [x] 1.8.3 A static analyser run (Slither), findings triaged in `REVIEW.md`; the compiler's known bugs checked too.

### Phase 1.9 Freeze

- [x] 1.9.1 `npm run abi:export`; commit the ABI and the final factory address. *Factory `0x493730b1b8e65fbba7a241252196f386eb112556`; CI fails if the export and the contracts differ.*
- [x] 1.9.2 Tag `account-v1`. From here any contract change is a new version with a new address. *The code hasn't changed since the review.*
- [x] 1.9.3 [Owner] Approve deployment. *Approved on 30 December 2026 for the contracts in commit `04658f6`.*

### Test cases

| ID | Case | Expected |
|---|---|---|
| TC1.1 | Payment with one byte of the signature changed; amount changed; recipient changed | `BadSignature` each time |
| TC1.2 | Same payment delivered twice | Second: `AlreadyPaid` or `WrongNonce`; nothing moves |
| TC1.3 | Instruction signed for chain 1952 delivered on 196 | Refused |
| TC1.4 | Verifier missing (empty answer) | Refused |
| TC1.5 | Pay $5 from each stock in its real pool | Recipient gets exactly $5.00; the fee arrives; stock sold ≤ the maximum |
| TC1.6 | Maximum one unit too low | `TooMuchStock`; nothing moves |
| TC1.7 | Pool that asks twice, asks for more, pays less, or belongs to someone else | Refused; nothing moves |
| TC1.8 | Recovery finished before 3 days; after a cancel | Refused |
| TC1.9 | Wrap 1 AAPLx and unwrap it | The same shares, less at most one unit; no approval left |
| TC1.10 | $50 of AAPLx to an exact amount of SPYx (two different dollars) | Exact SPYx delivered; AAPLx sold ≤ the maximum; one fee |
| TC1.11 | $30 of cash plus stock for a $100 payment | One payment; both sources within their limits |
| TC1.12 | Any step fails | Everything undone, the nonce included |

### Exit gate

- [x] TC1 green in the contract and live tests; `REVIEW.md` complete; decision 1.6.1 in technical §9; tag `account-v1`; your approval.

---

## Stage 2: Contracts on X Layer mainnet

**Goal:** the factory live at its expected address, its source verified, and proven by tiny real payments between your own accounts.
**Out of this stage:** other people's money.
**Spec:** technical §9.1, §9.7, §9.9, §18; setup-plan Phase 4.
**Needs:** Stage 1; your wallet with a little OKB (0.2.5).

### Phase 2.1 Prepare

- [x] 2.1.1 `contracts/script/Deploy.s.sol`: one transaction, no owner, no settings.
- [x] 2.1.2 `contracts/DEPLOY.md`: the written checklist: what to check before, the command, what to check after, what to do if it fails (a failed deployment holds nothing and is simply repeated).
- [x] 2.1.3 Dry run on X Layer testnet, then a simulated run against mainnet. *Simulated on both; each printed the expected addresses. About 0.00015 OKB.*

### Phase 2.2 Deploy [Owner]

- [x] 2.2.1 [Owner] Run the command from setup-plan Phase 4 with your own wallet.
- [x] 2.2.2 Check that the address equals the one in `packages/shared`, and that its code equals the build. *Both contracts are byte for byte the build; the live tests pass.*
- [ ] 2.2.3 Verify the source on OKLink.
- [x] 2.2.4 Record the address and transaction in technical Appendix A.5 and the README.

### Phase 2.3 First payments [Owner signs; own accounts; about $1 each]

- [ ] 2.3.1 A first payment in dollars, which creates the account.
- [ ] 2.3.2 A payment in dollars made by selling a stock.
- [ ] 2.3.3 A stock sent as it is, a wrap, a buy, and a stock paid by spending another.
- [ ] 2.3.4 Start and cancel a recovery on a second account.
- [ ] 2.3.5 Read every receipt: exact delivery, the fee in the fee wallet, no approval left.

### Test cases

| ID | Case | Expected |
|---|---|---|
| TC2.1 | Deployed address and code against the build | Identical |
| TC2.2 | Live tests run against the deployed factory | Green |
| TC2.3 | Each first payment | As 2.3.5 |

### Exit gate (M1)

- [ ] TC2 green; source verified on OKLink; addresses recorded.

---

## Stage 3: Shared domain core

**Goal:** one tested TypeScript library holding every rule that the API, the wallet and the SDK must agree on, so they can't drift.
**Out of this stage:** network calls, storage, UI.
**Spec:** technical §5–§7.4, §10.8–10.9, §11.5, §12.2–12.4, §12.6–12.7; product §2.4–2.6, §4.2.5, §5.4–5.5, §6.3.

### Phase 3.1 Types, units and formatting

- [x] 3.1.1 Unit types with range checks (R2, R7); 18-decimal stocks, 6-decimal dollars, 8-decimal prices.
- [x] 3.1.2 Display formatting: shares from raw amounts and the wrapper's rate, dollars, local currency from a decimal-string rate.
- [x] 3.1.3 Screen-reader text for amounts.
- [x] 3.1.4 Amount input: the unit is part of the value; switching units clears it.

### Phase 3.2 Contracts and constants

- [x] 3.2.1 The account's and the factory's ABI and addresses, exported from the build.
- [x] 3.2.2 The token list: AAPL, META, MSFT, NVDA, QQQ, SPCX, SPY and TSLA, with each stock's Chainlink feed (META and MSFT have none). `tests/live/tokenList.test.ts` checks every symbol, decimal, wrapper, pool and feed on mainnet.
- [ ] 3.2.3 Read-only ABIs for Chainlink, the pools, the wrapper and the sanctions list, in one place.

### Phase 3.3 Identifiers and typed data

- [x] 3.3.1 `paymentId` derivations for single-use and reusable requests (technical §11.5).
- [x] 3.3.2 Post-quantum keys, signing, verification and account addresses; `Payment`, `Sale`, key and recovery messages.
- [ ] 3.3.3 `PaymentRequest`, `ReceivePreference`, `PouchName` and `SignIn`, signed by the account's key (technical §10.4, §12.4, §12.6, §12.7). *Built: `PaymentRequest` and `SignIn`, and business profiles and checkouts (Stage 15). Also built: `PouchName`. Left: `ReceivePreference`.*

### Phase 3.4 Previews

- [ ] 3.4.1 `describeInstruction`: turns any signed instruction into the lines a person confirms. The wallet and the SDK use the same code.
- [x] 3.4.2 `matchRequest(instruction, request)`: recipient, amount, token and payment ID all match, or it is refused. One exception: the payer's stock when the request accepts it while the market is closed. *`packages/shared/src/request.ts`. The closed-market exception comes with requests for a stock.*

### Phase 3.5 Market state and session calendar

- [x] 3.5.1 NYSE holidays and early closes for 2026–27, and the 24/5 session in ET with daylight saving. *The weekend edges are assumed (Friday 20:00 to Sunday 20:00 ET) until 0.3.5 confirms them.*
- [x] 3.5.2 `marketState()` as in technical §7.4: HIDDEN, PAUSED with a reason, UNPRICED, LIVE, CLOSED.
- [x] 3.5.3 Tiers and the continuity check. *Tier 1 must also require a Chainlink feed.*
- [x] 3.5.4 `allowedActions(state, tier)`: the product §8.2 table as data.
- [ ] 3.5.5 The 30-minute average from the pool's `observe`. **[Port]**

### Phase 3.6 Spend planner and delivery

- [x] 3.6.1 `resolveDelivery()`: the request, then the signed preference, then cash, with a reason when it falls back.
- [x] 3.6.2 `plan()`: cash first, never-spend list, order, caps, splitting, the fee, the most that is possible when it falls short.
- [x] 3.6.3 `spendableNow()` equals the planner's own maximum.
- [x] 3.6.4 Minimums ($1 to convert, $0.01 to send) and the changed-line check on refresh.
- [ ] 3.6.5 The signed maximum from the reference price: +1% while LIVE, the accepted gap + 0.5% while CLOSED (technical §11.6). *The LIVE rule is in the app (`sale.ts`); move it here so the API and the SDK share it.*

### Phase 3.7 Error catalogue

- [x] 3.7.1 Every error code of product §6.3 with its plain message and alternatives.
- [x] 3.7.2 The account's contract errors mapped to those codes.

### Phase 3.8 Address and link safety

- [x] 3.8.1 Address checks, checksums and look-alike detection (R9–R12).
- [x] 3.8.2 Request links, plain addresses and `ethereum:` links on `@196`; anything else is "for another network".
- [x] 3.8.3 Addresses in OKX Wallet's `XKO` style, read wherever a person can enter one (R10).

### Test cases

| ID | Case | Expected |
|---|---|---|
| TC3.1 | A stock amount at rate 1.0038 | Shares shown, never raw units |
| TC3.2 | A signature made in TypeScript for every struct | Accepted by the contract in the live tests |
| TC3.3 | Calendar: Saturday; 1 January 2027; a Tuesday at 02:00 ET | Closed; closed; open |
| TC3.4 | Daylight saving, 14 March 2027 | Regular open moves from 14:30 to 13:30 UTC |
| TC3.5 | Sequencer back for 20 minutes | Conversions PAUSED |
| TC3.6 | Multiplier activates in 10 minutes; 20 minutes ago | PAUSED; not paused |
| TC3.7 | Property: Spendable now against the most the planner can raise | Always equal |
| TC3.8 | META or MSFT while CLOSED | Not used (Tier 2) |
| TC3.9 | `ethereum:0x…@1` | "This code is for another network." |
| TC3.10 | Request edited after signing | Refused |

### Exit gate

- [ ] TC3 green; the list has all eight stocks; nothing in the app or API repeats a rule that belongs here.

---

## Stage 4: Backend platform and relayer

**Goal:** signed payments are delivered reliably, and the API runs at `api.usepouch.xyz` on Cloudflare's free tier with storage, sign-in, limits and errors in place.
**Out of this stage:** prices, quotes, requests, indexing.
**Spec:** technical §3.3–3.4, §10.4, §10.6, §12.1, §13.1, §14, §16.3, §18.2; setup-plan Phase 5.
**Needs:** Stage 3; your Cloudflare account (0.2.2).

### Phase 4.1 Worker scaffold

- [x] 4.1.1 `apps/api`: one Worker with typed settings and a rate-limiting binding.
- [x] 4.1.2 Add the database, a queue, three cron schedules and the route `api.usepouch.xyz/*`. **[Port]** *The database and two schedules, every minute and once a day. No queue was needed: the one-minute job retries webhooks and notices from the database.*
- [x] 4.1.3 Tests that run the Worker's handler with a stand-in chain. *Tests with a local database come with 4.2.*

### Phase 4.2 Database

- [ ] 4.2.1 Plain SQL migrations (decided, technical §3.3): the tables of product §4.7 and technical §14.2. Amounts are TEXT. **[Port]** *Built: accounts, activity, requests, sessions, notices, businesses, checkouts and webhooks. Each later table comes with the feature that uses it.*
- [x] 4.2.2 A schema test that fails if an amount, price or multiplier column isn't TEXT (R1). **[Port]** *Runs with the unit tests.*

### Phase 4.3 Cross-cutting rules

- [x] 4.3.1 Errors as `{ error: { code, message } }`, body limit, CORS for the wallet's origin.
- [x] 4.3.2 Rate limit: 10 deliveries a minute from one address.
- [ ] 4.3.3 Per-key and per-payer limits, `Idempotency-Key`, registered origins per API key. **[Port]** *Built: 300 checkouts a minute for each business. Left: the rest, with the quote routes.*
- [x] 4.3.4 Region check from Cloudflare's country code (L4), returning `REGION_NOT_SUPPORTED`. The IP is not stored. **[Port]** *Selling and converting only. Plain payments and recovery stay open everywhere, so nobody's money is locked in.*
- [x] 4.3.5 Logs without personal data (R25). *The relayer writes no logs of its own. Check again when the database and indexer arrive.*

### Phase 4.4 Sign-in and sessions

- [x] 4.4.1 A single-use nonce, a `SignIn` message signed by the account's key, checked with X Layer's verifier through a read-only call (technical §10.4). *`POST /v1/sign-in/nonce` and `/v1/sign-in`. A replaced key is locked out.*
- [x] 4.4.2 A session cookie: HTTP-only, `SameSite=Strict`, 7-day rolling, revocable. A session can never move funds. **[Port]** *Sign out on one device or everywhere. The wallet doesn't ask anyone to sign in yet: nothing it shows needs it.*

### Phase 4.5 Chain access

- [ ] 4.5.1 Batched reads; the keyed RPC first, X Layer's public RPC as the fallback (T8). **[Port]**
- [ ] 4.5.2 A counter that stops an invocation before the 50th outbound request. **[Port]**

### Phase 4.6 Reference data

- [ ] 4.6.1 xStocks API client: tokens, share price, multipliers, halts, sessions; the price read from the response text, never as a floating-point number (R1). *The price route exists.*
- [ ] 4.6.2 Last-known-good list served when the issuer's API is down. **[Port]**
- [ ] 4.6.3 The daily token-list check (0.3.6), opening a review item on any difference. **[Port]**
- [ ] 4.6.4 `GET /v1/health`: version, factory address, database, age of the newest block, relayer balance as "enough" or "low". *Built, with whether the history is up to date. Left: the version.*

### Phase 4.7 Deploy

- [x] 4.7.1 [Owner] `npx wrangler login`.
- [x] 4.7.2 Create the Worker; set `APP_ORIGIN = "https://usepouch.xyz"`, `RPC_URL` and `FEE_TO`. *`APP_ORIGIN` and `RPC_URL` are set; `FEE_TO` is set, here and in the app as `FEE_TO_ADDRESS` in `packages/shared/src/addresses.ts`.* *`npm run deploy` also creates the database and its tables. `INDEX_FROM` is the contract's block, 80139249.*
- [x] 4.7.3 [Owner] `npx wrangler secret put RELAYER_PRIVATE_KEY`: a wallet made only for this, holding a little OKB. *Until it is set, the relayer says that payments aren't switched on.*
- [x] 4.7.4 The custom domain `api.usepouch.xyz`.

### Phase 4.8 The relayer

- [x] 4.8.1 `/v1/relay/pay` and `/sell`: check the token, the pool, the fee and its recipient; simulate the exact call, signature included; send it; never above 1,500,000 gas.
- [x] 4.8.2 **Nonces when two payments arrive together:** one place that hands them out, and a retry for a transaction that was never included (T6). *One Durable Object, `sender.ts`; 8 payments at once succeeded on a local copy of X Layer.*
- [x] 4.8.3 `convertAndPay` (1.6), with the same checks on every step: listed tokens and pools only, and every `amountOut` against the reference price. No fee is due when nothing leaves the account but a wrap or unwrap.
- [x] 4.8.4 The sanctions list and the token's pause state checked before sending, to answer in words. *`packages/shared/src/checks.ts`, used by the wallet and the relayer. The list's answer is required: without it nothing is sent.*
- [x] 4.8.5 An alert when the relayer's OKB is low. *`GET /v1/health`, asked every hour by `.github/workflows/health.yml`. It starts once the repository variable `API_LIVE` is 1.*
- [x] 4.8.6 The app checks the fee address it is given against one built into the app (technical §16.1). *Built. The app signs nothing until `FEE_TO_ADDRESS` holds the owner's fee wallet.*

### Test cases

| ID | Case | Expected |
|---|---|---|
| TC4.1 | A payment with a fee below 0.5%, or to another address | Refused before any chain call |
| TC4.2 | An unknown token or pool | Refused |
| TC4.3 | A payment that would fail on the chain | Refused with the plain reason; no OKB spent |
| TC4.4 | 20 payments from 20 accounts at once | All included, each once |
| TC4.5 | 11th delivery in a minute from one address | `429` |
| TC4.6 | Sign-in nonce used twice, or older than 5 minutes | **Built.** Refused |
| TC4.7 | A migration with a non-TEXT amount | **Built.** The schema test fails |
| TC4.8 | The keyed RPC is down | The public RPC answers |
| TC4.9 | The issuer's API is down | Last-known-good list; conversions stop only where a price is missing |
| TC4.10 | Every route in production | No request is stopped for computing too long; the Worker itself stays under 10 ms CPU. At most 5 outbound requests (the platform's limit is 50) |

### Exit gate

- [ ] The relayer delivers a real payment on mainnet; `/v1/health` green; TC4 green.

---

## Stage 5: Pricing, quoting and compliance

**Goal:** for any action, the API returns a correct plan or a precise error with alternatives, using the same rules the wallet uses.
**Out of this stage:** requests (Stage 6), indexing (Stage 7), UI.
**Spec:** technical §7, §8.6–8.8, §11.2–11.3, §11.6, §12.1–12.3, §12.5; product §2.4–2.6, §4.2.3–4.2.5, §4.2.8, §4.4, §5.5, §6.3, §8, §10.3.
**Needs:** Stage 4.

### Phase 5.1 Local environment

- [ ] 5.1.1 The Worker with a local database, reading X Layer mainnet; recorded responses for tests that must not depend on the network.

### Phase 5.2 Price engine

- [ ] 5.2.1 One batch per request: Chainlink feed, sequencer feed, wrapper rate, pause state, pool price and 30-minute average; the issuer's price and halt flag. **[Port]**
- [ ] 5.2.2 Two references that must agree (Chainlink and the issuer), then the pool. META and MSFT use the issuer's price alone and stay Tier 2.
- [ ] 5.2.3 The record of technical §7.6, cached for 10 seconds. A failed or slow read means PAUSED, never LIVE. **[Port]**

### Phase 5.3 Depth (every 5 minutes)

- [ ] 5.3.1 The largest trade with at most 1% price impact, worked out from each pool's liquidity (T3). A figure older than 15 minutes counts as missing.

### Phase 5.4 Market and holdings endpoints

- [ ] 5.4.1 `GET /v1/stocks` and `GET /v1/market-state`. **[Port]**
- [ ] 5.4.2 `GET /v1/holdings/{address}`: plain and wrapped balances shown as one holding, the three dollars, OKB; Spendable now. Unknown tokens are never fetched. **[Port]**

### Phase 5.5 Compliance

- [ ] 5.5.1 [Decision] A screening provider beyond the issuer's onchain list (T9).
- [ ] 5.5.2 Payer and recipient against the issuer's sanctions list; the provider's answer cached for 24 hours; only the address is sent (R25).
- [ ] 5.5.3 Recipient check: zero, the account itself, the factory, a pool or a token is blocked; an unknown contract needs explicit confirmation. **[Port]**
- [ ] 5.5.4 Limits by tier (product §10.3), counted from the `payment` table; the user's own lower limit on top. **[Port]**

### Phase 5.6 Quote builder

- [ ] 5.6.1 Delivery from the resolver; sources from the planner; the steps of the instruction (1.6).
- [ ] 5.6.2 The expected amounts from the pool's price; the signed maximums from the reference price.
- [ ] 5.6.3 `REFRESH`: a new quote says which lines moved by more than 0.5%. **[Port]**
- [ ] 5.6.4 After hours only with consent: the accepted gap + 0.5%, at most 10% (product §8.3). **[Port]**
- [ ] 5.6.5 The plan as raw and display units, for the wallet to compare with what it builds itself (R18).
- [ ] 5.6.6 **"Send the stock instead"** (product §8.3): when converting needs the explicit warning or is blocked, and the recipient's signed request or preference has `acceptStockWhenClosed`, the quote also offers the payer's stock as it is, worth the requested dollars at the last reference price, rounded up. **[Port]**

### Phase 5.7 `POST /v1/quotes`

- [ ] 5.7.1 Session or API key → limits → region → screening → plan. **[Port]**

### Test cases

| ID | Case | Expected |
|---|---|---|
| TC5.1 | A stale feed during a session; an RPC timeout | Never LIVE; PAUSED |
| TC5.2 | The two references 3% apart | Conversions stop; transfers still work |
| TC5.3 | $200 in cash from AAPLx | One source; the wallet builds the same instruction |
| TC5.4 | AAPLx for a recipient who wants SPYx | Exact SPYx, through the dollar pool |
| TC5.5 | Saturday without consent; with consent | `NEEDS_AFTER_HOURS_CONSENT`; a wider maximum and half the size |
| TC5.6 | Saturday gap of 12% | `PRICE_GAP_TOO_WIDE`; paying from cash still offered |
| TC5.7 | Recipient on the issuer's sanctions list | `RECIPIENT_NOT_ALLOWED` |
| TC5.8 | Recipient is a pool, a token or the factory | Blocked |
| TC5.9 | $900 from a stock with $400 of safe size, nothing else held | `POOL_TOO_THIN`, maximum $400 |
| TC5.10 | A quote from a US address | `REGION_NOT_SUPPORTED` |
| TC5.11 | A new user, $300 by selling | `LIMIT_REACHED`; $300 in cash is allowed |
| TC5.12 | Saturday, 4% gap, the recipient accepts stock | Two options: sell now, or send the stock |

### Exit gate

- [ ] TC5 green; real quotes for all eight stocks on mainnet match what the wallet builds.

---

## Stage 6: Requests, receive preferences and names

**Goal:** requests, receive preferences and Pouch names are signed by their owners with the same quantum-safe key, verified everywhere and served by the API, so neither a link editor nor Pouch's server can change who is paid, how much, or in what.
**Spec:** technical §11.5, §12.4, §12.6–12.7, §13.1; product §2.4, §4.2.6, §5.3, §10.6.
**Needs:** 3.3.3, 4.2 and 4.4.

### Phase 6.1 Requests API

- [ ] 6.1.1 `POST /v1/requests`: signed by the recipient's account; the key must belong to that account, before or after it exists on the chain; chain 196; an expiry; amount rules; which dollars or stock are accepted. **[Port]** *Built for dollars. Left: requests for a stock.*
- [x] 6.1.2 `GET /v1/requests/{id}`: the signed payload, status and, for reusable ones, every payment. **[Port]** *It shows the latest 100 payments; all of them stay on X Layer.*
- [ ] 6.1.3 Cancel, and "my requests" (the recipient's session only). **[Port]** *Cancelling is built, with a secret kept by the device that made the request. Each device lists the requests it made. Left: the same list on another device.*

### Phase 6.2 Paying a request

- [ ] 6.2.1 The quote takes the delivery from the request; the payment ID is derived from it; "any" means whatever the payer spends, unconverted (decided, product §4.2.6). **[Port]** *Built on the device for dollars: delivery and payment ID come from the signed request. Left: the server's quote, and "any".*
- [ ] 6.2.2 A second payment of a single-use request, by another payer in the same moment, is shown to the recipient to return.

### Phase 6.3 Receive preferences

- [ ] 6.3.1 Store and serve `ReceivePreference` with its signature; the nonce must increase; unknown address → cash. **[Port]**

### Phase 6.4 Pouch names

- [x] 6.4.1 Rules, kept-back names and look-alikes (technical §12.7). *Look-alikes are refused by rule; nothing is reviewed by hand.*
- [x] 6.4.2 Claim, change, give up; the wallet checks the signature before using a name. Paid as `@name` from Pay and Send.

### Phase 6.5 Saved addresses

- [ ] 6.5.1 Create, edit, delete, with the recipient and look-alike checks. **[Port]** *Built on the device (13.4.3). Left: keeping them on the server, so they follow the account.*

### Test cases

| ID | Case | Expected |
|---|---|---|
| TC6.1 | A request edited after signing; signed by someone else; for another chain | Refused |
| TC6.2 | A request from an account that has never paid | Verified from the key hashes and the address |
| TC6.3 | Expired, cancelled or already paid | `REQUEST_NOT_OPEN` |
| TC6.4 | The same payer pays a single-use request twice | The account refuses the second |
| TC6.5 | A preference with an older nonce | Refused |
| TC6.6 | **Built.** A name whose address was changed on the server | The wallet refuses it |
| TC6.7 | **Built.** Names "pouch", "support", "aaplx", "-amara" | Refused |

### Exit gate

- [ ] TC6 green; RV-SEC on every signature path.

---

## Stage 7: Indexer, settlement and delivery

**Goal:** every Pouch payment and every incoming transfer is recorded exactly once, at the right finality; reorgs are undone; businesses and users are told reliably; all on a one-minute schedule.
**Spec:** technical §12.8–12.11, §13.4, §15; product §4.2.6–4.2.7, §4.3.6, §4.5, §5.6.
**Needs:** 4.2; Stage 6 for requests.

### Phase 7.1 Receipt reports

- [ ] 7.1.1 `POST /v1/payments/report { paymentId, txHash }`: the API reads the receipt itself, checks that the `Paid` event came from a real Pouch account, and that payment ID, recipient, token and amount all match (R20). **[Port]** *Built for requests and checkouts, as `POST /v1/requests/{id}/paid` and `/v1/checkouts/{id}/paid`. Left: other payments, which the one-minute indexer records.*
- [ ] 7.1.2 States: submitted → settled, failed or expired. Only an event settles a payment (R22). **[Port]**

### Phase 7.2 One-minute indexer

- [x] 7.2.1 From a stored cursor to the newest block, in steps of at most **100 blocks** (the public RPC's limit; about 60 blocks a minute). **[Port]** *At most 5 steps a run, so an hour missed is caught up in under ten runs. Checked against X Layer's own record of the busiest pools in `tests/live/indexer.test.ts`.*
- [ ] 7.2.2 Events: `Paid`, `Sold`, `Converted`, `FeePaid`, `AccountCreated`, `KeysSet`, `RecoveryStarted`, `RecoveryCancelled`; stock pauses and multiplier changes. **[Port]** *Built for the accounts' own events. Left: stock pauses and multiplier changes.*
- [x] 7.2.3 ~~New Chainlink rounds → `price_point`.~~ *Not needed: charts are read from X Layer on the device (technical §12.9).*
- [ ] 7.2.4 Finality from the "safe" and "finalized" tags; measure both for a week (T5). **[Port]** *Worked out from the safe and final blocks, which each run records. When measured, safe was 53 blocks behind and final 1,200. Left: measure for a week.*
- [x] 7.2.5 Reorgs: delete from the changed block on and index again in one step. **[Port]** *Everything after the safe point is read again each run, so a replaced block corrects itself. If a safe block is replaced, it goes back to the final point.*

### Phase 7.3 Money arriving from outside

- [x] 7.3.1 `Transfer` logs of listed tokens to Pouch accounts, in groups; unknown tokens are never fetched or notified. **[Port]** *Up to 1,000 accounts in one search.*
- [x] 7.3.2 The app reads balances itself, so new money shows without waiting for the indexer. *Already how the app works.*

### Phase 7.4 Payments API

- [x] 7.4.1 `GET /v1/payments/{id}` and `GET /v1/transfers/{address}`. **[Port]** *`GET /v1/payments/{id}` for anyone, `GET /v1/activity` for the account's own session.*

### Phase 7.5 Developer webhooks

- [x] 7.5.1 One endpoint for each business, its secret derived and shown once.
- [x] 7.5.2 `Pouch-Signature` header and body per technical §13.4.
- [x] 7.5.3 At least once, with backoff for 24 hours.
- [ ] 7.5.4 Above a threshold, only when finalized; `payment.failed` and `request.expired`. *Needed before payments may exceed $250.*

### Phase 7.6 Push notifications

- [x] 7.6.1 Web Push on WebCrypto (decided); a default message without amounts or names. **[Port]**
- [ ] 7.6.2 Security notices that can't be switched off: **a recovery was started**, keys changed, a sign-in from a new device. *Built: recovery started or stopped, and keys changed. Left: a sign-in from a new device. The owner makes the VAPID pair (`scripts/keys/vapid-keys.mjs`) when the relayer is deployed.*

### Phase 7.7 Daily reconciliation

- [ ] 7.7.1 Events against rows, balances against transfers, fees received against fees signed, the relayer's OKB against what it sent. **[Port]**

### Test cases

| ID | Case | Expected |
|---|---|---|
| TC7.1 | A fake `Paid` event from an unknown contract | **Built.** Ignored |
| TC7.2 | A report whose receipt has another payment ID | Refused |
| TC7.3 | The app closes before reporting | **Built.** The next run records it |
| TC7.4 | Ten missed runs | **Built.** Caught up in steps of 100 blocks |
| TC7.5 | A block's hash changes | **Built.** Rows undone and indexed again |
| TC7.6 | A webhook receiver fails three times, then works | Delivered once; retries logged |
| TC7.7 | $1,500 to a business with the default threshold | Webhook only after finalized |
| TC7.8 | A recovery started on an account | **Built.** The owner is notified within a minute or two |
| TC7.9 | A plain stock's multiplier changes | Balances still reconcile |

### Exit gate

- [ ] TC7 green; a full weekend and a weekday on mainnet with no lag.

---

## Stage 8: Design system and app shell

**Goal:** the brand turned into tokens, components and an installable, secure app shell at `usepouch.xyz`.
**Spec:** brand.md, design-toolkit.md; product §5.1–5.4, §5.7–5.8; technical §3.2, §16.2, §18.2.

### Phase 8.1 Brand decisions

- [x] 8.1.1 [Owner] The brand approved: version 2, on 31 December 2026, with a second typeface, real stock logos, a chart on Home and a one-time OKX Wallet connection (brand.md §13).
- [x] 8.1.2 Logo, colour, type (Instrument Sans, Inter), icons, stock logos, components and screens exist in `docs/brand` and are used by the app.
- [x] 8.1.3 The brand pages and screens name X Layer and xStocks only.

### Phase 8.2 Key screens

- [x] 8.2.1 Designs for every main screen, live, with every interaction (`docs/brand/v2`).
- [ ] 8.2.2 Designs for the screens this version adds: the recovery code, starting and cancelling a recovery, a payment that waits for the relayer.
- [ ] 8.2.3 [Owner] Review each screen at phone size.

### Phase 8.3 App scaffold

- [x] 8.3.1 `apps/web`: Next.js static export, TypeScript, no server rendering.
- [x] 8.3.2 Tokens and components read straight from `docs/brand/system`; fonts self-hosted.
- [x] 8.3.3 One route table (`apps/web/src/routes.ts`); `/pay/{id}` and `/stocks/{token}` rewritten to static pages.
- [x] 8.3.4 A typed API client; amounts are `bigint` from end to end; a float in a response is an error, never a rounding.

### Phase 8.4 Component library

- [x] 8.4.1 The main components: spend preview, You keep, market chip, amount input, holdings row, consent, quote timer, status, receipt, recipient, QR code, scanner frame, buttons.
- [ ] 8.4.2 Skeletons, errors and empty states for the screens still to come.
- [ ] 8.4.3 A real VoiceOver and TalkBack pass.
- [x] 8.4.4 A development-only gallery, checked with axe. *Visual snapshots still to add.*

### Phase 8.5 PWA and web security

- [x] 8.5.1 Manifest, icons, theme colours; a service worker that caches only the shell; the offline screen.
- [x] 8.5.2 `_headers` written at build time.
- [x] 8.5.3 One Content-Security-Policy per page with build-time hashes (decided).
- [x] 8.5.4 Trusted Types; no `dangerouslySetInnerHTML`.

### Phase 8.7 Version 2 of the design in the app

- [x] 8.7.1 Tokens, components, typefaces and stock logos replaced; no gradient left anywhere.
- [x] 8.7.2 Navigation: Home, Stocks, Activity; a sidebar from 900px.
- [x] 8.7.3 Every screen checked in light and dark, at phone, tablet and desktop sizes, and with reduced motion.
- [x] 8.7.4 Motion: digits that roll, a pay button that becomes the wait and then the receipt, a chart that bends between ranges.

### Phase 8.6 Deploy

- [x] 8.6.1 [Owner said yes] The Cloudflare Worker `pouch` at `usepouch.xyz`, built from `main` (a Worker instead of Pages, decided). Branch previews are off. **Passkeys belong to the address, so the final address comes before the first real account.**
- [x] 8.6.2 A scan that fails the build if a key pattern or a secret's name appears in it (R24).

### Test cases

| ID | Case | Expected |
|---|---|---|
| TC8.1 | Headers on production | All present; one CSP per response |
| TC8.2 | Every route | No CSP violation |
| TC8.3 | Lighthouse | Installable; no failed accessibility audit |
| TC8.4 | axe on the gallery | No serious issue |
| TC8.5 | Text and background pairs | At least 4.5:1 for body text |
| TC8.6 | A planted fake key | The build fails |
| TC8.7 | A cold load of `/pay/abc` | The pay page renders |
| TC8.8 | Offline after the first load | Shell and offline message; no stale balances |

### Exit gate

- [ ] The app live at `usepouch.xyz` (done; TC8.1 and TC8.7 checked there); the rest of TC8 green.

---

## Stage 9: Accounts, onboarding and home

**Goal:** a person creates a quantum-safe account in under a minute, keeps a recovery code they understand, and sees exactly what they hold and can spend.
**Spec:** technical §10.1–10.4, §10.10–10.11; product §3.2–3.3, §4.2.1, §5.1–5.3, §10.5.
**Needs:** Stage 8. Reads the chain directly.

### Phase 9.1 Keys on the device

- [x] 9.1.1 Everyday key from a passkey (WebAuthn PRF), nothing secret stored; or sealed with a password.
- [x] 9.1.2 The key exists in memory only while it signs.
- [x] 9.1.3 Open an existing account with its passkey on a new device.
- [x] 9.1.4 The address computed on the device; no address is given out until the factory is live on mainnet.
- [x] 9.1.5 A password account warns that clearing the browser removes the key, and offers the recovery file again. *On the creation step, in Security and when signing out.*
- [ ] 9.1.6 Device tests: iPhone, Android, Windows and Mac browsers, and the installed app (T4).
- [x] 9.1.7 Nothing is awaited between a tap and the passkey prompt.

### Phase 9.2 Onboarding

- [x] 9.2.1 Welcome: create with a passkey or a password. No field anywhere accepts another wallet's recovery phrase or key.
- [x] 9.2.2 The recovery code, shown once, with copy; the account is saved only after the person confirms they kept it.
- [x] 9.2.3 Country and age confirmation, disclosures in plain words (product §5.3, §10.4); blocked countries see a clear screen. *`CountryScreen.tsx`. The answer stays on the device. Recovery is never blocked.*
- [x] 9.2.4 A short, honest explanation of "quantum-safe": what it protects, and what it doesn't. *`/settings/about`, linked from Welcome and Settings.*
- [x] 9.2.5 Optional Pouch name. *In Settings, not in onboarding: a name needs an account that is on X Layer (technical §12.7).*

### Phase 9.3 Home

- [x] 9.3.1 Total value, stocks and cash read from the chain; the three dollars shown as Cash.
- [x] 9.3.2 Plain and wrapped forms of a stock shown as one holding on Home. *No extra tap is needed: Pay, Sell and Swap spend the plain form directly and wrap it on the way.*
- [x] 9.3.3 Market chip.
- [ ] 9.3.4 Spendable now from the planner, with its breakdown.
- [ ] 9.3.5 A prompt to finish what is missing: money, recovery check.

### Phase 9.4 Recovery screens

- [x] 9.4.1 **Start a recovery:** paste the code on any device, make a new everyday key, sign with SLH-DSA, send it through the relayer. The saved text includes a key ID, so an account that has never paid can be recovered too.
- [x] 9.4.2 The date from which it can be finished, then **Finish**.
- [x] 9.4.3 **"Someone started a recovery"**: a banner on Home and Settings with one action, "Stop it and get a new code". It replaces the recovery key and keeps the everyday key, so whoever has the old code can't simply start again.
- [x] 9.4.4 A practice check of the code that sends nothing ("your code works"). *In Security.*
- [x] 9.4.5 The relayer accepts key and recovery instructions.
- [ ] 9.4.6 The whole recovery rehearsed on a real phone with a passkey. *So far only on a local copy of the chain, with stand-in signature checks and password accounts.*

### Phase 9.5 Receive and Add money

- [x] 9.5.1 Receive: address, QR code, copy, and the "X Layer only" warning.
- [x] 9.5.2 Add money: how to send xStocks and dollars from OKX Wallet, an exchange or another wallet, step by step. *`/add-money`.*
- [x] 9.5.4 "Where are your stocks?" after the recovery code, with four answers (product §5.3).
- [x] 9.5.5 `/bring`: connect OKX Wallet once and move the ticked stocks in (technical §10.12). *Built and tested against a stand-in wallet. The real wallet is 9.5.6.*
- [ ] 9.5.6 [Owner] Try 9.5.5 on a real iPhone and a real Android phone with OKX Wallet (T13), and on a computer with its extension.
- [ ] 9.5.3 "Money arrived" when a balance grows while the app is open.
- [ ] 9.5.7 **Bring stocks from any other wallet** (product §3.3, technical §10.12): on a computer, any browser-extension wallet, with the steps of 9.5.5.
- [x] 9.5.8 **Before the contract goes live:** a security review of the phone hand-off between the two browsers in 9.5.5. *`apps/web/REVIEW.md`: seven gaps and one wrong statement, all fixed. One was serious.*

### Phase 9.6 Holding screens

- [x] 9.6.1 Stock detail.
- [ ] 9.6.2 Cash, Other assets and Hidden tokens.

### Test cases

| ID | Case | Expected |
|---|---|---|
| TC9.1 | Create with a passkey, clear the browser, open with the passkey | The same address |
| TC9.2 | Create with a password, wrong password | Refused; nothing revealed |
| TC9.3 | Every screen searched for a field that takes 12 or 24 words | None |
| TC9.4 | Browser storage after creating an account | No key or seed in the clear |
| TC9.5 | A browser without passkey PRF | The password path is offered |
| TC9.6 | A wrong recovery code; the right one | Refused; accepted |
| TC9.7 | Recovery started by someone else | Banner on Home; Cancel works |
| TC9.8 | 5 plain AAPLx and 3 wrapped | One row, 8.01 shares |
| TC9.9 | An unknown token in the account | Not on Home, never priced |
| TC9.11 | A `/bring` link past its time, with a bad checksum, or naming a token, a pool or zero | Refused before the wallet is asked for anything |
| TC9.12 | The wrong four-digit code; the right one after the link has run out | Cleared; "This link has run out". Nothing is asked |
| TC9.13 | Everything `/bring` can ask a wallet for | Account, network and `transfer` only; no approval, permit or signature |
| TC9.14 | A move whose receipt pays someone else, or failed | Never shown as arrived |
| TC9.15 | What the `/bring` bundle contains | No vault, no signing code |
| TC9.10 | A visitor from the US | A clear "not available" screen |
| TC9.16 | Connect a wallet holding plain AAPLx, wrapped TSLAx and an unknown token | The two stocks listed, the unknown token not; both arrive at the Pouch address shown |
| TC9.17 | Every request made to the connected wallet | Its address, the network and plain transfers to the person's own account; never an approval, a permit or a message |
| TC9.18 | The wallet has no OKB; is on another network; the person refuses the second of two transfers | Said before any confirmation; asked to switch; the first has arrived and the second hasn't moved |
| TC9.19 | The link changes to another account after the right code was typed | Nothing ever goes to the other account; the new link needs its own code |
| TC9.20 | A link on a computer, or naming another account than the one in this browser | Refused, and nothing is asked |
| TC9.21 | Two links for one account at the same second | Different codes, so a code can't be worked out from public facts |

### Exit gate

- [ ] TC9 green on real devices; a full recovery done on mainnet.

---

## Stage 10: Transaction pipeline: Send and Pay

**Goal:** a user can send or pay anyone from cash or any stock. The preview shows exactly what is signed, one confirmation does it, and "Paid" appears only when the chain confirms.
**Spec:** technical §10.5–10.9, §11; product §2.2–2.4, §4.3.1–4.3.3, §4.5, §5.3–5.5, §7, §10.6.
**Needs:** Stages 2 and 9; the relayer (4.8).

### Phase 10.1 The pipeline

- [x] 10.1.1 The instruction is built and fixed before the confirm sheet; the same object is shown and signed.
- [x] 10.1.2 The pool's price is read from the chain and compared with the issuer's price; more than 2% apart → no sale.
- [x] 10.1.3 The most stock that may be sold, signed from the reference price.
- [x] 10.1.4 The relayer delivers and pays the network fee.
- [x] 10.1.5 "Paid" only on a confirmed receipt with the account's own `Paid` event.
- [x] 10.1.6 Compare with Chainlink as well, and check the sequencer, pauses and the sanctions list before signing. *The same checks run before the confirm sheet opens. Chainlink's price must be fresh and within 2% of the issuer's. META and MSFT trade only while the US market is open, on every screen.*
- [x] 10.1.7 A payment kept on the device before it is sent: on reopening, check `paid(paymentId)` first; a retry reuses the same ID; no second payment for the same intent. Do the same check before signing a new payment while an earlier one that failed or got no answer hasn't expired, because anyone can still deliver it. *`lib/pending.ts`. Tested with 300 random runs of lost, late and repeated payments.*
- [ ] 10.1.8 Prices refresh every 30 seconds; changed lines are highlighted and confirmed again.

### Phase 10.2 Send and Pay

- [x] 10.2.1 **Send:** moves the stock or cash itself. **Pay:** the recipient always gets dollars, from cash or by selling.
- [x] 10.2.2 Amount in dollars or shares; recipient with checksum and look-alike checks.
- [ ] 10.2.3 Several sources and "Change sources", with `convertAndPay` (1.6.4). *"Everything I have, cash first" is built. Left: choosing the sources by hand.*
- [ ] 10.2.4 Paying in the stock the recipient prefers (with 1.6.3; needs 6.3).
- [x] 10.2.5 A second confirmation for large or first-time payments, look-alike addresses and contracts (`apps/web/src/lib/caution.ts`): one tick in the confirm sheet, before the key is used.
- [ ] 10.2.6 Send out OKB.

### Phase 10.3 Errors

- [ ] 10.3.1 Every row of product §5.5 that applies, each with a next step.

### Phase 10.7 Mainnet canary [Owner; own accounts; tiny amounts]

- [ ] 10.7.1 Cash to cash; stock to cash; a stock as it is; from a phone and from a laptop.
- [ ] 10.7.2 Check each receipt, the fee and the balances on both sides.

### Test cases

| ID | Case | Expected |
|---|---|---|
| TC10.1 | The API returns another fee address or a different price | The app refuses |
| TC10.2 | Double tap on Confirm | One payment |
| TC10.3 | The tab closes right after sending | On return: paid, or still pending; never a second payment |
| TC10.4 | The relayer is down | "Nothing has been sent"; the money is safe |
| TC10.5 | Offline at Confirm | "You're offline. Nothing has been sent." |
| TC10.6 | The price moves 0.7% on refresh | The line is highlighted and confirmed again |
| TC10.7 | The recipient is a look-alike of a saved address | Warning and second confirmation |
| TC10.8 | The stock is paused by its issuer | Refused in words before signing |
| TC10.9 | Canary payments | As 10.7.2 |

### Exit gate (M2)

- [ ] TC10 green; canaries correct; you pay someone from your phone.

---

## Stage 11: Conversions and after-hours

**Goal:** Buy, Sell and Swap work with fair-price protection, and after hours with explicit consent.
**Spec:** technical §7.4, §8.8, §9.4–9.6, §11.6; product §2.3, §4.3.4, §4.3.7, §5.3, §8, §9.
**Needs:** Stage 10.

### Phase 11.1 Buy

- [x] 11.1.1 A list of the stocks that can be bought, with price and tier; search by name or ticker. *META and MSFT, which have no price feed, can only be bought while the US market is open.*
- [x] 11.1.2 Spend dollars, get a stock: the contract already does it (1.3.4). Add the screen, the instruction and the relayer's checks, with the most dollars that may be spent signed. *Signed the other way round: exactly the dollars chosen are spent, and the least stock accepted is signed.*
- [x] 11.1.3 The right dollar for each stock: USDC or USDG, converting between them when needed, with `convertAndPay` (1.6.3). *USDT0 too, through USDC.*

### Phase 11.2 Sell

- [x] 11.2.1 Stock to your own dollars, with a preview of what you get and what you keep.

### Phase 11.3 Swap

- [x] 11.3.1 One stock to another, with the effective rate against the reference rate and one fee, with `convertAndPay` (1.6.3).

### Phase 11.4 After-hours

- [ ] 11.4.1 [Decision] Turn it on only when 0.3.5 shows how the feeds, the issuer's price and the pools behave while US markets are closed. *Until then the app trades nothing on weekends and US market holidays. On weekdays outside regular hours, stocks with a Chainlink feed trade after the user agrees (technical §11.6).*
- [ ] 11.4.2 The consent step with the exact gap; from 3% to 10% an explicit warning; above 10% no conversion. "Send the stock instead" when the recipient accepts it (5.6.6).
- [ ] 11.4.3 Tier 1 only; half size; the pool within 1% of its own 30-minute average.

### Phase 11.5 When the market reopens

- [ ] 11.5.1 The receipt compares the after-hours price with the first price after reopening.

### Test cases

| ID | Case | Expected |
|---|---|---|
| TC11.1 | Product §8.2: every action in every market state | Allowed or blocked as the table says |
| TC11.2 | Buy $5 of each stock (live state) | The exact stock; dollars spent ≤ the maximum |
| TC11.3 | Buy AAPL holding only USDG | Works through the dollar pool |
| TC11.4 | Swap AAPL → SPY | One fee; the rate within its limit |
| TC11.5 | Closed market: gap 2.9%, 3.1%, 10.1% | Consent; explicit warning; blocked |
| TC11.6 | A stock 10 minutes before a multiplier change | Conversions wait |

### Exit gate

- [ ] TC11 green; one real weekend canary after 11.4.1.

---

## Stage 12: Requests, scan and the pay page

**Goal:** getting paid works end to end: create a signed request, share it as a link or QR code, and have it paid.
**Spec:** technical §12.4, §12.6–12.7; product §2.4, §3.4–3.6, §3.8, §3.11, §4.2.6, §4.3.5, §5.3, §10.6.
**Needs:** Stages 6 and 10.

### Phase 12.0 How a request travels

- [x] 12.0 [Decision] How the first pay links travel. **Decided: short links; the signed request is kept by the relayer, in one small Durable Object each, so no database is needed.** The link holds the request's fingerprint, so the server can't swap it for another. *The earlier idea, a link that carries the whole request, was dropped: a quantum-safe signature makes it about 7,000 characters, which Telegram cuts and a QR code can't hold. The first design here also let a server answer a random ID with someone else's validly signed request; the fingerprint closes that.*

### Phase 12.1 Create a request

- [x] 12.1.1 Amount or open; note; what to receive; expiry; one-time or reusable. Signed with the account's key. *Dollars, set or open. A request for a stock waits; its fields are already in the signed type. `RequestScreen.tsx`.*
- [x] 12.1.2 Share the link; show the QR code.

### Phase 12.2 My requests

- [x] 12.2.1 Status, who paid, receipts, cancel. *For requests made on this device. Receipts are the OKLink link until 13.x.*

### Phase 12.3 Pay a request

- [x] 12.3.1 Open a link → verify the signature on the device → the pipeline with its fields locked. *`PayLink.tsx`. Its status is read again just before signing.*

### Phase 12.4 Scan

- [x] 12.4.1 Pouch links, plain addresses and `ethereum:` links on `@196`; anything else is refused. Pasting does the same. *`ScanScreen.tsx`. The camera's picture stays on the device. Not yet tried with a real phone's camera.*

### Phase 12.5 The pay page for people without Pouch

- [x] 12.5.1 `/pay/{id}`: who asks, how much, for what, in a page anyone can open.
- [x] 12.5.2 Create an account in a minute and pay; or see the address and amount to send from any wallet on X Layer, with the note that the recipient will see "money received", not "request paid".

### Phase 12.6 Get paid your way

- [ ] 12.6.1 "When I get paid, I receive…", signed. *Pouch name: built (6.4).*

### Test cases

| ID | Case | Expected |
|---|---|---|
| TC12.1 | A link with an edited amount | "This request couldn't be verified, so Pouch won't pay it." |
| TC12.2 | A request for NVDA paid from AAPL | The exact NVDA arrives |
| TC12.3 | Two payers, one single-use request | The second is told; nobody pays twice by accident |
| TC12.4 | A QR code for another network | Refused |
| TC12.5 | A first-time visitor opens a pay link on a phone | Paid in under three minutes, account included |

### Exit gate (M4)

- [ ] TC12 green; a request between two phones, paid by link and by scan.

---

## Stage 13: Activity, receipts, notifications and settings

**Goal:** a complete, trustworthy record of money in and out, timely notifications, and every account control.
**Spec:** product §4.7, §5.3, §5.6, §7.7; technical §12.10, §14.3.
**Needs:** Stage 10; Stage 7 for the full history.

### Phase 13.1 Activity

- [x] 13.1.1 **First version from the chain:** past balances and counters show where something happened, then the events there say what. Receipts and "Show older" included. No server needed.
- [x] 13.1.4 Show conversions: one line for a swap or a payment from several stocks, from its `Converted` events.
- [ ] 13.1.2 Full history, filters and search from the indexer. *The full history is served by `GET /v1/activity`. Built in the app: filters and search over what is loaded. Left: read the server's copy, so old activity loads faster.*
- [x] 13.1.3 Only listed assets and Pouch payments appear, so spam and look-alike transfers can't.

### Phase 13.2 Receipts

- [ ] 13.2.1 What was sold and at what price, the reference price and its time, the fee, the OKLink transaction. Share as an image without balances. *Built: what was sold or bought, the price, the fee and the link. Also built: sharing as an image, with addresses instead of saved names. Left: the reference price with its time.*

### Phase 13.3 Notifications

- [x] 13.3.1 Push after a tap; a list in the app; a switch per kind, except security notices. *Done: push and the switches in Settings, and the list behind the bell on Home.*

### Phase 13.4 Settings

- [ ] 13.4.1 Cash first, spending order, never spend, after hours, limits.
- [ ] 13.4.2 **Security:** which key protects the account, check or replace the recovery code, replace both keys, recovery status.
- [ ] 13.4.3 Saved addresses, display currency, country and disclosures, help. *Built: saved addresses on this device, with a warning about look-alikes; country and disclosures; help. Left: display currency.*
- [x] 13.4.5 Hide amounts: the eye on Home and a switch in Settings, kept on this device (brand.md §5.4).
- [x] 13.4.4 Sign out of this device (with a warning when a password account has no recovery code) and Delete my data. *Records of unsettled payments survive signing out, so nobody pays twice.*

### Test cases

| ID | Case | Expected |
|---|---|---|
| TC13.1 | A zero-value transfer from a look-alike address | Not in Activity |
| TC13.2 | A payment that failed | Shown as failed, with "nothing moved" |
| TC13.3 | A shared receipt | **Built.** No balance anywhere |
| TC13.4 | Replace both keys | The old key and the old code no longer work |
| TC13.5 | Own daily limit $100, a $150 payment | `LIMIT_REACHED` |

### Exit gate

- [ ] TC13 green; every setting in product §5.3 works.

---

## Stage 14: Market data and charts

**Goal:** honest, simple charts and change figures, worked out on the device.
**Spec:** technical §12.9; product §4.2.9, §5.3, §5.8; brand.md §8.
**Needs:** Stage 9.

### Phase 14.1 History

- [x] 14.1.1 [Decision] Where it comes from: X Layer's own past blocks, read by the wallet (technical §12.9). *Measured: a month in about 4 seconds.*
- [x] 14.1.2 One reader for prices, shares per token and balances at 97 moments; a rough line first, then the rest; nothing read twice.
- [x] 14.1.3 `poolBlock` for each stock in the reviewed list, checked live.

### Phase 14.2 Working it out

- [x] 14.2.1 A stock's move over a range; 24 hours on the Stocks list.
- [x] 14.2.2 What the market did to everything you hold: dollars, percent, and the line, with your own payments left out and marked.

### Phase 14.3 Local currency

- [ ] 14.3.1 Daily exchange rates; source and time under every converted amount.

### Phase 14.4 Charts

- [x] 14.4.1 Home: 1D, 4D, 1W, 1M. A stock: those and All, with high and low and the hours the market was shut.
- [x] 14.4.2 Follow the line with a finger, a mouse or the arrow keys; the whole screen answers for that moment; a screen reader hears it.
- [x] 14.4.3 Loading, a failed read, and an account with nothing in it yet.

### Test cases

| ID | Case | Expected |
|---|---|---|
| TC14.1 | A weekend on the 1W chart | The track marks it; holding it says "market closed" |
| TC14.2 | Receiving $500 | A mark on the line, no gain |
| TC14.3 | Paying $500 while prices don't move | $0.00 moved; the line stays flat |
| TC14.4 | A swap at the market price | No gain, no mark for money in or out |
| TC14.5 | The end of any chart | Equals the figure shown above it |
| TC14.6 | A deposit just before a rise | Percent stays the market's, not inflated by an earlier small balance |
| TC14.7 | One stray trade in a pool | No spike |
| TC14.8 | A stock younger than the range | The line starts when its pool did |
| TC14.9 | Home left open for 5 minutes | About one read a minute, not a whole range each time |

### Exit gate

- [x] TC14 green.

---

## Stage 15: Developer platform

**Goal:** any business can take payments in stocks on X Layer, in person or on its website.
**Spec:** technical §13; product §3.4, §6.3, §7.5.
**Needs:** Stages 7 and 12.

### Phase 15.1 Business profile and keys

- [x] 15.1.1 A **Business** screen: sign the profile once, make an API key, set the webhook address and test it. *Decided: one business for each account, instead of a separate page of "apps".*
- [x] 15.1.2 API keys, shown once, replaceable, able to make and read checkouts and nothing else. *Kept as a SHA-256 (technical §13.1).*

### Phase 15.2 `@pouch/sdk`

- [x] 15.2.1 `createCheckout` and `getCheckout`. It holds no key that can move money, and works out every link itself.
- [x] 15.2.2 `verifyWebhook` with a constant-time comparison and a 5-minute window.
- [ ] 15.2.3 The reading and quoting methods of technical §13.2. *Needs Stage 5.*
- [ ] 15.2.4 [You] An npm account, if we want `npm install @pouch/sdk` by name. *Until then it installs from the site's own link.*

### Phase 15.3 React components

- [x] 15.3.1 `<PayWithStocks />`.
- [ ] 15.3.2 `<StockAmount />` and `<MarketChip />`.

### Phase 15.4 Real business payments

*This replaces the demo shop (decided 31 December 2026): nothing pretend. A business uses Pouch itself.*

- [x] 15.4.1 **Take a payment** on the Business screen: amount and what it's for, a QR code and link, and "Paid" when X Layer has it.
- [x] 15.4.2 The checkout page: proved on the customer's device, paid from stocks or dollars, with a link back to the business.
- [ ] 15.4.3 [You] A real business takes a real payment on mainnet. *Waits for the deployment.*

### Phase 15.5 Documentation

- [x] 15.5.1 The guide at `/developers`: quickstart, webhook checks, errors, and the API for other languages. *Tests run its code.*
- [x] 15.5.2 Five pages instead of one: Overview, Quickstart, Webhooks, API reference, Security, with a text copy of each and `/llms.txt` for coding tools (technical §13.5).
- [ ] 15.5.3 A way to try a checkout without real money.
- [ ] 15.5.4 The webhook check in other languages, run by tests like the rest.

### Test cases

| ID | Case | Expected |
|---|---|---|
| TC15.1 | The SDK and the wallet describe the same instruction | Identical lines |
| TC15.2 | A tampered webhook body; an old timestamp | Refused |
| TC15.3 | A business checkout, end to end (product §3.4) | Paid only from X Layer's record, then one signed webhook |
| TC15.4 | The quickstart from an empty folder | Works without help |

### Exit gate (M5)

- [ ] TC15 green; the demo script (product §13.3) runs on mainnet.

---

## Stage 16: Hardening and stress testing

**Goal:** find and fix what breaks before users do. No new features.
**Spec:** technical §16–§19; product §5.5, §10.
**Needs:** Stages 9–15.

- [ ] 16.1 **Security:** every row of technical §16.1 with its evidence; `/security-review`; dependencies pinned and reviewed; final headers. *Done so far: the live headers checked, no known dependency vulnerabilities, and the GitHub checks' outside actions pinned to exact commits.*
- [x] 16.2 **Edge cases:** every row of product §5.5, §10.5.3 and §10.6 has a test; every outside service fails safely (issuer's API, RPC, Chainlink, relayer, database). *[edge-cases.md](edge-cases.md) names the test for each row, and the step for the parts that aren't built; a test keeps it in step with product.md.*
- [ ] 16.3 **Free-tier budget:** requests per user per day, CPU per route, database writes (T11).
- [ ] 16.4 [Owner] **Devices:** the full script on an iPhone and an Android phone.
- [ ] 16.5 **Accessibility and copy:** WCAG 2.2 AA; no banned words; "tracks AAPL", never "Apple shares". *Done so far: an automatic WCAG 2.2 AA scan (axe) of 35 wallet screens with an account holding cash and stocks, on a local copy of X Layer; what it found is fixed. Left: a screen reader by hand, real devices, and the copy.*
- [ ] 16.6 [Owner] **Bug bash:** use Pouch every day with small amounts and report everything.

| ID | Case | Expected |
|---|---|---|
| TC16.1 | Threat model | Every row has evidence |
| TC16.2 | Every RPC down | Conversions stop; the app explains; nothing stale looks live |
| TC16.3 | Two devices pay the same request at once | One payment |
| TC16.4 | A hostile relayer (a test server) | It can refuse or delay, and nothing else |

### Exit gate

- [ ] No critical or high issue open; budgets met.

---

## Stage 17: Mainnet rehearsal and launch

**Goal:** open Pouch to real users safely: rehearsed with real money, monitored, documented, with low limits that rise only on evidence.
**Spec:** technical §16.4, §18.4–18.5; setup-plan Phases 7–8; product §10.4, §14.
**Needs:** Stage 16.

- [ ] 17.1 **Monitoring** (technical §18.4) with alerts to your phone; the live tests every day.
- [ ] 17.2 **Runbooks** (technical §18.5), each drilled once; a weekly database export.
- [ ] 17.3 [Owner] **Real-money rehearsal** (setup-plan Phase 7).
- [ ] 17.4 **Legal:** terms, privacy, disclosures, `SECURITY.md`. [Owner] A legal review for each launch country, or your logged decision to go without; confirm the free plans allow commercial use.
- [ ] 17.5 **Launch settings:** low limits per payment and per day; remove the invited-users list if one is used.
- [ ] 17.6 [Owner] **Go live** and announce.
- [ ] 17.7 **After launch:** an independent audit as soon as it can be paid for; raise limits only after weeks without an incident and that audit; more stocks as they pass technical §5.7; card top-ups; wrong-network help (T12); every X Layer upgrade tested before it activates.

| ID | Case | Expected |
|---|---|---|
| TC17.1 | Each alert triggered on purpose | Reaches your phone |
| TC17.2 | Payments stopped (relayer off) and started | The app explains; nothing lost |
| TC17.3 | Rehearsal flows | All correct |
| TC17.4 | A database export restored | Intact |

### Exit gate (M6)

- [ ] Every box above ticked; your go.

---

## Website track: usepouch.xyz, screens to try, link previews

**Spec:** the design is the spec: `docs/brand/v2/site.html`; brand.md §10.4; product §5.2–5.3.

### W1 Landing page

- [x] W1.0 One site: the landing page at `/`, the app from `/home`, pay links at `/pay/{id}` (decided).
- [x] W1.1 On the app's own tokens and components; typefaces self-hosted; no third-party scripts.
- [x] W1.2 Version 2: alternating black and white sections, after plasma.org's layout, with the real screens as pictures. Buttons lead into the app (`/welcome`, `/home`), whose accounts open once the contract is deployed.
- [x] W1.3 Its motion: the pouch in squares, the hours grid, the strip of stocks, the cards going through the pouch. All of it stops for reduced motion.
- [x] W1.6 Version 3: simpler, laid out for a 1210 × 623 window first (brand.md §10.4). The pouch opens as the page scrolls, the one phone is whole, "Explore Pouch" replaces "You keep", and the words are rewritten. Lighter, smaller headings, panels to press, a moving picture of getting paid, and four facts that link to the code behind them.
- [ ] W1.4 Final checks: keyboard, reduced motion, 320px, Lighthouse. *Done: keyboard, reduced motion, 320px; typefaces load first, and sections far down are laid out when they come near. Left: Lighthouse.*
- [ ] W1.5 [Owner] Approve the footer's legal line, the questions' answers and what the page says about being quantum-safe.

### W4 Public docs

- [x] W4.1 Eleven pages of plain Markdown in `docs/public`, shown at `/docs`, linked from the header, the footer and Explore. The developer guide is the five pages of 15.5.2, listed beside them. *Tests check every link, and keep internal files out.*
- [ ] W4.2 [Owner] Only if you want GitBook as well: it needs an account and a paid plan for our own address. It can read `docs/public` as it is.

### W2 Screens you can try (needs Stage 10)

- [x] W2.1 The phone and the panels on the page run the app's own parts on sample money, with no requests and no storage. The phone plays by itself until a click hands it over. The panels wait to be pressed. The footer says the amounts are examples. This replaces the separate Try it simulator.

### W3 Link previews (needs Stage 12)

- [ ] W3.0 [Decision] What a pay link's preview shows. Recommendation: the name and the amount, never the note, an address or a balance.
- [ ] W3.1 Preview tags on `/` and `/pay/{id}`.
- [ ] W3.3 Static images in the version 2 design.
- [ ] W3.4 No public receipt pages for now.

---

## Hackathon track

**X Layer's post-quantum hackathon:** 30 December 2026 to **6 January 2027, 23:59 UTC**; winners on 7 January. It must run on X Layer mainnet. Its co-hosts are X Layer and Pump.fun, and it asks for products for the post-quantum era that **serve real users and deliver real business value**. So everything we show leads with spending stocks, and then says why the key behind it is post-quantum. Judged on commercial potential, real users and activity on the chain, how well post-quantum technology is used, and how complete and easy it is. Only work done during the event counts, and made-up functionality can disqualify.

How Pouch answers each one:

| Judged on | Pouch's answer | Built by |
|---|---|---|
| Commercial potential | A 0.5% fee on every payment from a working product; long-term savings are where quantum risk matters | 1.2, 1.3, technical §9.5 |
| Real users and activity | Every person has their own account on the chain; pay links bring in the next person | Stages 2, 10, 12 |
| Post-quantum technology | ML-DSA-65 for every payment, SLH-DSA for recovery, X Layer's own verifiers and library; no ordinary key can move money | Stages 1, 9 |
| Complete and easy | Passkey to first payment in minutes; no network fees to think about | Stages 8–12 |

- [ ] H.1.1 Follow the path in §2.2 in order. If time runs short, cut from the end of the list, never the tests.
- [x] H.2.1 Re-read the event page for rule changes, and for what it says about OKX Wallet's post-quantum features and the event's soulbound token (SBT). *Same dates and rules. The form needs team information, a working build, steps to check it, and transaction links or contract addresses. OKX Wallet's upgrade is called "upcoming" and the SBT is only named, so there is nothing to build on yet.*
- [ ] H.2.2 What fits honestly: bringing stocks in from OKX Wallet in one step (9.5.5); the SBT if a Pouch account can hold it (T7).
- [ ] H.3.1 [Owner] Invite real people with small amounts and low limits. No payments to yourself dressed up as users.
- [x] H.3.2 A short public page of real numbers, read from the chain: accounts, payments, dollars. *`/numbers`, filled by `scripts/checks/numbers.mjs`. It says nobody has paid yet until the script is run after the first payments.*
- [ ] H.4.1 A 2–3 minute demo video of the live app. *The script is in `docs/submission.md`. It needs the live contract.*
- [ ] H.4.2 README: what it does, how it uses post-quantum technology, addresses, how to check it, and **what was made during the event and what was reused**. The name, the logo, the first interface components and some unit maths predate it; the contracts, keys, relayer, xStocks support, payment screens, charts and the whole current design were made during it. *A first version is there; the addresses and transaction links wait for Stage 2.*
- [ ] H.4.3 [Owner] Send the form before the deadline, with time to spare. *The text is drafted in `docs/submission.md`; its blanks wait for the deployment.*

---

## Appendix A: Spec traceability

### A.1 product.md

| Section | Stage(s) |
|---|---|
| §1 Overview, principles, why quantum-safe, out of scope | All |
| §2 The two sides, actions, delivery, value, market states | 3, 5, 10 |
| §3 Use cases | 9, 10, 11, 12, 13, 15 |
| §4.2.1 Wallet layer | 9, 10 |
| §4.2.2 The account contracts | 1, 2 |
| §4.2.3–4.2.5 Prices, quotes, planner | 3, 5 |
| §4.2.6 Requests and webhooks | 6, 7, 12, 15 |
| §4.2.7 Indexer and receipts | 7, 13 |
| §4.2.8 Compliance | 5 |
| §4.2.9 Market data | 14 |
| §4.4 Liquidity and tiers | 3, 5 |
| §4.7 Data model | 4 |
| §5 Wallet experience | 8–14 |
| §6.3 SDK and API | 4–7, 15 |
| §7 Stock payments · §8 After hours · §9 Swaps | 1, 5, 10, 11 |
| §10 Security, risk, compliance | 1, 5, 9, 16, 17 |
| §11 Fees | 1, 4 |
| §13.3 Demo script | M5, Hackathon track |
| §14 Metrics | 17 |

### A.2 technical.md

| Section | Stage(s) |
|---|---|
| §3 Stack · §4 X Layer | 0, 4, 7 |
| §5 Assets | 0, 1, 3 |
| §6 Hard rules | 3, and RV-RULES everywhere |
| §7 Prices and market state | 3, 5 |
| §8 Liquidity | 1, 5, 11 |
| §9 The account | 1, 2 |
| §10 Keys and signing | 9, 10 |
| §11 Transaction lifecycle | 5, 10 |
| §12 Services | 4, 5, 6, 7, 14 |
| §13 API, SDK, webhooks | 4, 7, 15 |
| §14 Data · §15 Indexing | 4, 7, 13 |
| §16 Security | 1, 8, 9, 10, 16, 17 |
| §17 Testing | §1.6 of this plan |
| §18 Environments and operations | 2, 4, 8, 17 |

---

## Appendix B: Decisions this plan raises

| Task | Decision | Recommendation | Goes into |
|---|---|---|---|
| 5.5.1 | Sanctions screening beyond the issuer's list | The issuer's list at first; a provider before the public launch | technical §12.5 |
| 11.4.1 | When to turn on after-hours selling | After a weekend of measurements | technical §11.6 |
| 15.1.1 | A self-serve developer page | A small one | product §1.7 |
| 17.4 | Launching without a legal review | Yours; product §10.4 asks for one | product §10.4 |
| 12.0 | Pay links without a database for the first release | Yes; stored requests later | technical §12.4 |
| W3.0 | What a pay link's preview shows | Name and amount only | product §5.3 |
| n/a | The fee wallet as a Pouch account, so it is quantum-safe too | Yes, once the contracts are live | technical §9.7 |

**Already decided:** launch decisions L1–L10 (technical §1.4); one instruction with typed steps for wrapping, swaps and several sources (technical §9.6); no aggregator (technical §8.7); plain SQL (technical §3.3); build-time CSP hashes (technical §16.2); HMAC for API keys (technical §13.1); "any" means unconverted (product §4.2.6); charts read from X Layer on the device (technical §12.9); OKX Wallet connected once, for moving stocks in only (technical §10.12); Web Push on WebCrypto (technical §12.10).

---

## Appendix C: Progress log

| Date | Stage / task | What happened |
|---|---|---|
| 2026-12-30 | 1.1–1.4 | `QuantumAccount` and its factory: pay, sell stock for exact dollars, change keys, recover. 38 contract tests |
| 2026-12-30 | 0.3.1, 1.5 | Real ML-DSA-65 and SLH-DSA signatures accepted by X Layer's own verifiers; payments, sales in five real pools and buys in two run against mainnet's state without sending anything. 11 live tests |
| 2026-12-30 | 3, 8, W1 | Pouch's rules library, brand, components, app shell and landing page brought in and adapted to xStocks on X Layer |
| 2026-12-30 | 4.8.1, 9.1–9.3, 10.1–10.2, 11.2 | The relayer, and working screens: Welcome, Home, Receive, Send, Pay, Sell, Stock |
| 2026-12-30 | 0.1.5 | First commit pushed to GitHub |
| 2026-12-30 | 0.3.2–0.3.4 | Eight stocks, six Chainlink feeds, eight pools and the USDG/USDC pool checked on the chain |
| 2026-12-30 | n/a | `product.md`, `technical.md`, `setup-plan.md` and this plan rewritten for X Layer mainnet and xStocks |
| 2026-12-30 | 0.1.3, 0.1.4, 0.1.6 | `CLAUDE.md`, `.env.example` and the CI file written |
| 2026-12-30 | 3.2.2 | NVDA, QQQ and SPCX added, with every stock's Chainlink feed, and a live test of the whole list |
| 2026-12-30 | Baseline | Brand guide, screens and website design translated; every check passes: 125 unit, 38 contract and 22 live tests, lint, typecheck and web build |
| 2026-12-30 | 9.4, 13.1.1 | Recovery and Activity screens built, with the relayer routes for them |
| 2026-12-30 | 1.6, 1.7 | `convertAndPay`: wrapping, swaps and payments from several stocks in one signed instruction, tested against the real wrappers and pools. A lock now stops one instruction from running inside another, which closed a weakness `sellAndPay` also had. The account code changed, so the factory's future address did too |
| 2026-12-30 | 0.1.3, 1.8 | The account contract reviewed rule by rule, with Slither and against the compiler's known bugs (`contracts/REVIEW.md`). One small fix, so the factory's future address changed again. Four gaps in the wallet and relayer fixed (F2 to F4, F6) |
| 2026-12-30 | 4.8.3, 11.3.1, 13.1.4 | Swap and paying from everything you hold, from the wallet through the relayer, each shown as one entry in Activity |
| 2026-12-30 | 0.2.2, 0.2.3, 8.6.1 | `usepouch.xyz` live on Cloudflare's free plan, updated by every push to `main` |
| 2026-12-30 | 11.1 | Buy: exact dollars into any listed stock, from any of the three dollars. Two purchases made in the app on a local copy of X Layer |
| 2026-12-30 | 2.2 | Finished tasks ticked against evidence, and the path to the first release reordered: live first, then safe for others, then requests |
| 2026-12-30 | 1.9.3 | The owner approved the account contract for deployment, as it is in commit `04658f6`: factory `0x493730b1b8e65fbba7a241252196f386eb112556`. The deployment was rehearsed, sending included, on a local copy of X Layer mainnet; the testnet run (2.1.3) was not done |
| 2026-12-31 | 7.5, 15 | Business payments built: signed profiles, checkouts whose link is their fingerprint, API keys, webhooks, the SDK and its guide. The demo shop is dropped, and "shop" became "business" everywhere |
| 2026-12-31 | 8.1.1, 14.1.1 | The owner approved the version 2 design with changes. Brand guide rewritten; product and technical specs changed for the charts and for bringing stocks from OKX Wallet |
| 2027-01-01 | 8.7, W1, W2, 9.5 | Version 2 of the design in every screen and on the website; "Where are your stocks?" and `/bring` |
| 2027-01-01 | 14.1, 14.2, 14.4 | Charts on Home and on each stock, worked out on the device from X Layer's past blocks |
| 2027-01-01 | 9.1, 8.5.4 | The recovery key is made in a worker, so setup never freezes. A page could stay blank when its scripts arrived in the wrong order; the Trusted Types policy now comes with the file that loads the others |
| 2027-01-02 | 13.4.5, W1.4 | Amounts can be hidden. A bar chart is the sign for Stocks. The website draws its first screen sooner |
| 2027-01-01 | 9.5.4, 9.5.5 | Decided by the owner: people can connect a wallet once to bring their stocks in. Before, the specs said Pouch never connects one. Another session built it for OKX Wallet the same day |
| 2027-01-01 | 4.8 | The relayer now does less work for each payment, and does it where Cloudflare allows more computing time, so that it can stay on the free plan. Timed on a development machine: a first payment fell from about 50 ms to 21 ms. Not yet measured on Cloudflare (T11) |
| 2027-01-01 | 0.3.5 | The live tests failed on the New Year's Day holiday because the issuer gave no price. They now skip only that comparison, and only while US markets are closed |
| 2027-01-01 | All | Docs, site text and settings compared with the code, part by part, and corrected. Two differences were in the code. On weekends and US holidays the app still offered to trade stocks with a feed, which technical §11.6 rules out until T1 is answered; now it says why it can't. And without its key the relayer said a payment might have been sent; now it says payments aren't switched on |
| 2027-01-02 | All | The version 2 design and the corrections made on GitHub combined. On weekends and US holidays Pay starts on dollars, "Everything I have" counts only what can be sold, and the website says so |
| 2027-01-02 | 9.5.8 | Security review of the phone hand-off. After the right code was typed, a changed link could have sent the stocks to someone else. Fixed, with a test for each attack. Nothing could have been lost: nobody can bring stocks in before the contract is live |
| 2027-01-02 | W1.6, W4.1 | The website simplified after the owner's review, and public docs added at `/docs`. Two writing skills installed for the words |
| 2027-01-02 | W1.3, W1.6, W2.1 | After a review of another site the owner likes: lighter type, panels in place of phones, cards moving through the pouch, four facts with links to the code. The developer guide and the quantum section from `main` are in. **[Owner] approved, and put live** |
| 2027-01-02 | 6.4, 9.2.5 | Pouch names built: signed by the account, proved on the payer's device, only for accounts on X Layer, and never two that look alike |
| 2027-01-02 | W1, hackathon | The website explains the post-quantum part in its own section, linked from the navigation |
| 2027-01-02 | 2.2, 4.7, 2.3 | The live day rehearsed on a local copy of X Layer: the deploy script gave the expected addresses, `deployed.mjs` passed, and $5 in USDC was paid from the app through the relayer by an account that didn't exist yet. The recipient got exactly $5.00 and the fee address $0.025. The copy has no post-quantum verifier, so a stand-in was used there; the live tests cover the real one. Selling stock wasn't rehearsed: the market was closed |
| 2027-01-02 | 15.5.2 | The developer guide is now five pages, with text copies and an index for coding tools. Writing it showed one rule the old guide missed: a payment can still land up to 10 minutes after its checkout expires |
| 2027-01-02 | 16.1, 16.5 | Accessibility and security pass. Fixed: faint "$0", chart buttons named differently from their labels, Enter not going on from an address, focus lost on the amount step, no message for text that is neither a name nor an address, and "You keep about" rounded up. Outside GitHub actions are pinned |
| 2027-01-02 | 16.2 | Failure tests: X Layer, the issuer's price, Chainlink, the relayer and the database each made to fail. Nothing was signed on a missing or stale price, and payments don't need the database. Fixed: every screen waited without end when X Layer hung (now it says so in under 30 seconds, and in about 2 when X Layer answers with an error); a payment whose answer was unreadable could be shown as a plain failure; a key change that was sent but not confirmed now always says to keep both recovery codes |
| 2027-01-02 | 16.2, 10.2.5 | Every row of the error tables matched to a test. Doing it showed protections that were specified but not in the app, now built: a second confirmation for large payments, for first ones above $250, for look-alike addresses and for contracts; no trades around a stock's multiplier change; nothing exchanged into a dollar more than 1% from $1.00; $1 as the least to sell stock for; and "You're offline" before anything is sent |
| 2027-01-02 | 2.2, 0.2.5, 4.7 | **[Owner] The account contract is on X Layer mainnet**, in block 80139249, for 0.00005 OKB. Its code is byte for byte the build. The relayer's wallet sent it, so only one key was exported. Testing the next commands first showed that Windows PowerShell's pipe can break a stored key, so the setup plan now uses `cmd` |
| 2027-01-02 | 4.7 | **[Owner] The relayer is online** at `api.usepouch.xyz`, with its database. It holds the right key, finds the contract and names the right fee wallet |
