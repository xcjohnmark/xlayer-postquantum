# Pouch: Product Specification

> **Product name:** Pouch. A pouch is where you keep what you spend from; in Pouch, that is your stocks.
> **Version:** 1.0 · 30 December 2026 · **Status:** specification for a **real launch** on X Layer mainnet. What is built so far is tracked in [`plan.md`](plan.md).
> **Audience:** engineers, designers, product, legal reviewers and hackathon judges
> **This document is self-contained.** Everything needed to understand, build or explain Pouch is written here, including contract addresses, API endpoints and market facts (Appendices A and B). The sources in §17 are listed only so facts can be re-checked.

**Owner decisions.** These override anything older in this document; the technical consequences are in technical.md §1.4.

| # | Decision |
|---|---|
| L1 | **Real launch** with real users, real stocks and real money on X Layer mainnet, not a demo. Launch with low limits and raise them as the product proves itself. |
| L2 | **One operator** for now: the owner runs Pouch alone. The fee wallet and the relayer wallet are the owner's (technical.md §9.7). |
| L3 | **Pouch fee: 0.5% on every outgoing transaction** (pay, send, buy, sell, swap), paid by the sender on top of the amount. Receiving is free. |
| L4 | **People in countries where xStocks aren't offered are blocked by IP** (the US first of all), together with a country confirmation at onboarding. |
| L5 | **Two ways in from day one:** create a quantum-safe account and add money to it, or bring the stocks you already hold: connect the wallet they are in once and tick what to move, or send them to your Pouch address (§3.3). Pouch never asks for another wallet's recovery phrase. |
| L6 | **Website `usepouch.xyz`**, registered at Pxxl (pxxl.app). |
| L7 | The owner creates the hosting account and the two wallets Pouch needs: one that receives fees, one that delivers payments and holds a little OKB. |
| L8 | **Pouch pays the network fee.** A quantum-safe account can't send its own transaction, so Pouch's relayer delivers it and pays the OKB, out of the 0.5%. |
| L9 | **No hosting budget:** Pouch runs on free tiers ($0/month), on Cloudflare (Workers, D1). Money arriving from outside Pouch shows up within about a minute; Pouch's own payments confirm in seconds. If the free limits are reached, Workers Paid ($5/month) is the first upgrade. |
| L10 | **Quantum-safe by design.** Only post-quantum signatures can move money out of a Pouch account. No ordinary wallet key has any power over it. |

**Scope in one line.** Pouch is two things: **a wallet** where people keep their stocks on X Layer, receive money and stocks, and spend them like cash, and **payment infrastructure with an SDK** that lets developers make tokenized stocks spendable. **Every transaction is started and confirmed by the user.** Pouch has no AI agents, no automated or scheduled transactions and no lending.

---

## Contents

1. [Product overview](#1-product-overview)
2. [How it works](#2-how-it-works)
3. [Use cases and scenarios](#3-use-cases-and-scenarios)
4. [Infrastructure](#4-infrastructure)
5. [Consumer stock wallet](#5-consumer-stock-wallet)
6. [Product features](#6-product-features)
7. [Stock payments](#7-stock-payments)
8. [After-hours transactions](#8-after-hours-transactions)
9. [Stock-to-stock swaps](#9-stock-to-stock-swaps)
10. [Security, risk and compliance](#10-security-risk-and-compliance)
11. [Fees and business model](#11-fees-and-business-model)
12. [Competitive landscape](#12-competitive-landscape)
13. [Scope and hackathon delivery](#13-scope-and-hackathon-delivery)
14. [Success metrics](#14-success-metrics)
15. [Open questions and assumptions to verify](#15-open-questions-and-assumptions-to-verify)
16. [Glossary](#16-glossary)
17. [Sources](#17-sources)
18. [Appendix A: Technical reference](#appendix-a-technical-reference)
19. [Appendix B: Market and ecosystem facts](#appendix-b-market-and-ecosystem-facts)

---

## 1. Product overview

### 1.1 What Pouch is

Pouch makes **tokenized stocks behave like money**: stocks, spendable like cash.

A person holds xStocks (for example AAPLx or NVDAx on X Layer) in an account only they control. **Everything in their Pouch is spendable**: their stocks, and any cash (digital dollars) they happen to hold. With Pouch they can:

- **see** every stock they hold on X Layer, plus any cash, and how much they can spend right now;
- **receive** stocks and cash from anyone, and **request** payment in the form they want (cash or a stock);
- **add money** from an exchange or another wallet, and **buy** stocks with it;
- **send and pay** anyone or any business from cash or from any stock they hold. **The recipient gets what they want** (cash by default, or a stock they chose), and Pouch converts in between, so neither side has to agree on anything;
- **swap** one stock for another, or **sell** a stock for cash, in one step;

and they can do all of this **at any hour, including nights, weekends and US market holidays**. *(The goal. For now, stocks can't be traded on weekends and US market holidays; paying from dollars and sending a stock as it is always work. See technical.md §11.6.)*

People keep savings in Pouch for years. So the account that holds them is **quantum-safe from the first day**: only post-quantum signatures, checked by X Layer itself, can move money out (§1.9).

Pouch has four parts:

1. **Solidity contracts:** the quantum-safe account each person owns, which pays, sells stock and recovers from a lost key, and the factory that creates it.
2. **A wallet app:** the consumer app, at usepouch.xyz.
3. **An API and SDK:** delivers signed payments, prices them and explains them, and lets any app or business accept stock payments.
4. **A 0.5% fee** on what people send, pay, buy, sell and swap.

### 1.2 The problem

Today a stock is a **savings asset that cannot be used as money**.

- **You cannot pay with it.** To use the value of a stock you sell it, wait for settlement (T+1 in the US), withdraw to a bank and then pay. That takes days, and it is impossible at weekends.
- **You can be asset-rich and cash-poor.** Someone holding $10,000 of Apple stock with an empty bank account on a Saturday night cannot pay for an emergency car repair, a hospital deposit or a bus ticket home.
- **Getting paid and staying invested are separate chores.** Money you receive lands as cash, and investing it is another trip to a broker.
- **Only the wealthy get to treat stock as money.** Founders and billionaires routinely **give shares** directly to family and charities and **pay with equity**. Ordinary investors have no simple way to do either.
- **Tokenized stocks fixed the plumbing but not the product.** xStocks on X Layer move between wallets in about a second, at any hour, in tiny fractions. What is missing is the everyday layer on top: a balance you can spend, a checkout, a request, a receipt.
- **Long-term savings sit behind keys that may not last.** Ordinary crypto wallets rely on elliptic-curve signatures, which a large enough quantum computer could forge. No such machine exists today, but stocks are held for ten or twenty years, so the risk belongs to savings before anything else.

### 1.3 Vision

> **Give every stockholder the full flexibility of cash, while their money stays invested in stocks.**

Your portfolio *is* your wallet. Money saved in stocks should be as usable as money in a bank account: receivable, spendable, sendable and swappable, at any hour, to anyone. Your stocks stay invested until the moment you pay, and only the exact amount needed for that payment is sold. When the recipient wants stock too, nothing is sold at all. And when you get paid, you can receive straight into stocks.

### 1.4 Core value proposition

| For | Value |
|---|---|
| **Stockholders** | "Stay invested, and still pay for anything, any time." Hold, receive, spend, send and swap from one wallet, with a clear preview of exactly how many shares each payment uses and how many you keep, in an account built to stay safe for as long as you save. |
| **Recipients** | Get paid in what you asked for: cash, the same stock or a different stock. You never need to know where the money came from. |
| **Businesses and apps** | Accept "pay with stocks" and receive digital dollars (or stock), settled in seconds, with no card network. |
| **Developers** | One SDK call (`quote`, `pay`, `send`, `swap`, `createRequest`) handles pricing, liquidity, after-hours rules, share multipliers and safety checks that every team would otherwise have to learn the hard way. |

### 1.5 Who it is for

- **Primary user:** a person **outside the United States** (for example in Nigeria, India, the Philippines, Argentina, the Gulf or Europe) who holds, or wants to hold, US stocks on X Layer as savings, typically a few hundred to a few tens of thousands of dollars, and who today must keep idle cash "just in case".
- **Secondary users:** freelancers and small online businesses that accept digital dollars on X Layer; friends and families sending money and gifts; developers building payment, wallet or commerce apps on X Layer.
- **Not for:** US persons, or people in the UK, Canada, Australia or sanctioned countries. The issuer does not offer xStocks to them.

### 1.6 Product principles

1. **The user is always in control.** Every payment, send, buy, sell and swap is started by the user and confirmed with their passkey or password. **No AI agents or AI-driven automation, ever.** Ordinary rule-based programs are acceptable when the user has signed exactly what they may do (for example Pouch Credit's repayment, §13.4), but at launch Pouch runs no automatic schedules and no background conversions.
2. **Stocks first; cash welcome, never required.** Stocks are the main thing people hold in Pouch. Cash (digital dollars) is simply another holding: spendable when present, never needed to spend.
3. **Money language, not crypto language.** Show dollars (and the user's local currency) and shares. Cash is shown as "Cash (USD)". Never show "tokens", "gas", "slippage bps" or hex addresses unless the user asks.
4. **Always show "you keep".** Every preview states exactly what is used and what remains: "This uses 0.807 AAPL. You keep 39.193 AAPL."
5. **The payer chooses what to spend; the recipient chooses what to receive.** Neither has to know or care about the other's choice; that is each person's own business. The payer's account reconciles the two in one transaction.
6. **Never surprise on price.** Every conversion is checked against a fair-value reference. If the price is unusual (for example at weekends), the user sees the gap before confirming.
7. **Non-custodial and atomic.** Funds move from the payer's own account to the recipient within one transaction. Pouch never holds them.
8. **Honest about what a tokenized stock is.** Say "AAPL token" or "tracks AAPL", never "Apple shares" or "you own Apple". No promises about voting or redemption.
9. **Quantum-safe, quietly.** Post-quantum signatures protect every account. The app says so once, plainly, and then gets out of the way.
10. **Focused.** Pouch does a few money actions very well rather than every possible financial feature.

### 1.7 Out of scope

- **AI agents** of any kind, including agent payments, agent tools and agent-managed wallets.
- **Automated transactions**, including recurring or scheduled payments, automatic investing of received cash, automatic rebalancing, and keepers acting for users.
- **Borrowing and lending** at launch, including loans against stock and weekend credit advances. Pouch Credit is planned for later (§13.4).
- **Issuing, minting, redeeming or holding custody of stocks.** Pouch is not a broker, exchange or issuer.
- **Trading tools** such as charts-first trading, leverage, perps or options.
- **Card or bank purchases (onramp)** at launch. Users add money by transfer (§5.3). A card/bank onramp is planned for later (§15).
- **Cash-out to local bank accounts or mobile money.** Users can send dollars to an exchange that supports X Layer if they need to.
- **Extra payment features beyond the core set**, such as split bills, beneficiaries/inheritance, allowances, claim links, tax statements and merchant dashboards.
- **US persons**, and anyone else xStocks aren't offered to (§1.5).

### 1.8 Hackathon fit

- **Event:** the X Layer Post-Quantum hackathon, 30 December 2026 to **6 January 2027, 23:59 UTC**; winners are announced on 7 January. Submissions go through https://forms.gle/gqpuhsQB2zLU67A39.
- **Judged on:** commercial potential, real users and onchain activity, how post-quantum technology is integrated, and completeness and user experience.
- **Rules that matter:** the project must run on **X Layer mainnet**; only work done during the event is judged; an existing project must say what is new; made-up functionality can disqualify.

| Criterion | Pouch's answer |
|---|---|
| Commercial potential | A 0.5% fee on money people already want to move, in a market (tokenized stocks) that is growing on X Layer |
| Real users and activity | Every payment, send and sale is one mainnet transaction with a public `Paid` event |
| Post-quantum integration | It protects the thing that matters: moving money. ML-DSA-65 signs every payment and SLH-DSA recovers a lost key, both checked by X Layer's own verifiers |
| Completeness and UX | A finished wallet in plain money language. Nobody has to know what a lattice is to buy lunch |

### 1.9 Why quantum-safe

People hold savings in Pouch for years, and that is exactly where quantum risk matters.

- **The risk.** Almost every crypto account is protected by an elliptic-curve signature. A large, reliable quantum computer could work out the private key from a public key, and a public key becomes visible the first time an account pays. Nobody can do this today, and nobody knows when they will.
- **Why it matters for stocks before lunch money.** A payment is over in a second. A retirement holding sits at one address for decades, and moving everyone's savings in a hurry later is the hard way to fix it.
- **What Pouch does.** Each account accepts only two kinds of signature, both standardised by NIST: **ML-DSA-65** for everyday payments, and **SLH-DSA** for recovery. They rest on different mathematics, so a weakness found in one does not open the other. X Layer verifies both inside the chain.
- **What it does not cover.** The claim is about **who can move money out of a Pouch account**. X Layer itself, the stock and dollar tokens, their issuers and the web still use ordinary cryptography, and Pouch says so (§10.4).

---

## 2. How it works

### 2.1 Foundations: what the user actually holds

Everything in Pouch is built on facts about xStocks on X Layer. These shape every design decision below.

| Fact | Consequence for Pouch |
|---|---|
| An **xStock** (e.g. AAPLx) is an **ERC-20 token with 18 decimals** issued by **Backed Assets (JE) Limited**. It tracks a real share held for the issuer by licensed custodians. | Pouch reads an account's stocks straight from the chain; nothing needs importing. |
| Legally, an xStock is a **certificate that tracks a share**. It is **not a share**: no votes, no shareholder rights. | Copy says "AAPL token" or "Tracks Apple", never "Apple share". |
| **Holding and trading are open to anyone the terms allow**, but only customers verified by the issuer can redeem with the issuer. | Users can hold, receive, send, sell and spend stock through Pouch. Pouch never promises redemption. |
| **Balances rebase.** Dividends and splits change a multiplier, and the plain xStock's `balanceOf` moves with it. | A plain xStock balance already is the share count. |
| **Every xStock has a wrapped version** (an ERC-4626 vault, 18 decimals) whose balance never moves by itself. One wrapped token is worth `multiplier` shares: 1 wrapped AAPL is 1.0038 shares today. **The real liquidity is in the wrapped tokens.** | Pouch keeps, sells and buys **wrapped** xStocks, and always **shows shares** (`convertToAssets`). Plain xStocks that arrive are shown and can be sent; they are wrapped before they can be sold (§4.2.2). |
| **Price reference:** **Chainlink feeds on X Layer price ten wrapped xStocks** (AAPL, CRCL, GOOGL, INTC, MSTR, NVDA, QQQ, SPCX, SPY, TSLA), 8 decimals, updated on a 0.05% move or every 24 hours. They already include the multiplier. The issuer's own API gives a share price for every xStock. | Buying, selling and paying by selling are offered only for stocks with a **trusted reference and a deep pool**. Every stock can still be **received, and sent without conversion**. After-hours conversions follow special rules (§8). |
| **Liquidity:** each stock trades against a digital dollar (USDC or USDG) in a **Uniswap v3 pool** with a 0.05% fee. There are no direct stock-to-stock pools. Depth is concentrated: on 30 December 2026 the dollar side held about $1.19M for SPY, $860K for QQQ, $740K for TSLA, $630K for SPCX, $390K for NVDA, $170K for MSFT, $127K for META and $92K for AAPL. | Stock-to-stock goes through dollars. Per-stock size limits come from live pool depth. Spending suggestions favour the most liquid stocks. |
| **Issuer powers:** the issuer can pause a token, and every transfer checks a **sanctions list**. The receiving account is never consulted. | Every transaction is **simulated before it is sent**. Refusals are explained. A Pouch address can't refuse other tokens, so Pouch controls what it shows and allows instead (§10.5). |
| **Weekend behaviour:** pools trade around the clock; the reference prices follow US sessions. | After-hours payments are possible for liquid stocks, with price limits and consent. |
| **X Layer verifies post-quantum signatures itself**, with built-in contracts for ML-DSA-65 and SLH-DSA-SHA2-128s. | A quantum-safe payment is one ordinary, cheap transaction. |

Other building blocks:

- **Cash (USD)** is three digital dollars on X Layer, all with 6 decimals: **USDG** (`0x4ae46a509f6b1d9056937ba4500cb143933d2dc8`), **USDC** (`0xb6ceceab302e2e4948951ee7843fc24e92933061`) and **USDT0** (`0x779ded0c9e1022225f8e0630b35a9b54be713736`). They are the other side of every stock market, and what businesses and most people want to receive. Pouch shows them together as **Cash (USD)**.
- **The account** is a small contract the person owns. Its address is known, and can receive money, before the contract exists; the first payment creates it (§4.2.1).
- **Network fees** are paid in **OKB** by Pouch's relayer (L8). A payment costs a fraction of a cent.

### 2.2 The core idea: what you spend and what they receive are separate

Every Pouch transaction has two independent sides:

```
   SPEND SIDE (payer chooses)                RECEIVE SIDE (recipient chooses; cash by default)
   ──────────────────────────                ──────────────────────────────────────────────────
   • Cash, if the payer holds any    ──►     • Cash (digital dollars)
   • One or more stocks (sold)      ACCOUNT  • A stock they chose
```

The payer's **account** turns what they spend into what the recipient receives, **in one atomic transaction**. Either the recipient receives exactly what was promised and the payer is debited no more than the preview showed, or nothing happens at all.

Cash on the spend side is optional. A user who holds only stocks pays by selling exactly the stock needed; the dollars exist only inside the transaction, on their way to the recipient.

The two sides are decided by different people. The payer never chooses what the recipient gets, and the recipient never has to ask the payer to hold anything in particular. If you share your address expecting $300 in cash and the sender only holds TSLA, the sender spends TSLA, Pouch converts it, and you receive $300 in cash. Section 2.4 explains how Pouch knows what each recipient wants.

Three rules make this work:

1. **Price every conversion against a fair-value reference** that does not come from the pool being used: Chainlink's feed for that stock, and stricter limits after hours.
2. **Sell exactly what is needed.** For payments, the account sells just enough stock to deliver the exact amount plus the fee (an "exact-output" sale), and never more than the maximum the payer signed. No small leftover cash is left behind.
3. **Simulate before sending.** Pause checks, balances, liquidity and price limits are verified before the user confirms and again before the payment is delivered, and the account enforces the signed amounts when the transaction runs.

### 2.3 The money actions

**Money in**

| Action | Plain-language meaning | What happens onchain |
|---|---|---|
| **Receive** | "Show my address so someone can send me stock or cash." | Anyone transfers an xStock or dollars to the user's address. Nothing to sign for the receiver. |
| **Request** | "Ask someone to pay me a set amount." | A payment link or QR code with the amount, a note and what I want to receive (my default, or a choice for this request). The payer's transaction converts if needed. |
| **Add money** | "Move money in from an exchange or another wallet." | The user sends dollars or xStocks on X Layer to their Pouch address from outside. |
| **Bring your stocks** | "Use the stocks I already hold." | Connect the wallet they are in once, tick the stocks and confirm there; or send them to the Pouch address. From then on they are protected by the quantum-safe account. |

**Converting**

| Action | Plain-language meaning | What happens onchain |
|---|---|---|
| **Buy** | "Turn $500 of my cash into NVDA." | Dollars → NVDAx, delivered to the user. |
| **Sell** | "Turn $300 of my AAPL into cash." | AAPLx → dollars, delivered to the user. |
| **Swap** | "Turn $500 of my AAPL into NVDA." | Sell AAPLx → dollars → buy NVDAx, delivered to the user, in one transaction. |

**Money out**

| Action | Plain-language meaning | What happens onchain |
|---|---|---|
| **Send** | "Send $200 to this address, from my AAPL." | Use the payer's chosen sources (cash and/or stocks) and deliver what the recipient wants (§2.4). If they want cash: sell exactly enough AAPL for dollars. If they want AAPL: transfer AAPL with no conversion. If they want NVDA: AAPL → dollars → NVDA. |
| **Pay** | "Pay this request or QR code." | The same as Send, with the amount, recipient, payment ID and delivery taken from the request. |

Send and Pay are the same action; Pay just reads its details from a request. In every case, what the recipient gets is decided by the recipient, never by the payer.

### 2.4 How Pouch decides what the recipient receives

For every Send or Pay, the quote service resolves the delivery in this order:

1. **The request.** If the payer is paying a request, the request says what to deliver.
2. **The recipient's Pouch setting.** If the address belongs to a Pouch user, their **"When I get paid, I receive"** setting applies: Cash (default) or a stock they chose. Pouch stores this preference against the address and serves it through the API, so any app using the SDK delivers it too.
3. **Cash for every other address.** For any wallet Pouch doesn't know (an exchange deposit address, another wallet app, a business without a request), Pouch delivers **cash (digital dollars)**: the one thing every wallet on X Layer can use.

The payer sees what will be delivered ("They'll receive $200.00 in cash") but cannot change it. If the recipient's chosen stock can't be delivered at that moment (it is paused, the issuer blocks the address, or its pool is too thin), Pouch delivers cash instead and says so in the preview. While the market is closed, a recipient who ticked "When markets are closed, I also accept the stock they pay with" can also be paid in the payer's stock, sent as is (§8.3).

When the payer happens to spend the same thing the recipient wants (cash to cash, AAPL to AAPL), nothing is converted and no price check is needed; only the 0.5% Pouch fee applies, paid in what is sent.

The receive preference only works when the payer uses Pouch (the wallet or an app built on the SDK). Money sent from any other wallet or exchange arrives exactly as the sender sent it.

### 2.5 How value is calculated

For a wrapped xStock with raw balance `b` (18 decimals), rate `m` (shares per wrapped token, 18 decimals, from `convertToAssets(1e18)`) and Chainlink price `p` (dollars per **wrapped token**, 8 decimals, rate already included):

- **Shares shown to the user:** `shares = b × m`. For a plain xStock, `balanceOf` already is the share count.
- **Value in USD:** `value = b × p`. For a plain xStock with `s` shares, `value = s × p ÷ m`.
- **Implied price per share:** `p ÷ m` (for display: "AAPL $250.00 per share").
- **Tokens needed to raise X USD:** `tokens = (X + fee) ÷ executionPrice`, rounded up to the smallest unit; the signed maximum adds a tolerance on top.
- **Cash** is shown at face value: 1 USDG, USDC or USDT0 = $1.00.

Pitfall to avoid: mixing share counts and wrapped token counts. Every API, contract and UI field in Pouch states which unit it uses (`rawAmount` or `shares`).

### 2.6 Market states

Each stock is always in one of four states. The state decides which actions are allowed and how they are priced (full rules in §8). Cash has no market state: it is always spendable and sendable.

| State | Meaning | How it is detected |
|---|---|---|
| **LIVE** | A pricing session is open and the reference price is current. | The session calendar says open **and** the Chainlink feed is fresh **and** the X Layer sequencer is up **and** the stock is not paused. |
| **CLOSED** | Nights not covered by a session, weekends and US market holidays. The reference price is the last session's. | The session calendar says closed, or the feed is not advancing. |
| **PAUSED** | The issuer has paused the token, or a corporate action is being processed. | `isPaused()` on the token or its wrapper, trading halted in the issuer's API, or a multiplier change within 15 minutes of its activation time. |
| **UNPRICED** | The stock has no trusted reference price or too little liquidity. | Neither a Chainlink feed nor an issuer price, or pool depth below the threshold. |

During **LIVE** sessions the feed is, by design, within about 0.05% of its source (its update trigger), so conversions can use a tight band.

### 2.7 Settlement in one sentence

A Pouch transaction is a single X Layer transaction carrying one instruction the user signed with their quantum-safe key. It is final for practical purposes within seconds, emits a `Paid` event that serves as the receipt, and either fully succeeds or fully reverts.

---

## 3. Use cases and scenarios

Every scenario below is **started and confirmed by the person themselves** in the Pouch Wallet, or in an app that uses the Pouch SDK. All users are outside the US. Prices are **illustrative** (AAPL $250/share, NVDA $180/share, TSLA $400/share, GOOGL $200/share, multipliers 1.0 unless stated). The Pouch fee is 0.5%, added on top for the payer (L3).

### 3.1 Stranded on a Saturday night, with no cash at all

**Situation.** Amara, in Lagos, holds 40 AAPL ($10,000) in Pouch and no cash. On Saturday at 11 PM her car breaks down, and the mechanic needs $200 now. He accepts digital dollars on X Layer.

**Flow.**
1. Amara opens Pouch → **Scan** → scans the mechanic's QR code (a request for $200, receive as Cash).
2. The market chip shows: *"US market closed · reference price from Fri 4:00 PM ET."*
3. The preview: *"You pay $200.00. Sell 0.807 AAPL at $249.10 (0.36% below Friday's price). Pouch fee $1.00. You keep 39.193 AAPL."* She ticks "I accept after-hours pricing".
4. She confirms with her passkey, which unlocks her quantum-safe key for this one signature. In one transaction her account sells exactly 0.8069 AAPL for $201.00, delivers exactly $200 to the mechanic and pays the $1.00 fee. She never holds any dollars, and never needs OKB.
5. The mechanic's wallet shows "$200.00 received". Amara's receipt shows the price used and how far it was from Friday's reference.

### 3.2 Getting started: adding money and buying a first stock

**Situation.** Kofi in Accra has $500 on an exchange and has never held a tokenized stock.

**Flow.**
1. Kofi creates a Pouch account with a passkey, saves his recovery code, and taps **Add money**. Pouch shows his address and QR code with a clear warning: *"Send USDG, USDC, USDT0 or xStocks on the X Layer network only."*
2. He withdraws $500 from his exchange to that address on X Layer. A minute later Pouch shows *"You received $500.00"* and a Cash row of $500.
3. Pouch shows a nudge: *"You have $500 in cash. Invest it?"* He taps **Buy** → NVDA → $495. Preview: *"Buy 2.750 NVDA ($495.00) at $180.00. Pouch fee $2.48. Cash after: $2.52."*
4. He confirms. His Pouch now holds 2.750 NVDA, all of it spendable.

### 3.3 Bringing stocks you already hold

**Situation.** Wei already holds AAPLx and METAx in another wallet on X Layer.

**Flow.** Wei creates a Pouch account. Asked "Where are your stocks?", he picks **In OKX Wallet**, connects it once, ticks AAPL and META and confirms each move in OKX Wallet. Each turns lime as it lands, whether it arrives plain or wrapped, and OKX Wallet is disconnected.

- **The stocks move; the wallet isn't imported.** Pouch never spends from the old wallet, because then an ordinary key would still control the savings. Moving them is what makes them quantum-safe.
- **Which wallets:** OKX Wallet, on a computer and on a phone. Next, on a computer, any wallet with a browser extension (plan 9.5.7). Everywhere else, and for anyone who prefers it, the address and QR code.
- **Stocks on an exchange** (the OKX exchange included) can't be connected: the person withdraws them to their Pouch address.
- **Cost:** no Pouch fee. The other wallet pays X Layer's network fee, so it needs a little OKB; Pouch says so before asking for anything.
- **Confirmations:** one for each stock.
- **Privacy:** anyone can see on X Layer that the stocks went from one address to the other. Pouch says so before the move.

### 3.4 Paying a business online

**Situation.** A sneaker business in Buenos Aires uses the Pouch SDK to add a **"Pay with stocks"** button to its checkout.

**Flow.** The customer taps the button. Pouch opens with the business's $140 checkout (order 8812) and proves it on the customer's device. They choose TSLA and confirm. The business receives $140 in digital dollars, and its server marks the order paid through a signed Pouch webhook. A business without a website does the same from Pouch's **Business** screen: type the amount, show the code.

### 3.5 Getting paid straight into a stock

**Situation.** Chidi sells a used laptop for $350 and wants the money to stay invested.

**Flow.** He opens **Request**, enters $350 and switches "I want to receive" from Cash (the default) to **NVDA**. The buyer pays from whatever they hold (cash, AAPL or anything else), and the buyer's transaction converts it, so Chidi receives 1.944 NVDA. It appears in his holdings straight away. Had he left the default, he would have received $350 in cash and seen an "Invest it?" nudge.

### 3.6 Paying a freelancer in stock

**Situation.** A founder in Nairobi owes a designer $1,000. The designer wants to be paid in TSLA as savings.

**Flow.** The designer creates a **request**: $1,000, "I want to receive: TSLA", note "Invoice 27". The founder holds TSLA, so Pouch **transfers 2.5 TSLA as is**, with the payment ID that stands for Invoice 27. Nothing is converted. The founder pays the 0.5% Pouch fee in TSLA (0.0125 TSLA) on top.

### 3.7 A gift that arrives as the stock they like

**Situation.** Lucas holds NVDA and wants to send his sister $50 for her birthday. She is an Apple fan and has set her Pouch to **receive AAPL** whenever she gets paid.

**Flow.** **Send** → $50 from NVDA → his sister's address → note "Happy birthday!". Lucas doesn't choose what she gets; the preview simply tells him *"They'll receive AAPL (their choice)."* His account sells exactly 0.2792 NVDA for $50.25 (the $50 plus the $0.25 fee), buys 0.2000 AAPL and delivers it, in one transaction. His sister's Pouch shows: *"You received 0.2000 AAPL ($50.00) from Lucas · Happy birthday!"*

### 3.8 Paying a friend back

**Situation.** Jo paid for a $120 dinner in Manila. Her friend Ben owes her $30.

**Flow.** Jo sends Ben a $30 **request link** ("Dinner"), receiving as Cash. Ben opens it in Pouch, pays from his TSLA and confirms. Jo receives $30 cash with the note "Dinner". Next time Jo pays for something, Pouch suggests using that $30 cash first.

### 3.9 Paying rent from stock

**Situation.** Rahul in Bengaluru holds NVDA and SPY. His landlord accepts digital dollars on X Layer.

**Flow.** On the 1st of each month Rahul opens Pouch and pays his landlord's saved address $600 from SPY. He sets his **spending order** to "SPY first, then NVDA" and marks a few stocks **"never spend"**, so the wallet suggests the right sources each time. He confirms every payment himself; Pouch never pays automatically.

### 3.10 Rebalancing in one tap

**Situation.** Ahmed in Dubai wants to move $2,000 from AAPL to NVDA on a Tuesday afternoon.

**Flow.** **Swap** → from AAPL → to NVDA → $2,000. Preview: *"Sell 8.00 AAPL, receive at least 11.02 NVDA. Rate 1 AAPL = 1.378 NVDA (reference 1.389; 0.8% difference including the 0.5% Pouch fee)."* One confirmation; both steps run in the same transaction.

### 3.11 Donating stock

**Situation.** Fatima donates $500 from her GOOGL to a charity. The charity publishes a Pouch request link that receives GOOGL.

**Flow.** Fatima opens the link, enters $500 and pays from GOOGL. Because she spends exactly what the charity wants, 2.5 GOOGL is transferred as is, with no conversion (the 0.5% Pouch fee, 0.0125 GOOGL, is paid on top), and the receipt carries the note "Donation 2026". Had the charity asked for cash, the same payment would have arrived as $500 in cash.

### 3.12 Sharing an address, not a request

**Situation.** Ngozi, a translator in Lagos, finishes a job and sends her client her X Layer address, expecting $300 in digital dollars. She doesn't use Pouch; her address is in another wallet app. Her client, Tunde, uses Pouch and holds only TSLA.

**Flow.** Tunde taps **Send** → $300 → pastes Ngozi's address. Pouch doesn't know this address, so it delivers cash. The preview says *"They'll receive $300.00 in cash. Sell 0.7538 TSLA ($301.50 including the $1.50 fee). You keep…"*. Tunde confirms, and Ngozi receives exactly $300. Ngozi never had to ask what Tunde holds, and Tunde never had to ask what Ngozi wants: each made their own choice, and Pouch converted in between.

---

## 4. Infrastructure

### 4.1 Architecture at a glance

```mermaid
flowchart LR
  subgraph Clients
    W[Pouch Wallet: keys, signing, previews]
    D[Developer apps and businesses via SDK / API]
  end

  subgraph Offchain["Pouch services (offchain)"]
    RL[Relayer]
    Q[Quote service]
    SP[Spend planner]
    PE[Price engine]
    CS[Compliance checks]
    RQ[Requests and webhooks]
    IX[Indexer and receipts]
    MD[Market data service]
  end

  subgraph Onchain["X Layer mainnet"]
    F[QuantumAccountFactory]
    A[User's QuantumAccount]
    PQ[Built-in ML-DSA and SLH-DSA verifiers]
    UNI[Uniswap v3 pools]
    CL[Chainlink stock feeds + sequencer feed]
    XS[xStocks and their wrappers]
    USD[USDG, USDC, USDT0]
  end

  BK[(xStocks API)]
  EXT[Senders: other wallets, exchanges, other people]

  W --> Q
  D --> Q
  D --> RQ
  Q --> SP --> PE
  Q --> CS
  PE --> CL
  PE --> UNI
  PE --> BK
  W -->|signed instruction| RL -->|pays OKB| F --> A
  RL --> A
  A --> PQ
  A --> UNI
  A --> XS
  A --> USD
  EXT -->|incoming stock or dollars| A
  A -->|Paid and Sold events| IX
  IX --> RQ
  IX --> W
  PE --> MD
  MD --> W
  MD --> D
```

The rule of thumb: **offchain services plan and explain; the user's account enforces.** The recipient, the exact amount, the fee, the most stock that may be sold and the expiry are all covered by the user's signature and checked **onchain**. A buggy or compromised service, relayer or pool therefore cannot make a user pay more than they signed.

Nothing in the system can start a transaction. Offchain services only prepare quotes and deliver what is already signed; **only the user's signature moves funds.** Receiving needs no signature at all: money and stocks simply arrive at the user's address and the indexer picks them up.

### 4.2 Core components

#### 4.2.1 Wallet layer

- **A quantum-safe account.** Each user has their own `QuantumAccount` contract. It obeys an **ML-DSA-65** everyday key and an **SLH-DSA** recovery key, and nothing else. There is no owner, admin or upgrade path.
- **The everyday key is never stored in the clear.** It is rebuilt for one signature at a time, either from the user's **passkey** (its PRF secret, so a synced passkey works on a new device) or by decrypting it with the user's **password**. Email or SMS login is not offered: whoever takes over the inbox or phone number would hold the wallet.
- **The address comes first.** It is worked out from the two key hashes, so it can receive money straight away. The first payment creates the contract, in the same transaction.
- **Network fees:** Pouch's relayer pays them in OKB (L8). The confirm screen shows the Pouch fee and nothing else to pay.
- **Two ways in (L5):** "Create an account", or "Open my account" with a synced passkey. Stocks held elsewhere are brought in by connecting OKX Wallet once, or by sending them. The connection only moves stocks **in**: plain transfers to the person's own Pouch address, confirmed one by one in OKX Wallet, then forgotten (technical §10.12). Pouch never asks for, accepts or imports another wallet's recovery phrase or private key.
- **Recovery:** the recovery code is shown once at the start and kept only by the user. It can replace a lost everyday key after a **3-day wait**, during which the everyday key can cancel it. So a stolen code alone doesn't take the money at once, and losing the only device doesn't lose it. The user confirms they saved the code before the account is shown as ready.
- **What you see is what you sign:** the wallet builds every preview from the exact instruction it is about to sign (recipient, amounts, tokens, fee), never from text an app or the Pouch server supplies. If it doesn't match the request, the wallet refuses to sign.
- **Signature firewall:** the quantum-safe key signs only Pouch's own typed instructions (pay, sell and pay, convert and pay, change keys, cancel a recovery) and the user's own requests, name and receive preference, each shown in plain words first. There are no token approvals, permits or open-ended signatures to phish.

#### 4.2.2 The account contracts (onchain)

There is no shared contract that every payment passes through. Money goes from the user's own account straight to the recipient, so there is no pool of customer funds, no admin key and nothing for Pouch to pause.

What an account does:

- **Pay:** sends an exact amount of any token, plus the signed fee, to the signed recipient.
- **Sell and pay:** sells just enough stock in a Uniswap v3 pool to deliver an exact amount of cash plus the fee, and never more stock than the signed maximum. Sending the cash to yourself is **Sell**. Paying with dollars for an exact amount of stock is **Buy**.
- **Convert and pay:** a short list of steps (sell, buy, wrap, unwrap) that ends in one payment. It swaps one stock for another, pays from several stocks and cash at once, and spends plain xStocks by wrapping them on the way. One signature, one fee, and either all of it happens or none of it.
- **Refuses anything altered:** every field is signed, so whoever delivers the transaction can change nothing.
- **Pays once:** a `paymentId` works once per account, and each instruction carries the next number in order. A retry or a double tap can't pay twice.
- **Doesn't trust the pool:** the pool can take at most the signed maximum, once, and the whole transaction is undone unless the account received the cash it was promised.
- **Changes and recovers keys:** replaces keys, starts, cancels and completes a recovery.
- **Emits `Paid`** (and `Sold` or `Converted` when stock was sold or converted) with the `paymentId`, amounts, fee and token. That event is the receipt.

An account can't be upgraded, so all of this is settled, reviewed and frozen before accounts hold customers' savings (technical.md §9.6).

#### 4.2.3 Price engine

For each stock, produces a **fair value**, a **market state** (§2.6) and a **maximum safe trade size**.

- **Reference price:** Chainlink `latestRoundData()` for the wrapped xStock (dollars per wrapped token, 8 decimals), with an `updatedAt` freshness check and the **L2 sequencer uptime feed** (`0x45c2b8C204568A03Dc7A2E32B71D67Fe97F908A9`). The issuer's API price per share, multiplied by the wrapper's rate, is the second opinion.
- **Feed map check:** before a feed is used for a stock, its `description()`, `decimals()` and price level are checked against the issuer's price and the pool's price. The map lives in the shared, reviewed allowlist.
- **Session calendar:** NYSE/Nasdaq sessions and holidays, cross-checked against whether the feed is actually advancing.
- **Pool price:** spot and a short time-weighted average (e.g. 30 minutes) from each stock's Uniswap v3 pool.
- **Multiplier watch:** the current multiplier, and any scheduled one with its activation time, from the token and the issuer's API.
- **Depth model:** for each pool, the largest trade that keeps price impact under the cap (default 1%), refreshed every 5 minutes; every quote still checks the pool live before signing.
- **Output per stock:** `{state, refPrice, refUpdatedAt, dexSpot, dexTwap, gapBps, maxSafeSizeUsd}`, served to the spend planner and shown in the UI.

#### 4.2.4 Quote service

- **Resolves what the recipient receives** (§2.4): the request, then the recipient's Pouch preference, then cash for unknown addresses; falls back to cash if the chosen stock can't be delivered.
- Builds a **quote** for a requested action: sources, the pool, fee, delivery amount, the signed maximum and an **expiry**.
- **Works out the signed maximum from the reference price, never from the pool's own quote.** A pool that has been pushed to a bad price can't write its own limit.
- Runs a full **simulation** (`eth_call` on the latest block) of the instruction: pauses, balances and output amounts. The relayer simulates again, with the real signature, before it spends any OKB.
- Returns a human-readable preview ("Sell 0.805 AAPL… You keep…") together with the instruction for the user to sign.

#### 4.2.5 Spend planner

Turns "pay X" into a **suggested** set of sources. **The user sees and can change the suggestion before confirming.**

Inputs: amount, what the recipient receives, the user's settings (cash first, spending order, "never spend" list), holdings, the market state of each stock and depth limits.

Default suggestion:

1. **Cash first, if the user holds any:** idle cash isn't invested, so spending it first keeps more money in stocks. The user can switch this off in Settings or per payment.
2. **Then stocks**, choosing only stocks that are LIVE, or CLOSED and within band if the user accepts after-hours pricing. PAUSED and UNPRICED stocks are skipped.
   - Follow the user's **spending order** if set; otherwise start with the most liquid stocks.
   - Skip stocks on the **"never spend"** list.
   - Split across several stocks when one would exceed its `maxSafeSizeUsd`.
3. **Size each stock source** to raise exactly the remaining amount plus the fee, with the signed maximum adding a tolerance.
4. If the amount can't be raised within limits, return a clear error with options: a smaller amount, different stocks, or waiting for the market to open.

Until accounts can spend from several sources in one instruction (§4.2.2), the planner picks the one source that covers the whole payment.

#### 4.2.6 Requests and webhooks

- **Payment request:** amount (in USD, optionally shown in local currency), what the recipient wants to receive (**Cash by default**, or a specific stock, or "any"), recipient address, note or invoice ID, expiry, whether it is single-use or reusable, and whether the recipient also accepts the payer's stock as is while markets are closed (§8.3).
- **"Any" means nothing is converted.** The recipient takes whatever the payer spends: cash if the payer has enough, otherwise one stock the payer holds, sent as is for the requested dollar amount at its last reference price. Pouch never sells or buys for an "any" request, so it works at any hour and never touches a pool. (Decision 6.2.3.)
- **Requests are signed by the recipient** with their quantum-safe key (typed data: recipient, amount, asset, note, expiry, request ID). The payer's wallet checks that signature, and that the key belongs to the recipient's address, before showing the request. Neither someone editing a link nor a compromised Pouch server can change who gets paid or how much. A stock amount is stored in wrapped tokens, so a dividend or split can't change it.
- **Links and QR codes:** `https://usepouch.xyz/pay/{requestId}` and a QR code for the same link. Both open the Pouch Wallet, or any wallet app that integrates the SDK.
- **Receive preferences:** each Pouch user's "When I get paid, I receive" setting is stored against their address and served by `GET /v1/receive-preference/{address}`, so any app using the SDK delivers what the recipient wants. Unknown addresses resolve to cash.
- **Webhooks for developers:** `payment.settled`, `payment.failed`, `request.expired`, signed with an HMAC secret, and sent only after the indexer sees the transaction confirmed onchain. Each webhook carries the transaction hash so the business can check it independently.
- **Confirmation depth for businesses:** small payments count as settled after one X Layer confirmation. Above a threshold the business sets (default $1,000), `payment.settled` waits until the block is final on Ethereum. A screenshot or an on-page "success" message is never proof of payment.

#### 4.2.7 Indexer and receipts

- Indexes `Paid`, `Sold`, `Converted` and `FeePaid` from Pouch accounts, and transfers of supported stocks and dollars to and from Pouch users.
- **Detects incoming stock and cash from any source** (other people, exchanges, other wallets, Pouch payments), so holdings, notifications and activity are always complete. Incoming transfers of unrecognised tokens are recorded but never shown in Activity or notified (§10.5).
- Produces **receipts**, the **activity feed** and **payment status** for requests and webhooks.
- **How it runs on the free tier (L9):** Pouch payments are recorded the moment the wallet reports them (and checked onchain); a one-minute job catches anything missed, money from outside Pouch and corporate actions, together with a check each time the app opens. Details: technical.md §15.2.

#### 4.2.8 Compliance checks

- **Eligibility:** country self-attestation at onboarding plus IP/geolocation checks. People detected in a country where xStocks aren't offered cannot buy, sell or convert stocks.
- **Token allowlist:** only xStock and wrapper addresses published by the issuer and checked onchain (plus the three dollars), which protects against look-alike tokens. A short curated list of other real assets is shown with Send out only; every other token is hidden. See §10.5.
- **Address screening:** the sanctions list the xStocks themselves enforce, plus a screening provider.
- **Recipient check:** if the recipient address has contract code, it must be a known wallet type (Pouch accounts, known smart wallets and multisigs). Payments to token contracts, liquidity pools or unknown contracts are blocked, or need an explicit "I know this contract can receive funds" confirmation.
- **Token list integrity:** each address on the allowlist is checked against the issuer's API and onchain (symbol, decimals, the wrapper's underlying asset, the pool's two tokens) before any change reaches the app.
- **Transfer pre-checks:** a full simulation of every stock movement, plus the trading-halted flag from the issuer's API.
- **Limits:** per-transaction and daily limits by user tier (§10.3).

#### 4.2.9 Market data (charts, price history, change figures)

Everything the wallet draws as a chart or a "change" figure is read-only and never affects what a transaction does.

**Where it comes from.** X Layer keeps every past block, one a second. For each moment on a chart, one read returns every listed stock's pool price, its shares per token, and the account's balances, all as they were in that block. The wallet does this itself, straight from X Layer: no Pouch server, no price website, and so nobody new learns what someone holds.

- **Price** is the stock's own pool price: the price Pouch shows everywhere else, moving day and night. So the end of a chart always equals the figure above it.
- Prices are **per share**: each reading includes how many shares a wrapped token stood for at that moment, so dividends and splits don't break the line.
- A single stray trade is not a price move: each moment takes the middle of three neighbours. The last point is always the live price.
- A stock's history begins when its pool did, so "All" is short at first.
- These figures are for looking at. What a payment converts at has its own checks (§4.3, technical §7).

**Change figures**

- **A stock's move** over a range: price now against price at the start, as dollars and percent.
- **On the Stocks list:** the past 24 hours.
- **Everything you hold** (Home): see §5.8. Pouch does **not** show profit and loss at launch, because stocks arriving from other wallets have no known purchase price (§15).

**Local currency**

- Amounts and charts can be shown in the user's display currency. USD → local rates come from a free public source (technical §12.9), refreshed daily, with daily history for charts. The rate's source and time are shown under any converted amount.

**API (served to the Pouch Wallet and SDK users)**

- Price and portfolio history are read on the device, with no server endpoint (L9)
- `GET /v1/transfers/{address}?since=` (signed in, own address: the transfer history the device builds from)
- `GET /v1/fx?currency=NGN`

### 4.3 Transaction flows

#### 4.3.1 Pay (recipient receives cash), market LIVE or CLOSED

```mermaid
sequenceDiagram
  participant U as Payer's wallet (holds only AAPL)
  participant Q as Quote service
  participant RL as Relayer
  participant A as Payer's QuantumAccount
  participant PQ as X Layer's ML-DSA verifier
  participant P as Uniswap v3 pool
  participant Rx as Recipient

  U->>Q: pay $200 to Rx, deliver cash
  Q->>Q: reference price, signed maximum, simulate
  Q-->>U: preview + instruction to sign
  U->>U: reviews, confirms with passkey, signs with ML-DSA-65
  U->>RL: signed instruction
  RL->>RL: simulate with the real signature
  RL->>A: sellAndPay (createAndSell the first time)
  A->>PQ: is this signature valid?
  A->>P: exact-output sale for $201.00
  P->>A: $201.00, then asks for 0.8069 AAPLx
  A->>P: pays it, only if within the signed maximum
  A->>Rx: exactly $200.00
  A->>A: $1.00 to the fee wallet
  A-->>U: Paid and Sold events = the receipt
```

If the payer holds enough cash, the account pays with that and sells nothing.

#### 4.3.2 Send or Pay when no conversion is needed

1. The payer spends exactly what the recipient wants: cash to a recipient who wants cash, or AAPL to a recipient who wants AAPL. For stocks, the app converts USD to raw tokens with the reference price.
2. The quote service simulates the payment (pause, sanctions list, balance).
3. The payer confirms, and the account sends the exact amount plus the fee.
4. The indexer records the transfer and its `paymentId` for both sides.

No price limit applies because nothing is converted. Transfers with no conversion work in **every market state except PAUSED** and for **every xStock**, including those without price feeds.

#### 4.3.3 Send or Pay when the recipient wants a different stock

1. Quote: a sell step (NVDAx → dollars) and a buy step (dollars → AAPLx). The buy is exact-output (exactly the AAPLx the recipient should receive), and the sale raises exactly the dollars it needs plus the fee. Each step has its own reference check.
2. The account runs both steps in one transaction and delivers AAPLx.

Details in §9.

#### 4.3.4 Buy, Sell and Swap

The same instructions with the user's own account as the recipient:

- **Buy:** dollars → stock. One step.
- **Sell:** stock → dollars. One step; the cash stays in the account.
- **Swap:** stock → dollars → stock. Two steps.

The preview shows exactly what arrives and the most that can leave.

#### 4.3.5 Pay a request

1. The payer opens a request link or scans its QR code. The request fixes the amount, what the recipient receives, the recipient and the payment ID.
2. The flow continues as 4.3.1 (cash), 4.3.2 (same stock) or 4.3.3 (different stock).
3. The indexer marks the request paid and fires the developer's webhook.

#### 4.3.6 Receiving and adding money

1. A sender (another person, an exchange withdrawal, the user's own other wallet, or a Pouch payment) transfers dollars or an xStock to the user's address on X Layer. The receiver signs nothing.
2. The indexer detects the incoming transfer, checks the token against the allowlist and updates holdings.
3. The wallet notifies the user ("You received 0.2000 AAPL from Lucas", "You received $500.00"). For incoming cash it shows an **"Invest it?"** nudge that opens **Buy**; nothing happens unless the user acts.

#### 4.3.7 After-hours conversions

The same as the flows above, but the signed maximum uses the **CLOSED band** (§8.3). The pool price must sit within the band around the last reference price and within a band around the pool's own recent average. The user must explicitly accept after-hours pricing in the preview.

### 4.4 Liquidity

| Source | Used for | Availability | Notes |
|---|---|---|---|
| **User's cash, if any** | Paying with no conversion and no price risk | Always | Comes from money received, sales and transfers in. Never required. |
| **Uniswap v3 pools (wrapped xStock/dollar)** | All conversions: send, pay, buy, sell, swap | 24/7 | One pinned pool per stock, 0.05% fee, called directly by the account; used for exact-output payments. |
| **An aggregator** (not used) | Could give better routes for large trades | 24/7 | Would mean trusting more contracts. The account checks only what arrived and what left, so it could be added later without weakening that. |

**Size limits.** For each stock the price engine publishes `maxSafeSizeUsd`, the trade size that keeps price impact at or below 1% (configurable). The spend planner never exceeds it per stock. Larger payments are split across stocks or are declined with a clear explanation. Launch limits are lower still (§10.3).

**Liquidity tiers shown to users:**

| Tier | Criteria | Stocks on 30 December 2026 | Allowed actions |
|---|---|---|---|
| **Tier 1: Spendable** | Has a Chainlink feed **and** `maxSafeSizeUsd ≥ $1,000` | AAPL, NVDA, QQQ, SPCX, SPY, TSLA (to confirm by measuring depth) | All conversions (send, pay, buy, sell, swap), including after hours |
| **Tier 2: Limited** | Has a deep pool, and the issuer's price as its only reference, or a feed but a thin pool | META, MSFT | Conversions in small amounts while LIVE; transfers with no conversion |
| **Tier 3: Hold and send** | No usable pool or no reference | Every other xStock | Can't be converted: receive, and transfer to recipients who want this stock |

### 4.5 Settlement

- **Atomicity:** each user action is one transaction. It succeeds entirely or reverts entirely. There are no partial fills.
- **Exactly once:** each `paymentId` is paid once per account, and each instruction uses the account's next number, so a signed payment can never run twice. If the app loses track of a submitted payment (timeout, app closed), it checks the account before allowing a retry, and a retry reuses the same `paymentId` and terms.
- **Finality:** X Layer makes a block every second. Pouch shows "Paid" after one confirmation. Nothing leaves X Layer, so its withdrawal window to Ethereum is irrelevant.
- **Exact delivery:** in payments, the recipient always receives the signed amount, and the stock sold is bounded by the signed maximum. Payments leave no stray cash behind.
- **Receipts:** the `Paid` event is the canonical receipt, for stock and for cash. `Sold` and `Converted` say how much stock it took.
- **Payment references:** the event carries the `paymentId`. The order or invoice number it stands for is stored offchain with the request and shown on both parties' receipts.
- **Failure handling:** if simulation fails before signing, the user sees the specific reason and an alternative (e.g. "This stock's pool is too thin for $900. Try $400, or pay part from NVDA."). If the transaction reverts onchain (for example because the price moved past the signed maximum), nothing moves, and Pouch, not the user, has paid the network fee.
- **Reconciliation:** the indexer matches every `Paid` event to its offchain record, updates request status, fires webhooks, and flags any mismatch for review.

### 4.6 Integrations

| Integration | Purpose |
|---|---|
| X Layer's ML-DSA-65 and SLH-DSA-SHA2-128s verifiers (Appendix A) | Checking every signature that moves money |
| X Layer's open-source post-quantum JavaScript library | Making those signatures in the browser |
| xStocks API (`https://api.xstocks.fi/api/v2/public`) | Token list, share prices, trading-halted flags, multipliers and their activation times |
| xStocks and wrapper contracts | Transfers, shares per wrapped token, pause state, sanctions list |
| Chainlink stock feeds + L2 sequencer uptime feed | Reference prices, freshness, sequencer status |
| Uniswap v3 pools | Stock ↔ dollar liquidity, exact-output payments, recent average price |
| OKX Wallet | Where many X Layer users already hold stocks and dollars: they send from it, and can pay a request from it |
| Address screening provider | Sanctions compliance |
| X Layer's past blocks | Price and balance history for charts (§4.2.9) |
| FX rate provider | Local-currency display and chart history |
| Push notification service (web push) | Money received, payments, corporate actions (§5.6) |

### 4.7 Data model (offchain)

| Entity | Key fields |
|---|---|
| **User** | id, country attestation, age attestation, tier, created_at |
| **Account** | user_id, address, signer_hash, recovery_hash, method (passkey / password), created_onchain, recovery_saved, first_activity_at, history_backfilled |
| **Profile** | user_id, pouch_name (unique, optional), name_signature (the account's signature binding the name to the address) |
| **Settings** | user_id, cash_first, spending_order[], never_spend[], receive_preference (cash / a stock; public via API, signed by the account), after_hours (ask / never), daily_limit_usd, large_payment_threshold, display_currency, language, app_lock, notification_prefs |
| **SavedAddress** | user_id, label ("Landlord"), address, pouch_name (if any), created_at, last_paid_at |
| **Payment** | id (= paymentId), kind (send / pay / buy / sell / swap / send_out), payer, recipient, sources[], delivery {asset, amount}, fee {asset, amount}, market_state, ref_prices[], gap_bps, reference, request_id, tx_hash, status (quoted / submitted / settled / failed / expired) |
| **IncomingTransfer** | id, user_id, token, raw_amount, from_address, tx_hash, payment_id (if any), detected_at |
| **PaymentRequest** | id, recipient, amount_type (fixed / open), amount_usd or raw stock amount (fixed only), receive_asset (cash / stock / any), accept_stock_when_closed, note / invoice_ref, expiry, reusable, recipient_signature, created_by_app (optional), status (open / paid / expired / cancelled) |
| **Price and balance history** | Not stored (L9): read from X Layer on the user's device |
| **FxRate** | currency, rate_per_usd, source, time |
| **Notification** | user_id, kind, payload, read, created_at |
| **App (developer)** | id, name, api_key, webhook_url, webhook_secret |

---

## 5. Consumer stock wallet

### 5.1 Experience goals

- A first-time user can **add money and buy a first stock, or pay someone from stocks they already hold, within a few minutes** of opening the app.
- Every screen answers three questions: **What do I have? What can I spend right now? How many shares will this use?**
- It should feel like a modern payments app (pay, send, receive, request, scan, activity) that happens to be funded by stocks. It should not feel like a trading app.
- **Platform:** a mobile-first web app that can be installed to the home screen (a PWA), working in mobile and desktop browsers. Passkeys, camera scanning and web push all work in the browser. Native iOS and Android apps may follow; the spec doesn't depend on them.
- **Language:** English at launch; other languages later (§5.7).

### 5.2 Information architecture

```
Home (portfolio chart, Spendable now, holdings) ─┬─ Pay (scan / link / address / Pouch name)
      ├─ Send (to an address or Pouch name, from cash or any stock)
      ├─ Receive (address, Pouch name & QR) · Request (link & QR) · My requests · Add money
      ├─ Buy (stock list) · Sell · Swap
      ├─ Holdings ── Cash · Stock detail (chart; spend from, send, buy more, sell, swap)
      │            · Other assets (send out) · Hidden tokens (view only)
      ├─ Activity ── Receipt (share)
      ├─ Notifications
      └─ Settings ── Profile & Pouch name
                     · Cash first · Spending order · Never spend · When I get paid
                     · Limits & tier · After-hours · Saved addresses · Display currency
                     · Language · Notifications · Security (keys, recovery, app lock)
                     · Country & disclosures · Help & support · Sign out · Delete my data
```

### 5.3 Screens

**Onboarding**
1. Welcome: "Your stocks, spendable." Two choices: **"Create an account"** (a passkey, or a password where the device's passkeys can't protect the key) and **"Open my account"** (a synced passkey from another device). Pouch never shows a field for another wallet's recovery phrase or private key.
   Then **save the recovery code**: shown once, to download or write down. The person confirms they saved it before the account opens.
2. Country confirmation, confirmation of being 18 or older, and plain-language disclosures: what a stock token is (a token that tracks a share, issued by Backed Assets (JE) Limited, not the share itself); that Pouch is not available to US persons or in the other excluded countries; that only customers verified by the issuer can redeem; and that selling may be taxable where you live.
3. Later, in Settings, after the first payment: choose a **Pouch name** (e.g. `amara`), which other people can pay instead of pasting an address. The account signs the name, so Pouch's server can't point it at a different address.
4. **"Where are your stocks?"** with four answers: **In OKX Wallet** (connect once and pick what to move), **In another wallet** or **On an exchange** (send to your address), and **I don't have any yet** (start with dollars). It can be done later. Anything already sent to the address appears automatically.

**Bringing stocks from OKX Wallet**
1. Three promises, before anything opens: you confirm every move in OKX Wallet; we never ask for a recovery phrase; it disconnects when your stocks arrive.
2. **On a computer** with OKX Wallet's extension, the wallet answers on the same page. **On a phone**, Pouch shows a four-digit code and opens OKX Wallet, which opens a Pouch page. That page shows the full address the stocks will go to, asks whether it is yours, and asks for the code. It warns against a link or a code from anyone else. The code is for one account only: if the link changes, the page asks again.
3. Pouch lists the xStocks found on X Layer, all ticked, and says that anyone can see transfers on X Layer.
4. The person confirms each stock in OKX Wallet. It turns lime when X Layer confirms it arrived, never sooner. Stopping halfway is fine: what moved has moved, the rest stays.
5. Clear answers when it can't go ahead: no OKX Wallet here; no stocks found on X Layer; not enough OKB for the network fee (how much is needed); the person said no.
6. **"Use my address instead"** is on every one of these screens. Rules: technical §10.12.

**Home**
- **Spendable:** one number for everything that can be spent, in USD, with the local currency beneath once exchange rates are live (§4.2.9).
- **How it moved**, in a sentence: "▼ $18.00 (0.29%) past 24 hours".
- **Hide amounts:** the eye beside Spendable. It hides what you own and what has moved on every screen, and never an amount you are typing, asking for or signing, nor a receipt you opened. It is a choice of this device, also in Settings, and is never sent to Pouch. brand.md §5.4.
- **One chart for everything you hold**, over 24 hours, 4 days, 1 week or 1 month. Dragging along it changes the number and the sentence to that moment. §5.8.
- **Spendable now breakdown** on tap (cash + stock that can be sold within limits). Example: "$9,412 spendable now · Market closed: after-hours limits apply."
- **Market chip:** "US market open" / "Closed · prices from Fri 4:00 PM ET" / "AAPL paused (dividend update)".
- Two buttons: **Pay** and **Add**. Scan and notifications sit at the top; Send, Receive, Request, Buy, Sell and Swap are one tap away.
- **Holdings list:**
  - **Cash (USD)** as the first row, shown only when the user holds some, with an "Invest" shortcut.
  - Every xStock in the account with shares (multiplier-adjusted, plain and wrapped together), and value, beside its real logo. Sorted by value.
  - **Other assets** (e.g. OKB), shown only when present, below the stocks, with Send out only and not counted in Spendable now (§10.5).
- **Recent activity**, including money received.

**Stock detail**
- **Price per share** and how it moved, in a sentence.
- **Price chart:** one line over 1D, 4D, 1W, 1M or All, with its high and low, and a thin track under the hours the US market was shut. Dragging along it changes every figure on the screen. §5.8.
- **You have / Worth / Moved:** your shares, their value, and how much the range changed it. They follow the finger too.
- When opened from Buy for a stock the user doesn't hold, the same screen shows the chart, price and **Buy** only.
- Actions: **Pay with it** and **Swap**, with Send, Buy more and Sell one tap away.
- Corporate actions explained: "Dividends grow your shares. Your 10.000 AAPL became 10.005 AAPL on 12 Nov (dividend, after tax withheld)."
- Liquidity tier and the maximum that can be spent instantly ("Up to $3,200 right now").

**Cash**
- Balance, recent cash in and out, and two actions: **Buy a stock** and **Send cash**. No chart: cash is always $1.00.

**Pay**
1. Amount (keypad, with local currency shown underneath).
2. Recipient: scan a QR code, open a link, choose a saved address, type a **Pouch name**, or paste an address, in the `0x` style or OKX Wallet's `XKO` style (technical.md R10). Shows what they will receive, as decided by the recipient (their request, their Pouch setting, or cash).
3. **Spend preview** (the core screen), for example for a user who holds no cash:
   - "You pay **$200.00**"
   - "Sell **0.807 AAPL** at $249.10 per share · 0.36% below last reference"
   - "**You keep 39.193 AAPL**"
   - "Pouch fee: $1.00 · Network fee: included"
   - If the user holds cash, a "From cash: $X" line appears first.
   - **"Change sources"**: pick which stocks and how much from each, or switch cash off.
   - After-hours notice when it applies, with the price gap and an explicit "I accept after-hours pricing" step.
   - The recipient line shows the first and last characters of the address and, if they have one, their Pouch name, all taken from the instruction being signed.
   - **Large or first-time payments:** a payment above 20% of holdings, or the first payment above $250 to a new address, shows a second confirmation: *"First payment to this address. Payments can't be reversed. Pouch support will never ask you to send money."*
   - **Quote timer:** the preview is valid for 30 seconds and refreshes itself when it expires. If the refreshed numbers changed by more than 0.5%, the changed lines are highlighted and the user must confirm again.
   - If the amount is more than the user can spend, the preview says so and offers the maximum ("You can spend up to $9,412 right now").
4. Confirm with passkey → **Sending…** (pending) → **Paid** → receipt. "Paid" appears only once the transaction is confirmed onchain. If confirmation takes longer than 30 seconds, the payment shows as **Pending** in Activity and the app keeps checking; it never offers a second payment while one is pending (§4.5).

**Send**
- Amount → recipient (saved address, Pouch name or pasted address) → **spend from** (suggested sources; change if you like) → note → preview. The preview shows what they will receive, read-only: *"They'll receive $50.00 in cash"* or *"They'll receive 0.2000 AAPL (their choice)"* → confirm.

**Scan**
- The camera reads three kinds of QR code: a **Pouch request** (opens Pay with the request filled in), a **plain X Layer address** (opens Send to that address), and a standard payment link with an address and amount (EIP-681 `ethereum:` format, for chain 196 only; opens Send with the amount filled in). A code for another network is refused with "This code is for another network."
- Pasting a request link or address into Pay works the same way.

**Receive**
- The user's address, Pouch name (if set) and QR code, with "Share" and "Copy", and the warning: *"Send USDG, USDC, USDT0 or xStocks, on the X Layer network only. Other tokens won't appear in Pouch, and money sent on other networks may be lost."*

**Request**
- **Amount type:** a fixed amount, or **open amount** (the payer chooses, e.g. donations or tips).
- Amount, note or invoice, **"I want to receive"** (your setting by default; can be changed for this request), "When markets are closed, I also accept the stock they pay with" (your setting by default), single-use or reusable, expiry (default 7 days for personal requests; businesses set their own, e.g. 15 minutes at checkout) → the account signs the request → share link or show QR.
- A dollar request for a stock delivers that stock worth the dollar amount at payment time; a request written in shares delivers exactly those shares.

**My requests**
- A list of the user's requests with status: Open, Paid (with who paid and the receipt), Expired, Cancelled. Reusable requests list every payment received.
- **Cancel** an open request. The wallet stops showing it to payers; because a signed request stays valid until its expiry, personal requests use expiries no longer than needed.

**Pay page for people without Pouch** (`https://usepouch.xyz/pay/{requestId}`)
- Anyone opening a request link without Pouch sees a web page with the amount, the note, the recipient's Pouch name or address, and what the recipient will receive.
- They can **pay from any wallet on X Layer** (OKX Wallet, for example) by sending digital dollars, or **open Pouch** to pay from stocks.
- For those payments the page shows the address, the exact amount and the network warning. A plain transfer can't carry the request's ID, so the page explains that the recipient will see it as money received, not as "request paid".

**Add money**
- **Bring stocks from a wallet:** connect it once, tick what to move, confirm there (§3.3).
- Explains the other way in: send dollars or stocks **on X Layer** from an exchange or another wallet (shows address, QR and the network warning). Incoming funds appear automatically.

**Buy / Sell / Swap**
- **Buy:** from Cash, choose a stock from the **stock list** (search by name or ticker; shows its logo, price and move over the past 24 hours; only stocks with a price feed can be bought) and an amount → preview (shares received at least, price vs reference, fee, cash after) → confirm. If the stock has a pending corporate action, the preview warns first.
- **Buy with no cash:** Buy offers "Add money" or "Swap from a stock you hold".
- **Sell:** choose a stock and an amount → preview (cash received at least, price vs reference, fee, shares you keep) → confirm.
- **Swap:** from a stock, to a stock, amount → preview with the **effective rate vs the reference rate**, fee and what you keep → confirm.

**Other assets and Hidden tokens**
- **Other assets** (e.g. OKB): each shows its balance and value, with **Send out** only: amount → address → preview → confirm. Not counted in Spendable now (§10.5).
- **Hidden tokens** (Settings): a view-only list of unrecognised tokens, labelled "Unverified". No price, no links, no actions.

**Activity and receipts**
- Feed grouped by day with clear labels ("Paid Mechanic $200 · AAPL", "Received 0.2 AAPL from Lucas", "Received $500.00", "Bought 2.769 NVDA").
- Receipt: amounts, every leg, prices used, the reference price and its timestamp, market state, gap, fee, note and transaction link.
- Filter by type (paid, received, bought, sold, swapped) and search by name, note or amount.
- **Share a receipt** as an image or a link showing the amounts, date, note and transaction link (never the user's balances).
- Statuses: Pending, Paid / Received, Failed (with the reason; nothing moved).

**Settings**
- **Hide amounts:** the same switch as the eye on Home.
- **Cash first** on (default) or off.
- **Spending order** (which stocks the wallet suggests first) and **never spend** list.
- **When I get paid, I receive:** Cash (default) or a stock of your choice. Applies to every Pouch payment sent to your address and to new requests. Below it: **When markets are closed, I also accept the stock they pay with** (off by default, §8.3).
- **After-hours:** ask each time (default) or never convert after hours.
- **Limits:** daily spend limit and a large-payment confirmation threshold.
- **Profile:** Pouch name (set, change or remove).
- **Limits and tier:** current tier, its limits, and how to reach the next tier (Standard after 7 days with no flags; Verified later).
- **Saved addresses:** add, label, edit and delete. Saving an address checks it the same way as a payment (contract check, look-alike warning).
- **Display currency** and **language**.
- **Notifications:** turn each kind on or off (money received, request paid, payments, corporate actions). Security notices can't be turned off.
- **Security:** replace the everyday key or the recovery code, cancel a recovery you didn't start, and an optional **app lock** (device biometrics or PIN to open the app, on top of the passkey needed for every transaction).
- **Country and disclosures.**
- **Help and support:** FAQ, how-to guides, and contact by email. Every support page repeats: "Pouch support never asks you to send money, share a code or sign anything."
- **Sign out:** removes the account from this device; the money is untouched. Pouch checks that the person can get back in (synced passkey or recovery code) first.
- **Delete my data:** deletes the Pouch profile, settings, saved addresses and requests. The account and its funds stay onchain and under the user's control; Pouch explains this before deleting.

### 5.4 Key UX patterns

- **"You keep" line** on every pay, send, sell and swap preview.
- **Market chip** on every screen that depends on price, with the reference timestamp.
- **Spendable now** uses the same rules as the spend planner, so it never promises money the planner can't raise.
- **Shares, not tokens:** every stock amount goes through the multiplier.
- **The unit is always visible:** amount fields always show their unit inside the field ("$" or "AAPL shares"), and switching units clears the field, so 100 shares can never be entered while thinking of $100.
- **Cash is quiet:** it appears only when the user holds some, is spent first by default, and gets an "Invest it?" nudge. It is never required.
- **Suggestions and nudges, never actions:** the wallet suggests where to spend from and when to invest idle cash; the user can change everything and must confirm.
- **Graceful alternatives:** every error offers a next step (smaller amount, another stock, use cash, wait for the market to open).
- **One confirmation** for every action, however many steps it has.
- **Nothing extra to pay:** Pouch covers the network fee (L8). The confirm screen shows one fee, and nobody needs OKB.

### 5.5 Error and edge states

| Situation | Message | Alternatives offered |
|---|---|---|
| Price gap too wide after hours | "AAPL is trading 4.2% below Friday's price. To protect you, instant sales are limited right now." | Pay from cash if any; use another stock; confirm anyway (up to the hard limit); wait for Monday |
| Pool too thin | "There isn't enough AAPL trading right now to sell $900 at a fair price." | Split across NVDA and AAPL; pay $400 now |
| Stock paused | "TSLA is temporarily paused by its issuer for a corporate action." | Use another stock; try later |
| Recipient can't receive this stock | "This wallet can't receive AAPL tokens." | Deliver cash instead |
| Unknown token received | Nothing is shown: unrecognised tokens are hidden and never notified | Settings → Hidden tokens (view only, labelled "Unverified") |
| Pasted address looks like a past one | "This address looks like one you've paid before, but it's different. Check every character." | Use the saved address; confirm again |
| Quote expired | "Prices moved. Here's an updated quote." | Re-quote |
| Network issue or sequencer down | "X Layer is having a hiccup. No money has moved." | Retry |
| Excluded location detected | "Pouch isn't available where you are." | None |
| Not enough to spend | "You can spend up to $412 right now." | Pay that amount; add money; wait for the market to open |
| Amount too small | "The smallest conversion is $1.00." | Send cash or the same stock instead (minimum $0.01) |
| No internet | "You're offline. Nothing has been sent." | Retry when back online |
| Payment still pending | "This payment is still being confirmed. We won't send it twice." | Wait; view in Activity |
| We can't tell whether it was sent | "We couldn't confirm that this was sent. Check Activity before you retry." | View in Activity |
| Request expired, cancelled or already paid | "This request is no longer open." | Ask the recipient for a new one |
| Request signature doesn't match | "This request couldn't be verified, so Pouch won't pay it." | Ask the recipient for a new link |
| Pouch can't deliver payments right now | "Pouch can't send payments right now. No money has moved." | Try again in a few minutes |
| Quote changed on refresh | Changed lines highlighted: "Prices moved. Please check and confirm again." | Confirm the new quote; cancel |

### 5.6 Notifications

Money received (cash or stock, with the sender's note); request paid; payment sent; buy, sell or swap completed; dividend or split applied (multiplier change); corporate action announced for a stock you hold; security notices (recovery started, keys changed). Delivered as web push and in the in-app Notifications list. The in-app list shows the sender's note; the push itself says only "You received money · open Pouch" unless the user turns on lock-screen details (technical §12.10). Each kind can be switched off in Settings except security notices. Unrecognised tokens never trigger a notification. Notifications only inform; they never trigger transactions.

### 5.7 Accessibility and localisation

WCAG AA contrast and touch targets; screen-reader labels for amounts ("zero point eight zero five shares of AAPL"); local currency display (NGN, INR, PHP, ARS, KES, GHS, AED, EUR…) with the FX source and time shown (§4.2.9); number formatting by locale; plain-language copy suitable for people who are not investors. English at launch; the copy is written so it can be translated later.

### 5.8 Charts at a glance

| Where | What it shows | Ranges |
|---|---|---|
| **Home** | How the market moved everything you hold: stocks plus cash | 1D, 4D, 1W, 1M |
| **Stock detail** | The stock's price per share, high and low, and the hours the US market was shut | 1D, 4D, 1W, 1M, All |
| **Stocks list, Cash** | No chart. A stock shows its move over the past 24 hours | |

**What Home's line means.** It answers one question: what did the market do to my stocks? So only prices move it.

- Take the balance now and walk back, undoing each price move on what was held at that moment. The line's last point is the balance shown above it.
- **Moved** in dollars = for every step, what was held × how its price changed, added up.
- **Percent** = each step's change against what was held then, chained together. This is how fund managers report returns when money comes and goes. When too little was held for a percentage to mean anything, or the two would point in different directions, only dollars show.
- **Your own money** (paying, receiving, adding, swapping) never moves the line. Each time shows as a small hollow square; touching it says what it was. Paying rent isn't a loss, and bringing stocks in isn't a gain.
- **Holding a moment** shows the balance you really had then, and how far the market had moved it since the range began. Outside US hours it adds "market closed".

**Both charts are simple on purpose:** one line, a few ranges, hold to read a point. No candlesticks, indicators or drawing tools (charts-first trading is out of scope, §1.7). A screen reader hears the sentence, then the value at each step as the arrow keys move. Charts refresh every minute while the screen is open. Look and behaviour: brand.md §8.

### 5.9 Every user interaction, and where it is specified

| Area | Interaction | Section |
|---|---|---|
| Getting started | Create an account (passkey or password), or open one on a new device | §5.3 Onboarding, §4.2.1 |
| | Confirm country and age; read disclosures | §5.3, §10.4 |
| | Save the recovery code | §4.2.1, §5.3 |
| | Choose a Pouch name (optional) | §5.3, §4.7 |
| | Add money by transfer; buy a first stock | §5.3, §3.2 |
| Seeing your money | View total value, value change and the portfolio chart | §5.3 Home, §5.8, §4.2.9 |
| | View Spendable now and its breakdown | §5.3 Home, §4.2.5 |
| | Hide or show amounts | §5.3 Home |
| | View holdings, a stock's detail and chart, cash, other assets, hidden tokens | §5.3, §5.8, §10.5 |
| | Read the market chip and corporate-action notices | §2.6, §5.3, §10.6 |
| Money in | Show address / Pouch name / QR to receive | §5.3 Receive |
| | Create a request (fixed or open amount; cash or a stock; single-use or reusable; expiry) | §5.3 Request, §4.2.6 |
| | View, track and cancel requests | §5.3 My requests |
| | Set "When I get paid, I receive" | §2.4, §5.3 Settings |
| | Receive money and get notified; "Invest it?" | §4.3.6, §5.6 |
| | Bring stocks from another wallet | §3.3, §5.3 Add money |
| Money out | Send to an address, saved address or Pouch name | §5.3 Send, §2.4 |
| | Pay a request by scan or link | §5.3 Pay and Scan, §4.3.5 |
| | Pay a request from the web page without Pouch | §5.3 Pay page |
| | Change spending sources; switch cash off for one payment | §5.3 Pay, §4.2.5 |
| | Accept after-hours pricing | §8 |
| | Second confirmation for large or first-time payments | §5.3 Pay, §10.6 |
| | Send out an "Other asset" | §5.3, §10.5 |
| Converting | Buy, Sell, Swap | §5.3, §4.3.4, §9 |
| History | Activity: filter, search, statuses (pending, paid, failed); open and share a receipt | §5.3 Activity |
| Settings | Cash first, spending order, never spend, after-hours, limits and tier, saved addresses, display currency, language, notifications, profile, security, keys and app lock, help, sign out, delete my data | §5.3 Settings |
| Errors | Every error message and its alternatives | §5.5 |
| Businesses and developers | Create requests from a server, add `<PayWithStocks />`, receive webhooks, check payments, read prices and history | §6.3, §7.5, §4.2.6, §4.2.9 |

---

## 6. Product features

### 6.1 Pouch Wallet

| Feature | Description |
|---|---|
| Quantum-safe account | Opened with a passkey or password; only post-quantum signatures can move money out of it |
| Recovery | A code only you keep, a 3-day wait, and a way to cancel |
| See your stocks on X Layer | Every xStock in the account read from the chain, with shares (multiplier-adjusted), value, price, today's change and liquidity tier |
| Cash as a holding | Any USDG, USDC or USDT0 the user holds appears as "Cash (USD)", spendable and spent first by default; never required |
| Wrong-token safety | Only real xStocks and the three dollars are spendable; a few well-known assets can be sent out; everything else is hidden, with look-alike address warnings (§10.5) |
| Spendable now | Real-time amount you can spend under current market conditions |
| Receive | Your address and QR code for stocks and cash, with incoming funds detected automatically |
| Get paid your way | Choose once whether you receive cash (default) or a stock; every Pouch payment to your address follows it |
| Request | Payment links and QR codes for a set amount; your receive setting by default, changeable per request |
| Add money | Connect a wallet once to bring its stocks in, or transfer dollars or stocks from an exchange or another wallet on X Layer |
| Buy and Sell | Cash → stock and stock → cash, with price checks |
| Swap | Stock → stock in one step |
| Send | To any address, from cash and/or any stocks; the recipient receives what they chose (cash for unknown addresses) |
| Pay | Pay a request or QR code the same way |
| Scan to pay | Open any Pouch request from a QR code |
| After-hours spending | Spend at nights, weekends and holidays, with price protection and explicit consent |
| Spend preview | Sources, shares used, "you keep", fee, price vs reference, editable sources |
| Spending settings | Cash first, spending order, never-spend list, after-hours choice |
| "Invest it?" nudge | Prompt to buy a stock with idle cash; the user decides |
| Activity and receipts | Full receipts for money in and out |
| Saved addresses | Pay people you pay often |
| Market chip and disclosures | Market state, reference timestamp and plain-language disclosures |
| Local currency display | See amounts in your own currency |
| Portfolio and price charts | One chart on Home for everything you hold and one on each stock (§5.8) |
| Pouch name | Optional name others can pay instead of an address, signed by the wallet |
| My requests | Track, and cancel, requests you've sent |
| Pay page | Lets people without Pouch pay a request from any X Layer wallet |
| Scan | Pouch requests, X Layer addresses and standard payment links |
| New device | Open the same account with a synced passkey |
| Help, sign out, delete my data | Support pages and account controls |

### 6.2 Infrastructure

| Feature | Description |
|---|---|
| Quantum-safe account | Atomic pay, send, buy, sell and swap with exact amounts, a signed maximum, exactly-once payments, key changes and delayed recovery |
| Relayer | Checks a signed payment would succeed, delivers it and pays the network fee; can't change it |
| Price engine | Reference price, freshness, sequencer, pool price and average, depth and multiplier watch; market state per stock |
| Quote service | Suggests sources, uses the pinned pools, simulates and returns a readable preview |
| Spend planner | Cash first, liquidity-ordered, limit-aware suggestions |
| Compliance checks | Geo, token allowlist checked onchain, pause and sanctions pre-checks, address screening |
| Requests and receive preferences | Links, QR codes, single-use and reusable requests; per-address receive preferences served by API |
| Indexer and receipts | Payment events, incoming transfers from any source, receipts, request status |
| Webhooks | Signed payment events for developers |
| Market data service | Price candles (reference and trading), portfolio history, today's change, FX rates (§4.2.9) |
| Pouch names | Name → address lookup, backed by a signature from the account |
| Network fees | Paid by Pouch in OKB (technical.md §10.6) |

### 6.3 Developer SDK and API

The SDK lets any developer add stock payments to their product. Typical integrators: online businesses ("Pay with stocks" at checkout), wallet apps (a "spend your stocks" button), marketplaces and freelancer platforms (request and receive payment in stock or cash), and apps that send stock to their users (rewards, payouts, gifts).

| Feature | Description |
|---|---|
| TypeScript SDK (`@pouch/sdk`) | `getStocks`, `getHoldings`, `getSpendable`, `getMarketState`, `getReceivePreference`, `resolveName`, `quote`, `pay`, `send`, `swap`, `createRequest`, `getRequest`, `getPayment` |
| REST API | `GET /v1/stocks`, `GET /v1/market-state`, `GET /v1/holdings/{address}`, `GET /v1/receive-preference/{address}`, `GET /v1/names/{name}`, `GET /v1/transfers/{address}`, `GET /v1/fx`, `POST /v1/quotes`, `POST /v1/requests`, `GET /v1/requests/{id}`, `GET /v1/payments/{id}` |
| React components | `<PayWithStocks request={...} />`, `<StockAmount />` (multiplier-aware amounts), `<MarketChip />` |
| Webhooks | `payment.settled`, `payment.failed`, `request.expired` |
| Direct contract access | Anyone can deliver a signed instruction to an account, without Pouch's relayer |

Every SDK call that moves money returns an instruction for **the end user to sign in their own account**. The SDK never holds keys and never signs for users.

**Quote errors** (returned by `quote` and `POST /v1/quotes`; the wallet shows each as a §5.5 message):

| Code | Meaning |
|---|---|
| `INSUFFICIENT_SPENDABLE` | The payer can't raise the amount within limits; includes the maximum possible |
| `AMOUNT_TOO_SMALL` | Below the minimum: $1.00 for conversions, $0.01 equivalent for sends with no conversion |
| `MARKET_PAUSED` | A needed stock is PAUSED |
| `UNPRICED` | A needed stock has no price feed, so it can't be converted |
| `PRICE_GAP_TOO_WIDE` | After hours, the gap is above the hard limit (10%) |
| `NEEDS_AFTER_HOURS_CONSENT` | The quote is valid only if the payer accepts after-hours pricing |
| `POOL_TOO_THIN` | The amount exceeds the stock's safe size; includes the maximum |
| `RECIPIENT_BLOCKED` | The issuer blocks the recipient for that stock; cash is offered instead |
| `RECIPIENT_NOT_ALLOWED` | The recipient is a contract that can't receive funds, or is sanctioned |
| `REQUEST_NOT_OPEN` | The request is expired, cancelled or already paid |
| `REQUEST_SIGNATURE_INVALID` | The request's signature doesn't match its recipient |
| `LIMIT_REACHED` | The payer's per-payment or daily limit is reached |
| `REGION_NOT_SUPPORTED` | The payer appears to be in a country where xStocks aren't offered |
| `PRICE_MOVED` | The price passed the signed maximum before delivery; nothing was sold |

How a business takes a payment (**built**; the full guide is at `/developers`):

```ts
import { Pouch } from "@pouch/sdk";

// On the business's own server
const pouch = new Pouch({ apiKey: process.env.POUCH_API_KEY, account: process.env.POUCH_ACCOUNT });
const checkout = await pouch.createCheckout({ amountUsd: "140.00", order: "8812" });
// Send the customer to checkout.url. They choose what to pay from, and sign in their own Pouch account.
```

---

## 7. Stock payments

### 7.1 What the payer does

1. Chooses **who** to pay (scan, link, saved address or address) and **how much** (in USD, with local currency shown).
2. Reviews the **spend preview** (cash if any, which stocks, how many shares, "you keep") and changes the sources if they want.
3. Confirms once.

### 7.2 What the recipient receives

| Recipient's choice | Receives | Conversion |
|---|---|---|
| **Cash** (default) | Exact dollar amount | Payer's cash used and/or stock sold for dollars |
| **A specific stock** (e.g. "pay me in NVDA") | That stock, exact amount | None if the payer spends that same stock; otherwise the payer's cash or stock → dollars → NVDA |

The recipient's choice comes from their **request**, otherwise from their **Pouch setting**, otherwise it is **cash** (§2.4). The payer never chooses it, and recipients never need to know which stock funded the payment.

### 7.3 Conversion

- **Reference price:** Chainlink when LIVE (price per wrapped token, multiplier included).
- **Execution:** an **exact-output** sale in the stock's Uniswap v3 pool: the account sells exactly enough stock to produce the delivery amount plus the fee. Limits:
  - **Band check:** the quote is refused if the pool's price is more than **1.5%** from the reference when LIVE (default).
  - **Signed maximum:** the most stock that can leave, worked out from the reference price plus a tolerance and enforced by the account.
  - **Exact delivery:** the signed amount to the recipient, or nothing.
  - **Deadline:** the instruction expires.
- **No leftover change:** because the sale is exact-output, payments don't leave small amounts of cash in the payer's account.
- **Several stocks:** when one stock can't cover the amount within its safe size, the planner suggests splitting across stocks; all of it runs in the same transaction (§4.2.2).

Worked example (LIVE, illustrative, payer holds no cash):

```
Payment: $500 to a business (receives cash)
Spend from: AAPLx (reference price $250.00 per wrapped token, rate 1.0)
Fee: 0.50% = $2.50
Needed from the sale: exactly $502.50
Signed maximum: 2.0201 AAPLx (needed at reference price + 0.5% tolerance)
Execution: exact-output sale at $249.40 average -> 2.0149 AAPLx sold for $502.50
           (0.24% below reference, inside the 1.5% band)
Delivered: $500.00 to the business
Fee: $2.50 to Pouch
Not touched: the other 0.0052 AAPLx of the signed maximum never leaves the account
Receipt: "Sold 2.015 AAPL at $249.40 · You keep 37.985 AAPL"
```

### 7.4 Settlement

- One transaction. The recipient sees the payment as settled after one confirmation.
- The `Paid` event carries the `paymentId`, which maps to the request, order or invoice. The developer's webhook fires from the indexer.
- **Refunds:** a refund is simply a new payment from the business back to the customer (cash, or the original stock if the customer asks for it). Pouch does not reverse transactions.

### 7.5 How a business takes payments

Two ways, both paying straight into the business's own Pouch account, in digital dollars:

- **In person or by message, no code:** the **Business** screen. Type an amount and what it's for, and show the QR code or send the link. It says "Paid" when X Layer has the payment.
- **On a website or in an app:** the server makes a **checkout** with the SDK or the API and sends the customer to its link. A signed webhook arrives when it is paid.

The business first signs its **profile** (name and website) once with its account's post-quantum key. Every checkout's link is the fingerprint of that profile, the amount, the order and the return address, and the customer's device checks all of it before showing it. So a stolen API key can't move money or redirect a payment, and neither can Pouch. The name and website are the business's own words, and the page says so. A checkout lasts 1 minute to 24 hours, and is at most $250 for now.

Anyone, business or not, can also share a payment request (§5.4), and choose there to be paid in a stock.

### 7.6 Fees

- **Payer:** the **0.5% Pouch fee** (L3) on every outgoing transaction, added on top so the recipient gets the exact amount, shown before confirmation. Pool fees and price impact are part of the execution price and appear as the gap to the reference.
- **When nothing is converted** (the payer spends exactly what the recipient wants): the fee is still 0.5%, paid in what is sent (cash, or the stock itself). Pouch pays the network fee (L8).
- **Recipients and businesses:** no fee. See §11.

### 7.7 Taxes

Converting stock is usually a sale for tax purposes. Receipts show the shares sold, the price and the date, which the user can use for their own records. Pouch does not give tax advice and says so.

### 7.8 Limits and failures

- Per-transaction cap per stock = `min(maxSafeSizeUsd, tier limit)`.
- Daily limit per user tier (§10.3).
- Minimum conversion: $1.00. Payments with no conversion have a minimum of $0.01 equivalent, because the 0.5% fee is rounded up (technical §9.5).
- If the planner can't raise the amount: a specific reason plus alternatives (§5.5).
- If the transaction reverts onchain: nothing moves, and the app offers a new quote.

---

## 8. After-hours transactions

### 8.1 Why this matters

Tokenized stocks trade around the clock, but the reference price follows US sessions and stops being a fair guide when the market closes. Emergencies, weekends and holidays are exactly when people most need to pay. Pouch keeps stocks spendable at every hour **without exposing users to unfair prices**, and without requiring users to keep cash on the side.

### 8.2 What works in each market state

> **Today:** every conversion in the CLOSED column is switched off until prices have been watched over a weekend (technical.md §11.6, T1). The rest of this section describes the finished product.

| Action | LIVE | CLOSED (nights not covered, weekends, holidays) | PAUSED | UNPRICED |
|---|---|---|---|---|
| Receive stock or cash | ✅ | ✅ | ✅ (unless the issuer blocks transfers) | ✅ |
| Send or pay with no conversion (payer spends what the recipient wants) | ✅ | ✅ (value shown at last reference) | ❌ if transfers are paused; ✅ otherwise | ✅ |
| Pay or send from cash to someone who wants cash | ✅ | ✅ | ✅ | ✅ |
| Pay by selling stock | ✅ live band | ✅ closed band, explicit consent, lower caps | ❌ | ❌ |
| Buy, sell, swap, and sends that need converting | ✅ | ✅ closed band (both legs for swaps), lower caps | ❌ | ❌ |

### 8.3 Pricing while CLOSED

When the reference price is frozen, Pouch applies **two checks** to every conversion leg:

1. **Gap to the last reference:** the execution price must be within **±3%** of the last Chainlink price (default). Between 3% and 10%, the user can still go ahead after an explicit warning that shows the exact gap ("AAPL is 4.2% below Friday's close. You'd receive $X less than at Friday's price."). Above **10%**, converting is blocked; paying from cash still works, as do transfers that need no conversion. When the user accepts the warning, the quote allows exactly the accepted gap plus a 0.5% cushion (at least 3%, never more than 10%), so the sale goes through at the price shown.
2. **Consistency with recent trading:** the spot price must be within a band (default ±1%) of the 30-minute DEX TWAP. This protects against someone pushing a thin pool's price for a moment.

Other rules while CLOSED:

- **Lower caps:** each leg is limited to 50% of its LIVE safe size (default), and there is a lower daily after-hours limit per user.
- **Liquid stocks only:** only Tier 1 stocks can be converted after hours.
- **Holidays and corporate actions:** the holiday calendar moves a stock to CLOSED; a multiplier change about to take effect, or a pause by the issuer, moves it to PAUSED.
- **Sequencer check:** if the X Layer sequencer was recently down, all conversions wait for the grace period.
- **Send the stock instead:** a recipient can tick **"When markets are closed, I also accept the stock they pay with"** (in Settings, or for one request). Then, when converting would need the warning or is blocked, the payer also sees **Send AAPL instead**: the stock goes as is, worth the requested amount at the last reference price, with the 0.5% fee in the stock. Nothing is sold, so the payer takes no price risk; the recipient takes the weekend price risk they agreed to. Example (40 AAPL held; Friday's close $200; weekend trading price $192, a 4% gap; a $200 cash request): **Sell now** uses 1.047 AAPL so they get exactly $200, and you keep 38.953 AAPL. **Send AAPL instead** gives them 1.000 AAPL; the fee is 0.005 AAPL, and you keep 38.995 AAPL. Without the tick, only Sell now is offered.
- **Consent:** every after-hours conversion requires the user to tick "I accept after-hours pricing" in the preview. The user can also set "never convert after hours" in Settings.

These defaults are a starting point: a ±3% automatic band should cover normal weekends while catching news-driven gaps that need a human decision. They will be checked against measured weekend prices on X Layer before after-hours conversions are switched on (§15).

### 8.4 If the user happens to hold cash

Cash is never required after hours: a user who holds only stocks pays by selling, under the rules above. But if the user does hold cash (from money received or a sale), payments use it first by default, so that part of the payment has **no conversion and no price risk at any hour**.

### 8.5 When the market reopens

At the first LIVE update after a CLOSED period, Pouch:

1. **Compares every after-hours conversion** with the first fresh reference price and shows the result on the receipt ("Sold Saturday at $249.10. Monday's opening reference was $246.00. You received 1.3% more than at Monday's price."). This is information only; no money moves.
2. **Restores live limits and bands** for conversions.
3. **Shows corporate actions** that took effect while the market was closed: refreshes multipliers and share counts and notifies holders.
4. **Records an internal after-hours report** (volumes, gaps, reverted attempts) to tune the band and cap defaults.

### 8.6 Risks specific to after hours

| Risk | Mitigation |
|---|---|
| Users sell at a poor weekend price | Bands; explicit gap display and consent; "never convert after hours" setting; cash used first if held |
| Thin-pool manipulation | TWAP consistency check, Tier 1 only, lower caps |
| News-driven gaps (earnings, macro events) | Warning from 3%, hard block at 10% |
| Corporate action while closed | PAUSED state; multiplier watch; no conversions near an activation time |

---

## 9. Stock-to-stock swaps

### 9.1 What users can do

- **Swap:** turn one stock into another in their own wallet ("AAPL → NVDA").
- **Send to someone who wants a different stock:** you spend NVDA; they have chosen to receive AAPL, so they get AAPL.
- **Pay a request that asks for a specific stock** from whatever stock or cash they hold.
- **Spend from several stocks and deliver one** ("a bit of AAPL and SPY, delivered as NVDA").

### 9.2 Routing

xStock liquidity is paired with dollars, so a stock-to-stock trade is two steps in one transaction:

```
AAPLx --(AAPLx/USDC pool)--> USDC ... USDG --(NVDAx/USDG pool)--> NVDAx
```

- Both steps run **atomically** in the user's account. If either fails its checks, the whole swap reverts.
- The dollars in the middle exist only inside the transaction.
- **Two dollars.** AAPL and TSLA trade against USDC, the others against USDG. When the two stocks use different dollars, a third step in a USDC/USDG pool joins them, or the planner offers a pair that shares a dollar (§15).
- **Send and Pay** deliver an exact amount and cap what leaves. **Swap** can do that too, or turn a whole holding into the other stock with a signed minimum, so no dust is left behind.

### 9.3 Pricing and the rate shown

- **Reference rate:** `ref(AAPLx) / ref(NVDAx)`. These are prices per wrapped token, so multipliers are already included.
- **Effective rate:** NVDAx received ÷ AAPLx sold.
- **Checks:** each step within its band against its own reference, **and** the effective rate within a combined band (default ±2% LIVE; ±4% CLOSED) of the reference rate.
- **Display:** "1 AAPL = 1.378 NVDA (reference 1.389 · 0.8% difference including fees)". Shares on both sides go through each stock's multiplier.

### 9.4 Multiplier-aware worked example

```
Illustrative prices: AAPL $250/share, rate 1.00  -> wrapped AAPLx price $250.00
                     XYZ  $100/share, rate 1.02  -> wrapped XYZx price $102.00
                     (XYZ paid dividends that raised its rate to 1.02)

User swaps $1,020 of AAPL into XYZ:
  Sell 4.0800 AAPLx (4.08 shares) -> $1,020.00 (before fees)
  Fee 0.50% (charged once per swap) -> $5.10; buy with $1,014.90
  Receive 9.9500 wrapped XYZx
  Shares shown = 9.9500 × 1.02 = 10.1490 XYZ shares, worth $1,014.90
```

The UI must never show "9.95 XYZ shares" (wrapped tokens). It shows 10.15 shares.

**Fee policy:** the Pouch fee applies **once per swap**, not on both steps.

### 9.5 Checks on the recipient

- Before signing, Pouch **simulates the whole instruction** to confirm the recipient can hold the target stock.
- If the recipient's chosen stock can't be delivered (blocked, paused or thin pool), Pouch delivers cash instead and says so in the preview.
- Both sides' receipts show what was sent and what was received.

### 9.6 After-hours swaps

Allowed only when **both** stocks are Tier 1. CLOSED bands (§8.3) apply to each leg, plus the combined rate band, with lower caps and explicit consent. Weekend moves are often market-wide, so the reference **rate** between two stocks usually moves less than either price. The combined band reflects that, while each leg's own band still protects against a single thin pool.

### 9.7 Limits and failure cases

| Case | Behaviour |
|---|---|
| One leg exceeds its safe size | The quote is capped; the user sees the maximum or a suggestion to split |
| Either stock PAUSED | Swap unavailable for that pair |
| Either stock UNPRICED | Swap unavailable; the stock can still be sent to someone who wants that same stock |
| Effective rate outside the band | Not offered when LIVE; needs explicit consent up to the hard limit when CLOSED |
| Quote expired | Re-quote |

### 9.8 Tax note

A swap is usually a sale of the first stock and a purchase of the second. The receipt records both sides so the user can keep their own records.

---

## 10. Security, risk and compliance

### 10.1 Smart contract security

- **No shared pot:** each user's money sits in their own account. There is no Pouch contract holding customer funds, and no admin, pause or upgrade key to steal.
- **Post-quantum signatures only:** every movement needs a valid ML-DSA-65 signature from the account's current key, checked by X Layer's built-in verifier. If the verifier were ever missing, the account refuses everything rather than letting it through.
- **Exactly once:** used `paymentId`s are recorded and instructions are numbered; repeats revert.
- **Exact bounds signed by the user:** recipient, exact amount, fee, the most stock that may be sold, and a deadline, all enforced onchain. A signature works for one account on one chain.
- **The pool is not trusted:** only the pool in the signed instruction can call back, once, for at most the signed maximum, and the sale is undone unless the promised cash arrived. Cash the account already held never pays for a sale.
- **No standing approvals:** the account gives an allowance only while it wraps a stock, for exactly the signed amount, and withdraws it in the same step. There is nothing left open to abuse.
- **One instruction at a time:** nothing else can run in an account while an instruction is being carried out.
- **Recovery is delayed and cancellable:** 3 days, and the everyday key can stop it.
- **Fixed forever once created:** an account's code can't be changed. That removes a whole class of attacks and means the contract must be right first (technical.md §9.6).
- **Testing:** unit and fuzz tests, dishonest pools, and real post-quantum signatures against X Layer mainnet's own verifiers and pools in read-only calls.
- **Audit** before any meaningful volume, and a bug bounty after launch. **No audit has been done yet.**

### 10.2 Operational risk

| Risk | Control |
|---|---|
| Look-alike tokens | Only reviewed addresses from the issuer's list; never resolve by ticker; show an issuer badge; hide unverified tokens that arrive (§10.5) |
| Funds sent on the wrong network | Clear "X Layer network only" warnings on Receive, Add money and request links; treated as lost (§10.5, §15) |
| Address poisoning | Unverified transfers never shown in Activity; look-alike address warning (§10.5) |
| Issuer pause or sanctions block | Pre-checks; graceful handling; clear disclosures; no pooled custody of stock |
| Oracle failure or staleness | Freshness rules, sequencer check, CLOSED-state handling |
| DEX manipulation | Bands against reference and TWAP, Tier 1 only for after-hours conversions, size caps |
| Phishing requests (a fake request posing as a business) | Requests signed by the recipient; request pages show the recipient address and a verified-app badge for registered developers; large payments to new addresses need a second confirmation |
| Key loss | Passkeys that sync across devices; a recovery code that replaces the key after 3 days |
| Account takeover | No email or SMS login; passkey or password on every transaction; recovery can be cancelled; daily limits |
| The relayer runs out of OKB | Balance alert; payments pause with a clear message, and no money moves |
| Malicious app or compromised Pouch server | Previews built from the instruction being signed; signature firewall; signed requests (§4.2.1, §4.2.6) |

### 10.3 Limits (launch defaults, adjustable)

| Tier | Requirements | Per payment | Daily (LIVE) | Daily after hours |
|---|---|---|---|---|
| New | Account + country attestation | $250 | $500 | $200 |
| Standard | 7 days of history, no flags | $2,000 | $5,000 | $1,000 |
| Verified (later) | Identity verification with a partner | $10,000 | $25,000 | $5,000 |

Limits are always further capped by each stock's safe size. Sends that need no conversion are limited only by the daily limit, because nothing is sold. Receiving has no limits.

### 10.4 Compliance posture (to be confirmed by legal review)

- **Eligibility:** adults outside the countries where xStocks aren't offered (US persons, the UK, Canada, Australia and sanctioned countries); geo-blocking and attestation; people detected there cannot buy, sell or convert stocks.
- **Not an issuer, broker or custodian:** Pouch delivers user-signed transactions between the user's own account, public liquidity pools and the recipient. It never holds customer funds.
- **Payments regulation:** this varies by country. The non-custodial, atomic design is meant to minimise money-transmission exposure, but each launch market needs review, especially for services offered to businesses.
- **Sanctions:** address screening for payers and recipients.
- **Disclosures:** what an xStock is (a certificate that tracks a share, issued by Backed Assets (JE) Limited; no votes; the issuer can pause it; dividends arrive as more shares after tax withheld); after-hours pricing risk; taxes; no investment or tax advice.
- **The quantum-safe claim:** it covers who can move money out of a Pouch account. Never say the whole app, X Layer or the stocks are quantum-safe, and never say quantum computers can break wallets today.
- **Language:** "AAPL token" / "tracks AAPL"; stock logos only to say which token is meant, always with "the companies aren't involved" (brand.md §1.6); no claims of shareholder rights.
- **Data:** minimal personal data.

### 10.5 Receiving and wrong-token safety

#### 10.5.1 How receiving works on X Layer

An account does not hold tokens. Each token is a contract with its own ledger of balances. When someone sends AAPLx to an address, **only the sender signs**: the token's ledger lowers the sender's balance and raises the recipient's. The recipient is never asked and runs no code. This is true for every kind of wallet and for every ERC-20 token, including xStocks and dollars.

For wrapped xStocks, every transfer is checked in this order:

```
token paused → sender on the sanctions list → receiver on the sanctions list → balance
```

- **The list belongs to the issuer, not the recipient.** A blocked transfer reverts: nothing moves and nobody loses funds.
- **Creating a token is open to anyone.** Anyone can create a token named "AAPLx". An xStock is identified only by its contract address from the issuer's list, checked onchain, never by name or ticker.
- **The same stock can arrive in two forms**, plain or wrapped. Pouch recognises both and shows them as one stock.

**Consequence for Pouch:** a Pouch address cannot be made to accept only xStocks and dollars, and it shouldn't be: an address is meant to work for any token on X Layer. Receiving an unknown token is not, in itself, a risk to anyone's funds. Pouch enforces the "stocks and cash" rule where it matters: **what it shows, what it lets users act on, and where it lets them send.**

#### 10.5.2 What Pouch supports

| Class | What it is | Shown as | Allowed actions |
|---|---|---|---|
| **Supported** | xStocks and their wrappers on the reviewed allowlist (matched by contract address), and USDG, USDC and USDT0 | Holdings: stocks and Cash (USD) | Everything: send, pay, buy, sell, swap (by tier, §4.4) |
| **Other assets** | A short, curated list of well-known real assets on X Layer (e.g. OKB) | A separate "Other assets" section, with value, outside "Spendable now" | **Send out** only (a plain transfer). No conversion and no payments |
| **Unrecognised** | Every other token, including fakes named like stocks | Hidden. Settings → "Hidden tokens" lists them, view only, labelled "Unverified" | None. No price, no link, no approve, no swap, no send |

Pouch never asks a user to approve, sign for or interact with an unrecognised token. Interacting with a malicious token (or a website it advertises) is how such tokens steal funds, so Pouch removes every path to it.

#### 10.5.3 Edge cases

| Case | What happens onchain | Who is at risk | Pouch handling |
|---|---|---|---|
| **Spam or unknown token arrives** (fake airdrop, "claim at …" names) | It sits at the address, harmless | The user, only if they interact with it | Hidden; no actions; never shown in Activity |
| **Fake xStock** (a token named like an xStock that isn't on the allowlist) | Same as spam | The user, if it were shown as real | Hidden. If the user opens Hidden tokens, it is labelled "Not an xStock" |
| **Real but unsupported asset arrives** (OKB, another stablecoin) | Real value at the address | The sender's money would look lost if hidden | Shown under Other assets with **Send out**, so value is never stranded |
| **Address poisoning** (zero-value or fake transfers from an address that looks like one the user has paid, so the user copies it next time) | Junk entries in the address's history | The user's next payment | Activity shows only transfers of supported assets and Pouch payments; saved addresses are encouraged; pasting an address that matches a past one at the start and end but differs in the middle triggers a warning and a second confirmation |
| **Right token, wrong network** (e.g. USDC sent on Ethereum to the Pouch address) | Arrives on a network Pouch doesn't watch, at an address where no account exists | The sender and the user | "X Layer network only" warnings on Receive and Add money, and in shared request links. Recovery may be possible by creating the same account on that network, but that network can't check post-quantum signatures, so **treat it as lost** (§15) |
| **Sending to the token's own address** | Refused by the account | Nobody | Pouch also blocks pasting any token or contract address it knows as a recipient |
| **Recipient blocked by the issuer** | The transfer reverts | Nobody | Simulation catches it before signing; Pouch delivers cash instead (§2.4) |
| **Sending an xStock to an address that can't use it** (e.g. an exchange deposit address that doesn't support wrapped xStocks) | Succeeds, and may strand the stock at the exchange | The recipient | Addresses Pouch doesn't know always receive **cash** (§2.4), so Pouch never pushes a stock to an unknown address. A stock is delivered only to a Pouch user who chose it, or through a request that asks for it |
| **Mistyped but valid address** | Succeeds; irreversible | The sender | Saved addresses; first-time-address confirmation for large payments (§10.2); show the recipient's Pouch name when the address belongs to a Pouch user |

### 10.6 Other ways users could lose funds

§10.5 covers receiving and wrong tokens. This section lists every other known way money could be lost or stuck, and what Pouch does about each. The changes that close the largest holes are marked ★.

**The account contract**

| Edge case | What could go wrong | Pouch handling |
|---|---|---|
| ★ **Double payment** (retry after a timeout, double tap) | The payer pays twice | Each `paymentId` runs once per account; the app checks `paid(paymentId)` before any retry and reuses the same ID (§4.5) |
| **Two people pay one single-use request** | The recipient is paid twice | The request page checks the request is still open just before signing; a second payment is shown to the recipient so they can return it |
| **A dishonest pool** | It takes stock without paying | The sale is undone unless the promised cash arrived; the pool can take at most the signed maximum, once |
| **A mistake in the contract** | It can't be patched, because accounts can't be upgraded | Settle its features and get it reviewed before the public launch; low limits until an audit; if a new version is ever needed, users move with one signed payment to a new account (technical.md §9.6) |
| **Decimal errors** (dollars 6, stocks 18, feeds 8, rate 18) | A wrong amount by a factor of ten or more | Property and decimal tests; per-payment limits as a backstop |
| **Price feed mapped to the wrong stock** | The signed maximum is worked out from the wrong price, so bad trades pass | Feed description, decimals and price level checked before mapping, and compared with the issuer's price (§4.2.3) |

**What the user signs**

| Edge case | What could go wrong | Pouch handling |
|---|---|---|
| ★ **The screen and the signature don't match** (a malicious app using the SDK, or a compromised Pouch server) | The screen says "Pay Kicks $140" while the instruction pays someone else | The wallet builds every preview from the instruction itself, and refuses to sign if it doesn't match the request (§4.2.1) |
| **Phishing signatures** (fake "Pouch" sites) | The account is drained | The passkey only works on Pouch's real domain; there are no approvals or open-ended signatures to ask for; requests open only from Pouch's real domain |
| ★ **Changed request links or stored requests** | The recipient or amount is swapped | Requests are signed by the recipient; the payer's wallet checks the signature (§4.2.6) |
| **The relayer refuses to deliver** | A signed payment doesn't arrive | It expires within minutes and nothing moves. Anyone can deliver a signed payment, so Pouch isn't a gatekeeper |

**Accounts and devices**

| Edge case | What could go wrong | Pouch handling |
|---|---|---|
| ★ **Lost device, passkey not synced, or forgotten password** | The account can't be opened | The recovery code replaces the key after 3 days (§4.2.1) |
| ★ **Recovery code lost as well** | **Nobody can open the account, Pouch included** | Said plainly when the code is shown; the user confirms they saved it; Settings can replace it while the everyday key still works |
| **Recovery code stolen** | The thief starts a recovery | 3-day wait, a notification to the owner, and one tap to cancel and replace both keys |
| **Clipboard-hijacking malware** | A pasted address is silently replaced | Address start and end shown in the confirm step; QR codes and saved addresses preferred; Pouch name shown when the recipient has one |
| **Unlocked phone in someone else's hands** | Someone else pays | Passkey or password on every transaction; daily limits |

**The recipient's side**

| Edge case | What could go wrong | Pouch handling |
|---|---|---|
| **A business trusts an unconfirmed payment** (screenshot, client-side "success", unsigned webhook) | Goods ship without payment | Webhooks are signed and sent only after onchain confirmation; above $1,000 (business-adjustable) they wait for Ethereum finality (§4.2.6) |
| **Recipient is a contract that can't move tokens** (a pool, a token contract, a multisig that doesn't exist on X Layer) | The payment is stranded | Contract recipients must be a known wallet type; others are blocked or need explicit confirmation (§4.2.8) |

**Stock-specific risks**

| Edge case | What could go wrong | Pouch handling |
|---|---|---|
| **Corporate actions** (merger, cash buyout, delisting) | Only verified customers can redeem with the issuer, so exiting depends on pool liquidity, which can disappear | Corporate-action notices shown prominently on Home and stock detail; a warning before buying a stock with a pending action |
| **Multiplier change between quote and execution** | "Send 1 share" sends the wrong amount | No conversions within 15 minutes of an activation (PAUSED state); request amounts stored in wrapped tokens, which never change by themselves |
| **Issuer pause or sanctions block** | A stock can't be moved for a while, or an address is blocked | Explained in plain language at onboarding and in disclosures; Pouch cannot prevent it |
| **A dollar loses its peg** | Cash shown at $1.00 is worth less | Watch the USDG, USDC and USDT0 Chainlink feeds; show a notice and stop converting into a dollar that is more than 1% off |
| **Wrong token list** (compromised API response or DNS) | A fake token is treated as a real xStock | The allowlist is part of the reviewed code, cross-checked with the issuer's API and onchain (§4.2.8) |

**User error and scams**

| Edge case | What could go wrong | Pouch handling |
|---|---|---|
| **Shares vs dollars confusion** | "100" typed meaning $100, but the field is in shares | The unit is always shown inside the field; switching units clears it; a second confirmation above 20% of holdings (§5.3, §5.4) |
| **Scams** (fake businesses, romance scams, fake "support") | Payments can't be reversed | A second confirmation for large first-time payments; in-app line "Pouch support never asks you to send or sign anything"; no in-app chat that can request payments |

---

## 11. Fees and business model

| Revenue line | Level | When charged |
|---|---|---|
| Pouch fee (payer), decided (L3) | **0.5%** of the amount sent, bought, sold or swapped, once per transaction (once per swap); added on top for sends and payments | Every outgoing transaction: pay, send, buy, sell, swap, whether or not anything is converted |
| Fee currency | Dollars when cash moves or anything is converted; the stock itself when a stock is sent as is | n/a |
| Network fees | Paid by Pouch (L8), out of the fee | Every transaction |
| Receiving and adding money | Free | n/a |
| SDK and API | Free; integrators can add their own fee on top | Integrator-defined |

Unit economics: a payment costs Pouch's relayer well under one cent in OKB (technical.md §4.4), and hosting starts on free tiers (L9: $0/month). A $1 payment earns half a cent, so very small payments roughly break even and everything above a few dollars is profitable. The fee is part of what the user signs and is paid in the same transaction, so there is nothing to collect later. The relayer refuses payments whose fee is missing or too low.

| Monthly volume through Pouch | Fee income at 0.5% |
|---|---|
| $100,000 | $500 |
| $1,000,000 | $5,000 |
| $10,000,000 | $50,000 |

---

## 12. Competitive landscape

| Product | What it does | Gap Pouch fills |
|---|---|---|
| **DEX front ends and aggregators** | Swap tokens | Trading interfaces, not payments: no exact delivery to a recipient, no after-hours protection, no requests |
| **General crypto wallets** (OKX Wallet, MetaMask) | Hold and send tokens | Treat stocks like any token: no pay-from-stock, no "you keep", no after-hours price protection |
| **Exchange apps that list xStocks** | Buy, sell and withdraw xStocks | Custodial trading; the stock stops being usable as money outside the app |
| **EtherFi Cash, Bitget Wallet card** | Card collateral and cashback in stocks | Card-based; no stock-to-stock sends |
| **TON Wallet xStocks** | Send xStocks to Telegram users | Another chain; transfers only, no payments to businesses |
| **Brokerages** | Sell stock, wait for settlement, withdraw | Days, not seconds; no weekends; no paying or receiving between people |

None of these is built to protect a long-held balance with post-quantum signatures. (Based on Pouch's own review; re-check before publishing any comparison.)

**Positioning:** Pouch is a **wallet and payment layer built around xStocks on X Layer**: receive, hold, send, pay, buy, sell and swap, at any hour, from one quantum-safe account and one SDK.

---

## 13. Scope and hackathon delivery

### 13.1 What we are building

The complete product described in this document, and nothing beyond it. **[`plan.md`](plan.md) says which parts exist today.**

**Contracts, API and SDK**
- Quantum-safe accounts and their factory on X Layer mainnet (pay, sell and pay, buy, swap, wrap, key changes, recovery).
- The relayer that delivers signed payments and pays the network fee.
- Price engine with market states, after-hours rules and depth limits.
- Quote service with spend suggestions and simulation.
- Requests, links, QR codes and webhooks.
- Indexer covering payments and incoming transfers, plus receipts.
- Compliance checks (geo, token allowlist, pause and sanctions pre-checks, address screening).
- `@pouch/sdk`, the REST API and React components.
- Market data service: price candles, portfolio history, today's change and FX rates.
- Pouch names, signed requests and the web pay page.

**Pouch Wallet**
- Onboarding (passkey or password, recovery code), country confirmation and disclosures.
- Home with the chart for everything you hold, holdings (cash and stocks), Spendable now and the market chip.
- Stock detail (with price chart), Cash, Other assets and Hidden tokens.
- Receive, Request, My requests, Add money.
- Send, Pay (scan or link), Buy, Sell and Swap.
- Receive preferences ("When I get paid, I receive").
- Spend preview with editable sources and "you keep".
- After-hours spending with consent.
- Activity and receipts for money in and out (filter, search, share).
- Notifications (web push and in-app).
- Settings (profile and Pouch name, cash first, spending order, never spend, when I get paid, after-hours, limits and tier, saved addresses, display currency, language, notifications, security, keys and recovery, app lock, help, sign out, delete my data).

**The 0.5% fee**, signed with every payment and paid in the same transaction.

**Explicitly not built:** everything in §1.7.

### 13.2 Build order

The order, the state of each step and what is left are in [`plan.md`](plan.md).

### 13.3 Demo script (about 2 minutes)

1. Create an account with a passkey. Save the recovery code. "This account only listens to post-quantum signatures."
2. Home: stocks, their value, and what can be spent right now.
3. Scan a business's request. The preview shows how much AAPL is sold and how much you keep. Confirm; the business receives cash in seconds.
4. Open the receipt and the transaction on OKLink: one transaction, checked by X Layer's own ML-DSA verifier, with the `Paid` event.
5. Show that the same signed payment can't be changed or sent twice.
6. Show recovery: the code starts a 3-day replacement, and the everyday key cancels it.

Everything in the demo must be real and on mainnet. Anything not finished is left out, not mocked.

### 13.4 Later features

**Pouch Credit: pay now, settle when markets reopen.** For weekend payments where the recipient wants cash and the user would rather not sell at an after-hours price.

- **How it works:** on Saturday the user pays $200. A lender advances $200 in cash to the recipient straight away, and enough of the user's stock is locked as collateral (for example $260 of AAPL). When markets are open again, a rule-based program sells just enough of the locked stock at a checked price to repay the advance and fee, and unlocks the rest. The user signs the advance and the repayment terms, including a maximum amount to sell, when paying.
- **Why later:** it adds a lender, a collateral contract, liquidation rules and a repayment program, and probably a lending licence in target countries. The weekend gap it covers is mostly handled at launch by after-hours selling with a warning and by sending the stock itself (§8).
- **Open questions:** who lends (Pouch's own capital or an onchain lending market that accepts xStocks as collateral; none is verified yet); collateral ratio and liquidation rules; what the user owes if the stock gaps below the collateral; fees; licensing per country.
- **Rule:** no AI involvement. The repayment program follows only the terms the user signed.

---

## 14. Success metrics

| Metric | Why it matters |
|---|---|
| Payments settled (count, volume) | Core usage, visible onchain through `Paid` events |
| Quantum-safe accounts created and funded | Savings actually protected |
| Money received into Pouch (count, volume, share received as stock) | Pouch is a wallet people get paid into, not only spend from |
| Share of payments made while CLOSED | Proof of the "any hour" promise |
| Unique payers and unique recipients | Network effect |
| Share of value kept invested after spending | Users stay invested |
| "Invest it?" conversion (idle cash later bought into stock) | Cash flowing back into stocks |
| Conversion quality (average gap to reference) | Fairness (targets: under 0.75% LIVE, under 1.5% CLOSED) |
| Failed or reverted attempts, with reasons | Product quality |
| Repeat payers (7-day) | Habit |
| Fee income against network fees paid | The business model works |
| Apps and businesses integrating the SDK | Distribution |

Only real activity counts. Pouch doesn't make payments to itself to raise these numbers.

---

## 15. Open questions and assumptions to verify

| # | Question or assumption | Why it matters | How to resolve |
|---|---|---|---|
| 1 | How do the Chainlink stock feeds behave outside US sessions: do they stop, or follow the pools? | Market state and after-hours limits | Record the feeds over New Year's Day and the first weekend of January 2027 |
| 2 | **Answered 30 December 2026.** Is a wrapped xStock always convertible to a plain one and back, with no fee, by anyone? | Bringing stocks in; sending to exchanges that take only plain xStocks | Yes, for all eight stocks, from a brand-new account (live test), except while the issuer has paused the token |
| 3 | Which exchanges in the target countries support withdrawals of dollars and xStocks **on X Layer**, and in which form (plain or wrapped)? | Add money | Check OKX first, then others, per country |
| 4 | How does a payment work when the payer's stock trades against USDG but the business wants USDC? | Businesses with one accepted dollar | Let a request list the dollars it accepts; otherwise a further step in a USDC/USDG pool |
| 5 | Can OKX Wallet's own post-quantum account pay a Pouch request directly? | Reaching users who already have a quantum-safe wallet | OKX Wallet documentation; test on mainnet |
| 6 | Legal classification of Pouch's services in each launch country, and the issuer's terms for apps that show xStocks | Compliance | Legal review; ask the issuer |
| 7 | ~~Fee level~~ **Decided: 0.5% on every outgoing transaction (L3)** | Business model | Watch whether 0.5% on plain cash sends drives users to send outside Pouch |
| 8 | A low-cost sanctions-screening provider that covers X Layer | Compliance | The issuer's onchain list first; vendor evaluation for the rest |
| 9 | Money sent to a Pouch address on another network: can it ever be recovered? | Wrong-network deposits | Assume no; keep the warnings strong |
| 10 | For "Other assets" (OKB, other stablecoins): Send out only, or also **Convert to cash**? | Scope vs friendliness | Product decision (spec default: Send out only) |
| 11 | Which browsers and phones support the passkey feature the account needs (PRF)? | How many people can use a passkey instead of a password | Test on current iPhone, Android and desktop browsers |
| 12 | How long does Ethereum finality take for X Layer blocks, and what threshold should businesses use? | Confirmation depth for webhooks (§4.2.6) | Measured at about 30 minutes on 30 December 2026; measure for a week |
| 13 | How are contract wallets recognised reliably for the recipient check? | Avoid blocking real wallets | Match known wallet implementations and factories |
| 14 | Free FX source: is one daily rate good enough for NGN and ARS, where rates move quickly? | Local-currency display (§4.2.9) | Compare with local market rates for a week |
| 15 | How far back can Chainlink past rounds be read for each feed? | Chart history (§4.2.9) | Read `getRoundData` from the first round |
| 16 | Should Pouch show profit and loss later, and how, given stocks arriving from other wallets have no known purchase price? | User expectations for charts | User research; possibly "since it arrived in Pouch" |
| 17 | ~~Domain~~ **Decided: `usepouch.xyz`** (L6), served from Cloudflare's free plan (L9) | Request links and the pay page | Done |
| 18 | How are Pouch names kept fair (reserved words, look-alike names, disputes)? | Naming abuse and impersonation | Rules for allowed characters, a reserved list, look-alike checks |

---

## 16. Glossary

| Term | Meaning |
|---|---|
| **xStock** | A tokenized stock issued by Backed Assets (JE) Limited, with a ticker ending in lowercase "x" (e.g. AAPLx, shown as AAPL) |
| **Plain xStock** | The original token. Its balance rises and falls by itself with dividends and splits |
| **Wrapped xStock** | The same stock in a wrapper whose balance never moves by itself. It is what trades in the pools and what Pouch keeps |
| **Multiplier, or rate** | How many shares one wrapped token is worth. Updated for dividends and splits |
| **Shares vs wrapped tokens** | Shares = wrapped tokens × rate. The UI always shows shares |
| **Reference price** | The Chainlink price feed value for a wrapped xStock |
| **LIVE / CLOSED / PAUSED / UNPRICED** | Pouch's market states for each stock (§2.6) |
| **Band** | The maximum allowed difference between the pool's price and the reference price |
| **Cash (USD)** | Any USDG, USDC or USDT0 the user holds, shown as one holding; spendable, never required |
| **Exact-output sale** | Selling exactly enough stock to produce a fixed amount, used for payments so no change is left over |
| **Signed maximum** | The most stock a payment may use. Part of what the user signs, enforced by their account |
| **Delivery** | What the recipient receives (cash, the same stock or another stock) |
| **Receive preference** | A Pouch user's "When I get paid, I receive" setting (cash by default, or a stock); unknown addresses receive cash |
| **Request** | A payment link or QR code with an amount, a note and what the recipient wants to receive |
| **Quantum-safe account** | The contract that holds a user's money and obeys only post-quantum signatures |
| **Everyday key (ML-DSA-65)** | Signs payments. Unlocked by a passkey or password, for one signature at a time |
| **Recovery key (SLH-DSA)** | Replaces a lost everyday key after 3 days. Exists only as the recovery code the user keeps |
| **Relayer** | Pouch's service that delivers signed payments and pays the network fee in OKB. It can't change a payment |
| **Tier 1/2/3** | Pouch liquidity tiers that decide which actions a stock supports |
| **User tier (New / Standard / Verified)** | Account tiers that set payment limits (§10.3); not the same as liquidity tiers |
| **Trading price** | The 24/7 pool price, as opposed to the reference price |
| **Market data** | The read-only history behind charts and change figures, read from X Layer on the device, and FX rates (§4.2.9) |
| **Pouch name** | An optional name a user can be paid by instead of an address, signed by their account |
| **Open-amount request** | A request where the payer chooses the amount (donations, tips) |
| **Pay page** | The web page behind a request link, for payers who don't use Pouch |

---

## 17. Sources

These public sources were used to write this document. Nothing in Pouch depends on reading them: every fact needed is already in the sections above and in Appendices A and B.

- X Layer documentation — https://web3.okx.com/xlayer/docs/developer/build-on-xlayer/about-xlayer
- X Layer post-quantum library (`pqc/js`) — https://github.com/okx/xlayer-sdk
- Hackathon page — https://web3.okx.com/xlayer/build-x-series
- xStocks for developers — https://docs.xstocks.fi/developers
- xStocks dividends and stock splits — https://docs.xstocks.fi/docs/dividends-and-stock-splits
- xStocks token contracts, including the wrapper — https://github.com/backed-fi/backed-token-contract
- Chainlink feeds on X Layer — https://docs.chain.link/data-feeds/price-feeds/addresses
- NIST FIPS 204 (ML-DSA) — https://csrc.nist.gov/pubs/fips/204/final
- NIST FIPS 205 (SLH-DSA) — https://csrc.nist.gov/pubs/fips/205/final

---

## Appendix A: Technical reference

All values below were read from X Layer mainnet, the xStocks API and Chainlink's feed list on 30 December 2026.

### A.1 Network

| Item | Value |
|---|---|
| Network | X Layer mainnet, chain ID `196` |
| Test network | X Layer testnet, chain ID `1952` (no real xStocks or pools) |
| Block time | 1 second |
| Native token | OKB |
| Public RPC | `https://rpc.xlayer.tech` |
| Explorer | OKLink, `https://www.oklink.com/xlayer` |

### A.2 Contract addresses (X Layer mainnet)

| Contract | Address | Used for |
|---|---|---|
| ML-DSA-65 verifier (built in) | `0x786c617965720000000000000000000000000100` | Checking the everyday key |
| SLH-DSA-SHA2-128s verifier (built in) | `0x786c617965720000000000000000000000000101` | Checking the recovery key |
| USDG | `0x4ae46a509f6b1d9056937ba4500cb143933d2dc8` | Cash |
| USDC | `0xb6ceceab302e2e4948951ee7843fc24e92933061` | Cash |
| USDT0 | `0x779ded0c9e1022225f8e0630b35a9b54be713736` | Cash |
| Uniswap v3 factory | `0x4B2ab38DBF28D31D467aA8993f6c2585981D6804` | Confirming a pool is real |
| Chainlink L2 sequencer uptime feed | `0x45c2b8C204568A03Dc7A2E32B71D67Fe97F908A9` | Sequencer check before trusting prices |
| Pouch account factory | Not deployed yet | Creating accounts |

### A.3 Stocks

A stock can be converted when it has a pool with real depth. All pools charge 0.05%.

| Stock | Tracks | Wrapped token | Pool, and its dollar | Dollars in the pool | Chainlink feed |
|---|---|---|---|---|---|
| AAPL | Apple | `0x943bf64d566c32a2bcd41ac92fb63c111cc9de8f` | `0xfdd9f2a36645ab7a65e04b32cc23a4184728b47c` USDC | $92K | `0x363875dAB2910D1d7677a944EFE1BF5Be0c37E13` |
| META | Meta | `0xe840946ffebcd66b7c4e95095effafadfa0d0e56` | `0xfad9e3c7550768fd4f34bc9cefd365cc193c0fb0` USDG | $127K | none |
| MSFT | Microsoft | `0x166fbe68274b6a47e025f4ba17388c539f1fa1d0` | `0x66187278490a70a8ac26a6e159eb045f82dbfb57` USDG | $170K | none |
| NVDA | NVIDIA | `0xa8ddb5cd96b5222afe198316e9a57caa642850d5` | `0x2a2b11730c2b6d99a58034a869dd810d7300a7b2` USDG | $389K | `0x761FE3B4C1043862bB0c53F5fAAe19F159F6b303` |
| QQQ | Nasdaq-100 | `0x4c1ae29c159838fc1b224636e28e086eb69101f7` | `0x2bd90724ffc80ba22ec7af8cfd2b4b51ff395b04` USDC | $860K | `0x70149e006a03dF3739B8C37E4d80145Dea4c09F6` |
| SPCX | SpaceX | `0x8e2eed8b8b5e13ea7bf38e50d7821d2c57309072` | `0x535aabfaf9a6fbc1a04317b98885706dc6bf1650` USDG | $634K | `0x54494E6Fb9eF83C18df10326cDb5b046E3D54Bd0` |
| SPY | S&P 500 | `0xe7e553cd128f0011777323a0b44a7b96ea1cb540` | `0x07c40850d14064d20eb0afdef9574675392f2c11` USDG | $1.19M | `0xFf1Ad069D1500970e5f0e5375b011C24EA819950` |
| TSLA | Tesla | `0xc3fdbe3a68ee5de461d30415a8165cf9aefe1171` | `0x6a58944eed3d2074e137eb4e94b302fe4af247a6` USDC | $738K | `0xf35fE36ad2A24e8197A048135b3d1787b5665AB9` |

For the six stocks with both, the pool's price was within 0.05% of the feed during US trading hours. CRCL, GOOGL, INTC and MSTR also have feeds, but no pool with more than a few dollars in it. The issuer lists more than 1,500 xStocks on X Layer; all of them can be held and sent.

### A.4 xStocks API

Base URL `https://api.xstocks.fi/api/v2/public`. Public reference data, no key. It does not answer browsers directly, so Pouch's API passes it on.

| Endpoint | Returns |
|---|---|
| `GET /assets` | Every asset: name, symbol, ISIN, what it tracks, addresses per network, whether trading is halted |
| `GET /assets/{symbol}` | One asset, with trading hours (`TwentyFourFive`), whether the market is open now and when that changes |
| `GET /assets/{symbol}/price-data` | The price of **one share** in dollars |
| `GET /assets/{symbol}/multiplier?network=XLayer` | Current multiplier, the next one and its activation time |
| `GET /assets/{symbol}/multiplier/history?network=XLayer` | Every past change with its reason |

### A.5 Token functions Pouch uses

| Function | On | Purpose in Pouch |
|---|---|---|
| `balanceOf`, `transfer`, `decimals` | Everything | Standard ERC-20 behaviour |
| `convertToAssets(shares)`, `asset()` | Wrapped xStock | Shares per wrapped token; checking what it wraps |
| `deposit`, `redeem` | Wrapped xStock | Wrapping and unwrapping |
| `getCurrentMultiplier()` | Plain xStock | The multiplier, and any change in progress |
| `isPaused()` | Both | Whether transfers are stopped |
| `sanctionsList().isSanctioned(address)` | Plain xStock | Whether an address is blocked |

### A.6 Accounts, keys and fees

| Item | Detail |
|---|---|
| Everyday key | ML-DSA-65 (FIPS 204): 1,952-byte public key, 3,309-byte signature |
| Recovery key | SLH-DSA-SHA2-128s (FIPS 205): 32-byte public key, 7,856-byte signature |
| Unlocking | Passkey with the WebAuthn PRF extension, or a password |
| Network fee | 0.02 gwei per unit of gas, paid in OKB by the relayer (technical.md §4.4) |

---

## Appendix B: Market and ecosystem facts

Facts behind the design choices, as of 30 December 2026.

**xStocks**
- Issued by Backed Assets (JE) Limited, in Jersey. Each tracks a share or fund held for the issuer. Issuing and redeeming directly is for verified customers; holding and trading on X Layer is open to people the terms allow.
- Not offered to US persons, or in the UK, Canada, Australia or sanctioned countries.
- Dividends are reinvested through the multiplier, after tax is withheld. AAPL's multiplier has moved from 1.0000 to 1.0038 through six quarterly dividends.
- More than 1,500 xStocks exist on X Layer.

**Liquidity and trading on X Layer**
- Eight stocks have a pool with more than $50,000 on its dollar side (Appendix A.3), all with a 0.05% fee and all in wrapped form.
- Hourly volume in the SPY pool was about $30,000 to $75,000 on the afternoon of 30 December 2026.

**Post-quantum signatures on X Layer**
- X Layer verifies ML-DSA-65 and SLH-DSA-SHA2-128s inside the chain. Both work on mainnet; Pouch checked them with real signatures on 30 December 2026.
