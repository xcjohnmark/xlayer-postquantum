# Pouch: Technical Specification

> **Version:** 0.3 · 10 December 2026
> **Status:** Draft for the **production launch** of Pouch on Base mainnet with real users, stocks and funds (the project started at the Base "Stocksmaxxing" hackathon). Nothing in this document is implemented yet. The owner's launch decisions are in §1.4.
> **Companion to:** [`product.md`](product.md), which says *what* Pouch does and *why*. This document says *how*: the chain, the assets, the contracts, the wallets, the services, the APIs and the rules that keep users' money safe. It is self-contained: every address, interface, number and rule needed to build Pouch is written here.
> **Verification:** facts about Base, B20, Coinbase, Chainlink, Aerodrome, 0x, CDP and the standards were checked on 10 December 2026 against official documentation, live APIs and read-only calls to Base mainnet. Anything that could not be confirmed is marked **⚠ Unverified** and listed in §20 with how to confirm it.

---

## Contents

1. [About this document](#1-about-this-document)
2. [System overview](#2-system-overview)
3. [Technology stack](#3-technology-stack)
4. [The chain: Base](#4-the-chain-base)
5. [The assets: c-stocks (B20) and USDC](#5-the-assets-c-stocks-b20-and-usdc)
6. [Hard rules](#6-hard-rules)
7. [Prices, oracles and market state](#7-prices-oracles-and-market-state)
8. [Liquidity and swap execution](#8-liquidity-and-swap-execution)
9. [Smart contracts: PouchRouter](#9-smart-contracts-pouchrouter)
10. [Wallets, addresses and signing](#10-wallets-addresses-and-signing)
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
22. [Appendix B: Interfaces, selectors and event topics](#appendix-b-interfaces-selectors-and-event-topics)
23. [Appendix C: External APIs](#appendix-c-external-apis)
24. [Appendix D: Sources](#appendix-d-sources)

---

## 1. About this document

### 1.1 Scope

Pouch is two things built together:

1. **Pouch infrastructure and SDK:** an onchain router (`PouchRouter`) plus offchain services (price engine, quote service, spend planner, compliance, requests, indexer, market data) and a TypeScript SDK and REST API, so any app can let its users pay, send, buy, sell and swap with Coinbase tokenized stocks on Base.
2. **Pouch Wallet:** a self-custodial, mobile-first web wallet (PWA) built on that infrastructure.

Pouch never holds user funds, never signs for users and never starts a transaction. Every value movement is a transaction the user signs in their own wallet.

### 1.2 Conventions

- **MUST / MUST NOT / SHOULD / MAY** are used as in RFC 2119. Every **MUST** in §6 is a hard rule: code that breaks it does not ship.
- Amounts in code blocks are **raw integer units** unless they say otherwise (`1e8` = one c-stock token, `1e6` = one USDC).
- `token` means the token's contract address. Tickers (AAPLc) are labels for humans only.
- "Base" means Base mainnet, chain ID 8453, unless Sepolia or Vibenet is named.
- Times are UTC unless marked ET (US Eastern, the timezone of US equity sessions).
- Section references like "product §4.2.2" point to `product.md`.

### 1.3 Decisions this document makes

Where the product spec leaves a technical choice open, this document picks one and marks it **Decision**. Each decision can be revisited; the reasons are given so a later change is deliberate.

### 1.4 Launch decisions by the owner (10 December 2026)

These were decided by Pouch's owner and override anything older in either document.

| # | Decision | What it means technically | Where |
|---|---|---|---|
| L1 | **Real launch**, not a demo: real users, real c-stocks, real USDC on Base mainnet | Every safety rule in §6 applies from the first user. Launch with low per-leg caps and daily limits, and raise them only after the router has been reviewed and has run cleanly (§16.4). There are no c-stocks on Sepolia, so all testing of real flows happens on mainnet forks, then on mainnet with the owner's own small amounts | §16.4, §17, §18 |
| L2 | **One operator**: the owner is the only person running Pouch for now | Every Safe is owned by the owner alone, with keys on separate devices so that losing or compromising one device is not enough to act (§9.1, §16.3). Signers are added when the team grows | §9.1, §16.3 |
| L3 | **Pouch fee: 0.5% on every outgoing transaction** made through Pouch: pay, send, buy, sell and swap. Receiving is free | `feeBps = 50` (hard maximum stays 1.00%). The fee is added on top for the payer, so the recipient always receives the exact amount. It is taken in USDC when USDC moves or is produced, and **in the stock itself** when a stock moves without conversion | §6.3, §9 |
| L4 | **US users are blocked by IP**, together with the existing self-attestation at onboarding | Geo-IP check on onboarding and every quote; `REGION_NOT_SUPPORTED`. VPNs can bypass IP checks, which is why the attestation stays | §12.5 |
| L5 | **Both wallet paths from day one**: a user either **connects the wallet that already holds their c-stocks**, or **creates a new Pouch wallet** and adds money to buy c-stocks | Connect: Coinbase smart wallet / Base App (passkey) and external wallets (MetaMask, Rabby, Coinbase Wallet, WalletConnect). Create: CDP Embedded Wallet (email / Google). **Pouch never asks for or imports a recovery phrase or private key**: "import" always means *connect* | §10.1, §10.2 |
| L6 | **Domain `usepouch.xyz`**, registered at **Pxxl** (pxxl.app). Hosting moved to Cloudflare by L9 | App at `usepouch.xyz`, API at `api.usepouch.xyz`, pay links at `usepouch.xyz/pay/…`. Passkeys and the CDP domain allowlist are bound to this domain, so it must not change | §10.11, §18.2 |
| L7 | The owner creates the provider accounts: Coinbase Developer Platform (required), 0x (optional) | CDP project ID, API keys and the Builder Code come from the owner's CDP account | §3.4 |
| L9 | **No hosting budget: Pouch runs on free tiers ($0/month)**: Cloudflare Pages + Workers + D1 + Queues, CDP Node and Alchemy free. Pxxl stays the domain registrar only | No always-on processes: the backend runs on request and on a one-minute schedule. No Postgres or Redis; D1 (SQLite) and the Workers Cache API instead. Heavy work (charts, balance history) moves to the user's device. Upgrade path: Workers Paid ($5/month) when free limits are reached | §3.3, §12, §14, §15, §18.2 |
| L8 | **Users pay their own network fees (gas).** Pouch sponsors nothing at launch | No sponsorship policy and no Pouch gas bill. A user pays gas in ETH, or in USDC where a paymaster accepts it (§10.6). The wallet must tell users clearly that they need a little ETH or USDC to move anything | §10.6, §19 |

---

## 2. System overview

### 2.1 Architecture

```mermaid
flowchart LR
  subgraph Client["Client (user's device)"]
    PWA[Pouch Wallet PWA]
    APP[Third-party app using @pouch/sdk]
    WAL[User's wallet: Coinbase smart wallet / CDP embedded / external]
  end

  subgraph Services["Pouch services (offchain, read-only on funds)"]
    API[API gateway]
    QS[Quote service + spend planner]
    PE[Price engine: on demand]
    CC[Compliance]
    RQ[Requests, names, receive preferences]
    IX[Indexer: 1-minute cron + receipt reports + Alchemy webhooks]
    MD[Market data]
    WH[Webhooks + push]
    PM[Paymaster proxy: USDC gas only]
    DB[(Cloudflare D1: SQLite)]
    KV[(Workers Cache API)]
  end

  subgraph Base["Base mainnet"]
    R[PouchRouter]
    AD[Swap adapters: Aerodrome, 0x]
    AERO[Aerodrome Slipstream pools]
    ZX[0x Settler]
    CL[Chainlink NAV feeds + sequencer feed]
    REG[OracleRegistry]
    B20[c-stocks (B20 precompiles) + PolicyRegistry]
    USDC[USDC]
    EP[ERC-4337 EntryPoint v0.6]
  end

  CB[(Coinbase Tokenized Stocks API)]
  CDP[(CDP: bundler, Embedded Wallets, Node RPC)]
  ZXAPI[(0x Swap API)]

  PWA --> API
  APP --> API
  API --> QS --> PE
  QS --> CC
  QS --> ZXAPI
  PE --> CL
  PE --> REG
  PE --> AERO
  PE --> CB
  CC --> CB
  PWA --> WAL
  APP --> WAL
  WAL -->|userOp / tx signed by user| EP --> R
  WAL --> PM --> CDP
  R --> AD --> AERO
  AD --> ZX
  R --> CL
  R --> B20
  R --> USDC
  IX -->|logs| Base
  IX --> DB
  IX --> WH
  MD --> DB
  RQ --> DB
  QS --> KV
```

### 2.2 Trust model

| Layer | Trusted for | Not trusted for |
|---|---|---|
| **User's wallet** (passkey / embedded key / external key) | Authorising every value movement | Nothing else: Pouch never holds or sees a key |
| **PouchRouter** (immutable contract) | Enforcing every money-protecting check: signed bounds, exact delivery, price bands, freshness, exactly-once, no-change invariant | Choosing routes (it only executes what the signed calldata says, inside the bounds) |
| **Pouch services** | Planning, quoting, explaining, indexing, notifying | Anything that moves money. A compromised service can show a bad quote but cannot make the router exceed what the user signed |
| **Coinbase API** | Reference data (token list, feed map, multipliers, corporate actions) | Being the only source of truth: the token list is cross-checked onchain (§12.5) |
| **Chainlink feeds** | Reference price during sessions | Market status; prices outside sessions (frozen) |
| **Aerodrome / 0x** | Liquidity | Price fairness: every fill is checked against the reference in the router |

The design rule: **offchain plans and explains; onchain enforces.** Any check that protects money runs in the router, and also runs in simulation before the user signs so failures are caught early and explained.

### 2.3 Component map

| Component | Runs where | Section |
|---|---|---|
| PouchRouter + swap adapters | Base mainnet | §9 |
| Wallet layer (connectors, signing, batching, gas) | User's device | §10 |
| Price engine | API Worker, computed on demand and cached ~10 s; depth refreshed by cron | §7, §12.1 |
| Quote service + spend planner | Pouch backend (stateless API) | §12.2, §12.3 |
| Compliance | Pouch backend | §12.5 |
| Requests, receive preferences, Pouch names | Pouch backend + EIP-712 signatures | §12.4, §12.6, §12.7 |
| Indexer | Cron Worker (every minute) + receipts reported by the wallet + Alchemy webhooks | §15 |
| Market data service | Pouch backend | §12.9 |
| Webhooks and push | Pouch backend | §12.10, §13.4 |
| Gas (paymaster proxy for USDC gas) | Pouch backend | §10.6 |
| SDK, REST API, React components | npm packages + API gateway | §13 |

---

## 3. Technology stack

Versions are the latest stable releases on 10 December 2026. Pin exact versions in lockfiles; upgrade deliberately.

### 3.1 Onchain

| Tool | Version | Use | Notes |
|---|---|---|---|
| Solidity | **0.8.39**, pinned exactly | PouchRouter, adapters | 0.9.0 shipped on 8 Dec 2026; too new for a money contract. `evm_version = "prague"` (Base supports Cancun, Prague and the Azul/Osaka opcodes; §4.6) |
| Foundry | **1.10.1** (installed 11 Dec 2026) | Build, unit tests, deploy | Verified: stock `forge` 1.10.1 runs the B20 fork tests against mainnet with or without `--hardfork base:Denim`, but reports about **3× the gas** of `base-forge` for the same calls. **Gas numbers come from `base-forge` only** (T12) |
| base-anvil (`base-forge`, `base-cast`, `base-anvil`) | **v1.5.1 "Denim"**, installed with `base-foundryup --install v1.5.1` | Fork tests and gas measurements with the real B20 precompiles | Base's Foundry fork (github.com/base/base-anvil). Installs as `base-*` wrappers that set `FOUNDRY_BASE=true`; stock `forge` is untouched. **Bare `base-foundryup` installs v1.1.0 (Beryl), not Denim**: always pass the version |
| base-std | **v2.0.0-Denim**, git submodule in `contracts/lib/base-std` | B20 interfaces (`IB20`, `IB20Asset`, `IERC8056`, `IPolicyRegistry`, `IB20Factory`), precompile constants, mocks | Mocks: `MockB20Factory`, `MockPolicyRegistry`, `MockActivationRegistry`, `MockBaseTime`, `BaseTest` |
| OpenZeppelin Contracts | **5.7.0** (git submodule, tag `v5.7.0`) | `SafeERC20`, `ReentrancyGuardTransient`, `TimelockController`, `AccessControl`, `Pausable` | 5.8.0 is a release candidate (requires Osaka); not used |
| Chainlink interfaces | `AggregatorV3Interface` | NAV feeds, sequencer feed | Copied interface only, no library dependency |
| Safe | v1.4.1 SafeL2 | Admin multisig and treasury | Canonical deployment exists on Base (Appendix A) |

### 3.2 Client

| Tool | Version | Use |
|---|---|---|
| TypeScript | ≥ 5.9.3 | Everything |
| Next.js (App Router) + React, **static export** (`output: "export"`) | Next.js 16.5 (Turbopack), React 19.3 | Pouch Wallet PWA and the pay page, served as static files by Cloudflare Pages. No server rendering: all data comes from the API. `/pay/{requestId}` is resolved in the browser (Pages `_redirects` SPA fallback) |
| viem | **2.58.x** (≥ 2.45.0 needed for `dataSuffix`) | Encoding, reads, simulation, EIP-712, ERC-6492 verification, account abstraction |
| wagmi | **2.x (≥ 2.16)**, see Decision below | Connectors and React hooks |
| `@base-org/account` | **2.6.0** | Coinbase Wallet SDK smart wallet (passkeys). The package was not renamed when the docs moved to CDP |
| `@coinbase/cdp-react`, `@coinbase/cdp-hooks`, `@coinbase/cdp-core`, `@coinbase/cdp-wagmi` | **0.0.135** (pre-1.0) | CDP Embedded Wallets (email / Google login) |
| `ox` | ≥ 1.0.5 | `ox/erc8021` Builder Code suffix |
| Service worker + Web Push (VAPID) | n/a | Installable PWA, push notifications |

> **Decision: wagmi 2, not wagmi 3.** wagmi 3.7.12 is current, but `@coinbase/cdp-wagmi` 0.0.135 declares a peer dependency on `wagmi ^2.16.0`. Pouch pins wagmi 2 (≥ 2.16, which includes the `baseAccount` connector) and moves to wagmi 3 when CDP supports it. **⚠ Unverified:** confirm the pinned wagmi 2 release exports `baseAccount` before locking.

### 3.3 Backend (free tier, L9)

| Tool | Use | Notes |
|---|---|---|
| **Cloudflare Workers** (V8 isolates, `nodejs_compat` flag) | API, quote service, paymaster proxy, webhook receiver, cron jobs | Not Node.js: no long-running process, no filesystem, no raw TCP. Free: 100,000 requests/day, **10 ms CPU** per invocation (network waiting doesn't count), **50 outbound requests** per invocation |
| **Hono** | HTTP routing inside the Worker | Built for Workers |
| **Wrangler** | Local dev (`wrangler dev`), deploys, secrets, D1 migrations | Cloudflare's CLI |
| **Cloudflare D1** (SQLite) | System of record (§14) | Free: 5 GB, 5M row reads and 100k row writes per day, 10 databases |
| **Plain SQL migrations** (`wrangler d1 migrations`) with small typed query helpers | D1 schema and queries | **Decision (plan 4.2.1):** no ORM. The schema is short, every amount column must stay TEXT (R1) and a schema lint test reads the SQL directly |
| **Workers Cache API** | Short-lived price snapshots, Coinbase token list, FX | Free, per data centre, not shared globally; never the only copy of anything |
| **Cloudflare Queues** | Webhook deliveries with retries, push sends | Free: 10,000 operations/day, 24 h retention |
| **Cron Triggers** | One-minute indexer, five-minute depth/FX, daily jobs (§12.11) | Free: 5 schedules per account |
| viem (HTTP transport, `batch: true`) | RPC: JSON-RPC batching sends many calls in **one** outbound request, which keeps each invocation under 50 | §12.1 |
| WebCrypto-based Web Push (VAPID) | Push notifications from a Worker | The Node `web-push` package needs Node crypto. **Decision (plan 7.6.1):** a small implementation in the repository (`apps/api/src/notify/webpush.ts`: RFC 8291 aes128gcm, RFC 8292 VAPID ES256), tested against RFC 8291 Appendix A |
| Sentry (`@sentry/cloudflare`, free developer plan) | Errors | §18.4 |

**Rule:** heavy computation runs on the user's device, not in a Worker. Workers fetch, verify and store; the wallet builds charts and balance timelines from the data the API returns (§12.9).

### 3.4 External providers

| Provider | Use | Cost model |
|---|---|---|
| **CDP Node (Base RPC)** | Primary RPC: reads, simulation, logs (max 1,000 blocks per `eth_getLogs`) | Free tier, paid above |
| **Alchemy (free)** | Secondary RPC; transfer history (`alchemy_getAssetTransfers`); Address Activity webhooks for money arriving from outside Pouch (§15.2) | Free: 30M compute units/month, 15 requests/s, 5 webhooks. Address Activity: up to 100,000 addresses per webhook, 500 per update; Base is listed as supported. ⚠ The Base network name in payloads is unconfirmed, so the Worker doesn't rely on it (T16b) |
| **CDP bundler (+ Paymaster)** | Bundler for smart-account userOps (EntryPoint v0.6). **No sponsorship at launch (L8)**; the Paymaster is used only if its USDC-gas mode is confirmed (§10.6) | Bundling free with CDP Node; sponsored gas would be gas × 1.07, billed monthly |
| **Circle Paymaster** (conditional) | Users pay gas in USDC; works only for EntryPoint v0.7/v0.8 accounts and EIP-7702 EOAs, **not** the Coinbase smart wallet (v0.6) | Paid by the user: gas + 10%. No account or API key |
| **Cloudflare (free plan)** | Pages (PWA, pay page), Workers (API, cron), D1, Queues, DNS for `usepouch.xyz` (L9) | $0. First upgrade: Workers Paid $5/month (§18.2) |
| **Pxxl** (pxxl.app) | Domain registrar for `usepouch.xyz` only (L6) | Domain renewal only |
| **CDP Embedded Wallets** | Email / Google wallets | $0.005 per wallet operation; first 5,000 per month free |
| **Coinbase Tokenized Stocks API** | Token list, feed map, multipliers, corporate actions | Free, no key, **no CORS** (server-side only) |
| **0x Swap API v2** | Aggregated routes | API key; server-side only |
| **Coinbase exchange-rates API** | FX rates (NGN, INR, PHP, ARS, KES, GHS, AED, EUR…) | Free, no key |
| **Chainalysis Sanctions Oracle + the Chainalysis free sanctions API** | Address screening. **Decision (plan 5.5.1):** the oracle on every check; the API too once the owner sets `SANCTIONS_API_KEY` | Free tiers |
| **Mainnet (L1) Ethereum RPC** | Basename / ENS resolution (CCIP-Read) | Any provider |
| **Etherscan v2 API** (optional) | Transfer-history backfill | **Base is paid tier only** |
| **DexPaprika / GeckoTerminal** (optional) | Faster first backfill of DEX price history | Free tiers |

---

## 4. The chain: Base

### 4.1 Networks

| Network | Chain ID | Public RPC | Transaction submission | Explorer | Use in Pouch |
|---|---|---|---|---|---|
| **Base mainnet** | `8453` (`0x2105`) | `https://mainnet.base.org` | `https://mainnet-sequencer.base.org` | basescan.org | Production |
| Base Sepolia | `84532` | `https://sepolia.base.org` | `https://sepolia-sequencer.base.org` | sepolia.basescan.org | Contract smoke tests only: **no Coinbase c-stocks exist on Sepolia** |
| Vibenet | `84538453` | `rpc.vibes.base.org`, `wss://rpc.vibes.base.org/ws` | n/a | chain.base.org/vibenet/explorer | Preview devnet; may be reset without notice; not used for Pouch |
| Local snapshot devnet | `8453` | `127.0.0.1:8545` | n/a | none | Optional: a private copy of mainnet state (~1.5 TB of disk) |

The public endpoints are rate limited, best effort and not for production (they returned `-32011 request limit reached` on `eth_getLogs` during research). Base has **no free public WebSocket** for mainnet. Pouch MUST use a paid RPC provider (§3.4).

### 4.2 Blocks, time and ordering (after the Denim upgrade)

Denim went live on Base mainnet on **5 November 2026 at 18:00 UTC**.

- **Block time: 200 ms.** Five full canonical blocks per second, each with its own hash, state root and receipts. Flashblocks no longer exist; their WebSocket endpoints shut down on 19 November 2026.
- **`block.number` advances 10× faster than before Denim.** Never use block counts as a clock. The `BLOCKHASH` window (256 blocks) is now about 51 seconds.
- **`block.timestamp` is still whole seconds,** so about five consecutive blocks share one timestamp. Millisecond time is `1000 × block.timestamp + timestampMillisPart` (0, 200, 400, 600 or 800), available:
  - onchain from the BaseTime predeploy `0x4200000000000000000000000000000000000030` (`timestampMs()`, `timestampMillisPart()`);
  - over RPC as `timestampMs` on blocks and `newHeads`, and `blockTimestampMs` on transactions and logs. These fields are omitted for pruned or pre-Denim data; never estimate them.
- **Ordering:** transactions in a block are ordered by priority fee. The sequencer and RPC providers see transactions in plaintext; there is no public mempool, but **front-running is possible**. The router's signed bounds and price bands are what protect users (§9).
- **One active sequencer** (a high-availability cluster with failover; status at status.base.org).

### 4.3 Finality

| Stage | Time | Meaning | Pouch uses it for |
|---|---|---|---|
| L2 inclusion ("unsafe" head) | ~200 ms | In a canonical Base block. Reorg probability "near 0%" (fewer than 0.00000002% of transactions ever reorged) | Showing **Paid / Received**; webhooks for payments under the shop's threshold |
| L1 batch inclusion ("safe" head) | ~2 minutes (observed lag ~43 s at research time) | Batch posted to Ethereum. No batched block has ever reorged | Indexer checkpoints |
| L1 finality ("finalized" head) | ~20 minutes (64 L1 blocks; observed ~17 min) | Ethereum has finalised the batch | `payment.settled` above the shop's threshold (default $1,000); accounting and reports |

Censorship resistance: a user can force a transaction in through `OptimismPortal` on Ethereum; deposits must be included within the sequencing window (3,600 L1 blocks, about 12 hours). Pouch does not build a forced-inclusion path at launch.

### 4.4 Fees

`totalFee = gasUsed × (baseFee + priorityFee) + l1DataFee + operatorFee`

| Parameter | Mainnet value |
|---|---|
| Block gas limit / target | 40,000,000 / 8,000,000 |
| EIP-1559 elasticity / denominator | 5 / 1000 (base fee moves at most +0.4% / −0.1% per block) |
| Minimum base fee | 5,000,000 wei (0.005 gwei) |
| L1 data fee | From the FastLZ-compressed transaction size, L1 base fee, blob base fee and scalars; read with `GasPriceOracle.getL1Fee(bytes)` at `0x420000000000000000000000000000000000000F` |
| Operator fee | 0 |
| Per-transaction gas cap | 2^24 (16,777,216), EIP-7825 since Azul |

Measured: a B20 `transfer` costs about **59,800 gas** and `transferWithMemo` about **61,400 gas** (to a fresh recipient). Users pay their own gas (L8, §10.6).

### 4.5 RPC methods Pouch relies on

| Method | Use |
|---|---|
| `eth_call`, `eth_estimateGas` | Reads; simulation of single calls |
| `eth_simulateV1` | Multi-call simulation with state overrides (e.g. simulating `approve` + `pay` from an undeployed smart wallet). Supported on Base; `pending` resolves to `latest` |
| `eth_getLogs` | Backfills. Keep ranges ≤ 1,000 blocks on CDP Node (≈ 200 s of chain time), ≤ 2,000 per Base guidance, ≤ 10,000 on paid Alchemy/QuickNode |
| `eth_subscribe("newHeads")`, `eth_subscribe("logs")` | Live indexing (replaces Flashblocks `newFlashblocks` / `pendingLogs`) |
| `eth_getTransactionReceipt` | Confirmation of external-wallet transactions |
| `eth_getBlockByNumber("safe" / "finalized")` | Confirmation depth for webhooks and reports |
| `wallet_*` (EIP-5792), `pm_*` (ERC-7677), `eth_sendUserOperation` | Wallet and paymaster (§10) |

`base_transactionStatus` and Flashblocks-era methods MUST NOT be used.

### 4.6 EVM features available on Base

- **Cancun:** `PUSH0`, `MCOPY`, `TSTORE`/`TLOAD` (transient storage, used by `ReentrancyGuardTransient`). `BLOBBASEFEE` always returns 1.
- **Prague (Isthmus):** EIP-7702 delegation, BLS12-381 precompiles, EIP-2935 block hashes.
- **Azul:** `CLZ`, the per-transaction gas cap, and **P-256 verification at `0x…0100`** (6,900 gas; RIP-7212 / EIP-7951), which makes passkey signatures cheap.
- **Base predeploys used by Pouch** (Appendix A): Multicall3, Permit2, CreateX (deterministic deployment), Safe singletons, ERC-4337 EntryPoints v0.6 and v0.7.

### 4.7 Upgrade timeline

| Upgrade | Mainnet | What changed that matters to Pouch |
|---|---|---|
| Beryl | 25 Jun 2026 | B20 introduced: factory, ERC-20 core, memo transfers, pause, PolicyRegistry (blocklist/allowlist), EIP-2612 permit, Asset and Stablecoin variants |
| Cobalt | 30 Sep 2026 | ERC-8056 scheduled multipliers, seize, union/intersect policies |
| Denim | 5 Nov 2026 | 200 ms blocks; BaseTime; transfers to a token's own address revert; **executor policy enforced on every transfer path**; inverted (NOT) policies |
| Everest | Planning, no date | "Base Transactions" (EIP-8430): native batching, sponsorship, gas in tokens, nonce-free transactions. Could later replace parts of the 4337 stack; nothing in Pouch depends on it |

Pouch MUST watch Base's upgrade announcements: B20 behaviour changes only at hardforks, and every hardfork needs a fork-test run against the new rules before activation.

---

## 5. The assets: c-stocks (B20) and USDC

### 5.1 What a c-stock is, technically

- A **c-stock** (e.g. AAPLc) is a Coinbase tokenized stock: a **B20 Asset token** on Base. B20 is Base's native token standard, an ERC-20 superset implemented as **Rust precompiles in the node**, not as per-token Solidity. Token logic changes only through hardforks.
- **Decimals: 8.** Every c-stock in the Coinbase API reports `decimals: 8`, and onchain `decimals()` returns 8. (B20 Assets allow 6–18; Stablecoins are fixed at 6.) Pouch MUST still read `decimals()` and reject any allowlisted token whose decimals differ from the API.
- **Address shape:** `0xB2` + 9 zero bytes (prefix) + 1 variant byte (`0x00` = Asset) + 9 bytes derived from `keccak256(deployer, salt)`. All c-stocks therefore start with `0xb2000000000000000000`. The shape proves only that an address is *a* B20 Asset, not that it is a Coinbase stock: **creating B20 tokens is permissionless**.
- **`eth_getCode` on a B20 token returns `0xef`** (a one-byte stub). Code that treats "has code" as "is a contract" will classify c-stocks as contracts; Pouch's recipient check (§12.5) MUST special-case B20 addresses using the factory.
- There is **no verified source** per token on Basescan. Interfaces come from base-std.
- Ticker convention: the underlying symbol plus a lowercase `c` (`TSLAc`, `BRK.Bc`). **Names and symbols are mutable onchain**: identify tokens only by address.

### 5.2 B20 functions Pouch uses

Full signatures, selectors and topics are in Appendix B.

| Group | Functions | Pouch usage |
|---|---|---|
| ERC-20 | `balanceOf`, `transfer`, `transferFrom`, `approve`, `allowance`, `decimals`, `totalSupply` | All settlement, in raw units |
| Memo | `transferWithMemo(to, amount, bytes32 memo)`, `transferFromWithMemo(from, to, amount, memo)` | Stock deliveries carry the payment memo. A zero memo is allowed |
| Pause | `isPaused(uint8 feature)`, `pausedFeatures()` | Pre-checks. `PausableFeature`: `TRANSFER = 0`, `MINT = 1`, `BURN = 2`, `SEIZE = 3` |
| Policy | `policyId(bytes32 scope)` on the token; `isAuthorized(uint64, address)`, `policyExists(uint64)` on the PolicyRegistry | Pre-checks for sender, receiver and **executor** |
| Multiplier (ERC-8056) | `uiMultiplier()`, `newUIMultiplier()`, `effectiveAt()`, `balanceOfUI(address)`, `toUIAmount(raw)`, `fromUIAmount(ui)` | Display and corporate-action detection |
| Detection | `IB20Factory.isB20(address)`, `isB20Initialized(address)` | Token list integrity, recipient check |
| Permit | `permit(...)` EIP-2612, `nonces`, `DOMAIN_SEPARATOR`, `eip712Domain` | **Not used** (see §5.4) |

### 5.3 Transfer checks and revert order

After Denim, B20 checks every transfer in this order. Each failure reverts with the named error.

| Step | `transfer` / `transferWithMemo` | `transferFrom` / `transferFromWithMemo` |
|---|---|---|
| 1 | `ContractPaused(TRANSFER)` | `ContractPaused(TRANSFER)` |
| 2 | `InvalidReceiver(to)`: `to` is zero **or the token itself** | `InvalidReceiver(to)` |
| 3 | `InvalidSender`: `msg.sender` is zero | `InvalidSender`: `from` is zero |
| 4 | `PolicyForbids(EXECUTOR, …)` on `msg.sender` | `InsufficientAllowance` |
| 5 | `PolicyForbids(SENDER, …)` on `msg.sender` | `PolicyForbids(EXECUTOR, …)` on `msg.sender` (even if it equals `from`) |
| 6 | `PolicyForbids(RECEIVER, …)` on `to` | `PolicyForbids(SENDER, …)` on `from` |
| 7 | `InsufficientBalance` | `PolicyForbids(RECEIVER, …)` on `to` |
| 8 | n/a | `InsufficientBalance` |

Consequences:

- **The router is checked as an executor.** Every time PouchRouter calls `transferFrom` (pulling the payer's stock) or `transfer`/`transferWithMemo` (delivering or returning stock), the token checks `TRANSFER_EXECUTOR_POLICY` against the router's address, and the sender and receiver policies against the router when it is sender or receiver. If Coinbase's policy ever blocks the router, every conversion of that stock fails. Pre-check this per stock (§12.5) and fork-test it (§17).
- **`approve()` is neither pause- nor policy-gated.** An allowance never proves a transfer will succeed.
- The receiving wallet is never consulted. Only the issuer's policy, the pause state and balances can stop a transfer.
- Observed policy: policy ID **5** on all three transfer scopes for RKTc and for **all 13 Tier 1 stocks** (checked 11 Dec 2026), behaving as a blocklist (`isAuthorized` true for arbitrary addresses, fresh contracts and Permit2). Policy IDs can differ per token and change at any time (`PolicyUpdated` event).

PolicyRegistry details: `isAuthorized` **never reverts**, even for a policy that does not exist, so call `policyExists` first. Policy types are `BLOCKLIST`, `ALLOWLIST`, `UNION`, `INTERSECT` (2–4 children); since Denim a policy ID with bit 63 set is the inverse (NOT) of the base policy. Policy `0` is `ALWAYS_ALLOW`.

### 5.4 Approvals: permit and Permit2

- **B20 `permit` accepts EOA signatures only; ERC-1271 contract signatures are not supported.** Pouch's main wallets are smart accounts, so permit is useless for them; they batch `approve` + router call in one atomic userOp instead.
- B20 does **not** support ERC-3009 `transferWithAuthorization`.
- **Permit2** (`0x000000000022D473030F116dDEE9F6B43aC78BA3`) works in practice with c-stocks (approvals to it exist onchain and policy 5 authorises it), subject to the executor policy. Pouch does not use Permit2 at launch: exact `approve` per payment is simpler to reason about and to show to the user.
- **Decision:** smart wallets: `approve(router, exactAmount)` + router call in one atomic batch. External EOAs without batching: two transactions, and if the second fails the wallet offers a reset-to-zero approval (product §10.1).

### 5.5 Multipliers (ERC-8056) and corporate actions

- Balances **never rebase**. `balanceOf`, transfer amounts, allowances, `totalSupply` and `Transfer` events are always **raw**.
- `uiMultiplier()` is an absolute WAD value (1e18 = 1.0); a stored 0 reads as 1e18; maximum `type(uint128).max`.
- **Shares (UI amount)** = `raw × uiMultiplier / 1e18`, rounded down. `toUIAmount` → `fromUIAmount` can lose 1 unit in the last place, so Pouch never round-trips amounts that matter.
- **Scheduled updates:** the issuer calls `updateUIMultiplier(newMultiplier, effectiveAt)` (usually wrapped in `announce(...)`). `effectiveAt` must be strictly in the future; only one pending update can exist. The new value applies **lazily** once `block.timestamp >= effectiveAt`: no event and no storage write at that moment.
  - A pending update exists iff `effectiveAt() > block.timestamp`. **Never test `effectiveAt() == 0`.**
  - `newUIMultiplier()` is the pending value.
  - `UIMultiplierUpdateCancelled(cancelledMultiplier, cancelledEffectiveAt)` revokes it.
  - `updateMultiplier(uint256)` is a deprecated instant path that also clears a pending update.
- **Events to index:** `UIMultiplierUpdated(uint256 oldMultiplier, uint256 newMultiplier, uint256 effectiveAtTimestamp)` (no indexed fields), `UIMultiplierUpdateCancelled`, `Announcement(address indexed caller, string id, string description, string uri)`, `EndAnnouncement(string id)`. Ignore the deprecated `MultiplierUpdated`. (Base docs disagree on whether `Announcement` has the `caller` field; take it from the base-std ABI.)
- **Lifecycle of a corporate action:**
  1. Coinbase announces (the API shows `CORPORATE_ACTION_STATUS_ANNOUNCED`; splits often get a `:pre` announcement weeks ahead).
  2. Mint and redeem pause offchain and the **OracleRegistry sets `paused = true`** for the token, freezing its NAV feed.
  3. **Transfers are not paused.** The token keeps trading on DEXs.
  4. At `effectiveAt` the new multiplier applies (for dividends this is often immediate: `announced_at == applied_at`).
  5. The registry is unpaused once price × new multiplier lines up with the frozen value, so the token price stays continuous.
- Dividends are not paid in cash: net proceeds (after a 5% distribution fee on the gross and 30% US withholding, unless a treaty reduces it) are reinvested by raising the multiplier.
- Example observed: SNDKc 8-for-1 split, announced 30 Oct 2026, scheduled 19 Nov, applied 20 Nov 2026 05:00 UTC, multiplier 1 → 8.

### 5.6 USDC on Base

| Property | Value |
|---|---|
| Address | `0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913` |
| Decimals | **6** |
| Issuer | Circle (native USDC, FiatToken v2.x proxy) |
| Issuer powers | Blacklist addresses, pause, upgrade the implementation |
| Extras | EIP-2612 `permit`, EIP-3009 `transferWithAuthorization` (not used by Pouch) |
| Memo | None. Cash deliveries are identified by the router's `PaymentExecuted` event |

USDC is shown as **Cash (USD)** at a fixed $1.00. Pouch does not model a depeg; if Circle blacklists an address, its transfers revert like a B20 policy failure.

### 5.7 The token allowlist

The allowlist decides what Pouch shows and what the router accepts.

| List | Source | Checks before a token is added | Where it is enforced |
|---|---|---|---|
| **Supported c-stocks** | `GET /v1/tokenized-stocks` (all pages, `page_size=500`) | `IB20Factory.isB20` and `isB20Initialized` true; `decimals() == 8` and equals the API; symbol and name match the API; the address appears in the Coinbase TokenFactory's creation history (⚠ how to read this is unverified; see §20) | Router `tokenAllowed` (timelocked) and the wallet |
| **Convertible c-stocks** | Supported c-stocks that have a NAV feed in `/nav-feeds` **and** a USDC pool above the depth threshold | Feed checks in §7.1 | Router `feedOf(token)` (timelocked) |
| **USDC** | Constant | n/a | Router constant |
| **Other assets** (ETH, major stablecoins) | Curated by Pouch | Manual review | Wallet only (Send out); never accepted by the router |

Everything else is **unrecognised**: hidden in the wallet, never priced, never approved, never sent (product §10.5).

Facts about the API to respect: it returns **488** tokens (236 with a circulating supply) on 10 Dec 2026, sorted with positive-supply tokens first; `nav_price` is present on only 13; `/nav-feeds` lists **14** feeds, one of which (`0xb200000000000000000000c85a31389D71F3ecfb`, Chainlink "Coinbase COIN") is **not** in the token list and MUST be ignored. Always join feeds to tokens **by address**.

---

## 6. Hard rules

These rules protect users' money. Each is a **MUST**. Every pull request that touches amounts, prices, addresses, signing or contracts is reviewed against this list, and §17 names the test that enforces each rule.

### 6.1 Units and decimals

| Quantity | Unit in code | Decimals | Example: one whole unit |
|---|---|---|---|
| c-stock amount | raw token units | **8** | `100_000_000` |
| USDC amount | raw units | **6** | `1_000_000` = $1.00 |
| Chainlink NAV price | USD per **whole token** (not per share) | **8** | `250_00000000` = $250.00 |
| Sequencer feed answer | 0 = up, 1 = down | 0 | n/a |
| Multiplier (`uiMultiplier`) | shares per token, WAD | **18** | `1e18` = 1.0 |
| Shares (UI amount) | raw × multiplier ÷ 1e18 | **8** (same as the token) | `100_000_000` = 1 share |
| ETH (gas, "Other assets") | wei | 18 | `1e18` |
| Basis points | integer | n/a | `150` = 1.50% |
| Aero pool fee | pips (millionths) | n/a | `500` = 0.05% |
| `sqrtPriceX96` | Q64.96 fixed point | n/a | see §8.4 |
| USD amounts offchain | integer **micro-dollars** (same scale as USDC) | 6 | `1_000_000` = $1.00 |
| Timestamps in contracts | unix **seconds** (`block.timestamp`) | n/a | |
| Timestamps offchain | unix **milliseconds** or ISO-8601 UTC | n/a | |

**R1. Integers only.** Every amount, price and multiplier is an integer (`uint256` in Solidity, `bigint` in TypeScript, and in the database a **decimal string in a TEXT column**, because SQLite/D1 integers are only 64-bit and its REAL type is floating point). JavaScript `number` and floating point MUST NOT touch an amount. JSON carries amounts as **decimal strings** of raw units.

**R2. Every field names its unit.** API fields, variables and database columns end with their unit: `rawAmount`, `sharesAmount`, `usdcRaw`, `usdMicros`, `priceE8`, `multiplierWad`, `bandBps`. A field called just `amount` is a bug.

**R3. Read decimals, never assume them.** At startup and whenever the allowlist changes, read `decimals()` for every token and refuse to run if a c-stock is not 8 or USDC is not 6.

**R4. Shares are for display only.** Settle, sign, store and compare in **raw** units. Convert to shares only at the edge (UI, receipts). Never round-trip shares → raw → shares for an amount that will be signed. A request written in shares is converted to raw **once**, when the request is created, and stored raw (product §4.2.6).

**R5. The multiplier is already inside the NAV price.** `value = raw × priceE8`. Never multiply a token-level price by the multiplier again. Per-share price is `priceE8 × 1e18 / multiplierWad` and is for display only.

### 6.2 Arithmetic

With `b` = raw c-stock (1e8), `p` = NAV price (1e8 USD per token), `m` = multiplier (1e18), `u` = USDC (1e6):

| Quantity | Formula (integer) | Rounding |
|---|---|---|
| Value of a holding in USDC units | `u = b × p / 1e10` | down |
| Raw tokens needed to raise `u` USDC at price `p` | `b = ceil(u × 1e10 / p)` | **up** |
| Shares (display) | `s = b × m / 1e18` | down |
| Raw from shares (request creation only) | `b = ceil(s × 1e18 / m)` | up |
| Execution price of a fill (USD per token, 1e8) | `px = usdcOut × 1e10 / rawIn` (sell) or `usdcIn × 1e10 / rawOut` (buy) | down for sells, up for buys |
| Pouch fee (L3) | `fee = ceil(base × feeBps / 10_000)`, `feeBps = 50`; `base` = raw amount of the fee token that the transaction moves (§9.5a) | **up** (in Pouch's favour by at most 1 unit of the fee token) |
| Band check (sell) | `px × 10_000 >= ref × (10_000 − bandBps)` | n/a |
| Band check (buy) | `px × 10_000 <= ref × (10_000 + bandBps)` | n/a |
| Signed maximum for a sell leg | `maxIn = ceil(neededRaw × (10_000 + toleranceBps) / 10_000)` | up |

Worked check: 1 AAPLc (`b = 1e8`) at $250 (`p = 250e8`): `u = 1e8 × 250e8 / 1e10 = 250e6` = $250.00. ✔

**R6. Round against the user only by the smallest unit, and never against the recipient.** Amounts taken from the payer round up; amounts delivered to the recipient are exact; amounts shown as "you receive at least" round down.

**R7. Multiply before dividing; check overflow.** Solidity 0.8 checks overflow; use `Math.mulDiv` (OpenZeppelin) for `a × b / c` with full 512-bit precision. In TypeScript, `bigint` cannot overflow but MUST be range-checked against `2^256 − 1` before encoding.

**R8. Per-transaction value caps are a backstop against unit errors.** The router rejects any leg whose USDC value exceeds a hard cap (launch: $10,000), so a 100× decimal bug cannot drain a wallet.

### 6.3 Addresses and tokens

**R9. Identify tokens only by address.** Never resolve a ticker to an address from user input or from onchain `symbol()`. The allowlist (§5.7) is the only map.

**R10. Store addresses lowercase, display them EIP-55 checksummed.** Validate every user-entered address with a checksum check when mixed-case; reject anything that is not exactly 20 bytes.

**R11. Never send to an address Pouch knows is a token, a pool, the router, the zero address or a known contract that can't hold funds.** B20 tokens revert sends to themselves since Denim; Pouch blocks the rest before signing (§12.5).

**R12. Chain ID 8453 is checked everywhere.** EIP-712 domains, wallet connections, QR codes (`@8453`) and quotes carry the chain ID; anything else is refused with "This is for another network."

### 6.4 Prices and time

**R13. Never settle a conversion against a frozen, stale, paused or non-positive price.** The router checks `answer > 0`, `updatedAt` freshness, the sequencer feed and (offchain) the OracleRegistry pause before every conversion leg (§7).

**R14. Contracts measure time with `block.timestamp` (seconds), never block numbers.** Blocks are 200 ms; any block-count delay is 10× shorter than it was before Denim.

**R15. Never decide the market is open from feed freshness alone.** Use the session calendar **and** freshness (§7.4).

**R16. Every quote expires.** Quotes carry a `deadline` (default 30 s) that the router enforces.

### 6.5 Signing and transactions

**R17. Only the user's signature moves funds.** No Pouch key can move user funds. The router has no function that moves tokens from anyone but `msg.sender`.

**R18. What you see is what you sign.** The wallet builds every preview by decoding the calldata it is about to sign (§10.8). A preview built from server-supplied text is a bug.

**R19. Exact approvals only.** Approve exactly the amount a payment can pull, to the router only, in the same atomic batch when the wallet supports it. Never `type(uint256).max`. Never approve 0x Settler.

**R20. Exactly once.** Every value-moving call carries a `paymentId`. The router accepts a payment once: its exactly-once key is `paymentKey(paymentId, recipient, deliveredToken, deliveredAmount)` (for `swap`: the caller, the bought token and 0), so nobody can use up someone else's `paymentId` without making that exact payment (security review, 11 Dec 2026). A retry reuses the same `paymentId` and terms; the client checks `paymentExecuted(paymentKey(...))` before allowing one (§11.5). Offchain, a payment or request counts as paid only when the event's `paymentId`, recipient, delivered token and amount all match (§15.4).

**R21. Simulate before signing, enforce after.** Every transaction is simulated against the latest block before the user is asked to sign, and the same checks run in the router.

**R22. Simulation is not proof.** A successful simulation never marks anything paid. Only an indexed onchain event does.

### 6.6 Keys, secrets and data

**R23. No hot key can touch user funds or change the router.** Admin actions go through a Safe multisig and a 48-hour timelock (§9.7). With one operator (L2), the Safe's signer keys live on separate devices, never on a server or in a browser profile used for everyday browsing. Server keys exist only for webhooks, push and API signing.

**R24. API keys stay server-side.** 0x, CDP bundler/Paymaster (its key is in the URL), RPC and Coinbase calls go through Pouch's backend. The browser never sees a provider key.

**R25. No personal data in external requests.** Wallet addresses are sent to third parties only where needed (sanctions screening, RPC); names, emails and IPs never are.

---

## 7. Prices, oracles and market state

### 7.1 Chainlink NAV feeds

| Property | Value |
|---|---|
| Interface | `AggregatorV3Interface` proxy: `latestRoundData()`, `getRoundData(uint80)`, `decimals()` (= 8), `description()` (e.g. "Coinbase NVDA", "Coinbase ANT / USD"), `version()` (= 6) |
| What the answer is | **Token price** = underlying equity price × current multiplier, in USD per whole token, 8 decimals. A total-return reference value, not an execution price. Comes from Chainlink's 24/5 equity data streams, never from DEX trading of the token |
| Update triggers | 0.5% deviation or a 24-hour heartbeat, **only while US equity sessions are running** |
| Sessions covered | `us_equities_24/5`: pre-market 04:00–09:30 ET, regular 09:30–16:00, post-market 16:00–20:00, overnight 20:00–04:00 (overnight price is an EMA). Not updated at weekends or on US market holidays. (Chainlink's pages disagree on the weekend boundary, "Fri 20:00–Sun 20:00 ET" vs "17:00 Fri to 18:00 Sun ET"; ⚠ observe live, §20) |
| When closed | Holds the last value; `updatedAt` stops advancing |
| Corporate actions | Frozen while the OracleRegistry `paused` flag is set (§7.3) |
| Market status signal | **None.** Holidays, halts and circuit breakers are not flagged |
| Risk category | ANTc and GOOGLc feeds "low"; the other twelve "custom". Product type `primaryTokenizedPrice` |
| Issuer risk | Not reflected: insolvency, custody failure or a halt in redemptions do not move the feed |

Feed addresses are in Appendix A.3. The feed map is pinned in the router (`feedOf[token]`) and changes only through the timelock (§9.7).

**Before a feed is mapped** (offchain, then reviewed): `decimals() == 8`; `description()` names the stock's ticker; the Coinbase `/nav-feeds` entry matches the token address; the feed answer is within 5% of the DEX price; the token exists in the token list (the COIN feed fails this).

**Reading a feed (onchain and offchain):**

```solidity
(uint80 roundId, int256 answer, , uint256 updatedAt, ) = feed.latestRoundData();
require(answer > 0, BadPrice());
require(block.timestamp - updatedAt <= maxAge, StalePrice());   // maxAge = allowClosed ? closedMaxAge : liveMaxAge, stored in the router (§7.4)
```

Chainlink notes that overnight sessions can occasionally produce zero or nonsensical values with fresh timestamps. The price engine therefore also checks **continuity**: a new answer more than 10% away from the previous round and from the DEX TWAP marks the stock PAUSED until a human reviews it.

**History.** `roundId = (phaseId << 64) | aggregatorRoundId`. Round IDs are not contiguous across phases. To backfill, walk `getRoundData` backwards in the current phase until it reverts, then step to the previous phase. At research time ANTc was in phase 1 and the other feeds in phase 2.

Chainlink asks integrators to contact them (chainlink_data_feeds@smartcontract.com) before integrating these feeds in production.

### 7.2 L2 sequencer uptime feed

Address `0xBCF85224fc0756B9Fa45aA7892530B47e10b6433`, 0 decimals. `answer == 0` means the sequencer is up, `1` means down; `startedAt` is when the status last changed.

```solidity
(, int256 status, uint256 startedAt, , ) = sequencerFeed.latestRoundData();
require(status == 0, SequencerDown());
require(block.timestamp - startedAt > GRACE_PERIOD, GracePeriodNotOver()); // GRACE_PERIOD = 3600 s
```

The router runs this check before any conversion leg. Transfers with no conversion skip it.

### 7.3 OracleRegistry (corporate-action pause)

Address `0x3f3E8cf41cdd3b1D118c16471aB0113DfDDd5CaD` (verified source on Sourcify; Solidity 0.8.30; OpenZeppelin AccessControl; not a proxy).

| Member | Meaning |
|---|---|
| `getOracleParams(address token) view returns (uint256 multiplier, bool paused)` | `multiplier` is read live from the token (WAD); `paused` is set by Coinbase while a corporate action is in progress |
| `event OraclePausedSet(address indexed token, bool paused)` | Index this to detect freezes as they happen |
| `setOraclePaused(address, bool)` | `PAUSER_ROLE` only |

This pause freezes the **feed** only. The token's own pause (`isPaused(TRANSFER)`) is separate and stops transfers. The router reads `getOracleParams(token).paused` before every conversion and reverts `OraclePaused` if set.

### 7.4 Market state algorithm

The price engine computes a state per stock every block batch (at most once per second) and on every relevant event. The router repeats the safety-relevant parts.

```text
state(token):
  if token not allowlisted                               -> HIDDEN
  if isPaused(TRANSFER)                                  -> PAUSED (no transfers, no conversions)
  if no feed or maxSafeSizeUsd(token) < $50              -> UNPRICED (transfers only)
  if registry.paused(token)                              -> PAUSED (conversions)
  if pending multiplier: effectiveAt() > now and
       effectiveAt() - now < 2 h                         -> PAUSED (conversions)
  if sequencer down or within grace period               -> PAUSED (conversions, all stocks)
  if continuity check failed                             -> PAUSED (conversions)
  if calendar says session open and
       now - updatedAt <= LIVE_MAX_AGE (default 26 h)    -> LIVE
  else                                                   -> CLOSED
```

- **Session calendar:** NYSE holiday and early-close calendar (maintained in config, reviewed yearly), plus the 24/5 session boundaries above.
- **Why freshness alone isn't enough:** the heartbeat is 24 hours, so a feed can be legitimately unchanged for hours while sessions are open (observed: AAPLc 10.8 h old in pre-market). Conversely, a fresh timestamp does not prove the market is open.
- **Router-side freshness:** the router stores the maximum ages itself and checks every feed read against them: `liveMaxAge` (26 h) for LIVE pricing and `closedMaxAge` (4 days) for CLOSED pricing. Both change only through the 48-hour timelock, never above 7 days (§9.7). No age is passed in a call, so a buggy or compromised quote can't loosen it. For CLOSED pricing the feed is expected to be old (up to ~3.5 days over a long weekend), so the router also requires the **DEX TWAP check** (§8.5) and the closed band. Older than 4 days, conversions are refused.

### 7.5 DEX price, TWAP and depth

- **Spot:** `slot0().sqrtPriceX96` of the stock's Aero pool (§8.4 for the maths).
- **TWAP:** `pool.observe([1800, 0])` → arithmetic mean tick over 30 minutes = `(tickCumulative[1] − tickCumulative[0]) / 1800`, then price from the tick. Observations are written at most once per block **timestamp** (whole seconds), so the 5,401-slot buffer seen on the NVDAc and AAPLc pools covers at least 90 minutes. The engine checks `observationCardinality` per pool; below 2,000 it calls `increaseObservationCardinalityNext` (a one-off gas cost Pouch pays) or marks the pool unusable after hours.
- **Depth model:** for each pool, the largest USD trade with price impact ≤ 1% (`maxSafeSizeUsd`), computed by quoting exact-input sells and buys at increasing sizes through the Metaquoter (binary search, 8 steps), refreshed every 10 seconds and on every `Swap` event that moves the price more than 0.25%.
- **Gap:** `gapBps = |dexSpot − ref| × 10_000 / ref`, shown in previews and used for the closed band.

### 7.6 Price engine output

Per stock, computed on demand, cached in the Workers Cache API for up to 10 seconds, and served to the quote service and UI:

```json
{
  "token": "0xb200000000000000000000c2e324d24d7eecd1fb",
  "state": "LIVE",
  "refPriceE8": "25012000000",
  "refUpdatedAt": 1765372800,
  "refRoundId": "36893488147419103232",
  "dexSpotE8": "24998000000",
  "dexTwapE8": "25003000000",
  "gapBps": 6,
  "maxSafeSizeUsdMicros": "3200000000",
  "multiplierWad": "1000000000000000000",
  "pendingMultiplier": null,
  "tier": 1,
  "computedAt": 1765372801234
}
```

---

## 8. Liquidity and swap execution

### 8.1 Where the liquidity is

The liquid c-stock pools are on **Aero Slipstream**, the concentrated-liquidity deployment launched by Dromos Labs (the Aerodrome team) around 21–22 October 2026. It has its **own factory, router and quoter**, separate from the older Aerodrome Slipstream contracts. **Pouch targets the Aero contracts.**

| Pool (checked onchain 10 Dec 2026) | Address | Factory | Tick spacing | token0 / token1 | Approx. TVL | Approx. 24h volume |
|---|---|---|---|---|---|---|
| NVDAc / USDC | `0xF668e21993f0ACd7ab00BB1cFbAeD0df28A3C8EC` | Aero `0x9CB2…7a76` | 10 | USDC / NVDAc | $4.3M | $38–41M |
| AAPLc / USDC | `0xF5FCB9CDAFcE67d50AfEf298F88E709d2B946BA6` | Aero `0x9CB2…7a76` | 10 | USDC / AAPLc | $280k | $4.5M |

- **USDC is token0** in every c-stock/USDC pool, because `0x8335…` sorts below `0xb200…`. Selling stock for USDC is therefore `zeroForOne = false`; buying stock is `zeroForOne = true`.
- Smaller pools exist on the legacy Aerodrome Slipstream factories (e.g. NVDAc/USDC `0x853F5f1B92b16714Fe6CDA67CAad0856B83C7ab9`, ~$250k), Uniswap v3/v4 (all under ~$75k) and minor venues. Pouch ignores them at launch; 0x may route through them.
- **Pool discovery:** for each convertible stock, call `getPool(USDC, token, tickSpacing)` on the Aero factory for every enabled tick spacing (1, 10, 50, 100, 150, 200, 250) and pick the pool with the most in-range liquidity. Confirm with `factory.isPool(pool)`. The chosen pool per stock is part of the timelocked config, so a newly created thin pool can't be swapped in silently.
- ⚠ The Aero factory has two `getPool` overloads, `(address,address,int24)` and `(address,address,uint24)`; call the `int24` one by explicit selector.

### 8.2 Aero contracts

| Contract | Address | Use |
|---|---|---|
| CL factory | `0x9CB220581b91b0C83223012FE69688b92aD07a76` | `getPool`, `isPool` |
| SwapRouter | `0x9Ee35Bf1bd69a03c6F0393582030fCe8Bb93D418` | Swaps (bound to this factory; checked onchain) |
| Metaquoter | `0x1dDfeC5058180C207F55BB77D95AcDd0d8227868` | Quotes (offchain `eth_call`) |
| Dynamic swap fee hook | `0xC0ed888AfE87ed1AcF01D9f19bB850159e3ce434` | Explains the fee |
| MEV tax module | `0x29F12cE5Be3D88b56D245B7f4E969C518F799a4a` | Explains extra cost at high priority fees |
| Pool implementation | `0x1642634C8CB1C9f1B84c9a1a08534F8c3F4E89f8` | Pools are ERC-1167 clones of it |

The Aero code is under the "Dromos Restricted Use License"; Pouch calls these contracts and never copies their code.

### 8.3 Router interface (SwapRouter)

Same as Uniswap v3 except `int24 tickSpacing` replaces `uint24 fee`:

```solidity
struct ExactInputSingleParams {
    address tokenIn; address tokenOut; int24 tickSpacing; address recipient;
    uint256 deadline; uint256 amountIn; uint256 amountOutMinimum; uint160 sqrtPriceLimitX96;
}
struct ExactOutputSingleParams {
    address tokenIn; address tokenOut; int24 tickSpacing; address recipient;
    uint256 deadline; uint256 amountOut; uint256 amountInMaximum; uint160 sqrtPriceLimitX96;
}
function exactInputSingle(ExactInputSingleParams calldata) external payable returns (uint256 amountOut);
function exactOutputSingle(ExactOutputSingleParams calldata) external payable returns (uint256 amountIn);
// Multi-hop: exactInput / exactOutput with path = token(20) | int24 tickSpacing(3) | token(20) ...
// (exactOutput paths are written in reverse: tokenOut first)
```

**Exact-output is supported**, which is what makes "sell exactly enough stock to deliver $200" possible (product §2.2).

### 8.4 Pool interface and price maths

- `slot0()` returns **six** fields: `(uint160 sqrtPriceX96, int24 tick, uint16 observationIndex, uint16 observationCardinality, uint16 observationCardinalityNext, bool unlocked)`. (Uniswap v3 returns seven; decoding with a Uniswap ABI is wrong.)
- `observe(uint32[] secondsAgos) returns (int56[] tickCumulatives, uint160[] secondsPerLiquidityCumulativeX128s)`, Uniswap v3 semantics.
- `fee()` in pips, `liquidity()`, `tickSpacing()`, `token0()`, `token1()`, `factory()`.
- Swap callback (direct pool calls): `uniswapV3SwapCallback(int256 amount0Delta, int256 amount1Delta, bytes data)`; validate `msg.sender` with `factory.isPool(msg.sender)`.

Price of the stock in USDC with USDC as token0:

```text
P_raw     = (sqrtPriceX96 / 2^96)^2          // token1 raw units per token0 raw unit
          = stock raw per USDC raw
priceE8   = 10^(8 + 8 - 6) / P_raw           // USD per whole token, 8 decimals
          = 1e10 × 2^192 / sqrtPriceX96^2    // compute with mulDiv, no floats
```

From a tick: `P_raw = 1.0001^tick` (offchain, using a tick-math library, not floats). Example: the NVDAc pool's tick at research time was about −2,409, i.e. `P_raw ≈ 0.786`, so `priceE8 ≈ 1e10 / 0.786 ≈ 12.7e9` → **≈ $127.2 per token**.

### 8.5 Fees and why quotes can differ from execution

The Aero pools use a **dynamic swap fee**:

- `fee = min(baseFee + |currentTick − TWAPtick(600 s)| × K / 1e6, feeCap)`, charged on the **input** amount. Base fee ≤ 3%, cap ≤ 5%.
- The fee is computed on the **first swap of each block** and reused for the rest of that block.
- An **MEV tax** is added when a transaction's priority fee is above an adaptive "retail" threshold.
- Observed fee readings: NVDAc pool ~0.03–0.11%; AAPLc pool ~0.04–0.47%. They move all the time.

Consequences for Pouch:

1. A quote from `eth_call` can differ from execution (a different block, other swaps first, a different fee). Every leg carries a signed bound (`amountInMaximum` / `amountOutMinimum`) and the router checks the band against the reference, so a worse fill reverts rather than costing the user.
2. Pouch submits with a **modest priority fee** (the wallet/bundler default), never an aggressive one, to stay under the MEV-tax threshold.
3. A price manipulation raises the fee for the rest of that block, which makes manipulation more expensive.
4. The 0.5% tolerance between the needed amount and the signed maximum (product §7.3) covers normal fee movement.

### 8.6 Quoting

Off-chain, with `eth_call` against the latest block:

```solidity
// Metaquoter (non-view, revert-based; call with eth_call)
quoteExactOutputSingleV3(address pool, address tokenIn, uint256 amountOut, uint160 sqrtPriceLimitX96)
    returns (uint256 amountIn, uint160 sqrtPriceX96After, uint32 initializedTicksCrossed);
quoteExactInputSingleV3(address pool, address tokenIn, uint256 amountIn, uint160 sqrtPriceLimitX96)
    returns (uint256 amountOut, uint160 sqrtPriceX96After, uint32 initializedTicksCrossed);
quoteExactInput(address[] pools, address tokenIn, uint256 amountIn);
quoteExactOutput(address[] pools, address tokenIn, uint256 amountOut);
```

With a price limit set, an exact-output quote can return a **partial fill**. Pouch quotes with no price limit and enforces bounds itself.

### 8.7 0x Swap API (optional aggregator)

| Item | Detail |
|---|---|
| Endpoints | `GET https://api.0x.org/swap/allowance-holder/price` and `/quote` (Permit2 variants exist; not used) |
| Headers | `0x-api-key`, `0x-version: v2` |
| Params | `chainId=8453`, `sellToken`, `buyToken`, `sellAmount` **or** `buyAmount` (exact-out, since May 2026), `taker` (= PouchRouter), `txOrigin` (the user's address), `recipient` (= PouchRouter), `slippageBps`, `swapFeeRecipient`, `swapFeeBps`, `swapFeeToken` (= USDC) |
| Response | `transaction{to, data, gas, value}`, `buyAmount`, `minBuyAmount` (exact-in) or `maxSellAmount` (exact-out), `fees{integratorFee, zeroExFee, gasFee}`, `issues{allowance, balance, simulationIncomplete}`, `route`, `zid` |
| Contracts | AllowanceHolder `0x0000000000001fF3684f28c67538d4D072C22734` (`exec(operator, token, amount, target, data)`). Settler changes over time: look up the current one with `ownerOf(2)` on the registry `0x00000000000004533Fe15556B1E086BB1A72cEae`. **Never approve Settler** |
| Aero support | 0x-settler includes the Aero factory (fork ID 50) and the legacy Slipstream factories |
| Plan | Standard: ~5 requests/s; a 0.15% 0x fee on select tokens (`zeroExFee`); 0x keeps positive surplus |
| **RWA gating** | 0x blocks real-world-asset tokens by default. The team must accept 0x's RWA terms in the dashboard, and must geo-block US and sanctioned users. Errors: `XSTOCKS_NOT_AUTHORIZED` (403), `BUY_TOKEN_NOT_AUTHORIZED_FOR_TRADE` / `SELL_TOKEN_NOT_AUTHORIZED_FOR_TRADE` (422), `TAKER_NOT_AUTHORIZED_FOR_TRADE`. ⚠ Whether c-stocks are gated is unverified |

**Decision (plan 1.7.4, 11 Dec 2026): router v1 has no 0x route.** Aero direct is the only route, for every conversion. The router is immutable, so a 0x code path would have to ship untested against a real RWA-gated quote (T10 open) or never; Aero already carries about 97.5% of c-stock volume, and nothing in Pouch depends on 0x. A later router version can add it; the text below describes how, for that version.

How a later router could use a 0x quote: a 0x code path approves AllowanceHolder for exactly `sellAmount`, calls `transaction.to` with `transaction.data`, then resets the allowance to zero. Before signing, the quote service decodes `transaction.data` and checks that the `target` inside `exec(...)` is the current or previous Settler from the registry.

### 8.8 Routing rules

| Action | Legs | Mode | Route |
|---|---|---|---|
| Send / Pay, recipient wants cash | stock → USDC (one leg per stock) | exact-output | Aero direct |
| Send / Pay, recipient wants a stock | stock → USDC → stock, or USDC → stock | exact-output on the buy leg, exact-output sell for exactly what the buy needs + fee | Aero direct |
| Send / Pay, same asset | none | transfer | `send()` |
| Buy | USDC → stock | exact-input + `minOut` | Aero direct or 0x |
| Sell | stock → USDC | exact-input + `minOut` | Aero direct or 0x |
| Swap | stock → USDC → stock | exact-input + `minOut` | Aero direct (two legs) or 0x |

The USDC in the middle of a two-leg route never leaves the router during the transaction.

---

## 9. Smart contracts: PouchRouter

### 9.1 Contracts Pouch deploys

| Contract | Purpose | Upgradeable |
|---|---|---|
| `PouchRouter` | The single entry point for every value movement: `pay`, `swap`, `send` | **No.** Immutable code; a new version is a new address that the wallet switches to |
| `TimelockController` (OpenZeppelin) | Owner of the router's configuration; 48-hour minimum delay | No |
| Admin Safe (2-of-3) | Proposes and executes timelocked changes; calls `rescue` | n/a |
| Guardian Safe (1-of-1 at launch) | Can **pause** new payments instantly; cannot unpause, change config or move tokens | n/a |
| Treasury Safe (2-of-3, same signers as admin) | Receives Pouch fees (USDC and c-stocks) and rescued tokens | n/a |

**Signers with one operator (L2).** The owner holds all keys, on three separate devices: (1) a phone wallet, (2) a laptop wallet in a browser profile used only for Pouch admin, (3) a key whose recovery phrase is written down and kept offline, used only to replace a lost device. Any two can act; one lost or compromised device can't. The guardian key (pause only) lives on the phone so a pause takes seconds. A hardware wallet should replace (2) when affordable. When people join, they replace device keys one by one through the Safe's owner management.

There are **no separate adapter contracts.** The Aero route is an internal code path in the router (no `delegatecall`, no arbitrary external call): the router calls the pool pinned for each stock directly. What is allowlisted and timelocked is that *data*: the pool and the feed per stock. Router v1 has no 0x route (§8.7).

### 9.2 Design principles

1. **Holds nothing between transactions.** Every token the router touches ends the transaction at the balance it started with (the no-change invariant). It never relies on a zero balance, so a stray deposit can't block payments (product §10.6).
2. **`msg.sender` is the payer.** Funds are pulled only from `msg.sender`, so nobody can spend another user's approval.
3. **Every bound is signed by the payer** (inside the calldata the wallet decodes and shows): `maxIn` per leg, exact delivery or `minOut`, bands, after-hours consent, deadline.
4. **Bounds that are not signed are constants or timelocked config:** fee rate, maximum band widths, per-leg value cap, feed map, pool map, token allowlist. A compromised quote service can't raise them.
5. **Checks, effects, interactions**, plus `ReentrancyGuardTransient` on every external entry point.
6. **Every external call goes to a known address:** allowlisted tokens, the pinned pool per token, the pinned feed per token, the sequencer feed, the OracleRegistry, the Aero factory (`isPool`) and Base's B20 factory and PolicyRegistry precompiles (configuration checks).

### 9.3 Storage

```solidity
mapping(bytes32 => bool) public paymentExecuted;            // exactly-once, by paymentKey (R20)

struct TokenConfig {
    bool    allowed;        // c-stock on the Coinbase allowlist
    bool    convertible;    // has a feed and a pool
    address feed;           // Chainlink NAV proxy
    address pool;           // Aero c-stock/USDC pool (USDC is token0)
    uint64  maxLegUsdc;     // per-leg value cap, USDC raw (R8)
}
mapping(address => TokenConfig) public tokenConfig;   // getter: tokenConfig(token)
mapping(address => bool) public isConfiguredPool;     // pinned pools; payments can't be sent to them
address[] allowedTokens;                              // getter: allowedTokens(); used to re-check the fee recipient

address public immutable USDC;              // 0x8335...2913
address public immutable SEQUENCER_FEED;    // 0xBCF8...6433
address public immutable ORACLE_REGISTRY;   // 0x3f3E...CaD
address public immutable AERO_FACTORY;      // 0x9CB2...7a76
address public feeRecipient;                // treasury Safe (timelocked)
uint16  public feeBps;                      // 50 = 0.50% (timelocked, hard max 100)
uint16  public maxLiveBandBps;              // 300 (timelocked)
uint16  public maxClosedBandBps;            // 1000 (timelocked)
uint16  public maxTwapBandBps;              // 200 (timelocked)
uint32  public liveMaxAge;                  // 26 h
uint32  public closedMaxAge;                // 4 days
uint32  public twapWindow;                  // 1800 s (timelocked, 300–3,600 s)
uint64  public maxCashUsdc;                 // per-leg cap on cash, USDC raw (R8 for cash legs, cash sends, Buy)
bool    public paused;                      // set by the guardian or admin; cleared only by the timelock
```

Roles (OpenZeppelin `AccessControl`): `DEFAULT_ADMIN_ROLE` = the TimelockController (every setter, `unpause`, role changes); `GUARDIAN_ROLE` = the Guardian Safe (`pause` only); `OPERATOR_ROLE` = the Admin Safe (`pause` and `rescue`). The deployer holds no role.

### 9.4 Interface

This refines the sketch in product §4.2.2. Changes: a stock leg states the exact USDC it must raise (`usdcOut`), so the payer signs how a multi-stock payment is split; price freshness uses the router's stored maximum ages (§7.4), not a signed value; and every function returns its amounts.

```solidity
enum DeliveryKind { USDC, STOCK }

struct SpendLeg {
    address token;      // USDC (cash) or a c-stock to sell
    uint256 maxIn;      // max raw amount pulled from the payer; unused is returned
    uint256 usdcOut;    // stock legs: exact USDC this leg must raise; cash legs: 0 (maxIn is used)
}

struct Delivery {
    DeliveryKind kind;
    address token;      // USDC or the c-stock to deliver
    uint256 exactOut;   // exact raw amount the recipient receives
    address recipient;
    bytes32 memo;       // first 32 bytes of keccak256(paymentId || invoiceRef)
}

struct PriceGuard {
    uint16 bandBps;       // max execution gap vs reference per leg; <= maxLive/ClosedBandBps
    bool   allowClosed;   // payer accepted after-hours pricing (enables closed rules)
    uint16 twapBandBps;   // closed only: max spot-vs-TWAP gap
    uint16 rateBandBps;   // stock-to-stock: max effective-rate gap vs reference rate
    uint64 deadline;      // unix seconds; quote expiry
}

interface IPouchRouter {
    function pay(bytes32 paymentId, SpendLeg[] calldata legs, Delivery calldata d,
                 PriceGuard calldata g)
        external returns (uint256[] memory spent, address feeToken, uint256 fee);

    function swap(bytes32 paymentId, address fromToken, uint256 amountIn, address toToken,
                  uint256 minOut, PriceGuard calldata g)
        external returns (uint256 amountOut, uint256 feeUsdc);   // always USDC: a swap goes through USDC

    function send(bytes32 paymentId, address token, uint256 rawAmount,
                  address recipient, bytes32 memo) external returns (uint256 fee); // fee in `token`; payer pays rawAmount + fee

    function paymentExecuted(bytes32 key) external view returns (bool);
    function paymentKey(bytes32 paymentId, address recipient, address token, uint256 amount)
        external pure returns (bytes32);   // keccak256(abi.encode(paymentId, recipient, token, amount))

    // admin
    function pause() external;                                  // guardian or admin
    function unpause() external;                                // admin (timelock)
    function rescue(address token, uint256 amount) external;    // admin Safe; to feeRecipient only
    function setTokenConfig(address token, TokenConfig calldata c) external; // timelock
    // ... setters for every timelocked parameter, each bounded by a hard-coded maximum

    event PaymentExecuted(
        bytes32 indexed paymentId, address indexed payer, address indexed recipient,
        address[] spentTokens, uint256[] spentAmounts,
        address deliveredToken, uint256 deliveredAmount,
        address feeToken, uint256 fee, uint8 marketState, int256[] refPrices, bytes32 memo
    );
}
```

There is no `swapData` argument: router v1 builds every pool call itself (§8.7). The deployed interface is `contracts/src/interfaces/IPouchRouter.sol`; the ABI exported from it is `packages/shared/src/abi/pouchRouter.ts`. Rules the code adds to this section: at most 8 legs, no token twice; a cash leg has `usdcOut = 0`; a stock leg with `usdcOut = 0` (spent as is) is allowed only as the single leg of a payment delivering that same stock; a stock leg can't be the delivered stock and also be converted. `PaymentExecuted.marketState` is 0 (nothing converted), 1 (LIVE pricing) or 2 (CLOSED pricing); `refPrices` lists the reference read for each converted stock, in leg order, then the delivered stock.

### 9.5 `pay()` step by step

```text
 1. nonReentrant, whenNotPaused
 2. key = paymentKey(paymentId, d.recipient, d.token, d.exactOut)
    require(!paymentExecuted[key])                  -> PaymentAlreadyExecuted(paymentId)
    paymentExecuted[key] = true                     (effect before any interaction)
 3. require(block.timestamp <= g.deadline)          -> QuoteExpired
 4. validate recipient: not zero, not this router, not an allowlisted token, not USDC,
    not a configured pool                           -> InvalidRecipient
    validate d.token is USDC or allowed             -> TokenNotAllowed
    validate g.bandBps and g.rateBandBps <= (g.allowClosed ? maxClosedBandBps : maxLiveBandBps)
                                                    -> BandTooWide
 5. snapshot router balances of every token in legs and d.token
 6. pull legs: IERC20(leg.token).transferFrom(msg.sender, router, leg.maxIn)
 7. if any stock leg or a stock delivery: checkSequencer()
 8. for each stock leg:
      checkOracle(token, g)  -> answer>0, age <= (g.allowClosed ? closedMaxAge : liveMaxAge), registry not paused
      if g.allowClosed: checkTwap(pool, g.twapBandBps)
      rawIn = aeroExactOutput(pool, sell token -> USDC, leg.usdcOut, maxIn = leg.maxIn)
      require(execPrice(leg.usdcOut, rawIn) within g.bandBps of ref)   -> PriceOutOfBand
      require(leg.usdcOut <= maxLegUsdc)                                -> LegTooLarge
 9. usdcAvailable = sum(cash legs maxIn) + sum(stock legs usdcOut)
10. fee (L3, §9.5a): if USDC is delivered or any leg converts:
      feeToken = USDC; fee = ceil(usdcBase * feeBps / 10_000)
    else (a stock delivered from the same stock, nothing converted):
      feeToken = d.token; fee = ceil(d.exactOut * feeBps / 10_000)
11. if d.kind == STOCK and d.token not among spent tokens:
      checkOracle(d.token, g); [checkTwap]
      usdcIn = aeroExactOutput(pool(d.token), USDC -> d.token, d.exactOut,
                               maxIn = floor(usdcAvailable * 10_000 / (10_000 + feeBps)))
      fee = ceil(usdcIn * feeBps / 10_000)            (the step-10 fee base for this case is usdcIn)
      require(execPrice within band); if stock->stock: require(effective rate within g.rateBandBps)
12. require(what is left covers d.exactOut + fee in feeToken) -> InsufficientInput
13. IERC20(feeToken).transfer(feeRecipient, fee)   (stocks: transferWithMemo, memo = paymentId)
14. deliver: USDC.transfer(recipient, exactOut) or IB20(d.token).transferWithMemo(recipient, exactOut, memo)
15. refund: for each token, transfer (balance - snapshot) back to msg.sender
16. assert balances == snapshot for every touched token        -> InvariantBroken
17. emit PaymentExecuted(...)
```

**Aero exact-output, done by the router directly on the pool:**

```solidity
// selling stock for USDC: USDC is token0, so zeroForOne = false; negative amount = exact output
(int256 a0, int256 a1) = IAeroPool(pool).swap(
    address(this), false, -int256(usdcOut), MAX_SQRT_RATIO - 1, ""   // the Uniswap v3 constant, no library
);
// callback: uniswapV3SwapCallback(a0, a1, data)
//   require(msg.sender == expectedPool && IAeroFactory(AERO_FACTORY).isPool(msg.sender)), set in transient storage
//   and cleared after the swap; a second callback in one swap reverts
//   require(uint256(a1) <= maxIn)              -> MaxInExceeded
//   IERC20(stock).transfer(msg.sender, uint256(a1))
// after: the USDC the router actually received (balance delta) must be >= usdcOut   // partial fill reverts
```

Calling the pool directly (instead of the Aero SwapRouter) means: no allowance to a third-party router; the only B20 executor that moves stock is PouchRouter itself; and the callback check pins exactly which pool can pull funds.

`swap()` follows the same pattern with exact-input legs and `minOut`. `send()` pulls `rawAmount + fee` and delivers `rawAmount` (`transferWithMemo` for stocks, `transfer` for USDC) with no oracle or band checks, because nothing is converted; the fee goes to `feeRecipient` in the same token.

### 9.5a The Pouch fee (L3)

The fee is 0.5% (`feeBps = 50`) on every outgoing transaction made through Pouch. Receiving is free. It is always **added on top** for the payer, so a request for $200 delivers exactly $200 and costs the payer $201.

| Action | Fee token | `base` (raw amount the fee is computed on) |
|---|---|---|
| Send / pay in cash (USDC → USDC) | USDC | USDC delivered |
| Send / pay a stock as is (no conversion) | That stock | Stock delivered |
| Pay cash by selling stock | USDC | USDC delivered |
| Pay a stock by spending cash or another stock | USDC | USDC used to buy the delivered stock |
| Buy (USDC → stock) | USDC | USDC spent on the stock (`amountIn`); the fee is pulled on top, so the approval is `amountIn + fee` |
| Sell (stock → USDC) | USDC | USDC received; the fee is taken out of the proceeds, and the preview shows the net |
| Swap (stock → stock) | USDC | The intermediate USDC, charged once |
| Pay, with stock legs raising more cash than the payment uses | USDC | On top of the payment's own fee: the cash raised from stock and returned to the payer (beyond unused cash-leg cash) pays the fee too, like a Sell. Unused cash from cash legs comes back fee-free. Quotes size stock legs to what is needed, so this is normally a few cents of slack (security review, 11 Dec 2026) |

Rules:
- `fee = ceil(base × feeBps / 10_000)`. Rounded up, so a nonzero transaction always pays at least 1 raw unit. On a 1-raw-unit stock send the fee is 1 raw unit (an effective 100%). Pouch therefore sets a **minimum send** of $0.01 equivalent and blocks smaller sends in the UI.
- The fee rate is read from the router (`feeBps`) and shown before signing (§10.8). It can only change through the 48-hour timelock, and never above 1.00%.
- Fees in c-stocks accumulate in the treasury Safe. They follow the same rules as any holding: multipliers, issuer policy and pauses. The treasury address must pass each stock's receiver policy; this is checked when the treasury is configured.
- A user who sends tokens from their own wallet app, outside Pouch, pays no Pouch fee. Pouch can only charge transactions that go through the router.

### 9.6 Errors

| Error | When |
|---|---|
| `PaymentAlreadyExecuted(bytes32)` | `paymentId` reused |
| `QuoteExpired()` | Past `deadline` |
| `InvalidRecipient(address)` | Zero, router, token, pool |
| `TokenNotAllowed(address)` / `NotConvertible(address)` | Not on the allowlist / no feed or pool |
| `SequencerDown()` / `GracePeriodNotOver()` | Sequencer feed check |
| `StalePrice(address)` / `BadPrice(address)` / `OraclePaused(address)` | Feed checks |
| `TwapDeviation(address)` | Closed rules: spot too far from TWAP |
| `PriceOutOfBand(address, uint256 execE8, uint256 refE8)` | Fill outside the band |
| `RateOutOfBand()` | Stock-to-stock effective rate outside `rateBandBps` |
| `MaxInExceeded(address)` | Exact-output needed more than the signed `maxIn` |
| `MinOutNotMet()` | Exact-input produced less than `minOut` |
| `LegTooLarge(address)` | Above the per-leg value cap |
| `BandTooWide()` | Signed band above the configured maximum |
| `InsufficientInput()` | Legs don't cover delivery + fee |
| `InvariantBroken(address)` | Router balance changed (should be unreachable) |
| `Paused()` | Guardian pause |
| `InvalidLeg()` | Empty or more than 8 legs, a token twice, a cash leg with `usdcOut`, an inconsistent as-is leg |
| `InvalidAmount()` | Zero amount, or a value too large to sign |
| `PartialFill(address pool)` | A pool filled less than asked, or never called back |
| `UnexpectedCallback()` | A swap callback from anything but the pool the router is swapping on, or twice |
| `InvalidConfig()` / `AboveCeiling()` | Admin: inconsistent token config / a value above a hard ceiling |
| `PolicyRejects(address token, address account)` | Admin: the router or fee recipient fails a stock's transfer policy |

B20 and USDC errors (`PolicyForbids`, `ContractPaused`, `InvalidReceiver`, `InsufficientBalance`, Circle's blacklist revert) bubble up unchanged; the wallet maps them to plain-language messages (product §5.5).

### 9.7 Administration

| Change | Who | Delay | Bounded by |
|---|---|---|---|
| Pause new payments | Guardian Safe or admin | Immediate | Nothing to withdraw: the router holds no funds |
| Unpause | Admin via timelock | 48 h. **Decision (plan 1.2.7):** no faster unpause path at launch; a false-alarm pause costs 48 hours of conversions, while sends from users' own wallets keep working | n/a |
| Add/remove token, feed, pool, per-leg cap | Admin via timelock | 48 h | Removal can also be done by pause + timelock |
| Fee rate | Admin via timelock | 48 h | Hard-coded max 1.00% |
| Band maxima, max ages, TWAP window | Admin via timelock | 48 h | Hard-coded ceilings: live band ≤ 5%, closed band ≤ 15%, TWAP band ≤ 5% (decision, plan 1.2.3), max age ≤ 7 days, TWAP window 300–3,600 s |
| Cash leg cap (`maxCashUsdc`), per-stock leg cap (`maxLegUsdc`) | Admin via timelock | 48 h | Above zero; hard ceiling $1,000,000 per leg (`LEG_CAP_CEILING_USDC`). The cash cap counts everything a call pulls, fee included |
| `rescue(token, amount)` | Admin Safe | Immediate | Sends only to `feeRecipient`; Pouch then returns funds to the sender offchain |

Every scheduled change emits `CallScheduled` from the timelock. The indexer watches it, and the wallet shows a banner ("Pouch will change its NVDA price source on 12 Dec") during the delay.

### 9.8 Gas

Measured with `base-forge` on a Base mainnet fork on 11 Dec 2026 (T12, `contracts/test/fork/RouterFlows.fork.t.sol`, `contracts/snapshots/`). Figures include cold storage and account access, as a first transaction would. They were taken at 10,000 optimizer runs; the router now compiles at 200 runs (§17.2, contract size), which adds about 0.15–0.25% to each:

| Action | Gas (inside the userOp) |
|---|---|
| `send()` with a stock (`transferFrom` + `transferWithMemo`, fee in the stock) | 171k |
| `pay()` one stock leg → USDC delivery | 525k (pull, sequencer + feed + registry reads, pool swap, fee, delivery, refund, invariant) |
| `pay()` stock → stock | 724k |
| `swap()` Buy / Sell / stock → stock | 384k / 497k / 387k (the last measured warm, after a sell in the same test) |
| ERC-4337 overhead (smart wallet validation with a passkey, P-256 precompile) | ~100–150k |

At Base's 0.005 gwei minimum base fee, 600k gas costs about 3 × 10⁻⁶ ETH (well under one cent) plus a small L1 data fee. The user pays this (L8, §10.6).

### 9.9 Deployment

- Deterministic address with **CreateX** (`0xba5Ed099633D3B313e4D5F7bdc1305d3c28ba5Ed`), so the address is known before deployment and is the same on Sepolia for testing.
- Verified on Basescan and Sourcify at deployment, with the exact compiler settings committed.
- Deploy script steps: deploy timelock → deploy router with the timelock as owner → schedule initial token config (or set it in the constructor for the first deployment, then hand over) → transfer guardian role → verify → record addresses in the SDK.
- **Launch configuration (L1):** the production code with a smaller allowlist (the Tier 1 stocks), low per-leg caps and low daily limits. Caps are raised through the timelock as the router builds a clean record.

---

## 10. Wallets, addresses and signing

### 10.1 Wallet types

| | Coinbase smart wallet (passkey) | CDP Embedded Wallet (email / Google) | External wallet |
|---|---|---|---|
| Package | `@base-org/account` 2.6.0 (docs now under "Coinbase Wallet SDK" on CDP) | `@coinbase/cdp-react` / `cdp-hooks` / `cdp-core` / `cdp-wagmi` 0.0.135 | wagmi connectors (Coinbase Wallet app, MetaMask, Rabby, WalletConnect) |
| Account type | ERC-4337 smart account (Coinbase Smart Wallet), EntryPoint **v0.6** | **Decision:** `createOnLogin: "smart"`: an ERC-4337 smart account owned by an embedded EOA | Usually an EOA; sometimes a smart account |
| Key | Passkey (P-256, WebAuthn) created on **keys.coinbase.com** | Key generated and used inside a TEE (AWS Nitro Enclaves); the device holds a P-256 "Temporary Wallet Secret" that authorises requests | User's own |
| Signing UI | Coinbase popup (keys.coinbase.com), with Coinbase's own transaction preview | Pouch's own UI (no built-in preview) | The wallet's own UI |
| Batching (EIP-5792) | Yes, atomic | Yes (`useSendUserOperation` with several calls; they revert together) | Depends; fallback to sequential |
| Who pays gas (L8) | The user: ETH in the smart wallet, or USDC if a paymaster that accepts USDC is confirmed for EntryPoint v0.6 (§10.6) | The user: same as the Coinbase smart wallet (§10.6, T9) | The user, in ETH, through their own wallet |
| Who can restrict what it signs | Nobody but the user | Pouch, through the CDP Policy Engine (project level) | Nobody but the user |
| Recovery | Synced passkeys; extra passkey owners; a user-generated recovery phrase added as an onchain owner | Re-authenticate with the linked login; MFA; private-key export | The wallet's own |

### 10.2 How a user gets an address

Pouch never creates or stores keys; it gets the address from the wallet provider.

**Coinbase smart wallet**
1. The user taps "Create wallet with a passkey". The SDK opens the keys.coinbase.com popup, which creates a passkey there.
2. The address is **counterfactual**: `factory.getAddress(initialOwners, nonce)`. Factory v1.1 `0xBA5ED110eFDBa3D005bfC882d75358ACBbB85842` (v1 `0x0BA5ED0c6AA8c49038F819E587E2633c4A9F428a`).
3. The address can receive funds immediately. The contract is **deployed on the first userOp** (its `initCode` calls `createAccount`). Pouch shows the address before deployment; nothing needs to happen for receiving.
4. The address depends on the **initial owners and the factory version**. Adding or removing owners later does not change it.
5. The factory and implementation exist at the same addresses on many chains, so the same wallet *can* in principle be deployed on another chain with the same initial owners, which is how a wrong-network deposit could be recovered (product §15 item 13). ⚠ Not tested.

**CDP Embedded Wallet**
1. The user signs in by email OTP (6 digits, 10-minute expiry) or Google OAuth. **SMS OTP is disabled** (SIM-swap risk).
2. CDP creates an EOA in its TEE and, because of `createOnLogin: "smart"`, a smart account owned by that EOA. **The smart account address is the user's Pouch address.** The EOA address is never shown or used to receive.
3. The same login on another device (up to 5 devices) reaches the same wallet.
4. The smart account is deployed on its first userOp.

**External wallet**: the connected account's address. Pouch detects whether it is a smart account (has code and matches a known implementation) to choose batching and gas behaviour.

**Onboarding choice (L5).** The first screen offers two paths: **"I already have a wallet"** (connect a Coinbase smart wallet / Base App, or an external wallet that already holds c-stocks) and **"Create a new wallet"** (CDP Embedded Wallet, then add money and buy). Both end with the same Pouch home screen. **Pouch MUST NOT offer to import a recovery phrase or private key, and MUST NOT have any field that accepts one.** Connecting gives the same result without Pouch ever touching a key. Users who hold c-stocks in the Coinbase app (custodial) can't connect it; they withdraw the stocks to their Pouch address instead.

**Pitfall:** a smart account and its owner EOA are different addresses. Pouch MUST show and register only the smart account address, and warn if the user pastes the owner address as a recipient for themselves.

### 10.3 Integration code

```ts
// Coinbase smart wallet via wagmi
import { baseAccount } from "wagmi/connectors";
baseAccount({ appName: "Pouch", appLogoUrl: "https://usepouch.xyz/icon.png" });

// or directly
import { createBaseAccountSDK } from "@base-org/account";
const sdk = createBaseAccountSDK({ appName: "Pouch", appChainIds: [8453] });
const provider = sdk.getProvider(); // EIP-1193

// CDP Embedded Wallet
<CDPReactProvider config={{
  projectId: CDP_PROJECT_ID,
  ethereum: { createOnLogin: "smart" },
  appName: "Pouch",
}} />
```

Constraints:
- The Coinbase popup needs `Cross-Origin-Opener-Policy: same-origin-allow-popups` (or `unsafe-none`); `same-origin` breaks it. The popup must open **directly from a user tap**: no `await` between the tap and the wallet request, so the quote must already be fetched when the Confirm button is shown.
- ⚠ The popup flow inside an **installed iOS PWA** (standalone display mode) is unverified and must be tested on a device early (§19).
- CDP requires every Pouch domain to be on the project's allowlist (max 50 domains).

### 10.4 Signing in to Pouch (session)

Pouch's backend needs to know which address a user controls (for settings, requests, names, push), separately from transaction signing.

- **Sign-In with Ethereum (EIP-4361)** via `wallet_connect` with the `signInWithEthereum` capability `{ nonce, chainId: "0x2105" }`, falling back to `personal_sign` of a SIWE message.
- The server issues a single-use nonce (5-minute TTL), verifies the signature with viem's `verifyMessage` on a Base public client (this handles **ERC-6492** for smart wallets that are not deployed yet and **ERC-1271** for deployed ones), then issues an HTTP-only, `SameSite=Strict` session cookie (7-day rolling, revocable).
- A session lets the user read their own data and create requests; **it can never move funds**.

### 10.5 Batching (EIP-5792)

Every user action is one `wallet_sendCalls`:

```ts
const { id } = await sendCalls(walletClient, {
  account,
  chain: base,
  forceAtomic: true,
  calls: [
    { to: AAPLc, data: encodeFunctionData({ abi: erc20Abi, functionName: "approve", args: [ROUTER, maxIn] }) },
    { to: ROUTER, data: payCalldata },
  ],
  capabilities: {
    // paymasterService only when the user pays gas in USDC (§10.6); omitted when paying in ETH
    dataSuffix: { value: BUILDER_CODE_SUFFIX, optional: true },        // ERC-8021 (§10.7)
  },
});
const status = await waitForCallsStatus(walletClient, { id });     // 200 = confirmed
```

- `wallet_getCapabilities` first: `atomic` must be `"supported"` or `"ready"`; otherwise use the sequential fallback (`experimental_fallback`) and the approval-reset rule (§5.4).
- Status codes from `wallet_getCallsStatus`: 100 pending, 200 confirmed, 400 offchain failure (not retried), 500 reverted, 600 partially reverted (must never happen with `atomicRequired`; treat as an incident).
- Error codes: 4001 user rejected, 4100 unauthorised, 5700 unsupported capability, 5710 unsupported chain, 5720 duplicate ID, 5730 unknown bundle, 5740 bundle too large, 5750 upgrade rejected, 5760 atomicity not supported.

### 10.6 Gas: users pay (L8)

Pouch sponsors no gas at launch. Every user pays the network fee for their own transactions. On Base this is usually well under one cent (§9.8), but **a wallet with no ETH and no usable USDC can't move anything**, including its stocks. The wallet design has to deal with this.

**How each wallet pays**

| Wallet | Pays in | How |
|---|---|---|
| External EOA (MetaMask, Rabby, Coinbase Wallet extension…) | ETH | The wallet itself; Pouch only sends the transaction request |
| Coinbase smart wallet / Base App (EntryPoint v0.6) | ETH held by the smart wallet; USDC only if the Coinbase wallet offers it itself, or a v0.6 USDC paymaster is confirmed | The userOp's prefund comes from the account's ETH. ⚠ Whether the Coinbase popup offers paying gas in USDC itself is unverified (T15) |
| CDP Embedded Wallet smart account | ETH held by the smart account; USDC as below | Sent through the CDP bundler with no paymaster, so the account pays its own prefund. The account's EntryPoint version decides which USDC paymaster can work (T9) |

**Paying gas in USDC (preferred for new users).** Most new users hold USDC, not ETH, so USDC gas matters most:

| Option | Works with | Cost to the user | Cost to Pouch | Status |
|---|---|---|---|---|
| **CDP Paymaster, ERC-20 mode** | EntryPoint v0.6 smart accounts (Coinbase smart wallet, likely CDP embedded) | Gas in USDC | ⚠ Unknown whether the developer is billed | ⚠ Earlier research found an ERC-20 paymaster contract `0x2FAEB0760D4230Ef2aC21496Bb4F0b47D634FD4c`, context `{ erc20: USDC }`, `pm_getAcceptedPaymentTokens`. A second check of the CDP docs on 10 Dec 2026 did not find it documented. **Must be confirmed before use (T15)** |
| **Circle Paymaster** | EntryPoint **v0.7 / v0.8** smart accounts and **EIP-7702** EOAs. **Not** the Coinbase smart wallet (v0.6) | Gas + **10%**, in USDC | Nothing; no account or API key | Confirmed in Circle's docs. Base addresses: v0.7 `0x6C973eBe80dCD8660841D4356bf15c32460271C9`, v0.8 `0x0578cFB241215b77442a541325d6A4E6dFE700Ec`. Needs a USDC allowance to the paymaster (Circle's quickstart uses an EIP-2612 permit) |

**Decision.** The wallet picks the gas method per transaction:
1. If the account holds enough ETH for the estimated gas plus 50% headroom → pay in ETH (no paymaster).
2. Else, if the account holds enough USDC and a confirmed USDC paymaster supports its EntryPoint → pay in USDC. The approval to the paymaster is a **capped** `approve` (enough for the next few transactions, never unlimited), batched into the same userOp, and shown on the confirm screen.
3. Else → block before signing with "You need a little ETH or USDC on Base to pay the network fee (usually less than $0.01)", and offer Add money (§12, product §5.3).

**What the wallet MUST show.** The estimated network fee in the user's currency, separately from the Pouch fee, on every confirm screen. After "Add money", it recommends keeping about $1 of ETH or USDC for fees.

**Stocks-only wallets.** A user who has received only c-stocks, with no ETH or USDC, can't sell or send them until they add a small amount of ETH or USDC. The wallet detects this on the home screen and says so plainly.

**Paymaster proxy.** When a USDC paymaster is used, the client still never sees a provider key (R24). Pouch's backend proxies paymaster calls and forwards only `pm_getPaymasterStubData` / `pm_getPaymasterData` for userOps whose calls target the router, USDC, allowlisted c-stocks or the paymaster approval.

**Later option: sponsor and recover through the fee.** CDP sponsorship costs gas × 1.07, billed monthly to the owner's CDP account (credits of up to $15,000 can be applied for). At 0.5%, the Pouch fee on any transaction above about $1 is larger than the gas it would sponsor. Sponsorship would therefore pay for itself, but it needs a payment method on the CDP account and a cap. It is not used at launch (L8).

### 10.7 Builder Code (ERC-8021)

- Pouch registers a Builder Code at dashboard.base.org (Settings → Project Settings → Builder Code), e.g. `bc_xxxxxxxx`. Codes can't be transferred or reclaimed.
- Suffix format (schema 0): `codes(ASCII, comma-separated) ‖ codesLength(1 byte) ‖ 0x00 ‖ 0x80218021802180218021802180218021`. Example for code "baseapp": `0x62617365617070070080218021802180218021802180218021` ("baseapp" ‖ 0x07 ‖ 0x00 ‖ marker; checked against `ox/erc8021` on 11 Dec 2026). Several codes share one suffix, comma-separated, Pouch's first.
- Built with `Attribution.toDataSuffix({ codes: [BUILDER_CODE] })` from `ox/erc8021`.
- Attached via the EIP-5792 `dataSuffix` capability (`optional: true`); for smart wallets the suffix goes at the end of `userOp.callData`. For external EOAs, pass `dataSuffix` on each wagmi `writeContract`/`sendTransaction` call (wagmi ignores a config-level suffix for connected wallets).
- Contracts ignore the suffix; it costs 16 gas per non-zero byte.
- Verify: the last 16 bytes of the transaction's calldata (or `userOp.callData`) are `0x8021…8021`. The indexer checks this on every `PaymentExecuted` and reports the attribution rate.
- Builder Codes are for attribution and analytics only; Base warns not to build payouts on the onchain registry.

### 10.8 What you see is what you sign: the transaction decoder

The wallet's confirm screen is generated **only** from the calls it is about to send:

1. Decode every call with the known ABIs (router, ERC-20/B20). An unknown target or selector → refuse.
2. For `approve`: spender MUST be the router and the amount MUST equal the router call's `maxIn` for that token.
3. For `pay`/`swap`/`send`: render recipient (checksummed start and end, plus Pouch name if the name service resolves the same address), delivery token and exact amount, every leg's `maxIn` in shares and USD, band and after-hours flag, deadline.
4. If the action came from a request, compare the decoded recipient, amount, token and memo with the **signed request** (§12.4). Any mismatch → refuse.
5. Show the fee from the router's `feeBps` read onchain, not from the quote.

### 10.9 Signature firewall

| Signature request | Pouch app | CDP Embedded Wallet (Policy Engine) | Coinbase smart wallet / external |
|---|---|---|---|
| Calls to PouchRouter, exact approvals to it, plain transfers | Allowed | Allowed by policy (`evmAddress` allowlist) | Allowed |
| Pouch typed data (requests, receive preference, Pouch name) | Allowed, rendered in plain words | Allowed (domain `verifyingContract` = router) | Allowed |
| Anything else (permits, Permit2 signatures, unlimited approvals, `setApprovalForAll`, EIP-7702 authorisations, arbitrary `personal_sign`) | Never requested by Pouch code | **Rejected by policy** (reject rules override accept rules). ⚠ Which typed-data criteria the Policy Engine supports for end-user wallets is unverified | Pouch can't block it: shown as a warning when connecting such a wallet |

Pouch's own code never asks for a signature outside the first two rows.

### 10.10 Recovery (required above $100)

| Wallet | What counts as recovery set up | How Pouch checks |
|---|---|---|
| Coinbase smart wallet | A second owner: another passkey on a second device, or a recovery phrase (an extra onchain owner) | Read the wallet's owners onchain (`MultiOwnable`: `ownerCount()` / `ownerAtIndex(i)`; ⚠ confirm exact getters in the deployed version); require ≥ 2 |
| CDP Embedded Wallet | A second linked login method or MFA (TOTP or passkey) | CDP user API (linked methods, MFA status) |
| External | Out of Pouch's control | User confirmation only |

Until recovery is set up, the wallet refuses incoming **Buy** and **Swap** that would take the balance above $100 and shows a banner; it cannot stop transfers in. A note in the security docs: **every Coinbase smart wallet owner has full control** (no threshold), so a recovery phrase is as powerful as the passkey.

### 10.11 Passkeys and domains

- Coinbase smart wallet passkeys are bound to Coinbase's domain (created in the keys.coinbase.com popup), so a change of Pouch's domain does not lock users out.
- CDP passkey MFA (and any passkey Pouch might create itself) is bound to **Pouch's exact host**. Choose the production domain before launch and keep it. WebAuthn Related Origin Requests (`/.well-known/webauthn`, Chrome 128+, Safari 18+) can extend a passkey to up to ~5 related origins if a move is ever needed.
- Synced passkeys: iCloud Keychain (iOS 16+), Google Password Manager (Android 9+), 1Password and others (iOS 17+, Android 14+). Embedded WebViews (in-app browsers) have limited passkey support: open Pouch in the real browser.

---

## 11. Transaction lifecycle

### 11.1 Sequence

```mermaid
sequenceDiagram
  participant U as User (PWA)
  participant API as Pouch API
  participant QS as Quote service
  participant PE as Price engine
  participant W as Wallet
  participant PM as Paymaster proxy
  participant B as Base (EntryPoint, PouchRouter)
  participant IX as Indexer

  U->>API: POST /v1/quotes {action, amount, recipient, sources}
  API->>QS: build quote
  QS->>PE: state, ref prices, depth
  QS->>QS: resolve delivery, plan legs, route, fee, bounds
  QS->>B: simulate approve + pay (eth_simulateV1 / eth_call)
  QS-->>U: quote {id, paymentId, calls, preview, deadline}
  U->>U: decode calls, render preview, user confirms
  U->>W: wallet_sendCalls(calls, dataSuffix [, paymasterService if paying gas in USDC])
  W->>PM: pm_getPaymasterStubData / pm_getPaymasterData (USDC gas only)
  PM-->>W: paymaster data (user pays in USDC)
  W->>B: userOp via bundler
  B-->>W: included (~200 ms block)
  W-->>U: callsStatus 200 + receipt
  B-->>IX: PaymentExecuted log
  IX->>API: payment settled, request paid, webhooks, push
```

### 11.2 Quote

- Input: action, amount (USD micros or raw), recipient or request ID, the user's source choices.
- Output: `quoteId`, `paymentId`, the exact `calls[]`, a structured preview, `deadline` (now + 30 s), and the price snapshot used (round IDs, `updatedAt`, spot, TWAP).
- Stored in D1 (`quote` table, expires after 30 s, deleted by the daily cleanup) for the refresh comparison (product §5.3: if a refreshed quote moves by more than 0.5%, the changed lines are highlighted and must be confirmed again).

### 11.3 Simulation

- `eth_simulateV1` with the payer as `from` and state overrides where needed (an undeployed smart wallet has no code; simulate the inner calls from the wallet address).
- Checks: every call succeeds; the delivered amount equals `exactOut`; the payer's debit ≤ `maxIn` per leg; the router's balances are unchanged; B20 `Transfer` and `Memo` logs are as expected.
- Pre-checks that give better error messages than a revert: `isPaused(TRANSFER)` for every stock, `policyId` + `policyExists` + `isAuthorized` for sender, receiver **and executor (the router)**, balances, OracleRegistry pause, sequencer.
- A failed simulation returns a quote error code (product §6.3) and never a signable quote.

### 11.4 Submission and confirmation

- Smart wallets: `wallet_sendCalls` → bundle ID → `wallet_getCallsStatus` until 200 or a failure code.
- External EOAs: `eth_sendTransaction` per call → `eth_getTransactionReceipt`.
- The app shows **Paid** only on a confirmed receipt containing `PaymentExecuted(paymentId)`. Inclusion takes ~200 ms plus bundler latency (typically 1–3 s).
- If no result within 30 s: show **Pending**, keep polling, and block any new payment with the same intent (§11.5).

### 11.5 Retries and exactly-once

- `paymentId` = 32 random bytes from a CSPRNG for ad-hoc payments; for a single-use request, `keccak256("pouch.request", requestId)`; for a reusable request, `keccak256("pouch.request", requestId, payer, nonce)`.
- The `paymentId` is fixed when the user confirms. If the app loses track (crash, timeout, closed tab), on return it calls `paymentExecuted(paymentKey(paymentId, recipient, token, amount))` with the terms it signed and checks the indexer before offering anything. A retry **reuses the same `paymentId`**, so a duplicate can only revert.
- The `Payment` row in the database moves `quoted → submitted → settled | failed | expired` and is updated only by the indexer for `settled`.

### 11.6 After-hours flow differences

Identical, except: the quote sets `allowClosed = true`, a closed `bandBps` (default 300) and `twapBandBps` (default 100); the preview shows the gap and needs the explicit consent tick; caps are halved; only Tier 1 stocks qualify (product §8). When a leg's gap to the reference is between 3% and 10% and the user accepts the explicit warning (product §8.3), the quote signs `bandBps = min(1,000, max(300, gap + 50))`: the accepted gap plus a 0.5% cushion, never above `maxClosedBandBps`; with a fixed 300 the warned trade would revert with `PriceOutOfBand`. CLOSED swaps: `rateBandBps` 400 by default, widened the same way with consent, at most 1,000 (product §9.7). If the recipient accepts it (`acceptStockWhenClosed`, §12.4, §12.6), the quote also offers the payer's stock sent as is with `send()` under the request's `paymentId`: the stock amount worth the requested dollars at the last reference price, rounded up, with the fee in that stock. The router needs nothing for this; the decoder (§10.8) and the indexer (§15) check it against the signed request.

---

## 12. Offchain services

All services are TypeScript running in **one Cloudflare Worker** (routes for the API, a `scheduled` handler for cron, a `queue` handler for deliveries), sharing one D1 database. Nothing runs between requests: there are no WebSocket subscriptions and no long-running workers (L9).

### 12.1 Price engine (on demand)

- **When it runs:** inside a quote or price request, only for the stocks involved. The result is cached in the Workers Cache API for up to 10 seconds per stock.
- **Inputs (one JSON-RPC batch, so one outbound request):** NAV feed `latestRoundData`, sequencer feed, `OracleRegistry.getOracleParams`, token `paused()` and multiplier state (`multiplier`, `effectiveAt`), pool `slot0` and `observe([1800, 0])`, the session calendar.
- **Depth:** `maxSafeSizeUsd` is computed by the five-minute cron (§12.11) for every Tier 1 and Tier 2 pool (Metaquoter binary search, sent as JSON-RPC batches) and stored in D1 (`pool_depth`). A quote uses the stored depth plus the live spot; a depth older than 15 minutes counts as missing.
- **Output:** the per-stock record in §7.6. The one-minute cron writes a `price_point` row whenever a feed's round ID changes, so the chart history is built without a long-running process.
- **Liquidity tier:** Tier 1 if `convertible` and `maxSafeSizeUsd ≥ $1,000`; Tier 2 if convertible below that; Tier 3 if no feed.
- **Failure mode:** if the reads fail or time out (3 s), the stock is served as PAUSED for conversions. Stale data is never served as LIVE.

### 12.2 Quote service

1. **Resolve the delivery** (product §2.4): request → recipient's receive preference (`receive_preference` table, signed) → cash. If the chosen stock fails pre-checks for the recipient (policy, pause, Tier 3, pool too thin) → cash, with a flag in the preview.
2. **Plan legs** with the spend planner (§12.3).
3. **Route** each leg (§8.8): Aero direct always; 0x quote in parallel for exact-input actions (2 s timeout).
4. **Compute bounds:** `usdcOut` per stock leg; `maxIn = ceil(neededRaw × (1 + 0.5%))`; `minOut` for exact-input = quoted output × (1 − slippage), slippage default 0.5% LIVE, 1% CLOSED; fee from the router's `feeBps`.
5. **Build calls:** approvals (exact) + router call, encoded with viem.
6. **Simulate** (§11.3).
7. **Preview:** a structured object (amounts in raw and display units) that the wallet re-derives from the calldata anyway (§10.8).

### 12.3 Spend planner

```text
plan(amountUsdc, user, delivery):
  remaining = amountUsdc
  legs = []
  if user.cashFirst and cash > 0 and delivery != same stock:
      use = min(cash, remaining); legs.push(cash leg use); remaining -= use
  candidates = stocks held, minus neverSpend, where state allows (LIVE, or CLOSED + Tier 1 + consent)
  order candidates by user.spendingOrder, else by maxSafeSizeUsd descending
  for s in candidates while remaining > 0:
      cap = min(s.maxSafeSizeUsd × (closed ? 0.5 : 1), tierLimit, perLegCap, value(s.balance))
      take = min(cap, remaining + feeOn(remaining))      // fee is raised by the stock legs
      legs.push(stock leg s, usdcOut = take); remaining -= netOfFee(take)
  if remaining > 0: return INSUFFICIENT_SPENDABLE with max possible
```

"Spendable now" on Home is the same function with an unlimited amount, so it never shows more than the planner can raise.

### 12.4 Requests

Requests are EIP-712 typed data signed by the **recipient's** wallet, so neither a link editor nor Pouch's server can change who is paid or how much.

```ts
const domain = { name: "Pouch", version: "1", chainId: 8453, verifyingContract: POUCH_ROUTER };

const types = {
  PaymentRequest: [
    { name: "requestId",   type: "bytes32" },
    { name: "recipient",   type: "address" },
    { name: "amountType",  type: "uint8"   },  // 0 fixed USD, 1 fixed raw stock, 2 open
    { name: "usdMicros",   type: "uint256" },  // when amountType = 0
    { name: "rawAmount",   type: "uint256" },  // when amountType = 1
    { name: "receiveToken",type: "address" },  // USDC = cash; a c-stock; zero = "any"
    { name: "memo",        type: "bytes32" },
    { name: "expiry",      type: "uint64"  },  // unix seconds
    { name: "reusable",    type: "bool"    },
    { name: "acceptStockWhenClosed", type: "bool" },  // while CLOSED, also accept the payer's stock as is (product §8.3)
  ],
};
```

- Verification (payer's wallet and server): `verifyTypedData` on a Base public client, which supports EOAs, ERC-1271 (deployed smart wallets) and ERC-6492 (undeployed smart wallets).
- Link: `https://usepouch.xyz/pay/{requestId}`; the server returns the signed payload; the wallet verifies before showing anything.
- Cancel is offchain (the server stops serving it), so a signed request stays technically valid until `expiry`; personal requests default to 7 days, checkout requests to 15 minutes.
- Single-use enforcement is onchain through the derived `paymentId` (§11.5).

### 12.5 Compliance

| Check | How | When |
|---|---|---|
| Country / age | Self-attestation at onboarding + IP geolocation (country only, not stored beyond the decision) | Onboarding; every quote (IP) |
| US block | Geo-IP + attestation; US users can't buy, sell or convert | Every quote (`REGION_NOT_SUPPORTED`) |
| Sanctions | Chainalysis Sanctions Oracle on Base `0x3A91A31cB3dC49b4db9Ce721F50a9D076c8D739B` (`isSanctioned(address)`; last updated March 2026, unverified source) **plus** an API (Chainalysis free API or TRM's free sanctions API), cached 24 h | Payer and recipient on every quote; saved addresses |
| Token list integrity | Daily job: fetch the API list; for every token check `isB20`, `isB20Initialized`, `decimals()`, symbol, name; diff against the router's `tokenConfig`; any difference opens a review, never an automatic change | Daily + on API change |
| Recipient check | Zero / router / pool / token (B20 via `isB20`, others via the allowlist) → block. Has code → must match a known wallet implementation (Coinbase Smart Wallet proxies via `implementation()` / ERC-1967 slot, Safe proxies, CDP smart accounts); unknown contracts need explicit confirmation. Note B20 tokens return code `0xef` | Every quote; saving an address |
| B20 transfer pre-checks | `isPaused(TRANSFER)`; for each scope (sender, receiver, executor): `policyId` → `policyExists` → `isAuthorized` | Every quote with a stock |
| Limits | Per-payment and daily limits by user tier (product §10.3), counted from the `payment` table | Every quote |

Address screening sends only the wallet address to the provider (R25).

### 12.6 Receive preferences

- Table `receive_preference(address, token, accept_stock_when_closed, signature, nonce, updated_at)`. Set by the user in Settings; stored only with an EIP-712 signature of `ReceivePreference(address owner, address token, bool acceptStockWhenClosed, uint64 nonce, uint64 issuedAt)` (same domain as §12.4), so the server can't silently change it.
- Served by `GET /v1/receive-preference/{address}` with the signature, so SDK apps can verify it. Unknown address → `{ token: USDC, signed: false }`.

### 12.7 Pouch names

- `PouchName(string name, address owner, uint64 nonce, uint64 issuedAt)` signed by the owner; stored with the signature; served with it.
- Rules: 3–20 characters `[a-z0-9-]`, lowercase only, no leading/trailing hyphen; a reserved list (brands, "support", "pouch", "admin", tickers); look-alike check (confusable characters, edit distance ≤ 1 to a name with recent payments triggers review). Names are unique; changing a name frees the old one after 30 days.
- Resolution `GET /v1/names/{name}` returns address + signature; the wallet verifies the signature before using it.
- Basenames (`*.base.eth`) are also resolved, read-only: an **Ethereum L1** client with `getEnsAddress({ name: normalize(n), coinType: toCoinType(base.id) })` (ENSIP-19, coin type `0x80002105`) through the ENS Universal Resolver with CCIP-Read. Reverse lookups need forward verification. (Resolves product §15 item 9.)

### 12.8 Indexer

See §15.

### 12.9 Market data service

| Data | Source | Storage / where computed |
|---|---|---|
| Reference prices | NAV rounds: the one-minute cron records each new round (§12.1). History before launch: a one-off script walks `getRoundData` back to the first round and imports the result into D1 | `price_point` (token, round ID, price, `updatedAt`). Feeds update only on a 0.5% move or every 24 h, so this is a few hundred rows a day |
| Trading candles | GeckoTerminal / DexPaprika free OHLC APIs for each Aero pool, fetched on request and cached (Cache API, 5 min) | Not stored; checked against the pool's live spot before display |
| Balance timeline | Transfer history for the address from `alchemy_getAssetTransfers` (proxied by the API, R24) | **Computed on the user's device**, cached in the browser (IndexedDB) |
| Portfolio value | Σ raw balance × reference price at t + USDC | Computed on the user's device |
| Today's change | Last reference price vs the previous session close (calendar) | API, from `price_point` |
| FX | `GET https://api.coinbase.com/v2/exchange-rates?currency=USD` (rates are strings), by the five-minute cron | Cache API, plus one daily row in `fx_rate` for chart history |

### 12.10 Notifications

- Web Push with VAPID (RFC 8292; JWT `exp` ≤ 24 h) and RFC 8291 payload encryption, using a WebCrypto implementation that runs in Workers (the Node `web-push` package does not).
- **iOS 16.4+ only delivers push to an installed Home Screen web app** (`display: standalone`), and the permission prompt must follow a user tap. Android Chrome works without installing.
- Payloads carry no balances, names or amounts beyond what the user would see on a lock screen setting they chose ("You received money · open Pouch" by default).
- Triggered by the one-minute cron (payment settled, request paid, multiplier change, corporate action), by Alchemy Address Activity webhooks (money in from outside Pouch), and by security events (new device, recovery changed). Sends go through Cloudflare Queues so a failure is retried.

### 12.11 Scheduled jobs (Cron Triggers, max 5 on the free plan)

| Schedule | Job | Budget per run |
|---|---|---|
| Every minute | Index the last ~300 blocks: router `PaymentExecuted`, admin and token events (§15.2); record new NAV rounds; promote rows to safe/finalized; enqueue webhooks and pushes | 3–5 outbound requests (JSON-RPC batches), well under 10 ms CPU |
| Every 5 minutes | Depth for Tier 1/2 pools (a few pools per run, rotating); FX rates | ≤ 10 outbound requests |
| Daily 00:10 UTC | Coinbase token list and corporate actions refresh; reconciliation (§15.4); cleanup of expired quotes, nonces and idempotency keys; daily `fx_rate` row | Split across runs if needed |

A cron run that fails is simply retried by the next run, because every job works from a checkpoint stored in D1 (`cursor` table).

---

## 13. Public API, SDK and webhooks

### 13.1 REST API

Base URL `https://api.usepouch.xyz/v1`. JSON, UTF-8. Amounts are decimal strings of raw units with the unit in the field name (R2).

| Method | Path | Auth | Purpose |
|---|---|---|---|
| GET | `/stocks` | Public | Allowlisted stocks with state, tier, price, multiplier |
| GET | `/market-state` | Public | Per-stock states + calendar status |
| GET | `/holdings/{address}` | Public (onchain data) | Supported balances (raw + shares + value), Spendable now |
| GET | `/receive-preference/{address}` | Public | Signed preference or cash default |
| GET | `/names/{name}` | Public | Address + signature |
| GET | `/stocks/{token}/history` | Public | `series=reference\|trading`, `range=1D\|1W\|1M\|1Y\|ALL` |
| GET | `/stocks/{token}/change` | Public | Today's change and the close it compares with |
| GET | `/stocks/sparklines?tokens=…` | Public | 1-day reference points for many stocks in one response (Home refreshes it once a minute while open) |
| GET | `/transfers/{address}?since=` | Session (own address) or API key | Proxied `alchemy_getAssetTransfers` for USDC and allowlisted stocks (R24); rate limited per address |
| n/a | Portfolio history | n/a | **Not a server endpoint** (L9): the wallet, and the SDK's `getPortfolioHistory`, build the value timeline on the client from `/transfers` and `/stocks/{token}/history` (§12.9) |
| GET | `/fx?currency=NGN` | Public | Rate, source, time |
| POST | `/quotes` | Session or API key | Quote (§11.2) |
| POST | `/requests` | Session or API key | Store a recipient-signed request |
| GET | `/requests/{id}` | Public | Signed request + status |
| GET | `/payments/{id}` | Public | Status by `paymentId` |

- **API keys** for developer apps: `Authorization: Bearer pk_live_…`, created in the developer dashboard; scoped (`requests:write`, `quotes:write`, `webhooks`), rotatable, stored hashed (Argon2id).
- **Idempotency:** `POST` endpoints accept `Idempotency-Key`; repeats within 24 h return the first response.
- **Rate limits:** public 60 req/min per IP, enforced by a Cloudflare WAF rate-limiting rule (no D1 write and no stored IP per request; the free plan's rule options set the exact window); authenticated 600 req/min per key and quotes 30/min per payer address, counted in D1 (§14.1). `429` with `Retry-After`.
- **CORS:** allowed for public GETs and for SDK origins registered with an API key.
- **Errors:** `{ "error": { "code": "POOL_TOO_THIN", "message": "...", "details": { "maxUsdMicros": "400000000" } } }` with the quote error codes in product §6.3.
- **Versioning:** `/v1` is stable; breaking changes go to `/v2`.

### 13.2 TypeScript SDK (`@pouch/sdk`)

- Methods: `getStocks`, `getHoldings`, `getSpendable`, `getMarketState`, `getReceivePreference`, `getPriceHistory`, `getPortfolioHistory`, `resolveName`, `quote`, `pay`, `send`, `swap`, `createRequest`, `getRequest`, `getPayment`, plus `verifyRequest` and `decodeCalls` (the same decoder the wallet uses, so integrators can render honest previews).
- `pay(quote, { walletClient })` sends the quote's calls through the user's wallet with `wallet_sendCalls` and the app's own Builder Code suffix appended after Pouch's (ERC-8021 allows several codes).
- The SDK never holds keys and never signs. It depends only on viem.
- React components: `<PayWithStocks request />`, `<StockAmount raw token />` (multiplier-aware), `<MarketChip token />`.

### 13.3 Direct contract access

Any app or contract can call `PouchRouter` directly. Quotes from the API are a convenience, not a requirement: the router enforces everything itself.

### 13.4 Webhooks

| Event | Fired when |
|---|---|
| `payment.settled` | `PaymentExecuted` indexed at the confirmation depth the app chose (default: 1 block below its threshold; finalized above it; product §4.2.6) |
| `payment.failed` | A submitted payment's userOp/transaction reverted or expired |
| `request.expired` | A request passed its expiry unpaid |

- Body: `{ id, type, createdAt, data: { paymentId, requestId, txHash, blockNumber, payer, recipient, deliveredToken, deliveredRaw, feeToken, feeRaw, memo, finality } }`. `finality` is `unsafe`, `safe` or `finalized` (§15.3): Base finality is reported by block tags, not by a confirmation count (decision, plan 7.5.2). `payment.failed` adds `reason`; `request.expired` carries `{ requestId, recipient, memo }`.
- Signature header: `Pouch-Signature: t=<unix>,v1=<hex HMAC-SHA256(secret, t + "." + rawBody)>`. Receivers reject if `|now − t| > 300 s` and compare in constant time.
- Delivery: at least once; retries with exponential backoff for 24 h; receivers dedupe by `id`. Every webhook carries `txHash` so the shop can verify onchain independently.

---

## 14. Data and storage

### 14.1 Stores (free tier, L9)

| Store | Holds | Notes |
|---|---|---|
| **Cloudflare D1** (SQLite) | Users, wallets, settings, requests, payments, incoming transfers, names, preferences, apps, webhooks, notifications, quotes (30 s), SIWE nonces (5 min), idempotency keys (24 h), `price_point`, `pool_depth`, `fx_rate`, `cursor` | System of record for offchain data; onchain data is always re-derivable. Free limits: 5 GB, 100k row writes/day; the daily cleanup keeps it small |
| Workers Cache API | Price snapshots (10 s), token list (5 min), FX (5 min), trading candles (5 min) | Per data centre; never the only copy of anything |
| Browser (IndexedDB) | The user's balance timeline and chart cache | Rebuilt from the API at any time |

There is no Postgres, TimescaleDB or Redis in the free setup. Rate limits use D1 counters per address and minute, and Cloudflare's free WAF rules per IP.

### 14.2 Schema rules

- **Amounts are TEXT** holding decimal strings of raw units (R1), with the unit in the column name (`raw_amount`, `usdc_raw`, `price_e8`, `multiplier_wad`). SQLite `INTEGER` (64-bit) and `REAL` (float) MUST NOT hold an amount, price or multiplier. Sums and comparisons happen in TypeScript with `bigint`, never in SQL.
- Addresses: lowercase `TEXT` with a `CHECK (length = 42)`; displayed checksummed.
- `bytes32` values (`payment_id`, `memo`, `request_id`): lowercase hex `TEXT` (66 characters).
- Every onchain-derived row keeps `chain_id`, `block_number`, `block_hash`, `tx_hash`, `log_index`, `block_timestamp_ms` and a `finality` column (`unsafe | safe | finalized`) so reorgs can be undone (§15.3).
- Timestamps: INTEGER milliseconds since the epoch (safe in 64 bits).
- The entities and their fields are those in product §4.7; this document adds the onchain columns above plus `quote` (id, payment_id, calls, preview, snapshot, deadline), `admin_change` (timelock operation id, description, eta) and `cursor` (job, last block).

### 14.3 Personal data

- Stored: wallet addresses, optional Pouch name, settings, email only inside CDP (Pouch receives a CDP user ID, not the email, unless the user adds one for support), country attestation, push subscriptions.
- Not stored: IP addresses beyond request logs (kept 14 days), precise location, identity documents (none at launch).
- **Delete my data** removes the user's rows and push subscriptions and anonymises payments (keeping onchain references). Onchain history can't be deleted; the app says so.

---

## 15. Indexing, confirmations and reconciliation

### 15.1 What is indexed

| Contract / topic | Why |
|---|---|
| PouchRouter `PaymentExecuted` | Receipts, request status, webhooks |
| B20 `Transfer` (`0xddf252ad…`) and `Memo` (`0x6989f581…`) for allowlisted c-stocks, filtered by Pouch addresses in `from`/`to` | Incoming stock, activity, balances |
| USDC `Transfer`, filtered by Pouch addresses | Incoming cash |
| B20 `UIMultiplierUpdated`, `UIMultiplierUpdateCancelled`, `Announcement`, `EndAnnouncement`, `Paused`, `Unpaused`, `PolicyUpdated` for allowlisted tokens | Corporate actions, pauses, policy changes |
| OracleRegistry `OraclePausedSet` | Feed freezes |
| Aero pools `Swap` for configured pools | Trading candles, depth refresh |
| Timelock `CallScheduled` / `CallExecuted` / `Cancelled` | Admin change banners |
| Unknown tokens' `Transfer` to Pouch addresses | Recorded as hidden; never notified |

Joining a memo to its transfer: the `Memo` event is emitted immediately **after** its `Transfer` in the same transaction, so `memo.logIndex − 1` is the transfer. `Memo` itself carries only the caller and the memo.

### 15.2 How (free tier, L9)

There is no WebSocket subscription and no full-chain indexer. Three paths cover what Pouch needs:

1. **Receipt report (instant).** After a user's transaction is included, the wallet posts `{ paymentId, txHash }` to the API. The API fetches the receipt (`eth_getTransactionReceipt`), decodes `PaymentExecuted` itself (it never trusts the client's numbers) and records the payment as `unsafe`. Requests turn "paid" and webhooks are queued at once.
2. **One-minute cron (catches everything Pouch-related).** `eth_getLogs` from the stored cursor to the head (~300 blocks a minute at 200 ms; CDP Node allows 1,000 per call) for these addresses in one call: PouchRouter, the timelock, the OracleRegistry and every allowlisted c-stock, with topics `PaymentExecuted`, `UIMultiplierUpdated`, `UIMultiplierUpdateCancelled`, `Announcement`, `EndAnnouncement`, `Paused`, `Unpaused`, `PolicyUpdated`, `OraclePausedSet`, `CallScheduled`, `CallExecuted`, `Cancelled`. This catches payments whose wallet closed before reporting, plus every admin and corporate-action event. If a run is missed, the next one continues from the cursor.
3. **Money arriving from outside Pouch.** Filtering every c-stock and USDC `Transfer` by thousands of user addresses in `eth_getLogs` doesn't scale, so:
   - **Alchemy Address Activity webhooks** call `POST /v1/hooks/alchemy` (signature verified) when a registered Pouch address receives a token; the Worker checks the token against the allowlist, records the transfer and queues a push. ⚠ T16.
   - **On app open**, the wallet asks the API for transfers since the last one it saw (`alchemy_getAssetTransfers` for USDC and allowlisted c-stocks, proxied), and balances are always read from the chain (`balanceOf` in one batch).
   - `Memo` events for incoming stock are read from the receipt of each recorded transfer (the `Memo` log follows its `Transfer`).

Unknown tokens are never fetched or notified (product §10.5). Pool `Swap` events are not indexed; trading candles come from §12.9.

### 15.3 Reorgs and finality

- Base's guidance for payments: scan up to `head − confirmations`, rewrite overlapping ranges in **one atomic database transaction**, run financial reports only over **finalized** ranges, label recent data as provisional.
- Pouch keeps rows `unsafe` until the safe head passes them, then `safe`, then `finalized`. On a block-hash mismatch, all rows from that block onward are deleted and re-indexed in one transaction, and dependent state (request status, notifications not yet sent) is recomputed.
- **User-facing status:** "Paid"/"Received" at inclusion (1 block). Webhooks: `payment.settled` at inclusion for payments below the app's threshold; at **finalized** (~20 min) above it (default $1,000).

### 15.4 Reconciliation

- Every `PaymentExecuted` is matched to its `payment` row by `paymentId` **and** its recipient, delivered token and delivered amount; a request is marked paid only when all four match the signed request. An event with a known `paymentId` but other terms is recorded as `external` and never settles anything. Unmatched events (direct contract calls) create rows marked `external`.
- Daily: for addresses active in the last day, read balances from the chain (`balanceOf`, batched) and compare with recorded transfers; any difference raises an alert. Spread across runs to stay within the free limits.
- Daily: the router's balance of every allowlisted token and USDC should equal stray deposits only; any non-zero balance opens a `rescue` task.

---

## 16. Security engineering

### 16.1 Threat model

| Threat | Mitigation |
|---|---|
| Bug in PouchRouter | Small surface, immutability, invariant tests, fuzzing, independent audit before volume, per-leg value cap, guardian pause, bug bounty |
| Compromised Pouch backend | It can't sign; the router enforces bounds; the wallet decodes calldata itself and checks request signatures; fee rate is onchain; preferences and names are signed by users |
| Compromised admin key | Safe multisig + 48 h timelock; bounded parameters; guardian can only pause; users see scheduled changes |
| Malicious SDK app | Same decoder; signature firewall in Pouch Wallet; requests signed by recipients |
| Oracle failure, stale price | Freshness, sequencer and registry checks; continuity check; PAUSED state |
| Pool manipulation / sandwich | Exact-output with signed `maxIn`; band vs reference; TWAP check after hours; size caps; Aero's dynamic fee rises with manipulation |
| Look-alike tokens, address poisoning | Address-only allowlist; hidden unknown tokens; look-alike address warnings (product §10.5) |
| Phishing signatures | Signature firewall; CDP Policy Engine; only Pouch domains serve requests |
| Paymaster proxy abuse | No sponsorship at launch (L8), so there is nothing to drain; the proxy still accepts only Pouch sessions / API keys and allowlisted calls, with rate limits |
| Unlimited approval to a gas paymaster | Approvals to a USDC paymaster are capped to a few transactions' worth, shown on the confirm screen, and never unlimited |
| Account takeover | Passkeys; no SMS login; app lock; daily limits; security notifications |
| Issuer actions (freeze, seize, pause, policy change) | Pre-checks, graceful errors, disclosures; Pouch can't prevent them |
| Supply-chain attack on npm packages | Lockfiles, pinned versions, `npm audit`/Socket checks, minimal dependencies in the wallet bundle, Subresource Integrity for any external script (none planned) |
| XSS in the PWA | Strict Content-Security-Policy (no inline scripts, `connect-src` limited to Pouch API, RPC, CDP, keys.coinbase.com), React escaping, no `dangerouslySetInnerHTML`, Trusted Types where supported |

### 16.2 Web security headers

| Header | Value |
|---|---|
| `Content-Security-Policy` | Per page: `default-src 'self'; script-src 'self' <hashes of the page's inline scripts>; style-src 'self'; img-src 'self' https://metadata.coinbase.com data:; font-src 'self'; connect-src 'self' https://api.usepouch.xyz; frame-src https://keys.coinbase.com; worker-src 'self'; manifest-src 'self'; object-src 'none'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'; require-trusted-types-for 'script'; trusted-types default pouch-sw`. The wallet SDK origins (`https://*.coinbase.com`, WalletConnect `wss://…`, CDP iframes) join connect-src and frame-src with the wallet layer (Stage 9), checked against what the SDKs load |
| `Cross-Origin-Opener-Policy` | `same-origin-allow-popups` (required by the Coinbase popup) |
| `Strict-Transport-Security` | `max-age=63072000; includeSubDomains; preload` |
| `X-Content-Type-Options` / `Referrer-Policy` | `nosniff` / `strict-origin-when-cross-origin` |
| `Permissions-Policy` | `camera=(self)` (QR scanning), everything else off |
| `X-Frame-Options` | `DENY` (older browsers; `frame-ancestors 'none'` for the rest) |
| `Cache-Control` | `/_next/static/*`: `public, max-age=31536000, immutable`; `/sw.js`: `no-cache` |

> **Decision (plan 8.5.3): build-time hashes.** A Next.js static export puts inline scripts in every page, which `script-src 'self'` blocks. `apps/web/scripts/postbuild.mjs` hashes each page's inline scripts into that page's CSP in `_headers`; `/*` carries the 404 page's CSP and every page rule detaches it (`! Content-Security-Policy`), because two CSP values on one response would both be enforced. Cloudflare Pages allows 100 rules and 2,000 characters a line: the step fails the build past either, and fails it if a page has a style attribute, an inline event handler or a `javascript:` URL. Paths with an id (`/pay/:id`, `/stocks/:token`) are rewritten to one static page each, which keeps the rule count down.
>
> **Trusted Types (plan 8.5.4).** Turbopack's runtime loads route chunks by setting `script.src` to a plain string. The `default` policy (`apps/web/src/lib/trustedTypes.ts`) accepts only same-origin `/_next/static/…js` URLs without a query, and defines no HTML or script-text rules, so `innerHTML`, script text and every other script URL stay blocked. The `pouch-sw` policy allows `/sw.js` alone. No other policy may be created.

### 16.3 Secrets and keys

| Secret | Where | Rotation |
|---|---|---|
| CDP API keys (bundler/Paymaster URL key, server API key) | Cloudflare Worker secrets (`wrangler secret put`); backend only | Quarterly and on suspicion |
| 0x API key, RPC and Alchemy keys, Alchemy webhook signing key, sanctions API key | Worker secrets; backend only | Quarterly |
| Webhook signing secrets | Per endpoint; never stored: derived as HMAC-SHA256(`WEBHOOK_KEY`, endpoint id and version), shown once when the endpoint is set (decision, plan 7.5.1: the server must re-derive the secret to sign, so a stored hash would not do) | Replace the endpoint |
| `WEBHOOK_KEY` | Worker secret (32 random bytes) | Rotating it changes every endpoint's secret, so apps re-register |
| VAPID private key | Worker secret | Yearly |
| Admin, guardian and treasury Safe signers | The owner's three separate devices (§9.1); a hardware wallet when affordable; people added as the team grows | When a device is lost or replaced, and when people join |
| Deployer key | Hardware wallet; used once; holds no permissions after deployment | n/a |

### 16.4 Audit and disclosure

- Before meaningful volume: an external audit of PouchRouter, and a review of the quote → decode → sign path.
- `SECURITY.md` with a disclosure address; a bug bounty after launch.
- Incident runbook (§18.5).

---

## 17. Testing and verification

### 17.1 Test layers

| Layer | Tool | What |
|---|---|---|
| Unit (contracts) | `forge test` with base-std mocks | Every branch of `pay`/`swap`/`send`; errors; admin bounds |
| Unit with real precompiles | `base-forge test` | B20 behaviour (memo, pause, policy, multiplier) in-process |
| Fork (mainnet state) | `base-forge test --match-path "test/fork/*" --fork-url $BASE_RPC_URL` | Real c-stocks, real Aero pools, real feeds: exact-output sells, executor-policy acceptance of the router, band maths against live prices |
| Invariant / fuzz | Foundry invariant tests | No-change invariant (including donated tokens), exactly-once, payer never debited above `maxIn`, recipient always gets `exactOut`, fee ≤ ceil(rate) |
| Decimal tests | Forge + TS | 8/6/8/18 decimal combinations, multipliers 1.0, 1.0005, 8.0, extreme `uint128` max; per-leg cap catches a 100× error |
| TypeScript unit | Vitest | Planner, quote maths (shared vectors with Solidity), decoder, EIP-712 types, SIWE |
| Integration | Anvil fork + local services | Quote → simulate → sign (local smart account) → index → webhook |
| End-to-end | Playwright on real devices (iOS Safari PWA, Android Chrome) | Passkey creation, Coinbase popup, push, QR scanning |
| Mainnet canary | Small real payments from a team wallet each deploy | Builder Code suffix present; receipts and webhooks |

### 17.2 Foundry configuration

The live file is `contracts/foundry.toml`. Its main settings:

```toml
[profile.default]
solc = "0.8.39"
evm_version = "prague"
optimizer = true
optimizer_runs = 200
bytecode_hash = "none"
remappings = [
    "forge-std/=lib/forge-std/src/",
    "@openzeppelin/contracts/=lib/openzeppelin-contracts/contracts/",
    "base-std/=lib/base-std/src/",
]

[rpc_endpoints]
base = "${BASE_RPC_URL}"
```

**Contract size (EIP-170):** Base mainnet refuses to create a contract whose runtime code exceeds 24,576 bytes (checked 11 Dec 2026 with `eth_call` creations against `mainnet.base.org`: 24,576 bytes succeed, 24,577 fail with `CreateContractSizeLimit`). At 10,000 optimizer runs PouchRouter was 27,358 bytes and could not have been deployed; at 200 runs it is 23,494 bytes, for about 0.2% more gas per call (same fork state: `pay()` to cash 572,294 → 573,292). forge tests and `forge script` simulation do **not** enforce the limit, so `test/unit/CodeSize.t.sol` does, keeping at least 512 bytes of room, and the local stack (`npm run stack`) deploys on a real base-anvil node, which does.

There is **no `hardfork` key**. Base's fork has no documented foundry.toml setting for Denim. The `base-forge` wrapper turns the Base precompiles on (`FOUNDRY_BASE=true`), and v1.5.1 defaults to Denim. Libraries are git submodules, pinned to tags: forge-std v1.17.0, OpenZeppelin v5.7.0 and base-std v2.0.0-Denim.

Commands:
- Unit tests, no network: `forge test --no-match-path "test/{fork,b20}/*"` (or `npm run test:contracts`). Tests that need the real B20 precompiles go in `test/b20` and run with `base-forge`.
- Fork tests on mainnet state: `base-forge test --match-path "test/fork/*" --fork-url $BASE_RPC_URL` (or `npm run test:fork`).

Pitfall: stock `forge` 1.10.1 also passes the fork tests, with or without `--hardfork base:Denim`. But it reports about 3× the gas of `base-forge` for the same B20 calls (266k against 87k for one pull, deliver and return). Use `base-forge` for anything that measures gas or checks behaviour after a hardfork. Every fork test asserts `block.chainid == 8453` in `setUp`.

### 17.3 Test data on testnets

There are **no Coinbase c-stocks on Base Sepolia**. For testnet runs, Pouch creates its own 8-decimal B20 Asset tokens through the factory (`createB20`), its own feeds (mock aggregators), and its own pools. These test the plumbing only; anything that depends on Coinbase's policies, real liquidity or real feeds is tested on a **mainnet fork**.

### 17.4 Shared test vectors

A JSON file of amount/price/multiplier cases with expected outputs, used by both the Solidity tests and the TypeScript tests, so the router and the quote service can't drift apart.

### 17.5 Hard rules → tests

| Rule | Test |
|---|---|
| R1–R5 (units) | Lint rule banning `number` for amounts; decimal tests; type-level branded `RawAmount`/`UsdMicros` types |
| R6–R8 (arithmetic) | Shared vectors; fuzzing of rounding directions; cap test |
| R9–R12 (addresses) | Decoder tests with look-alike tokens; recipient-check tests (B20 `0xef` code, pools, router) |
| R13–R16 (prices, time) | Stale/paused/negative feed fork tests; sequencer down simulation; deadline tests |
| R17–R22 (signing) | Router access tests; decoder mismatch tests; approval amount tests; paymentId replay tests |
| R23–R25 (keys, data) | Secret scanning in CI; bundle scan for provider keys; request-log review |

---

## 18. Environments, deployment and operations

### 18.1 Environments

| Environment | Chain | Contracts | Purpose |
|---|---|---|---|
| Local | `base-anvil --fork-url $BASE_RPC_URL` (Base precompiles on, Denim) | Deployed per run | Development |
| Preview | Base Sepolia | Test router + test tokens | UI previews per branch (Cloudflare Pages preview URLs, free) |
| Staging | Base mainnet | A staging router with tiny caps and a team-only allowlist of addresses | Real-liquidity rehearsal |
| Production | Base mainnet | Production router | Users |

### 18.2 Hosting: free tier on Cloudflare (L9)

Pouch's hosting budget is **$0 a month**. Everything runs on Cloudflare's free plan, and Pxxl keeps only the domain registration (L6). Pxxl was considered first: its free plan has no databases, worker services or cron, and its cheapest working plan is $5/month. Vercel was also considered: it can't run the always-on parts, and its free plan is non-commercial.

| Part | Free service | Notes |
|---|---|---|
| PWA and pay page (`usepouch.xyz`) | **Cloudflare Pages** | Static export; security headers (§16.2), including `Cross-Origin-Opener-Policy: same-origin-allow-popups`, in a `_headers` file (max 100 rules); SPA fallback in `_redirects`. 500 builds/month |
| API (`api.usepouch.xyz`), paymaster proxy, webhook receiver | **Cloudflare Worker** (one Worker, Hono routes) | 100,000 requests/day; 10 ms CPU; 50 outbound requests per invocation |
| Scheduled jobs | **Cron Triggers** on the same Worker | 3 of the 5 free schedules used (§12.11) |
| Database | **Cloudflare D1** | 5 GB; location hint **Western Europe** (`weur`), the closest to Africa, Europe, the Middle East and South Asia |
| Delivery retries | **Cloudflare Queues** | 10,000 operations/day |
| Secrets | Worker secrets | §16.3 |
| DNS | Cloudflare (free zone) | `usepouch.xyz` nameservers changed at Pxxl to Cloudflare's. ⚠ If Pxxl doesn't allow nameserver changes, the app moves to `app.usepouch.xyz` (CNAME) and the apex redirects (T16) |

**Free-tier budget and what happens at the limit**

| Limit | Pouch's use | At the limit |
|---|---|---|
| 100,000 Worker requests/day | ~20–30 requests per active user per day (balances, prices, quote, report) → roughly **3,000–5,000 daily active users** | Requests fail with error 1027 until midnight UTC. Alert at 70%; upgrade to Workers Paid ($5/month, 10M requests/month) before reaching it |
| 10 ms CPU per invocation | Workers mostly wait on the network; signature checks and encoding are small | Measure every route in staging (T16). If a route exceeds it, move that work to the client or upgrade |
| 50 outbound requests per invocation | JSON-RPC batching keeps quotes at 2–5 | Batch more; never one request per call |
| 100k D1 row writes/day | Quotes, nonces, payments, price points | Store quotes only when shown; daily cleanup |
| Alchemy 30M compute units/month | Transfer lookups on app open, webhooks | Cache lookups per address for 1 minute |

**Self-custody makes the free tier acceptable.** If Cloudflare is down or a limit is hit, the Pouch app stops working, but **no funds are at risk**. Users' money stays in their own wallets and can be moved with any other Base wallet. The wallet says so on its error screen.

**Backups:** D1 Time Travel (point-in-time restore; ⚠ the free-plan retention window is unconfirmed, T16) plus a weekly `wrangler d1 export` kept by the owner. The chain is the system of record for money, so payments can be rebuilt from `PaymentExecuted` logs.

**Upgrade path, in order:** Workers Paid ($5/month: 10M requests, 30 s CPU, more D1 and Queues) → a paid RPC with WebSockets → a long-running indexer (Ponder) when real-time indexing of all transfers is needed.

### 18.3 CI/CD

- On every pull request: lint, typecheck, unit tests, Solidity tests (mocks + base-forge), fork tests on a pinned block, bundle secret scan, dependency audit.
- Contract deployments are manual, from a script, rehearsed on a mainnet fork first and checked against a written checklist (one operator, L2), with the transaction batch prepared in the Safe.
- Releases tag the router address and ABI hash; the SDK refuses to run against an unknown router.

### 18.4 Monitoring and alerts

| Signal | Alert when |
|---|---|
| Router events | Any revert spike; any `InvariantBroken` (page immediately); router holds a non-zero balance |
| Feeds | A Tier 1 feed's `updatedAt` older than expected during a session; registry pause; continuity check trip |
| Sequencer | Feed reports down |
| Pools | Depth of a Tier 1 pool falls by > 50%; `observationCardinality` too low |
| Gas | Share of quotes blocked for "no ETH or USDC for gas"; USDC paymaster errors (if used) |
| Indexer | Cursor more than 5 minutes behind head (3 missed cron runs); reorg deeper than 10 blocks |
| Free-tier usage | Worker requests > 70% of the daily 100k; D1 writes > 70%; Alchemy compute units > 70% of the month; any error 1027 |
| Coinbase API | Errors, schema changes, token list diffs |
| 0x | Error rate; RWA authorisation errors |
| Timelock | Any `CallScheduled` (notify the team and users) |
| Product | Quote failure reasons, after-hours gaps, Builder Code attribution rate |

### 18.5 Runbooks

- **Pause:** guardian Safe calls `pause()`; the wallet shows "Payments are paused; your funds are safe in your wallet"; receiving and sending without conversion through plain transfers still work in the wallet.
- **Feed or pool incident for one stock:** the price engine marks it PAUSED (offchain, instant); schedule `setTokenConfig(convertible = false)` through the timelock if needed.
- **Stray tokens in the router:** identify the sender from logs; `rescue()` to the treasury; return to the sender.
- **Base upgrade:** run the fork test suite against the new hardfork on Vibenet/Sepolia as soon as it is scheduled; re-run on mainnet after activation.
- **USDC paymaster outage:** the wallet falls back to ETH gas if the account holds ETH; otherwise it shows "You need a little ETH on Base to pay the network fee". No money moves.

---

## 19. Known technical difficulties

The hard parts, found during research, and how Pouch handles each.

| # | Difficulty | Why it is hard | Handling |
|---|---|---|---|
| 1 | **Executor policy applies to the router** | Since Denim, every B20 transfer checks `TRANSFER_EXECUTOR_POLICY` on `msg.sender`. If Coinbase's policy for a stock ever excludes PouchRouter, all conversions of that stock fail | Pre-check per stock in every quote; fork tests against real tokens; monitor `PolicyUpdated`; fall back to cash delivery / "can't convert" with a clear message |
| 2 | **No onchain market-status signal** | Feeds only freeze; holidays and halts aren't flagged; Chainlink's own pages disagree on the weekend boundary | Session calendar + freshness + continuity; conservative CLOSED rules; observe feeds for a full week before launch |
| 3 | **Feeds can be very old while LIVE** | 24 h heartbeat and 0.5% deviation: a quiet stock's price may be hours old during a session | Band and TWAP checks against the DEX, not freshness alone; LIVE max age 26 h |
| 4 | **Dynamic pool fees and MEV tax** | The Aero fee changes per block and an MEV tax applies to high priority fees, so simulated output ≠ executed output | Signed tolerances (0.5%), reverting instead of overpaying, modest priority fees, re-quote on revert |
| 5 | **Thin pools** | Most c-stock pools are shallow (AAPLc ~$280k vs NVDAc ~$4.3M); only ~20 of 88 pooled tokens absorb $500 | Depth model, per-leg caps, splitting across stocks, Tier system |
| 6 | **Two Slipstream deployments** | Liquidity moved to the new Aero factory in Oct 2026; routers only work with their own factory's pools | Pool map pinned per stock and timelocked; direct pool calls with `isPool` validation; re-check pool choice monthly |
| 7 | **Smart wallets can't use B20 `permit`** | B20 permit is EOA-only (no ERC-1271) | Batch `approve` + call atomically (EIP-5792); for EOAs without batching, two transactions + approval reset |
| 8 | **`eth_getCode` on B20 tokens is `0xef`** | Naive "is contract" checks misclassify tokens | Use `IB20Factory.isB20` and the allowlist in the recipient check |
| 9 | **200 ms blocks** | Block-count assumptions in libraries and indexers break; log ranges cover only ~200 s per 1,000 blocks; backfills are huge | Time-based logic only; paid RPC with large log ranges or an indexing service; `timestampMs` for ordering |
| 10 | **Coinbase API has no CORS and undocumented rate limits** | Browser can't call it; outages affect token lists | Backend proxy with caching; last-known-good list kept; onchain cross-check |
| 11 | **wagmi 3 vs CDP's wagmi 2 peer dependency** | Mixed versions break connectors | Pin wagmi 2 until CDP supports 3 |
| 12 | **Coinbase popup in an installed iOS PWA** | Popups from standalone PWAs behave differently on iOS; COOP and user-gesture rules apply | Test early on devices; if broken, open the flow in Safari or prefer the CDP embedded wallet on iOS |
| 13 | **Gas in USDC depends on the EntryPoint version** | The Coinbase smart wallet uses v0.6; Circle's USDC paymaster supports only v0.7/v0.8 and 7702; CDP's v0.6 USDC mode is unconfirmed | Pay in ETH where possible; confirm T15 before launch; check `eth_supportedEntryPoints` and each account's EntryPoint at startup |
| 14 | **Multiplier changes are lazy** | No event fires when a scheduled multiplier takes effect | Compare `effectiveAt()` with `block.timestamp` on every read; PAUSED window around `effectiveAt` |
| 15 | **0x RWA gating** | c-stocks may need 0x RWA access, and 0x charges 0.15% on Standard | Aero direct is primary; 0x optional |
| 16 | **Recovery detection** | Synced passkeys can't be detected; owner getters must be confirmed | Count onchain owners for Coinbase wallets; CDP linked methods; attestation otherwise |
| 17 | **History backfill cost** | Etherscan v2 is paid for Base; free RPC log ranges are tiny | HyperSync / Goldsky / paid RPC; backfill in the background ("Building your history…") |
| 18 | **No c-stocks on testnets** | Sepolia can't reproduce Coinbase policies, feeds or liquidity | Mainnet-fork testing is the main integration environment; staging router on mainnet with tiny caps |
| 19 | **Sanctions oracle freshness** | The Base deployment's last update was March 2026 and its source isn't verified | Oracle + API, cached; API is authoritative |
| 20 | **Chainlink feeds need sign-off** | Chainlink asks integrators to contact them before production use of these feeds | Contact before launch; document the integration |
| 21 | **Users pay gas (L8)** | New users usually hold USDC, not ETH; a stocks-only wallet can't move anything without gas money | ETH or USDC gas per §10.6; clear "you need a little ETH or USDC" message; Add money flow recommends keeping ~$1 for fees |
| 22 | **One operator (L2)** | Every admin key, alert and incident lands on one person; no second reviewer for deployments | Safe keys on three separate devices; guardian pause on the phone; alerts to phone push and email; deployments rehearsed on a fork first and checked against a written checklist instead of a second reviewer |
| 24 | **Free-tier limits (L9)** | 100k requests/day, 10 ms CPU and 50 outbound requests per invocation; no long-running processes, so no real-time indexing of every transfer | On-demand design (§12, §15.2); JSON-RPC batching; heavy work on the client; usage alerts at 70%; $5/month upgrade ready |
| 23 | **Fee in stocks** | Stock-as-is sends charge the fee in that stock, so the treasury accumulates many small stock balances subject to multipliers, policies and pauses | Treasury is a Safe that passes receiver policies; fee balances are tracked like user holdings; the owner converts them periodically |

---

## 20. Open technical questions

| # | Question | How to resolve | Blocks |
|---|---|---|---|
| T1 | ~~Does each c-stock's executor/sender/receiver policy authorise PouchRouter (and fresh smart wallets)?~~ **Resolved 11 Dec 2026: yes, for all 13 Tier 1 stocks.** All use policy 5 on all three scopes; it authorises arbitrary addresses (blocklist behaviour). An `eth_simulateV1` run on mainnet state had a newly deployed contract pull (`transferFrom`), deliver (`transferWithMemo`) and return (`transfer`) each stock successfully, and a control case reverted (`scripts/checks/t1_executor_policy.py`). The simulation returned empty revert data, but a Solidity fork test with `base-forge` shows the exact `InsufficientAllowance(spender, allowance, needed)` error reaching the caller (`contracts/test/fork/ExecutorPolicy.fork.t.sol`), so errors can be decoded. Policies can change: rerun before launch and on every `PolicyUpdated` | Same script against the deployed router address after deployment | Every conversion |
| T2 | Exact Chainlink weekend boundary and overnight behaviour per feed | Record `updatedAt` for all 13 feeds over a full week | Market state |
| T3 | ~~`observationCardinality` and fee behaviour of every Tier 1 pool~~ **Resolved 11 Dec 2026 (structure; fee behaviour over a week still to watch):** all 13 pinned pools are the deepest for their stock, are `isPool`, have USDC as token0 and tick spacing 10, decode with the six-field `slot0`, and serve `observe([1800, 0])`. Cardinality: 5,401 for nine pools, 3,600 ANTc, 2,000 CRCLc and INTCc, **1,801 MSTRc** (raise before launch, plan 2.2.6). Fees read 275–1,418 pips (SNDKc highest) (`scripts/checks/pool_check.py`) | Rerun before launch | After-hours TWAP |
| T4 | ~~Is the Coinbase TokenFactory's creation history readable onchain (events) to cross-check the allowlist?~~ **Answered 11 Dec 2026:** the TokenFactory (ERC-1967 proxy, implementation `0xbbcb…28ca`) exposes no "is this our token" view; only its creation events could prove it, which needs a log index or archive RPC. A cheaper necessary check: every genuine c-stock grants `MINT_ROLE` and `BURN_ROLE` to Coinbase's TokenSupplyManager `0xd1ca…664c` (checked on four Tier 1 stocks). It is not sufficient, since anyone can grant roles on their own token, so the Coinbase API list stays the authority and every allowlist change is reviewed by a person (plan 4.6.3) (`scripts/checks/bytecode_probe.py`) | Use the role check as a gate in 4.6.3 | Token list integrity |
| T5 | Does `wagmi` 2.x's latest release export `baseAccount`, and does `@coinbase/cdp-wagmi` work with `paymasterService`? | Install and test | Wallet integration |
| T6 | Coinbase popup inside an installed iOS PWA | Device test | iOS onboarding |
| T7 | ~~Coinbase Smart Wallet owner getters in the deployed implementation~~ **Resolved 11 Dec 2026:** factory v1.1 points to implementation `0x00000110dcdedc9581cb5ecb8467282f2926534d`, which has `ownerCount()`, `ownerAtIndex(uint256)`, `isOwnerAddress`, `isOwnerBytes`, `nextOwnerIndex()` and `removedOwnersCount()`. The recovery check reads `ownerCount() >= 2` (`scripts/checks/bytecode_probe.py`) | n/a | Recovery check |
| T8 | CDP Policy Engine criteria for end-user typed-data signing | CDP docs / test | Signature firewall for embedded wallets |
| T9 | Which smart-account implementation and EntryPoint CDP embedded smart accounts use | Deploy one and inspect | USDC gas option (§10.6), recipient check |
| T10 | Are c-stocks RWA-gated on 0x, and does 0x route the Aero pools on Base? | 0x dashboard and `/sources?chainId=8453` | 0x route (optional) |
| T11 | Does Basescan show B20 `Memo` events? | Make a `transferWithMemo` and look | Receipts UX |
| T12 | ~~Measured gas for `pay`/`swap`/`send`~~ **Resolved 11 Dec 2026:** measured with `base-forge` on a mainnet fork; see §9.8 and `contracts/snapshots/` | Re-measure after any router change | Fee estimates shown to users; USDC paymaster approval size |
| T13 | ~~Is permit pause-gated; what is the `ALWAYS_BLOCK` policy ID~~ **Resolved 11 Dec 2026 from base-std v2.0.0-Denim:** `permit` is **not** pause-gated (like `approve`, it only sets an allowance); `ALWAYS_BLOCK_ID = (uint64(ALLOWLIST) << 56) | 1` = 72057594037927937, and `ALWAYS_ALLOW_ID = 0` | n/a | Edge cases only |
| T14 | Can the same Coinbase smart wallet be deployed on another chain to recover a wrong-network deposit? | Testnet trial | Support process |
| T15 | Does CDP Paymaster have a documented USDC-gas (ERC-20) mode for EntryPoint v0.6, and is the developer billed anything? Does the Coinbase smart wallet popup offer paying gas in USDC itself? | CDP docs/support; a $1 test on mainnet | USDC gas for Coinbase smart wallets (§10.6) |
| T16 | Free-tier fit: (a) does every API route stay under 10 ms CPU on Workers; (b) do Alchemy's free Address Activity webhooks cover Base, and how many addresses per webhook; (c) does Pxxl allow changing `usepouch.xyz`'s nameservers to Cloudflare; (d) D1 Time Travel retention on the free plan; (e) do the CDP server SDKs run on Workers, or must Pouch call CDP's REST API directly; (f) Cloudflare, Alchemy and GeckoTerminal terms for commercial use on free plans | (a) measure in staging; (b)(e) provider docs and a test; (c) Pxxl domain panel; (d)(f) docs and terms | Hosting (§18.2), money-in alerts (§15.2) |

---

## Appendix A: Addresses

All on Base mainnet (8453) unless marked. Checked 10 December 2026.

### A.1 Base system and B20

| Contract | Address |
|---|---|
| B20 Factory (precompile) | `0xB20f000000000000000000000000000000000000` |
| PolicyRegistry (precompile) | `0x8453000000000000000000000000000000000002` |
| ActivationRegistry (precompile) | `0x8453000000000000000000000000000000000001` |
| BaseTime predeploy | `0x4200000000000000000000000000000000000030` |
| GasPriceOracle predeploy | `0x420000000000000000000000000000000000000F` |
| WETH | `0x4200000000000000000000000000000000000006` |
| Multicall3 | `0xcA11bde05977b3631167028862bE2a173976CA11` |
| Permit2 | `0x000000000022D473030F116dDEE9F6B43aC78BA3` |
| CreateX | `0xba5Ed099633D3B313e4D5F7bdc1305d3c28ba5Ed` |
| ERC-4337 EntryPoint v0.6 | `0x5FF137D4b0FDCD49DcA30c7CF57E578a026d2789` |
| ERC-4337 EntryPoint v0.7 | `0x0000000071727De22E5E9d8BAf0edAc6f37da032` |
| Safe v1.4.1 SafeL2 singleton | `0x29fcB43b46531BcA003ddC8FCB67FFE91900C762` |
| Builder Code registry | `0x000000BC7E6457e610fe52Dcc0ca5b3ce59C8E80` |

### A.2 Coinbase, Chainlink, USDC

| Contract | Address |
|---|---|
| USDC | `0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913` |
| Coinbase tokenized stocks TokenSupplyManager | `0xD1Ca4dAcdf3231011D175351f1f02D15C7c5664C` |
| Coinbase tokenized stocks TokenFactory | `0x4bA3E29E254F25E94E61C4c9d67b37027331534D` |
| OracleRegistry (feed pause) | `0x3f3E8cf41cdd3b1D118c16471aB0113DfDDd5CaD` |
| Chainlink L2 sequencer uptime feed | `0xBCF85224fc0756B9Fa45aA7892530B47e10b6433` |
| Chainalysis Sanctions Oracle (⚠ unverified source) | `0x3A91A31cB3dC49b4db9Ce721F50a9D076c8D739B` |

### A.3 c-stocks with NAV feeds

| Ticker | Token | NAV feed (proxy) | Feed risk category |
|---|---|---|---|
| AAPLc | `0xb200000000000000000000C2e324d24d7eEcd1fb` | `0x787f13dEa48Db0897CbCDD985de77809D837F988` | custom |
| AMZNc | `0xb200000000000000000000d9192b6B456483C2E8` | `0x06A8E4b3aBB3B7543d8396FB2B763d22820cB295` | custom |
| ANTc | `0xb20000000000000000000016e38FD364d271Ba28` | `0xeEDc7412E991a3F2BD693eb2aC7fB0F27d4660dA` | low |
| CRCLc | `0xB20000000000000000000019f6E7C675b73C2e4D` | `0x0231cF2635D1E17bB5c2462cc7504Ba1fBd61f33` | custom |
| GOOGLc | `0xb2000000000000000000002D0BA3164cc74f58B7` | `0x5bF49E0ffA937CE2FfF033c739aD7C634c4D34F2` | low |
| INTCc | `0xB2000000000000000000004AFF16039bA04bdFBc` | `0xAB657C39bac0D5886250D70849e2E3E008F2EECB` | custom |
| METAc | `0xb2000000000000000000008bC8786B856E61707C` | `0x6526aE6797A76123638b863AeE4dD27Ba4E4b27D` | custom |
| MSFTc | `0xB200000000000000000000Ab99cFa739E253872B` | `0xeB10A6c9aa7E537aEd766C08c35Dae35B321b18c` | custom |
| MSTRc | `0xb2000000000000000000004884b426556b92883d` | `0xB3cE282CD188b35DA0E38D8Bc7d58e33173D202a` | custom |
| NVDAc | `0xb20000000000000000000078ee7ce2fE4908108C` | `0x04689a41629776563E6822F76f2e57D148d28513` | custom |
| SNDKc | `0xb200000000000000000000397293Cb8cda9a10c5` | `0x388b0dC46C0Fb05A74BeE0994fa5b02c6Fcca2eA` | custom |
| SPCXc | `0xb2000000000000000000007b9fcbd005511aCBd5` | `0x6A634B235903C4ad6376892180d6fF8612e3Fa68` | custom |
| TSLAc | `0xb2000000000000000000001e800a7f5189430cD0` | `0xFaf869185383a24F8cb00e27BdA6b63B9905DCb4` | custom |
| *(ignore: "Coinbase COIN", not in token list)* | `0xb200000000000000000000c85a31389D71F3ecfb` | `0x408e44f504A7371a345F03a73dDC96A4b48e8aa7` | n/a |

### A.4 Liquidity

| Contract | Address |
|---|---|
| Aero CL factory | `0x9CB220581b91b0C83223012FE69688b92aD07a76` |
| Aero SwapRouter | `0x9Ee35Bf1bd69a03c6F0393582030fCe8Bb93D418` |
| Aero Metaquoter | `0x1dDfeC5058180C207F55BB77D95AcDd0d8227868` |
| Aero pool implementation | `0x1642634C8CB1C9f1B84c9a1a08534F8c3F4E89f8` |
| Aero dynamic swap fee hook | `0xC0ed888AfE87ed1AcF01D9f19bB850159e3ce434` |
| Aero MEV tax module | `0x29F12cE5Be3D88b56D245B7f4E969C518F799a4a` |
| Aero c-stock/USDC pools (all tick spacing 10, USDC is token0; found via `getPool(USDC, token, 10)` on 11 Dec 2026) | AAPLc `0xF5FCB9CDAFcE67d50AfEf298F88E709d2B946BA6` · AMZNc `0x532e0f46d1e528507fc9454d5847c231f23bddf6` · ANTc `0x599c4225fe90214795a0be228d20d7680f8ced15` · CRCLc `0x294666ad6a415e8c33af801225c04079bb4f1133` · GOOGLc `0x16c70f04c3080a127486cdf5a4c33c066bbf47c3` · INTCc `0x3d384288fa79b51de882b06b617ab7989ccad4f3` · METAc `0xd072410fa13d242e1d53721bcf7af02e3455dc96` · MSFTc `0x2740c0faab738f6e346e545fde02aef9b1a01ee7` · MSTRc `0x66dcd42e6314b287110922ae36cb2a8bdeecc153` · NVDAc `0xF668e21993f0ACd7ab00BB1cFbAeD0df28A3C8EC` · SNDKc `0x2836e062a3fe75943a7f4a552e2365b98e414e75` · SPCXc `0x880db7dda4407d99508574e680d067d1164b3cfe` · TSLAc `0x7a33000372f3f028f074182ccb9d16cbeefbf920` |
| Legacy Aerodrome Slipstream factories (not used) | `0x5e7BB104d84c7CB9B682AaC2F3d509f5F406809A`, `0xaDe65c38CD4849aDBA595a4323a8C7DdfE89716a`, `0xf8f2eB4940CFE7d13603DDDD87f123820Fc061Ef` |
| 0x AllowanceHolder | `0x0000000000001fF3684f28c67538d4D072C22734` |
| 0x Settler registry | `0x00000000000004533Fe15556B1E086BB1A72cEae` |

### A.5 Wallets and gas

| Contract | Address |
|---|---|
| Coinbase Smart Wallet factory v1.1 | `0xBA5ED110eFDBa3D005bfC882d75358ACBbB85842` |
| Coinbase Smart Wallet factory v1 | `0x0BA5ED0c6AA8c49038F819E587E2633c4A9F428a` |
| CDP Paymaster ERC-20 (USDC gas) contract (⚠ unconfirmed, T15) | `0x2FAEB0760D4230Ef2aC21496Bb4F0b47D634FD4c` |
| Circle Paymaster v0.7 (USDC gas) | `0x6C973eBe80dCD8660841D4356bf15c32460271C9` |
| Circle Paymaster v0.8 (USDC gas) | `0x0578cFB241215b77442a541325d6A4E6dFE700Ec` |
| SpendPermissionManager (not used; not yet available in Coinbase Wallet) | `0xf85210B21cC50302F477BA56686d2019dC9b67Ad` |
| ENS L2 reverse registrar on Base (ENSIP-19) | `0x0000000000D8e504002cC26E3Ec46D81971C1664` |

### A.6 Pouch (to be filled at deployment)

| Contract | Mainnet | Sepolia |
|---|---|---|
| PouchRouter | TBD | TBD |
| TimelockController | TBD | TBD |
| Admin / Guardian / Treasury Safes | TBD | TBD |

---

## Appendix B: Interfaces, selectors and event topics

### B.1 B20 (IB20 / IB20Asset / IERC8056)

| Signature | Selector / topic0 |
|---|---|
| `transfer(address,uint256)` | `0xa9059cbb` |
| `transferFrom(address,address,uint256)` | `0x23b872dd` |
| `approve(address,uint256)` | `0x095ea7b3` |
| `transferWithMemo(address,uint256,bytes32)` | `0x95777d59` |
| `transferFromWithMemo(address,address,uint256,bytes32)` | `0x929c2539` |
| `isPaused(uint8)` | `0xbc61e733` |
| `pausedFeatures()` | `0xde9997e3` |
| `policyId(bytes32)` | `0xdb3de624` |
| `permit(address,address,uint256,uint256,uint8,bytes32,bytes32)` | `0xd505accf` |
| `uiMultiplier()` | `0xa60bf13d` |
| `newUIMultiplier()` | `0xdc767007` |
| `effectiveAt()` | `0x97a4064f` |
| `balanceOfUI(address)` | `0x437a9958` |
| `totalSupplyUI()` | `0x9bea6429` |
| `toUIAmount(uint256)` | `0x3248d4ff` |
| `fromUIAmount(uint256)` | `0x65cd9b3c` |
| event `Transfer(address indexed,address indexed,uint256)` | `0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef` |
| event `Memo(address indexed caller, bytes32 indexed memo)` | `0x6989f5818dcfd11f8cd53b27c94cec33dae1589735f03e639cba54553a1825e8` |
| event `UIMultiplierUpdated(uint256,uint256,uint256)` | `0x2205df4534432b2f60654a3fdb48737ffdaf3e9edb1a498bd985bc026b15b055` |
| error `InvalidReceiver(address)` | `0x9cfea583` |
| error `PolicyForbids(bytes32,uint64)` | `0xa43fec12` |

ERC-165 interface IDs: `IScaledUIAmount 0xa60bf13d`, `…NewUIMultiplier 0x4bd27648`, `…Balances 0xd890fd71`, `…Conversion 0x57854fc3`.

Policy scope constants (`bytes32`): `TRANSFER_SENDER_POLICY` (`0xb81736c8…27f5`), `TRANSFER_RECEIVER_POLICY` (`0x8a4b3fa2…8363`), `TRANSFER_EXECUTOR_POLICY` (`0x10be5173…f7d8`). Import the full values from base-std's constants rather than copying them by hand.

### B.2 PolicyRegistry

`isAuthorized(uint64 policyId, address account) view returns (bool)` (never reverts) · `policyExists(uint64) view returns (bool)` · `invertedPolicyId(uint64) view returns (uint64)` (bit 63).

### B.3 B20 Factory

`isB20(address) view returns (bool)` · `isB20Initialized(address) view returns (bool)` · `getB20Address(uint8 variant, address sender, bytes32 salt)` · `createB20(uint8 variant, bytes32 salt, bytes params, bytes[] initCalls) payable returns (address)` · event `B20Created(address indexed token, uint8 indexed variant, string name, string symbol, uint8 decimals, bytes variantEventParams)`.

### B.4 OracleRegistry

`getOracleParams(address) view returns (uint256 multiplier, bool paused)` (`0xd4197e82`) · `setOraclePaused(address,bool)` (`0x0dd9faaf`) · event `OraclePausedSet(address indexed token, bool paused)`.

### B.5 Chainlink

`latestRoundData() returns (uint80 roundId, int256 answer, uint256 startedAt, uint256 updatedAt, uint80 answeredInRound)` · `getRoundData(uint80)` · `decimals()` · `description()` · `version()`.

### B.6 Aero pool and factory

`slot0() returns (uint160 sqrtPriceX96, int24 tick, uint16 observationIndex, uint16 observationCardinality, uint16 observationCardinalityNext, bool unlocked)` · `observe(uint32[]) returns (int56[], uint160[])` · `increaseObservationCardinalityNext(uint16)` · `swap(address recipient, bool zeroForOne, int256 amountSpecified, uint160 sqrtPriceLimitX96, bytes data) returns (int256 amount0, int256 amount1)` · callback `uniswapV3SwapCallback(int256,int256,bytes)` · `fee()`, `liquidity()`, `tickSpacing()`, `token0()`, `token1()`, `factory()` · factory `getPool(address,address,int24)`, `isPool(address)`.

### B.7 ERC-1271 / ERC-6492

ERC-1271 magic value `0x1626ba7e`. ERC-6492 wrapped signatures end with the 32-byte suffix `0x6492…6492`; verify with viem `verifyTypedData` / `verifyMessage` on a public client.

---

## Appendix C: External APIs

### C.1 Coinbase Tokenized Stocks API

Base `https://api.coinbase.com/v1/tokenized-stocks`. No auth; no CORS; undocumented rate limits; JSON responses not cached by the server.

| Endpoint | Notes |
|---|---|
| `GET /` | `page_size` (default 100, max 500), `page_token`, `include_zero_supply` (default true). Returns `{tokens, next_page_token}`. Token fields: `contract_address`, `symbol`, `name`, `decimals`, `icon_url`, `total_supply` (decimal-normalised, in tokens), `isin` (underlying), `adgm_isin`, `multiplier` (**JSON number**, already divided by 1e18), `paused_features` (array of ordinals 0–3, omitted when empty), `nav_price`, `nav_price_updated_at`, `description`. Fields with default values are omitted |
| `GET /nav-feeds` | `{nav_feeds: [{contract_address, nav_feed_address}]}` |
| `GET /chains` | `{chains: [{chain_id: "8453", chain: "base", policy_registry_address, token_supply_manager_address, token_factory_address}]}` |
| `GET /total-supply/{address}` | Bare JSON number |
| `GET /metadata/{ticker}` | `contract_address`, `name`, `symbol`, `image`, `prospectus_url`, `description`, `adgm_isin` |
| `GET /images/{symbol}` | 302 to the icon (cached 5 min) |
| `GET /prospectus/{ticker}`, `GET /prospectuses` | Approved prospectus PDFs on adgm.com |
| `GET /corporate-actions` | `ticker`, `page_size`, `page_token`. Items: `id`, `uri`, `contract_address`, `symbol`, `description` (free text, e.g. "Cash Dividend", "8-for-1 Stock Split"), `status` (`CORPORATE_ACTION_STATUS_ANNOUNCED` / `_APPLIED`), `announced_at`, `applied_at` |
| `GET /corporate-actions/{id}` | Adds `multiplier_before`, `multiplier_after` (applied only), `announcements[]` (`announcement_id`, `description`, `tx_hash`, `block_number`, `block_time`), `announcement_tx_hash`, `execution_tx_hash`, `execution_block_number`. No ratio field: ratio = after ÷ before |
| Errors | `{code, message, details}` with service codes: 3 = bad request, 5 = not found, 14 = unavailable |

There is no wallet, balance or trade-history endpoint: holdings come from the chain.

### C.2 Coinbase exchange rates

`GET https://api.coinbase.com/v2/exchange-rates?currency=USD` → `{ data: { currency: "USD", rates: { "NGN": "1368.48", … } } }`. Rates are strings; parse with a decimal library, never `parseFloat` into amounts.

### C.3 CDP Paymaster

`https://api.developer.coinbase.com/rpc/v1/base/<CLIENT_API_KEY>` (`/base-sepolia/` for testnet), JSON-RPC: `pm_getPaymasterStubData`, `pm_getPaymasterData`, `pm_sponsorUserOperation`, `pm_getAcceptedPaymentTokens`, `pm_getAddressSponsorshipInfo`, `eth_sendUserOperation`, `eth_estimateUserOperationGas`, `eth_getUserOperationReceipt`, `eth_supportedEntryPoints`.

### C.4 0x Swap API v2

See §8.7.

### C.5 Sanctions

Chainalysis Sanctions Oracle (`isSanctioned(address) view returns (bool)`); Chainalysis free API `GET https://public.chainalysis.com/api/v1/address/{address}` with `X-API-Key` (⚠ details unverified); TRM free sanctions screening `POST /public/v1/sanctions/screening` (⚠ base URL unverified).

### C.6 Name resolution

ENS Universal Resolver on Ethereum mainnet with CCIP-Read; Basenames use coin type `0x80002105` (ENSIP-19).

---

## Appendix D: Sources

Listed so facts can be re-checked. Nothing in Pouch depends on reading them.

**Base**
- Connect to Base, networks and RPC: https://docs.base.org/get-started/connect-to-base
- Denim, 200 ms blocks, BaseTime: https://docs.base.org/upgrades/denim/200ms-blocks · https://docs.base.org/upgrades/denim/migrate-from-flashblocks
- Finality: https://docs.base.org/specifications/transactions/transaction-finality
- Fees: https://docs.base.org/specifications/transactions/network-fees
- Ordering, liveness: https://docs.base.org/specifications/transactions/transaction-ordering · https://docs.base.org/specifications/security/reliability-and-liveness
- `eth_simulateV1`, `eth_getLogs`: https://docs.base.org/base-chain/api-reference/ethereum-json-rpc-api/
- Upgrades: https://docs.base.org/upgrades/overview
- Payments guidance: https://docs.base.org/build-on-base/accept-payments/watch-for-payments · https://docs.base.org/build-on-base/accept-payments/reconcile-payments
- Builder Codes: https://docs.base.org/base-chain/quickstart/builder-codes
- base-anvil, local devnet, Vibenet: https://docs.base.org/sdks/base-anvil · https://docs.base.org/build-on-base/run-a-local-devnet · https://docs.base.org/build-on-base/test-on-vibenet

**B20 and tokenized stocks**
- B20 spec: https://docs.base.org/specifications/b20/introduction (constants, policies, multipliers, roles and pause, changelog)
- base-std: https://github.com/base/base-std
- Tokenized stocks on Base: https://docs.base.org/specifications/b20/tokenized-stocks-on-base · https://docs.base.org/build-on-base/integrate-defi/list-tokenized-stocks
- Coinbase Tokenized Stocks API: https://docs.base.org/sdks/tokenized-stocks/overview · https://api.coinbase.com/v1/tokenized-stocks
- Prospectus example (MSTRc): https://www.adgm.com/globalassets/market-disclosure/content/prospectus/coinbase-onchain-spv-ltd---prospectus-mstrc---3sept2026.pdf

**Chainlink**
- Tokenized equity feeds: https://docs.chain.link/data-feeds/tokenized-equity-feeds/coinbase
- L2 sequencer feeds: https://docs.chain.link/data-feeds/l2-sequencer-feeds
- OracleRegistry source: https://sourcify.dev/server/v2/contract/8453/0x3f3E8cf41cdd3b1D118c16471aB0113DfDDd5CaD

**Liquidity**
- Aero Slipstream deployment: https://github.com/dromos-labs/metadex-slipstream-public (deployment-addresses/cl-base.json)
- Legacy Slipstream: https://github.com/aerodrome-finance/slipstream
- 0x: https://docs.0x.org (Swap API, exact-out, AllowanceHolder, Settler, RWA access)

**Wallets and gas**
- Coinbase Wallet SDK (formerly Base Account): https://docs.cdp.coinbase.com/coinbase-wallet/overview · https://github.com/base/account-sdk · https://github.com/coinbase/smart-wallet
- CDP Embedded Wallets: https://docs.cdp.coinbase.com/wallets/non-custodial-wallets/overview
- CDP Paymaster: https://docs.cdp.coinbase.com/paymaster/introduction/welcome
- Circle Paymaster: https://developers.circle.com/paymaster (addresses: https://developers.circle.com/paymaster/addresses-and-events)
- Cloudflare Workers limits and pricing: https://developers.cloudflare.com/workers/platform/limits/ · https://developers.cloudflare.com/workers/platform/pricing/
- Cloudflare Pages limits: https://developers.cloudflare.com/pages/platform/limits/
- Alchemy pricing: https://www.alchemy.com/pricing
- Pxxl plans (considered; registrar only): https://docs.pxxl.app/account/plans
- wagmi / viem: https://wagmi.sh · https://viem.sh
- Passkeys: https://passkeys.dev

**Standards**
- EIP-712, ERC-1271, ERC-6492, EIP-681, EIP-5792, ERC-7677, ERC-8021, ENSIP-19: https://eips.ethereum.org · https://docs.ens.domains/ensip/19/
- Web push on iOS: https://webkit.org/blog/13878/web-push-for-web-apps-on-ios-and-ipados/ · RFC 8291, RFC 8292
