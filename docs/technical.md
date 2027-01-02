# Pouch: Technical Specification

> **Version:** 1.0 · 30 December 2026
> **Status:** specification for the **production launch** of Pouch on X Layer mainnet with real users, stocks and money. What is built so far is marked in §2.3 and tracked in [`plan.md`](plan.md). The owner's launch decisions are in §1.4.
> **Companion to:** [`product.md`](product.md), which says *what* Pouch does and *why*. This document says *how*: the chain, the assets, the contracts, the keys, the services, the APIs and the rules that keep users' money safe. It is self-contained: every address, interface, number and rule needed to build Pouch is written here.
> **Verification:** facts about X Layer, xStocks, Chainlink, Uniswap v3 and the post-quantum verifiers were checked on 30 December 2026 against official documentation, live APIs and read-only calls to X Layer mainnet. Anything that could not be confirmed is marked **⚠ Unverified** and listed in §20 with how to confirm it.

---

## Contents

1. [About this document](#1-about-this-document)
2. [System overview](#2-system-overview)
3. [Technology stack](#3-technology-stack)
4. [The chain: X Layer](#4-the-chain-x-layer)
5. [The assets: xStocks and digital dollars](#5-the-assets-xstocks-and-digital-dollars)
6. [Hard rules](#6-hard-rules)
7. [Prices, oracles and market state](#7-prices-oracles-and-market-state)
8. [Liquidity and swap execution](#8-liquidity-and-swap-execution)
9. [Smart contracts: the quantum-safe account](#9-smart-contracts-the-quantum-safe-account)
10. [Keys, addresses and signing](#10-keys-addresses-and-signing)
11. [Transaction lifecycle](#11-transaction-lifecycle)
12. [Offchain services](#12-offchain-services)
13. [Public API, SDK and webhooks](#13-public-api-sdk-and-webhooks)
14. [Data and storage](#14-data-and-storage)
15. [Indexing, confirmations and reconciliation](#15-indexing-confirmations-and-reconciliation)
16. [Security engineering](#16-security-engineering)
17. [Testing and verification](#17-testing-and-verification)
18. [Environments, deployment and operations](#18-environments-deployment-and-operations)
19. [Known technical difficulties](#19-known-technical-difficulties)
20. [Open technical questions](#20-open-technical-questions)
21. [Appendix A: Addresses](#appendix-a-addresses)
22. [Appendix B: Interfaces](#appendix-b-interfaces)
23. [Appendix C: External APIs](#appendix-c-external-apis)
24. [Appendix D: Sources](#appendix-d-sources)

---

## 1. About this document

### 1.1 Scope

Pouch has four parts:

1. **Solidity contracts:** `QuantumAccount`, the account each user owns, and `QuantumAccountFactory`, which creates it.
2. **Pouch Wallet:** a self-custodial, mobile-first web wallet (PWA).
3. **An API and SDK:** the relayer that delivers signed payments, plus prices, quotes, requests, the indexer and market data, and a TypeScript SDK so any app can let its users pay with tokenized stocks on X Layer.
4. **The 0.5% fee,** signed with every payment and paid in the same transaction.

Pouch never holds user funds, never signs for users and never starts a transaction. Every value movement is an instruction signed by the user's own post-quantum key and carried out by the user's own account.

### 1.2 Conventions

- **MUST / MUST NOT / SHOULD / MAY** are used as in RFC 2119. Every **MUST** in §6 is a hard rule: code that breaks it does not ship.
- Amounts in code blocks are **raw integer units** unless they say otherwise (`1e18` = one stock token, `1e6` = one digital dollar).
- `token` means the token's contract address. Tickers (AAPLx) are labels for humans only.
- "Stock" means the **wrapped** xStock unless the plain one is named (§5.1).
- "X Layer" means X Layer mainnet, chain ID 196, unless the testnet is named.
- Times are UTC unless marked ET (US Eastern, the timezone of US equity sessions).
- Section references like "product §4.2.2" point to `product.md`.

### 1.3 Decisions this document makes

Where the product spec leaves a technical choice open, this document picks one and marks it **Decision**. Each decision can be revisited; the reasons are given so a later change is deliberate.

### 1.4 Launch decisions by the owner

These were decided by Pouch's owner and override anything older in either document.

| # | Decision | What it means technically | Where |
|---|---|---|---|
| L1 | **Real launch**, not a demo: real users, real xStocks, real dollars on X Layer mainnet | Every safety rule in §6 applies from the first user. Launch with low per-payment and daily limits, and raise them only after the contracts have been reviewed and have run cleanly (§16.4). The testnet has no real xStocks or pools, so real flows are tested against mainnet state without sending anything (§17), then on mainnet with the owner's own small amounts | §16.4, §17, §18 |
| L2 | **One operator**: the owner runs Pouch alone for now | The contracts have no admin, so there is no admin key to protect. Two wallets matter: the fee wallet and the relayer wallet (§9.7) | §9.7, §16.3 |
| L3 | **Pouch fee: 0.5% on every outgoing transaction**: pay, send, buy, sell and swap. Receiving is free | `feeBps = 50`. Added on top for the payer, so the recipient always receives the exact amount. Taken in dollars when dollars are paid out, and in the stock itself when a stock is delivered without passing through a sale | §6.2, §9.5 |
| L4 | **Countries where xStocks aren't offered are blocked by IP** (the US first of all), together with the self-attestation at onboarding | Geo-IP check on onboarding and every quote; `REGION_NOT_SUPPORTED`. VPNs can bypass IP checks, which is why the attestation stays | §12.5 |
| L5 | **Two ways in from day one**: create a quantum-safe account and add money, or bring stocks in. *Changed 31 December 2026: OKX Wallet can be connected once to bring them* | The connection moves stocks **in** and nothing else; the account's own post-quantum key stays the only one that can spend (§10.12). **Pouch never asks for or imports another wallet's recovery phrase or private key** | §10.1, §10.2, §10.12 |
| L6 | **Domain `usepouch.xyz`**, registered at Pxxl (pxxl.app). Hosting is on Cloudflare (L9) | App at `usepouch.xyz`, API at `api.usepouch.xyz`, pay links at `usepouch.xyz/pay/…`. **Passkeys are bound to this domain, so it must not change** | §10.11, §18.2 |
| L7 | The owner creates the hosting account and the two wallets | The relayer's key is entered by the owner as a Worker secret; nobody else sees it | §3.4, §9.7 |
| L8 | **Pouch pays the network fee** | A post-quantum key can't send an X Layer transaction by itself, so the relayer delivers every payment and pays OKB, out of the 0.5% | §4.4, §10.6 |
| L9 | **No hosting budget: Pouch runs on free tiers ($0/month)**: Cloudflare Workers and D1 | No always-on processes: the backend runs on request and on a one-minute schedule. Heavy work (charts, balance history) moves to the user's device. Upgrade path: Workers Paid ($5/month) | §3.3, §12, §14, §15, §18.2 |
| L10 | **Quantum-safe by design** | Accounts obey ML-DSA-65 and SLH-DSA signatures only, checked by X Layer's built-in verifiers. No ECDSA key has any authority | §9, §10 |

---

## 2. System overview

### 2.1 Architecture

```mermaid
flowchart LR
  subgraph Client["Client (user's device)"]
    PWA[Pouch Wallet PWA]
    KEY[Key vault: ML-DSA-65 key, unlocked by passkey or password]
    APP[Third-party app using @pouch/sdk]
  end

  subgraph Services["Pouch services (offchain, cannot move funds)"]
    RL[Relayer: delivers signed payments, pays OKB]
    QS[Quote service + spend planner]
    PE[Price engine]
    CC[Compliance]
    RQ[Requests, names, receive preferences]
    IX[Indexer: 1-minute cron + receipt reports]
    MD[Market data]
    WH[Webhooks + push]
    DB[(Cloudflare D1: SQLite)]
  end

  subgraph XL["X Layer mainnet"]
    F[QuantumAccountFactory]
    A[The user's QuantumAccount]
    PQ[Built-in ML-DSA-65 and SLH-DSA verifiers]
    UNI[Uniswap v3 pools]
    CL[Chainlink feeds + sequencer feed]
    XS[xStocks, plain and wrapped]
    USD[USDG, USDC, USDT0]
  end

  BK[(xStocks API)]

  PWA --> KEY
  APP --> PWA
  PWA -->|signed payment| RL
  RL -->|first payment| F --> A
  RL --> A
  A --> PQ
  A --> UNI
  A --> XS
  A --> USD
  PWA --> QS --> PE
  QS --> CC
  PE --> CL
  PE --> UNI
  PE --> BK
  IX -->|logs| XL
  IX --> DB
  IX --> WH
  RQ --> DB
  MD --> DB
```

### 2.2 Trust model

| Layer | Trusted for | Not trusted for |
|---|---|---|
| **The user's device** | Holding the key's sealed form and showing honestly what is signed | Nothing is stored in the clear (§10.2) |
| **The user's account** (immutable contract) | Checking every signature, the exact amounts, the most stock a sale may take, the expiry, and that a payment runs once | Knowing whether a price is fair: it enforces the maximum the user signed |
| **The relayer** | Delivering | Anything else. It can refuse or delay a payment; it can't change one, redirect a fee or reuse a signature. Anyone else can deliver the same payment |
| **Other Pouch services** | Planning, quoting, explaining, indexing, notifying | Anything that moves money. The wallet reads the pool's price from the chain itself and compares it with the reference before it signs |
| **xStocks API** | Reference data: tokens, share price, multipliers, halts | Being the only source: tokens are checked onchain (§5.7), prices against the pool and Chainlink |
| **Chainlink feeds** | The reference price for the stocks that have one | Market status |
| **A Uniswap v3 pool** | Nothing. It is treated as hostile | Whatever it does, it can take at most the signed maximum of the stock, once, and the sale is undone unless the promised dollars arrived |
| **X Layer** | Its built-in verifiers, its sequencer, and the chain's own upgrades | Being quantum-safe as a whole: Pouch protects who can move the money in an account, not the chain's consensus or the bridges |

The design rule: **offchain plans and explains; the account enforces.** Every number that protects money is inside the signature.

### 2.3 Component map

| Component | Runs where | Section | State |
|---|---|---|---|
| `QuantumAccount`, `QuantumAccountFactory` | X Layer mainnet | §9 | Built, reviewed and tagged `account-v1`; not deployed |
| Key vault (passkey, password, recovery code) | User's device | §10 | Built |
| Relayer (pay, sell, convert, recover) | Cloudflare Worker and Durable Objects | §12.1 | Built; not deployed |
| Price engine | Worker, on demand | §7, §12.1 | Issuer's price passed on, and compared with the pool and Chainlink on the device; the rest planned |
| Quote service + spend planner | Worker + shared library | §12.2, §12.3 | Planner built as a library, and quotes made on the device; service planned |
| Compliance | Worker + device | §12.5 | Country check, the issuer's sanctions list and pauses built; another screening provider planned |
| Requests | Durable Objects + signed typed data | §12.4 | Built for dollars; requests for a stock planned |
| Pouch names | Worker + signed typed data | §12.7 | Built |
| Receive preferences | Worker + signed typed data | §12.6 | Planned |
| Indexer | One-minute cron + receipt reports | §15 | Built for accounts, requests and checkouts; feed prices and daily reconciliation planned |
| Market data | Worker | §12.9 | Planned |
| Webhooks and push | The one-minute cron | §12.10, §13.4 | Built |
| SDK, REST API, React components | npm packages + Worker | §13 | Business payments built; reading and quoting methods planned |

---

## 3. Technology stack

Pin exact versions in lockfiles; upgrade deliberately.

### 3.1 Onchain

| Tool | Version | Use | Notes |
|---|---|---|---|
| Solidity | **0.8.39**, pinned exactly | The account and its factory | 0.9.0 shipped on 8 December 2026; too new for a money contract. `evm_version = "prague"`, `via_ir`, 200 optimizer runs |
| Foundry | **1.10.1** | Build, unit tests, fuzzing, deploy | |
| OpenZeppelin Contracts | pinned git submodule | `SafeERC20`, `SafeCast`, `Clones` | |
| X Layer's post-quantum library | `vendor/xlayer-sdk` (git submodule), `pqc/js` | ML-DSA-65 and SLH-DSA keys and signatures in TypeScript | Byte layouts checked against the chain's verifiers with real signatures |
| Uniswap v3 | Interface only | `swap`, `slot0`, `observe` | No library code is copied |

### 3.2 Client

| Tool | Version | Use |
|---|---|---|
| TypeScript | 7 | Everything |
| Next.js (App Router) + React, **static export** (`output: "export"`) | Next.js 16, React 19 | Pouch Wallet PWA, the website and the pay page, served as static files. No server rendering: data comes from X Layer and the API. `/pay/{requestId}` is resolved in the browser (`_redirects`) |
| viem | 2.x | Encoding, reads, EIP-712, receipts |
| TanStack Query | 5.x | Reads and caching in the app |
| WebAuthn (PRF extension) and WebCrypto | Browser | Unlocking the key (§10.2) |
| valibot | 1.x | Checking every API response and request body |
| Service worker + Web Push (VAPID) | n/a | Installable PWA, push notifications |

There is no wallet-connection library: the wallet **is** the account. Bringing stocks from OKX Wallet talks to its own browser provider directly (§10.12), so no relay, SDK or project key is involved.

### 3.3 Backend (free tier, L9)

| Tool | Use | Notes |
|---|---|---|
| **Cloudflare Workers** (V8 isolates, `nodejs_compat` flag) | Relayer, API, cron jobs | No long-running process, no filesystem. Free: 100,000 requests/day, **10 ms CPU** per invocation (network waiting doesn't count), **50 outbound requests** per invocation |
| **Wrangler** | Local dev (`wrangler dev`), deploys, secrets, D1 migrations | Cloudflare's CLI |
| **Rate-limiting binding** | At most 10 payments a minute from one address | Set in `wrangler.toml` |
| **Cloudflare D1** (SQLite) | System of record for offchain data (§14) | Free: 5 GB, 5M row reads and 100k row writes per day |
| **Plain SQL migrations** (`wrangler d1 migrations`) with small typed query helpers | D1 schema and queries | **Decision:** no ORM. Every amount column must stay TEXT (R1) and a schema lint test reads the SQL directly |
| **Workers Cache API** | Short-lived prices, the stock list, FX | Per data centre; never the only copy of anything |
| **Cloudflare Durable Objects** | The API's work and the timed jobs (`Desk`, `Clock`), the one sender, and one object for each payment request (§12.1, §12.4) | Free: 100,000 requests and 13,000 GB-s a day |
| **Cron Triggers** | Two: every minute (indexer, notices, webhooks with their retries) and once a day (§12.11) | Free: 5 schedules per account |
| viem (HTTP transport, batching) | RPC: many reads in one outbound request | |

**Rule:** heavy computation runs on the user's device, not in a Worker. Workers fetch, verify and store; the wallet builds charts itself, from X Layer (§12.9). Post-quantum signatures are checked by calling X Layer's verifiers, not in JavaScript, so they cost no Worker CPU.

### 3.4 External providers

| Provider | Use | Cost model |
|---|---|---|
| **X Layer public RPC** (`rpc.xlayer.tech`, `xlayerrpc.okx.com`) | Reads, simulation, sending | Free, best effort. `eth_getLogs` covers at most 100 blocks a call; `eth_simulateV1` isn't offered |
| **A keyed RPC provider for X Layer** | Second RPC for launch | ⚠ To be chosen by the owner (T8) |
| **Cloudflare (free plan)** | Workers, Durable Objects, D1, DNS for `usepouch.xyz` (L9) | $0. First upgrade: Workers Paid $5/month (§18.2) |
| **Pxxl** (pxxl.app) | Domain registrar for `usepouch.xyz` only (L6) | Domain renewal only |
| **xStocks API** | Tokens, share price, multipliers, halts, trading hours | Free, no key, **no CORS** (server-side only) |
| **Chainlink** | Price feeds and the sequencer feed on X Layer | Free to read |
| **open.er-api.com** | FX rates (NGN, INR, PHP, ARS, KES, GHS, AED, EUR…) | Free, no key, updated daily |
| **Address screening** | Sanctions checks beyond the issuer's own list | ⚠ To be chosen (T9) |

---

## 4. The chain: X Layer

### 4.1 Networks

| Network | Chain ID | Public RPC | Explorer | Use in Pouch |
|---|---|---|---|---|
| **X Layer mainnet** | `196` (`0xc4`) | `https://rpc.xlayer.tech`, `https://xlayerrpc.okx.com` | oklink.com/xlayer | Production |
| X Layer testnet | `1952` | `https://testrpc.xlayer.tech/terigon` | OKLink | Contract smoke tests only: **no real xStocks, pools or feeds** |

X Layer is OKX's Ethereum layer 2, built on the OP Stack. The gas token is **OKB**. The public endpoints are rate limited and best effort, so Pouch MUST have a second RPC before launch.

### 4.2 Blocks, time and ordering

Measured on 30 December 2026:

- **Block time: 1 second.** `block.timestamp` is in whole seconds and moves with every block. Delays are still measured in seconds, never in blocks (R14).
- **One sequencer**, run by the operator. It sees transactions before they are ordered and could order them to its advantage. The signed maximum on every sale is what protects users (§9.4).
- Block gas limit 210,000,000.

### 4.3 Finality

| Stage | Time | Meaning | Pouch uses it for |
|---|---|---|---|
| Included | ~1–2 seconds | In an X Layer block | Showing **Paid / Received**; webhooks below the business's threshold |
| "Safe" head | ~5 minutes behind | Posted to Ethereum | Indexer checkpoints |
| "Finalized" head | ~30 minutes behind | Ethereum has finalised it | `payment.settled` above the business's threshold (default $1,000); accounting |

⚠ The two delays were measured once; they are measured again over a week before launch (T5).

### 4.4 Fees

`totalFee = gasUsed × gasPrice + l1DataFee`

| Item | Value on 30 December 2026 |
|---|---|
| Gas price | ~0.02 gwei (base fee 20,000,000 wei) |
| L1 data fee | 0 for a 5.8 KB payment, read from the chain's gas-price oracle |
| OKB | ~$86 |

A Pouch payment carries a 1,952-byte public key and a 3,309-byte signature, so its calldata (about 5.7 KB) is most of the cost. Even a first payment that creates the account and sells stock stays under 700,000 gas: **about $0.001**. The relayer pays it (L8). It refuses to deliver anything above 1,500,000 gas.

### 4.5 RPC methods Pouch relies on

| Method | Use |
|---|---|
| `eth_call` (with state overrides) | Reads; the full simulation of a payment before it is sent, including the signature check; the live tests (§17.1) |
| `eth_estimateGas`, `eth_sendRawTransaction` | Delivery by the relayer |
| `eth_getTransactionReceipt` | Confirming a payment |
| `eth_getLogs` | The indexer. **At most 100 blocks a call** on the public RPC, which is about 100 seconds |
| `eth_getBlockByNumber("safe" / "finalized")` | Confirmation depth for webhooks and reports |

`eth_simulateV1` is not available on the public RPC and MUST NOT be relied on.

### 4.6 What the chain provides

- **Built-in post-quantum verifiers** (§5.8): ML-DSA-65 at `0x786c…0100` and SLH-DSA-SHA2-128s at `0x786c…0101`.
- **Cancun and Prague features**, including transient storage, which the account uses to pin the pool during a sale. Confirmed by running the real contracts against mainnet state.
- **Existing contracts used by Pouch:** Multicall3 (batched reads) and the standard CREATE2 deployer (the factory's fixed address).

### 4.7 Upgrades

X Layer's operator can upgrade the chain, including the verifiers. Pouch MUST follow X Layer's upgrade announcements and run the live tests (§17.1) against each new version as soon as it is on a public network. A verifier that is missing or answers differently fails closed: payments stop and no money moves (§9.3).

---

## 5. The assets: xStocks and digital dollars

### 5.1 What an xStock is, technically

Each stock exists on X Layer as two ERC-20 tokens, both with **18 decimals**:

| | Plain xStock (AAPLx) | Wrapped xStock (wAAPLx) |
|---|---|---|
| Standard | ERC-20, **rebasing** | ERC-20 and **ERC-4626** vault over the plain token |
| `balanceOf` | Already in shares; changes by itself when the multiplier changes | Never changes by itself |
| Dividends and splits | The balance grows | The rate grows: `convertToAssets(1e18)` = shares per wrapped token |
| Trades in pools | No | **Yes** |
| Pouch | Accepts and shows it; can send it as it is | The form Pouch pays, sells and quotes in |

- Issued by Backed Assets (JE) Limited. Each contract is a proxy the issuer can upgrade.
- **Names and symbols can change onchain.** Tokens are identified only by address (R9).
- Because the wrapped token's balance never moves, a signed amount means the same thing whenever it is delivered. That is why amounts are signed in wrapped tokens.

### 5.2 Functions Pouch uses

| Group | Functions | Pouch usage |
|---|---|---|
| ERC-20 | `balanceOf`, `transfer`, `decimals` | All settlement, in raw units. The account uses `approve` only inside a wrap, for the exact amount |
| Wrapper | `asset()`, `convertToAssets(uint256)`, `deposit(uint256,address)`, `redeem(uint256,address,address)` | Rate for display; checking what a wrapper wraps; wrapping and unwrapping (§9.6) |
| Multiplier (plain) | `multiplier()`, `getCurrentMultiplier()`, `newMultiplier()` | Corporate-action detection |
| Pause | `isPaused()` on both forms | Pre-checks |
| Sanctions | `sanctionsList()` → `isSanctioned(address)` | Pre-checks for sender and recipient |

### 5.3 What can stop a transfer

A wrapped xStock checks, on every transfer:

1. its own pause;
2. whether the **sender** is on the issuer's sanctions list;
3. whether the **recipient** is on the list;
4. the balance.

Any failure reverts the whole payment, so nothing is lost. The receiving address is never consulted. Pouch checks the same things before the user signs, to explain the problem in words. The issuer can also pause, block or change a token at any time; Pouch can't prevent that and says so (product §10.4).

### 5.4 No approvals

Pouch never asks for a token approval. When stock is sold, the pool calls the account back and the account pays it directly, up to the signed maximum (§9.4). Wrapping is the one thing that needs an approval: the account gives the wrapper one for exactly the signed amount and sets it back to zero in the same step, whether or not the wrapper used all of it. No approval outlives a transaction.

### 5.5 Multipliers and corporate actions

- The issuer changes a multiplier for dividends (reinvested after tax), splits and similar events. Each change has an **activation time**, published by the API (`/multiplier?network=XLayer`) and readable onchain.
- **Shares** = plain balance, or wrapped balance × rate ÷ 1e18, rounded down.
- The issuer advises stopping conversions from about **15 minutes before to 15 minutes after** an activation. Pouch does (state PAUSED, §7.4): the wallet and the relayer both read `newMultiplierActivationTime()` from the plain token before every trade (`blockedNow` in `packages/shared/src/checks.ts`).
- The Chainlink feeds price the **wrapped** token, so the rate is already inside the price (R5).
- Observed on AAPLx: six quarterly dividends have moved the multiplier from 1.0000 to 1.0038.

### 5.6 Digital dollars

| | USDG | USDC | USDT0 |
|---|---|---|---|
| Address | `0x4ae46a509f6b1d9056937ba4500cb143933d2dc8` | `0xb6ceceab302e2e4948951ee7843fc24e92933061` | `0x779ded0c9e1022225f8e0630b35a9b54be713736` |
| Decimals | **6** | **6** | **6** |
| In Pouch | Cash; pays the META, MSFT, NVDA, SPCX and SPY pools | Cash; pays the AAPL, QQQ and TSLA pools | Cash |

All three are shown together as **Cash (USD)** at $1.00. Their issuers can block addresses and pause; a blocked transfer reverts. Pouch watches their Chainlink feeds and stops converting into one that is more than 1% from $1.00, or whose price is older than 26 hours (product §10.6). The wallet checks this before signing and the relayer before delivering. Spending such a dollar, or exchanging it for something else, still works.

Which dollar a stock sells for depends on its pool. A business therefore gets USDC or USDG, and requests state which dollars they accept (§12.4).

### 5.7 The token list

The list decides what Pouch shows and what the relayer will deliver. It is part of the reviewed code (`packages/shared/src/addresses.ts`).

| List | Source | Checks before a token is added |
|---|---|---|
| **Supported stocks** | The issuer's list, `api.xstocks.fi` | Plain and wrapped addresses match the issuer's list; the wrapper's `asset()` is the plain token; both have 18 decimals; symbol and name match |
| **Convertible stocks** | Supported stocks with a real pool | `getPool` on the Uniswap v3 factory returns the pool; it pairs the wrapped token with USDG, USDC or USDT0; at least $50,000 on its dollar side; its price is within 1% of the reference |
| **Chainlink feed** | Chainlink's feed list for X Layer | The feed's description names the wrapped token; 8 decimals; its answer is within 1% of the pool's price |
| **Cash** | Constant | n/a |
| **Other assets** (OKB, other stablecoins) | Curated by Pouch | Manual review. Send out only |

Everything else is **unrecognised**: hidden in the wallet, never priced and never sent (product §10.5). The issuer lists 1,555 stocks on X Layer; Pouch adds them as they pass these checks.

### 5.8 The post-quantum verifiers

| | ML-DSA-65 (FIPS 204) | SLH-DSA-SHA2-128s (FIPS 205) |
|---|---|---|
| Address | `0x786c617965720000000000000000000000000100` | `0x786c617965720000000000000000000000000101` |
| Input | public key ‖ signature ‖ message | public key ‖ message ‖ signature |
| Public key / signature | 1,952 / 3,309 bytes | 32 / 7,856 bytes |
| Output | 32 bytes equal to 1 when valid | the same |
| Used for | The everyday key | The recovery key |

The two inputs are ordered differently. On a chain without these verifiers a call to the same address succeeds and returns nothing, so **only an answer of exactly 32 bytes equal to 1 counts**. Two different schemes are used on purpose: ML-DSA rests on lattices, SLH-DSA only on hashing, so a break of one doesn't open the account through the other.

---

## 6. Hard rules

These rules protect users' money. Each is a **MUST**. Every pull request that touches amounts, prices, addresses, signing or contracts is reviewed against this list, and §17 names the test that enforces each rule.

### 6.1 Units and decimals

| Quantity | Unit in code | Decimals | Example: one whole unit |
|---|---|---|---|
| Stock amount (plain or wrapped) | raw token units | **18** | `1_000000000000000000` |
| Digital dollar amount | raw units | **6** | `1_000_000` = $1.00 |
| Chainlink price | USD per **wrapped token** (not per share) | **8** | `250_00000000` = $250.00 |
| Issuer's price | USD per **share** | 8 after parsing | `250_00000000` |
| Sequencer feed answer | 0 = up, 1 = down | 0 | n/a |
| Rate (`convertToAssets(1e18)`) | shares per wrapped token, WAD | **18** | `1e18` = 1.0 |
| Shares (display amount) | raw × rate ÷ 1e18 | **18** | `1e18` = 1 share |
| OKB | wei | 18 | `1e18` |
| Basis points | integer | n/a | `150` = 1.50% |
| Pool fee | millionths | n/a | `500` = 0.05% |
| `sqrtPriceX96` | Q64.96 fixed point | n/a | see §8.4 |
| USD amounts offchain | integer **micro-dollars** (same scale as the dollars) | 6 | `1_000_000` = $1.00 |
| Timestamps in contracts | unix **seconds** (`block.timestamp`) | n/a | |
| Timestamps offchain | unix **milliseconds** or ISO-8601 UTC | n/a | |

**R1. Integers only.** Every amount, price and multiplier is an integer (`uint256` in Solidity, `bigint` in TypeScript, and in the database a **decimal string in a TEXT column**, because SQLite/D1 integers are only 64-bit and its REAL type is floating point). JavaScript `number` and floating point MUST NOT touch an amount. JSON carries amounts as **decimal strings** of raw units. The issuer's price arrives as a JSON number and MUST be read from the text of the response, not through `JSON.parse`.

**R2. Every field names its unit.** API fields, variables and database columns end with their unit: `rawAmount`, `sharesAmount`, `usdcRaw`, `usdMicros`, `priceE8`, `multiplierWad`, `bandBps`. A field called just `amount` is a bug, except inside the signed structs, where the token next to it gives the unit. (`usdcRaw` means raw units of any of the three dollars.)

**R3. Read decimals, never assume them.** Whenever the token list changes, read `decimals()` for every token and refuse it if a stock is not 18 or a dollar is not 6.

**R4. Shares are for display only.** Settle, sign, store and compare in **raw** units. Convert to shares only at the edge (UI, receipts). Never round-trip shares → raw → shares for an amount that will be signed. A request written in shares is converted to raw **once**, when the request is created, and stored raw (product §4.2.6).

**R5. The rate is already inside the Chainlink price.** `value = raw × priceE8`. Never multiply a wrapped-token price by the rate again. The issuer's price is per **share**, so it MUST be multiplied by the rate once to compare it with a pool or a feed.

### 6.2 Arithmetic

With `b` = raw stock (1e18), `p` = price per wrapped token (1e8), `m` = rate (1e18), `u` = dollars (1e6):

| Quantity | Formula (integer) | Rounding |
|---|---|---|
| Value of a holding in dollar units | `u = b × p / 1e20` | down |
| Raw tokens needed to raise `u` at price `p` | `b = ceil(u × 1e20 / p)` | **up** |
| Shares (display) | `s = b × m / 1e18` | down |
| Raw from shares (request creation only) | `b = ceil(s × 1e18 / m)` | up |
| Wrapped-token price from a share price | `p = shareE8 × m / 1e18` | down |
| Execution price of a fill (USD per token, 1e8) | `px = dollarsOut × 1e20 / rawIn` (sell) or `dollarsIn × 1e20 / rawOut` (buy) | down for sells, up for buys |
| Pouch fee (L3) | `fee = ceil(base × feeBps / 10_000)`, `feeBps = 50` (§9.5) | **up** (by at most 1 unit of the fee token) |
| Price gap | `abs(pool − ref) × 10_000 <= ref × gapBps` | n/a |
| Signed maximum for a sale | `maxSold = ceil(neededRaw × (10_000 + toleranceBps) / 10_000)`, from the **reference** price, never the pool's | up, and never above the balance |

Worked check: 1 AAPLx (`b = 1e18`) at $250 (`p = 250e8`): `u = 1e18 × 250e8 / 1e20 = 250e6` = $250.00. ✔

**R6. Round against the user only by the smallest unit, and never against the recipient.** Amounts taken from the payer round up; amounts delivered to the recipient are exact; amounts shown as "you receive at least" round down. One exception isn't ours: a **plain** xStock may deliver one smallest unit less than was sent, because the token rounds. Never test a plain amount for exact equality.

**R7. Multiply before dividing; check overflow.** Solidity 0.8 checks overflow. In TypeScript, `bigint` cannot overflow but MUST be range-checked against `2^256 − 1` before encoding.

**R8. Per-payment value limits are a backstop against unit errors.** The wallet and the relayer refuse any payment above the user's limit (launch: product §10.3), so a wrong amount by a factor of a hundred is stopped before it is signed or delivered.

### 6.3 Addresses and tokens

**R9. Identify tokens only by address.** Never resolve a ticker to an address from user input or from onchain `symbol()`. The token list (§5.7) is the only map.

**R10. Store addresses lowercase, display them EIP-55 checksummed.** Validate every user-entered address with a checksum check when mixed-case; reject anything that is not exactly 20 bytes.

OKX Wallet can write the same X Layer address as `XKO` and the same 40 characters, in place of `0x` ([OKX's format](https://web3.okx.com/onchainos/dev-docs/xlayer/developer/build-on-xlayer/address-format)). Wherever a person types, pastes or scans an address, Pouch reads both:

- `XKO` counts in any mix of upper and lower case. The 40 characters keep their EIP-55 checksum, and it is checked in the same way. `XKO0x…` is refused, and so are 40 characters with neither prefix.
- `checkAddress` turns `XKO` into `0x` before anything else sees it. Storage, links Pouch makes, signing, the API and the contract hold `0x` alone, and the app shows `0x` alone.
- The two styles are one address. `canReceive` refuses a token written as `XKO` too, and `findLookalike` never calls an address a look-alike of itself.

**R11. Never send to an address Pouch knows is a token, a pool, the factory, the zero address, the account itself or a known contract that can't hold funds.** For the payment and for the fee, the account refuses the zero address, itself and the token's own contract; the wallet and the relayer refuse the rest (`canReceive` in `packages/shared`, §12.5).

**R12. Chain ID 196 is checked everywhere.** It is part of every signature. QR codes (`@196`) and quotes carry it; anything else is refused with "This is for another network."

### 6.4 Prices and time

**R13. Never settle a conversion against a frozen, stale, paused or non-positive price.** Before signing, the wallet MUST have a positive reference price that is recent enough for the market state, a working sequencer, a pool price read from the chain, and a gap between the two inside the band (§7).

**R14. Contracts measure time with `block.timestamp` (seconds), never block numbers.** Block times change with upgrades.

**R15. Never decide the market is open from feed freshness alone.** Use the session calendar, the issuer's own open/closed flag **and** freshness (§7.4).

**R16. Every signed instruction expires.** The account enforces its `deadline`. The wallet signs at most 10 minutes ahead, and refreshes a price older than 30 seconds before it asks for a signature.

### 6.5 Signing and transactions

**R17. Only the user's post-quantum signature moves funds.** No Pouch key can move user funds, and no ECDSA key has any authority over an account.

**R18. What you see is what you sign.** The wallet builds every preview from the exact instruction it is about to sign (§10.8). A preview built from server-supplied text is a bug.

**R19. No approvals.** The account never leaves an allowance behind. If an instruction needs one (wrapping), it is exact and used up in the same transaction.

**R20. Exactly once.** Every payment carries a `paymentId`, which an account accepts once, whichever way it is paid, and a nonce. A retry reuses the same `paymentId`; the client checks `paid(paymentId)` before allowing one (§11.5). Offchain, a request counts as paid only when the event's `paymentId`, recipient, token and amount all match (§15.4).

**R21. Simulate before sending, enforce always.** The relayer runs every payment against the latest block, signature check included, before it spends any OKB. The account makes the same checks again when it runs.

**R22. Simulation is not proof.** A successful simulation or a transaction hash never marks anything paid. Only the account itself does: its own `Paid` event in a confirmed receipt, or, when someone else's delivery came first, its own `paid(paymentId)`.

### 6.6 Keys, secrets and data

**R23. No hot key can touch user funds.** The relayer's key holds a little OKB and can only deliver what users signed. The fee wallet's key is never on a server.

**R24. API keys stay server-side.** The browser never sees a provider key. The public RPC and public contract reads need none.

**R25. No personal data in external requests.** Wallet addresses are sent to third parties only where needed (address screening, RPC); names, emails and IPs never are.

---

## 7. Prices, oracles and market state

### 7.1 Reference prices

Pouch uses two independent sources, plus the pool itself.

| | Chainlink feed | Issuer's price |
|---|---|---|
| What it is | USD per whole **wrapped** token, 8 decimals (`wAAPLx-USD (Calculated)`), so the rate is already included | USD per **share**, from the xStocks API |
| Covers | AAPL, CRCL, GOOGL, INTC, MSTR, NVDA, QQQ, SPCX, SPY, TSLA | Every xStock |
| Updates | On a 0.05% move, or every 24 hours. Seen moving about every 100 seconds during US trading | On request |
| Read from | The chain, by the wallet and the API | The API only (no CORS), so the wallet gets it through Pouch |
| Outside US sessions | Weeknights: still updated. On the 1 January holiday: no new answer after 20:00 ET the evening before, and the last one stays. ⚠ Weekends not yet seen (T1) | Weeknights: given. On the 1 January holiday: **no price at all**. ⚠ Weekends not yet seen (T1) |

**META and MSFT have no Chainlink feed**, so the issuer's price is their only reference and they stay Tier 2.

Interface: `AggregatorV3Interface`: `latestRoundData()`, `getRoundData(uint80)`, `decimals()`, `description()`. Addresses are in Appendix A.3.

**Reading a feed:** `answer > 0`; `updatedAt` no older than 26 hours when LIVE and 4 days when CLOSED; and **continuity**: a new answer more than 10% from both the previous round and the pool's 30-minute average marks the stock PAUSED until a person looks at it.

**History.** `roundId = (phaseId << 64) | aggregatorRoundId`. Round IDs are not contiguous across phases. To backfill, walk `getRoundData` backwards in the current phase until it reverts, then step to the previous phase.

### 7.2 Sequencer uptime feed

Address `0x45c2b8C204568A03Dc7A2E32B71D67Fe97F908A9`, 0 decimals. `answer == 0` means the sequencer is up, `1` means down; `startedAt` is when the status last changed. Conversions wait until it has been up for an hour. Transfers with no conversion skip the check.

### 7.3 Issuer signals

| Signal | Where | Meaning for Pouch |
|---|---|---|
| `isPaused()` on the wrapped or plain token | Chain | Transfers are stopped: PAUSED, nothing moves |
| `trading.isTradingHalted` | xStocks API | The issuer has halted the stock: PAUSED for conversions |
| `trading.currentPeriod`, `nextChangeAt`, `tradingHoursMode` | xStocks API | Whether the issuer's market is open (24 hours a day, 5 days a week) and when that changes |
| Next multiplier and its activation time | API and chain | PAUSED for conversions from 15 minutes before to 15 minutes after |

### 7.4 Market state algorithm

The state is computed per stock on demand (`packages/shared/src/market.ts`), and cached for at most 10 seconds.

```text
state(token):
  if token not on the list                               -> HIDDEN
  if isPaused (wrapped or plain)                         -> PAUSED (no transfers, no conversions)
  if no reference price or maxSafeSizeUsd(token) < $50   -> UNPRICED (transfers only)
  if the issuer halted trading                           -> PAUSED (conversions)
  if a multiplier activates within 15 min, or did so
       in the last 15 min                                -> PAUSED (conversions)
  if sequencer down or within grace period               -> PAUSED (conversions, all stocks)
  if continuity check failed                             -> PAUSED (conversions)
  if calendar says session open and
       now - updatedAt <= LIVE_MAX_AGE (default 26 h)    -> LIVE
  else                                                   -> CLOSED
```

- **Session calendar:** NYSE holiday and early-close calendar (maintained in code, reviewed yearly), plus the 24/5 session boundaries (Sunday 20:00 ET to Friday 20:00 ET).
- **Why freshness alone isn't enough:** the heartbeat is 24 hours, so a feed can be legitimately unchanged for hours while sessions are open. Conversely, a fresh timestamp does not prove the market is open.
- **Where it is enforced:** the wallet refuses to sign, and the API refuses to quote. The account itself doesn't know the market state; it enforces the maximum that was signed.

### 7.5 Pool price, average and depth

- **Spot:** `slot0().sqrtPriceX96` of the stock's pool (§8.4 for the maths).
- **30-minute average:** `pool.observe([1800, 0])` → mean tick = `(tickCumulative[1] − tickCumulative[0]) / 1800`, then the price from the tick. The pool must have stored enough observations (`observationCardinality`). All eight pools store at least 1,800 and answer a 30-minute `observe` (checked 30 December 2026). At one block a second and one observation per traded block, 1,800 covers 30 minutes even if every block trades.
- **Depth:** for each pool, the largest USD trade with price impact ≤ 1% (`maxSafeSizeUsd`), worked out from the pool's liquidity and refreshed every five minutes.
- **Gap:** `gapBps = |spot − ref| × 10_000 / ref`, shown in previews and compared with the band.

### 7.6 Price engine output

Per stock, computed on demand, cached for up to 10 seconds, and served to the quote service and the wallet:

```json
{
  "token": "0x943bf64d566c32a2bcd41ac92fb63c111cc9de8f",
  "state": "LIVE",
  "refPriceE8": "25012000000",
  "refSource": "chainlink",
  "refUpdatedAt": 1798645200,
  "spotE8": "24998000000",
  "twapE8": "25003000000",
  "gapBps": 6,
  "maxSafeSizeUsdMicros": "1000000000",
  "multiplierWad": "1003802300000000000",
  "pendingMultiplier": null,
  "tier": 1,
  "computedAt": 1798645201234
}
```

---

## 8. Liquidity and swap execution

### 8.1 Where the liquidity is

The xStocks pools with real depth on X Layer are **Uniswap v3 pools with a 0.05% fee**, each pairing a **wrapped** xStock with USDC or USDG. There are no stock-to-stock pools. Checked onchain on 30 December 2026:

| Pool | Address | Dollars in the pool |
|---|---|---|
| SPY / USDG | `0x07c40850d14064d20eb0afdef9574675392f2c11` | $1.19M |
| QQQ / USDC | `0x2bd90724ffc80ba22ec7af8cfd2b4b51ff395b04` | $860K |
| TSLA / USDC | `0x6a58944eed3d2074e137eb4e94b302fe4af247a6` | $738K |
| SPCX / USDG | `0x535aabfaf9a6fbc1a04317b98885706dc6bf1650` | $634K |
| NVDA / USDG | `0x2a2b11730c2b6d99a58034a869dd810d7300a7b2` | $389K |
| MSFT / USDG | `0x66187278490a70a8ac26a6e159eb045f82dbfb57` | $170K |
| META / USDG | `0xfad9e3c7550768fd4f34bc9cefd365cc193c0fb0` | $127K |
| AAPL / USDC | `0xfdd9f2a36645ab7a65e04b32cc23a4184728b47c` | $92K |

- Either side can be `token0`, depending on the addresses, so every calculation checks the order.
- **Between the dollars:** USDG/USDC `0xbb9a35f790ea6ea9763b99e885f33bcf95860d40` and USDC/USDT0 `0xeeeb3c1f61dc3070c675c2670a3f2188a060012d`, both with a 0.01% fee and over $1M.
- CRCL, GOOGL, INTC and MSTR have feeds but no pool worth using.
- The pool per stock is part of the reviewed token list. A new thin pool can't be swapped in silently.

### 8.2 Contracts

| Contract | Address | Use |
|---|---|---|
| Uniswap v3 factory | `0x4B2ab38DBF28D31D467aA8993f6c2585981D6804` | `getPool` when a stock is added |
| Pools | §8.1 | Called directly by the account |

Pouch uses no swap router and no aggregator, so no third contract ever has a claim on the user's tokens.

### 8.3 How the account swaps

The account calls the pool's `swap` with a **negative amount**, which means "exact output": give me exactly this many dollars and take what stock you need. The pool sends the dollars, then calls the account's `uniswapV3SwapCallback` to be paid. The account pays only the pool it is dealing with, only once, and never more than `maxSold` (§9.4).

A conversion (§9.6) can also use a **positive amount**, "exact input": sell exactly this much, for at least that. It is how a whole holding is sold or swapped without leaving dust.

### 8.4 Pool interface and price maths

- `slot0()` returns seven fields; the first two are `sqrtPriceX96` and `tick`.
- `observe(uint32[] secondsAgos) returns (int56[] tickCumulatives, uint160[] …)`.
- `swap(address recipient, bool zeroForOne, int256 amountSpecified, uint160 sqrtPriceLimitX96, bytes data)`.

USD price of one wrapped token, with 8 decimals, from an 18-decimal stock and a 6-decimal dollar:

```text
P = (sqrtPriceX96 / 2^96)^2                          // token1 raw units per token0 raw unit
dollar is token0:  priceE8 = 1e20 × 2^192 / sqrtPriceX96^2
stock is token0:   priceE8 = 1e20 × sqrtPriceX96^2 / 2^192
```

Both are done with `bigint`, never with floating point (`apps/web/src/lib/chain.ts`).

### 8.5 Why quotes can differ from execution

A quote and its delivery are a few seconds apart, and other trades happen in between. Three things keep that from costing the user:

1. **The payout is exact.** The recipient gets the signed amount or the whole transaction is undone.
2. **The most that can be sold is signed**, and it is worked out from the **reference** price plus 1%, not from the pool's quote. Pushing the pool's price can't raise it.
3. **The wallet doesn't sign at all** when the pool is too far from the reference: 2% while LIVE. In normal trading the two are within 0.1%.

The 1% covers the pool's 0.05% fee, its depth and movement while the user confirms. The band and tolerance for CLOSED markets are in §11.6.

### 8.6 Quoting

Reads only, against the latest block: the reference price, the rate, `slot0`, and the pool's liquidity for the price impact. The expected amount shown to the user is calculated from the pool's price; the relayer's simulation then runs the real swap before anything is sent.

### 8.7 Other routes

**Decision: no aggregator.** An aggregator's route is code written by someone else that the account would have to call blindly. The account's rule "one known pool, one signed maximum" is what limits a hostile pool to that maximum. If liquidity moves to another venue, the token list changes; if it moves to another kind of pool, it needs a new account version (§9.6).

### 8.8 Routing rules

| Action | Steps | Instruction | State |
|---|---|---|---|
| Send / Pay, same asset | none | `pay` | Built |
| Send / Pay, recipient wants cash | stock → dollar | `sellAndPay` | Built |
| Sell | stock → dollar, kept | `sellAndPay` to the account itself | Built |
| Buy | dollar → stock, kept | `sellAndPay` with the two sides swapped | Works in the contract (tested against the real pools); not in the app yet |
| Pay a stock by spending cash | dollar → stock | `sellAndPay` with the two sides swapped | Same |
| Swap; pay a stock by spending another | stock → dollar (→ other dollar) → stock | `convertAndPay` | In the contract, tested against the real pools; not in the app yet |
| Pay from several sources | several of the above | `convertAndPay` | Same |
| Spend a plain xStock | wrap → dollar | `convertAndPay` | Same |

---

## 9. Smart contracts: the quantum-safe account

### 9.1 Contracts Pouch deploys

| Contract | Purpose | Upgradeable |
|---|---|---|
| `QuantumAccountFactory` | Creates accounts at addresses fixed by their keys; creates and pays in one transaction | **No.** No owner |
| `QuantumAccount` | The code every account runs | **No.** No owner, admin, pause or upgrade path |
| Each user's account | A small clone (ERC-1167) that runs `QuantumAccount`'s code with its own storage | **No** |

The factory is deployed once, with CREATE2 and a zero salt, so its address depends only on its code: it is known before deployment and doesn't depend on who deploys it. **Any change to the contract code changes the factory's address and every account address**, so the code must be final before the first real user.

### 9.2 Design principles

1. **One account per user.** Pouch has no shared contract holding or routing money, so there is no pooled balance to attack and no approval to steal.
2. **The signature covers everything:** the tokens, the recipient, the exact amount, the fee and who gets it, the most stock that may be sold, the pool, the payment ID, the nonce and the expiry. Whoever delivers it can change nothing.
3. **Nothing outside the account is trusted**, the pool included. Results are checked by balance, not by what another contract reports.
4. **Fail closed.** If a verifier is missing, wrong or silent, nothing moves.
5. **One instruction at a time.** While one runs, no other can start (a lock in transient storage). Without it, a dishonest pool could keep the stock it was paid, run the owner's next signed sale, and pass that sale's cash off as its own payment.
6. **Two key types on different mathematics** (§5.8), and a delay that gives the owner time to stop a stolen recovery key.
7. **Only hashes of public keys are stored.** A public key is revealed when it is first used.

### 9.3 Storage and signatures

```solidity
bytes32 public signerHash;          // keccak256 of the ML-DSA-65 public key that can spend
bytes32 public recoveryHash;        // keccak256 of the SLH-DSA public key; zero means no recovery
uint256 public nonce;
uint256 public recoveryNonce;
bytes32 public pendingSignerHash;
uint256 public recoveryReadyAt;     // zero means none is pending
mapping(bytes32 paymentId => bool) public paid;
```

Every instruction is EIP-712 typed data with the domain `{ name: "QuantumAccount", version: "1", chainId: 196, verifyingContract: <the account> }`, so a signature works for one account on one chain. The 32-byte digest is the message the verifier checks. For each instruction the account checks, in this order: the deadline, the nonce, that the public key's hash is the stored one, and the signature. It then raises the nonce before doing anything else.

### 9.4 Interface

```solidity
struct Payment {
    address token;      // the ERC-20 to send, or zero for OKB
    address to;
    uint256 amount;     // exactly what `to` is sent
    uint256 fee;        // on top, in the same token
    address feeTo;
    bytes32 paymentId;  // used once per account
    uint256 nonce;
    uint256 deadline;
}

struct Sale {
    address stock;      // the token to sell
    uint256 maxSold;    // the most of it that may leave: the price protection
    address pool;       // signed, not trusted
    address cash;       // what the pool pays, and what `to` and `feeTo` receive
    address to;         // the account itself means "keep it"
    uint256 amount;     // exactly what `to` gets
    uint256 fee;        // also raised by the sale, in `cash`
    address feeTo;
    bytes32 paymentId;
    uint256 nonce;
    uint256 deadline;
}

enum Action { Sell, Buy, Wrap, Unwrap }

struct Step {
    Action action;
    address pool;       // for Sell and Buy; signed, not trusted
    address tokenIn;    // what the account gives
    address tokenOut;   // what the account gets
    uint256 amountIn;   // Sell, Wrap, Unwrap: exactly this. Buy: at most this. Zero: all this instruction has raised
    uint256 amountOut;  // Buy: exactly this. The others: at least this
}

struct Conversion {
    Step[] steps;       // carried out in order
    address token;      // what `to` receives
    address to;         // the account itself means "keep it"
    uint256 amount;     // exactly what `to` gets; if kept, the least the account must gain
    address feeToken;   // `token`, or for a swap the dollar in the middle
    uint256 fee;        // once for the whole instruction
    address feeTo;
    bytes32 paymentId;
    uint256 nonce;
    uint256 deadline;
}

// QuantumAccount
function pay(Payment p, bytes publicKey, bytes signature) external;
function sellAndPay(Sale s, bytes publicKey, bytes signature) external;
function convertAndPay(Conversion c, bytes publicKey, bytes signature) external;
function setKeys(bytes32 newSignerHash, bytes32 newRecoveryHash, uint256 nonce, uint256 deadline, bytes publicKey, bytes signature) external;
function cancelRecovery(uint256 nonce, uint256 deadline, bytes publicKey, bytes signature) external;
function startRecovery(bytes32 newSignerHash, uint256 recoveryNonce, uint256 deadline, bytes publicKey, bytes signature) external;
function finishRecovery() external;

// QuantumAccountFactory
function createAccount(bytes32 signerHash, bytes32 recoveryHash) returns (address);
function createAndPay(bytes32 signerHash, bytes32 recoveryHash, Payment p, bytes publicKey, bytes signature) returns (address);
function createAndSell(bytes32 signerHash, bytes32 recoveryHash, Sale s, bytes publicKey, bytes signature) returns (address);
function createAndConvert(bytes32 signerHash, bytes32 recoveryHash, Conversion c, bytes publicKey, bytes signature) returns (address);
function accountAddress(bytes32 signerHash, bytes32 recoveryHash) view returns (address);
```

Events: `Paid(paymentId, token, to, amount, fee, feeTo, nonce)`, once per instruction; `Sold(paymentId, stock, pool, sold)` for `sellAndPay`; `Converted(paymentId, tokenIn, via, tokenOut, amountIn, amountOut)` for each step of `convertAndPay`, where `via` is the pool or wrapper; `FeePaid(paymentId, token, to, amount)` when the fee is in another token than the payment, in which case `Paid` shows a fee of zero. When a conversion is kept, `Paid` shows the signed minimum; the last `Converted` shows what arrived. Also `KeysSet`, `RecoveryStarted`, `RecoveryCancelled`, `AccountCreated`. Anyone may call these functions; only the signature gives them effect.

**`sellAndPay` step by step**

```text
 1. check deadline, nonce, key and signature; raise the nonce
 2. amount and maxSold above zero; stock != cash; `to` and `feeTo` are usable addresses
 3. mark paymentId as paid                               -> AlreadyPaid
 4. note the account's stock and cash balances
 5. remember pool, stock and maxSold for this transaction (transient storage)
 6. pool.swap(exact output = amount + fee)
      callback: only that pool, only once                -> UnexpectedCallback
                asks for more than maxSold               -> TooMuchStock
                pay the pool in stock
 7. cash balance grew by at least amount + fee           -> TooLittleCash
 8. emit Sold and Paid; send `amount` to `to` and `fee` to `feeTo`
```

Whatever the pool does, it can take at most `maxSold`, once, and the whole transaction is undone unless the promised cash arrived. Cash the account already held never pays for a sale.

**What the balance check can't tell.** It sees that the cash arrived, not who sent it. A dishonest pool that also held someone else's signed, undelivered payment to this account could deliver that payment in the middle of the trade and count it as its own. The loss is still capped at the signed maximum, and Uniswap's own pools can't do this. So the wallet offers only the pools on the reviewed list (§8.1) and never takes a pool address from a server or a link.

**Buying** is the same instruction with the sides swapped: `stock` is the dollar being spent, `cash` is the wrapped stock being bought, `to` is the account itself, and the fee is taken in the stock bought.

### 9.5 The Pouch fee (L3)

The fee is 0.5% (`feeBps = 50`) on every outgoing transaction. Receiving is free. For sends and payments it is **added on top**, so a request for $200 delivers exactly $200 and costs the payer $201.

| Action | Fee token | What the fee is computed on |
|---|---|---|
| Send / pay in cash | The dollar sent | Dollars delivered |
| Send / pay a stock as is | That stock | Stock delivered |
| Pay cash by selling stock | The dollar the pool pays | Dollars delivered |
| Sell (keep the cash) | The dollar the pool pays | Dollars kept |
| Buy, or pay a stock by spending cash | The stock bought | Stock delivered |
| Swap (stock → stock) | The dollar in the middle | That dollar amount, charged once |
| Pay from several sources | The token delivered | What is delivered, charged once |
| Wrap or unwrap, nothing else | None | Nothing leaves the account |

- `fee = ceil(base × 50 / 10_000)`: rounded up, by at most one raw unit.
- **The contract doesn't set the fee; the user signs it.** The relayer refuses to deliver a payment whose fee is below 0.5% or goes to another address. Someone who delivers their own payment another way pays no fee, which is their right.
- **Minimum send:** $0.01 equivalent; minimum conversion: $1.00. The wallet holds both.

### 9.6 Wrapping, swaps and several sources: `convertAndPay`

**Decided 30 December 2026 (plan 1.6.1).** One signed instruction holds a short list of **typed** steps and ends in one payment. There is no open-ended "call anything" step: a user could not be shown honestly what such a step does.

| Step | What it does | What bounds it |
|---|---|---|
| **Sell** | Sells exactly `amountIn` in a pool, for at least `amountOut` | The pool's callback can collect `amountIn`, once |
| **Buy** | Buys exactly `amountOut` in a pool, for at most `amountIn` | The same |
| **Wrap** | Turns a plain xStock into its wrapped form | An approval for exactly `amountIn`, set back to zero in the same step |
| **Unwrap** | Turns a wrapped xStock into its plain form | It only burns the wrapper's own token |

The payment at the end is the transfer. There is exactly one, with one fee, one payment ID, one nonce and one deadline.

```text
 1. check deadline, nonce, key and signature; raise the nonce; take the lock
 2. amount above zero; `to` and `feeTo` are usable addresses; mark paymentId as paid
 3. note what the account holds of each token a step will spend "all raised" of
 4. for each step: amountOut above zero; run it
      the account's tokenOut grew by at least amountOut  -> TooLittleCash
      emit Converted
 5. if the account keeps the result: `token` grew by at least `amount`, after the fee -> TooLittleCash
 6. emit Paid; send `amount` to `to` and `fee` to `feeTo`
```

**"All raised so far"** (`amountIn = 0`) is what lets steps follow each other without leaving money in between: the second step of a swap sells whatever the first one brought in, less the fee if the fee is in that token. It never includes what the account held before the instruction, so a swap can't sweep up someone's cash.

**How the wallet uses it**

| Action | Steps |
|---|---|
| Swap a whole holding | Sell stock → dollar; sell all of it → the other stock; keep |
| Pay someone an exact amount of another stock | Buy the dollars from the stock; buy the exact amount of the other stock; pay |
| The two stocks use different dollars | One more step in the USDG/USDC pool |
| $30 of cash, the rest from two stocks | Buy the missing dollars from each stock; pay the total |
| Spend a plain xStock | Wrap; then any of the above |

**Rules for the wallet.** Every step's `amountOut` is a real minimum worked out from a reference price, also in the middle of a route: a payment to someone else may be covered by cash the account already holds, so the contract can't tell that a step in the middle sold too cheaply. In an exact payment, dollars bought for a later step and not needed stay in the account as cash, so the margin on them is kept small.

**Several sources and gas.** The contract sets no limit on the number of steps; each extra step adds roughly 75,000 to 160,000 gas and 192 bytes. The relayer's cap of 1,500,000 gas is the practical limit, and leaves plenty of room (§9.8).

**Left before launch:** the review is done (`contracts/REVIEW.md`); next, the code is frozen (plan Phase 1.9).

Left out on purpose: `isValidSignature` (ERC-1271). It would let an account sign for other apps, and with that sign approvals that drain it.

**If a later version is ever needed:** a new factory is deployed, the wallet creates the user's new address from the same keys, and the user signs one payment per asset to move. Old accounts keep working for as long as X Layer does.

### 9.7 The owner's two wallets

There is no admin key. The owner holds two ordinary wallets:

| Wallet | Holds | If it is stolen |
|---|---|---|
| **Fee wallet** (`FEE_TO`) | Pouch's fee income, in dollars and stocks. Its address is public; its key stays off every server | The fees in it are lost. Users are not affected. The address is changed in the Worker's settings |
| **Relayer wallet** (`RELAYER_PRIVATE_KEY`) | A little OKB, topped up as needed | The OKB in it is lost and payments pause until it is replaced. Users' money can't be touched |

Moving the fee wallet itself to a Pouch account, so that it is quantum-safe too, is possible and recommended once the contracts are live.

### 9.8 Gas

Measured on 30 December 2026 by running the compiled contracts with real signatures against X Layer mainnet's state (`npm run test:live`). These figures are the work inside the call; the transaction adds 21,000 gas and its calldata: 5.7 KB for a payment, 6.8 KB for the five-step one.

| Action | Gas inside the call |
|---|---|
| Pay from an existing account | 59,000 |
| Create the account and pay | 237,000 |
| Create the account, sell stock and pay | 300,000–311,000 |
| Create the account and buy stock | 336,000–339,000 |
| Wrap a plain xStock, from an existing account | 150,000 |
| Create the account, wrap a plain xStock, sell it and pay | 413,000 |
| Create the account and swap, two pools | 420,000 |
| Create the account and swap across two dollars, three pools | 576,000 |
| Create the account and pay from cash and three stocks, five steps | 601,000 |
| Start recovery (SLH-DSA) | 106,000 |

### 9.9 Errors and deployment

| Error | When |
|---|---|
| `Expired`, `WrongNonce(expected)`, `WrongKey`, `BadSignature` | The instruction can't be accepted |
| `AlreadyPaid(paymentId)` | This payment has been made |
| `InvalidRecipient`, `InvalidAmount`, `SameToken` | The instruction makes no sense |
| `TooMuchStock(asked, max)`, `TooLittleCash(received, needed)`, `UnexpectedCallback` | A pool or wrapper didn't keep to the signed terms. The names say stock and cash, but in a conversion they cover any token |
| `ReentrancyGuardReentrantCall` | Something tried to run a second instruction inside the first |
| `OkbTransferFailed` | An OKB recipient refused it |
| `NoRecoveryKey`, `NoPendingRecovery`, `RecoveryNotReady(readyAt)`, `InvalidKeyHash`, `AlreadyInitialized` | Keys and recovery |

Token errors (paused, blocked, not enough balance) come through unchanged; the wallet turns all of them into plain words (product §5.5).

**Deployment** is one transaction from any wallet (`contracts/script/Deploy.s.sol`), followed by verifying the source on OKLink. `npm run abi:export` writes the ABI and the expected addresses into `packages/shared`; the deployed address must equal the exported one.

---

## 10. Keys, addresses and signing

### 10.1 One kind of account

Every Pouch user has a `QuantumAccount`. Pouch never spends from another wallet: an ordinary key could still move the money, which would defeat the purpose. People bring what they hold elsewhere by **moving** it to their Pouch address, by connecting OKX Wallet once (§10.12) or by sending it.

| Key | Scheme | Where it lives | What it can do |
|---|---|---|---|
| **Everyday key** | ML-DSA-65 | On the device, sealed; rebuilt for one signature at a time | Pay, sell, replace the keys, cancel a recovery |
| **Recovery key** | SLH-DSA-SHA2-128s | Nowhere but the recovery code the user keeps | Start replacing the everyday key, with a 3-day delay |

### 10.2 How a user gets an account

1. The app makes 48 random bytes for the recovery key and works out its hash.
2. The everyday key comes from 32 secret bytes, in one of two ways:
   - **Passkey:** the WebAuthn **PRF** extension gives the same 32 bytes every time the passkey is used on this domain. They go through HKDF-SHA-256 with a fixed label before use. Nothing secret is stored. The recovery key's hash travels in the passkey's user ID, so a synced passkey alone finds the account on a new device.
   - **Password:** 32 random bytes, encrypted with AES-256-GCM under a key made from the password (PBKDF2-SHA-256, 600,000 rounds). The sealed form is kept in the browser.
3. The address is computed from the two hashes and the factory's address. It can receive money straight away; the first payment creates the contract.
4. The recovery code (24 groups of four characters) is shown once, with the address, to download or write down.

The key exists in memory only while it signs, and its seed is overwritten afterwards. **A password account's sealed key exists only in that browser**: clearing the browser's data without the recovery code loses the account, so the app MUST say so and offer the recovery file again.

An address MUST NOT be shown as somewhere to send money before the factory is live on mainnet, and an address made for an earlier contract version is never shown.

### 10.3 Where the code is

`apps/web/src/lib/vault.ts` (keys), `packages/shared/src/quantum.ts` (typed data, addresses and signing), `apps/web/src/lib/relay.ts` (preparing, sending and confirming).

### 10.4 Signing in to Pouch (session)

Most of the wallet needs no session: balances and payments come straight from X Layer. Settings that sync, requests, names and push do.

**Built on the server** (`apps/api/src/signIn.ts`); the wallet will ask only when something needs it.

- The server issues a single-use nonce (5 minutes). The account signs `SignIn(address account, bytes32 nonce, uint64 issuedAt)` with the everyday key.
- The server checks that the public key's hash and the recovery hash give the account's address (or, once the account exists, that the hash equals `signerHash()`), then checks the signature with a read-only call to X Layer's ML-DSA verifier.
- It issues an HTTP-only, `SameSite=Strict` session cookie (7-day rolling, revocable). The database keeps only the token's hash. A session **can never move funds**.

### 10.5 One confirmation

Every action is one signed instruction and one transaction, however many steps it has. There is nothing to approve first and no second transaction that could fail.

### 10.6 Network fees: Pouch pays (L8)

1. The wallet sends the signed instruction to `POST /v1/relay/pay`, `/v1/relay/sell` or `/v1/relay/convert`.
2. The relayer checks the token list, the fee and its recipient, then simulates the exact call, signature check included.
3. It sends the transaction from its own wallet and returns the hash. The first payment goes through the factory, which creates the account.

The relayer refuses what would fail, what costs more than 1,500,000 gas, and more than 10 payments a minute from one address. **If it is down or refuses, the money is safe and the signed instruction simply expires.** Anyone with a little OKB can deliver the same instruction; a self-serve way to do that is planned (plan Stage 13).

### 10.7 Attribution

The relayer can add a tag to a transaction's calldata for analytics if X Layer or the hackathon asks for one. The contracts ignore trailing calldata. Nothing depends on it.

### 10.8 What you see is what you sign

1. The instruction is fixed **before** the confirm sheet opens. The sheet shows its fields: recipient (checksummed start and end, and the Pouch name if it resolves to the same address), the exact amount and token, the fee, what will be sold, the most that can be sold, and the expiry.
2. The same object is hashed and signed when the user confirms. Nothing from a server is added in between.
3. If the action came from a request, the recipient, amount, token and payment ID must equal the **signed request** (§12.4). Any mismatch → refuse.

### 10.9 Signature firewall

The everyday key signs only these typed messages: `Payment`, `Sale`, `SetKeys`, `CancelRecovery`, `SignIn`, and Pouch's own `PaymentRequest`, `ReceivePreference` and `PouchName`. The wallet has no function that signs arbitrary data, and the account accepts nothing but its own instructions.

### 10.10 Recovery

| Step | Who | What happens |
|---|---|---|
| Start | Anyone holding the recovery code, from any device | The SLH-DSA key signs the hash of a new everyday key. The account records it and starts a **3-day** wait |
| Warn | Pouch | Notifies the owner and shows a banner, because it may be a thief |
| Cancel | The everyday key | Stops the recovery; `setKeys` replaces both keys at once if the code was stolen |
| Finish | Anyone, after 3 days | The new key takes over, and anything the old key signed but nobody delivered is void |

SLH-DSA signing is slow in a browser (about 8 seconds on a laptop), so the screen shows progress. If both the everyday key and the recovery code are lost, **nobody can open the account**; Pouch says so when the code is shown.

### 10.11 Passkeys and domains

- A passkey, and the secret it gives, is bound to **Pouch's exact host**. Changing the domain would lock out every passkey user, so `usepouch.xyz` must stay. Accounts made on `localhost` or a preview address belong to that address only.
- PRF needs a recent platform. ⚠ Support on current iPhones, Android phones and desktop browsers is tested on devices before launch (T4); where it is missing, the app offers a password.
- Embedded browsers inside other apps have limited passkey support: open Pouch in the real browser.

### 10.12 Bringing stocks from OKX Wallet

One page, `/bring`, connects OKX Wallet, moves the chosen xStocks to the person's own Pouch address, and forgets the wallet. It is the only place in Pouch that talks to another wallet.

**What it may ask OKX Wallet for:** the account's address, to switch to X Layer, and plain ERC-20 `transfer` calls. **Never** an approval, a permit, a message signature, a batch or a recovery phrase. The code has no function for any of them, and a test fails if one appears.

| Step | Rule |
|---|---|
| Find the wallet | EIP-6963 announcement with `rdns` `com.okex.wallet`, or `window.okxwallet`. No other wallet is offered: the address covers those |
| Which account | **On a computer**, the address comes from this browser's own account record. A computer never uses a link, and refuses one. **On a phone**, OKX Wallet's browser has no account record, so the link carries it: `/bring#to=<address>&until=<unix seconds>&n=<16 random bytes>`. If that browser does have an account, a link that names another one is refused |
| Check the link | 20 bytes with a valid checksum; not zero, a listed token, a pool or the factory (R12); not past its 15 minutes. Then the person types the four-digit code their own Pouch shows. It is made from the address, the expiry and the random number. Without the random number, anyone who knew the address and the second it was tapped could work the code out, and pick an account of their own that has the same one |
| One code, one destination | The stocks go to the destination the code was typed for, and nothing can change it while the page is open. If the link in the address bar changes, the page starts again and asks for the new code |
| Contract live | Nothing is offered until the factory is live (§10.2) |
| Network | `wallet_switchEthereumChain` to 196, or add it with Pouch's own RPC details. Checked again before every move |
| What it lists | Only the reviewed list, by address (R9), plain and wrapped. Read by Pouch from X Layer, never from the wallet |
| Fee | The fee for every move is worked out first and compared with the wallet's OKB. Too little: say how much is needed, move nothing |
| Each move | Simulated from Pouch's own node first. Then one `transfer(person's Pouch address, amount)`, no value attached, naming chain 196 so a wallet that has moved to another network refuses it. Amounts are the whole balance in raw units (R1) |
| Landed | Only a successful receipt, read by Pouch, whose `Transfer` event matches the token, the sender, the recipient and the amount (as R22). A hash from the wallet proves nothing |
| The wallet changes account or network | Stop, and read everything again |
| The person goes back or leaves | No further move is asked for. Going back also lets the wallet go |
| Afterwards | `wallet_revokePermissions` where supported; otherwise say where to remove Pouch in OKX Wallet. Nothing about the wallet is stored, and nothing is sent to Pouch's server |

**Kept apart from the keys.** `/bring` never imports the vault, the signing code or the session. A flaw in how it talks to a wallet can't reach the Pouch account's key. The build stops if the scripts of `/bring` or the public page hold any key code, and it first proves that the same check finds key code in Send.

**On a phone** the link is `https://web3.okx.com/download?deeplink=<okx://wallet/dapp/url?dappUrl=…>`, which opens OKX Wallet, or its download page. ⚠ That the fragment survives on both iPhone and Android is checked on real devices (T13).

**What the code does and doesn't stop.** Someone could send a link that names their own account. The page shows the whole destination, says to close it if someone sent it, and won't go on without the code. A thief who also talks the person into typing a code they supply still wins, as with any transfer: the code proves which Pouch the link came from, never whose it is. So the page asks "Is this your Pouch account?", warns against any link or code from someone else, and shows the whole address again while OKX Wallet asks. The screen with the code says to keep it private.

**What OKX can see.** The part of a link after `#` never reaches Pouch's server. But on a phone the whole link travels inside OKX's own (`deeplink=`), so OKX's server can see the address, the expiry and the random number when the phone opens that link in a browser. The address is public on X Layer as soon as the stocks arrive.

**Reviewed** on 2 January 2027, before the factory is live: [`apps/web/REVIEW.md`](../apps/web/REVIEW.md). Still to do on real phones: T13.

**Next: other wallets on a computer** (decided, not built; plan 9.5.7). Any extension wallet that announces itself through EIP-6963, under the same rules. No wallet company's script or server is added, and the Content-Security-Policy (§16.2) doesn't change.

---

## 11. Transaction lifecycle

### 11.1 Sequence

```mermaid
sequenceDiagram
  participant U as User (PWA)
  participant API as Pouch API and relayer
  participant X as X Layer
  participant IX as Indexer

  U->>X: read balances, rate, pool price, nonce
  U->>API: reference price, fee address
  U->>U: build the instruction, show it
  U->>U: user confirms with passkey or password; ML-DSA-65 signs
  U->>API: POST /v1/relay/pay or /sell {instruction, public key, signature}
  API->>X: simulate the exact call (eth_call)
  API->>X: send the transaction, paying OKB
  X->>X: check signature, sell if needed, pay, take fee
  API-->>U: transaction hash
  U->>X: wait for the receipt with its own Paid event
  X-->>IX: Paid log
  IX->>API: request paid, webhooks, push
```

### 11.2 Quote

- **Today** the wallet prepares the instruction itself, from the reference price (through the API) and the chain. Nothing is stored on a server.
- **With the quote service** (§12.2) the API returns the plan: sources, amounts, bounds and explanations. The wallet still builds and shows the instruction itself (R18).
- If a refreshed price moves a line by more than 0.5%, the line is highlighted and must be confirmed again (product §5.3).

### 11.3 Simulation

- The relayer calls the exact function with the exact arguments against the latest block. The account's own checks run, including the signature, so an invalid payment costs nothing.
- The reason for a refusal is decoded from the contract's error and turned into a code and a sentence (product §6.3).
- Before asking for a signature, the wallet also checks pauses, the sanctions list, balances and the sequencer, to explain problems early. The relayer runs the same code (`packages/shared/src/checks.ts`) before it sends, and refuses when the list can't be read.
- **Launch limit:** one payment or trade is worth at most $250 (product §10.3), checked by both. A stock nobody can price can still be sent as it is, and isn't measured.

### 11.4 Submission and confirmation

- The app shows **Paid** only when a confirmed receipt contains the account's own `Paid` event with this `paymentId`. That takes one to three seconds.
- Anyone may deliver a signed payment, so ours can fail because another delivery came first. Before saying that nothing moved, the app reads `paid(paymentId)` from the account.
- Once a transaction may have been sent, no message says that nothing moved. If the answer is lost, the relayer replies `UNCONFIRMED`, and the wallet tells the user to check Activity first.
- If there is no result within 60 seconds: show **Pending**, keep checking, and block any new payment with the same intent (§11.5).

### 11.5 Retries and exactly-once

- `paymentId` = 32 random bytes for ad-hoc payments; for a single-use request, `keccak256(abi.encode("pouch.request", requestId))`; for a reusable request, `keccak256(abi.encode("pouch.request", requestId, payer, nonce))`.
- It is fixed before the user confirms. Just before sending, the app stores the `paymentId`, nonce and deadline on the device (`apps/web/src/lib/pending.ts`), and removes them only when the account itself says what happened. On return it checks `paid(paymentId)` and says so in words.
- **A new try can't pay twice.** Pressing confirm again sends the same instruction, with the same `paymentId`. A newly prepared one has a new `paymentId` but the same nonce, so the account takes only one of the two. Before anything can be signed, the app reads every unsettled payment at one block. It stops if one was paid, if one is still open under another nonce, or if they can't be read.

### 11.6 After-hours flow differences

Identical, except: the reference price is the last one before the close, so the band is wider and the user must agree to it; the preview shows the gap; amounts are halved; the pool's price must also be close to its own 30-minute average; and only Tier 1 stocks qualify (product §8).

| | LIVE | CLOSED |
|---|---|---|
| Largest gap between pool and reference | 2% | 3%, or up to 10% after an explicit warning (product §8.3) |
| Signed maximum | Reference + 1% | Reference + the accepted gap + 0.5% |
| Pool against its 30-minute average | Not needed | 1% |

If the recipient accepts it, the quote also offers to send the stock itself (`pay`), worth the requested dollars at the last reference price, rounded up. **Selling while CLOSED stays off until the feeds have been watched over a weekend (T1).**

**Today (built, `waitsToTrade` in `apps/web/src/lib/relay.ts`):** on weekends and US market holidays the app buys, sells and swaps nothing, and pays only from dollars. On weekdays outside regular hours, a stock with a Chainlink feed trades under the LIVE column above once the user ticks the box; the screen says the market isn't open, without the exact gap yet. META and MSFT, which have no feed, trade only from 9:30 to 16:00 ET. At any hour, no issuer's price means no trade.

---

## 12. Offchain services

All services are TypeScript running in **one Cloudflare Worker** (routes for the API and relayer, a `scheduled` handler for cron) and the Durable Objects behind it (§12.1), sharing one D1 database. Nothing runs between requests (L9). §2.3 says which exist today.

### 12.1 Relayer and price engine

**Relayer (built):** §10.6. Its settings are `FEE_TO`, `RPC_URL` and `APP_ORIGIN`; its key is a Worker secret. Its wallet's OKB balance is watched (§18.4).

**Where the work runs (built).** The free plan gives a Worker 10 ms of computing per request, and a first payment after a quiet spell needs about twice that. So the Worker itself only answers what is light (is it open, a stock's price, refusals by country or rate) and hands the rest to a Durable Object, `Desk`. The timed jobs run in a second one, `Clock`, which nothing from the internet reaches. Both keep nothing, and both are in `apps/api/src/index.ts`. Cloudflare's documents give a Durable Object 30 seconds but don't say whether that holds on the free plan, so T11 stays open until it is measured there. Only the sender reads the relayer's key: payments are simulated without naming who delivers them, because the contracts don't look.

**One sender (built, T6).** X Layer takes a wallet's transactions in the order of their numbers. A single Durable Object (`apps/api/src/sender.ts`) sends every one, one at a time, so two payments that arrive together can't get the same number. It stores each signed transaction before sending it, and sends the same bytes again (every 5 seconds, then every minute) until X Layer has included it, so a lost one can't hold up the rest or be paid twice. If X Layer refuses, the number is free again; if no answer comes, the wallet is told `UNCONFIRMED`.

**Price engine:** today it passes on the issuer's share price (`GET /v1/relay/price/{ticker}`). The full version, run inside a price or quote request:

- **Inputs, in one batch:** the Chainlink feed, the sequencer feed, the wrapper's rate, pause state, the pool's `slot0` and `observe`, the issuer's price and halt flag, the session calendar.
- **Depth:** `maxSafeSizeUsd` will be computed by a five-minute cron (§12.11) and stored (`pool_depth`). A depth older than 15 minutes counts as missing.
- **Output:** the per-stock record in §7.6.
- **Liquidity tier:** Tier 1 if there is a Chainlink feed and `maxSafeSizeUsd ≥ $1,000`; Tier 2 if convertible below that or with the issuer's price only; Tier 3 otherwise.
- **Failure mode:** if the reads fail or time out, the stock is PAUSED for conversions. Stale data is never served as LIVE.

### 12.2 Quote service

1. **Resolve the delivery** (product §2.4): request → recipient's receive preference (signed) → cash. If the chosen stock fails pre-checks for the recipient (blocked, paused, Tier 3, pool too thin) → cash, with a flag in the preview.
2. **Plan sources** with the spend planner (§12.3).
3. **Compute bounds:** the exact amounts each step must raise and the signed maximum for each (§6.2, §11.6).
4. **Check** compliance (§12.5) and market state (§7.4).
5. **Return** a structured plan. The wallet builds the instruction from it, shows it and signs it.

### 12.3 Spend planner

```text
plan(amountUsd, user, delivery):
  remaining = amountUsd + fee
  sources = []
  if user.cashFirst and cash > 0 and delivery != same stock:
      use = min(cash, remaining); add cash source; remaining -= use
  candidates = stocks held, minus neverSpend, where state allows (LIVE, or CLOSED + Tier 1 + consent)
  order candidates by user.spendingOrder, else by maxSafeSizeUsd descending
  for s in candidates while remaining > 0:
      cap = min(s.maxSafeSizeUsd × (closed ? 0.5 : 1), tierLimit, value(s.balance))
      take = min(cap, remaining); add stock source; remaining -= take
  if remaining > 0: return INSUFFICIENT_SPENDABLE with the most that is possible
```

"Spendable now" on Home is the same function with an unlimited amount, so it never shows more than the planner can raise. The planner is built (`packages/shared/src/planner.ts`). Today a payment uses one stock the user picks, or everything they hold with cash first (`apps/web/src/lib/convert.ts`); the two will be joined with the quote service (§12.2).

### 12.4 Requests

Requests are typed data signed by the **recipient's** account, so neither a link editor nor Pouch's server can change who is paid or how much.

```ts
const domain = { name: "Pouch", version: "1", chainId: 196, verifyingContract: recipientAccount };

const types = {
  PaymentRequest: [
    { name: "salt",        type: "bytes32" },  // random
    { name: "recipient",   type: "address" },
    { name: "amountType",  type: "uint8"   },  // 0 fixed USD, 1 fixed raw stock, 2 open
    { name: "usdMicros",   type: "uint256" },  // when amountType = 0
    { name: "rawAmount",   type: "uint256" },  // when amountType = 1
    { name: "receiveTokens", type: "address[]" }, // the dollars accepted, or one stock; empty = "any"
    { name: "reference",   type: "bytes32" },  // keccak256 of the note, or zero
    { name: "expiry",      type: "uint64"  },  // unix seconds
    { name: "reusable",    type: "bool"    },
    { name: "acceptStockWhenClosed", type: "bool" },  // while CLOSED, also accept the payer's stock as is (product §8.3)
  ],
};
```

- **Verification** (payer's wallet and server): the public key's hash must belong to the recipient's account, by its onchain `signerHash()` or, before the account exists, by recomputing its address; then the ML-DSA verifier is called.
- **The request's ID is its fingerprint:** `requestId` is the EIP-712 hash that the recipient signs. The payer's wallet recomputes it from what the server returned and compares it with the link. A random ID would not be enough: a dishonest server could answer it with a thief's own request, properly signed by the thief. (Decision 12.0.)
- **Link:** `https://usepouch.xyz/pay/{requestId}`; the server returns the signed payload; the wallet verifies it on the device before showing anything.
- **Where it is kept (built, `apps/api/src/requests.ts`):** one Durable Object per request, deleted a week after it expires. `POST /v1/requests` creates it after X Layer's own verifier accepts the signature; `GET /v1/requests/{id}` returns it with its payments; `POST …/cancel` needs a secret kept on the device that made it; `POST …/paid` takes a transaction hash and believes only a `Paid` event from a genuine Pouch account that matches the request.
- **First version:** dollars only (any of the three), a set or open amount, at most the launch limit, and open for 31 days at most.
- **Cancel** is offchain (the server stops serving it), so a signed request stays technically valid until `expiry`; personal requests default to 7 days, checkout requests to 15 minutes.
- **Single use:** each account pays a derived `paymentId` once (§11.5). Two different payers could both pay a single-use request in the same moment; the page checks its status just before signing, and a second payment is shown to the recipient so they can return it.

### 12.5 Compliance

| Check | How | When |
|---|---|---|
| Country / age | Self-attestation at onboarding + IP geolocation (country only, not stored beyond the decision) | Onboarding; every quote (IP) |
| Excluded countries | Geo-IP + attestation: US and its territories, UK, Canada, Australia and sanctioned countries (`packages/shared/src/region.ts`). They can't buy, sell or convert; plain payments and recovery stay open, so no money is locked in | Every sale and conversion (`REGION_NOT_SUPPORTED`) |
| Sanctions | The issuer's onchain list (`isSanctioned(address)`), **plus** a screening provider (T9), cached 24 h | Payer and recipient on every quote; saved addresses |
| Token list integrity | Daily job: compare the issuer's list with ours; for every token re-run the checks in §5.7. A difference opens a review, never an automatic change | Daily |
| Recipient check | Zero, the account itself, factory, pool, token → block. Has code → must match a known wallet (a Pouch account, a Safe); unknown contracts need explicit confirmation | Every quote; saving an address |
| Transfer pre-checks | Pause state and the issuer's list for sender and recipient | Every quote with a stock |
| Limits | Per-payment and daily limits by user tier (product §10.3), counted from the `payment` table | Every quote |

Address screening sends only the wallet address to the provider (R25).

### 12.6 Receive preferences

- Table `receive_preference(address, token, accept_stock_when_closed, signature, nonce, updated_at)`. Set by the user in Settings; stored only with the account's signature of `ReceivePreference(address owner, address token, bool acceptStockWhenClosed, uint64 nonce, uint64 issuedAt)`, so the server can't silently change it.
- Served by `GET /v1/receive-preference/{address}` with the signature, so SDK apps can verify it. Unknown address → cash, `signed: false`.

### 12.7 Pouch names (`packages/shared/src/names.ts`, `apps/api/src/names.ts`)

**Decided and built.**

- `PouchName(address owner, string name, uint64 issuedAt)`, EIP-712, domain "Pouch" with the account as `verifyingContract`, signed by the account's post-quantum key. It can't move money. An empty name gives the current one up.
- **Only an account that is on X Layer can have a name,** so after its first payment. Making an address is free, and without this anyone could take thousands of names.
- **Newest wins.** `issuedAt` does the work of a nonce: it must be within 10 minutes of now and later than anything the account signed before, so an old claim, which is public, can't be sent again.
- **Rules:** 3 to 20 of `a–z`, `0–9` and single hyphens between them, never starting `0x` or `XKO` (or what reads as `XKO`, like `xk0`), so a name can't pass for an address (R10). Kept back: anything containing "pouch", "support", "official", "admin" and the like; the names of companies and tokens; every listed ticker.
- **Look-alikes:** names that read the same share a *shape* ("marni", "mar-ni", "marn1" and "mami" are one), and only one of them can be taken. There is no review by hand. Names one letter apart are allowed, because real names often are, so the app always shows the address beside a name it looked up.
- **A name given up** is kept for its old owner for 30 days. An account can give up three names in 30 days before it has to wait to change again.
- **Using one:** `GET /v1/names/{name}` returns the claim, its signature and the public key. The payer's device checks the name, the signature, and that the key is the one the account holds on X Layer now. After a key is replaced the name stops working until its owner signs it again. `GET /v1/names/{address}` answers the other way round.
- **What this doesn't stop:** a dishonest server could say a name doesn't exist, or serve a claim its owner has since given up. It can't invent one. Only the address is signed in a payment, and the last sheet shows all of it.

### 12.8 Indexer

See §15.

### 12.9 Market data

**Decision (31 December 2026): charts are read from X Layer by the wallet.** It replaces stored Chainlink rounds, GeckoTerminal's candles and a history endpoint. Measured on the public node: 97 moments of eight prices, eight rates and nineteen balances in about 4 seconds, with no refusals, for a day or a month.

| Data | Source | Where computed |
|---|---|---|
| Prices, shares per token and balances at a past moment | One `aggregate3` call at that block: each pool's `slot0`, each wrapper's `convertToAssets`, the account's `balanceOf` for every listed token, and the block's own time | On the device (`apps/web/src/lib/history.ts`), kept in memory only |
| Home's line, dollars and percent moved | The rules in product §5.8 | On the device, `bigint` throughout; numbers are used only to place pixels |
| FX | `GET https://open.er-api.com/v6/latest/USD`, once a day | API: cache, plus one daily row in `fx_rate` |

- **Moments.** 97 a range, on fixed block multiples, so switching ranges or refreshing asks only for blocks not yet read. The first 25 draw the line; the rest fill it in. At most 16 requests at once, and a refused one waits and tries again.
- **Blocks are seconds** on X Layer (§4.2), so a moment is a block number. The time shown comes from the block itself.
- **Pool prices, not the feed:** they move at weekends, exist for all eight stocks, and match every other figure on the screen. They are for looking at; conversions keep to §7.
- **Where a stock's history starts:** `poolBlock` in the reviewed list.

### 12.10 Notifications

- Web Push with VAPID (RFC 8292; JWT `exp` ≤ 24 h) and RFC 8291 payload encryption, using a WebCrypto implementation that runs in Workers (the Node `web-push` package does not).
- **iOS 16.4+ only delivers push to an installed Home Screen web app** (`display: standalone`), and the permission prompt must follow a user tap. Android Chrome works without installing.
- The message carries only the kind of event and its ID. The words come from the service worker, and never include an amount, a name or an address, because a lock screen is public.
- Turning notices on needs a session of that same account (§14.2). The server keeps the browser's push address and two switches (money in; money out or traded) in `push_subscription`, at most 10 devices an account, and posts only to the known push services. Signing out ends the device's subscription. **Security notices have no switch.**
- Sent by the one-minute job from new `activity` rows, security first: **a recovery was started** or stopped, keys changed, then money in and out. `activity.pushed_at` marks what was sent; what failed is tried again by the next runs until its block is final (about 20 minutes), so no queue is needed. At most 30 messages a run, because the free plan allows 50 outbound requests.
- Without the VAPID pair the app says notices aren't available yet. The in-app list is the account's own history from X Layer, showing money received and security events, so it works without the server and without permission for push. Not built: notices about dividends and splits, and the sender's note.

### 12.11 Scheduled jobs (Cron Triggers, max 5 on the free plan)

| Schedule | Job | Budget per run |
|---|---|---|
| Every minute | **Built.** Copy new activity, settle requests and checkouts (§15.2), send notices (§12.10), then send webhooks and their retries (§13.4). Later: record new feed rounds | A few outbound requests; about 7 to 10 ms of computing with nothing new to copy, and more on a first run, so it runs in `Clock` (§12.1) |
| Every 5 minutes | Planned: pool depth | ≤ 10 outbound requests |
| Daily 00:10 UTC | **Built:** delete expired nonces, sessions, requests, unpaid checkouts and old webhook records. Later: the issuer's list, multipliers and halts; FX; reconciliation (§15.4) | Split across runs if needed |

A cron run that fails is simply retried by the next run, because every job works from a checkpoint stored in D1 (`cursor` table).

---

## 13. Public API, SDK and webhooks

### 13.1 REST API

Base URL `https://api.usepouch.xyz/v1`. JSON, UTF-8. Amounts are decimal strings of raw units with the unit in the field name (R2).

**Built:**

| Method | Path | Auth | Purpose |
|---|---|---|---|
| POST | `/sign-in/nonce`, `/sign-in` | The account's own signature | Open a session (§10.4) |
| POST | `/sign-out`, `/sign-out/everywhere` | Session | End this session, or all of them |
| GET | `/activity?before=` | Session (own account) | The account's history, 50 at a time, and which blocks it covers |
| GET | `/payments/{id}` | Public | Every payment with this `paymentId`. Anyone can use a request's ID, so compare the terms |
| GET | `/health` | Public | Whether the contract, X Layer, the stored history and the relayer's OKB are fine; 503 when not (§18.4) |
| GET | `/relay` | Public | Whether payments are on, and the fee address |
| GET | `/relay/price/{ticker}` | Public | The issuer's price for one share |
| POST | `/names` | The account's signature | Take, change or give up a Pouch name (§12.7) |
| GET | `/names/{name or address}` | Public | The signed name |
| POST | `/business` | Session, and the account's signature | Save the business profile (§13.2) |
| GET | `/business` | Session | The profile, the end of the API key, the webhook address |
| POST | `/business/key`, `/business/webhook`, `/business/webhook/test` | Session | Make a new API key; set the webhook address; send a test |
| POST, GET | `/checkouts` | API key or session | Make a checkout; list the last 50 |
| GET | `/checkouts/{id}` | Public | A checkout, its signed profile and its payment |
| POST | `/checkouts/{id}/paid` | X Layer's record of the payment | Say which transaction paid it |
| GET | `/push` | Public | The key browsers need to receive notices |
| POST | `/push`, `/push/off` | Session to turn on; the device's own push address to turn off | Notices on this device |
| POST | `/requests` | The request's own signature | Store a signed request. The app makes and pays requests for dollars only, for now |
| GET | `/requests/{id}` | Public | The signed request, whether it was cancelled, and its latest 100 payments |
| POST | `/requests/{id}/cancel` | The secret made with the request | Cancel it |
| POST | `/requests/{id}/paid` | X Layer's record of the payment | Say which transaction paid it |
| POST | `/relay/pay` | The payment's own signature | Deliver a signed payment |
| POST | `/relay/sell` | The sale's own signature | Deliver a signed sale |
| POST | `/relay/convert` | The instruction's own signature | Deliver a purchase, a swap or a payment from several sources |
| POST | `/relay/recovery/start`, `/relay/recovery/finish`, `/relay/recovery/key` | The recovery key's signature to start, none to finish once the wait is over, the everyday key's to replace the recovery key | Recovery (§10) |

**Planned:**

| Method | Path | Auth | Purpose |
|---|---|---|---|
| GET | `/stocks` | Public | Listed stocks with state, tier, price, multiplier |
| GET | `/market-state` | Public | Per-stock states + calendar status |
| GET | `/holdings/{address}` | Public (onchain data) | Supported balances (raw + shares + value), Spendable now |
| GET | `/receive-preference/{address}` | Public | Signed preference or cash default |
| GET | `/fx?currency=NGN` | Public | Rate, source, time |
| POST | `/quotes` | Session or API key | Plan a payment (§12.2) |

Price and portfolio history are **not server endpoints** (L9): the wallet reads them from X Layer (§12.9).

- **API keys** (built): `Authorization: Bearer pouch_live_…`, one for each business. A key makes and reads checkouts and does nothing else; a new one ends the old one. Shown once. Kept as a SHA-256: it is 256 random bits, so the hash can't be guessed back and a server secret would add nothing.
- **Idempotency:** planned for the quote routes: `Idempotency-Key`, with repeats within 24 h returning the first response. Relayed payments need none: the account accepts each once. Checkouts need none either: the same terms and salt are the same checkout.
- **Rate limits:** 10 deliveries a minute per IP (built); public reads 60 a minute per IP; 300 checkouts a minute for each business (built). `429` with a clear message.
- **CORS:** the wallet's own origin; public GETs and SDK origins registered with an API key.
- **Errors:** `{ "error": { "code": "PRICE_MOVED", "message": "..." } }` with the codes in product §6.3.
- **Versioning:** `/v1` is stable; breaking changes go to `/v2`.

### 13.2 Businesses, checkouts and the SDK (`packages/shared/src/business.ts`, `packages/sdk`)

**Decided and built.**

- **Profile.** `Business {account, name, website, issuedAt}`, EIP-712, domain "Pouch" with the account as `verifyingContract`, signed once by the account's post-quantum key. No account accepts it as an instruction, so it can't move money. The server checks the signature with X Layer's verifier and the key against the account; the customer's device checks both again. After the account's key is replaced, the old profile counts for nothing and has to be signed again.
- **Checkout.** Its ID is `keccak256(abi.encode("pouch.checkout", businessId, usdMicros, order, returnUrl, expiry, salt))`, and its link is `/checkout/{id}`. Changing anything changes the link.
- **Paying one** is paying a single-use request with that ID (`checkoutRequest`, §12.4): the same `paymentId`, the same matching, the same checks before signing.
- **Return address:** https, and only on the website in the signed profile or a subdomain of it, so a checkout can't send a customer anywhere else. It is a link the customer taps, never an automatic redirect.
- **Proof of payment:** the account's own `Paid` event, in the right token, for the right amount, to the right account (R22). Reported by the payer's app at once, or found by the indexer within about a minute.
- **SDK today:** `createCheckout`, `getCheckout`, `verifyWebhook`, and `<PayWithStocks href />` in `@pouch/sdk/react`. It works out each checkout's ID itself and refuses an answer that doesn't match the business's account, amount and order. It has no dependencies, never holds a key that moves money, and is served by the site as `/sdk/pouch-sdk.tgz`, which `npm install` accepts.

**Planned**, once the server prices payments (§12.2):


- Methods: `getStocks`, `getHoldings`, `getSpendable`, `getMarketState`, `getReceivePreference`, `resolveName`, `quote`, `pay`, `send`, `swap`, `createRequest`, `getRequest`, `getPayment`, plus `verifyRequest` and `describeInstruction` (the same code the wallet uses, so integrators can render honest previews).
- `pay(quote, { account })` asks the user's Pouch account to sign, and delivers through the relayer or any other sender.
- The SDK never holds keys and never signs by itself. It depends only on viem and X Layer's post-quantum library.
- React components: `<StockAmount raw token />` (multiplier-aware), `<MarketChip token />`.

### 13.3 Direct contract access

Anyone can deliver a signed instruction by calling the account or the factory directly, with any wallet that has a little OKB. Pouch's API is a convenience, not a gatekeeper.

### 13.4 Webhooks

| Event | Fired when |
|---|---|
| `payment.settled` (**built**) | X Layer has the payment for one of the business's checkouts |
| `test` (**built**) | The owner presses Send a test |
| `payment.failed` | A delivered payment was undone, or expired undelivered |
| `request.expired` | A request passed its expiry unpaid |

- Body: `{ id, type, createdAt, data: { checkoutId, order, usdMicros, paymentId, txHash, payer, recipient, deliveredToken, deliveredRaw } }`.
- **Not built:** waiting for Ethereum finality above a threshold. Payments are at most $250 (§12.1), below the $1,000 default, so none would wait. It must be built before that limit rises, with a `finality` field from block tags (§15.3). `payment.failed` will add `reason`; `request.expired` carries `{ requestId, recipient, reference }`.
- Signature header: `Pouch-Signature: t=<unix>,v1=<hex HMAC-SHA256(secret, t + "." + rawBody)>`. Receivers reject if `|now − t| > 300 s` and compare in constant time.
- The signing secret is `HMAC-SHA-256(WEBHOOK_SECRET, account:salt)`: the database holds only the salt, so a copy of it can't forge a message. Saving an address makes a new secret, shown once.
- Addresses are public https hosts: no ports, passwords, IP addresses or bare names. Redirects aren't followed.
- Delivery: at least once; first at once, then retries with exponential backoff for 24 h, 10 a minute; receivers dedupe by `id`. Every webhook carries `txHash` so the business can verify onchain independently.

### 13.5 The developer guide (`apps/web/content/developers`)

**Decided and built.** Five pages at `/developers`, written in Markdown and made into pages when the site is built.

- **One source.** The same file gives the page, its text copy (`/developers/quickstart.md`) and its line in `/llms.txt`, the index that coding tools read (llmstxt.org). So they can't disagree.
- **A small reader** (`lib/markdown.ts`) knows headings, paragraphs, lists, tables, notes and titled code. Anything else stops the build.
- **Nothing in it can go stale unnoticed.** Every code sample is run by `apps/web/test-node/guide.test.tsx`. Every JSON sample, every webhook field and every row of the error table is compared with the real server's answers by `apps/api/test-node/guide.test.ts`. A sample that no test checks fails the tests.
- Its pages load no code that can open an account's key (`KEYLESS`), and don't install the app on a reader's device.
- **A late payment.** A signed payment can land up to 10 minutes after its checkout expires (R16), so the guide tells businesses to wait 15 minutes before they sell the item to someone else.

---

## 14. Data and storage

### 14.1 Stores (free tier, L9)

| Store | Holds | Notes |
|---|---|---|
| **Cloudflare D1** (SQLite) | Accounts, settings, requests, payments, incoming transfers, names, preferences, apps, webhooks, notifications, sign-in nonces (5 min), idempotency keys (24 h), `pool_depth`, `fx_rate`, `cursor` | System of record for offchain data; onchain data is always re-derivable. Free limits: 5 GB, 100k row writes/day |
| Workers Cache API | Prices (10 s), stock list (5 min), FX (1 day) | Per data centre; never the only copy of anything |
| Browser `localStorage` | The account record: address, key hashes, and either the passkey's ID or the sealed key | Never a key in the clear (§10.2) |
| Browser memory | Chart history and the activity feed | Never written to disk; read again from X Layer |

### 14.2 Schema rules

- **Amounts are TEXT** holding decimal strings of raw units (R1), with the unit in the column name (`raw_amount`, `usdc_raw`, `price_e8`, `multiplier_wad`). SQLite `INTEGER` (64-bit) and `REAL` (float) MUST NOT hold an amount, price or multiplier. Sums and comparisons happen in TypeScript with `bigint`, never in SQL.
- Addresses: lowercase `TEXT` with a `CHECK (length = 42)`; displayed checksummed.
- `bytes32` values (`payment_id`, `reference`, `request_id`): lowercase hex `TEXT` (66 characters).
- Every row copied from the chain keeps `block_number`, `block_hash`, `block_time_ms`, `tx_hash` and `log_index`. Its finality (`unsafe`, `safe` or `finalized`) isn't stored: it follows from its block and the safe and final blocks in `cursor`, so nothing has to be updated as blocks settle.
- Timestamps: INTEGER milliseconds since the epoch (safe in 64 bits).
- The entities are those in product §4.7. A table is added in the migration of the feature that uses it. **Built** (`apps/api/migrations`): `account`, `activity`, `cursor`, `payment_request`, `sign_in_nonce`, `session`, `push_subscription`, `business_profile`, `business`, `checkout`, `webhook_event`, `pouch_name`.
- **`activity` is one table**, a row for each thing that happened to an account. The indexer and the wallet turn events into history with the same code (`packages/shared/src/activity.ts`), so they can't tell the same payment differently.
- Payments never depend on the database. Without it they still go through, and the wallet still reads history from X Layer.

### 14.3 Personal data

- Stored: account addresses, optional Pouch name, settings, country attestation, push subscriptions. No email or phone number is asked for.
- Not stored: IP addresses beyond request logs (kept 14 days), precise location, identity documents (none at launch).
- **Delete my data** removes the user's rows and push subscriptions and anonymises payments (keeping onchain references). Onchain history can't be deleted; the app says so.

---

## 15. Indexing, confirmations and reconciliation

### 15.1 What is indexed

| Contract / topic | Why |
|---|---|
| `Paid`, `Sold`, `Converted` and `FeePaid` from Pouch accounts | Receipts, request status, webhooks |
| `RecoveryStarted`, `RecoveryCancelled`, `KeysSet` from Pouch accounts | Security notifications |
| `AccountCreated` from the factory | The list of Pouch accounts |
| `Transfer` of listed stocks and dollars, filtered by Pouch addresses in `from`/`to` | Incoming money, activity, balances |
| Multiplier changes and pauses of listed stocks | Corporate actions |

`Paid` is accepted only from an address the factory created or one that matches a registered account's keys; any contract can emit an event with the same name.

### 15.2 How (free tier, L9)

There is no WebSocket subscription and no full-chain indexer.

1. **Receipt report (instant; built for requests and checkouts).** After delivery, the wallet posts `{ txHash }` to `/requests/{id}/paid` or `/checkouts/{id}/paid`. The API fetches the receipt, decodes `Paid` itself (it never trusts the client's numbers) and records the payment as `unsafe`. Requests turn "paid" and webhooks are queued at once.
2. **One-minute cron (built, `apps/api/src/indexer.ts`).** `eth_getLogs` from the last safe block to two blocks behind the head, in steps of 100 blocks and at most 500 a run. Each step is two searches: the accounts' own events, and listed tokens arriving. It starts at `INDEX_FROM`, the factory's block, so every account is known from its creation. An account's history before that, or before it signed in, isn't in the database; the API says which blocks it covers, and the wallet reads older ones from X Layer.
   - It also marks requests paid when the payer's app closed before saying so.
3. **Money arriving from outside Pouch.** The same cron reads `Transfer` logs of the listed tokens with Pouch addresses as the topic filter, in groups. This works for the first few thousand accounts; past that, a provider with address webhooks for X Layer is needed (T8). Between runs, the wallet reads balances from the chain itself, so new money shows on screen without waiting for the indexer.

Unknown tokens are never fetched or notified (product §10.5).

### 15.3 Reorgs and finality

- Everything after the safe block is read again on every run, in one transaction: rows the new reading doesn't contain are deleted, and rows whose block changed are corrected. This also repairs what a node behind the public address left out because it was a few blocks late. If the hash of the last safe block itself has changed, reading starts again from the final block.
- **User-facing status:** "Paid"/"Received" at inclusion. Webhooks: `payment.settled` at inclusion for payments below the app's threshold; at **finalized** (~30 min) above it (default $1,000).

### 15.4 Reconciliation

- Every `Paid` event is matched to its `payment` row by `paymentId` **and** its recipient, token and amount; a request is marked paid only when all four match the signed request. An event with a known `paymentId` but other terms is recorded as `external` and never settles anything.
- Daily: for accounts active in the last day, read balances from the chain and compare with recorded transfers; any difference raises an alert. Plain xStock balances change by themselves with the multiplier, so they are compared in shares after the change.
- Daily: fees received by the fee wallet against the fees in `Paid` and `FeePaid` events, and OKB spent by the relayer against transactions sent.

---

## 16. Security engineering

### 16.1 Threat model

| Threat | Mitigation |
|---|---|
| A quantum computer breaks elliptic-curve signatures | Accounts obey only ML-DSA-65 and SLH-DSA. Keys are stored as hashes until first used |
| One post-quantum scheme turns out weak | The recovery key uses a different kind of mathematics; the owner can replace either key |
| Bug in the account contract | Small surface; unit, fuzz and live tests; reviews; low limits; independent audit before volume. It can't be patched in place, so features and review come before launch (§9.6) |
| A verifier missing or changed | Only an exact answer of 1 counts; live tests on every X Layer upgrade |
| Compromised Pouch backend or relayer | It can't sign or change an instruction; the wallet compares prices itself; the fee address it reports is part of what is signed. A compromised API could name its own fee address, so the wallet signs nothing unless it matches the one built in (`FEE_TO_ADDRESS`) |
| Compromised website | The strongest remaining risk: malicious code could ask for a signature on something it doesn't show. Strict Content-Security-Policy, Trusted Types, no third-party scripts, protected deploys (§16.2, §16.3) |
| Malicious SDK app | The user signs in Pouch, which builds its own preview; requests are signed by recipients |
| Dishonest pool, price manipulation, sandwich | A signed limit on both sides of every step, taken from the reference price; only pools on the reviewed list; one instruction at a time; gap check; average check after hours; size limits |
| Wrong or stale reference price | Two sources and the pool must agree; freshness, sequencer and continuity checks |
| Look-alike tokens, address poisoning | Address-only list; hidden unknown tokens; look-alike address warnings (product §10.5) |
| Phishing | Passkeys work only on Pouch's domain; the key signs only known messages (§10.9) |
| A false `/bring` link that names a thief's account | Refused on a computer, and in a browser that has another account; the full destination is shown; a code from the person's own Pouch that can't be worked out from public facts, good for that one destination; 15-minute links; OKX Wallet shows the recipient again (§10.12) |
| A hostile or faulty connected wallet | It is asked for transfers only; every fact comes from Pouch's own node; the page never holds a Pouch key (§10.12) |
| Stolen device | The key is sealed; every payment needs the passkey or password |
| Stolen recovery code | 3-day delay, notification, cancel and replace both keys |
| Lost device and lost code | Not recoverable by anyone; said plainly at onboarding |
| Relayer abuse (someone wasting its OKB) | Simulated first; fee checked; gas cap; rate limit; small balance |
| Issuer actions (pause, block, upgrade) | Pre-checks, graceful errors, disclosures; Pouch can't prevent them |
| Supply-chain attack on npm packages | Lockfiles, pinned versions, audit checks, few dependencies, no external scripts |
| XSS in the PWA | Strict Content-Security-Policy, React escaping, no `dangerouslySetInnerHTML`, Trusted Types where supported |

### 16.2 Web security headers

| Header | Value |
|---|---|
| `Content-Security-Policy` | Per page: `default-src 'self'; script-src 'self' <hashes of the page's inline scripts>; style-src 'self'; img-src 'self' data:; font-src 'self'; connect-src 'self'` plus Pouch's API and the X Layer RPC; `worker-src 'self'; manifest-src 'self'; object-src 'none'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'; require-trusted-types-for 'script'; trusted-types default pouch-sw` |
| `Cross-Origin-Opener-Policy` | As set in `apps/web/scripts/postbuild.mjs` |
| `Strict-Transport-Security` | `max-age=63072000; includeSubDomains; preload` |
| `X-Content-Type-Options` / `Referrer-Policy` | `nosniff` / `strict-origin-when-cross-origin` |
| `Permissions-Policy` | `camera=(self)` (QR scanning), everything else off |
| `X-Frame-Options` | `DENY` (older browsers; `frame-ancestors 'none'` for the rest) |
| `Cache-Control` | `/_next/static/*`: `public, max-age=31536000, immutable`; `/sw.js`: `no-cache` |

> **Decision: build-time hashes.** A Next.js static export puts inline scripts in every page, which `script-src 'self'` blocks. `apps/web/scripts/postbuild.mjs` hashes each page's inline scripts into that page's CSP in `_headers`; `/*` carries the CSP of the home and 404 pages and every other page's rule detaches it (`! Content-Security-Policy`), because two CSP values on one response would both be enforced. The home page can't have its own rule: Workers applies rules sorted by path, so `/` would run before `/*`. Cloudflare allows 100 rules and 2,000 characters a line: the step fails the build past either, and fails it if a page has a style attribute, an inline event handler or a `javascript:` URL. Paths with an id (`/pay/:id`, `/stocks/:token`) are rewritten to one static page each, which keeps the rule count down.
>
> **Trusted Types.** Turbopack's runtime loads route chunks by setting `script.src` to a plain string. The `default` policy (`trustChunks` in `apps/web/scripts/shell.mjs`) accepts only same-origin `/_next/static/…js` URLs without a query, and defines no HTML or script-text rules, so `innerHTML`, script text and every other script URL stay blocked. The `pouch-sw` policy allows `/sw.js` alone. No other policy may be created.
>
> **The recovery key** is made, checked and used in a worker (`apps/web/src/lib/recovery.worker.ts`): SLH-DSA takes long enough to freeze a phone's screen. `worker-src 'self'` allows only Pouch's own file. Where a worker can't start, the page does the same work itself.
>
> The build writes the `default` policy at the top of the runtime's own files, for pages and workers, and renames them. A page's scripts arrive in any order, so a policy made in any other script can come after the first load, which the browser then blocks: the page stays blank. The build fails if Turbopack puts its runtime anywhere else.

### 16.3 Secrets and keys

| Secret | Where | Rotation |
|---|---|---|
| Relayer key (`RELAYER_PRIVATE_KEY`) | Worker secret, entered by the owner; a wallet made only for this, holding a little OKB | Quarterly and on suspicion |
| Fee wallet key | The owner's own wallet; never on a server | When a device is lost |
| Deployer key | The owner's own wallet; used once; holds no permissions afterwards | n/a |
| RPC and screening API keys | Worker secrets; backend only | Quarterly |
| Webhook signing secrets | Never stored: derived as HMAC-SHA256(`WEBHOOK_SECRET`, the account's address and a random salt), shown once when the endpoint is set | Replace the endpoint |
| `WEBHOOK_SECRET` | Worker secret (32 random bytes) | Rotating it changes every endpoint's secret, so businesses set theirs again |
| VAPID private key | Worker secret | Yearly |
| Cloudflare and domain accounts | The owner, with a hardware key or authenticator app. **Whoever controls these controls the website**, which is the most valuable target | n/a |

### 16.4 Audit and disclosure

- Before meaningful volume: an external audit of the two contracts, and a review of the build → show → sign path.
- `SECURITY.md` with a disclosure address; a bug bounty after launch.
- Incident runbook (§18.5).

---

## 17. Testing and verification

### 17.1 Test layers

| Layer | Tool | What | State |
|---|---|---|---|
| Unit and fuzz (contracts) | `npm run test:contracts` (`forge test`) | Every branch of paying, selling, key changes and recovery; pools and wrappers that cheat; too little gas; stand-in verifiers | See `plan.md` |
| **Live state** | `npm run test:live` | The compiled contracts with **real post-quantum signatures**, X Layer's real verifiers, real tokens and real pools, inside one `eth_call`. Nothing is sent and it costs nothing. The issuer's price is compared only when the issuer gives one: while US markets are closed, no price isn't a failure | See `plan.md` |
| TypeScript unit | `npm test` (Vitest) | Units, planner, market state, typed data, relayer, key vault, components, accessibility, the built site | See `plan.md` |
| Integration | Local Worker + a local chain copy | Prepare → sign → relay → index → webhook | Planned |
| End-to-end | Playwright, then real devices (iPhone, Android) | Passkey creation and sync, push, QR scanning | Planned |
| Mainnet canary | Small real payments from the owner's account after each deploy | Receipts, fees, webhooks | Planned |

**Why not a normal fork test?** Foundry's local chain has no post-quantum verifiers, so contract unit tests use stand-ins. The live tests close that gap: they place a small helper contract, for the length of one call, at an address that really holds the tokens.

### 17.2 Foundry configuration

The live file is `contracts/foundry.toml`: Solidity 0.8.39, `prague`, `via_ir`, 200 optimizer runs, no metadata in the bytecode (so the same source always gives the same address), 256 fuzz runs.

After any contract change: `forge build`, `npm run abi:export`, then the contract, unit and live tests. The exported addresses change with the code; that is expected before launch and forbidden after it.

### 17.3 Test data on testnets

The X Layer testnet has no real xStocks, pools or feeds, so it only proves that the contracts deploy and pay. Anything that depends on real tokens or liquidity is tested against mainnet state (§17.1).

### 17.4 Shared test vectors

Solidity and TypeScript must hash every signed struct the same way. The live tests prove it for each struct: a signature made in TypeScript is accepted by the contract.

### 17.5 Hard rules → tests

| Rule | Test |
|---|---|
| R1–R5 (units) | `scripts/lint/amounts.mjs` bans `number` for amounts; decimal tests |
| R6–R8 (arithmetic) | Rounding-direction property tests; limits in the relayer tests |
| R9–R12 (addresses) | Look-alike address tests; recipient tests in Solidity and TypeScript; chain ID in every signed domain |
| R13–R16 (prices, time) | Market-state tests; sale quote tests (gap, no price, stale); expiry tests |
| R17–R22 (signing) | Altered-payment, wrong-key, replay and reused-`paymentId` tests in Solidity and against live state; `Paid` event matching |
| R23–R25 (keys, data) | Bundle scan for secrets (`scripts/lint/bundle-secrets.mjs`); key-vault tests |

---

## 18. Environments, deployment and operations

### 18.1 Environments

| Environment | Chain | Contracts | Purpose |
|---|---|---|---|
| Local | X Layer mainnet, read-only | None deployed: live tests bring their own | Development. The app runs on `localhost:3000`, the Worker on `wrangler dev` |
| Preview | X Layer mainnet, read-only | n/a | UI previews per branch (Cloudflare Workers; not switched on yet) |
| Production | X Layer mainnet | The factory | Users. Until launch, limits are tiny and only the owner's accounts are used |

### 18.2 Hosting: free tier on Cloudflare (L9)

Pouch's hosting budget is **$0 a month**. Everything runs on Cloudflare's free plan, and Pxxl keeps only the domain registration (L6). Pxxl was considered first: its free plan has no databases, worker services or cron, and its cheapest working plan is $5/month. Vercel was also considered: it can't run the always-on parts, and its free plan is non-commercial.

| Part | Free service | Notes |
|---|---|---|
| PWA and pay page (`usepouch.xyz`) | **Cloudflare Worker** that only serves files (`wrangler.toml` at the root) | Static export; security headers (§16.2) in a `_headers` file (max 100 rules); rewrites in `_redirects`. Cloudflare builds and deploys every push to `main` |
| API and relayer (`api.usepouch.xyz`) | **Cloudflare Worker** and its **Durable Objects** (§12.1) | 100,000 requests/day to each; 10 ms CPU in the Worker; 50 outbound requests per invocation |
| Scheduled jobs | **Cron Triggers** on the same Worker | 2 of the 5 free schedules used (§12.11) |
| Database | **Cloudflare D1** | 5 GB; location hint **Western Europe** (`weur`), the closest to Africa, Europe, the Middle East and South Asia |
| Webhook retries, notices | The one-minute job, from D1 | No queue: the first try is within about a minute, then webhooks are tried again with longer waits for 24 hours |
| Secrets | Worker secrets | §16.3 |
| DNS | Cloudflare (free zone) | `usepouch.xyz` is active there, with its nameservers changed at Pxxl. The address must not change once people have made passkeys (§10.11) |

**Free-tier budget and what happens at the limit**

| Limit | Pouch's use | At the limit |
|---|---|---|
| 100,000 Worker requests/day | ~20–30 requests per active user per day (balances, prices, quote, report) → roughly **3,000–5,000 daily active users** | Requests fail with error 1027 until midnight UTC. Alert at 70%; upgrade to Workers Paid ($5/month, 10M requests/month) before reaching it |
| 10 ms CPU per invocation | The Worker answers only light requests, in under 2 ms; the rest runs in Durable Objects (§12.1) | Measure every route once it is online (T11). If a Durable Object is held to 10 ms too, move more work to the client or upgrade |
| 50 outbound requests per invocation | JSON-RPC batching keeps quotes at 2–5 | Batch more; never one request per call |
| 100k D1 row writes/day | Quotes, nonces, payments, price points | Store quotes only when shown; daily cleanup |

**Self-custody makes the free tier acceptable.** If Cloudflare is down or a limit is hit, the Pouch app stops working, but **no funds are at risk**. Users' money stays in their own accounts, and a signed payment can be delivered by any wallet that has a little OKB (§13.3). The wallet says so on its error screen.

**Backups:** D1 Time Travel (point-in-time restore; ⚠ the free-plan retention window is unconfirmed, T11) plus a weekly `wrangler d1 export` kept by the owner. The chain is the system of record for money, so payments can be rebuilt from `Paid` logs.

**Upgrade path, in order:** Workers Paid ($5/month: 10M requests, 30 s CPU, more D1 and Queues) → a paid RPC with WebSockets → a long-running indexer (Ponder) when real-time indexing of all transfers is needed.

### 18.3 CI/CD

- On every pull request: lint, typecheck, unit tests, contract tests, the web build with its bundle secret scan, dependency audit. The live tests run each time too, and daily.
- The contract deployment is manual, by the owner, from a script, checked against a written checklist (one operator, L2).
- Releases tag the factory address and ABI hash. The app refuses to give out an address until the factory exists onchain.

### 18.4 Monitoring and alerts

| Signal | Alert when |
|---|---|
| Relayer wallet | OKB below 0.001, about 100 payments' worth; any transaction not included within a minute. **Built:** `GET /v1/health` answers 503 when OKB is low, X Layer is behind or the contract is missing. It never says how much OKB is left. An hourly GitHub workflow asks it |
| Relay results | A spike in refusals, by reason; any `BadSignature` from our own app |
| Accounts | `RecoveryStarted` (notify that user) |
| Feeds | A Tier 1 feed older than expected during a session; continuity check trip; a dollar more than 1% off |
| Sequencer | Feed reports down |
| Pools | Depth of a Tier 1 pool falls by > 50% |
| Indexer | Cursor more than 5 minutes behind head; a reorg |
| Free-tier usage | Worker requests or D1 writes > 70% of the day's limit |
| xStocks API | Errors, schema changes, token list differences, new multipliers, halts |
| X Layer | Upgrade announcements; the daily live test failing |
| Product | Quote failure reasons, after-hours gaps |

### 18.5 Runbooks

- **Stop payments:** clear `FEE_TO` or remove the relayer key; the app then says payments are off, and nobody's money is affected. The contracts themselves can't be paused, by anyone.
- **Feed or pool incident for one stock:** take the stock off the convertible list and redeploy the app and the API; it can still be held and sent.
- **Relayer out of OKB, or its key exposed:** top up, or replace the key and move what is left. Users retry; nothing was lost.
- **A flaw in the account contract:** stop payments, tell users plainly, publish the fixed version, and guide everyone through moving to a new account (§9.6).
- **X Layer upgrade:** run the live tests against the new version before and after it activates.
- **The website is compromised:** take it offline at Cloudflare, rotate access, publish what happened, redeploy from a clean build.

---

## 19. Known technical difficulties

| # | Difficulty | Why it is hard | Handling |
|---|---|---|---|
| 1 | **Accounts can't be upgraded** | A missing feature or a bug can't be fixed in place | Finish the features first (§9.6); review and freeze; low limits; a tested way to move to a new version |
| 2 | **Post-quantum signatures are large** | 5.3 KB per payment, 7.9 KB for a recovery | Calldata on X Layer is cheap (§4.4); the relayer accepts up to 20 KB |
| 3 | **A quantum-safe account can't send its own transaction** | X Layer transactions themselves are still signed with ECDSA | The relayer sends; the account trusts only the signed instruction; anyone else can deliver it too |
| 4 | **Public keys are revealed at first use** | From then on, safety rests on ML-DSA itself | That is what the scheme is for. The recovery key stays hidden until needed |
| 5 | **Two forms of every stock** | Plain ones rebase and don't trade; wrapped ones trade | Show them as one; sign in wrapped units; wrap inside the payment (§9.6) |
| 6 | **Two dollars split the pools** | AAPL sells for USDC, SPY for USDG | Requests list the dollars they accept; a third pool step for swaps |
| 7 | **No feed for META and MSFT** | Only one reference source | Tier 2: small amounts while LIVE, never after hours |
| 8 | **No fresh reference while US markets are closed** | Selling then depends on it. On the 1 January holiday the feeds stood still and the issuer gave no price | No trading on weekends and holidays until they have been watched over a weekend (T1, §11.6) |
| 9 | **Thin pools** | AAPL has $92K of dollars; a large sale moves the price | Depth model, per-payment limits, splitting across stocks, tiers |
| 10 | **Foundry can't run X Layer's verifiers** | Ordinary fork tests can't check a real signature | The live test harness (§17.1) |
| 11 | **Public RPC limits** | 100-block log ranges, no `eth_simulateV1`, rate limits | Small log steps; simulate with `eth_call`; a second RPC before launch |
| 12 | **The issuer's API has no CORS** | Browsers can't call it | Passed on by the API with caching; last-known-good list kept |
| 13 | **Passkey PRF isn't everywhere** | Older devices and some password managers lack it | Password as the alternative; device tests (T4) |
| 14 | **Recovery signing is slow in a browser** | SLH-DSA takes about 8 seconds | Progress screen; it is needed once |
| 15 | **No xStocks on the testnet** | Nothing real to test there | Live tests, then tiny mainnet amounts |
| 16 | **One operator (L2)** | Every alert and incident lands on one person | No admin keys to manage; alerts to phone; written runbooks |
| 17 | **Free-tier limits (L9)** | 100k requests/day, 10 ms CPU, 50 outbound requests; no long-running processes | On-demand design; heavier work in Durable Objects (§12.1); batching; heavy work on the client; usage alerts at 70% |
| 18 | **Fee in stocks** | Sending or buying a stock charges the fee in that stock, so many small balances build up | The owner converts them periodically |

---

## 20. Open technical questions

| # | Question | How to resolve | Blocks |
|---|---|---|---|
| T1 | What do the Chainlink feeds and the issuer's price do outside US sessions? | **Seen on the 1 January 2027 holiday:** the six feeds wrote their last answers between 18:28 and 20:00 ET on 31 December and nothing for at least 21 hours after; the issuer gave no price, though it had during the night before. **Left:** the same over a weekend, with the pools, using `scripts/checks/price_watch.mjs` | Selling on weekends and holidays |
| T2 | **Answered 30 December 2026.** Can anyone wrap and unwrap any amount, and when can it be paused? | Yes: `deposit` and `redeem` worked from a brand-new account for all eight stocks in a live test, with no fee and at most two of the smallest units lost to rounding. The issuer can pause either form at any time (`isPaused()`), which stops wrapping as it stops every transfer | n/a |
| T3 | How deep is each pool at 1% price impact? *The 30-minute average part is answered: all eight pools support it (§7.5)* | Compute depth per pool from its liquidity | Limits per stock |
| T4 | Which phones and browsers support passkey PRF, including in an installed iOS web app? | Device tests | Onboarding |
| T5 | How long do "safe" and "finalized" really take on X Layer? | Measure for a week | Business thresholds |
| T6 | How should the relayer hand out nonces when payments arrive together? | **Answered:** one Durable Object sends them all (§12.1); 8 at once succeeded on a local copy of X Layer | n/a |
| T7 | Can an OKX Wallet post-quantum account pay a Pouch request, or hold a Pouch account's key? | OKX Wallet documentation; a mainnet test | OKX Wallet integration |
| T8 | Which RPC provider covers X Layer with a free plan, longer log ranges and address webhooks? | Compare providers; owner picks | §3.4, §15.2 |
| T9 | Which sanctions-screening provider covers X Layer addresses at no or low cost? | Vendor comparison | §12.5 |
| T10 | **Answered 30 December 2026.** Is there a USDC/USDG pool deep enough for the middle step? | Yes: `0xbb9a35f790ea6ea9763b99e885f33bcf95860d40`, fee 0.01%, with about $870K USDG and $2.1M USDC. USDC/USDT0 is `0xeeeb3c1f61dc3070c675c2670a3f2188a060012d`, fee 0.01%, about $1.4M | n/a |
| T11 | Free-tier fit: does a Durable Object really get more than 10 ms CPU on the free plan, does every route fit, and do the free plans allow commercial use? | Measure once online; read terms | §18.2 |
| T13 | Does the `/bring` link, with its fragment, open correctly in OKX Wallet on iPhone and Android, and does its browser count as a phone (`pointer: coarse`)? | A real device of each | §10.12 on phones |
| T12 | Can money sent to a Pouch address on another network be recovered? | Assume no. The factory's address could exist elsewhere, but the verifiers don't | Support process |

---

## Appendix A: Addresses

All on X Layer mainnet (196). Checked 30 December 2026.

### A.1 Chain

| Contract | Address |
|---|---|
| ML-DSA-65 verifier (built in) | `0x786c617965720000000000000000000000000100` |
| SLH-DSA-SHA2-128s verifier (built in) | `0x786c617965720000000000000000000000000101` |
| Multicall3 | `0xcA11bde05977b3631167028862bE2a173976CA11` |
| CREATE2 deployer | `0x4e59b44847b379578588920cA78FbF26c0B4956C` |

### A.2 Dollars and Chainlink

| Contract | Address |
|---|---|
| USDG | `0x4ae46a509f6b1d9056937ba4500cb143933d2dc8` |
| USDC | `0xb6ceceab302e2e4948951ee7843fc24e92933061` |
| USDT0 | `0x779ded0c9e1022225f8e0630b35a9b54be713736` |
| Sequencer uptime feed | `0x45c2b8C204568A03Dc7A2E32B71D67Fe97F908A9` |
| USDG / USD | `0x385C6bDDE06b0E438319bF4ddBfFe51C521ABf3D` |
| USDC / USD | `0xB8a08c178D96C315FbFB5661ABD208477391BC40` |
| USDT0 / USD | `0x673b428Fd1df93a6F77fA7ea1F8eeD8A4Ff36b9f` |
| OKB / USD | `0x4Ff345b18a2bF894F8627F41501FBf30d5C5e7BE` |

### A.3 Stocks and their feeds

| Ticker | Plain xStock | Wrapped xStock | Chainlink feed (per wrapped token) |
|---|---|---|---|
| AAPLx | `0x9d275685dc284c8eb1c79f6aba7a63dc75ec890a` | `0x943bf64d566c32a2bcd41ac92fb63c111cc9de8f` | `0x363875dAB2910D1d7677a944EFE1BF5Be0c37E13` |
| METAx | `0x96702be57cd9777f835117a809c7124fe4ec989a` | `0xe840946ffebcd66b7c4e95095effafadfa0d0e56` | none |
| MSFTx | `0x5621737f42dae558b81269fcb9e9e70c19aa6b35` | `0x166fbe68274b6a47e025f4ba17388c539f1fa1d0` | none |
| NVDAx | `0xc845b2894dbddd03858fd2d643b4ef725fe0849d` | `0xa8ddb5cd96b5222afe198316e9a57caa642850d5` | `0x761FE3B4C1043862bB0c53F5fAAe19F159F6b303` |
| QQQx | `0xa753a7395cae905cd615da0b82a53e0560f250af` | `0x4c1ae29c159838fc1b224636e28e086eb69101f7` | `0x70149e006a03dF3739B8C37E4d80145Dea4c09F6` |
| SPCXx | `0x68fa48b1c2fe52b3d776e1953e0e782b5044ce28` | `0x8e2eed8b8b5e13ea7bf38e50d7821d2c57309072` | `0x54494E6Fb9eF83C18df10326cDb5b046E3D54Bd0` |
| SPYx | `0x90a2a4c76b5d8c0bc892a69ea28aa775a8f2dd48` | `0xe7e553cd128f0011777323a0b44a7b96ea1cb540` | `0xFf1Ad069D1500970e5f0e5375b011C24EA819950` |
| TSLAx | `0x8ad3c73f833d3f9a523ab01476625f269aeb7cf0` | `0xc3fdbe3a68ee5de461d30415a8165cf9aefe1171` | `0xf35fE36ad2A24e8197A048135b3d1787b5665AB9` |

Feeds without a usable pool: CRCL `0xbC0E9C5C5F51f93948e6A13d2bAD887BedD5d6Fa`, GOOGL `0x64B67C4C176E78064E0470a062C83c17AE0FA779`, INTC `0x70d79CC49F4d216Eda849EaC23E5a5eDA5E66E64`, MSTR `0x263EDDE0DCfc064f645778aE919E3f7aDA758018`.

### A.4 Liquidity

Uniswap v3 factory `0x4B2ab38DBF28D31D467aA8993f6c2585981D6804`. Pools: §8.1.

### A.5 Pouch

| Contract | Mainnet |
|---|---|
| `QuantumAccountFactory` | `0x493730b1b8e65fbba7a241252196f386eb112556` |
| `QuantumAccount`, the accounts' shared code | `0xe079e5b219b58bb986cae7f792a824ee71ff0c80` |
| Deployed in | block 80139249, transaction `0x7edb0461922544b671d46b6a16be309c17f925b2a30f66fb6a527bb2901dae8c`, from the tag `account-v1` |
| Fee wallet | `0x65ae77a747c666e43278ec7d905379407de26b3f` |
| Relayer wallet, which also sent the deployment | `0x88690c9a75a7db52c0a1d5a2cd8a4286db137d56` |

---

## Appendix B: Interfaces

### B.1 Typed data

```text
EIP712Domain(string name,string version,uint256 chainId,address verifyingContract)
Payment(address token,address to,uint256 amount,uint256 fee,address feeTo,bytes32 paymentId,uint256 nonce,uint256 deadline)
Sale(address stock,uint256 maxSold,address pool,address cash,address to,uint256 amount,uint256 fee,address feeTo,bytes32 paymentId,uint256 nonce,uint256 deadline)
Conversion(Step[] steps,address token,address to,uint256 amount,address feeToken,uint256 fee,address feeTo,bytes32 paymentId,uint256 nonce,uint256 deadline)Step(uint8 action,address pool,address tokenIn,address tokenOut,uint256 amountIn,uint256 amountOut)
SetKeys(bytes32 signerHash,bytes32 recoveryHash,uint256 nonce,uint256 deadline)
CancelRecovery(uint256 nonce,uint256 deadline)
StartRecovery(bytes32 newSignerHash,uint256 recoveryNonce,uint256 deadline)
```

### B.2 xStocks

Plain: ERC-20 plus `multiplier()`, `getCurrentMultiplier()`, `newMultiplier()`, `sharesOf(address)`, `isPaused()`, `sanctionsList()`. Wrapped: ERC-4626 (`asset`, `convertToAssets`, `convertToShares`, `deposit`, `redeem`) plus `isPaused()`. Sanctions list: `isSanctioned(address) view returns (bool)`.

### B.3 Chainlink

`latestRoundData() returns (uint80 roundId, int256 answer, uint256 startedAt, uint256 updatedAt, uint80 answeredInRound)` · `getRoundData(uint80)` · `decimals()` · `description()`.

### B.4 Uniswap v3

`slot0() returns (uint160 sqrtPriceX96, int24 tick, uint16 observationIndex, uint16 observationCardinality, uint16 observationCardinalityNext, uint8 feeProtocol, bool unlocked)` · `observe(uint32[])` · `increaseObservationCardinalityNext(uint16)` · `liquidity()` · `swap(address,bool,int256,uint160,bytes) returns (int256,int256)` · callback `uniswapV3SwapCallback(int256,int256,bytes)` · factory `getPool(address,address,uint24)`.

---

## Appendix C: External APIs

### C.1 xStocks API

`https://api.xstocks.fi/api/v2/public`. No key, no CORS. (`api.backed.fi` serves the same data and is what the relayer calls today.)

| Endpoint | Notes |
|---|---|
| `GET /assets`, `GET /assets/{symbol}` | Name, symbol, ISIN, addresses per network, and `trading`: `tradingHoursMode` (`TwentyFourFive`), `currentPeriod`, `nextChangeAt`, `isTradingHalted` |
| `GET /assets/{symbol}/price-data` | `{ "quote": … }`: dollars per share, a JSON number. Read it from the text (R1). `null` while the market is shut (seen on the 1 January holiday), which means no price, never zero |
| `GET /assets/{symbol}/multiplier?network=XLayer` | Current and next multiplier, and its activation time |
| `GET /assets/{symbol}/multiplier/history?network=XLayer` | Past changes with reasons |
| `GET https://api.xstocks.fi/api/v1/token` | The full token list, with `wrapperAddressV2` |

There is no wallet or balance endpoint: holdings come from the chain.

### C.3 Exchange rates

`GET https://open.er-api.com/v6/latest/USD` → `{ rates: { "NGN": …, … } }`. Updated once a day; no key; asks for attribution. For display only.

### C.4 Chainlink's feed list

`https://reference-data-directory.vercel.app/feeds-ethereum-mainnet-xlayer-1.json`: every feed on X Layer with its address, decimals, deviation and heartbeat.

---

## Appendix D: Sources

Listed so facts can be re-checked. Nothing in Pouch depends on reading them.

- X Layer: https://web3.okx.com/xlayer/docs/developer/build-on-xlayer/about-xlayer · post-quantum library: https://github.com/okx/xlayer-sdk
- xStocks: https://docs.xstocks.fi/developers · https://docs.xstocks.fi/docs/dividends-and-stock-splits · https://github.com/backed-fi/backed-token-contract
- Chainlink: https://docs.chain.link/data-feeds/price-feeds/addresses · https://docs.chain.link/data-feeds/l2-sequencer-feeds
- Uniswap v3: https://docs.uniswap.org/contracts/v3/reference/core/UniswapV3Pool
- ML-DSA (FIPS 204): https://csrc.nist.gov/pubs/fips/204/final · SLH-DSA (FIPS 205): https://csrc.nist.gov/pubs/fips/205/final
- Passkeys: https://passkeys.dev · WebAuthn PRF: https://www.w3.org/TR/webauthn-3/#prf-extension
- Cloudflare limits: https://developers.cloudflare.com/workers/platform/limits/ · https://developers.cloudflare.com/pages/platform/limits/
- Standards: EIP-712, EIP-681, ERC-1167, ERC-4626: https://eips.ethereum.org
- Web push on iOS: https://webkit.org/blog/13878/web-push-for-web-apps-on-ios-and-ipados/ · RFC 8291, RFC 8292
