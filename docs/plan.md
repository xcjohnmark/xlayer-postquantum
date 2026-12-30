# Pouch: Build Plan

> **Version:** 0.3 · 11 December 2026 · **Status:** Stage 0 in progress
> **Companion docs:** [product.md](product.md) (what and why) · [technical.md](technical.md) (how) · [setup-plan.md](setup-plan.md) (owner accounts, keys and money steps) · [brand.md](brand.md) (brand and design decisions) · [design-toolkit.md](design-toolkit.md) (design workflow and skills)
> **Purpose:** the step-by-step build plan for Pouch, from this repository to a public launch on Base mainnet. Each stage has one goal and one kind of build work. Stages are split into phases, phases into tasks, and every stage carries its own test cases, reviews, iteration loop and exit gate.
> **Rule:** the specs win. If this plan and `product.md` / `technical.md` disagree, fix the plan. If a spec turns out to be wrong, fix the spec first (as a logged decision), then the plan, then the code.

---

## Contents

1. [How to use this plan](#1-how-to-use-this-plan)
2. [Stage map](#2-stage-map)
3. [Stage 0: Foundation and ground truth](#stage-0-foundation-and-ground-truth)
4. [Stage 1: PouchRouter](#stage-1-pouchrouter)
5. [Stage 2: Router on Base mainnet](#stage-2-router-on-base-mainnet)
6. [Stage 3: Shared domain core](#stage-3-shared-domain-core)
7. [Stage 4: Backend platform](#stage-4-backend-platform)
8. [Stage 5: Pricing, quoting and compliance](#stage-5-pricing-quoting-and-compliance)
9. [Stage 6: Requests, receive preferences and names](#stage-6-requests-receive-preferences-and-names)
10. [Stage 7: Indexer, settlement and delivery](#stage-7-indexer-settlement-and-delivery)
11. [Stage 8: Design system and app shell](#stage-8-design-system-and-app-shell)
12. [Stage 9: Wallet connection, onboarding and home](#stage-9-wallet-connection-onboarding-and-home)
13. [Stage 10: Transaction pipeline: Send and Pay](#stage-10-transaction-pipeline-send-and-pay)
14. [Stage 11: Conversions and after-hours](#stage-11-conversions-and-after-hours)
15. [Stage 12: Requests, scan and the pay page](#stage-12-requests-scan-and-the-pay-page)
16. [Stage 13: Activity, receipts, notifications and settings](#stage-13-activity-receipts-notifications-and-settings)
17. [Stage 14: Market data and charts](#stage-14-market-data-and-charts)
18. [Stage 15: Developer platform](#stage-15-developer-platform)
19. [Stage 16: Hardening and stress testing](#stage-16-hardening-and-stress-testing)
20. [Stage 17: Mainnet rehearsal and launch](#stage-17-mainnet-rehearsal-and-launch)
21. [Appendix A: Spec traceability](#appendix-a-spec-traceability)
22. [Appendix B: Decisions this plan raises](#appendix-b-decisions-this-plan-raises)
23. [Appendix C: Progress log](#appendix-c-progress-log)

---

## 1. How to use this plan

### 1.1 Structure

- **Stage:** one major build process with one goal, for example "the router contract" or "the transaction pipeline". Each stage opens with its goal, what is deliberately left out of it, the spec sections it implements and what it needs first. It ends at an **exit gate**: conditions that must all be true before a stage that depends on it starts.
- **Phase:** a coherent piece of a stage that can be built, tested and reviewed on its own. A phase normally lands as one pull request.
- **Task:** one concrete action, written as a checkbox with an ID `stage.phase.task` (for example `5.3.2`). Commit messages and pull requests name the task IDs they complete.
- **Test cases:** every stage has a table with IDs `TC<stage>.<n>` (for example `TC5.14`). The ID goes in the test's name, so a failing test points straight back to this plan.
- **Review:** the reviews that run at the end of the stage (§1.4) and what each one checks.
- **Iteration:** what to loop on inside the stage, and when to stop looping.

There are **no dates or durations** in this plan. Stages are ordered by dependency, and the gates decide when to move on.

### 1.2 Who does what

- Tasks with no tag are built by **Claude** in this folder.
- **[Owner]** tasks are yours: anything that creates an account, holds a key, signs a transaction, spends money or makes a product or legal call. The ground rules in [setup-plan.md](setup-plan.md) apply: no secrets in chat or in files, and every mainnet or money step waits for your yes, each time.
- **[Decision]** tasks are choices the specs leave open, or get wrong. Claude writes the options and a recommendation; you decide; the decision goes into `technical.md` (or `product.md`) before any code depends on it. All of them are listed in [Appendix B](#appendix-b-decisions-this-plan-raises).

### 1.3 The loop inside every phase

1. **Read** the spec sections the phase names.
2. **Test first** for anything that touches amounts, prices, addresses or signatures: write the failing test cases from the stage's table.
3. **Build.**
4. **Check** locally: `npm run check` (lint, typecheck, tests); `npm run test:contracts` (contract unit tests, no network) and `npm run test:fork` (base-forge against mainnet state).
5. **Review** with the reviews the stage lists.
6. **Iterate:** fix, add a regression test for every bug found, run everything again.
7. **Close:** CI green, boxes ticked here, specs updated with anything learned, commit naming the task IDs, a line in the [progress log](#appendix-c-progress-log) when a stage or milestone completes.

### 1.4 Review kinds

| Code | Review | How | Used for |
|---|---|---|---|
| **RV-RULES** | Hard-rule review | Walk technical §6 (R1–R25) against the diff. Every rule the change touches gets a ✔ and the test that enforces it (technical §17.5) | Any change to amounts, prices, addresses, signing or contracts |
| **RV-SPEC** | Spec conformance | Compare the built behaviour with the named spec sections line by line. List every deviation and resolve it: fix the code, or update the spec as a logged decision | Every stage |
| **RV-CODE** | Code review | `/code-review` at high effort on the stage's diff; `/simplify` for cleanups | Every stage that writes code |
| **RV-SEC** | Security review | `/security-review`, the `grill:security` and `grill:edge-cases` agents, and the rows of the technical §16.1 threat model that apply | Contracts, sign-in, signing, requests, webhooks, hardening |
| **RV-DESIGN** | Design review | `better-interface` (umbrella), `better-accessibility`, `better-writing`, `design:design-critique`, on real screens at phone size | Every stage that ships UI |
| **RV-OWNER** | Owner review | You see it working (a demo, a link, a transaction on your phone) and approve | The end of every stage |

### 1.5 Definition of done (every task)

A task is done only when all of these hold:

- Code and tests are committed and CI is green.
- No amount, price or multiplier touches a JavaScript `number` or floating point (R1), and every amount field names its unit (R2).
- No secret is in the repository, the client bundle or the logs (R23–R25).
- Every user-facing string uses money language (product §1.6 principle 3): no "token", "gas", "slippage", "bps" or raw hex unless the user asks for it.
- Anything learned that contradicts or completes a spec is written back into `product.md` or `technical.md`; a resolved ⚠ item is marked resolved in technical §20.
- The box in this plan is ticked.

### 1.6 Test layers and conventions

| Layer | Tool | Location | Runs |
|---|---|---|---|
| Contract unit | `forge test` with base-std mocks (`npm run test:contracts`, which skips `test/fork` and `test/b20`) | `contracts/test/unit` | Every pull request |
| Contract with real B20 precompiles | `base-forge test --match-path "test/b20/*"` | `contracts/test/b20` | Every pull request that touches `contracts/` |
| Contract fork | `base-forge test --match-path "test/fork/*" --fork-url $BASE_RPC_URL --fork-block-number <pinned>` (`npm run test:fork`) | `contracts/test/fork` | Every pull request that touches `contracts/` (pinned block) |
| Invariant and fuzz | Foundry invariants | `contracts/test/invariant` | Every pull request (short); deep runs before every tag |
| TypeScript unit and property | Vitest (+ fast-check for properties) | `packages/*/test`, `apps/*/test` | Every pull request |
| Worker | Vitest with `@cloudflare/vitest-pool-workers` (local D1, Queues, Cache) | `apps/api/test` | Every pull request |
| Integration | base-anvil fork of mainnet + local Worker + router | `tests/integration` | Every pull request (pinned block) |
| End to end | Playwright with a test wallet connector | `apps/web/e2e` | Every pull request |
| Device | A written script run on a real iPhone and Android phone | `docs/device-tests.md` | Before exiting Stages 9, 10, 12, 13, 16 |
| Mainnet canary | Small payments you sign, between your own wallets | Runbook in the stage | Stages 2, 10, 11, 12, 17 and every router or API deploy |

- **Shared test vectors:** `packages/shared/test/vectors/*.json`, read by Vitest **and** by Foundry (`vm.readFile`, `vm.parseJson`), so the router and the quote service can't drift apart (technical §17.4). Integers are always decimal strings.
- **Fixtures:** recorded mainnet responses (Coinbase API pages, RPC batches) live in `fixtures/`, named with the date they were recorded, and are never edited by hand.
- **Pinned fork block:** one constant per suite, moved forward deliberately, never "latest". Reading state at an old block needs an RPC that keeps historical state (archive), so the `BASE_RPC_URL` secret (0.2.9) must be one; the free public endpoint isn't.
- **Gas numbers** (1.8.5, T12, TC1.39) come from `base-forge` only. Stock `forge` reports about 3× the gas for the same B20 calls (technical §17.2).
- **CI minutes:** private repositories get a limited number of free GitHub Actions minutes a month. The heavy suites (B20, fork, invariant, integration, the Playwright matrix) run when their paths change (path filters) and in full on `main`; 16.3.4 checks the monthly total.

---

## 2. Stage map

| Stage | Name | Goal | Main output | Needs |
|---|---|---|---|---|
| **0** | Foundation and ground truth | A repository that can build, test and ship; accounts ready; every risky fact verified | Green CI on GitHub, owner accounts, technical §20 updates | n/a |
| **1** | PouchRouter | A router that enforces every money rule onchain, proven by tests | `contracts/`, `REVIEW.md`, frozen ABI | 0 |
| **2** | Router on Base mainnet | Deployed, verified, owned by the timelock, proven with tiny real payments | Router address, Safes, `DEPLOY.md` | 1; your Safes |
| **3** | Shared domain core | One library of rules shared by the API, the wallet and the SDK | `packages/shared` modules | 0 (3.2–3.4 need Stage 1's frozen ABI) |
| **4** | Backend platform | The API live on the free tier with storage, sign-in, limits and observability | `api.usepouch.xyz/v1/health` | 3 |
| **5** | Pricing, quoting and compliance | Correct, simulated, signable quotes or precise errors | `POST /v1/quotes` | 4 (2 for mainnet addresses) |
| **6** | Requests, receive preferences and names | Signed data nobody else can alter | Requests, preferences and names APIs | 5 |
| **7** | Indexer, settlement and delivery | Every payment and transfer recorded once; reliable webhooks and push | Cron indexer, webhooks, push | 5, 6 |
| **8** | Design system and app shell | Brand turned into tokens, components and a secure installable shell | `usepouch.xyz` shell | 0 (runs alongside 1–7) |
| **9** | Wallet connection, onboarding and home | Get in either way and see your money (read-only) | Read-only wallet | 5, 8 |
| **10** | Transaction pipeline: Send and Pay | Honest one-signature payments | First payments from the wallet | 2, 7, 9 |
| **11** | Conversions and after-hours | Buy, Sell and Swap at any hour, fairly | Conversions | 10 |
| **12** | Requests, scan and the pay page | Getting paid works end to end | Requests in the app, `/pay/{id}` | 6, 10 |
| **13** | Activity, receipts, notifications and settings | A trustworthy record and every account control | The complete wallet | 7, 10 |
| **14** | Market data and charts | Honest charts and change figures | Charts and sparklines | 7, 9 |
| **15** | Developer platform | SDK, components, webhooks and a demo shop | `@pouch/sdk`, demo shop | 7, 12 |
| **16** | Hardening and stress testing | Break it before users do | Fixes, budgets met | 9–15 |
| **17** | Mainnet rehearsal and launch | A safe public launch with low caps | Live Pouch | 16 |

### 2.1 Dependency graph

```text
0 ──> 1 ──> 2
0 ──> 3                      (3.2–3.4 wait for Stage 1's frozen ABI)
3 ──> 4 ──> 5 ──> 6 ──> 7
0 ──> 8                      (design and app shell run alongside 1–7)
5 + 8 ──> 9
2 + 7 + 9 ──> 10 ──> 11
6 + 10 ──> 12
7 + 10 ──> 13
7 + 9 ──> 14
7 + 12 ──> 15
9 … 15 ──> 16 ──> 17
```

### 2.2 Milestones

| # | Milestone | Reached when |
|---|---|---|
| **M1** | Router live on Base mainnet | Stage 2 exits |
| **M2** | Quotes live: any action priced, simulated and explained | Stage 5 exits |
| **M3** | First payment from the Pouch Wallet | Stage 10 exits |
| **M4** | Getting-paid loop: request, scan, pay page | Stage 12 exits |
| **M5** | The demo script (product §13.3) runs end to end | Stages 11, 12 and 15 exit |
| **M6** | Public launch | Stage 17 exits |

### 2.3 Open questions: where each one is resolved

| Item | Question (short) | Resolved in |
|---|---|---|
| T1 | Executor policy accepts the router | **Resolved 11 Dec 2026**; re-run at 2.4.4 and 17.5.2, and on every `PolicyUpdated` (7.2.2) |
| T2 | Feed weekend boundary and overnight behaviour | 0.3.5 → used by 3.5.1 |
| T3 | Pool observation cardinality and fees | 0.3.4 → 2.2.6 |
| T4 | TokenFactory creation history readable onchain | 0.3.6 → 4.6.3 |
| T5 | wagmi 2 exports `baseAccount`; `@coinbase/cdp-wagmi` works with `paymasterService` | 9.1.1 (the paymaster half only if 10.2.3 offers USDC gas) |
| T6 | Coinbase popup in an installed iOS PWA | 9.1.6 |
| T7 | Coinbase Smart Wallet owner getters | 0.3.7 → 9.2.4 |
| T8 | CDP Policy Engine typed-data criteria | 10.1.4 |
| T9 | CDP embedded smart account implementation and EntryPoint | 0.3.9 → 5.5.3, 9.1.5, 10.2 |
| T10 | 0x support for c-stocks | 1.7.4 |
| T11 | Basescan shows B20 `Memo` events | 2.5.2 |
| T12 | Measured gas | 1.8.5 |
| T13 | Permit pause gating; `ALWAYS_BLOCK` ID | 0.3.8 |
| T14 | Wrong-network recovery for smart wallets | Deferred (17.7.5) |
| T15 | USDC gas for EntryPoint v0.6 wallets | 10.2.1 |
| T16 | Free-tier fit: (a) CPU, (b) Alchemy webhooks, (c) nameservers, (d) D1 Time Travel, (e) CDP SDK on Workers, (f) commercial terms | (a) 4.7.5, 16.3.3 · (b) 7.3.2 · (c) 0.2.7 · (d) 17.2.3 · (e) 4.5.5 · (f) 14.2.1, 17.4 |
| Product §15 #2 | Aero exact-output | Confirmed in technical §8.3; proven by TC1.20 |
| Product §15 #9 | Basenames | 6.4.4 |
| Product §15 #10 | Legal classification in each launch country | 17.4.1 |
| Product §15 #12 | Sanctions provider | 5.5.1 |
| Product §15 #15 | Curated Other assets list | 5.4.3 |
| Product §15 #16 | Recovery methods | 9.2.4 |
| Product §15 #17 | Signature firewall with external wallets | 3.4.5; the warning when connecting one, 9.1.8 |
| Product §15 #18 | Finality threshold for shops | 7.5.4 |
| Product §15 #19 | Recognising contract wallets | 5.5.3 |
| Product §15 #20 | FX provider | 14.4 (Coinbase exchange rates, technical §12.9) |
| Product §15 #21 | History backfill | 14.1.1 |
| Product §15 #25 | Fair Pouch names | 6.4.1 |
| Product §15 #8, #13, #14, #23 | Onramp, wrong-network recovery, converting Other assets, profit and loss | Not at launch; 17.7.5 |

---

## Stage 0: Foundation and ground truth

**Goal:** a repository where every later stage can build, test and ship; your accounts and keys ready; and every unverified fact that could change the design checked **before** anything is built on top of it.
**Why it is one stage:** it is all setup and read-only verification. Nothing moves money and nothing is user-facing.
**Out of this stage:** any product code beyond `packages/shared`.
**Spec:** technical §3, §17, §18.3, §20; setup-plan Phases 0–3.
**Status:** in progress. Git, the layout, `packages/shared` (26 tests), CI and the T1 check were done on 11 Dec 2026. Foundry, Base's fork and the `contracts/` workspace (pinned libraries, 3 unit and 3 mainnet fork tests) are in place too.

### Phase 0.1 Repository and tooling

- [x] 0.1.1 Initialise git; npm workspaces (`packages/*`, `apps/*`); TypeScript, Biome, Vitest.
- [x] 0.1.2 `packages/shared`: addresses (technical Appendix A) and unit maths (technical §6.1–6.2), 26 tests.
- [x] 0.1.3 CI workflow: lint, typecheck, test; the contracts job switches on once `contracts/foundry.toml` exists.
- [x] 0.1.4 `.env.example` (names only) and `.gitignore` rules that keep secrets out.
- [x] 0.1.5 First commit and the GitHub remote (`origin` = github.com/xcjohnmark/pouch, private; 11 Dec 2026).
- [x] 0.1.6 Write `CLAUDE.md`: commands, layout, the hard rules R1–R25 on one screen, the owner/Claude split, "no dates in plans". Every later session starts from it.
- [x] 0.1.7 Install Foundry 1.10.1 and Base's fork with `base-foundryup --install v1.5.1` (base-forge, base-anvil; a bare `base-foundryup` installs the older Beryl build), pinned; versions recorded in the README.
- [x] 0.1.8 R1 guard: a script run by `npm run lint` that fails on `parseFloat(`, `Number(`, `.toFixed(` and `Math.round/floor/ceil(` inside amount-handling modules. Exceptions need an inline comment saying why.
- [x] 0.1.9 CI additions: secret scanning (gitleaks), `npm audit --audit-level=high`, and `npm ci` so lockfile drift fails.
- [ ] 0.1.10 [Owner] Branch protection on `main` in GitHub: pull requests required, CI must pass. GitHub's free plan has offered this only for public repositories, so check it for the private repo. If it needs a paid plan, skip it: CI still runs on every pull request, and the gates in this plan still apply.

### Phase 0.2 Owner accounts, domain and keys [Owner]

The step-by-step instructions are in setup-plan.md Phases 0–2. This list tracks them.

- [x] 0.2.1 [Owner] Private GitHub repository `pouch`; send Claude the URL.
- [ ] 0.2.2 [Owner] Cloudflare account on the free plan.
- [ ] 0.2.3 [Owner] CDP project "Pouch": Embedded Wallets allowed domains (`https://usepouch.xyz`, `http://localhost:3000`), a Client API key (keep it to yourself), the Project ID (send it). *Project ID received (public, used in the browser): `834ca17d-d9ba-4aae-be10-0b24c1695b94`. `http://localhost:3000` is an allowed domain on the Pouch project (Wallets › Client configuration; confirmed by the owner's screenshot), and the project has a Client API key (kept by the owner). `https://usepouch.xyz` goes on the production project, not this one. A separate production project that allows only the real domain comes before launch.*
- [x] 0.2.4 [Owner] Base Builder Code registered at dashboard.base.org; send the `bc_…` code. *Received: `bc_jevnhsn2` (public: it is in every transaction's calldata).*
- [ ] 0.2.5 [Owner] Alchemy app on Base Mainnet.
- [ ] 0.2.6 [Owner] Optional: Sentry project for Cloudflare Workers; send the DSN.
- [ ] 0.2.7 [Owner] Domain: add `usepouch.xyz` to Cloudflare and change the nameservers at Pxxl (T16c). If Pxxl can't, tell Claude: the app moves to `app.usepouch.xyz` with a CNAME, and request links (3.8.3, technical §12.4) and the CDP allowed domains (0.2.3) move to that host too.
- [ ] 0.2.8 [Owner] Three signer wallets (phone; laptop in an admin-only browser profile; offline, recovery phrase on paper). About $1–3 of ETH on Base in the laptop wallet.
- [ ] 0.2.9 [Owner] GitHub Actions secret `BASE_RPC_URL` for fork tests: an RPC URL that serves historical state (pinned-block tests read old blocks), such as your Alchemy app's Base Mainnet URL.
- [ ] 0.2.10 [Owner] WalletConnect Cloud project ID (public; needed for the WalletConnect connector in Stage 9). *Not needed to start Stage 9: only the WalletConnect option (a phone wallet connected by QR code) waits for it, and the app hides that option until the ID is set. Get it at dashboard.reown.com (WalletConnect is now Reown): sign up, create a project for Pouch, copy its Project ID, and add `https://usepouch.xyz` to its allowed domains (localhost is always allowed).*

### Phase 0.3 Ground-truth checks (read-only)

Same style as `scripts/checks/t1_executor_policy.py`: read-only calls, no keys, Python standard library only. Each check writes its result into technical §20, or opens a [Decision] if the result changes the design.

- [x] 0.3.1 T1 executor policy: all 13 Tier 1 stocks accept a freshly deployed contract as executor; control case reverts (11 Dec 2026).
- [ ] 0.3.2 *(script written; this build machine's DNS refuses api.coinbase.com, so run it on yours)* `allowlist_snapshot.py`: fetch `/v1/tokenized-stocks` (every page, `page_size=500`), `/nav-feeds` and `/chains`; compare token, feed and registry addresses with `packages/shared/src/addresses.ts`; fail on any difference; save the responses as a dated fixture.
- [x] 0.3.3 `feed_map_check.py` (technical §7.1, "before a feed is mapped"): for each Tier 1 stock, `decimals() == 8`, `description()` names the ticker, the `/nav-feeds` entry matches by address, and the answer is within 5% of the Aero pool's spot price. The COIN feed must fail (its token is not in the list).
- [x] 0.3.4 `pool_check.py` (T3): for each Tier 1 stock, look up the pool at every enabled tick spacing (1, 10, 50, 100, 150, 200, 250) and confirm the pinned one has the most in-range liquidity (technical §8.1). For the 13 pinned pools: `factory.isPool`, token0 = USDC, tick spacing 10, `slot0` decoded with **six** fields, `observationCardinality`, `observe([1800, 0])` succeeds, `fee()`. List every pool below 2,000 cardinality: those need `increaseObservationCardinalityNext` in Stage 2.
- [ ] 0.3.5 *(script written; start it on your machine)* `feed_watch.py` (T2): sample `latestRoundData` for the 13 feeds every few minutes across a full week including a weekend; write a CSV; summarise the observed weekend start and end in ET, overnight behaviour and heartbeat. Runs on your machine. Its result is needed by phase 3.5, not before.
- [x] 0.3.6 T4: read the logs of the Coinbase TokenFactory `0x4bA3…534D`. Can its creation events prove that a token is Coinbase's? The answer shapes the integrity check in 4.6.3.
- [x] 0.3.7 T7: get the Coinbase Smart Wallet implementation from factory v1.1 `implementation()` and confirm the owner getters (`ownerCount`, `ownerAtIndex`) used by the recovery check in 9.2.4.
- [x] 0.3.8 T13: from base-std's source, find whether `permit` is pause-gated and the `ALWAYS_BLOCK` policy ID.
- [ ] 0.3.9 T9 [Owner]: on a throwaway local page (`scripts/checks/cdp-probe`, served at `http://localhost:3000`, an allowed domain from 0.2.3), create a CDP embedded wallet with your email. Claude reads its smart-account implementation and EntryPoint version and records them. Stage 5 (5.5.3) needs the answer, so it can't wait for Stage 9.
- [ ] 0.3.10 Write the results into technical §20 and a dated line in the progress log.

### Phase 0.4 Shared test vectors

- [x] 0.4.1 Create `packages/shared/test/vectors/units.json` with value, raw-needed, shares, raw-from-shares, execution price, fee, band, `maxIn` and `minOut` cases, including every edge row in the table below.
- [x] 0.4.2 A Vitest runner checks every case against `units.ts`. (Solidity reads the same file in 1.8.3.)
- [x] 0.4.3 Document the format in the file: `{ fn, inputs, expected, note }`, integers as decimal strings only.

### Test cases

| ID | Case | Expected |
|---|---|---|
| TC0.1 | Pull request with a lint error | CI fails |
| TC0.2 | Clean pull request | Lint, typecheck and tests pass; the contracts job runs the contract unit tests |
| TC0.3 | Commit containing a fake API-key pattern | gitleaks fails CI |
| TC0.4 | `parseFloat(` added in `packages/shared/src` | R1 guard fails lint |
| TC0.5 | Allowlist snapshot vs `addresses.ts` | Zero differences (or a list fixed before Stage 1) |
| TC0.6 | Value of 1 AAPLc (`100000000` raw) at $250 (`25000000000`) | `250000000` USDC raw |
| TC0.7 | Raw needed for $201.00 (`201000000`) at $250 | `80400000` (rounded up) |
| TC0.8 | Shares of `995000000` raw at multiplier `1020000000000000000` | `1014900000` (10.149 shares) |
| TC0.9 | Fee on `200000000` USDC at 50 bps | `1000000` |
| TC0.10 | Fee on 1 raw unit | `1` (rounded up, R6) |
| TC0.11 | Sell band, reference $250, band 150 bps | `24625000000` passes; `24624999999` fails |
| TC0.12 | `maxIn` for `80400000` with 50 bps tolerance | `80802000` |
| TC0.13 | `feed_map_check` on the COIN feed | Fails, as intended |
| TC0.14 | `pool_check` | 13 pools; USDC is token0; six-field `slot0` decodes |

### Review

- RV-SPEC: every address in `packages/shared` against product Appendix A and technical Appendix A.
- RV-OWNER: CI green on GitHub; accounts list complete.

### Iteration

Any check that contradicts the specs (an address, a feed, a pool, a session boundary) stops the plan at that point. Fix the spec first, re-run the check, then continue.

### Exit gate

- [ ] CI green on GitHub on `main`.
- [ ] Owner tasks 0.2.1–0.2.10 done (0.2.6 optional).
- [ ] Checks 0.3.2–0.3.4 and 0.3.6–0.3.9 done and recorded; 0.3.5 running.
- [ ] The vectors file is in place and green.

---

## Stage 1: PouchRouter

**Goal:** an immutable router that enforces every money-protecting rule onchain (signed bounds, exact delivery, price bands, oracle freshness, exactly-once, the no-change invariant and the fee), proven by unit, real-precompile, fork, fuzz and invariant tests, and frozen ready to deploy.
**Why it is one stage:** all Solidity, one contract, one toolchain. Nothing offchain depends on its internals, only on its ABI.
**Out of this stage:** deployment (Stage 2); anything offchain.
**Spec:** technical §5.3–5.5, §6, §7.1–7.4, §8.2–8.5, §9, §16.1, §17; product §4.2.2, §4.5, §7.3, §9, §10.1.
**Needs:** Stage 0 (Foundry, vectors, `BASE_RPC_URL`).

### Phase 1.1 Foundry project and test base

- [x] 1.1.1 `contracts/foundry.toml` per technical §17.2: solc 0.8.39 pinned, `evm_version = "prague"`, optimizer 200 runs (10,000 made the router too large for Base, technical §17.2), remappings, and a `base` RPC endpoint reading `BASE_RPC_URL`. There is no `hardfork` key: Base's fork has no such setting, and `base-forge` v1.5.1 runs Denim rules with the precompiles on.
- [x] 1.1.2 Dependencies as git submodules pinned by tag: forge-std v1.17.0, OpenZeppelin Contracts v5.7.0, base-std v2.0.0-Denim.
- [x] 1.1.3 Interfaces: Chainlink `AggregatorV3Interface` (copied as an interface only); `IPouchRouter` (technical §9.4); `IAeroPool` with the **six-field** `slot0`, `observe`, `swap`; `IAeroFactory` with `getPool(address,address,int24)` called by its explicit selector (§8.1 ⚠) and `isPool`; `IOracleRegistry`.
- [x] 1.1.4 [Decision] TickMath: choose an implementation whose license allows use here. Aero's code must never be copied (Dromos Restricted Use License, technical §8.2). Record the source and license in `contracts/REVIEW.md`.
- [x] 1.1.5 Mocks: `MockAggregator` (settable answer, `updatedAt`, round ID), `MockSequencerFeed`, `MockOracleRegistry`, `MockAeroFactory`, `MockAeroPool` (callback-based; configurable price, fee and partial fills; able to attempt re-entry), B20 tokens through base-std (`MockB20Factory`, `BaseTest`), a 6-decimal mock USDC.
- [x] 1.1.6 Fork test base, growing from the existing `test/fork/ExecutorPolicy.fork.t.sol` (a new contract pulls, delivers with a memo and returns NVDAc and AAPLc; the exact `InsufficientAllowance` error reaches the caller): `setUp` asserts `block.chainid == 8453` (Denim rules come from running under `base-forge` v1.5.1, not from a check in the test); one pinned block constant; a helper that funds test accounts by impersonating holders of each stock and of USDC.
- [x] 1.1.7 Extend the CI contracts job (it already runs the unit tests with Foundry 1.10.1): install Base's fork with `base-foundryup --install v1.5.1`, then run the B20 tests and `npm run test:fork` (pinned block, secret from 0.2.9), with the path filters of §1.6.

### Phase 1.2 Storage, roles and administration

- [x] 1.2.1 Storage per technical §9.3: `paymentExecuted`, `tokenConfig`, the immutables (USDC, sequencer feed, OracleRegistry, Aero factory) and the timelocked parameters.
- [x] 1.2.2 Roles: owner = TimelockController; the guardian can only `pause()`; the admin can `pause()`; `unpause()` only through the timelock; `rescue()` by the admin Safe, always to `feeRecipient`.
- [x] 1.2.3 A setter for every timelocked parameter, each bounded by a hard-coded ceiling (technical §9.7): `feeBps ≤ 100`, live band ≤ 500, closed band ≤ 1,500, max age ≤ 7 days. [Decision] The TWAP band ceiling is not specified: propose 500.
- [x] 1.2.4 `setTokenConfig` always validates that the token is B20 (`isB20`) with `decimals() == 8`, and that `feeRecipient` passes the stock's receiver policy (technical §9.5a). Only when `convertible = true` does it also require a feed with 8 decimals and a pool that passes `isPool`, with token0 = USDC and token1 = the token. A stock with no feed or pool is configured `allowed = true, convertible = false`: `send()` accepts it, and `pay()`/`swap()` reject it with `NotConvertible` wherever it would have to be converted (product §4.3.2: sends work "for every c-stock, including those without price feeds"; §4.4 Tier 3). The router is immutable, so this can't be added later.
- [x] 1.2.5 Errors (technical §9.6) and the `PaymentExecuted` event (technical §9.4) exactly as specified.
- [x] 1.2.6 `ReentrancyGuardTransient` on every external entry point; `whenNotPaused` on `pay`, `swap` and `send`.
- [x] 1.2.7 [Decision] Fast unpause after a false alarm (technical §9.7 mentions a separate zero-delay proposer). Options: (a) a second TimelockController with zero delay whose only allowed call is `unpause()`; (b) accept the 48-hour delay. Recommendation: (b) at launch, which is simpler and adds no role; revisit if a pause ever happens.

### Phase 1.3 `send()`: no conversion

- [x] 1.3.1 Pull `rawAmount + fee` from `msg.sender` with `transferFrom`, where `fee = ceil(rawAmount × feeBps / 10_000)` in the same token.
- [x] 1.3.2 Deliver with `transferWithMemo(recipient, rawAmount, memo)` for a c-stock or `transfer` for USDC; pay the fee to `feeRecipient` (stocks: `transferWithMemo` with memo = `paymentId`).
- [x] 1.3.3 Exactly-once check, recipient validation (zero, the router, an allowlisted token, USDC, a configured pool), token allowlist, balance snapshot, no-change invariant, event.
- [x] 1.3.4 No oracle, sequencer or band checks: nothing is converted, so it works for Tier 3 stocks (`convertible = false`, 1.2.4) and in every state except a transfer pause.

### Phase 1.4 Price guards

- [x] 1.4.1 `checkSequencer()`: status 0 and `block.timestamp − startedAt > 3600` (technical §7.2).
- [x] 1.4.2 `checkOracle(token, allowClosed)`: `answer > 0`; `block.timestamp − updatedAt ≤ (allowClosed ? closedMaxAge : liveMaxAge)`; `OracleRegistry.getOracleParams(token).paused == false` (R13, technical §7.3–7.4).
- [x] 1.4.3 `checkTwap(pool, twapBandBps)`: `observe([twapWindow, 0])` → mean tick → price; spot within `twapBandBps` of the TWAP, and `twapBandBps ≤ maxTwapBandBps` (technical §8.5; product §8.3 check 2).
- [x] 1.4.4 Price maths with `Math.mulDiv`: `priceE8 = 1e10 × 2^192 / sqrtPriceX96²` without overflow (technical §8.4); execution price rounded down for sells and up for buys (technical §6.2).
- [x] 1.4.5 Band checks: sell `px × 10_000 ≥ ref × (10_000 − bandBps)`; buy `px × 10_000 ≤ ref × (10_000 + bandBps)`; the signed `bandBps`, and for stock to stock the signed `rateBandBps`, must not exceed the configured maximum for its mode (`BandTooWide`). A signed bound is never taken on trust (technical §9.2 principle 4).
- [x] 1.4.6 The maximum price age is fixed in the router (decided: option A). It stores `liveMaxAge` (26 hours) and `closedMaxAge` (4 days), changeable only through the 48-hour timelock and never above 7 days (1.2.3). `PriceGuard` has no `maxAge` field, so a buggy or compromised quote can't loosen it. Technical §7.4 and §9.4 now say the same.

### Phase 1.5 `pay()` delivering cash

- [x] 1.5.1 Steps 1–17 of technical §9.5 for `Delivery.kind == USDC`: mark the `paymentId` first (effect before any interaction), deadline, recipient and token validation, snapshot, pull every leg's `maxIn`.
- [x] 1.5.2 Stock legs: exact-output swap directly on the pinned pool (`zeroForOne = false`, `amountSpecified = −usdcOut`). The callback requires `isPool(msg.sender) && msg.sender == expectedPool` and `amount1 ≤ maxIn`, then pays the pool. After the swap, require `−amount0 == usdcOut` (no partial fills).
- [x] 1.5.3 Per-leg band check and `usdcOut ≤ maxLegUsdc` (R8).
- [x] 1.5.4 Fee in USDC on the USDC delivered; `InsufficientInput` if the cash legs plus every stock leg's `usdcOut` don't cover `exactOut + fee`.
- [x] 1.5.5 Deliver, pay the fee, refund every token's leftover to the payer, assert every balance equals its snapshot (`InvariantBroken`), and emit `PaymentExecuted` with spent tokens and amounts, market state, reference prices and memo.

### Phase 1.6 `pay()` delivering a stock

- [x] 1.6.1 Same stock spent and delivered with nothing converted: fee in that stock (technical §9.5 step 10). The client normally uses `send()` here, but this path must still be correct.
- [x] 1.6.2 Different stock: exact-output buy (USDC → stock) of exactly `d.exactOut`, with `maxIn = floor(usdcAvailable × 10_000 / (10_000 + feeBps))` and `fee = ceil(usdcIn × feeBps / 10_000)` (technical §9.5 step 11).
- [x] 1.6.3 Oracle (and, after hours, TWAP) checks on the delivered stock; band on the buy leg; for stock to stock, the effective rate within `rateBandBps` of the reference rate (`RateOutOfBand`, product §9.3).
- [x] 1.6.4 Delivery with `transferWithMemo`. B20 errors (`PolicyForbids`, `ContractPaused`, `InvalidReceiver`) bubble up unchanged.

### Phase 1.7 `swap()`: Buy, Sell and Swap (exact input)

- [x] 1.7.1 The fee on Buy, as technical §9.5a specifies (the fee is always added on top; product §3.2: $495 spent, $2.48 fee, $2.52 left from $500): the router pulls `amountIn + ceil(amountIn × feeBps / 10_000)` and swaps exactly `amountIn`; the approval equals that total (decoder rule 3.4.2). Sell takes the fee out of the proceeds; Swap takes it once from the intermediate USDC.
- [x] 1.7.2 Buy (USDC → stock, one leg); Sell (stock → USDC, fee out of the proceeds, `minOut` checked on the net amount); Swap (stock → USDC → stock, fee once on the intermediate USDC, combined rate band).
- [x] 1.7.3 Every leg: oracle, sequencer, TWAP when `allowClosed`, band, per-leg cap; `MinOutNotMet` if the output falls short.
- [x] 1.7.4 [Decision] The 0x route (technical §8.7). The router is immutable, so this code path ships now or not at all in v1. Options: (a) implement the AllowanceHolder path (exact approval, `exec`, reset to zero; the Settler target is checked offchain) and fork-test it with a real 0x quote recorded at the pinned block; (b) leave it out of v1. Recommendation: (b), unless T10 shows c-stocks are routable on 0x. Aero direct is the primary route for every flow, and the spec already says nothing breaks without 0x. If (a) is chosen, add its tasks and tests here. Either way, write the result into technical §8.7 **and** product.md, which still describes a 0x adapter and 0x routing (product §4.2.2, §4.2.4, §4.4, §4.6), before Stage 1 closes.

### Phase 1.8 Properties, decimals and gas

- [x] 1.8.1 An invariant handler that calls `pay`, `swap` and `send` with random legs and also **donates tokens to the router** between calls.
- [x] 1.8.2 Invariants: the router's balances change only by donations, never by a payment; no `paymentId` executes twice; the payer is never debited above the signed `maxIn` per leg; the recipient always receives exactly `exactOut`; the fee equals `ceil(base × feeBps / 10_000)` exactly, and `feeBps ≤ 100`. (The fee can exceed 1% of a tiny amount: a 1-raw-unit send pays a 1-unit fee, technical §9.5a. The $0.01 minimum send keeps that out of the app.)
- [x] 1.8.3 A Solidity runner for the shared vectors (`vm.readFile`, `vm.parseJson`) with the same expected outputs as TypeScript.
- [x] 1.8.4 Decimal tests: multipliers 1.0, 1.0005, 8.0 and `type(uint128).max`; a deliberate 100× unit error is stopped by the per-leg cap (R8).
- [x] 1.8.5 Gas snapshots for `send`, `pay` (one leg to cash), `pay` (stock to stock) and `swap` (T12); record them in technical §9.8.

### Phase 1.9 Review, freeze and export

- [x] 1.9.1 Slither: fix every finding or document why it doesn't apply.
- [x] 1.9.2 Written self-review in `contracts/REVIEW.md` against technical §6 (R8, R11, R13–R14, R16–R21), the §9.2 design principles and the router rows of §16.1.
- [x] 1.9.3 RV-SEC: `/security-review` and the `grill:security` and `grill:edge-cases` agents on `contracts/`; every finding fixed or answered in `REVIEW.md`.
- [x] 1.9.4 Freeze: tag `router-v1-rc`; generate the ABI into `packages/shared/src/abi/pouchRouter.ts`; record the ABI hash (the SDK refuses unknown routers, technical §18.3).

### Test cases

| ID | Case | Expected |
|---|---|---|
| TC1.1 | `setFeeBps(101)`; any setter above its ceiling | Reverts |
| TC1.2 | Guardian calls `unpause()` | Reverts; the guardian's `pause()` works |
| TC1.3 | `pay`, `swap`, `send` while paused | `Paused()` |
| TC1.4 | `rescue()` by a non-admin; by the admin | Reverts; tokens go only to `feeRecipient` |
| TC1.5 | `setTokenConfig` with a pool whose token0 isn't USDC; with a non-B20 token | Reverts |
| TC1.6 | `send` $200 cash | Recipient +`200000000`; payer −`201000000`; treasury +`1000000`; router unchanged |
| TC1.7 | `send` 2.5 TSLAc (`250000000` raw) | Recipient +`250000000` with memo; fee `1250000` raw TSLAc to the treasury |
| TC1.8 | `send` reusing a `paymentId` | `PaymentAlreadyExecuted` |
| TC1.9 | `send` to zero, the router, USDC, an allowlisted token, a configured pool | `InvalidRecipient` |
| TC1.10 | `send` of a token not on the allowlist | `TokenNotAllowed` |
| TC1.11 | Donate 1 AAPLc to the router, then `send` and `pay` | Both succeed; the router still holds exactly the donation |
| TC1.12 | Receiver blocked by a B20 blocklist policy (base-forge, real precompile) | `PolicyForbids` bubbles up |
| TC1.13 | Sequencer status 1; status 0 but restarted 30 minutes ago | `SequencerDown`; `GracePeriodNotOver` |
| TC1.14 | Feed answer 0; feed answer −1 | `BadPrice` |
| TC1.15 | Feed 27 hours old in LIVE mode; 5 days old in CLOSED mode; 3 days old in CLOSED mode | `StalePrice`; `StalePrice`; passes (with the TWAP check) |
| TC1.16 | OracleRegistry paused for the stock | `OraclePaused` |
| TC1.17 | CLOSED mode, spot 2% from the 30-minute TWAP, TWAP band 100 | `TwapDeviation` |
| TC1.18 | Price from `sqrtPriceX96` at the NVDAc tick ≈ −2,409 | ≈ $127.2 per token, equal to the TypeScript vector |
| TC1.19 | Sell band boundary (TC0.11) in Solidity | Same pass/fail as TypeScript |
| TC1.20 | Fork, product §3.1: pay $200 cash from AAPLc only | Recipient gets exactly $200.00; $1.00 fee to the treasury; payer debited ≤ `maxIn`; unused AAPLc returned; router unchanged |
| TC1.21 | Fork: pay $300 from $30 cash plus AAPLc | Cash used; the stock leg raises exactly the rest plus the fee |
| TC1.22 | Fork: pay from two stock legs (AAPLc and NVDAc) | Both legs exact; one event lists both |
| TC1.23 | `maxIn` one unit below what the sale needs | `MaxInExceeded` |
| TC1.24 | Deadline one second in the past | `QuoteExpired` |
| TC1.25 | Mock pool fills 2% below the reference with band 150 | `PriceOutOfBand` |
| TC1.26 | Mock pool returns a partial fill | Reverts |
| TC1.27 | Swap callback from a non-pool contract; from a different valid pool | Both revert |
| TC1.28 | Malicious pool re-enters `pay` from the callback | Reverts (reentrancy guard) |
| TC1.29 | Leg value above `maxLegUsdc` | `LegTooLarge` |
| TC1.30 | Fork, product §3.7: $50 from NVDAc, recipient receives AAPLc | Exact AAPLc delivered with memo; fee = `ceil(usdcIn × 50 / 10_000)` in USDC; unused NVDAc returned |
| TC1.31 | Stock to stock with the effective rate outside `rateBandBps` | `RateOutOfBand` |
| TC1.32 | Fork: Buy NVDAc with $495 | Per 1.7.1: `2475000` fee pulled on top; `minOut` met |
| TC1.33 | Fork: Sell AAPLc | Fee out of the proceeds; net ≥ `minOut` |
| TC1.34 | Fork: Swap AAPLc → NVDAc | One fee on the intermediate USDC; rate band checked |
| TC1.35 | Swap with `minOut` above what the pool gives | `MinOutNotMet` |
| TC1.36 | Invariants 1.8.2 | Hold over the configured depth, with donations |
| TC1.37 | Vectors runner | Every row equals the TypeScript result |
| TC1.38 | A leg with a 100× unit error | Stopped by `LegTooLarge` |
| TC1.39 | Gas snapshot | Recorded; a regression above 5% fails CI |
| TC1.40 | `send` of a stock configured `convertible = false` | Delivered with memo; fee in that stock |
| TC1.41 | `pay` or `swap` that would convert a `convertible = false` stock | `NotConvertible` |
| TC1.42 | Signed `bandBps` 301 and 600 while LIVE (configured maximum 300, hard ceiling 500); a `rateBandBps` above the mode's maximum | `BandTooWide` in each case |
| TC1.43 | Legs raising $99 for a $100 payment; legs one raw unit short of `exactOut + fee` | `InsufficientInput`; every balance unchanged |
| TC1.44 | `pay` to zero, the router, USDC, an allowlisted token, a configured pool | `InvalidRecipient`, before any token moves |
| TC1.45 | Return values of `send`, `pay` and `swap`, and the `PaymentExecuted` amounts | Both equal the real balance changes (technical §9.4). Previews are built from the returns in simulation; receipts from the event |
| TC1.46 | CLOSED leg 4% from the reference: signed `bandBps` 450 (gap + 0.5%, warning accepted, 11.4.1); then 300 | Passes; then `PriceOutOfBand` |
| TC1.47 | CLOSED, signed `bandBps` 1,150 (an 11% gap plus the cushion) | `BandTooWide` (the maximum is 1,000) |
| TC1.48 | `send` of 1 raw unit | Succeeds with a 1-unit fee: the formula holds; the app blocks sends under $0.01 (TC3.42) |

### Review

- RV-RULES on the whole contract; RV-SPEC against technical §9.
- RV-SEC (1.9.3); Slither (1.9.1).
- RV-OWNER: you read the summary at the top of `REVIEW.md` and approve deployment.

### Iteration

Every invariant or fork failure is first reproduced as a unit test, then fixed, then the full suite (fork included) runs again. If a rule in the spec turns out to be wrong or impossible to implement (a rounding conflict, a missing ceiling), update technical §9 before changing the code.

### Exit gate

- [ ] All tests green in CI, including fork tests on the pinned block.
- [ ] Slither clean or justified; every RV-SEC finding closed.
- [ ] `REVIEW.md` complete; decisions 1.1.4, 1.2.3, 1.2.7 and 1.7.4 written into technical.md (1.7.4 into product.md too).
- [ ] ABI frozen and exported; tag `router-v1-rc`.
- [ ] Your approval to deploy.

---

## Stage 2: Router on Base mainnet

**Goal:** the router deployed at a deterministic address, verified, owned by the timelock, with your Safes in their roles, configured for the Tier 1 stocks with low caps, and proven by tiny real transactions between your own wallets.
**Why it is one stage:** deployment and administration are an operational process with their own script, checklist and signatures.
**Out of this stage:** any user-facing flow; the guardian pause on mainnet (drilled on a fork here, on mainnet in Stage 17, because unpausing takes the timelock delay).
**Spec:** technical §9.1, §9.7, §9.9, §16.3, §18.3, §19 #22; setup-plan Phase 4 steps 5–7.
**Needs:** Stage 1; your three signer wallets (0.2.8).

### Phase 2.1 Safes

- [ ] 2.1.1 [Owner] Create at app.safe.global with your three signers: Admin 2-of-3; Treasury 2-of-3 (same signers); Guardian 1-of-1 (phone). Send the three addresses.
- [x] 2.1.2 `scripts/checks/safes.py`: read each Safe's owners, threshold and singleton (v1.4.1 SafeL2) onchain and compare with what you intended.
- [ ] 2.1.3 Check that the Treasury passes every Tier 1 stock's receiver policy (`policyId` → `policyExists` → `isAuthorized`).

### Phase 2.2 Deployment script and checklist

- [ ] 2.2.1 [Decision] One router with low caps for both the rehearsal and the launch (recommended; matches setup-plan), or a separate staging router (technical §18.1). With one router, the API keeps an owner-only address allowlist until launch (5.8.3, removed in 17.5.3).
- [ ] 2.2.2 [Owner][Decision] Launch values: `maxLegUsdc` per stock, `feeBps = 50`, band maxima, max ages (26 hours LIVE, 4 days CLOSED), TWAP window 1,800 seconds.
- [x] 2.2.3 `contracts/script/Deploy.s.sol`: CreateX deterministic deployment (salt recorded); TimelockController (48 hours; proposer and executor = Admin Safe; no admin role left with the deployer); the router with the timelock as owner; the initial `tokenConfig` in the constructor (first deployment only): the 13 Tier 1 stocks as convertible, and every other c-stock in the allowlist snapshot (0.3.2) as send-only (`convertible = false`) unless 2.2.2 makes it convertible; guardian role to the Guardian Safe; `feeRecipient` = Treasury; the deployer renounces everything.
- [x] 2.2.4 `contracts/script/PostDeployCheck.s.sol`: asserts every role, the owner, every parameter, every `tokenConfig`, that the bytecode hash equals the frozen build, and that the deployer holds nothing.
- [x] 2.2.5 `contracts/DEPLOY.md`, the written checklist that replaces a second reviewer for a one-person operation (technical §19 #22): pre-flight (balances, RPC, compiler settings), each command, what to check after each step, and what to do if something goes wrong (a failed deployment is simply abandoned: it holds no funds).
- [x] 2.2.6 For pools under 2,000 observation cardinality (0.3.4), prepare the `increaseObservationCardinalityNext` calls (a one-off gas cost you pay).
- [ ] 2.2.7 [Decision] The Base Sepolia preview environment (technical §17.3, §18.1): a test router with Pouch-created 8-decimal B20 tokens, mock feeds and test pools, for branch previews. It tests plumbing only, since there are no c-stocks on Sepolia. Recommendation: skip it at launch; branch previews use the fork stack locally and read mainnet in production, behind the owner-only allowlist.

### Phase 2.3 Fork rehearsal

- [ ] 2.3.1 Run `Deploy` and `PostDeployCheck` on a base-anvil fork with your real Safe addresses. *(Rehearsed with stand-in Safes: `test/fork/Deployment.fork.t.sol`, 5 tests pass. Rerun with yours.)*
- [ ] 2.3.2 Run the Stage 1 fork suite against the rehearsed address.
- [x] 2.3.3 Rehearse a timelocked change end to end (schedule `setTokenConfig`, move time 48 hours, execute through the Safe) and a guardian pause.
- [ ] 2.3.4 [Owner] Walk through `DEPLOY.md` with Claude on the fork, start to finish.

### Phase 2.4 Mainnet deployment

- [ ] 2.4.1 [Owner] Run the deploy command Claude gives you; sign with the deployer wallet.
- [ ] 2.4.2 Verify the contracts on Basescan and Sourcify with the committed compiler settings.
- [ ] 2.4.3 Run `PostDeployCheck` against mainnet.
- [ ] 2.4.4 Re-run `t1_executor_policy.py` against the **real router address** (T1 final).
- [ ] 2.4.5 Record the addresses in `packages/shared/src/addresses.ts`, technical Appendix A.6 and the README.
- [ ] 2.4.6 [Owner] Send the cardinality increases from 2.2.6, if any.

### Phase 2.5 Live smoke test (tiny amounts, your own wallets)

- [ ] 2.5.1 [Owner] `send()` $1 USDC from the laptop wallet to the phone wallet (exact approval, then send).
- [ ] 2.5.2 [Owner] `send()` a small amount of AAPLc with a memo; look at how Basescan shows the `Memo` event (resolves T11).
- [ ] 2.5.3 [Owner] `pay()` a few dollars from AAPLc delivering USDC to the phone wallet. Claude prepares the calldata from a live Metaquoter quote.
- [ ] 2.5.4 Decode every receipt; check the fee reached the Treasury and the router's balances are zero.
- [ ] 2.5.5 Until the router alerts run (7.2.7), Claude checks the router's balances and events after every transaction you make with it. Before launch only your allowlisted wallets can get quotes (5.8.3).

### Test cases

| ID | Case | Expected |
|---|---|---|
| TC2.1 | `PostDeployCheck` on the fork and on mainnet | Every assertion passes |
| TC2.2 | Mainnet bytecode vs the frozen build | Identical |
| TC2.3 | Roles held by the deployer after deployment | None |
| TC2.4 | T1 against the deployed router | All 13 stocks pass |
| TC2.5 | Fork: execute a timelocked change before 48 hours; after | Reverts; then succeeds |
| TC2.6 | Fork: guardian pause | `pay` and `send` revert `Paused()` |
| TC2.7 | Mainnet smoke `send` and `pay` | Exact delivery; fee in the Treasury; router balance zero |
| TC2.8 | Basescan and Sourcify | Both show verified source |
| TC2.9 | Safe check (2.1.2) | Owners and thresholds as intended |

### Review

- RV-SPEC against technical §9.7 and §9.9; the `DEPLOY.md` walkthrough (2.3.4).
- RV-OWNER: the router on Basescan, owned by your timelock, your Safes in the right roles.

### Iteration

If `PostDeployCheck` fails on mainnet, that deployment is not used: fix the script, rehearse again on the fork, and deploy at a new salt.

### Exit gate (M1)

- [ ] Router verified on Basescan and Sourcify; `PostDeployCheck` green on mainnet.
- [ ] T1 green against the real address; T11 recorded.
- [ ] Smoke payments decoded and correct; addresses recorded everywhere.

---

## Stage 3: Shared domain core

**Goal:** one tested TypeScript library holding every rule that the API, the wallet and the SDK must agree on, so they can't drift: units, ABIs, identifiers, typed data, the transaction decoder, the signature firewall, market state, the session calendar, the spend planner and the error catalogue.
**Why it is one stage:** pure functions with no I/O and one test style; every later stage imports it.
**Out of this stage:** network calls, storage, UI.
**Spec:** technical §5–§7.4, §10.5, §10.7–10.9, §11.5, §12.2–12.4, §12.6–12.7; product §2.4–2.6, §4.2.5, §5.4–5.5, §6.3, §10.5.3.
**Needs:** Stage 0. Phases 3.1 and 3.5–3.8 can start straight away; 3.2–3.4 need the frozen ABI (1.9.4).

New modules in `packages/shared/src`: `abi/`, `ids/`, `typed-data/`, `builder-code/`, `decoder/`, `firewall/`, `market/`, `calendar/`, `planner/`, `errors/`, `address-safety/`, `format/`.

### Phase 3.1 Types, units and formatting

- [x] 3.1.1 Branded types `RawAmount`, `UsdcRaw`, `UsdMicros`, `PriceE8`, `MultiplierWad`, `SharesAmount`, `Bps` (R2), with constructors that range-check (R7).
- [x] 3.1.2 Display formatting: shares (multiplier-aware), USD, local currency from a decimal-string rate (never `parseFloat`), "under $0.01" for small network fees.
- [x] 3.1.3 Screen-reader text for amounts, for example "zero point eight zero five shares of AAPL" (product §5.7).
- [x] 3.1.4 Amount input logic: the unit is part of the value (dollars or shares); switching units clears the value (product §5.4).

### Phase 3.2 ABIs and constants

- [x] 3.2.1 ABIs: the router (generated), ERC-20/B20 (base-std), Aero pool, factory and Metaquoter, Chainlink, OracleRegistry, PolicyRegistry, B20Factory, Safe (owners, threshold), Coinbase Smart Wallet owners (from 0.3.7).
- [x] 3.2.2 Selectors and event topics computed with keccak and compared with technical Appendix B in a test.
- [x] 3.2.3 The router ABI hash and `assertKnownRouter(address, abiHash)`.

### Phase 3.3 Identifiers, typed data and attribution

- [x] 3.3.1 [Decision] Exact encodings, written into technical §11.5 and product §4.5: single-use `paymentId = keccak256(abi.encode("pouch.request", requestId))`; reusable adds `payer` and `nonce`; `memo = keccak256(abi.encodePacked(paymentId, utf8(invoiceRef)))` (a keccak hash is already 32 bytes).
- [x] 3.3.2 Random `paymentId`: 32 bytes from `crypto.getRandomValues`.
- [x] 3.3.3 The EIP-712 domain (name "Pouch", version "1", chain ID 8453, `verifyingContract` = router) and the types `PaymentRequest`, `ReceivePreference` and `PouchName` (technical §12.4, §12.6, §12.7). `PaymentRequest` and `ReceivePreference` carry `acceptStockWhenClosed` (bool).
- [x] 3.3.4 Builder Code: `toDataSuffix` from `ox/erc8021`; `hasBuilderCode(calldata)` checks the last 16 bytes; parse several codes in order (an app's code after Pouch's, technical §13.2).
- [x] 3.3.5 SIWE (EIP-4361) message builder and parser with chain 8453 and a nonce.

### Phase 3.4 Transaction decoder and signature firewall

- [x] 3.4.1 `decodeCalls(calls) → Intent | Refusal` (technical §10.8): known targets only (the router, allowlisted tokens, USDC, and a confirmed paymaster for its capped approval); an unknown target or selector is refused.
- [x] 3.4.2 Approval rules: the spender must be the router; the amount must equal what the router call can pull for that token (`maxIn`; `rawAmount + fee` for `send`; Buy per 1.7.1); never unlimited (R19).
- [x] 3.4.3 Intent data for the preview: recipient (checksummed start and end), delivery token and exact amount, each leg's `maxIn` in shares and USD, band, after-hours flag, deadline. The fee rate comes from an onchain read, never from the quote.
- [x] 3.4.4 `matchRequest(intent, signedRequest)`: recipient, amount, token and memo must all match; any mismatch is a refusal (technical §10.8 step 4). One exception: for a request with `acceptStockWhenClosed`, while the market is CLOSED, a `send()` of the payer's stock is accepted if it delivers at least the requested dollars at the last reference price.
- [x] 3.4.5 `firewall(signatureRequest)` (technical §10.9): allow router calls, exact approvals to the router, plain transfers (Send out) and Pouch typed data; deny permits, Permit2 signatures, unlimited approvals, `setApprovalForAll`, EIP-7702 authorisations and any `personal_sign` other than the SIWE message the app itself built.

### Phase 3.5 Market state and session calendar

- [x] 3.5.1 *(weekend boundary assumed Fri 20:00–Sun 20:00 ET until the T2 watch confirms it)* Calendar config: NYSE holidays and early closes for 2026 and 2027; the 24/5 sessions in ET (pre-market 04:00–09:30, regular 09:30–16:00, post-market 16:00–20:00, overnight 20:00–04:00); the weekend boundary taken from the T2 observation (0.3.5); daylight saving handled through the `America/New_York` time zone. An alert fires when the loaded holiday data covers less than the next 6 months, so it is extended before it runs out.
- [x] 3.5.2 `marketState(inputs)` exactly as the technical §7.4 algorithm (HIDDEN, PAUSED with a reason, UNPRICED, LIVE, CLOSED), as a pure function of feed, registry, multiplier schedule, sequencer, continuity, depth and calendar inputs.
- [x] 3.5.3 `liquidityTier()` (Tier 1 at `maxSafeSizeUsd ≥ $1,000`, Tier 2 below, Tier 3 without a feed) and the continuity check (more than 10% from both the previous round and the TWAP → PAUSED).
- [x] 3.5.4 `allowedActions(state, tier)`: the product §8.2 table as data.

### Phase 3.6 Spend planner, delivery resolution and quote maths

- [x] 3.6.1 `resolveDelivery()` (product §2.4): the request, then the signed receive preference, then cash; falls back to cash, with a reason, when the chosen stock can't be delivered. It also reports whether the recipient accepts the payer's stock as is while the market is closed (`acceptStockWhenClosed`, 5.6.6).
- [x] 3.6.2 `plan()` per technical §12.3: cash first (unless the delivery is the same stock), never-spend list, spending order or depth order, state filter, CLOSED caps at 50%, tier limit, per-leg cap, splitting across stocks, the fee raised by the stock legs, `INSUFFICIENT_SPENDABLE` with the maximum possible.
- [x] 3.6.3 `spendableNow()` = `plan()` with an unlimited amount, so Home never promises what the planner can't raise (product §5.4).
- [x] 3.6.4 Bounds: `maxIn = ceil(needed × (10_000 + 50) / 10_000)`; `minOut` = quoted × (1 − 0.5% LIVE or 1% CLOSED); minimum conversion $1.00; minimum send $0.01 equivalent (technical §9.5a).
- [x] 3.6.5 Quote refresh diff: which preview lines moved by more than 0.5% (product §5.3).
- [x] 3.6.6 Large or first-time payment rule: above the user's large-payment threshold (Settings, 13.4.1; default 20% of holdings), or the first payment above $250 to a new address.

### Phase 3.7 Error catalogue

- [x] 3.7.1 Every quote error code (product §6.3) with typed `details` (for example `maxUsdMicros`).
- [x] 3.7.2 Every code and every router, B20 and USDC revert (`PolicyForbids`, `InvalidReceiver`, `ContractPaused`, `PriceOutOfBand`, Circle's blacklist…) mapped to its product §5.5 message and alternatives.

### Phase 3.8 Address and link safety

- [x] 3.8.1 Address validation: exactly 20 bytes; EIP-55 checksum when mixed case (R10); stored lowercase.
- [x] 3.8.2 Look-alike detection: same start and end as a known address with a different middle (product §10.5.3).
- [x] 3.8.3 Parsers: Pouch request links (`https://usepouch.xyz/pay/{id}` only), plain Base addresses, EIP-681 `ethereum:` links with `@8453`. Anything for another chain → "This code is for another network." (R12).
- [x] 3.8.4 Own-owner warning: for a smart account, a recipient equal to the account's own owner EOA gets a warning that it isn't the user's Pouch wallet address (technical §10.2 pitfall).

### Test cases

| ID | Case | Expected |
|---|---|---|
| TC3.1 | Branded constructors with a negative value or above 2^256 − 1 | Throw |
| TC3.2 | Display of `995000000` raw at multiplier 1.02 (product §9.4) | "10.149 shares", never "9.95" |
| TC3.3 | $200 at NGN rate `"1368.48"` | ₦273,696.00, computed without floating point |
| TC3.4 | Selectors and topics vs technical Appendix B | All equal (e.g. `transferWithMemo` `0x95777d59`) |
| TC3.5 | Builder Code "baseapp" | `0x62617365617070070080218021802180218021802180218021` (codes ‖ length ‖ 0x00 ‖ marker, as `ox/erc8021` builds it) |
| TC3.6 | Calldata with an app's code after Pouch's | Both codes parsed, in order |
| TC3.7 | `PaymentRequest` signed by a local account; then one field changed | Verifies; then fails |
| TC3.8 | Single-use `paymentId` derived twice for one request; reusable with two nonces | Identical; different |
| TC3.9 | Decoder: approval to a spender other than the router | Refused |
| TC3.10 | Decoder: approval one unit above the leg's `maxIn` | Refused |
| TC3.11 | Decoder: unlimited approval | Refused |
| TC3.12 | Decoder: unknown router selector; call to an unknown contract | Refused |
| TC3.13 | Decoder vs signed request with a different recipient | Refused |
| TC3.14 | Firewall: EIP-2612 permit; EIP-7702 authorisation; Permit2 signature | Denied |
| TC3.15 | Firewall: Pouch `PaymentRequest` typed data | Allowed, with a plain-words rendering |
| TC3.16 | Calendar: Saturday 12 Dec 2026, 12:00 ET | Closed |
| TC3.17 | Calendar: Friday 25 Dec 2026 and Friday 1 Jan 2027, 11:00 ET | Closed (holidays) |
| TC3.18 | Calendar: a Tuesday at 02:00 ET | Open (overnight session) |
| TC3.19 | Calendar across daylight saving (Sun 14 Mar 2027): regular open on Fri 12 Mar vs Mon 15 Mar | 14:30 UTC vs 13:30 UTC |
| TC3.20 | `marketState`: session open, feed 10.8 hours old (observed in pre-market) | LIVE (within 26 hours) |
| TC3.21 | `marketState`: pending multiplier effective in 90 minutes | PAUSED for conversions |
| TC3.22 | `marketState`: `effectiveAt()` in the past or 0 | No pending update (never test `== 0`, technical §5.5) |
| TC3.23 | `marketState`: sequencer restarted 20 minutes ago | PAUSED for every stock |
| TC3.24 | `marketState`: no feed | UNPRICED; transfers still allowed |
| TC3.25 | Planner, product §3.1: 40 AAPLc, no cash, $200 cash delivery, LIVE | One AAPLc leg raising $201.00 |
| TC3.26 | Planner: $30 cash and AAPLc, pay $100, cash first on | Cash leg $30; AAPLc leg raises $70.50 |
| TC3.27 | Planner: only AAPL held and AAPL on the never-spend list | `INSUFFICIENT_SPENDABLE`, maximum $0 |
| TC3.28 | Planner: amount above one stock's safe size | Split across two stocks in depth order |
| TC3.29 | Planner: CLOSED, only a Tier 2 stock held | Not used; `INSUFFICIENT_SPENDABLE` |
| TC3.30 | Planner: CLOSED, Tier 1 stock with $3,200 safe size | Leg capped at $1,600 |
| TC3.31 | Planner: recipient wants AAPL; payer holds AAPL and cash | No cash leg; same-stock send |
| TC3.32 | Property: `spendableNow()` vs the most `plan()` can raise, over random portfolios | Always equal |
| TC3.33 | `resolveDelivery`: unknown address | Cash |
| TC3.34 | `resolveDelivery`: preference AAPL, recipient blocked by AAPL's policy | Cash, reason `RECIPIENT_BLOCKED` |
| TC3.35 | Conversion of $0.99 | `AMOUNT_TOO_SMALL` |
| TC3.36 | Refresh diff: a line moves 0.6%; another 0.4% | First flagged; second not |
| TC3.37 | First payment of $260 to a new address | Second confirmation required |
| TC3.38 | Pasted address with the same start and end as a saved one, different middle | Look-alike warning |
| TC3.39 | `ethereum:0x…@1?value=…` | Refused: "This code is for another network." |
| TC3.40 | Mixed-case address with a wrong checksum | Rejected |
| TC3.41 | Recipient is the user's own CDP owner EOA | Warning: not your Pouch wallet address |
| TC3.42 | A send under $0.01 equivalent, no conversion | `AMOUNT_TOO_SMALL` (the router itself accepts it, TC1.48) |
| TC3.43 | `matchRequest`: request with `acceptStockWhenClosed`, CLOSED, `send()` of AAPL worth the requested dollars at Friday's reference | Accepted; the same without the flag, or while LIVE, is refused |

### Review

- RV-RULES (R1–R12, R18–R20); RV-SPEC; RV-CODE.

### Iteration

Any disagreement between the TypeScript and Solidity results is settled in the vectors file first, then in whichever side is wrong. Property tests that find a counterexample keep it as a fixed test case.

### Exit gate

- [ ] All tests green, including property tests.
- [ ] The decoder covers every function in the frozen router ABI.
- [ ] Decision 3.3.1 and the Buy fee rule (1.7.1) reflected in the code and the specs.

---

## Stage 4: Backend platform

**Goal:** the API runs at `api.usepouch.xyz` on Cloudflare's free tier with storage, sign-in, limits, errors, chain access and observability in place, before any money logic lands on it.
**Why it is one stage:** platform plumbing every service shares, with no product logic yet.
**Out of this stage:** prices, quotes, requests, indexing.
**Spec:** technical §3.3–3.4, §10.4, §12 (intro), §13.1 (cross-cutting rules), §14, §16.3, §18.2; setup-plan Phase 5 steps 1–2, 5–6.
**Needs:** Stage 3; your Cloudflare account (0.2.2).

### Phase 4.1 Worker scaffold

- [x] 4.1.1 `apps/api`: a Hono app; `wrangler.toml` with `nodejs_compat`, the D1 binding, a Queue producer and consumer, Cron Triggers (every minute, every 5 minutes, daily) and the route `api.usepouch.xyz/*`.
- [x] 4.1.2 Typed `Env`; a config module that refuses to start without its bindings; `.dev.vars` for local secrets (git-ignored).
- [x] 4.1.3 Tests with `@cloudflare/vitest-pool-workers` (local D1, Queues and Cache). First confirm it supports the repository's Vitest major (5); if not, pin `apps/api` to the Vitest version it supports. *Done with `@cloudflare/vitest-plugin` (the renamed pool), which supports Vitest 5, so no pin was needed. Outbound fetches are stubbed in tests.*
- [x] 4.1.4 Three handlers: `fetch` (Hono), `scheduled` (routes each cron to its job), `queue` (routes each message to its delivery).

### Phase 4.2 D1 schema and migrations

- [x] 4.2.1 [Decision] Drizzle ORM or plain SQL migrations (technical §3.3). Recommendation: plain SQL migrations (`wrangler d1 migrations`) with a thin typed query layer: fewer dependencies inside a 10 ms CPU budget, and amounts must be TEXT either way.
- [x] 4.2.2 Tables (product §4.7, technical §14.2): `user`, `wallet`, `profile`, `settings`, `saved_address`, `payment`, `incoming_transfer`, `payment_request`, `receive_preference`, `pouch_name`, `notification`, `push_subscription`, `app`, `api_key`, `webhook_endpoint`, `webhook_delivery`, `quote`, `siwe_nonce`, `session`, `idempotency_key`, `rate_counter`, `price_point`, `pool_depth`, `fx_rate`, `cursor`, `admin_change`, `review_item`, `sanctions_cache`. Product §4.7's `PriceCandle` and `BalancePoint` are not stored: trading candles are fetched and cached, and balance timelines are built on the device (L9, technical §12.9).
- [x] 4.2.3 Rules: amounts are TEXT with unit-suffixed names; addresses lowercase TEXT with `CHECK (length(x) = 42)`; `bytes32` values TEXT of length 66; onchain rows carry `chain_id`, `block_number`, `block_hash`, `tx_hash`, `log_index`, `block_timestamp_ms` and `finality`; timestamps are INTEGER milliseconds.
- [x] 4.2.4 Schema lint test: parse the migrations and fail if any amount, price or multiplier column isn't TEXT (R1).

### Phase 4.3 Cross-cutting middleware

- [x] 4.3.1 Error envelope `{ error: { code, message, details } }` using the Stage 3 catalogue; 404, 405 and 500 have the same shape.
- [x] 4.3.2 Input validation (valibot); every amount input is a decimal string of raw units.
- [ ] 4.3.3 Rate limits (technical §13.1, §14.1). Per IP (public, 60 per minute): a Cloudflare WAF rate-limiting rule, [Owner] added in the dashboard with Claude's values, so there is no D1 write and no stored IP per request; the free plan's rule options set the exact window. Per key (authenticated, 600 per minute) and per payer (quotes, 30 per minute): D1 counters per minute. `429` with `Retry-After`. *Per-payer and per-key D1 limits done; the per-IP WAF rule is yours to add.*
- [x] 4.3.4 `Idempotency-Key` on every POST: the same key within 24 hours returns the first response.
- [x] 4.3.5 CORS: public GETs open; credentials only for `https://usepouch.xyz` and the preview origins; registered origins per API key (Stage 15).
- [x] 4.3.6 Region check from `request.cf.country` (L4), returning `REGION_NOT_SUPPORTED`; the IP is never stored beyond the decision.
- [ ] 4.3.7 Logging without personal data (R25); Sentry (`@sentry/cloudflare`) with personal data scrubbed. *Logs carry no personal data (route patterns only); Sentry waits for your DSN.*

### Phase 4.4 Sign-in (SIWE) and sessions

- [x] 4.4.1 `GET /v1/auth/nonce`: single use, 5-minute lifetime.
- [x] 4.4.2 `POST /v1/auth/verify`: parse SIWE; check domain, chain 8453 and nonce; `verifyMessage` on a Base public client (ERC-6492 for undeployed smart wallets, ERC-1271 for deployed ones).
- [x] 4.4.3 Session cookie: HTTP-only, Secure, `SameSite=Strict` (`usepouch.xyz` and `api.usepouch.xyz` are the same site), 7-day rolling, stored hashed, revocable; `POST /v1/auth/logout`.
- [x] 4.4.4 A session can read the user's own data and create requests. No route a session reaches can move funds; nothing server-side can.

### Phase 4.5 Chain access layer

- [x] 4.5.1 viem public client with an HTTP transport and `batch: true`; CDP Node first, Alchemy on error or after 3 seconds.
- [x] 4.5.2 An outbound-request counter per invocation that throws before the 50th request (free-tier limit).
- [x] 4.5.3 Cache API helpers with lifetimes (10 seconds for prices; 5 minutes for the token list, FX and candles). The cache is never the only copy of anything.
- [ ] 4.5.4 R3 check, at startup and whenever the allowlist changes: read `decimals()` for every allowlisted c-stock (8) and USDC (6). Any mismatch means the API refuses to quote anything (R3: refuse to run) and raises an alert. A token newly seen in the Coinbase list with the wrong decimals is a different case: it goes to review and is never allowlisted (4.6.3, TC4.13). *Partly: the daily job checks every allowlisted stock has 8 decimals; the startup check, and the USDC check, are still to do.*
- [ ] 4.5.5 T16e: do the CDP server SDKs run on Workers? If not, call CDP's REST API directly. Record the answer.

### Phase 4.6 Reference data

- [x] 4.6.1 Coinbase Tokenized Stocks API client: server-side only, paged, tolerant of omitted default fields. The `multiplier` JSON number is never used for maths (multipliers are read onchain).
- [x] 4.6.2 Last-known-good token list stored in D1 and served when the API is down.
- [x] 4.6.3 Daily token-list integrity job (technical §12.5): `isB20`, `isB20Initialized`, `decimals()`, symbol and name against the API; differences against the router's `tokenConfig` open a `review_item` and never change anything automatically. Uses the T4 result if it proved usable. The same daily run refreshes `/corporate-actions` (technical §12.11).
- [x] 4.6.4 `GET /v1/health`: version, router address and ABI hash, D1 reachable, age of the RPC head.
- [x] 4.6.5 Daily cleanup job (technical §12.11): expired quotes, SIWE nonces and idempotency keys, so D1 stays inside its free write and storage limits.
- [ ] 4.6.6 Monthly pool re-check (technical §19 #6), run by the daily job on the first day of each month: repeat the tick-spacing search of 0.3.4 for every convertible stock. A better pool opens a `review_item`; switching goes through the timelock.

### Phase 4.7 Deploy

- [ ] 4.7.1 [Owner] Run `npx wrangler login` once and approve in the browser.
- [ ] 4.7.2 Create the D1 database (location hint `weur`), the Queue and the Worker; apply the migrations.
- [ ] 4.7.3 [Owner] Enter each secret with `wrangler secret put NAME` when asked (`CDP_API_KEY`, `ALCHEMY_API_KEY`, …).
- [ ] 4.7.4 Custom domain `api.usepouch.xyz`.
- [ ] 4.7.5 A script that calls every route and reports CPU time and outbound requests per invocation (T16a).

### Test cases

| ID | Case | Expected |
|---|---|---|
| TC4.1 | SIWE with an EOA | Session cookie issued |
| TC4.2 | The same nonce used twice | Second attempt rejected |
| TC4.3 | Nonce older than 5 minutes | Rejected |
| TC4.4 | SIWE message for chain ID 1 | Rejected (R12) |
| TC4.5 | SIWE from an undeployed Coinbase smart wallet (ERC-6492, fork) | Verified |
| TC4.6 | Public requests from one IP above the WAF rule's rate (on the deployed API) | Blocked by Cloudflare before the Worker runs; no D1 write |
| TC4.7 | Two POSTs with the same `Idempotency-Key` | Identical responses, one side effect |
| TC4.8 | `cf.country = US` on a guarded route | `REGION_NOT_SUPPORTED` |
| TC4.9 | Migration with `usdc_raw INTEGER` | Schema lint fails |
| TC4.10 | Handler that would send 51 outbound requests | Throws before the 51st |
| TC4.11 | CDP RPC returns 503 | Alchemy answers |
| TC4.12 | Coinbase API down | Last-known-good list served; alert raised |
| TC4.13 | Integrity job sees a token with 6 decimals | `review_item` opened; token not treated as convertible |
| TC4.14 | Logs of an authenticated request | No IP, email or name |
| TC4.15 | Credentialed request from an unregistered origin | Refused by CORS |
| TC4.16 | Every route in production | CPU under 10 ms; outbound ≤ 5 (Pouch's budget; the platform limit is 50) |
| TC4.17 | 31st quote in one minute for one payer | `429` with `Retry-After` |
| TC4.18 | USDC `decimals()` mocked as 18 at startup | No quotes served; alert raised (R3) |

### Review

- RV-SEC on sign-in and sessions; RV-RULES (R3, R23–R25); RV-CODE.
- RV-OWNER: `api.usepouch.xyz/v1/health` live.

### Iteration

Any route over the CPU or outbound budget is fixed before the stage closes: batch the RPC calls, cache, or move the work to the client.

### Exit gate

- [ ] `/v1/health` green in production.
- [ ] TC4 green; CPU and outbound budgets met on every route.
- [ ] Decision 4.2.1 recorded; T16e recorded.

---

## Stage 5: Pricing, quoting and compliance

**Goal:** for any action, the API returns a correct, simulated, signable quote, or a precise error with alternatives, and every check it runs matches what the router enforces.
**Why it is one stage:** this is the offchain money brain: price engine, planner, compliance and simulation, all feeding one endpoint.
**Out of this stage:** requests (Stage 6), indexing (Stage 7), any UI.
**Spec:** technical §7, §8.6–8.8, §11.2–11.3, §11.6, §12.1–12.3, §12.5, §13.1; product §2.4–2.6, §4.2.3–4.2.5, §4.2.8, §4.4, §5.5, §6.3, §7.8, §8, §10.3.
**Needs:** Stage 4; Stage 2 for the mainnet router address (until then, a router deployed on the fork).

### Phase 5.1 Local integration environment

- [ ] 5.1.1 A base-anvil fork of mainnet (Denim, pinned block), so B20 precompiles behave as on mainnet; the router at its mainnet address after Stage 2, or deployed by the script before that.
- [ ] 5.1.2 Seed helper: impersonate holders to fund test wallets with USDC and Tier 1 stocks; set up a counterfactual Coinbase smart wallet and an EOA.
- [ ] 5.1.3 The Worker under test points at the fork's RPC; `npm run stack` starts everything.

### Phase 5.2 Price engine

- [x] 5.2.1 One JSON-RPC batch per request for the stocks involved: `latestRoundData`, the sequencer feed, `getOracleParams`, `isPaused(TRANSFER)`, `uiMultiplier`, `newUIMultiplier`, `effectiveAt`, `slot0`, `observe([1800, 0])`.
- [x] 5.2.2 Build the technical §7.6 record with the Stage 3 `marketState`; cache for 10 seconds; failing reads or reads slower than 3 seconds mean PAUSED, never LIVE.
- [x] 5.2.3 Continuity check against the last `price_point` and the TWAP.

### Phase 5.3 Depth (every 5 minutes)

- [x] 5.3.1 Metaquoter binary search (8 steps) for exact-input sells and buys up to 1% impact, as JSON-RPC batches; a few pools per run, in rotation.
- [x] 5.3.2 Store `pool_depth`; a depth older than 15 minutes counts as missing.

### Phase 5.4 Market and holdings endpoints

- [x] 5.4.1 `GET /v1/stocks` (state, tier, price, multiplier, metadata) and `GET /v1/market-state` (per stock, plus calendar status).
- [x] 5.4.2 `GET /v1/holdings/{address}`: batched `balanceOf` for allowlisted stocks, USDC, ETH and the curated Other assets; raw amount, shares and value; Spendable now from the planner. Unknown tokens are never fetched.
- [ ] 5.4.3 The curated Other assets list (ETH and major Base stablecoins) as reviewed config (product §15 #15).

### Phase 5.5 Compliance services

- [x] 5.5.1 [Decision] Sanctions provider (product §15 #12): the Chainalysis Sanctions Oracle plus either the Chainalysis free API or TRM's free API. [Owner] Create the key if one is needed. *Recorded in technical §3.4. [Owner] Create the Chainalysis key and set `SANCTIONS_API_KEY`.*
- [x] 5.5.2 Sanctions check on payer and recipient, cached for 24 hours in D1; only the address is sent (R25).
- [x] 5.5.3 Recipient check (technical §12.5, R11): zero, the router, a pool, a B20 token (`isB20`, because its code is `0xef`) or an allowlisted token → blocked. Address with code → must match a known wallet implementation (Coinbase Smart Wallet via the ERC-1967 slot or `implementation()`, Safe proxies, CDP smart accounts per T9); otherwise flagged "needs confirmation" (product §15 #19).
- [x] 5.5.4 B20 pre-checks for every stock in the quote: `isPaused(TRANSFER)`, then for sender, receiver **and executor (the router)**: `policyId` → `policyExists` → `isAuthorized`.
- [x] 5.5.5 Limits (product §10.3), counted from the `payment` table. Payments that convert: the tier's per-payment, daily LIVE and daily after-hours limits, further capped by each stock's safe size. Sends with no conversion: only the daily limit. The user's own daily limit (Settings, 13.4.1) applies on top when it is lower.

### Phase 5.6 Quote builder

- [x] 5.6.1 Delivery from the Stage 3 resolver; receive preferences read from `receive_preference` (requests plug in at Stage 6).
- [x] 5.6.2 Legs from the planner; routes per technical §8.8 (Aero direct; 0x only if decision 1.7.4 chose it).
- [x] 5.6.3 Live quotes from the Metaquoter (`quoteExactOutputSingleV3`, `quoteExactInputSingleV3`, no price limit; technical §8.6); bounds from Stage 3; the fee rate read from the router.
- [x] 5.6.4 Calls: exact approvals plus the router call; `paymentId`; `deadline = now + 30 s`. After-hours parameters only with consent: `allowClosed`, TWAP band 100, halved caps and `bandBps` 300 by default. When a leg's gap is between 3% and 10% and the user accepts the explicit warning (11.4.1), the quote signs `bandBps = min(1,000, max(300, gap + 50))`: the accepted gap plus a 0.5% cushion, at least 3% and never above the router's `maxClosedBandBps` (1,000), so the warned price can execute. CLOSED swaps: `rateBandBps` 400 by default, widened the same way with consent, at most 1,000 (product §9.7).
- [x] 5.6.5 The quote row is stored only when it is returned to a client; the structured preview carries raw and display units for the wallet to compare with its own decode.
- [x] 5.6.6 "Send the stock instead" (product §8.3). When converting needs the explicit warning (gap 3–10%) or is blocked (above 10%), and the recipient's signed request, or signed receive preference for a plain send, has `acceptStockWhenClosed = true`, the quote also returns a second option: the payer's stock sent as is with `send()` under the request's `paymentId`, for the stock amount worth the requested dollars at the last reference price (rounded up to the next raw unit), plus the 0.5% fee in that stock. Requests created by apps default to false. The router needs nothing new: it never reads requests, so the wallet's decoder (3.4.4) and the indexer (7.1.3) enforce the rule.

### Phase 5.7 Simulation

- [x] 5.7.1 `eth_simulateV1` of approvals plus the router call from the payer; for undeployed smart wallets, simulate the inner calls from the wallet address.
- [ ] 5.7.2 Assertions: every call succeeds; delivered = `exactOut`; payer debit ≤ `maxIn` per leg; router balances unchanged; the expected `Transfer`, `Memo` and `PaymentExecuted` logs. *Partly: calls succeed, delivered = exactOut and debits ≤ maxIn are checked from the receipt event; the router-balance and Transfer/Memo assertions are still to do.*
- [x] 5.7.3 Revert data decoded into error codes. A failed simulation never returns calls.

### Phase 5.8 `POST /v1/quotes`

- [ ] 5.8.1 Pipeline: authentication (session or API key), rate limits, region, sanctions, limits, then builder and simulation. *Session pipeline done; API-key authentication arrives with app registration (Stage 15).*
- [x] 5.8.2 Refresh: `previousQuoteId` returns the changed-lines diff (above 0.5%).
- [x] 5.8.3 Pre-launch flag: only addresses on an owner allowlist get quotes (decision 2.2.1).
- [ ] 5.8.4 Budget: each quote ≤ 5 outbound requests and under 10 ms CPU.

### Test cases

| ID | Case | Expected |
|---|---|---|
| TC5.1 | Stale feed during a session (mocked RPC) | CLOSED, never LIVE |
| TC5.2 | RPC timeout | PAUSED for conversions |
| TC5.3 | Depth row 16 minutes old | Treated as missing |
| TC5.4 | Holdings with AAPLc, USDC, ETH and a spam token | Stocks, Cash and Other assets correct; spam not fetched |
| TC5.5 | LIVE quote: $200 cash from AAPLc (fork) | Simulated; the Stage 3 decoder yields the same intent as the server preview |
| TC5.6 | Saturday quote without consent | `NEEDS_AFTER_HOURS_CONSENT` |
| TC5.7 | Saturday quote with consent | Band 300, TWAP band 100, per-leg cap halved |
| TC5.8 | After-hours gap of 12% (mocked) | `PRICE_GAP_TOO_WIDE`; a cash payment is still quotable |
| TC5.9 | Send to an unknown address (product §3.12) | Delivery is cash |
| TC5.10 | Recipient with a signed AAPL preference | AAPL delivered |
| TC5.11 | Recipient blocked by AAPL's policy (mocked) | Cash, with the reason |
| TC5.12 | Recipient is the NVDAc pool, USDC or the router | `RECIPIENT_NOT_ALLOWED` |
| TC5.13 | Recipient is an unknown contract | "Needs confirmation" flag |
| TC5.14 | Sanctioned recipient (oracle mocked true) | `RECIPIENT_NOT_ALLOWED` |
| TC5.15 | $0.50 conversion | `AMOUNT_TOO_SMALL` |
| TC5.16 | $900 from a stock with $400 safe size, nothing else held | `POOL_TOO_THIN` with max $400 |
| TC5.17 | New-tier payer, $300 paid by selling a stock | `LIMIT_REACHED` |
| TC5.18 | Quote from a US IP | `REGION_NOT_SUPPORTED` |
| TC5.19 | Source stock with the registry paused | `MARKET_PAUSED` |
| TC5.20 | Tier 3 stock as a conversion source | `UNPRICED` |
| TC5.21 | Payer's balance lower than the quote assumes | Refused with a clear code, no calls returned |
| TC5.22 | Refresh after prices moved 0.7% | Changed lines flagged |
| TC5.23 | Quote for an address not on the pre-launch allowlist | Refused |
| TC5.24 | Every quote | ≤ 5 outbound requests; under 10 ms CPU |
| TC5.25 | Saturday quote, gap 6%, warning accepted | Signed `bandBps` 650; simulation succeeds |
| TC5.26 | New-tier payer sends $300 cash, no conversion | Allowed: only the daily limit applies |
| TC5.27 | Saturday, gap 4%, $200 cash request with `acceptStockWhenClosed` | Two options: Sell now (`bandBps` 450) and Send AAPL instead (`send()`, 1.000 AAPL at Friday's $200, fee 0.005 AAPL) |
| TC5.28 | The same request without the flag; then a gap of 11% with the flag | Only Sell now; then only Send AAPL instead |

### Review

- RV-RULES (R13–R16, R19, R21, R22); RV-SPEC against the product §8.2 table; RV-CODE.
- A script compares the router's onchain configuration with the API's configuration (fee, bands, ages, pools, feeds) and fails on any difference.
- RV-OWNER: real quotes for Tier 1 stocks from `api.usepouch.xyz`.

### Iteration

Every quote that simulates but then reverts when replayed on the fork is a bug: capture it as a fixture, fix it, keep the fixture as a test.

### Exit gate (M2)

- [ ] TC5 green on the fork stack and against mainnet reads.
- [ ] Router/API configuration check green.
- [ ] Decision 5.5.1 recorded.

---

## Stage 6: Requests, receive preferences and names

**Goal:** requests, receive preferences and Pouch names are signed by their owners, verified everywhere and served by the API, so neither a link editor nor Pouch's server can change who is paid, how much, or in what.
**Why it is one stage:** all three are user-signed EIP-712 data with the same verification and storage pattern.
**Out of this stage:** the screens (Stage 12); marking requests paid (Stage 7).
**Spec:** technical §11.5, §12.4, §12.6–12.7, §13.1; product §2.4, §4.2.6, §5.3 (Request, My requests), §10.6.
**Needs:** Stage 5.

### Phase 6.1 Requests API

- [x] 6.1.1 `POST /v1/requests`: verify the EIP-712 signature (`verifyTypedData`, with ERC-1271 and ERC-6492); signer = recipient; chain 8453; expiry in the future and within a maximum; amount-type rules (fixed USD, fixed raw stock, open); `receiveToken` is USDC, an allowlisted stock, or zero ("any"); `acceptStockWhenClosed` is a signed bool (false for requests created by apps unless they set it).
- [x] 6.1.2 `GET /v1/requests/{id}`: the signed payload, status (open, paid, expired, cancelled) and, for reusable requests, every payment.
- [x] 6.1.3 Cancel (the recipient's session only) and "my requests".
- [x] 6.1.4 Expiry: checked on read and by the daily job, which marks expired requests and queues `request.expired`. *`request.expired` goes to the app that created the request (7.5).*
- [ ] 6.1.5 `created_by_app` when a registered app creates the request with its API key (the verified-app badge, product §10.2). *With API keys (Stage 15).*

### Phase 6.2 Quotes for requests

- [x] 6.2.1 `POST /v1/quotes` accepts `requestId`: re-verify the signature, require status open, take the delivery from the request.
- [x] 6.2.2 `paymentId` per technical §11.5 (derived for single-use; with payer and nonce for reusable).
- [x] 6.2.3 [Decision] What "any" means for delivery. Proposal: the recipient accepts whatever the payer spends, so nothing is converted (cash, or the payer's stock as is). Write it into product §4.2.6.
- [x] 6.2.4 Errors `REQUEST_NOT_OPEN` and `REQUEST_SIGNATURE_INVALID`; open-amount requests take the payer's amount.

### Phase 6.3 Receive preferences

- [x] 6.3.1 `PUT /v1/receive-preference`: EIP-712 `ReceivePreference(owner, token, acceptStockWhenClosed, nonce, issuedAt)`; the nonce must increase.
- [x] 6.3.2 `GET /v1/receive-preference/{address}`: the preference with its signature; unknown address → `{ token: USDC, signed: false }`.

### Phase 6.4 Pouch names and Basenames

- [x] 6.4.1 Name rules: 3–20 characters of `[a-z0-9-]`, lowercase, no leading or trailing hyphen; a reserved list (brands, "support", "pouch", "admin", tickers); confusable characters or edit distance ≤ 1 to an active name → review (product §15 #25).
- [x] 6.4.2 Claim, change and remove with `PouchName` signatures; an old name is released after 30 days. *Removal uses the owner's session; claiming and changing need the signature, and nonces must increase.*
- [x] 6.4.3 `GET /v1/names/{name}`: address and signature; clients verify before using it.
- [x] 6.4.4 Basenames, read-only: an Ethereum L1 client, `getEnsAddress` with coin type `0x80002105` (ENSIP-19, CCIP-Read); reverse lookups are forward-verified. [Owner] An L1 RPC URL if the provider needs a key. *Needs `L1_RPC_URL` (a public endpoint or your provider URL).*

### Phase 6.5 Saved addresses

- [x] 6.5.1 Create, read, update and delete saved addresses (session). Saving runs the recipient check, the sanctions check and the look-alike check (technical §12.5), and records the Pouch name if the address has one.

### Test cases

| ID | Case | Expected |
|---|---|---|
| TC6.1 | Request whose amount was edited after signing | `REQUEST_SIGNATURE_INVALID` |
| TC6.2 | Request signed by someone other than `recipient` | Rejected on POST |
| TC6.3 | Request whose domain has chain ID 84532 | Rejected (R12) |
| TC6.4 | Quote for an expired request | `REQUEST_NOT_OPEN` |
| TC6.5 | Quote for a cancelled request | `REQUEST_NOT_OPEN`; status cancelled |
| TC6.6 | Single-use request paid, then quoted again | `REQUEST_NOT_OPEN`; an onchain replay reverts `PaymentAlreadyExecuted` (fork) |
| TC6.7 | Reusable request paid by two payers | Two different `paymentId`s; both settle |
| TC6.8 | Request created by an undeployed smart wallet | Verified via ERC-6492 |
| TC6.9 | Preference update with an older nonce | Rejected |
| TC6.10 | Preference for an unknown address | USDC, `signed: false` |
| TC6.11 | Names "pouch", "support", "aaplc", "-amara" | Rejected |
| TC6.12 | Name "arnara" while "amara" is active | Sent to review |
| TC6.13 | Name record whose address was changed on the server | Client verification fails |
| TC6.14 | Known `*.base.eth` name | Resolves through coin type `0x80002105` |
| TC6.15 | Saving the USDC contract address as "Landlord" | Refused (R11) |

### Review

- RV-SEC on every signature path and on replay; RV-RULES (R4, R12, R20); RV-CODE.

### Iteration

Any way found to make the server serve a request, preference or name that the owner didn't sign is a release blocker: fix it, add the test, run RV-SEC again on the whole stage.

### Exit gate

- [ ] TC6 green.
- [ ] Decision 6.2.3 recorded in product.md.

---

## Stage 7: Indexer, settlement and delivery

**Goal:** every Pouch payment and every incoming transfer is recorded exactly once, at the right finality, reorgs are undone, and shops and users are told reliably, on a one-minute cron with no long-running process.
**Why it is one stage:** everything that turns chain events into stored facts and outgoing notifications.
**Out of this stage:** the Activity and notification screens (Stage 13); webhook registration UI (Stage 15).
**Spec:** technical §12.8–12.11, §13.4, §15, §18.4 (indexer rows); product §4.2.6–4.2.7, §4.3.6, §4.5, §5.6.
**Needs:** Stages 5 and 6.

### Phase 7.1 Receipt reports

- [x] 7.1.1 `POST /v1/payments/report { paymentId, txHash }`: fetch the receipt, decode `PaymentExecuted` itself (the client's numbers are never trusted), check the `paymentId` **and** the recipient, delivered token and amount match the quote or signed request (technical.md R20: a `paymentId` alone proves nothing), record the payment as `unsafe`.
- [x] 7.1.2 Payment states `quoted → submitted → settled | failed | expired`; only an indexed event settles a payment (R22).
- [x] 7.1.3 The request turns paid only if the event's delivery matches it: the same token and amount, or, for a request with `acceptStockWhenClosed`, the payer's stock sent by `send()` while CLOSED and worth at least the requested dollars at the last reference price (`price_point`). Webhook and push jobs are queued; the webhook says what was delivered. *Done: the webhook and the recipient's notice are queued when the payment settles.*
- [ ] 7.1.4 Builder Code check on the transaction's calldata (or `userOp.callData`); attribution stored for the metric. *Partly: codes are read from the transaction input; reading them from `userOp.callData` inside `handleOps` is still to do.*

### Phase 7.2 One-minute cron indexer

- [x] 7.2.1 Checkpoint in `cursor`; `eth_getLogs` from the cursor to the head in windows of at most 1,000 blocks, in one call for all addresses and topics listed in technical §15.2 path 2.
- [ ] 7.2.2 Handlers: `PaymentExecuted` (match a row, or insert it as `external`); multiplier events (queue the "dividend or split applied" notice for holders, product §5.6); announcements (queue the corporate-action notice); token `Paused`/`Unpaused`; `PolicyUpdated` (alert and queue a T1 re-check); `OraclePausedSet`; timelock `CallScheduled`/`CallExecuted`/`Cancelled` → `admin_change`. *Partly: payments, timelock, pauses, policy and oracle events are handled; holder notices for corporate actions are opened as review items until push (7.6) exists.*
- [x] 7.2.3 New NAV rounds → `price_point` (for the continuity check and the charts).
- [x] 7.2.4 Finality promotion with the `safe` and `finalized` block tags.
- [x] 7.2.5 Reorgs: on a block-hash mismatch, delete every row from that block onward and re-index in one D1 batch; recompute request status and unsent notifications.
- [x] 7.2.6 A `submitted` payment past its deadline with no event becomes `failed` (or `expired`) and fires `payment.failed`.
- [ ] 7.2.7 Router alerts, live from this stage (the rest of technical §18.4 comes in 17.1): `InvariantBroken`, `Paused`/`Unpaused`, a non-zero router balance, timelock `CallScheduled`, `PolicyUpdated`. They reach you by push and email. *Partly: router admin events, policy changes and a non-zero router balance raise alerts (logged and opened as review items); delivery by push and email comes with 7.6 and 17.1.*

### Phase 7.3 Money arriving from outside Pouch

- [x] 7.3.1 `POST /v1/hooks/alchemy`: verify the signature; keep only allowlisted stocks and USDC; record `incoming_transfer`; read the `Memo` log from the receipt (the log right after its `Transfer`); queue a push. *Needs your Alchemy webhook and its signing key (setup-plan Phase 5).*
- [x] 7.3.2 Register each user's address with the Alchemy Address Activity webhook at sign-in (T16b: Base coverage and the per-webhook address limit). *Batched by the 5-minute cron (up to 500 per update). T16b: 100,000 addresses per webhook; the Base network name in payloads is unconfirmed, so nothing depends on it.*
- [x] 7.3.3 `GET /v1/transfers/{address}?since=` for app open: a signed-in session for the user's own address, or an API key; rate limited per address; `alchemy_getAssetTransfers` for USDC and allowlisted stocks, proxied (R24), cached for one minute. Left open, anyone could spend Pouch's Alchemy free allowance through it. *Session only until API keys exist (Stage 15). Without `ALCHEMY_RPC_URL` it serves the recorded incoming transfers.*
- [x] 7.3.4 Transfers of unknown tokens are recorded as hidden and never notified (product §10.5).

### Phase 7.4 Payments API

- [x] 7.4.1 `GET /v1/payments/{id}`: status, legs, delivery, fee, transaction hash, finality.

### Phase 7.5 Developer webhooks

- [x] 7.5.1 One webhook endpoint per app, with a secret shown once (the registration screen comes in Stage 15). *Secret derived from `WEBHOOK_KEY`, never stored (technical §16). The registration screen is Stage 15.*
- [x] 7.5.2 Body per technical §13.4; header `Pouch-Signature: t=<unix>,v1=<hex HMAC-SHA256(secret, t + "." + rawBody)>`. *The data field is `finality` (unsafe, safe, finalized) rather than a confirmation count: technical §13.4 updated.*
- [x] 7.5.3 Queue consumer: at least once, exponential backoff for 24 hours, a `webhook_delivery` log; receivers deduplicate by `id`.
- [x] 7.5.4 Threshold: `payment.settled` at inclusion below the app's threshold, at finalized above it (default $1,000; product §15 #18).

### Phase 7.6 Push notifications (server side)

- [x] 7.6.1 [Decision] A Web Push library (RFC 8291/8292) that runs on WebCrypto in Workers, or a small reviewed implementation in the repository. *Decision: a small implementation in the repository, tested against RFC 8291 Appendix A (technical §3.3).*
- [ ] 7.6.2 [Owner] Generate the VAPID key pair; enter the private key with `wrangler secret put`.
- [x] 7.6.3 Subscriptions stored per device; sends go through the Queue; subscriptions answering 404 or 410 are deleted.
- [x] 7.6.4 Default payload carries no amounts, names or balances ("You received money · open Pouch"), unless the user turns on lock-screen details (13.3.2). The sender's note appears in the in-app list (product §5.6).
- [x] 7.6.5 Security notices (technical §12.10, product §5.6), which can't be switched off: a sign-in from a device not seen before for this wallet; a recovery change made in Pouch (13.4.5); an owner change on the user's Coinbase smart wallet, noticed when the app opens by comparing the owner list with the last one seen. *New-device and smart-wallet owner-change notices done; the recovery-change notice comes with 13.4.5.*

### Phase 7.7 Daily reconciliation

- [x] 7.7.1 Every `PaymentExecuted` matched to a `payment` row; unmatched events become `external` rows. *Event by event in the indexer (7.2.2); the daily job also alerts on payments whose finality stopped moving.*
- [x] 7.7.2 For addresses active in the last day: chain balances against recorded transfers, spread across runs; any difference raises an alert.
- [x] 7.7.3 The router's balance of every allowlisted token and USDC: anything non-zero opens a `rescue` task. *Read on every indexer run (7.2.7).*

### Test cases

| ID | Case | Expected |
|---|---|---|
| TC7.1 | Report with a real transaction hash | Payment `unsafe`, amounts decoded from the receipt |
| TC7.2 | Report whose receipt has a different `paymentId` | Rejected |
| TC7.3 | The same report twice | Idempotent |
| TC7.4 | Wallet closed before reporting | The cron records the payment on its next run |
| TC7.5 | Several missed cron runs | Catch-up from the cursor in windows of ≤ 1,000 blocks |
| TC7.6 | Mocked RPC returns a new hash for an indexed block | Rows rolled back and re-indexed in one batch |
| TC7.7 | Rows passed by the safe, then the finalized head | Finality promoted |
| TC7.8 | Alchemy webhook with a bad signature | 401; nothing stored |
| TC7.9 | Spam token transfer in the webhook | Stored hidden; no push |
| TC7.10 | Incoming AAPLc with a memo | Memo joined to the right transfer |
| TC7.11 | `PolicyUpdated` for a Tier 1 stock | Alert and T1 re-check queued |
| TC7.12 | Timelock `CallScheduled` | `admin_change` row for the wallet banner |
| TC7.13 | Webhook checked by a reference receiver | Valid passes; tampered body fails; `t` older than 300 s rejected |
| TC7.14 | Receiver answers 500 three times, then 200 | Delivered once; retries logged |
| TC7.15 | $1,500 payment, app on the default threshold | `payment.settled` only after finalized |
| TC7.16 | Push endpoint answers 410 | Subscription deleted |
| TC7.17 | Reconciliation finds a non-zero router balance | Rescue task opened |
| TC7.18 | One cron run | ≤ 5 outbound requests; under 10 ms CPU |
| TC7.19 | `GET /v1/transfers` for another person's address, no API key | Refused |
| TC7.20 | Sign-in from a new device | Security notice; it can't be switched off |
| TC7.21 | A payment leaves a non-zero router balance (fork) | Alert within one cron run |
| TC7.22 | Request with `acceptStockWhenClosed` paid by `send()` of the payer's stock while CLOSED | Request paid; the webhook says stock was delivered |
| TC7.23 | The same `send()` for a request without the flag | Recorded as a payment; the request stays open; alert |

### Review

- RV-RULES (R22); RV-SEC on the webhook endpoints; `grill:edge-cases` on the indexer; RV-CODE.
- RV-OWNER: a payment you made in Stage 2 appears as a settled, finalized record.

### Iteration

Replay a recorded range of real mainnet blocks through the indexer and compare the result with an independent read of the logs. Any difference is a bug; the range stays as a fixture.

### Exit gate

- [ ] TC7 green.
- [ ] The indexer has run on mainnet with no lag alert across a full weekend and a weekday.
- [x] Decision 7.6.1 recorded; T16b recorded.

---

## Stage 8: Design system and app shell

**Goal:** the brand decided and turned into tokens, components and an installable, secure app shell deployed at `usepouch.xyz`.
**Why it is one stage:** design and the front-end foundation, a different kind of work from everything around it. It needs only Stage 0 and runs alongside Stages 1–7.
**Out of this stage:** connecting wallets and any live data (Stage 9 onward).
**Spec:** brand.md (all), design-toolkit.md; product §5.1–5.4, §5.7–5.8; technical §3.2, §10.3 (COOP), §16.2, §18.2.
**Needs:** Stage 0; your Cloudflare account and domain (0.2.2, 0.2.7).

### Phase 8.1 Brand decisions (brand.md work order steps 1–7)

- [ ] 8.1.1 [Owner] Approve the brand foundation (brand §1) and the moodboard keywords (brand §2).
- [ ] 8.1.2 Final logo: symbol, wordmark, lockups and app icon (brand §3), with your picks at each round.
- [ ] 8.1.3 Color: brand, neutrals, system, money and market colors, gradients, light and dark (brand §4); every pair contrast-checked (better-colors).
- [ ] 8.1.4 Typography: typefaces, tabular figures for money, type scale (brand §5; better-typography).
- [ ] 8.1.5 Foundations: spacing, grid, radius, elevation, motion with reduced-motion fallbacks (brand §6).
- [ ] 8.1.6 Icons, stock avatars (no company logos that imply endorsement, product §10.4), user avatars, chart style (brand §7–8).
- [ ] 8.1.7 Every decision logged in brand §13.

### Phase 8.2 Key screens (brand §10)

- [ ] 8.2.1 P0 screens, Spend preview first: then Home, the Pay flow, Receipt, Request and QR, Send to a different stock, Pay page, demo shop checkout, Welcome.
- [ ] 8.2.2 P1 and P2 screens.
- [ ] 8.2.3 [Owner] Review each screen at phone size; iterate until approved.

### Phase 8.3 App scaffold

- [x] 8.3.1 `apps/web`: Next.js App Router with `output: "export"`, TypeScript, no server rendering. *Done: Next.js 16.5 (Turbopack) and React 19.3; `next build` type checks are off because `npm run typecheck` covers `apps/web`; telemetry off in `scripts/build.mjs`. `@pouch/shared` now uses extensionless relative imports, because Turbopack does not map `.js` to `.ts` in workspace packages.*
- [x] 8.3.2 Tokens (brand §12) as CSS variables; fonts self-hosted. *Done: `src/app/layout.tsx` imports `tokens.colors.css`, `tokens.foundations.css` and `components.css` straight from `docs/brand/system`, so the design session's edits reach the app on the next build with no copy to drift. Fonts self-hosted from `@fontsource-variable/{geist,geist-mono,fraunces}` (OFL; Fraunces, approved in brand §5.1, with the optical-size axis and no italic); `src/styles/app.css` maps their "… Variable" family names and holds only the shell rules from `shell.html`. `test-node/design-sync.test.ts` fails if a class the app uses disappears from the design CSS, or if the icons generated by `scripts/icons.mjs` stop matching `assets/icons`. The icon set and foundations are still `Proposed` in brand.md: changing them is a token edit on the design side.*
- [x] 8.3.3 Routes following product §5.2; `/pay/[id]` resolved in the browser through a Pages `_redirects` fallback. *Done: one table in `apps/web/src/routes.ts` (41 screens, placeholders until the components land). `/pay/:id` → `/pay-link` and `/stocks/:token` → `/stock` in `public/_redirects`; one static page per screen keeps `_headers` within 100 rules. A test checks every screen has a page and `_redirects` matches the table.*
- [x] 8.3.4 Data layer: a typed API client (later shared with the SDK), query caching, amounts as `bigint` from end to end. *Done: `PouchApi` in `packages/shared/src/client.ts`, validated with valibot; amounts and prices become `bigint` at the boundary, and a float, JSON number or negative is a `BAD_RESPONSE`, never a rounding. TanStack Query 5 in memory only (`apps/web/src/lib/queries.ts`). `GET /v1/payments/:id` now answers in camelCase like every other route.*

### Phase 8.4 Component library

- [ ] 8.4.1 The P0 components of brand §9.1 (Spend preview card, "You keep" line, Market chip, Amount input and keypad, Spendable now, Holdings row, After-hours consent, Quote timer, Status, Receipt, Recipient row, QR display, Scanner frame, buttons, quick actions), each with its brand §9.2 spec block. *Mostly done in `apps/web/src/components`: sky cap, quick-action tiles, market chip, money and shares (spoken forms for screen readers), holdings rows, the shell; Button (busy and disabled are different states), SpendPreview with `markChanged` for lines that moved on refresh, YouKeep, QuoteTimer (seconds as text, ring set through the CSSOM because the CSP forbids style attributes), AfterHoursConsent, StatusSteps and the "Confirmed · 2 s" chip, Recipient with the checksummed address and its first and last four marked, AmountEntry and keypad on the shared `typeKey`, QrCode (uqr, error correction H, the symbol in a cleared square under 9% of the code), ScannerFrame, Sheet on the native modal `<dialog>`, PasskeySheet and Receipt. Holdings rows read "Tracks Apple · 21.40" under the ticker, from the reviewed `name` now on each `STOCKS` entry (brand §1.6, §9). Open: the Spendable-now breakdown (it needs the planner data of 9.3.2) and the §9.2 spec blocks, which are the design session's to write in brand.md.*
- [ ] 8.4.2 P1, then P2 components.
- [ ] 8.4.3 Every state (default, pressed, focus, disabled, loading, error); amounts read correctly by screen readers (3.1.3). *Partly done: pressed, focus, disabled and busy come from components.css; loading skeletons and error banners on Home; every amount carries its spoken form (`speakUsd`, now with "minus", and `speakShares`), checked by `test-node/components.test.tsx`. Still to do: a real VoiceOver and TalkBack pass (TC8.10).*
- [ ] 8.4.4 A development-only component gallery page with visual snapshots. *Partly done: `/gallery` exists only in `NEXT_PUBLIC_GALLERY=1` builds (`page.gallery.tsx`), with Home in every state, the four skies and every P0 component on sample data, working (consent gates Pay, the keypad types, the sheet opens). TC8.4 passes: `test-node/gallery-a11y.test.tsx` runs axe on the whole gallery in jsdom with no serious or critical issue (colour contrast is TC8.5). Visual snapshots still to add.*

### Phase 8.5 PWA and web security

- [x] 8.5.1 Manifest, icons (brand §11) and theme colors; a service worker that caches only the app shell, never API data with balances; the offline screen "You're offline. Nothing has been sent." *Done: the service worker (generated at build: precaches the shell and the Latin font subsets, answers failed navigations with `/offline`, never touches another origin or a non-GET) and the offline screen, tested offline in the browser pane (TC8.8). Icons come from `docs/brand/logo/final` (`scripts/icons.mjs` copies them to `public/icons`; a test checks they are byte-identical and that the manifest states their real sizes); theme colour `#0A1015` in the manifest, light `#F3F6F9` and dark `#0A1015` metas by device, and `public/boot.js` adds one that follows Settings › Appearance.*
- [x] 8.5.2 `_headers`: CSP (technical §16.2), `Cross-Origin-Opener-Policy: same-origin-allow-popups`, HSTS, `X-Content-Type-Options: nosniff`, `Referrer-Policy`, `Permissions-Policy: camera=(self)`. *Done: written by `apps/web/scripts/postbuild.mjs`; `/*` carries the common headers and the 404 CSP, and each page detaches it (`! Content-Security-Policy`) and sets its own, so a response never has two CSPs. Checked locally with `wrangler pages dev`: one CSP per response, COOP exact, `/_next/static/*` immutable, `/sw.js` no-cache.*
- [x] 8.5.3 [Decision] CSP with a Next.js static export: the export emits inline scripts, which `script-src 'self'` blocks. Options: hashes of the inline scripts computed at build and written into `_headers`; or a build step that moves them into files. Recommendation: build-time hashes. *Decided: build-time hashes, one CSP per page (technical §16.2). The post-build step fails the build if a page has a style attribute, an inline handler or a `javascript:` URL; it replaced Next's default 404, which used style attributes.*
- [x] 8.5.4 No `dangerouslySetInnerHTML`; Trusted Types where the browser supports them. *Done: `require-trusted-types-for 'script'; trusted-types default pouch-sw`. Turbopack's runtime loads route chunks by setting `script.src` to a string, so the `default` policy lets through same-origin `/_next/static/*.js` only, with no HTML or script-text rules; `pouch-sw` allows `/sw.js` alone. In the browser pane: client navigation loads chunks with zero violations; off-origin scripts, `innerHTML`, script text and new policies are blocked.*

### Phase 8.6 Deploy

- [ ] 8.6.1 A Cloudflare Pages project with the custom domain `usepouch.xyz` and branch preview URLs; only `NEXT_PUBLIC_*` values reach the build.
- [x] 8.6.2 A CI bundle scan that fails if any provider-key pattern or secret name appears in the built files (R24). *Done: `scripts/lint/bundle-secrets.mjs` (key patterns, plus every name in the `// secrets` block of `apps/api/src/env.ts`); CI runs `npm run build:web`, which ends with the scan. TC8.6 is a test that plants a fake Alchemy key and a secret name.*

### Test cases

| ID | Case | Expected |
|---|---|---|
| TC8.1 | `curl -I` on production and on a preview | Every header present; COOP exactly `same-origin-allow-popups` |
| TC8.2 | Every route loaded with a CSP report endpoint | Zero violations |
| TC8.3 | Lighthouse | Installable PWA; no failed accessibility audits |
| TC8.4 | axe on the component gallery | No serious or critical issues |
| TC8.5 | Contrast of every text/background token pair | ≥ 4.5:1 for body text, ≥ 3:1 for large text and UI |
| TC8.6 | Bundle scan with a planted fake key | CI fails |
| TC8.7 | Cold load of `/pay/abc` | The pay route renders |
| TC8.8 | Offline after the first load | App shell and offline message; no stale balances |
| TC8.9 | `prefers-reduced-motion` | No non-essential motion |
| TC8.10 | Amount component in VoiceOver and TalkBack | Units read correctly |

### Review

- RV-DESIGN (better-interface, better-accessibility, design:design-critique); RV-SEC on the headers.
- RV-OWNER on every key screen, on your phone.

### Iteration

Design rounds continue until you approve each P0 screen. Components are rebuilt when a screen review changes them, with their snapshots updated deliberately.

### Exit gate

- [ ] Brand §0 steps 1–7 and 11 marked Decided.
- [ ] P0 screens approved; P0 components built and tested.
- [ ] The shell live at `usepouch.xyz` with TC8 green.

---

## Stage 9: Wallet connection, onboarding and home

**Goal:** a person gets in either way (connect a wallet that already holds their stocks, or create a new one), passes eligibility, signs in, sets up recovery, and sees exactly what they hold and can spend. Read-only: no money moves in this stage.
**Why it is one stage:** the wallet layer and the "see your money" screens share connectors, sign-in and holdings data.
**Out of this stage:** anything that signs a transaction (Stage 10).
**Spec:** technical §10.1–10.4, §10.10–10.11; product §3.2–3.3, §4.2.1, §5.1–5.3 (Onboarding, Home, Stock detail, Cash, Receive, Add money, Other assets), §10.5.
**Needs:** Stages 5 and 8; your CDP project ID (received, 0.2.3); a WalletConnect ID only for the WalletConnect option in 9.1.2 (0.2.10).

### Phase 9.1 Wallet layer

- [ ] 9.1.1 Pin wagmi 2 (≥ 2.16) and confirm it exports `baseAccount` and, only if 10.2.3 offers USDC gas, that `@coinbase/cdp-wagmi` works with `paymasterService` (T5); `@base-org/account` 2.6.0; CDP packages 0.0.135 with `createOnLogin: "smart"`; SMS login off.
- [ ] 9.1.2 Connectors: Coinbase smart wallet / Base App, CDP Embedded Wallet (email, Google), injected wallets (MetaMask, Rabby, Coinbase Wallet extension), WalletConnect.
- [ ] 9.1.3 Chain 8453 enforced (switch or refuse, R12); `wallet_getCapabilities` stored per account (atomic batching, paymaster support), with the account's EntryPoint version checked against `eth_supportedEntryPoints` (technical §19 #13): it decides whether USDC gas can work for that account (10.2).
- [ ] 9.1.4 Account kind: EOA or smart account (code plus a known implementation). For CDP, only the smart account address is shown and registered, never the owner EOA (technical §10.2).
- [ ] 9.1.5 CDP account detection uses the T9 result (0.3.9); confirm it on a wallet created through the real app.
- [ ] 9.1.6 T6: [Owner] test the Coinbase popup inside an installed iOS PWA on your iPhone. If it breaks, open the flow in Safari or prefer the CDP wallet on iOS (technical §19 #12). Record the result.
- [ ] 9.1.7 Popup rule: nothing awaited between a tap and the wallet request; enforced by a code pattern and a test.
- [ ] 9.1.8 Connecting an external wallet shows a warning that Pouch checks only what it asks that wallet to sign; permits or approvals signed in other apps aren't covered (product §15 #17).

### Phase 9.2 Onboarding

- [ ] 9.2.1 Welcome with two paths: "I already have a wallet" and "Create a new wallet" (L5). No field anywhere accepts a recovery phrase or private key.
- [ ] 9.2.2 Country confirmation, 18-or-older confirmation and plain-language disclosures (product §5.3 step 2, §10.4); a US IP sees "Pouch isn't available in the United States."
- [ ] 9.2.3 Sign in with SIWE (Stage 4).
- [ ] 9.2.4 Recovery: Coinbase smart wallet needs ≥ 2 owners (getters from 0.3.7); CDP needs a second linked login or MFA; external wallets confirm themselves. A banner until it's done, and the $100 gate (product §4.2.1: recovery before a wallet holds more than $100). Pouch can't refuse money sent to an address, so the gate sits on the ways Pouch brings money in: Add money, Receive and new requests ask for recovery first once the wallet is worth $100 or more, or when a request would take it above $100. Buy, Sell and Swap aren't gated, because they don't change the total.
- [ ] 9.2.5 Optional Pouch name (Stage 6 API, signed in the wallet).
- [ ] 9.2.6 Get started: existing holdings appear straight away; otherwise Add money, then Buy your first stock.

### Phase 9.3 Home

- [ ] 9.3.1 Total value in USD (local currency arrives with FX in Stage 14).
- [ ] 9.3.2 Spendable now with its breakdown (the planner, 3.6.3); "Market closed: after-hours limits apply" when it applies.
- [ ] 9.3.3 Market chip: open; closed with the reference time; paused with the reason.
- [ ] 9.3.4 Quick actions Pay, Send, Receive, Scan, Buy; Sell, Swap, Request and Add money one tap away (each enabled when its stage lands).
- [ ] 9.3.5 Holdings: Cash first (only when held, with Invest); stocks with shares, value and tier badge, sorted by value; Other assets below. Today's change and sparklines arrive in Stage 14.
- [ ] 9.3.6 Network-fee readiness: with no ETH and no usable USDC, say so plainly (technical §10.6, stocks-only wallets).
- [ ] 9.3.7 Recent activity (from Stage 7; the full feed is Stage 13).
- [ ] 9.3.8 Banner for scheduled router changes (`admin_change`).

### Phase 9.4 Receive and Add money

- [ ] 9.4.1 Receive: address, Pouch name, QR code, Copy, Share and the Base-only warning (product §5.3).
- [ ] 9.4.2 Add money: the two ways in, address and QR with the warning, and the advice to keep about $1 for network fees.
- [ ] 9.4.3 Money in detected on app open (7.3.3); an "Invest it?" nudge for incoming cash that does nothing unless tapped.

### Phase 9.5 Holding screens

- [ ] 9.5.1 Stock detail: shares, value, price per share, share of the portfolio, tier, the most that can be spent now, corporate-action notices and the pending-action warning; actions lead to later stages.
- [ ] 9.5.2 Cash screen, with no chart.
- [ ] 9.5.3 Other assets (Send out arrives in Stage 10).
- [ ] 9.5.4 Hidden tokens: view only, "Unverified" or "Not a Coinbase stock token", no price, no links, no actions.

### Phase 9.6 Wallet management

- [ ] 9.6.1 Active wallet; connect another; switch (one at a time, each with its own holdings); disconnect an external wallet; sign out.

### Test cases

| ID | Case | Expected |
|---|---|---|
| TC9.1 | E2E "Create a new wallet" with a test connector | Home with the empty state and Add money |
| TC9.2 | E2E "I already have a wallet" with a funded fork wallet | Stocks appear with shares and values |
| TC9.3 | Every screen searched for an input that accepts 12 or 24 words | None exists |
| TC9.4 | US IP | Blocked screen; no buy, sell or convert reachable |
| TC9.5 | Wallet on another chain | Switch prompt; nothing proceeds elsewhere |
| TC9.6 | `995000000` raw held at multiplier 1.02 | Shows 10.149 shares |
| TC9.7 | Spendable now vs the planner's maximum | Equal |
| TC9.8 | Spam token in the wallet | Not on Home; only in Hidden tokens, labelled "Unverified" |
| TC9.9 | ETH held | Under Other assets; not in Spendable now |
| TC9.10 | Stocks only, no ETH or USDC | "You need a little ETH or USDC on Base…" |
| TC9.11 | No recovery, wallet worth $90: create a $20 request; open Add money; Buy $20 | Recovery asked first for the request; Add money shows the prompt once the wallet reaches $100; the Buy goes through |
| TC9.12 | CDP account | The smart account address is shown and registered |
| TC9.13 | Device script: installed iOS PWA and Android Chrome | Passkey creation, CDP email login and the popup behave as recorded (T6) |
| TC9.14 | Receive and Add money | Base-only warning present |

### Review

- RV-DESIGN, with better-writing on every string; RV-SPEC against product §5.3.
- RV-OWNER: your own wallet connected on your phone.

### Iteration

Device results (T6, passkeys, CDP login) can change the onboarding path on a platform. If they do, update product §5.3 and technical §10 first, then the flow.

### Exit gate

- [ ] TC9 green, including the device script.
- [ ] T5, T6 and T9 recorded.

---

## Stage 10: Transaction pipeline: Send and Pay

**Goal:** a user can send or pay anyone from cash or any stock. The preview is decoded from the exact calls being signed, one signature does it, and "Paid" appears only when the chain confirms. The pipeline built here carries every later money action.
**Why it is one stage:** the signing pipeline and the first flows that use it are built and proven together.
**Out of this stage:** Buy, Sell, Swap and after-hours (Stage 11); opening requests (Stage 12).
**Spec:** technical §5.4, §10.5–10.9, §11, §12.2; product §2.2–2.4, §4.3.1–4.3.3, §4.5, §5.3 (Pay, Send), §5.4–5.5, §7, §10.6.
**Needs:** Stages 2, 7 and 9.

### Phase 10.1 The signing pipeline

- [ ] 10.1.1 Fetch the quote **before** showing Confirm; Confirm sends the wallet request synchronously (9.1.7).
- [ ] 10.1.2 Decode the quote's calls with the Stage 3 decoder and render the preview **only** from the decoded intent; compare with the server's preview; any difference → refuse with "couldn't be verified".
- [ ] 10.1.3 Read `feeBps` from the router onchain (cached for the session) for the fee shown.
- [ ] 10.1.4 Signature firewall on every signing request. For CDP wallets, also set up the CDP Policy Engine rules (technical §10.9) and confirm which typed-data criteria it supports (T8).
- [ ] 10.1.5 Gas method (technical §10.6): ETH if the balance covers the estimate plus 50%; otherwise USDC if 10.2 confirmed a paymaster for this account type; otherwise block before signing with the no-gas message and Add money. The network fee is shown in the user's currency, apart from the Pouch fee.
- [ ] 10.1.6 Smart wallets: `wallet_sendCalls` with `forceAtomic: true` and the Builder Code `dataSuffix`; poll the status (100 pending, 200 confirmed, 400 and 500 failed, 600 = incident alert).
- [ ] 10.1.7 External EOAs: one transaction per call, each with `dataSuffix`; a progress indicator; if the payment fails after the approval, offer the reset-to-zero approval.
- [ ] 10.1.8 Exactly-once: store `{ paymentId, quote, submittedAt }` in IndexedDB before submitting. On reopen, check `paymentExecuted(paymentKey(paymentId, recipient, token, amount))` and the API before offering anything; a retry reuses the same `paymentId`; after 30 seconds show Pending; never offer a second payment for the same intent while one is pending.
- [ ] 10.1.9 Report `{ paymentId, txHash }` to the API (7.1); show "Paid" only on a confirmed receipt containing `PaymentExecuted(paymentId)`.

### Phase 10.2 USDC gas (conditional)

- [ ] 10.2.1 T15: is there a documented CDP Paymaster USDC mode for EntryPoint v0.6, and does the Coinbase popup offer USDC gas itself? [Owner] A $1 mainnet test if the docs don't settle it.
- [ ] 10.2.2 With T9: Circle's paymaster works only for EntryPoint v0.7/v0.8 accounts and EIP-7702 EOAs.
- [ ] 10.2.3 [Decision] Offer USDC gas only for account types with a confirmed paymaster; everyone else pays in ETH at launch, with the clear message.
- [ ] 10.2.4 If offered: the paymaster proxy in the API (only `pm_getPaymasterStubData` and `pm_getPaymasterData`, only for userOps whose calls are allowlisted, rate limited) and a capped paymaster approval batched into the same userOp and shown on the confirm screen.

### Phase 10.3 Send

- [ ] 10.3.1 Amount, with the unit inside the field; switching units clears it.
- [ ] 10.3.2 Recipient: saved address, Pouch name, Basename or pasted address (checksum, look-alike warning, contract warning with explicit confirmation, own-owner warning from 3.8.4). The start and end of the address, plus the Pouch name, are always shown.
- [ ] 10.3.3 "They'll receive…", read-only, from the resolved delivery, with the reason when cash replaces their choice.
- [ ] 10.3.4 Spend from: suggested sources and a "Change sources" sheet (cash on or off for this payment; choose stocks and amounts within limits).
- [ ] 10.3.5 Note → memo.
- [ ] 10.3.6 Preview: you pay; each sale with its price and gap; You keep; Pouch fee; network fee. A 30-second quote timer that refreshes itself; changed lines are highlighted and must be confirmed again.
- [ ] 10.3.7 Second confirmation for large or first-time payments.
- [ ] 10.3.8 Above Spendable now → offer the maximum.
- [ ] 10.3.9 Spending exactly what the recipient wants goes through `send()`: no conversion, no band.

### Phase 10.4 Pay

- [ ] 10.4.1 Pay is Send with its fields fixed by a request. The hook is built here; opening a request arrives in Stage 12.

### Phase 10.5 Send out (Other assets)

- [ ] 10.5.1 A plain transfer of an Other asset: amount → address → preview → confirm; no router, no conversion (product §10.5.2).

### Phase 10.6 Errors and edge states

- [ ] 10.6.1 Every product §5.5 row that applies to Send and Pay, with its alternatives: thin pool, paused stock, recipient can't receive, look-alike address, quote expired, sequencer down, not enough, too small, offline, still pending, no gas, quote changed.

### Phase 10.7 Mainnet canary [Owner signs; own wallets; tiny amounts]

- [ ] 10.7.1 Cash to cash; stock to cash (product §3.12 style); stock to a different stock, to a wallet whose preference is set (product §3.7 style); a stock sent as is (fee in the stock).
- [ ] 10.7.2 For each: Builder Code suffix present, receipt decoded, fee in the Treasury, router balance zero, Activity correct on both sides.

### Test cases

| ID | Case | Expected |
|---|---|---|
| TC10.1 | Mocked API returns calls paying a different recipient than entered | The wallet refuses to sign |
| TC10.2 | Approval one unit above `maxIn` | Refused |
| TC10.3 | Fork router with `feeBps = 60`, server preview says 0.5% | Fee shown from the router; mismatch refused |
| TC10.4 | Refresh moves a line by 0.7% | Highlighted; Confirm disabled until confirmed again |
| TC10.5 | Double tap on Confirm | One submission |
| TC10.6 | Tab closed right after submitting, then reopened | Status recovered; no second payment offered |
| TC10.7 | Bundler takes longer than 30 seconds | Pending in Activity; same intent blocked |
| TC10.8 | EOA: approval succeeds, payment reverts | Reset-to-zero approval offered |
| TC10.9 | No ETH and no USDC | Blocked before signing with the plain message |
| TC10.10 | Builder Code in built calldata; on canary transactions | Present (last 16 bytes `0x8021…8021`) |
| TC10.11 | First $260 payment to a new address | Second confirmation |
| TC10.12 | Pasted look-alike of a saved address | Warning and second confirmation |
| TC10.13 | Recipient prefers AAPL but AAPL's policy blocks them | "They'll receive cash", with the reason |
| TC10.14 | Offline at Confirm | "You're offline. Nothing has been sent." |
| TC10.15 | Shares mode, type 100, switch to dollars | Field cleared |
| TC10.16 | Wallet status 600 (partially reverted) | Incident alert; failure shown; nothing marked paid |
| TC10.17 | Send out ETH | Plain transfer; no router call |
| TC10.18 | Canary payments | As 10.7.2 |

### Review

- RV-SEC on the whole quote → decode → sign path (technical §16.1: malicious SDK app, compromised backend); RV-RULES (R17–R22).
- RV-DESIGN, with better-motion on the Sending → Paid transitions.
- RV-OWNER: you pay yourself from your phone.

### Iteration

Every failed canary or device run is reproduced on the fork stack first, fixed, and covered by a test before the next canary.

### Exit gate (M3)

- [ ] TC10 green; canary payments correct.
- [ ] Decision 10.2.3 recorded; T8 and T15 recorded.

---

## Stage 11: Conversions and after-hours

**Goal:** Buy, Sell and Swap work at any hour, with fair-price protection, explicit after-hours consent, and the comparison with the first price after the market reopens.
**Why it is one stage:** exact-input conversions and the after-hours rules share one set of bands, caps and consent screens.
**Out of this stage:** charts on the Buy list (Stage 14).
**Spec:** technical §7.4, §8.8, §9.5a, §11.6; product §2.3, §4.3.4, §4.3.7, §5.3 (Buy, Sell, Swap), §8, §9.
**Needs:** Stage 10.

### Phase 11.1 Buy

- [ ] 11.1.1 Stock list: search by name or ticker; price and tier; only stocks with a feed can be bought.
- [ ] 11.1.2 Amount → preview (at least N shares, price against the reference, fee, cash after) → confirm; fee per 1.7.1.
- [ ] 11.1.3 A warning first when the stock has a pending corporate action.
- [ ] 11.1.4 No cash → "Add money" or "Swap from a stock you hold".
- [ ] 11.1.5 No recovery gate on Buy: it doesn't change the wallet's total (9.2.4).

### Phase 11.2 Sell

- [ ] 11.2.1 Stock and amount → preview (cash received at least, net of the fee; shares you keep) → confirm.

### Phase 11.3 Swap

- [ ] 11.3.1 From, to and amount → preview with the effective rate against the reference rate, the fee (once) and what you keep; shares on both sides through each stock's multiplier.

### Phase 11.4 After-hours, end to end

- [ ] 11.4.1 The consent step with the exact gap. From 3% to 10%: an explicit warning ("AAPL is 4.2% below Friday's close…"). Above 10%: conversions blocked, while cash payments and sends with no conversion are still offered. Accepting the warning re-quotes with a band that covers the exact gap (5.6.4). The warning screen has two buttons: **Sell now** (uses about N AAPL so they get exactly $X) and, only when the recipient allows it (5.6.6), **Send AAPL instead** (they get the stock as is; nothing is sold). Above 10% only the second remains, and only if allowed.
- [ ] 11.4.2 Tier 1 only; per-leg caps halved; the after-hours daily limit; swaps need both stocks in Tier 1; combined rate band 4%, or wider with explicit consent up to the 10% hard limit (product §9.7).
- [ ] 11.4.3 "Never convert after hours" honoured (the setting screen comes in Stage 13; the flag is read now).
- [ ] 11.4.4 During the sequencer grace period, every conversion waits.

### Phase 11.5 When the market reopens

- [ ] 11.5.1 The cron spots each stock's first LIVE round after CLOSED, compares every after-hours conversion with that first fresh reference, and writes the receipt line ("Sold Saturday at $249.10. Monday's opening reference was $246.00. You received 1.3% more than at Monday's price.").
- [ ] 11.5.2 Internal after-hours report (volumes, gaps, reverted attempts), stored for tuning bands and caps.
- [ ] 11.5.3 Corporate actions applied while closed: multipliers refreshed, holders notified.

### Phase 11.6 Weekend canary [Owner; tiny amounts]

- [ ] 11.6.1 During a CLOSED period: one after-hours pay from a stock and one swap. Check the consent step, the bands and, after the reopen, the receipt line.

### Test cases

| ID | Case | Expected |
|---|---|---|
| TC11.1 | Product §8.2 table: every action × LIVE, CLOSED, PAUSED, UNPRICED (mocked states) | Allowed or blocked exactly as the table says |
| TC11.2 | CLOSED gap 2.99%; 3.00% | Allowed with consent |
| TC11.3 | CLOSED gap 3.01%; 9.99% | Explicit warning; once accepted, the conversion executes (the signed band covers the gap) |
| TC11.4 | CLOSED gap 10.01% | Conversion blocked; cash payment offered |
| TC11.5 | CLOSED swap involving a Tier 2 stock | Unavailable |
| TC11.6 | Swap rate band edges: 2% LIVE, 4% CLOSED | Passes at the edge. Beyond it: not offered when LIVE; when CLOSED, only with explicit consent, up to 10% |
| TC11.7 | Swap fee | Charged once, on the intermediate USDC |
| TC11.8 | Swap into a stock at multiplier 1.02 (product §9.4) | Shows 10.149 shares, never 9.95 |
| TC11.9 | Reopen comparison: sold at $249.10, opening reference $246.00 | "You received 1.3% more…" |
| TC11.10 | Buy a stock with a pending corporate action | Warning first |
| TC11.11 | Buy with no cash | Add money and Swap offered |
| TC11.12 | "Never convert after hours" on; Saturday sell | Not offered |
| TC11.13 | Weekend canary | As 11.6.1 |
| TC11.14 | Warning screen at a 4% gap, recipient allows the stock | Sell now and Send AAPL instead; above 10% only Send AAPL instead |

### Review

- RV-SPEC against product §8–9; RV-RULES (R13–R16).
- RV-DESIGN on the consent block: consent is never pre-ticked, and the gap is always in plain numbers.

### Iteration

After each real weekend, compare the after-hours report (11.5.2) with the defaults in product §8.3. A proposed change to bands or caps goes into the spec as a decision, and then through the timelock.

### Exit gate

- [ ] TC11 green, including the weekend canary.

---

## Stage 12: Requests, scan and the pay page

**Goal:** getting paid works end to end: create a signed request, share it as a link or QR code, and have it paid from Pouch, by scanning, or from any Base wallet on the web.
**Why it is one stage:** the whole "money in by request" loop, built on the Stage 6 services and the Stage 10 pipeline.
**Out of this stage:** the developer side of requests (Stage 15).
**Spec:** technical §12.4, §12.6–12.7; product §2.4, §3.4–3.6, §3.8, §3.11, §4.2.6, §4.3.5, §5.3 (Request, My requests, Scan, Pay page), §10.6.
**Needs:** Stages 6 and 10.

### Phase 12.1 Create a request

- [ ] 12.1.1 Amount type (fixed or open); unit (dollars or shares, shares converted to raw once at creation, R4); note or invoice; "I want to receive" (the setting by default, changeable for this request); "When markets are closed, I also accept the stock they pay with" (the setting by default, changeable); single-use or reusable; expiry (7 days by default for personal requests).
- [ ] 12.1.2 Sign `PaymentRequest` in the wallet, shown in plain words; post it to the API; share the link, show the QR code, copy.

### Phase 12.2 My requests

- [ ] 12.2.1 List with statuses; who paid and the receipt for paid requests; every payment for reusable ones.
- [ ] 12.2.2 Cancel, explaining that a signed request stays valid until it expires (which is why expiries are short).

### Phase 12.3 Pay a request in Pouch

- [ ] 12.3.1 Open a link → fetch → verify the signature on the device. A mismatch shows "This request couldn't be verified, so Pouch won't pay it."
- [ ] 12.3.2 Fields locked; the Stage 10 pipeline with `matchRequest` (3.4.4); the request turns paid.

### Phase 12.4 Scan

- [ ] 12.4.1 Camera (permission asked after a tap) reads Pouch request links, plain Base addresses and EIP-681 links on `@8453` (amount filled in); other networks are refused.
- [ ] 12.4.2 Pasting does the same.

### Phase 12.5 Pay page for people without Pouch

- [ ] 12.5.1 `/pay/{id}`: amount, note, the recipient's Pouch name or address, what they'll receive, and the verified-app badge when a registered app created the request.
- [ ] 12.5.2 Connect any Base wallet → the same quote, decoder and pipeline, including the EOA path.
- [ ] 12.5.3 Fallback: plain USDC transfer instructions, with the network warning and the note that the recipient will see "money received", not "request paid".
- [ ] 12.5.4 "Open Pouch" to sign up first.

### Phase 12.6 Get paid your way

- [ ] 12.6.1 Setting "When I get paid, I receive", with "When markets are closed, I also accept the stock they pay with" (off by default); both are signed in one `ReceivePreference`.
- [ ] 12.6.2 Pouch name: set, change, remove (signs a `PouchName`).

### Test cases

| ID | Case | Expected |
|---|---|---|
| TC12.1 | Link payload with an edited amount | "This request couldn't be verified…" |
| TC12.2 | Expired, cancelled or already-paid single-use request | "This request is no longer open." |
| TC12.3 | Two payers race on one single-use request | One settles; the other is refused or reverts `PaymentAlreadyExecuted`; nobody pays twice |
| TC12.4 | Reusable request paid by two payers | Both settle; both listed |
| TC12.5 | Request in shares; multiplier changes before payment | The exact raw amount is delivered |
| TC12.6 | Open-amount donation | The payer chooses; delivered as requested |
| TC12.7 | Product §3.5: request to receive NVDA, paid from AAPL | Recipient receives the exact NVDA |
| TC12.8 | Product §3.6: request for TSLA, paid from TSLA | Sent as is; fee in TSLA |
| TC12.9 | QR `ethereum:0x…@1` | "This code is for another network." |
| TC12.10 | EIP-681 QR on 8453 with an amount | Send opens with the amount |
| TC12.11 | Pay page with MetaMask (EOA, no batching) | Sequential flow works; approval reset on failure |
| TC12.12 | Product §3.4: shop request paid from GOOGL | Shop receives USDC with the order memo |
| TC12.13 | Preference changed to AAPL | The next Pouch payment delivers AAPL; plain transfers from other wallets unchanged |
| TC12.14 | Request created with "also accept the stock they pay with" | The flag is inside the signed request; editing it in the link breaks the signature |

### Review

- RV-SEC on phishing through changed links (product §10.6); RV-DESIGN.
- RV-OWNER: a request between your two wallets, paid by scan and by the web page.

### Iteration

Any verification failure seen on real devices (camera, deep links, installed PWA) is reproduced in Playwright where possible, fixed, and added to the device script.

### Exit gate (M4)

- [ ] TC12 green; RV-OWNER done.

---

## Stage 13: Activity, receipts, notifications and settings

**Goal:** a complete, trustworthy record of money in and out, timely notifications, and every account control the spec lists.
**Why it is one stage:** history, notifications and settings are the "account" surface, built on data that already exists.
**Out of this stage:** charts (Stage 14); the developer page (Stage 15).
**Spec:** product §4.7, §5.3 (Activity, Settings), §5.6, §7.7; technical §12.10, §14.3.
**Needs:** Stages 7 and 10.

### Phase 13.1 Activity

- [ ] 13.1.1 Feed grouped by day with plain labels; filters (paid, received, bought, sold, swapped); search by name, note or amount.
- [ ] 13.1.2 Statuses Pending, Paid, Received, Failed (with the reason and "nothing moved").
- [ ] 13.1.3 Only supported assets and Pouch payments appear (defence against address poisoning).

### Phase 13.2 Receipts

- [ ] 13.2.1 Every leg, the prices used, the reference price and its time, market state, gap, fee, memo, transaction link and the reopen comparison line.
- [ ] 13.2.2 Share as an image or a link: amounts, date, note and transaction link; never balances.
- [ ] 13.2.3 Tax note (product §7.7).

### Phase 13.3 Notifications

- [ ] 13.3.1 Push permission asked only after a tap; on iOS, explain that it needs the installed app.
- [ ] 13.3.2 In-app list, with the sender's note; a toggle per kind; security notices can't be switched off; unknown tokens never notify; an optional lock-screen-details setting, off by default, for what the push itself shows (technical §12.10).

### Phase 13.4 Settings

- [ ] 13.4.1 Cash first; spending order; never spend; after hours (ask or never); limits (daily, large-payment threshold), enforced by 5.5.5 and 3.6.6.
- [ ] 13.4.2 Limits and tier screen; a server job that promotes New → Standard after 7 days with no flags.
- [ ] 13.4.3 Saved addresses: add, label, edit, delete (with the 6.5 checks).
- [ ] 13.4.4 Display currency; language (English, with every string externalised for later translation).
- [ ] 13.4.5 Security: passkeys and devices, recovery status, app lock (device biometrics or PIN to open the app).
- [ ] 13.4.6 Country and disclosures; help and support (FAQ, guides, email; "Pouch support never asks you to send money, share a code or sign anything").
- [ ] 13.4.7 Sign out; Delete my data (explained first; deletes profile, settings, saved addresses, requests and push subscriptions; anonymises payments; onchain history stays).

### Test cases

| ID | Case | Expected |
|---|---|---|
| TC13.1 | Zero-value transfer from a look-alike address | Not in Activity |
| TC13.2 | Failed payment | Failed, with the reason and "nothing moved" |
| TC13.3 | Search "Dinner" | The product §3.8 payment found |
| TC13.4 | Shared receipt image | No balance anywhere |
| TC13.5 | Default push payload | No amount and no name |
| TC13.6 | Switch security notices off | Not possible |
| TC13.7 | Spending order "MSFT first, then NVDA" (product §3.9) | MSFT suggested first |
| TC13.8 | AAPL on the never-spend list | Never suggested |
| TC13.9 | Tier job after 7 days with no flags (clock moved in the test) | Standard |
| TC13.10 | Delete my data | Rows gone; payments anonymised; onchain references kept; session ended |
| TC13.11 | App lock on | Opening the app needs biometrics or PIN |
| TC13.12 | Own daily limit set to $100; a $150 payment | `LIMIT_REACHED`, although the tier allows it |

### Review

- RV-DESIGN with better-writing; RV-SPEC; Delete my data checked against technical §14.3.

### Iteration

Use the wallet for real between your two wallets and fix anything in the record that surprises you. Every surprise becomes a test.

### Exit gate

- [ ] TC13 green; every setting in product §5.3 present and working.

---

## Stage 14: Market data and charts

**Goal:** honest, simple charts and change figures, with the heavy work done on the device and the backend inside the free-tier limits.
**Why it is one stage:** history data, change figures, FX and the chart components belong together and are read-only.
**Out of this stage:** profit and loss (not at launch, product §15 #23).
**Spec:** technical §7.1 (history), §12.9, §12.11; product §4.2.9, §5.3 (Home chart, Stock detail), §5.8.
**Needs:** Stages 7 and 9.

### Phase 14.1 Reference price history

- [ ] 14.1.1 A one-off backfill script that walks `getRoundData` backwards per phase (`roundId = phaseId << 64 | aggregatorRoundId`) to the first round and imports the result into `price_point` (product §15 #21).
- [ ] 14.1.2 `GET /v1/stocks/{token}/history?series=reference&range=…` from `price_point` (new rounds arrive from 7.2.3).

### Phase 14.2 Trading price

- [ ] 14.2.1 GeckoTerminal or DexPaprika OHLC for each Aero pool, proxied, cached for 5 minutes and checked against the live spot before display; confirm their terms for commercial use (T16f).
- [ ] 14.2.2 `series=trading`.

### Phase 14.3 Change figures

- [ ] 14.3.1 `GET /v1/stocks/{token}/change`: the last reference against the previous session's close (calendar); "Fri: +1.2%" while closed; a "24h" trading-price change for stocks without a feed.

### Phase 14.4 FX

- [ ] 14.4.1 Every 5 minutes: Coinbase exchange rates (strings, parsed as decimals), cached; one `fx_rate` row a day.
- [ ] 14.4.2 `GET /v1/fx?currency=`; source and time shown under every converted amount; Home and previews show local currency.

### Phase 14.5 Portfolio history on the device

- [ ] 14.5.1 Transfer history from the first activity via the proxied endpoint (7.3.3).
- [ ] 14.5.2 Balance timeline rebuilt in a Web Worker and cached in IndexedDB; value at time t = Σ raw balance × reference price at t, plus cash; stocks without a feed use the trading price and are marked.
- [ ] 14.5.3 Money-in and money-out markers; "Building your history…" while it fills; the label "Value change, including money in and out"; no profit and loss.
- [ ] 14.5.4 The timeline code lives in `packages/shared`, so the SDK's `getPortfolioHistory` (15.2.1) runs the same logic in the app's browser. There is no server portfolio endpoint (L9; technical §12.9, §13.1).

### Phase 14.6 Charts

- [ ] 14.6.1 One line; ranges 1D, 1W, 1M, 1Y, All; closed periods shaded and labelled; tap and hold to read a point; an optional dotted 24/7 trading line; 1-day sparklines on holdings and the Buy list from one batched request (14.6.3); refresh every minute while visible (dataviz skill).
- [ ] 14.6.2 A text summary of every chart for screen readers.
- [ ] 14.6.3 `GET /v1/stocks/sparklines?tokens=…`: 1-day reference points for many stocks in one response, cached for a minute. Home then costs one request a minute while open, not one per stock (budget: about 20–30 requests per user per day, technical §18.2; measured in 16.3.1).

### Test cases

| ID | Case | Expected |
|---|---|---|
| TC14.1 | Backfill across a phase boundary | Continuous history; no gap from the round-ID jump |
| TC14.2 | "All" for a stock launched 24 Aug 2026 | Starts at its first round |
| TC14.3 | Receiving $500 | A marker; the change label says it includes money in and out |
| TC14.4 | A weekend on the 1W chart | Shaded and labelled closed |
| TC14.5 | FX parse | String → decimal without floating point; equals a hand-computed value |
| TC14.6 | Today's change on a Saturday | "Fri: ±x%" |
| TC14.7 | Trading candles far from the live spot | Not shown; reference line only |
| TC14.8 | 1Y portfolio rebuild on a mid-range Android phone | The screen stays responsive (work in a Web Worker) |
| TC14.9 | History endpoints | Within CPU and outbound budgets |
| TC14.10 | Home with 10 holdings, open for 5 minutes | About 5 sparkline requests, not 50 |

### Review

- RV-DESIGN (dataviz skill); RV-SPEC against product §4.2.9 and §5.8.

### Iteration

Compare the device-computed portfolio value with the Home total at the same moment for several real wallets; any difference is fixed before the stage closes.

### Exit gate

- [ ] TC14 green; T16f recorded.

---

## Stage 15: Developer platform

**Goal:** any developer can add "Pay with stocks" with the SDK, the REST API and webhooks, and a demo shop proves it end to end.
**Why it is one stage:** everything a third party touches: keys, SDK, components, docs and a reference integration.
**Out of this stage:** a full merchant dashboard (out of scope, product §1.7).
**Spec:** technical §13; product §3.4, §6.3, §7.5.
**Needs:** Stages 7 and 12.

### Phase 15.1 Apps, API keys and webhook registration

- [ ] 15.1.1 A developer page (`/developers`, signed in): create an app, name, webhook URL, threshold, allowed origins.
- [ ] 15.1.2 [Decision] API key hashing. Technical §13.1 says Argon2id, which is unlikely to fit in 10 ms of Worker CPU. Keys are 32 random bytes, so HMAC-SHA-256 with a server-side pepper is as strong for them. Recommendation: HMAC-SHA-256; update §13.1.
- [ ] 15.1.3 Keys `pk_live_…`: shown once, scoped (`requests:write`, `quotes:write`, `webhooks`), rotatable; the webhook secret is also shown once.

### Phase 15.2 `@pouch/sdk`

- [ ] 15.2.1 `packages/sdk`, depending only on viem (and bundling `packages/shared`): `getStocks`, `getHoldings`, `getSpendable`, `getMarketState`, `getReceivePreference`, `getPriceHistory`, `getPortfolioHistory`, `resolveName`, `quote`, `pay`, `send`, `swap`, `createRequest`, `getRequest`, `getPayment`, `verifyRequest`, `decodeCalls`. `getPortfolioHistory` computes on the client (14.5.4).
- [ ] 15.2.2 `pay()` uses `wallet_sendCalls` and appends the app's Builder Code after Pouch's; it never holds keys and never signs.
- [ ] 15.2.3 Refuses an unknown router address or ABI hash; typed errors carrying the quote codes.
- [ ] 15.2.4 ESM build, type definitions, semantic versioning, changelog.
- [ ] 15.2.5 `verifyWebhook(rawBody, header, secret)` with a constant-time comparison and the 300-second window.

### Phase 15.3 React components

- [ ] 15.3.1 `<PayWithStocks request />`, `<StockAmount raw token />`, `<MarketChip token />`; the light and dark button kit (brand §11); no CSS leaking into or out of the host page.

### Phase 15.4 Demo shop

- [ ] 15.4.1 `apps/demo-shop` on Cloudflare Pages: a product page and checkout; a Pages Function creates the request with an API key; `<PayWithStocks />`; a webhook endpoint verifies with the SDK and marks the order paid. Its Pages Function shares the Workers free quota (100k requests a day); its use is tiny, and 16.3 counts it.
- [ ] 15.4.2 The order page shows "Paid" only after the webhook, never from the client.

### Phase 15.5 Documentation

- [ ] 15.5.1 SDK README: quickstart, API reference (from technical §13), error codes, webhook verification, and the security notes (a screenshot or a client-side "success" is never proof of payment).

### Test cases

| ID | Case | Expected |
|---|---|---|
| TC15.1 | SDK `quote` + `pay` against the local stack | Settles; the same decoded intent as the wallet |
| TC15.2 | SDK pointed at an unknown router | Refuses |
| TC15.3 | Two Builder Codes | Pouch's, then the app's; both parse |
| TC15.4 | `verifyWebhook` with fixtures | Valid passes; tampered body, wrong secret and old timestamp fail |
| TC15.5 | Key with only `quotes:write` creates a request | 403 |
| TC15.6 | Rotated key | Old key rejected |
| TC15.7 | Demo shop E2E (product §3.4) | Order paid only after the webhook; memo = order reference |
| TC15.8 | `<PayWithStocks />` on a page with its own CSS | Renders correctly; no leakage either way |
| TC15.9 | Quickstart followed from scratch in an empty folder | Works without help (DX review) |
| TC15.10 | API key verification | Under 10 ms CPU |

### Review

- RV-SPEC against technical §13; RV-SEC (keys, webhooks, CORS); RV-CODE; the DX review (TC15.9).

### Iteration

Every point where the quickstart needed outside help becomes a docs fix or an SDK change, then the quickstart is run again from an empty folder.

### Exit gate (M5 with Stages 11 and 12)

- [ ] TC15 green; the demo shop live.
- [ ] The product §13.3 demo script runs end to end on mainnet with small amounts.
- [ ] Decision 15.1.2 recorded.

---

## Stage 16: Hardening and stress testing

**Goal:** find and fix what breaks before users do: security, edge cases, accessibility, copy, performance and the free-tier limits.
**Why it is one stage:** a deliberate, whole-system attack on everything built so far, with no new features.
**Out of this stage:** new features of any kind.
**Spec:** technical §16, §17, §18.2, §19; product §5.5, §10.
**Needs:** Stages 9–15.

### Phase 16.1 Security review

- [ ] 16.1.1 Walk every row of the technical §16.1 threat model and attach evidence (a test, a config line or code); every gap becomes a task.
- [ ] 16.1.2 `grill:roast` on the whole codebase; `/security-review`; `/code-review` at high effort on anything not yet reviewed.
- [ ] 16.1.3 Supply chain: pinned versions, lockfile, `npm audit`, a review of every dependency in the wallet bundle, and removal of anything not needed.
- [ ] 16.1.4 Final CSP and header check; secret scans; bundle key scan (R24).

### Phase 16.2 Edge-case campaign

- [ ] 16.2.1 Every row of product §5.5, §10.5.3 and §10.6 has a test that recreates it and checks the handling, listed in `docs/edge-cases.md` with test IDs.
- [ ] 16.2.2 Dependency failures: Coinbase API, CDP RPC, Alchemy, 0x (if used), slow D1, a Queue backlog. Each degrades as specified and never moves money wrongly.
- [ ] 16.2.3 Concurrency: two tabs paying the same request; two devices of one user; a cron run overlapping a receipt report.
- [ ] 16.2.4 Check what's built against product §1.7's out-of-scope list; anything the list excludes is removed, or kept only as a logged decision.

### Phase 16.3 Free-tier budget

- [ ] 16.3.1 Measure Worker requests per active user per day, including the Home sparkline refresh (14.6.3) and the demo shop; compare with the 3,000–5,000 daily-user estimate (technical §18.2).
- [ ] 16.3.2 Load testing without spending the live quota. Free-plan limits are per account, so loading production to 70% would use up that day's real allowance. Measure the cost per request locally and on a few real calls, extrapolate to 70%, and fire each usage alert with its threshold lowered for the test.
- [ ] 16.3.3 CPU and outbound requests for every route and cron (T16a); fix anything over budget by batching or moving work to the client.
- [ ] 16.3.4 GitHub Actions minutes used this month against the free allowance for private repositories (§1.6).

### Phase 16.4 Devices

- [ ] 16.4.1 Playwright matrix: Chromium, WebKit and Firefox at phone and desktop sizes.
- [ ] 16.4.2 [Owner] The device script on an installed iOS PWA and Android Chrome: create a wallet, connect a wallet, pay, scan, push, install, offline.

### Phase 16.5 Accessibility and copy

- [ ] 16.5.1 WCAG 2.2 AA audit (better-accessibility): keyboard, focus, labels, amounts read aloud, touch targets, zoom.
- [ ] 16.5.2 Copy pass (better-writing): every error offers a next step; money language; "AAPL token" or "tracks AAPL", never "Apple shares".
- [ ] 16.5.3 Copy lint in CI that fails on banned words in UI strings ("gas", "slippage", "bps", "token" outside the approved phrases, "Apple shares").

### Phase 16.6 Design polish

- [ ] 16.6.1 better-interface review of every screen; the improve-animations audit; fixes checked on a real phone.

### Phase 16.7 Bug bash

- [ ] 16.7.1 [Owner] Use Pouch day to day with small amounts and report everything.
- [ ] 16.7.2 Triage into critical, high, medium and low; every fixed bug gets a regression test.

### Test cases

| ID | Case | Expected |
|---|---|---|
| TC16.1 | Threat model table | Every row has evidence |
| TC16.2 | Edge-case list | Every row has a passing test |
| TC16.3 | Coinbase API down | Last-known-good list; conversions continue only for already-validated tokens |
| TC16.4 | Every RPC down | Conversions PAUSED; the app explains; nothing stale shown as LIVE |
| TC16.5 | Each usage alert, threshold lowered for the test | Reaches you |
| TC16.6 | Every route and cron | Under 10 ms CPU; ≤ 5 outbound (Pouch's budget; the platform limit is 50) |
| TC16.7 | axe plus a manual screen-reader pass | No serious issues |
| TC16.8 | Copy lint | Passes |
| TC16.9 | Device script | Every step passes on both platforms |

### Review

- RV-SEC (whole system); RV-DESIGN (whole app); RV-OWNER on the bug-bash results.

### Iteration

Fix, regression-test and re-run the affected stage's full test table, until no critical or high issue is open.

### Exit gate

- [ ] Zero open critical or high issues.
- [ ] Every budget met; TC16 green; your bug bash done.

---

## Stage 17: Mainnet rehearsal and launch

**Goal:** open Pouch to real users safely: rehearsed with real money, monitored, documented and legally covered, with low caps that rise only on evidence.
**Why it is one stage:** operations, legal and launch: the work that turns a working product into a live service.
**Out of this stage:** new features; they go into a new stage after launch.
**Spec:** technical §16.4, §18.4–18.5; setup-plan Phases 7–8; product §10.4, §14.
**Needs:** Stage 16.

### Phase 17.1 Monitoring and alerts (technical §18.4)

- [ ] 17.1.1 Every remaining signal implemented (the router alerts have run since 7.2.7): router reverts and `InvariantBroken`; a non-zero router balance; a stale Tier 1 feed during a session; registry pause; sequencer down; Tier 1 pool depth down more than 50%; low cardinality; quotes blocked for gas; indexer more than 5 minutes behind; a reorg deeper than 10 blocks; free-tier usage at 70%; Coinbase API errors and list changes; timelock `CallScheduled`; the product metrics.
- [ ] 17.1.2 Routing: push to your phone and email; `InvariantBroken` pages you immediately.
- [ ] 17.1.3 An owner view of the product §14 metrics, including the Builder Code attribution rate.

### Phase 17.2 Runbooks and backups

- [ ] 17.2.1 `docs/runbooks.md` covering technical §18.5: pause, feed or pool incident, stray tokens in the router, Base upgrade, paymaster outage, a Cloudflare limit reached, a lost or compromised device.
- [ ] 17.2.2 Drill each runbook on a fork.
- [ ] 17.2.3 Check D1 Time Travel retention on the free plan (T16d); agree the weekly `wrangler d1 export` routine with you.

### Phase 17.3 Real-money rehearsal [Owner acts; Claude watches the logs] (setup-plan Phase 7)

- [ ] 17.3.1 Connect your phone wallet; add $5 of USDC and a small stock position.
- [ ] 17.3.2 Every flow once, to your second wallet: pay cash from a stock; send a stock as is; buy; sell; swap; a request paid by the other wallet; an after-hours payment during a CLOSED period.
- [ ] 17.3.3 Check every receipt, the fees in the Treasury, a zero router balance and the webhooks to the demo shop.
- [ ] 17.3.4 Guardian pause and unpause on mainnet (unpause through the timelock, per decision 1.2.7).

### Phase 17.4 Legal, disclosures and sign-offs

- [ ] 17.4.1 Terms, privacy and disclosures pages (product §10.4). [Owner] A legal review of the compliance posture and of each launch market, which product §10.4 requires ("to be confirmed by legal review", and §15 #10). Launching without it would be your decision, recorded in Appendix B.
- [ ] 17.4.2 `SECURITY.md` with a disclosure address.
- [ ] 17.4.3 [Owner] Contact Chainlink about production use of the NAV feeds (technical §7.1).
- [ ] 17.4.4 [Owner] Accept 0x's RWA terms, only if the 0x route exists.
- [ ] 17.4.5 Confirm Cloudflare, Alchemy and GeckoTerminal terms allow commercial use on their free plans (T16f).

### Phase 17.5 Launch configuration

- [ ] 17.5.1 Caps and daily limits set low (L1). Any timelocked change is scheduled early enough for its 48-hour delay.
- [ ] 17.5.2 Re-run T1, the allowlist snapshot (0.3.2) and `PostDeployCheck`.
- [ ] 17.5.3 Remove the pre-launch address allowlist (5.8.3).
- [ ] 17.5.4 Tick every box of the setup-plan Phase 8 checklist.

### Phase 17.6 Go live

- [ ] 17.6.1 Landing page, social card, X post template and demo video cards (brand §11). *The landing page and link previews are W1 and W3 (Website track, below); this task keeps the X post template and the demo video cards.*
- [ ] 17.6.2 [Owner] Announce; watch the dashboards.

### Phase 17.7 After launch: the iteration loop

- [ ] 17.7.1 Review the product §14 metrics and the after-hours report on a regular rhythm you choose; tune bands and caps through the timelock.
- [ ] 17.7.2 Raise caps only after a clean record (no incidents, no invariant alerts, clean reconciliation) and, beyond a level you set, after an external audit paid for by fees.
- [ ] 17.7.3 A bug bounty once fees can fund it.
- [ ] 17.7.4 Watch Base hardfork announcements; run the fork suite against each new hardfork before it activates.
- [ ] 17.7.5 Items deferred at launch (card or bank onramp, profit and loss, converting Other assets, wrong-network recovery T14) become a new stage of this plan when you choose one.

### Test cases

| ID | Case | Expected |
|---|---|---|
| TC17.1 | Each alert triggered on purpose (fork or staging) | Reaches your phone and email |
| TC17.2 | Each runbook drilled | Completed as written |
| TC17.3 | Real-money rehearsal flows | All pass; fees correct; router balance zero |
| TC17.4 | Guardian pause on mainnet | Payments stop; the app shows "Payments are paused; your funds are safe in your wallet" |
| TC17.5 | Restore a D1 export into a scratch database | Data intact |
| TC17.6 | Launch checklist | Every box ticked |

### Review

- RV-SPEC against setup-plan Phase 8; RV-OWNER: the go/no-go decision is yours.

### Iteration

Anything that fails in the rehearsal sends the plan back to the stage that owns it. Fix it there, re-run that stage's tests, then repeat the rehearsal flow that failed.

### Exit gate (M6)

- [ ] Every box above ticked; your go.

---

## Website track: usepouch.xyz, Try it, link previews

**Goal:** the public site at `usepouch.xyz`, a "Try it" simulator that runs the real app components on sample money, and link
previews for shared pages.
**Why it is its own track:** each part waits on a different stage, so the parts are gated separately instead of sitting in one stage.
**Spec:** the working prototype is the spec: `docs/brand/web/index.html`, `web.css` and `site.js`; the link-preview templates are in
`docs/brand/web/og.html`; the rules the prototype settles are in `docs/brand/web/notes.md` Part 3. Brand §5.1 (Fraunces, italic for the
site only), product §5.2–5.3, technical L9 and §16.2.

### W1 Landing page (gate: Stage 8 shell; W1.0)

- [ ] W1.0 [Decision] Where the app lives once the landing page takes `/`. Options: (a) one Pages project: the landing page at `/`, the
  wallet's Home moves to `/home`, the manifest's `start_url` becomes `/home`, and `/pay/{id}` stays where QR codes already point;
  (b) the app moves to `app.usepouch.xyz` (0.2.7's fallback), with request links and the CDP allowed domains moving too.
  Recommendation: (a), because printed and shared pay links keep working and there is one CSP and one deploy.
- [ ] W1.1 Port `docs/brand/web` into the web app as the public `/` route, on the same tokens and components. Self-host Fraunces
  with italics for the site only. No third-party scripts.
- [ ] W1.2 Hero sky and market chip from the app's `marketNow` (`apps/web/src/lib/market.ts`), which is `sessionAt` from `packages/shared`: the same function behind the app's cap and the API's `getMarketState`, so the site and the app show the same sky at the same moment, holidays and early closes included, with no API call. It replaces the clock rule in `site.js`, which matches it on ordinary days but not on holidays or early closes.
- [ ] W1.3 The page, as the prototype draws it (notes.md Part 3, Round 2): header, reveals, sky cards, trust, FAQ, final call to
  action, and a footer with Appearance (Match device / Light / Dark) and Built on Base.
  - Phones: the iPhone 17 Pro frame (`docs/brand/web/assets/iphone-17-pro.webp`, a render of a CC BY 4.0 model: the asset, the
    footer credit and `assets/CREDITS.md` ship together, never the frame alone; Apple's own bezels are ruled out by their licence,
    notes.md); the app inside renders at its real 402 px width and is scaled with a class (no style
    attributes: the CSP), and Home screens carry the app's floating tab bar. They show the real app components in static states.
  - Hero phone: the loop of a payment landing in Today (the request is paid, the balance and the AAPL row count down, then a send to
    @kofi lands). A still frame under reduced motion.
  - Sky cards: lift, tilt toward the pointer and glow in their own sky on hover; no tilt under reduced motion.
  - "How it works": a pinned stage of three cards that stack as you scroll (`position: sticky` and scroll progress; never intercepts
    wheel or touch). Step 3 plays Paying, then Confirmed. Reduced motion shows the three cards stacked.
  - FAQ: the split title and hairline list, one answer open at a time with native `<details name="faq">` (keyboard and screen
    readers for free, works without script), "Is Pouch a bank?" first.
  - Icons through the app's generated icon module, not the prototype's inlined `icons.js` (that exists only so the prototype opens
    from disk).
- [ ] W1.4 Checks: keyboard order and focus rings; reduced motion (nothing moves); no scroll hijacking; no horizontal overflow at 320px;
  the Lighthouse budgets of Stage 16; no sample price from the prototype in the build; the phone frame's CC BY credit is in the footer.
- [ ] W1.5 [Owner] Approve the footer's legal line and the FAQ answers.
- [ ] W1.6 Hero stock cards (gate: Stage 14's `change` (14.3.1) and `sparklines` (14.6.3) endpoints, built by the backend session).
  Each card: the ticker avatar (no company logos, brand §1.6), "Tracks {name}" from the reviewed `name` on each `STOCKS` entry in `packages/shared` (brand §1.6; never from onchain metadata), the same field as the app's holdings rows, the reference
  price from `GET /v1/stocks`, the day change and the 1-day line. Stocks are picked by address (R9). A card shows only while its
  price is live: stale, paused, frozen, unpriced or non-positive hides it (R13), and if the API is down there are no cards at all,
  never sample prices. One `stocks` and one `sparklines` request per visit, both edge-cached, to stay inside the free plan (L9).

### W2 Try it simulator (gates: Stage 10 Pay and Send screens; Stage 11 after-hours consent)

- [ ] W2.1 A client-only `SimProvider` in place of the API client, rendering the real Home, Pay request, Send, passkey sheet, Paying and
  Receipt components. Quotes use `packages/shared` maths (fee, rounding, the band).
- [ ] W2.2 Three task buttons, a market switch (Open / After hours / Weekend), Reset, and the label "Simulator · sample money, nothing
  real moves".
- [ ] W2.3 Tests: no fetch, XHR, WebSocket or storage writes from the simulator; its quotes match `packages/shared` for the same inputs;
  consent starts unticked; "Confirmed" never shows before the Paying steps finish.
- [ ] W2.4 Lazy-load the simulator when `#try` nears the viewport.

### W3 Link previews (gates: Stage 12 for `/pay/{id}`; W3.0)

- [ ] W3.0 [Decision] What a pay link's preview shows. Chat apps fetch the preview on their own servers, so whatever it shows reaches
  them (R25). Recommendation: the requester's Pouch name and the amount, which the pay page already shows to anyone with the link;
  never the note, an address, a balance or holdings.
- [ ] W3.1 Meta tags on `/` and `/pay/{id}`: `og:title`, `og:description`, `og:image` (1200×630), `twitter:card = summary_large_image`.
  The app is a static export, so per-request tags on `/pay/{id}` need a Pages Function that rewrites the page's head with
  HTMLRewriter from the request's public fields; it must leave the inline scripts, and so the CSP hashes, untouched.
- [ ] W3.2 Images. Checked: the free plan allows 10 ms CPU per request (technical L9, §19 #24), and rendering a 1200×630 PNG with
  Satori and resvg takes far more, so on the $0 budget the request image is the fallback: four static sky images (W3.3) plus the
  per-request `og:title` ("Café Mila asks $24.00"), which every chat app shows under the image. Dynamic images at
  `/og/pay/{id}.png` from the `og.html` template wait for Workers Paid, your yes on money.
- [ ] W3.3 Home image: four static PNGs, one per market state, made at build time.
- [ ] W3.4 Shared receipts and Pouch-name pages get no preview template for now: product §5.3 allows sharing a receipt as an image or
  a link, but no public receipt route exists (product §5.2, technical), and names have no page. A public receipt link would be a
  product decision first.

---

## Appendix A: Spec traceability

Every section of the specs maps to the stage that builds it. RV-SPEC in each stage checks its rows.

### A.1 product.md

| Section | Stage(s) |
|---|---|
| §1 Overview, principles, out of scope | All (RV-SPEC); §1.7 checked in 16.2.4 |
| §1.8 Hackathon fit | Not planned; your decision (Appendix B) |
| §2.1–2.6 Foundations, the two sides, actions, delivery, value, market states | 3, 5 |
| §2.7 Settlement | 1, 7 |
| §3.1 Saturday night | TC1.20, TC5.6–5.7, Stage 11 |
| §3.2 First stock | 9, 11 |
| §3.3 Bringing stocks | 9 |
| §3.4 Online shop | 12, 15 |
| §3.5, §3.6, §3.11 Paid into a stock, freelancer, donation | 12 |
| §3.7 Gift as another stock | 1, 10 |
| §3.8 Paying a friend back | 12, 13 |
| §3.9 Rent, spending order | 13 |
| §3.10 Rebalancing | 11 |
| §3.12 Address, not a request | 5, 10 |
| §4.2.1 Wallet layer | 9, 10 |
| §4.2.2 PouchRouter | 1, 2 |
| §4.2.3 Price engine | 5 |
| §4.2.4 Quote service | 5 |
| §4.2.5 Spend planner | 3, 5 |
| §4.2.6 Requests and webhooks | 6, 7, 12, 15 |
| §4.2.7 Indexer and receipts | 7, 13 |
| §4.2.8 Compliance | 5 |
| §4.2.9 Market data | 14 |
| §4.3 Flows | 10, 11, 12 |
| §4.4 Liquidity and tiers | 3, 5 |
| §4.5 Settlement | 1, 7, 10 |
| §4.6 Integrations | 0, 4 |
| §4.7 Data model | 4 (`PriceCandle` and `BalancePoint` are not stored, L9: 4.2.2) |
| §5.1–5.4 Wallet experience, screens, patterns | 8, 9, 10, 11, 12, 13 |
| §5.5 Error states | 3, 10, 16 |
| §5.6 Notifications | 7 (7.6.5 security notices), 13 |
| §5.7 Accessibility and localisation | 8, 14, 16 |
| §5.8 Charts | 14 |
| §6.1–6.2 Wallet and infrastructure features | 1–14 |
| §6.3 SDK and API | 4–7 and 14 (endpoints), 15 |
| §7 Stock payments | 1, 5, 10 |
| §8 After hours | 11 |
| §9 Swaps | 1, 11 |
| §10 Security, risk, compliance | 1, 5, 16, 17 |
| §11 Fees | 1 |
| §13.1–13.2 Build plan and order | Replaced by this plan (§2) |
| §13.3 Demo script | M5; the submission parts are your decision (Appendix B) |
| §14 Metrics | 17 |
| §15 Open questions | §2.3 of this plan |

### A.2 technical.md

| Section | Stage(s) |
|---|---|
| §3 Stack | 0 |
| §4 Base | 4, 7 |
| §5 Assets | 0, 1, 3 |
| §6 Hard rules | 3, and RV-RULES everywhere |
| §7 Prices and market state | 1, 3, 5 |
| §8 Liquidity | 1, 5 |
| §9 PouchRouter | 1, 2 |
| §10 Wallets and signing | 9, 10 |
| §11 Transaction lifecycle | 5, 10 |
| §12 Offchain services | 4, 5, 6, 7, 14 |
| §13 API, SDK, webhooks | 4, 7, 15 |
| §14 Data and storage | 4, 13 (Delete my data, 13.4.7) |
| §15 Indexing | 7 |
| §16 Security engineering | 4 (sign-in), 8 (headers), 10 (signing), 16, 17 |
| §17 Testing | §1.6 of this plan; every stage |
| §18 Environments and operations | 4, 7 (router alerts, 7.2.7), 8, 17 |
| §19 Known difficulties | Handled where each one bites (see the stage that names it) |
| §20 Open questions | §2.3 of this plan |

---

## Appendix B: Decisions this plan raises

Each one is decided before the code that depends on it, and written into the spec named.

| Task | Decision | Recommendation | Goes into |
|---|---|---|---|
| 1.1.4 | TickMath implementation and license | A permissively licensed implementation; never Aero's code | `contracts/REVIEW.md` |
| 1.2.3 | Ceiling for the TWAP band | 500 bps | technical §9.7 |
| 1.2.7 | Fast unpause after a false alarm | Accept the 48-hour delay at launch | technical §9.7 |
| 1.7.4 | 0x route in router v1 | Leave out unless T10 proves it | technical §8.7; product §4.2.2, §4.2.4, §4.4, §4.6 |
| 2.2.1 | One router or a separate staging router | One router, low caps, owner-only API allowlist until launch | technical §18.1 |
| 2.2.2 | Launch caps and parameters | Yours | technical §9.9 |
| 2.2.7 | Base Sepolia preview environment | Skip at launch; fork stack plus owner-only allowlist | technical §18.1 |
| 3.3.1 | Exact encodings of `paymentId` and memo | `abi.encode` for IDs, `abi.encodePacked` for the memo | technical §11.5, product §4.5 |
| 4.2.1 | Drizzle or plain SQL | Plain SQL migrations with a thin typed layer | technical §3.3 |
| 5.5.1 | Sanctions provider | Chainalysis oracle plus a free API | technical §12.5 |
| 6.2.3 | Meaning of "any" for delivery | Whatever the payer spends, unconverted | product §4.2.6 |
| 7.6.1 | Web Push implementation | A reviewed WebCrypto library | technical §12.10 |
| 8.5.3 | CSP with a static export | Build-time hashes of inline scripts | technical §16.2 |
| 10.2.3 | USDC gas at launch | Only where a paymaster is confirmed | technical §10.6 |
| 15.1.2 | API key hashing | HMAC-SHA-256 with a pepper | technical §13.1 |
| n/a | Hackathon submission (product §1.8, §13.3) now that this is a real launch (L1) | Yours | product §1.8, §13 |
| 6.4.4 | Basenames as recipients (adds an Ethereum mainnet RPC; product §15 #9 is still open) | Yours | product §5.3, §15 |
| 15.1.1 | A self-serve `/developers` page, against product §1.7's "no merchant dashboards" | Yours | product §1.7, §6.3 |
| 10.5.1 | Send out of Other assets with no Pouch fee (L3 says every outgoing transaction; a plain transfer can't carry the fee) | Yours | product §10.5.2, §11 |
| 17.4.1 | Launching without a legal review | Yours; product §10.4 requires one | product §10.4 |

---

## Appendix C: Progress log

Add one line when a stage, a milestone or a notable check completes.

| Date | Stage / task | What happened |
|---|---|---|
| 2026-12-11 | 0.1.1–0.1.4 | Repository, workspaces, `packages/shared` (26 tests), CI, env names |
| 2026-12-11 | 0.3.1 | T1 passed: all 13 Tier 1 stocks accept a fresh contract as executor |
| 2026-12-11 | n/a | This plan written |
| 2026-12-11 | 0.1.5, 0.2.1 | Private repository connected; first commit pushed to `main` (the in-progress `contracts/` setup left out for its own commit) |
| 2026-12-11 | 0.1.7, 1.1.1, 1.1.2 | Foundry 1.10.1 and base-forge v1.5.1 installed; `contracts/` with pinned libraries; 3 unit and 3 mainnet fork tests pass |
| 2026-12-11 | n/a | Plan checked against product.md and technical.md; fixes applied (v0.2) |
| 2026-12-11 | 1.4.6, 5.6.4, 5.6.6 | Router fixes agreed (v0.3): price age fixed in the router; after-hours band = accepted gap + 0.5% (3–10%); "Send the stock instead" option |
| 2026-12-11 | Stage 1 | PouchRouter written and tested: 63 router unit tests (Solidity mocks and real precompiles), 39 shared vectors in Solidity and TypeScript, invariants over 16,384 random calls, 5 mainnet fork flows, gas measured (T12). Two independent reviews found one high and one medium issue; both fixed and tested. Slither triaged. Tagged `router-v1-rc`; waiting on your approval to deploy |
| 2026-12-11 | 0.3.3–0.3.8 | Feed map, pools (T3), Coinbase token roles (T4), wallet owner getters (T7), permit and policy constants (T13) checked; the MSTRc pool needs more observations before launch |
| 2026-12-11 | Stage 2 prep | Deploy and PostDeployCheck scripts, `DEPLOY.md`, Safe check; deployment rehearsed on a mainnet fork with stand-in Safes |
| 2026-12-11 | Stage 3 | Shared domain core in `packages/shared`: units, formatting, ABIs, payment ids and the router's exactly-once key, EIP-712 types, Builder Codes, SIWE, transaction decoder, signature firewall, request matching, NYSE 24/5 calendar, market state, planner, delivery resolution, error catalogue. 123 TypeScript tests |
| 2026-12-11 | Stages 4–6, 7.1–7.2 | Cloudflare Worker API: sign-in, D1 schema, middleware, chain client and budgets; price engine, depth, market and holdings; compliance (sanctions, recipient, B20 policies, limits from the payment table); quote builder with simulation, "send the stock instead" and refresh diff; signed requests, preferences, names, Basenames and saved addresses; receipt reports, the one-minute indexer (reorgs, finality, alerts) and NAV rounds. 68 Worker tests and 130 TypeScript tests. Your steps: wrangler login, secrets, WAF rule, L1 RPC and Chainalysis keys |
| 2026-12-11 | 7.3, 7.5–7.7 | Money arriving from outside Pouch (signed Alchemy hook, memos, hidden spam, transfers for app open), developer webhooks (derived secrets, signed deliveries, backoff, finality threshold), Web Push on WebCrypto (RFC 8291 vector), new-device and owner-change notices, balance reconciliation. 92 Worker tests, 135 TypeScript tests. Your steps: the Alchemy webhook, VAPID and webhook keys (setup-plan Phase 5) |
| 2026-12-11 | 8.3.1, 8.3.3, 8.3.4, 8.5.1–8.5.4, 8.6.2 | The wallet app's skeleton without design: Next.js static export, every route as a placeholder, the typed API client with `bigint` amounts, per-page hash CSP with Trusted Types, the shell-only service worker and offline screen, and the CI bundle scan. TC8.6, TC8.7 and TC8.8 pass locally. 92 Worker tests, 152 TypeScript tests. Waiting on the design session for tokens, fonts, icons and components |
| 2026-12-11 | 8.3.2, 8.4.1 (part), 8.4.4 (part) | The design system in the app, read from `docs/brand/system` rather than copied: tokens, components, self-hosted fonts, Phosphor icons generated from the repo, the sky cap and the responsive shell, and Home on real data with loading, signed-out and error states. Matches `shell.html` at three sizes in both themes. 157 TypeScript tests |
| 2026-12-11 | 8.4.1 (most), 8.4.3 (part), 8.4.4 (part), 8.5.1 | Fraunces in the app (your type pick). The P0 components on the design system: spend preview with changed lines, You keep, quote timer, after-hours consent, Sending → Paid, recipient card, amount keypad, QR code, scanner frame, passkey sheet, receipt; amounts read aloud correctly; all of it in the gallery, which passes axe (TC8.4). App icons and theme colours from the brand record. 171 TypeScript tests |
| 2026-12-11 | 1.1.1, 5.1.1 (part) | The local fork stack found that PouchRouter (27,358 bytes at 10,000 optimizer runs) exceeds the 24,576-byte contract size limit Base mainnet enforces, so Stage 2's deploy would have reverted; forge tests and script simulation don't enforce it. Now 200 runs: 23,494 bytes, about 0.2% more gas, unit, fork and deployment-rehearsal suites green, and `CodeSize.t.sol` guards it. Your step: `router-v1-rc` predates this, so the tag moves to the new reviewed commit |
| 2026-12-11 | 0.2.3 (part), 0.2.4 | Your CDP Project ID and Builder Code, given in another session, now recorded here so every session has them. WalletConnect is needed only for its own connect option, so Stage 9 starts without it |
| 2026-12-25 | 9.1.1 (part) | CI runs for the first time: GitHub had rejected the workflow file. The audit step then flagged packages nested under wagmi 2's WalletConnect connector, so `package.json` overrides `ws`, `es-toolkit`, `query-string` and `zod` there. wagmi stays at 2.19.5. Test a real WalletConnect connection before offering it, because `zod` moves from 3 to 4 inside Reown's package; drop the overrides when wagmi 3 is possible |
