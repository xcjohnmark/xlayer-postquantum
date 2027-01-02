# Pouch: Brand & Design Guidelines

> **Version:** 2.0 · 31 December 2026 · **Status:** approved by the owner
> **See it:** [`docs/brand/v2/index.html`](brand/v2/index.html) shows every colour, screen and interaction, live. [`app.html`](brand/v2/app.html) is the wallet, [`site.html`](brand/v2/site.html) the website, in pictures.
> **Use it:** `docs/brand/system/` holds the tokens and components the app imports directly.
> **Companion docs:** [[product]] (what we build) · [[technical]] (how we build it) · [[design-toolkit]] (how we design)
> **Before this:** [version 1](brand/v1/brand.md), with its research and explorations.

## Contents

1. [Brand foundation](#1-brand-foundation)
2. [Where the look comes from](#2-where-the-look-comes-from)
3. [Logo](#3-logo)
4. [Colour](#4-colour)
5. [Typography](#5-typography)
6. [Space, shape, motion](#6-space-shape-motion)
7. [Icons, stocks and people](#7-icons-stocks-and-people)
8. [Charts](#8-charts)
9. [Components](#9-components)
10. [Screens and website](#10-screens-and-website)
11. [Brand assets](#11-brand-assets)
12. [Files for code](#12-files-for-code)
13. [Decision log](#13-decision-log)
14. [Open questions](#14-open-questions)

---

## 1. Brand foundation

### 1.1 Name

**Pouch.** A pouch is where you keep what you spend from; in Pouch, that is your stocks. Always "Pouch" in running text. The logo is lowercase.

### 1.2 Positioning

- **Vision:** give every stockholder the full flexibility of cash, while their money stays invested in stocks.
- **One line:** Stocks, spendable like cash.
- **Website headline:** "Spend your stocks like cash".
- **What backs it up:** xStocks on X Layer, in an account that only a quantum-safe key can move. People keep savings for years, which is exactly how long the key has to stay safe.

### 1.3 Audience

- **First:** people outside the US (Nigeria, India, the Philippines, Argentina, the Gulf, Europe…) who hold or want US stocks on X Layer as savings, from a few hundred to tens of thousands of dollars.
- **Next:** freelancers and businesses taking digital dollars; friends and families; developers building on X Layer.
- **Not for:** US persons, or people in the UK, Canada, Australia or sanctioned countries, where the issuer doesn't offer xStocks.

### 1.4 Personality

| Trait | In practice | Not |
|---|---|---|
| **Plain** | One idea a screen. If a line can go, it goes | Dense dashboards, explanations |
| **Exact** | Real figures, real logos, every amount to the cent | Rounded promises, sample prices in the product |
| **Solid** | Black, white, large type, nothing wobbles | Gradients, glow, bouncing |
| **Any hour** | Works at midnight and on Sundays, and says so when the market is shut | Trading-floor urgency |

Pouch feels like a good bank's app that happens to be funded by stocks. It never feels like a trading app: no order books, candles, leaderboards or chat.

### 1.5 Voice

- **Fewer words.** A title, one line under it, one button. Help goes behind a tap.
- **Money language, not crypto language.** Dollars, local currency, shares. Never "tokens", "gas" or a full address unless asked.
- **Always show "you keep".** "You keep 9.9288 AAPL."
- **Never surprise on price.** Gaps are stated before confirming.
- **Every error says what to do next.** It doesn't apologise and it is never vague.
- **The button names the act:** "Pay $24.00", then "Sent". The word stays the same all the way through.
- Write **onchain**. Skip "web3". Say **business**, never "shop".
- **In public** (posts, website): no financial wording (gains, profits, investing); no promoting particular tokens; no "partnership" with X Layer, OKX or the issuer; no unproven "best" or "first"; no unreleased features; "not available to US persons" up front.

### 1.6 Guardrails

- **Stock logos identify, they never endorse.** Each stock shows the logo its token's issuer publishes (§7.3). Wherever stocks are listed, the app says: "Tokens that track a price. They aren't shares, and the companies aren't involved." Logos never appear in advertising, in a headline or beside a claim. On the website they appear in two places, both plain lists: the stocks that rise out of the pouch (ticker, price, amount held) and the row of supported stocks. Neither carries a claim, and the footer's legal lines cover both.
- **A company's name appears only after "Tracks".** "Tracks Apple", never "Apple shares". Names come from the reviewed list, never from a token's onchain data.
- **Don't borrow X Layer, OKX or xStocks marks or colours.** One exception: OKX Wallet's icon on the step that connects it (§10.2).
- **Nothing that implies US availability** or shareholder rights.
- **Accessibility:** WCAG 2.2 AA contrast, 44px targets, everything works from a keyboard and without motion.

### 1.7 Networks, issuers and the quantum claim

**The network.** Pouch is built on X Layer mainnet (chain 196). The sign-off is the words "Built on X Layer" in our own type, with no logo. It appears in Settings › About, the website's footer and developer pages. The network is also named wherever sending to the wrong one could lose money ("on X Layer only").

**The stocks.** xStocks, issued by Backed Assets (JE) Limited. Tickers drop the "x": AAPLx shows as AAPL, with "Tracks Apple" beside it. The issuer's name belongs in disclosures, never in headlines.

**The quantum claim.** Say "quantum-safe" to people, and "ML-DSA-65" or "SLH-DSA" only where the detail helps (Settings, docs, judges).

| Say | Never say |
|---|---|
| "Your account only accepts post-quantum signatures" | "Pouch is unhackable" or "quantum-proof" |
| "A large enough quantum computer could work out the key behind most wallets. None exists today." | That quantum computers can break wallets now |
| "It protects who can move money out of your account" | That X Layer, the stocks, the issuer or other people's wallets are quantum-safe |

---

## 2. Where the look comes from

| Source | What we take | What we leave |
|---|---|---|
| **OKX Wallet** and its brand | Black, white and one lime; square geometry; grotesk type; large quiet numbers | Trading tools, market lists, chat, dense rows |
| **Plasma One** | One balance, two buttons, a short list. Very little text | The card story |
| **Coinbase Wallet** | Plain labels, round buttons, calm lists | Token discovery, banners |
| **plasma.org** | The website's layout: alternating full-width sections, one statement each | Photography |
| **X Layer** | Pixels: the square as a building unit | Its mark and its colours as ours |

The square is ours to use because money in Pouch is made of small exact pieces: a payment sells only the slice it needs. Squares gather into the pouch on the website, travel when money moves, and mark your own payments on a chart.

---

## 3. Logo

**The tilted pouch**: a full sack with a tied top, leaning 8°, as if just set down. Unchanged from version 1.

| Version | Use | File in `brand/logo/final/` |
|---|---|---|
| Symbol | Anywhere from 16px up | `pouch-symbol-ink.svg`, `pouch-symbol-white.svg` |
| Lockup, symbol and name | Website header, the pay page, documents | `pouch-lockup-ink.svg`, `pouch-lockup-white.svg` |
| App icon, white on black | Home screens, stores, social avatars | `pouch-app-icon.svg`, `-maskable.svg`, `png/` |
| Favicon | Browser tabs | `favicon.svg`, `png/favicon-*.png` |
| Logo at 256 × 256, the symbol alone | Forms and profiles that ask for a picture. White on black first | `png/logo-256-*.png`: on black, white, lime or nothing |

- **One colour, always flat:** black on light, white on dark, black on lime.
- **Clear space:** the height of the tie on every side. **Smallest:** symbol 16px, lockup 20px tall.
- **Don't** straighten it, tilt it further, outline it, add a shadow, light it, put a "$" on it, close the gap under the tie, or fill it with lime.
- `node docs/brand/logo/build.mjs` redraws the icons.

---

## 4. Colour

**No gradients.** Every fill is one flat colour.

### 4.1 Surfaces and text

| Role | Token | Light | Dark |
|---|---|---|---|
| Page | `--color-bg-page` | `#F4F4F4` | `#000000` |
| Card | `--color-bg-card` | `#FFFFFF` | `#141414` |
| Sheet, dialog | `--color-bg-sheet` | `#FFFFFF` | `#1C1C1C` |
| Control, pressed | `--color-bg-control`, `-pressed` | `#EAEAEA`, `#DEDEDE` | `#262626`, `#333333` |
| Text | `--color-text-primary` | `#000000` | `#FFFFFF` |
| Second text | `--color-text-secondary` | `#5E5E5E` | `#A6A6A6` |
| Edge of a checkbox, a dotted line | `--color-border-input` | `#808080` | `#7A7A7A` |

Depth is a lighter surface. No shadows, no borders on cards, no lines between rows.

### 4.2 The main action

One filled button a screen: black on light, white on dark (`--color-accent-solid`). Everything else is grey or plain text.

### 4.3 Lime

`--color-signal` `#C8FF45`, the same in both themes. It means **this is yours, or money has landed**: the "You keep" line, the moment a payment is confirmed, stocks arriving, your place on Home's chart.

- Always a fill, with black on it. Never text, never an outline, never a button.
- A button that sits on lime is black with white words. A second one is black at 10%, with black words.
- At most one lime thing on a screen at rest. On the website, one section, and the square for the current hour in the hours grid.

### 4.4 Money and warnings

| Meaning | Light | Dark | Always with |
|---|---|---|---|
| Up | `#0A7A3C` | `#3ECF7A` | ▲ and a figure |
| Down | `#C4272F` | `#FF7070` | ▼ and a figure |
| Check this first | `#8A5300` on `#FFF3DC` | `#FFB224` on `#2B2005` | Words |

Green and red mean the market moved. A payment is never red, and money arriving is never green.

### 4.5 Themes

Light and dark are equals. The app follows the device until someone picks one in Settings › Appearance. The pay page and checkout follow the device too. The website mixes both, section by section.

### 4.6 Contrast, measured

`node docs/brand/system/build/contrast.mjs` measures all 56 pairs from the token file and fails on a miss. Results: `brand/system/contrast.json`.

| Pair | Light | Dark | Needs |
|---|---|---|---|
| Text on page | 19.0 | 21 | 4.5 |
| Second text on page, on card | 5.8, 6.4 | 8.6, 7.5 | 4.5 |
| Up on page, on card | 4.9, 5.4 | 10.4, 9.1 | 4.5 |
| Down on page, on card | 5.1, 5.7 | 7.8, 6.8 | 4.5 |
| Black on lime | 17.8 | 17.8 | 4.5 |
| Checkbox edge on page, on card | 3.5, 3.9 | 4.8, 4.2 | 3 |

---

## 5. Typography

### 5.1 Two faces, two jobs

| Face | Speaks | Weights | Licence |
|---|---|---|---|
| **Instrument Sans** | Headlines, screen titles, large amounts | 600 in the app. On the website 400, and 500 under 28px | SIL OFL 1.1 |
| **Inter** | Everything else: labels, rows, buttons, help, addresses | 400, 500, 600 | SIL OFL 1.1 |

Instrument Sans has no ₦ ₵ ₫ ₹ ₱ or ₺. Inter stands behind it and supplies them, sign by sign. Both are served by Pouch (`@fontsource-variable/instrument-sans`, `@fontsource-variable/inter`), never by a font service.

### 5.2 Scale

| Token | Size | Face | For |
|---|---|---|---|
| `--text-amount-xl` | 56 → 68 | Instrument Sans 600, −0.035em | Balance, keypad amount |
| `--text-amount-lg` | 40 | Instrument Sans 600 | Amount on a sheet or receipt |
| `--text-amount-md` | 28 | Instrument Sans 600 | "You keep", card figures |
| `--text-h1` | 30 | Instrument Sans 600, −0.03em | Screen titles |
| `--text-h2` | 20 | Inter 600 | Section titles |
| `--text-body` | 17 | Inter 400, 600 for names | Default |
| `--text-label` | 15 | Inter 500 | Small buttons, chips |
| `--text-body-sm` | 14 | Inter 400 | Second lines |
| `--text-caption` | 13 | Inter 500 | Chart labels, tab names. Nothing is smaller |

**On the website,** emphasis comes from size and space, not from weight. The headline at the top is 64 to 72 on a laptop and about 43 on a phone. A section's heading is 44 to 52, and about 34 on a phone. Both stop growing at 80 and 56 on the largest screens.

### 5.3 Numbers

- Figures are one width everywhere, so amounts line up and don't jump.
- Cents are the same size as dollars. An amount is one number.
- A real minus (−). ▲ or ▼ beside every change.
- Shares show up to four decimals.
- When an amount changes, only the digits that changed roll.

### 5.4 Hidden amounts

The eye beside Spendable puts every amount away at once, for paying with people around. Press it, or the balance itself on a phone, and press again to bring them back. Settings has the same switch. It stays as you left it, on that device.

| Hidden | Always shown |
|---|---|
| Your balance, and how many dollars it moved | The chart's shape and the percentage |
| What each stock and your cash are worth, and how many shares | The price of a share |
| Amounts in Activity, Notifications and a business's recent payments | A receipt you opened |
| "You have", "You can spend" and "You keep", while paying, buying or swapping | Any amount you type, ask for or are about to sign |

- **Marks, not blur:** rounded asterisks in the secondary colour. Five for a balance, three in a row of text. Never one per digit, because the count would give away the size.
- Nothing moves: the marks take the figure's place and line. Every amount fades across together in two beats.
- While amounts are hidden, the eye also sits beside "You have" on paying screens, so nobody has to leave a payment to check.
- A screen reader says "Amount hidden", because someone could be listening.

---

## 6. Space, shape, motion

### 6.1 Space

4px base. Page margin 20 on a phone, up to 32. Cards 8 apart; sections of a screen 20 apart. When in doubt, more space and fewer things.

### 6.2 Layout

| Width | Navigation | Sheets | Home |
|---|---|---|---|
| Under 900 | Three tabs along the bottom: Home, Stocks, Activity | Slide up | One column |
| 900 and up | Sidebar with the same places and Swap | Centred dialogs | Chart card and lists |
| 1180 and up | | | A Pay panel beside them |

One-task screens (Pay, Receive, setup) are one column, 480 at most, at every width. Safe areas respected; `100dvh`, not `100vh`.

### 6.3 Shape

Checkbox 7 · inputs and keys 16 · cards 24 · sheets 32 · buttons, chips and people fully round · stocks 27% squares.

### 6.4 Controls

Main button 56 tall, full width of its column. On the website, at most one solid button in view, for the next step; everything else is a text link. A product panel's own button doesn't count. Every other target at least 44. Hover styles only on devices that hover. Focus is a 2px ring in the text colour.

### 6.5 Motion

Motion shows what changed and where money went. Everything counts in **beats of 120 ms**.

| Beats | Token | For |
|---|---|---|
| 1 | `--t-press` | Press (to 96%), colour, a digit appearing |
| 2 | `--t-step` | A digit rolling, a tab, a switch, a tick drawn |
| 3 | `--t-sheet` | Sheets, moving between screens, a chart changing range |
| 4 | `--t-land` | Money landing |

- One curve: `cubic-bezier(0.2, 0, 0, 1)`. Nothing bounces. Leaving is faster than arriving.
- **Move for a reason:** going deeper comes from the right, going back from the left, tabs change in place.
- **Paying:** the button closes to a circle, squares leave it, the receipt prints, and lime fills when X Layer confirms. "Sent" and "Paid" never appear before that.
- **Nothing sent:** the squares turn back and the button reopens with what to do.
- **Waiting** is three squares taking turns. No spinners, no shimmer.
- **Never block:** every animation can be interrupted, and nothing waits for one to finish.
- **Tied to the scroll:** the website's opening pouch is the one thing that follows the scroll. It has no clock of its own: the same place on the page is always the same picture, backwards too, and the page never stops scrolling to wait for it.
- **Two things never stop,** both on the website: the row of supported stocks, and the cards that go through the pouch in "Get paid with a link". Each moves slowly at one speed, only while it is in view, rests under a pointer or a keyboard, and has a button that stops it. Nothing else loops without an end.
- **Reduced motion:** movement becomes a fade, figures change at once, loops stop. Everything still says what happened.

The full set, playable and in slow motion: "Every interaction" on [the board](brand/v2/index.html).

---

## 7. Icons, stocks and people

### 7.1 Icons

[Phosphor](https://phosphoricons.com) 2.1 (MIT). Regular everywhere; Fill for the tab you are on. 22px beside text, 24px in navigation. One action, one icon: `brand/system/assets/icons/map.json`.

### 7.2 Pictures

No stock photography, no illustrations of people, no 3D. The product is the picture: real screens, real figures, the pouch made of squares. Countries and currencies show a circle flag (circle-flags, MIT).

### 7.3 Stocks

- **A square tile with the real logo.** Corners at 27%, a thin ring so a black logo still shows on a dark card. 44px in lists, 32px in a title.
- **The files are the token issuer's own**, in `brand/system/assets/stocks/`, one for each reviewed token, named by ticker and matched to the token's address in the shared list. They are the same marks the token carries everywhere else.
- **Pouch serves them.** The app never asks another service for a logo, because that would tell it what someone holds.
- Each file is checked before it goes in: vector, no scripts, no outside references. A listed stock without a file fails the build.
- The marks belong to their companies. We show them to say which token this is, and say plainly that the companies aren't involved (§1.6).

### 7.4 People and cash

- **People:** a circle with the first letter of their Pouch name, black on grey (white on dark). You are the filled one.
- **Cash:** a circle with a dollar sign.

---

## 8. Charts

**One line, one sentence.** "▼ $18.00 (0.29%) past 24 hours." You can read the sentence and skip the chart.

| Part | Rule |
|---|---|
| Line | 2px, text colour, no smoothing beyond removing a single stray trade |
| Start line | Dotted, where the range began |
| Height | Stands for 1% of the amount or more, so a quiet day looks quiet |
| Tint | Flat green above the start line, flat red below. The arrow and words say the same thing |
| Now | A 10px square: lime on Home, because it is yours; text colour on a stock's page |
| Your own money | Small hollow squares where you paid, received or swapped. Touch one to see what it was |
| High and low | Labelled on a stock's page. No axis, no grid |
| Market shut | A thin grey track under a stock's line, up to a week back. Holding a shut hour says "market closed" |
| Ranges | Home: 1D, 4D, 1W, 1M. A stock's page adds All |

**Following the line.** Drag anywhere on it, or use the arrow keys. Every number on the screen answers for that moment: the balance or price, how far it had moved, your shares and what they were worth. The rest of the line dims. Let go and it returns to now. A vertical swipe still scrolls the page.

**Changing range.** The old line bends into the new one in three beats.

**Home's line is only the market.** Paying someone isn't a loss and bringing stocks in isn't a gain, so neither moves the line. How it is worked out: product §5.8.

**Left out on purpose:** candles, indicators, volume, comparisons, drawing tools.

**While it loads,** the balance shows first and the line draws itself in when it is ready. If it can't load, the chart's place says "Chart not available right now" and everything else works.

---

## 9. Components

All in `brand/system/components.css`, by class.

| Component | Class | Notes |
|---|---|---|
| Button | `.btn`, `-primary`, `-ghost`, `-danger`, `-lg` | One primary a screen |
| Card and row | `.card`, `.row` | 68px rows. No dividers |
| Screen top | `.cap`, `.top` | Back or avatar on the left, one or two round buttons on the right |
| Amount | `.money`, `-xl`, `-lg`, `-md` | Digits roll |
| Hidden amount and its eye | `.veil`, `.see` | §5.4 |
| Stock tile, person | `.tk`, `.avatar` | Square, round |
| Chart and ranges | `.chart`, `.ranges` | §8 |
| You keep | `.keep` | Lime. On every screen that spends |
| Spend preview | `.preview` | They get, you use, fee, you keep |
| After-hours consent | `.banner-warning`, `.consent` | States the gap; Pay stays off until ticked |
| Keypad | `.keypad` | A key answers at once. From 900 wide the amount is typed instead |
| Sheet | `.sheet` | Drag it away on a phone |
| Status | `.steps`, `.dots`, `.landed` | Sending, then lime |
| Code to match | `.digits` | The OKX Wallet step |
| Empty, error | `.empty`, `.banner-danger` | Say what to do next |

---

## 10. Screens and website

### 10.1 The wallet

Three places: **Home, Stocks, Activity**. Everything else is one tap from them.

| Screen | At rest |
|---|---|
| Home | Spendable, one number, an eye to hide it, local currency; how it moved; the chart; **Pay** and **Add**; your stocks |
| Stock | Price, how it moved, the chart; you have, worth, moved; **Pay with it** and **Swap** |
| Stocks | Yours, then more on X Layer, each with today's move |
| Pay | Who, how much, what you keep, one button |
| Paid | The receipt, then lime |
| Activity | What happened, by day |

### 10.2 Getting started

Four short steps, one question each, with a bar showing how far:

1. **Create your account.** Country and age, then a face or fingerprint (or a password).
2. **Save your recovery code.**
3. **Where are your stocks?** In OKX Wallet, in another wallet, on an exchange, or none yet.
4. **Bring them.**

**From OKX Wallet**, once: connect, tick what to move, confirm in OKX Wallet. Each stock turns lime as it lands.

- The screen makes three promises before it asks: you confirm every move; we never ask for a recovery phrase; it disconnects when your stocks arrive.
- On a phone the step carries on inside OKX Wallet, which opens a Pouch page. That page shows the account the stocks will go to and asks for a four-digit code that only the person's own Pouch shows.
- It says once that anyone can see transfers on X Layer.
- "Use my address instead" is on every one of these screens.
- The rules behind it: technical §10.12.

### 10.3 Paying

Amount, person, check, confirm. "You keep" is on the check and on the receipt. After hours, the gap comes first and needs a tick.

### 10.4 The website

Full-width sections, black then white, one statement each, nothing explained twice. It is laid out first for a laptop window of about 1210 × 623, then for larger and smaller ones. When a choice is close, the page takes the one with less on it.

1. "Spend your stocks like cash", over the pouch drawn in squares. Scrolling opens its tie, and the stocks inside rise out of it one after another: logo, ticker, price, amount held. Scrolling back closes it
2. Supported stocks: a strip of logos that moves from right to left without end
3. One number, all of it spendable: the wallet, live, in the page's one phone
4. Open 168 hours a week: a grid of every hour
5. Explore Pouch: what it does, one thing at a time, each with a panel to press
6. Get paid with a link: one moving picture. What people pay with goes into the pouch on the left, and dollars come out on the right (the lime section)
7. Only you can move your money: four facts, each with a link to the code that proves it
8. Built for the post-quantum era: why the key has to last, what is signed with it, and what it doesn't cover (in the navigation as "Quantum-safe")
9. Start in three steps
10. One fee
11. For businesses
12. Questions
13. Open your Pouch, and the footer with the legal lines

**Room.** 96 above and below a section on a laptop, and each section planned to fit a window 623 high. In a lower window the room shrinks before the section stops fitting.

**One phone.** Only "One number" shows a whole phone: a real phone's proportions, one even flat edge, inner and outer corners drawn from the same centre, no maker's hardware copied. It is always shown whole, and its size comes from the window's height as well as its width.

**Panels.** Everywhere else a part of the app stands alone at the size people will use it, with no phone around it. Panels are the product's own components. They work by mouse, touch and keyboard from the start, they wait to be pressed (only the counter's code turns to Paid by itself, as it would), and each says "Sample money" beside it.

**Facts.** A claim about who controls the money links to the public code that shows it. Once the contract is live, its address on X Layer joins them.

**Prices.** A price called live is read from X Layer, the way the app reads it. While the US market is shut it is called the last price. When it can't be read, the stock is shown without one. The amounts held are an example, and the page says so.

**The hours grid.** White is the US market's own hours, when any stock pays. Grey is when most stocks do, at after-hours prices. Dark is when only dollars do: Friday 8 pm to Sunday 8 pm in New York. Lime is now, and only now.

**Payments.** Until the fee address is set, the line under the hero and the top of every docs page say that payments aren't switched on yet. Both go away by themselves when it is.

**Public docs** are at `/docs`, built from the Markdown in `docs/public`, in the order of its `SUMMARY.md`. One column of words, the list of pages beside it, and nothing that runs. They describe what works. The other files in `docs/` are for building Pouch and are never linked as its documentation.

### 10.5 The developer guide

At `/developers`, linked from the website's navigation. Five short pages, each with one job: Overview, Quickstart, Webhooks, API reference, Security.

- Three columns on a wide screen: the pages, the words, and this page's parts. On a phone, one column, with the pages behind a tap.
- It follows the device's light or dark. Black, white and grey only; comments in code step back to grey, and nothing else is coloured.
- Every step says what the reader should see when it worked.
- Tables stack on a phone. Code scrolls sideways and has a copy button.
- Until payments are on, every page says so at the top.

---

## 11. Brand assets

| Asset | File | Status |
|---|---|---|
| Favicon, app and home-screen icons | `brand/logo/final/` | Done |
| Theme colour | Light `#F4F4F4`, dark `#000000` | Done |
| Stock logos | `brand/system/assets/stocks/` | Done, 8 stocks |
| Social card, 1200×630 | Drawn from the website's first screen | To do |
| X profile picture and header, post template, video cards | | To do |

---

## 12. Files for code

| File | Holds |
|---|---|
| `brand/system/tokens.colors.css` | Every colour, both themes |
| `brand/system/tokens.foundations.css` | Type, space, shape, motion, layout |
| `brand/system/components.css` | Every component in §9 |
| `brand/system/assets/` | Icons, flags, stock logos |
| `brand/system/build/contrast.mjs` | Measures the colours |
| `brand/v2/` | The approved design, live. Sample money, real prices of 31 December 2026 |

`apps/web` imports the three CSS files as they are; a test fails if it stops. Change the design here first, then the app.

---

## 13. Decision log

| Date | Decision | Why | Section |
|---|---|---|---|
| 2026-12-10 | Brand work goes in the order in §0 | Each step depends on the one before it | §0 |
| 2026-12-11 | Logo round 1 started on the *proposed* personality (§1.4) and "light app, dusk brand" (§2.3) | You asked to start designing; your reactions to real marks replace the pending approval and ★ picks | §3.2 |
| 2026-12-11 | The logo looks like a pouch (a sack with a tied top), not a P letter | Your call after round 1, with a reference image | §3.1 |
| 2026-12-11 | The symbol is the **tilted pouch** (round 2, mark 4) | Your pick | §3.2 |
| 2026-12-11 | Color round 1 (six light directions): **none chosen** | Your call: wants clean, modern, dark | §4.0 |
| 2026-12-11 | Color round 2 (four dark directions) built; Ember recommended | | §4.0 |
| 2026-12-11 | **Color is Slate**, dark by default, light derived for system-light and the SDK | Your pick | §4 |
| 2026-12-11 | Design system v0.1: tokens, Phosphor icons, own spot illustrations, circle flags, responsive shell (tab bar → rail → sidebar), P0 component CSS | Your request; type and foundations proposed inside it | §5–7, §9, §12 |
| 2026-12-11 | **Dark mode is the default** for the app and site; replaces "light app, dusk brand" | Your direction, backed by inspiration round 2 | §2.3, §2.4 |
| 2026-12-11 | Final symbol is **C3**: an 8° lean, the tie moves with the body, lit for the app icon and flat elsewhere | Your pick from round 3 | §3.1, §3.3 |
| 2026-12-11 | The day sky ends at a mid blue (`#9CCAF0`), not near-white | A white mark lost its bottom edge on the pale day sky | §4.5 |
| 2026-12-11 | Screens round 1: five core flows at three sizes (Send shares, Stock position, Pay a shop after hours, Get paid into a stock, Get started) | Your request; Send and Stock position were required | §10 |
| 2026-12-11 | Screens round 2: Send to a different stock, Pay page, Shop checkout with the SDK button kit, Buy/Sell/Swap, Activity, Settings | The build plan needs them (plan session asked) | §10 |
| 2026-12-11 | Recipient copy never assumes gender: "@kofi receives AAPL, as they chose", "They receive" | The app can't know a recipient's gender; product.md §3.7 and §5.3 examples still say "She'll receive" | §10 |
| 2026-12-11 | The pay page and the SDK dialog are always light; the demo shop keeps its own look and only the button is Pouch's | They live in other people's contexts | §10, §11 |
| 2026-12-11 | Wherever a recipient is named before paying, their address start and end sit beside the Pouch name (`@chidi 0x41c9…3e7A`) | Matches the wallet confirm, which the shared decoder builds from the calldata (technical.md §10.8) | §10 |
| 2026-12-11 | One curve for every state change (`ease-standard`), and house writing rules for all copy | Consistent feel; copy that can't be read as financial promotion | §1.5, §6.5 |
| 2026-12-11 | Adopt Cascade (conversion) and Land (confirmation) motion; skies stay smooth, not dotted | Your pick | §1.7, §6.5 |
| 2026-12-11 | Price charts use a trading-time axis with closed periods as shaded gaps | Closed hours otherwise fill most of the chart | §8 |
| 2026-12-11 | **Softer system: the sky cap.** One smooth market sky caps every screen at every size; panels stacked with gaps, no dividers or input edges; main button 48px/500, secondaries 44px; quick actions become tiles (Pay, Send, Receive, Buy), Scan moves to the cap; Geist 400/500; radius-lg 24 | Your direction after the Dribbble, Behance and Layers research: the old design felt hard (52px buttons, bold edges). You picked the wallet whose gradient carries across every screen | §4.5, §5, §6, §9, §10.2 |
| 2026-12-11 | Domain is **usepouch.xyz** | Your answer to open question 1 | §14 |
| 2026-12-11 | **Light and dark both ship at launch**, with Settings › Appearance (Match device, Light, Dark); dark when the device has no preference | Your answer to open question 2 | §4.6 |
| 2026-12-11 | **The network is named only where people who care will look**: Settings › About, landing footer, developer pages. The success chip says "Confirmed" and Land ends on the check | Your answer to open question 3: it shouldn't be all over the app | §1.7, §6.5 |
| 2026-12-11 | No Figma; the repo is the design record | Your answer to open question 4 | §14 |
| 2026-12-11 | **Type: Fraunces + Geist + Geist Mono.** Fraunces replaces Newsreader for amounts, titles and website headlines | You picked B from four open-licence pairings set on the real hero, balance and section title, after measuring the type on 17 reference sites | §5.1 |
| 2026-12-11 | **usepouch.xyz: page, Try it simulator and link previews.** A sky-cap hero with the live market, four sky cards, a pinned How it works, a client-only simulator on the app's own rules, and square-safe link previews (pay link and homepage; receipt and name previews wait for their pages) | You asked for the website from the 19 references, a hands-on demo of spending stocks, and designs for the images attached to payment links | §11, [web/notes.md](brand/v1/web/notes.md) |
| 2026-12-11 | Holdings rows and the website's stock cards read "Tracks {name} · {shares}" under the ticker; the name comes from a reviewed `name` field in the allowlist | People recognise Apple faster than AAPL; "Tracks" keeps it a description, not a claim of shares. One source for both | §1.6, §9 |
| 2026-12-30 | **Pouch is built for xStocks on X Layer, with a quantum-safe account.** The sign-off is the words "Built on X Layer"; the quantum claim is limited to who can move money out of an account | Your direction. An X Layer mark needs its owner's permission, and a wider claim would be untrue | §1.7 |
| 2026-12-30 | Flow 5 saves a recovery code instead of a second passkey; flow 7 pays with dollars from any wallet instead of connecting one | An account accepts only its own two quantum-safe keys, so another wallet can't sign for it | §10 |
| 2026-12-31 | **We say "business", never "shop".** Freelancers, cafés, websites and online stores all take payments the same way | You: "shop" is too specific | §2, §10 |
| 2026-12-31 | **No demo shop, and nothing else pretend.** Businesses use a real Business screen, checkout page and SDK instead | You: everything must be live and working | §10 |
| 2026-12-31 | **Rebrand: version 2.** No gradients, no skies, no serif. Black, white and grey with one accent. The name and the logo stay | You: it has to look as corporate, clean and simple as OKX Wallet, Coinbase Wallet and Plasma One. Replaces Slate, the sky cap, Fraunces, Geist and Cascade | All |
| 2026-12-31 | **Lime `#C8FF45` is the one accent**, and it means one thing: this is yours, or money has landed | Your answer. It nods to X Layer's world without borrowing its mark or its colours | §4.3 |
| 2026-12-31 | **Type: Instrument Sans and Inter.** Instrument Sans for headlines, screen titles and large amounts; Inter for everything else | You asked for a second face beside Inter. Of the 19 open-licence faces compared at headline and balance size, its figures were the clearest and it fits long headlines on a phone | §5 |
| 2026-12-31 | **Every stock shows its real logo**, from the files the token's issuer publishes, served by Pouch. Replaces "no company logos" and the two-letter avatars | You: real logos, never initials. The issuer's set matches the exact token, is vector, and asks for no key, attribution or outside request, unlike Logo.dev, Brandfetch or LogoKit | §1.6, §7.3 |
| 2026-12-31 | **Stocks are square tiles. People and cash are round** | You can tell them apart before reading a word | §7.3 |
| 2026-12-31 | **A chart on Home for everything you hold** (24 hours, 4 days, 1 week, 1 month) **and one on each stock's page** | Your call. Only the market moves Home's line; your own payments show as marks, so paying a bill never looks like a loss | §8 |
| 2026-12-31 | **People may connect OKX Wallet once, to bring their stocks in.** Reverses "Pouch never connects another wallet" for this one step | Your call: easier to start. It moves stocks in and is then forgotten; it never pays from the other wallet | §10.2, technical §10.12 |
| 2026-12-31 | **OKX Wallet's own icon appears on that step only**, to say which wallet is meant | People look for the icon they know. Nowhere else, so it never reads as a partnership | §1.6 |
| 2026-12-31 | **Motion counts in beats of 120 ms**, nothing bounces, and squares carry money | You asked for particular care with microinteractions and motion | §6.5 |
| 2026-12-31 | The website follows plasma.org's layout: alternating black and white sections, one idea each, the real screens as pictures | Your call | §10.4 |
| 2027-01-01 | **The website's lime section says "Get paid with a link"**, not "Get paid in cash or in stock" | A request pays out in dollars today. The page shows only what works | §10.4 |
| 2027-01-01 | **Stocks is a bar chart**, Phosphor `chart-bar`, outlined at rest and solid on its own tab | Your request. Three solid bars read at a glance, where the thin line chart did not | §7.1 |
| 2027-01-01 | **Amounts can be hidden**, everywhere at once. What you own and what has moved is hidden; what you are typing, asking for or signing never is | Your request, from Plasma One. Paying happens in public, so a balance has to stay private there too, and nobody should ever sign an amount they can't see | §5.4, product §5.3 |
| 2026-12-31 | App icon and favicon are the flat white pouch on black. The lit pouch and the sky icons are retired | No gradients | §3 |
| 2027-01-01 | **People can connect a wallet once, to bring their stocks in.** On a computer, any browser-extension wallet; on a phone, OKX Wallet first; the address and QR code for the rest. It moves the stocks and never imports the wallet. *Built for OKX Wallet; other extension wallets are plan 9.5.7* | You: copying an address by hand is worse for someone who already holds stocks. Rules in technical.md §10.12 | §10 |
| 2027-01-02 | **The homepage is simpler, and laid out for a 1210 × 623 window first.** One phone frame everywhere, always whole | Your review of the live page in your own browser: phones were cut off and sections ran past the window | §10.4 |
| 2027-01-02 | **The hero's pouch opens as you scroll and your stocks rise out of it**, with real prices. Replaces the payments that flew out of it. So stock logos may appear there, as a list and never beside a claim | Your request. It shows what Pouch holds, where the payments only hinted at it | §1.6, §6.5, §10.4 |
| 2027-01-02 | **"Supported stocks" is a strip that never stops moving**, with a button that stops it | Your request. It is the one loop without an end, so it is slow, and it obeys reduced motion and WCAG 2.2.2 | §6.5, §10.4 |
| 2027-01-02 | **Lime in the hours grid means now.** Dollars-only hours have their own shade | Two thirds of the grid was lime, so the current hour was lost, and weekends looked the same as weeknights though no stock can be sold then | §4.3, §10.4 |
| 2027-01-02 | **"Explore Pouch" replaces "You keep"**: a list beside one large picture | Your request, after Tempo's product section. What you keep is now one line under Pay | §10.4 |
| 2027-01-02 | **Public docs live on our own site**, at `/docs`, as plain Markdown that GitBook could also read | You asked for docs, with GitBook if possible. GitBook puts its own domain on the free plan, writes back to the repository, and needs another account; our own pages keep the address, the security rules and the design | §10.4 |
| 2027-01-02 | **Website headlines are smaller and lighter:** 64 to 72 at the top and 44 to 52 for sections, at weight 400, with 96 of room around a section. They were 90 and 65 at weight 500. Approved with the page on 2027-01-02 | You like how quiet gloam.trade is, and its type is the biggest difference from ours. Instrument Sans has nothing lighter than 400 | §5.1, §5.2, §10.4 |
| 2027-01-02 | **"Get paid with a link" is one moving picture**, in place of a phone and a switch | It explains Pouch without a paragraph: stock goes in, dollars come out | §6.5, §10.4 |
| 2027-01-02 | **One phone on the page; everywhere else, panels people can press** | A visitor understands by doing, and a panel can be read at its real size. "Start in three steps" lost its played phones, because Explore Pouch shows the same things | §10.4 |
| 2027-01-02 | **"Only you can move your money" is four facts with links to the code** | Facts anyone can check are worth more than claims | §1.7, §10.4 |
| 2027-01-02 | **One solid button in view; the rest are text links** | It makes the next step obvious | §6.4 |
| 2027-01-02 | **The website has a post-quantum section, and the navigation points to it.** Spending stocks stays the main message | Your request: the hackathon is about the post-quantum era. The section ties it to the product: people hold stocks for decades, so the key has to last | §1.7, §10.4 |
| 2027-01-02 | **The developer guide is five pages inside the website**, not GitBook or another service | Your decision. It costs nothing more, looks like Pouch, and tests can run its code | §10.5 |
| 2027-01-02 | **Pouch reads addresses in OKX Wallet's `XKO` style, and still shows `0x`** | Both addresses you copied from OKX Wallet began with `XKO`, so people will paste them, and Pouch called them "not an X Layer address". It is the same address with another prefix. Names can't start with `XKO`, so none can pass for one | technical.md R10, §12.7 |

---

## 14. Open questions

None. New ones go here with who decides; answers move to the log above.
