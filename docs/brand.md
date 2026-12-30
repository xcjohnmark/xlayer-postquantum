# Pouch: Brand & Design Guidelines

> **Version:** 0.1 · 10 December 2026 · **Status:** skeleton, nothing decided yet
> **Companion docs:** [[product]] (what we build) · [[technical]] (how we build it) · [[design-toolkit]] (how we design: workflow, skills, resources)
> **Assets folder:** `docs/brand/` (logo, fonts, icons, exports) · **Inspiration:** `inspo/`
> **Rule for this doc:** a field stays `TBD` until it is decided. When something is decided, fill it in, mark its section **Decided** and add a line to the [Decision log](#13-decision-log). Lines marked *(from spec)* come from `product.md`; they're settled, not open choices.

**Status legend:** `Not started` · `Exploring` · `Decided`

---

## Contents

0. [Work order](#0-work-order)
1. [Brand foundation](#1-brand-foundation)
2. [Inspiration and moodboard](#2-inspiration-and-moodboard)
3. [Logo](#3-logo)
4. [Color](#4-color)
5. [Typography](#5-typography)
6. [Foundations: space, shape, depth, motion](#6-foundations-space-shape-depth-motion)
7. [Iconography, imagery and avatars](#7-iconography-imagery-and-avatars)
8. [Data visualisation](#8-data-visualisation)
9. [Components](#9-components)
10. [Key screens](#10-key-screens)
11. [Brand assets and applications](#11-brand-assets-and-applications)
12. [Design tokens (for code)](#12-design-tokens-for-code)
13. [Decision log](#13-decision-log)
14. [Open questions](#14-open-questions)

---

## X Layer edition: what differs

This is Pouch's brand guide, brought over from the Base version. The logo, color, type, components and voice are the same. Only this changes, and this section wins where the text below says otherwise:

- **Network:** X Layer (chain 196). Write "Built on X Layer" in words. No Base or Coinbase marks, Base Blue or "Built on Base" anywhere in the product. An official X Layer mark needs its own brand rules first.
- **Stocks:** xStocks, issued by Backed Assets (JE) Limited. Tickers drop the "x" (AAPLx shows as AAPL). Still "Tracks Apple", never "Apple shares".
- **Post-quantum:** say "quantum-safe" to people, and "ML-DSA-65" or "SLH-DSA" only where detail helps. The claim covers who can move money out of a Pouch account. Never say the whole app, X Layer or the stocks are quantum-safe, and never say quantum computers can break wallets today.
- **Explorer:** "View on OKLink".

---

## 0. Work order

Each step needs the one before it. A logo picked before the personality is agreed is a guess, and colors picked before the logo get redone. So we go in this order.

| # | Phase | What we decide | Output | Status |
|---|---|---|---|---|
| 1 | **Brand foundation** | Personality, voice, what Pouch is and isn't | §1 filled in | `Exploring` |
| 2 | **Inspiration intake** | What we take from your website and logo references, and what we avoid | §2 moodboard + 3–5 keywords | `Exploring` |
| 3 | **Logo** | Symbol, wordmark, lockups, app icon | §3 + files in `brand/logo/` | `Decided` (symbol C3) · wordmark `Draft` |
| 4 | **Color** | Brand color, neutrals, money colors (gain/loss, market states), gradients, dark mode | §4 | `Decided` (Slate, dark by default) |
| 5 | **Typography** | Typefaces, number style, type scale | §5 | Typefaces `Approved` (Fraunces + Geist); scale `Proposed` |
| 6 | **Foundations** | Spacing, radius, shadows, grid, motion | §6 | `Proposed` |
| 7 | **Icons, imagery, avatars, charts** | Icon set, stock and user avatars, chart style | §7, §8 | `Proposed` (icons, imagery, avatars) · charts `Not started` |
| 8 | **Components** | The building blocks, starting with the Spend preview | §9 | `Draft` (reference CSS in `brand/system/`) |
| 9 | **Key screens** | Home, Pay preview, Receipt, Pay page, landing | §10 | `Draft` (eleven flows; landing not started) |
| 10 | **Launch assets** | App icon set, favicon, social card, X post template, demo video cards | §11 | `Not started` |
| 11 | **Tokens handoff** | Everything above as code variables | §12 | `Draft` (`brand/system/tokens.*.css`) |

---

## 1. Brand foundation

**Status:** `Not started`

### 1.1 Name and meaning *(from spec)*

- **Name:** Pouch
- **Meaning:** "A pouch is where you keep what you spend from; in Pouch, that is your stocks."
- **How it's written:** TBD (Pouch / pouch / POUCH; in running text always "Pouch")

### 1.2 Positioning *(from spec)*

- **Vision:** Give every stockholder the full flexibility of cash, while their money stays invested in stocks.
- **One line:** Pouch makes tokenized stocks behave like money.
- **Welcome line in the app:** "Your stocks, spendable."
- **Tagline for marketing:** TBD (candidates below)
  - TBD
  - TBD
  - TBD

### 1.3 Audience *(from spec)*

- **Primary:** people outside the US (Nigeria, India, the Philippines, Argentina, the Gulf, Europe…) who hold or want US stocks on Base as savings, from a few hundred to tens of thousands of dollars.
- **Secondary:** freelancers and small online shops taking USDC on Base; friends and families; developers building on Base.
- **Judges and the Base community** for the hackathon.
- **Not for:** US persons.

### 1.4 Personality

**Status:** `Exploring` (proposed from the references in §2; awaiting approval)

Four traits that every design choice is checked against.

| Trait | What it means in practice | What it is NOT |
|---|---|---|
| **Solid** | Heavy, compact shapes; big clear numbers; nothing wobbles. Your savings feel safe here. | Stiff, corporate, bank-grey |
| **Warm** | Warmth inside the dark: warm undertones, off-white text, a glowing sky (updated 11 Dec 2026, dark by default); real places and real people; friendly words. Money for a life in Lagos or Manila, not a trading desk. | Cute, childish, meme-y |
| **Clear** | One idea per screen, one accent color, plain money words, "you keep" always shown. | Dense dashboards, jargon, crypto-speak |
| **Any hour** | The brand is a sky that changes from dawn to night, because Pouch works at any hour. | Hype, neon, 24/7 trading-floor stress |

**Pouch feels like:** a modern payments app with the calm of a private bank. Think Plasma's "Spendable" balance and final.'s plain money words, with a dusk-sky brand around them.
**Pouch never feels like:** a trading app, a crypto app *(from spec: "It should feel like a modern payments app… that happens to be funded by stocks. It should not feel like a trading app.")*

### 1.5 Voice and tone

Rules already set by the spec *(from spec)*:

- **Money language, not crypto language.** Dollars, local currency and shares. Never "tokens", "gas", "slippage bps" or hex addresses unless asked.
- **Always show "you keep".** "This uses 0.805 AAPL. You keep 39.195 AAPL."
- **Honest about what a tokenized stock is.** "AAPL token" / "tracks AAPL", never "Apple shares" or "you own Apple".
- **Never surprise on price.** Gaps are stated before confirming.
- **Every error offers a next step.**
- **Plain language** for people who are not investors; written so it can be translated.

From Base's writing guide (§1.7), for all copy:

- Write **onchain**, never "on-chain". Skip "web3"; say "crypto" sparingly. Benefit first, tech second. Active voice. Oxford comma.
- **What Base won't amplify** (applies to every post and the landing page): no financial wording (gains, profits, investing, "lucrative"); no promoting specific tokens; no "partnership" with Base, say *built on Base*; lead with Base, not Coinbase; no unverified superlatives ("the best", "the first"); no teasers of unreleased features; state **not available to US persons** up front.
- In the app, "cash available", never "cash to invest"; "buy", never "invest".

Still to decide:

| Context | Tone | Example |
|---|---|---|
| Marketing site / X posts | TBD | TBD |
| In-app, normal flow | TBD | TBD |
| In-app, errors and money at risk | TBD | TBD |
| Developer docs / SDK | TBD | TBD |

### 1.6 Guardrails *(from spec and hackathon context)*

- **No company logos for stocks.** Logos imply endorsement. Stocks are shown with ticker avatars (§7.3).
- **A company's name appears only after "Tracks".** "Tracks Apple" under the ticker tells people which stock the token follows. Never "Apple shares", "Apple stock" or the name on its own as a label. Names come from a reviewed `name` field in the shared allowlist, never from a token's onchain metadata.
- **Don't borrow Coinbase or Base marks or colors** in a way that implies Pouch is their product. "Built on Base" follows Base's own rules: §1.7.
- **No imagery that implies US availability** or shareholder rights.
- **Accessibility:** WCAG AA contrast and touch targets everywhere.

### 1.7 Built on Base: what Pouch adopts from Base's brand

Base's guidelines ([brand.base.org](https://brand.base.org/), brand kit v1.0) call themselves "a starter kit" that invites
the community to remix. Pouch keeps its own identity (logo §3, Slate §4) and takes these parts. Official files are in
`brand/system/assets/base/` (Square in blue, white, black; lockup in 2-color, white, black), copied unaltered.

**In the product**

| What | Rule | Where |
|---|---|---|
| "Built on Base" sign-off | The official Square SVG + "Built on Base" in our text style (`.built-on-base`). Square in blue, white or black only; no shadow, gradient, transparency or redraw. Clear space of at least the Square's size. White Square on the sky (blue disappears there). | Only where people who care will look: Settings › About, the landing page footer and developer pages (SDK docs). Not on Welcome, payment screens, the pay page or the SDK dialog |
| Base Blue, network only | `--color-network-base: #0000FF`, locked. Only on Base marks: the Base network row and the sign-off. Never as text in dark mode (2.23:1 on `#0A1015`; 8.59:1 on white). Logos are exempt from contrast rules, so the Square always sits beside words. | Network rows (the pay page's "Network: Base only", deposit warnings) |
| Base's motion curve | `--ease-standard: cubic-bezier(0.4, 0, 0.2, 1)` for state changes (press, toggle, chip, input, row); feedback lands in 120–240 ms. Entrances keep `ease-out`, sheets keep `ease-sheet`. | §6.5 |
| Confirmation choreography | The Paid / Confirmed moment ends on the check in the "Confirmed" chip; whole sequence under 800 ms. Proof of the chain is one tap away ("View on Basescan"), not stamped on every payment. | Sent, Paid, Bought |
| Writing conventions | Added to §1.5. | Everywhere |

**The Base remix** ([`brand/base-remix/`](brand/base-remix/index.html)). Base builds its motion from the Square; Pouch remixes with its own unit, the dot (a coin). Adopted: **Cascade** (a conversion fans NVDA → $ → AAPL, 600 ms) and **Land** (the check stamps in last on "Confirmed", 420 ms; it ended on the Base Square until the owner asked that Base marks stay out of everyday screens), both on `--ease-standard`. Not adopted: dotted (dithered) gradients; skies stay smooth. Not picked yet: dot-matrix glyphs, dot illustrations, Gather, Resolve.

**Marketing only** (demo video, posts, landing, deck): Base's secondary palette (cerulean `#3C8AFF`, yellow `#FFD12F`,
pink `#FEA8CD`, lime `#B6F569`, tan `#B8A581`; at most three vivid plus one muted, never louder than blue, black, white,
grey); grid and XL-next-to-small layouts; 🟦 as a wink in copy, never in the product; "7am ET" and "100K" style.

**Not adopted:** Base Sans (type is parked; license unconfirmed); Base's green and red for gains and losses (ours are
tuned for contrast); Base's grey ramp (already close to Slate); Title Case headlines (Pouch is sentence case); the
partnership lockup, the "base [descriptor]" naming pattern, or any blue rounded square of our own (each makes Pouch look
like a Base product; "Base Pay" exists, so the "Pay with stocks" button stays Pouch's).

---

## 2. Inspiration and moodboard

**Status:** `Exploring` (references reviewed; waiting on your favorite logos)
**Files:** logo references in `inspo/logo-inspo/` (22 images). Website references are the links below.

These are references for feel, not things to copy. Pouch's logo and site will be its own.

### 2.1 Website inspiration

Measured in the browser (hero size and position, buttons, header, scroll and hover), with the plan for usepouch.xyz: [`brand/web/notes.md`](brand/web/notes.md).

The 19 sites split into two camps. **Camp A, "dark infrastructure":** near-black pages, white type, one bright accent, generative dot or particle visuals. **Camp B, "warm consumer money":** light or photographic pages, editorial serif headlines, a phone showing one big balance.

| # | Site | Camp | What it is | What we take | What we avoid |
|---|---|---|---|---|---|
| W1 | [Moonberg](https://moonberg.com/) | A | On-chain research terminal | Huge two-tone headline (grey + white words); calm editorial "Research" section on white | Empty black hero that takes a scroll to explain itself |
| W2 | [White Circle](https://whitecircle.com/) | A | AI control platform | One centered headline over a particle arc; mono subtitles under three pillars | Cold enterprise tone |
| W3 | [Horizon](https://horizon.trade/) | A | Funded trading accounts | Serif + sans headline mix; **sky-gradient plan cards named Dawn / Orbit / Zenith / Eclipse** | Trading-chart background (Pouch is not a trading app) |
| W4 | [Sunrise](https://sunrise.xyz/) | B | Tokenized stocks on Solana | "Every market under the sun": a big idea in four words; dusk photography; ticker tape strip | Busy markets table on the homepage |
| W5 | [RISE](https://risechain.com/) | A/B | Trading chain | Pale mint hero with a halftone globe; mono status pill ("Mainnet now live") | Neon green on black as the main color |
| W6 | [RISEx](https://www.rise.trade/en) | A | Exchange | Halftone/dot-matrix photo style; one short line under the headline | Order-book visuals |
| W7 | [final.](https://final.xyz/) | B | Non-custodial wallet with passkeys | **Closest in spirit.** Heavy friendly grotesk, money words ("Lose a device. Keep your money."), playful mascot, phone with "$100,000.00" (small cents) | Water-park playfulness may be too much for stocks |
| W8 | [UltraFinance](https://www.ultrafinance.xyz/) | A | Brokerage infrastructure / SDK | Developer story told calmly; product dashboard as the hero image; cloud imagery | Dashboard density |
| W9 | [HyperFX](https://app.hyperfx.finance/) | A | Onchain FX swap | Swap card as the hero, one white button | Gradient-text gimmicks |
| W10 | [Wintermute](https://www.wintermute.com/) | A | Market maker | Wide-tracked logotype; big ticker row "AAVE $91.11 −0.93%" | Hacker-green palette |
| W11 | [PIPO](https://pipo.vc/) | B | Pre-IPO access | Elegant serif headline on airy blue-white; rounded cards with photos | Generic icon tiles |
| W12 | [Stanley](https://getstanley.ai/welcome) | B | AI social assistant | Bold rounded sans with a highlighted word; phone centered with floating cards | Not finance; tone is too casual |
| W13 | [cove](https://www.cove.trade/) | A | Telegram trading bot | Dark navy with soft glow; two-tone headline | Crypto-bot language |
| W14 | [Derpetual](https://www.derpetual.com/) | A/B | Trading protocol | Mint background + cobalt blue dot pattern; category ticker line | Bare protocol layout |
| W15 | [Plasma](https://www.plasma.org/) | B | US dollar account and card for a global life | **Closest in product.** "Spend like a local, anywhere"; dusk landscape photo; app shows **"Spendable $8,431.28"**, Add money / Send | Card-first story (Pouch has no card) |
| W16 | [Alta](https://alta.finance/) | A | Tokenized infrastructure | Thin, large grotesk; animated line field; quiet numbered sections | Too institutional |
| W17 | [KAST](https://www.kast.xyz/) | A/B | Stablecoin account for 170+ countries | Giant light-weight "Money"; plain stats row (countries, currencies) | Stark black-and-white with no warmth |
| W18 | [Venice](https://venice.ai/) | A | Private AI | Night-water photo, serif italic logotype, mood through one image | Hidden-until-scroll content |
| W19 | [Superform](https://www.superform.xyz/) | B | Stocks + cash in one account | Serif headline "Invest like a billionaire."; warm off-white; phones showing a stock and a chart; lime CTA | Company logos on stocks (Pouch must use ticker avatars) |

### 2.2 Logo inspiration

All 22 references share one presentation: **a solid white mark centered on a grainy vertical gradient that runs dark → saturated → pale**, like a sky from night to dawn. Mark **★** next to your favorites (3–5) so the logo phase starts from them.

| # | File | Mark | Build | Gradient | ★ |
|---|---|---|---|---|---|
| L1 | [HY750ZZXMAA8aUd](../inspo/logo-inspo/HY750ZZXMAA8aUd.png) | Octopus / rocket creature | Pictorial, playful | Black → violet → pink → cyan | |
| L2 | [HY752X4XkAAR1AG](../inspo/logo-inspo/HY752X4XkAAR1AG.png) | T split into two mirrored halves | Two solid pieces, sharp | Navy → cyan → ice | |
| L3 | [HY753DZXIAAVWXL](../inspo/logo-inspo/HY753DZXIAAVWXL.png) | Italic "AK" ligature | One sheared shape, fast | Black → blue → orange → sand | |
| L4 | [HY754VZW8AA_8jr](../inspo/logo-inspo/HY754VZW8AA_8jr.png) | Check / V as one looping line | Rounded monoline | Black-green → jade → mint | |
| L5 | [HY755ABWkAAJV_j](../inspo/logo-inspo/HY755ABWkAAJV_j.png) | **P** like a flag, with a notch | Geometric, blocky | Black-green → emerald → ice | |
| L6 | [HY7569DWIAAdkq9](../inspo/logo-inspo/HY7569DWIAAdkq9.png) | Two interlocked rounded links | Rounded, continuous | Olive → lime → cream | |
| L7 | [HY756PiXMAANmv7](../inspo/logo-inspo/HY756PiXMAANmv7.png) | F with an inner maze line | Outline inside solid | Blue → olive → yellow → cream | |
| L8 | [HY75uFcWwAADlyf](../inspo/logo-inspo/HY75uFcWwAADlyf.png) | X from two chevrons | Sharp, mirrored | Maroon → red → orange → cream | |
| L9 | [HY75u_4WIAAy0xq](../inspo/logo-inspo/HY75u_4WIAAy0xq.png) | Triangle with a three-blade cut | Soft corners, negative space | Orange → amber → sand | |
| L10 | [HY75wAsXsAAyoYv](../inspo/logo-inspo/HY75wAsXsAAyoYv.png) | S from stacked blocks | Chunky, pixel-like | Black-violet → mauve → yellow | |
| L11 | [HY75wu5WEAA2fW3](../inspo/logo-inspo/HY75wu5WEAA2fW3.png) | Column capital over an A | Parallel lines, classical | Navy → violet → peach | |
| L12 | [HY75x-xXgAAbRoT](../inspo/logo-inspo/HY75x-xXgAAbRoT.png) | Folded ribbons forming a heart / LZ | Parallel strokes | Mauve → pink → peach | |
| L13 | [HY75xXiWUAAUi-T](../inspo/logo-inspo/HY75xXiWUAAUi-T.png) | Eagle landing | Detailed pictorial | Navy → indigo → rust → apricot | |
| L14 | [HY75zHRXIAASGUB](../inspo/logo-inspo/HY75zHRXIAASGUB.png) | Isometric outline M | Line, 3D | Plum → magenta → coral → white | |
| L15 | [HY75zv8XQAAkvdD](../inspo/logo-inspo/HY75zv8XQAAkvdD.png) | "V1" | Bold, sharp | Black-violet → pink → lilac | |
| L16 | [HZG_p3VWcAAABPt](../inspo/logo-inspo/HZG_p3VWcAAABPt.jpg) | Rounded diamond in four petals (star in the gaps) | Soft solid pieces | Black-green → teal → aqua | |
| L17 | [HZG_q7gXcAAeGTK](../inspo/logo-inspo/HZG_q7gXcAAeGTK.jpg) | Two rings with cuts (CO / ∞) | Heavy, cut | Navy → cobalt → periwinkle | |
| L18 | [HZG_qUwWUAAtTzH](../inspo/logo-inspo/HZG_qUwWUAAtTzH.jpg) | W from three rounded strokes | Parallel, soft ends | Black → rust → orange | |
| L19 | [HZG_rd0XYAEDlhM](../inspo/logo-inspo/HZG_rd0XYAEDlhM.jpg) | "m." lowercase with a full stop | Wordmark-as-symbol | Black-indigo → violet → lavender | |
| L20 | [HZG_sEzXcAAiBEQ](../inspo/logo-inspo/HZG_sEzXcAAiBEQ.jpg) | N as a rounded stroke plus a dot | Monoline, soft | Black → grey → silver | |
| L21 | [HZG_sluXkAAZb5Z](../inspo/logo-inspo/HZG_sluXkAAZb5Z.jpg) | Bubbly soft K | Inflated, friendly | Black → crimson → pink | |
| L22 | [HZG_tJZXEAA5xox](../inspo/logo-inspo/HZG_tJZXEAA5xox.jpg) | Hand snapping fingers | Hand-drawn, playful | Black → bronze → sand | |

**What the logos have in common**
- **Letter-first.** 16 of 22 are a single letter or two, so for us that points to a **P**.
- **Solid, heavy, compact.** Each mark fits a square and reads at favicon size. No thin hairlines (L11 and L14 are the exceptions).
- **Built from 2–4 simple pieces**, with a cut or gap doing the clever part (L2, L5, L9, L16, L17).
- **Two moods:** soft and rounded (L4, L6, L16, L19, L20, L21) vs sharp and fast (L2, L3, L8, L15).
- **One color.** Every mark works in pure white. The color lives in the background, not in the mark.

### 2.2b Full logos (symbol + wordmark) from profiles.gallery

Source: [profiles.gallery/logos](https://profiles.gallery/logos). I reviewed all 49 Fintech logos, nearly all of the 117 Crypto logos, and the 16 Consumer logos. Your references in §2.2 are symbols only; this shows how symbols pair with a name.

| Pattern | Examples | Takeaway for Pouch |
|---|---|---|
| **Custom-cut lowercase wordmark, no symbol** | Klarna, nu, arc, chime, wise, stripe, peer, rove, celo | The strongest consumer-money brands often *are* their wordmark. "pouch" has round letters (o, u, c), which give a friendly rhythm worth drawing by hand |
| **Small solid symbol left of the name, at cap height** | Robinhood, Rillet, Square, Alpaca, Fintual, Brex, Atlas, zerion | The default lockup. The symbol must hold up at text size, which confirms the heavy, few-piece direction |
| **Stacked parallel lines** | Stitch, Ornn, monk, Blockworks, Maple, Sharplink, Heima, Reflect | Signals speed and flow; very common in crypto, so it's crowded |
| **Radial burst / dots** | Parafin, Mantle, Pinwheel, Serus, Jupiter, collective, Odyssey | Signals energy; also crowded |
| **Soft organic blob** | Fintual, phantom, Opal, abode | Warm and friendly; fits *Warm*, rare in fintech |
| **Wide-tracked capitals** | Wintermute, Mercury, Usual, Arcium, Ledger | Institutional and cold; the opposite of Pouch |

**What this adds:**
- Pouch needs **both a symbol and a wordmark that's drawn, not just typed**. The wordmark carries the brand in text-heavy places (X bio, README, the pay page). The symbol carries the app icon and avatar.
- **Avoid the crowded tropes:** parallel speed lines, radial bursts and wide-tracked capitals are everywhere in crypto. A **soft, solid, container-like P** would stand out in this set.

### 2.3 What the references add up to

- **Keywords:** **Solid · Warm · Clear · Any hour**
- **Common thread across the websites:** confidence through restraint. One big headline of 3–6 words, a lot of space, one accent color, and one strong image (a photo, a phone with a balance, or a generative field). The sites closest to Pouch (Plasma, final., Superform, KAST, Sunrise) make money feel **personal and global**, not technical.
- **Common thread across the logos:** a heavy one-color monogram, built from a few pieces, sitting on a grainy "sky" gradient.
- **Where Pouch should go further or differ:**
  - **The gradient sky can mean something.** For the references it's decoration. For Pouch it can tell the time: Pouch works at any hour, so dawn, day, dusk and night skies can mark market open, after hours and weekends in the brand, marketing and app moments. Horizon's Dawn / Orbit / Zenith / Eclipse cards show this naming already works.
  - ~~**Light app, dusk brand.**~~ **Superseded 11 Dec 2026: dark by default** (your direction after color round 1). The app and the brand now live in the same night: the sky card glows on near-black. See §2.4.
  - **No company logos.** Superform shows Apple and Tesla logos on stocks; Pouch can't (§1.6). Ticker avatars become a signature instead.
  - **Show the "you keep" moment** the way Plasma shows "Spendable" and final. shows "$100,000.00": our hero image is the Spend preview.

### 2.4 Inspiration round 2: dark finance (11 Dec 2026)

Your brief: **clean, modern, dark mode by default.** I studied Plasma closely, re-reviewed the dark sites from §2.1, and pulled real app screens from the App Store, plus Refero's free previews. Mobbin's finance section needs your login (it's a paid tier), so it isn't included yet. Colors marked *measured* were read from the live pages' computed styles.

| Source | What it does | Take | Avoid |
|---|---|---|---|
| **Plasma** (site) | Warm near-black page `#010101`, warm dark surfaces `#110E0E`, cream text `#FAF6F0` with secondary text at 80% / 64% opacity, brown-black ink `#251D1D` on its cream sections *(measured)*. Pill buttons in cream or ink. Arizona light serif (weight 300, tight tracking) for headlines and money, Inter for UI. No hue accent: color comes from dusk photos and a brushed-platinum card | **The model.** Warm black and cream, big thin money ("$638.21"), color only from imagery, black and cream sections alternating | Nothing |
| **Plasma** (app, App Store) | Its store screenshots show a *light* app; the site shows it dark | Waiting on your screenshots of the live app | n/a |
| **Robinhood Banking** (app) | Warm black, brushed-gold card material, serif headlines, gold used sparingly | A private-bank feel; one material accent | Gold everywhere |
| **Robinhood** (app) | Pure black with neon chartreuse charts | n/a | **The trading-floor look** we must not have (§1.4) |
| **Revolut** (app) | Pure black, grey tiles, white pill actions, a photo inside the savings balance card | Photo or sky inside the balance card; white pill as the primary action | n/a |
| **KAST** (site) | Pure black, a giant thin "Money", one white pill | Confidence through emptiness | Starkness with no warmth |
| **Mercury** (site + product) | Cool blue-black surfaces `#171721` → `#1E1E2A` → `#272735`, text `#EDEDF3`, secondary `#C3C3CC`, translucent periwinkle chips, misty dusk landscapes *(measured)* | Elevation as three surface steps; soft translucent chips | Its indigo-blue button `#5266EB` (Base-like and the AI default) |
| **Venice** (site) | Night-water photo, dark UI, serif-italic logotype | Mood from one image | Hidden content |
| **Phantom** (app) | Black with a lavender accent | n/a | Purple reads crypto |
| **Cash App** (app) | Neon green brand | n/a | Loud |
| **Land-book "fintech"** | Mostly purple-glow SaaS templates | n/a | **The generic fintech look** |

**What the best dark finance products share** (the brief for color round 2):
1. **Near-black with an undertone, not flat grey.** Warm (Plasma, Robinhood Banking) or cool (Mercury). Pure `#000` only for OLED-style starkness (Revolut, KAST).
2. **Off-white text, never pure white for body.** Cream or cool off-white. Secondary text is a quieter step of the same color.
3. **Elevation by lightness, not shadows.** Three or four surface steps.
4. **The primary action is an off-white pill with dark text.** No hue accent. Color comes from imagery and materials: dusk photos, a metal card. **For Pouch, the sky is that imagery**, and it glows on black.
5. **Money is big and thin**, often in a serif (Plasma, Robinhood Banking). That points the type phase toward a display serif for amounts.
6. **Any accent is muted and material** (gold, platinum, mist). Never neon, never purple, never Base blue.

### 2.5 Inspiration round 3: crypto wallets (Dribbble, Behance, Layers)

Searched "crypto wallet" on Dribbble and Behance, and on Layers filtered by Crypto/Web3, then by page type (onboarding,
dashboard, checkout, settings, profile, notifications) and by Gradient + Mobile. Pinterest needs a sign-in, so it was skipped.
What the good ones share, and what Pouch took (§4.5, §6.4):

- **One gradient carried through the app**, capping the top of every screen with a rounded bottom edge, not saved for one
  balance card. The wallet you picked does this on Home, the coin page and Swap. The chart fill is the only other gradient.
- **Separation by fill and gap.** Dark panels stacked with small gaps; no row dividers, no input edges, 20–28px corners.
- **Smaller, calmer controls.** Main button 44–48px with medium-weight text; secondary actions filled and smaller; quick
  actions as frosted rounded tiles with a 12px label under them.
- **Type.** One sans in two weights; big amounts light or regular with smaller cents; small muted section labels.


---

## 3. Logo

**Status:** `Decided` for the symbol (C3, 11 Dec 2026) · wordmark still `Draft`
**Files:** `docs/brand/logo/` · Boards: [round-1](brand/logo/round-1/index.html) (P letters, set aside) · [round-2](brand/logo/round-2/index.html) (pouch silhouettes) · [round-3](brand/logo/round-3/index.html) (tilted pouch refinement + wordmark draft, current)

### 3.1 Concept

- **Brief (updated 11 Dec 2026 after your reference):** the logo **looks like a pouch**: a plump, soft sack with a tied top and a small gap between them. It's one color, white on a grainy sky that tells the time, and it must read at 16px. A soft, lit version is allowed for the app icon and hero, with the flat version taking over at small sizes.
- **Ownership:** the reference may be another product's icon. We keep the direction but draw our own proportions and our own three-lobed tie. We also avoid drifting toward the generic money-bag emoji (💰).
- **Idea behind the mark:** a full pouch, tied at the top, leaning 8° as if it has just been set down. It's where you keep what you spend from.
- **Why it fits Pouch:** you recognize it at a glance, it's soft and warm rather than "fintech", and it isn't a letter, a coin or a chart. The lean gives it life without losing the solid, settled feel (*Solid · Warm*).
- **Chosen:** round 3 option **C3**. An 8° left lean with the tie moving with the body. Lit like a real object for the app icon and splash; flat one-color everywhere else.

### 3.2 Exploration log

**Round 1 (11 Dec 2026):** ten symbol ideas, hand-drawn as SVG on a 100×100 grid. Each one was shown at 256, 64, 32 and 16px on light and dark, and as an app icon on the dawn, day, dusk and night skies. The wordmark isn't started yet.

| # | Direction | Idea | Verdict (my read) |
|---|---|---|---|
| 1 | Slot | A slot at the top of the bowl to drop money in | **Maybe.** Distinctive, but at 32px it can read as "lD" |
| 2 | Coin | A coin kept inside the counter | **Shortlist.** Clear at 16px; "kept safe" fits the "you keep" moment |
| 3 | Horizon | The bowl as a sun on a horizon line | Cut. The slit vanishes at small sizes and it becomes a generic P |
| 4 | Split | A piece of the stem breaks off | Cut. At small sizes the gap looks like a rendering glitch |
| 5 | Soft | An inflated, edgeless P | **Shortlist.** The warmest of the ten, but plain on its own |
| 6 | Pouch | A literal tied pouch with the P cut out | Cut. At small sizes it reads as a kettlebell or a padlock |
| 7 | Pocket | The bowl as a jeans pocket: flat top, pointed bottom | **Shortlist.** The most ownable; reads as a P and as a pocket at 16px |
| 8 | Slice | A circle with one slice taken | Cut. Reads as a "K" or a leaf |
| 9 | Tile | The P carved out of an app-icon square | Cut. Looks like a parking sign, and it's a box inside a box on the home screen |
| 10 | Ribbon | One heavy stroke that curls back | **Maybe.** Friendly and simple, but close to many lowercase-p marks |

**Round 2 (11 Dec 2026):** you rejected the P letters and asked for something that looks like a pouch, sharing a reference: a white sack with a tied top on black. Eight silhouettes were tested the same way as round 1. Each pouch shares one body and one tie. The first body was too squat and read as a bun, so it was redrawn as a rounder sack that narrows toward the tie.

| # | Direction | Idea | Verdict (my read) |
|---|---|---|---|
| 1 | Classic | Plump sack, three-lobed tie, clean gap | **Shortlist.** Cleanest, and reads as a pouch at every size |
| 2 | Gathered | One piece; the neck pinches into a ruffle | **Maybe.** Strongest at 16px, but it drifts toward the generic money-bag emoji |
| 3 | Bow | Two cloth ends tied in a knot | Maybe. Reads more like a gift, or a turnip |
| 4 | Tilted | The classic, leaning | Maybe. Friendly when big, but on a small icon the tilt looks like a mistake |
| 5 | Coin | A coin rising out of the pouch | Maybe. Good story, but at 16px the coin is a stray dot |
| 6 | Mochi | Squat and extra full | Cut. Reads as bread or a cloud |
| 7 | Drawstring | The cord hangs down the side, ending in a bead | **Shortlist.** The detail that makes it ours; below 32px it simply becomes Classic |
| 8 | Soft (lit) | Mark 1, lit like a real object | **Shortlist, for the app icon and hero.** Gives the depth of your reference |

**My recommendation:** one mark in three renderings. **Classic** for small sizes (favicon, inline, wordmark lockup), **Drawstring** from 64px up, and **Soft (lit)** for the app icon, splash and hero.

**Your pick (11 Dec 2026): the tilted pouch.** You wrote "number 5, the slightly tilted pouch". On the board, 5 was Coin and 4 was Tilted, so round 3 refines Tilted and includes a tilted pouch with a coin in case you meant 5.

**Round 3 (11 Dec 2026):** refining the tilted pouch. Every mark is centered on its own measured bounds, so the lean never pushes it off-center.

| # | Option | Verdict (my read) |
|---|---|---|
| A1 / A2 / A3 | Lean 5° / 8° / 12° | **8°**: clearly on purpose and still settled. 5° looks accidental; 12° is close to tipping |
| B1 | Tie moves with the body | Good, the safest |
| B2 | Tie flops 10° further than the body | **Recommended.** Reads as soft fabric and feels alive; the gap stays clean |
| B3 | Tie stays upright | Cut. The knot looks detached from the neck |
| B4 | Leans right instead of left | An option, if you want "moving forward" |
| C1 | + drawstring | Optional detail from 32px up |
| C2 | + coin | For if you meant mark 5 |
| C3 | Lit, for the app icon | **Recommended for the app icon and splash.** Holds on all four skies |
| E | Wordmark draft: drawn lowercase "pouch", round strokes, regular and heavy | **Heavy** matches the mark's weight. Still a first draft: the c, h and p need individual tuning |

**Recommended system:** an 8° left lean with the floppy tie (A2 + B2), flat for small sizes, lit (C3) for the app icon and splash, and the heavy wordmark beside it.

**Round 1 findings that carried into round 2:**
- **The day sky's pale bottom swallows a white mark,** visible on all ten. Either the mark sits higher on the icon, the day sky ends less pale, or the mark turns ink on day skies.
- **Round 2 plan:** take the 3 marks you pick, combine where it helps (for example, a softened Pocket, or a Pocket that holds a Coin), tune optical weight and centering, and start the drawn lowercase **pouch** wordmark next to them.

### 3.3 Logo system

| Version | Use | File | Status |
|---|---|---|---|
All files are in `docs/brand/logo/final/`, with a preview sheet at [final/index.html](brand/logo/final/index.html). Ink `#15162B` is provisional until the color phase.

| Version | Use | File | Status |
|---|---|---|---|
| Symbol, flat | Inline, favicon, small spaces, one-color print | `pouch-symbol-ink.svg`, `pouch-symbol-white.svg` | `Decided` |
| Symbol, lit | App icon, splash, hero, social avatar | `pouch-symbol-lit.svg` | `Decided` |
| App icon | Home screen (iOS/Android/PWA) | `pouch-app-icon-{dawn,day,dusk,night}.svg`, `pouch-app-icon-maskable.svg`; PNGs in `final/png/` (1024, 512, 192, 180 apple-touch, maskable 512/192) | `Decided` (dusk is the default) |
| Favicon | Browser tab | `favicon.svg`, `png/favicon-32.png`, `png/favicon-48.png` | `Decided` |
| Wordmark | Where the symbol is already shown | `pouch-wordmark-ink.svg`, `pouch-wordmark-white.svg` | `Draft`: the c, h and p need tuning |
| Primary lockup (symbol + wordmark) | Website header, decks, docs | `pouch-lockup-ink.svg`, `pouch-lockup-white.svg` | `Draft` (follows the wordmark) |
| Stacked lockup | Square formats, social | TBD | `Not started` |

### 3.4 Construction and use

- **Construction:** drawn on a 100×100 grid: one body path and one tie path, rotated −8° around (50, 62). The file's frame is centered on the measured bounds (x 5.4–91.9, y 7.1–98.0), so the lean never looks off-center.
- **Clear space:** the height of the tie on every side (about 20% of the symbol's height).
- **Minimum size:** flat symbol 16px; lit symbol 32px (below that, use flat); lockup 20px tall.

### 3.5 Color versions

| Version | Background | File |
|---|---|---|
| Lit (the "full color" version) | Any sky gradient or dark surface | `pouch-symbol-lit.svg` |
| Ink on light | White or light app surfaces | `pouch-symbol-ink.svg` |
| White on dark or sky | Dark surfaces, the four skies | `pouch-symbol-white.svg` |

### 3.6 Don'ts

- Don't straighten the lean, or tilt it further than 8°.
- Don't use the lit version on light backgrounds or below 32px.
- Don't color the pouch with the sky gradient. The sky goes behind it, never inside it.
- Don't add a "$", a coin or a letter onto the pouch.
- Don't close the gap between the tie and the body.
- Don't stretch, outline or add extra shadows.

---

## 4. Color

**Status:** `Decided`: **Slate**, dark by default (your pick, 11 Dec 2026). Full scheme in §4.1–4.7.
**Files:** round 2 board [color/round-2](brand/color/round-2/index.html) · values in `brand/color/round-2/tokens.json` · generator `gen2.mjs` + `lib.mjs` alongside · round 1 board [color/round-1](brand/color/round-1/index.html)

### 4.0 Exploration log

**Round 2 (11 Dec 2026): dark by default.** Four directions built from the dark brief in §2.4. Each shows Home (sky glow, balance, pills, stocks, floating tab bar) and the Pay sheet. Every text pair is measured: WCAG 2 is the bar it must pass, and APCA Lc 60 is the aim, because WCAG 2 overrates light text on dark. Type on the board is a stand-in (Newsreader Light for money, Inter for UI).

| | Direction | Page · card · sheet | Main text · secondary | Main action | Verdict |
|---|---|---|---|---|---|
| A | **Ember** (Plasma) | `#0F0B09` · `#1A1614` · `#231E1C` warm | `#F7F2EA` cream · `#BCB2AE` | Cream pill, no accent hue | **Recommended.** Calmest and warmest; the sky is the only color, so color always means something |
| B | **Brass** (Robinhood Banking) | `#0F0B08` · `#1B1613` · `#231E1B` warm | `#F5EFE6` · `#BEB4AC` | Champagne brass `#D3BB86` pill and selected tab | Private-bank feel. Brass is 26° from warning orange, which is fine, but it's a second color to manage |
| C | **Slate** (Mercury) | `#0A1015` · `#141A1F` · `#1C2328` cool | `#EDF1F4` · `#ABB8C2` | Off-white pill | Precise and businesslike, but cooler and less Warm than the brand traits |
| D | **True black** (KAST, Revolut) | `#000000` · `#141414` · `#1C1C1C` | `#F5F5F5` · `#B4B4B4` | White pill | Most contrast, best on OLED, but the starkest and least warm |

Shared in all four (measured per direction):
- **Money on dark:** gain `#39CF74` (hue 152), loss `#FF7871` (hue 25), warning `#FCA14E` on `#2E1D10` (hue 60, moved from 72 so it can't be confused with brass). Loss stops at APCA Lc 50 because red can't reach Lc 60 on dark without turning pink, so it always carries the − sign and ▼.
- **Sky glow:** the market-state sky sits at the top of Home and fades into the page in oklab. Each sky is kept only down to where the balance, the local amount (85% opacity) and the market chip all reach 4.6:1 and Lc 60. In Ember that is dawn 54%, day 40%, dusk 64%, night 86%.
- **Pending stays neutral** (secondary text and a clock).
- **Not verified:** the grain overlay (22%) and the sheet scrim.

**Round 1 result: none chosen.** You asked for clean, modern and dark by default instead (11 Dec 2026). What carries over: the measured money colors (retuned for dark), the sky-as-market-state idea, the cropped sky card, and the "no hue that crowds gain/loss" rule.

**Round 1 (11 Dec 2026):** six directions, each shown on the Home screen and the Pay preview. Every value is computed in OKLCH and every contrast pair is measured (WCAG 2 ratio and APCA Lc). Status hues are the same in all six, so the directions compare fairly.

| # | Direction | Accent fill | Closest money color | Verdict (my read) |
|---|---|---|---|---|
| A | Night ink | `#15162B` (no hue; ink buttons) | none | **Shortlist.** Solid and Clear; the live sky is the only color, so color always means something |
| B | Warm paper | `#261B14` espresso on cream | none | **Recommended.** Same clarity as A, plus the *Warm* trait (§1.4 asks for "light, warm surfaces"). The cool dusk sky card pops against cream |
| C | Dusk plum | `#6F2583` | loss red, 69° away | **Shortlist** if you want a hue. The only colored accent that stays clear of every money color |
| D | Apricot | `#F4A57C`, dark text | loss red 21°, warning 24° | Cut. The selected tab reads as a warning, and the fill barely stands out from the page (1.81:1) |
| E | Dusk rose | `#C72D64` | loss red 22° | Cut. The Pay button looks like a loss next to "−0.82%" |
| F | Marigold | `#FACB36`, dark text | warning 18° | Cut. It merges with the amber "After hours" banner; the fill barely stands out (1.39:1) |

**Every text pair passes WCAG AA in all six directions.** The two fill-vs-page results above are advisory, because the dark label is what identifies the button.

**Proposed for every direction** (approve along with the pick):
- **Sky card in the app:** the card uses only the top part of each sky, cut where white text would drop below 4.5:1 (dawn 66%, day 59%, dusk 77%, night 95%). The pale horizon stays for the logo, splash and marketing.
- **Market state is shown by its sky:** dawn = pre-market, day = open, dusk = after hours, night = closed. It always comes with a label.
- **Money colors** (OKLCH hue): gain/success green 152° (text `#2E7A48`), loss/danger red 27° (text `#C53732`), warning amber 72° (text `#8E642A`). They always come with a sign, an arrow or an icon. They're tokens, so they can flip for markets that read red as up.
- **Pending is neutral grey with a clock icon,** not a color.
- **No blue accent.** Base's blue sits at hue 263°, so a blue would look like Base's own product (§1.6). Indigo (~277°) is also the most common AI-design default.
- **Not covered yet:** dark mode, the grain overlay's effect on contrast, and increased-contrast variants. All three come in round 2 for the chosen direction.

### 4.1 The scheme: Slate

Picked by you on 11 Dec 2026 (round 2, direction C). Cool slate-black surfaces that step lighter as they rise, crisp off-white text, an **off-white pill as the only "brand" fill**, and **no accent hue**: the sky and your money are the only color. Tokens are named by role, so the same names work in both modes.

**Source of truth:** [system/tokens.colors.css](brand/system/tokens.colors.css), generated by `brand/system/build/colors.mjs`; every pair measured in [system/contrast.json](brand/system/contrast.json). Live reference: [system/index.html](brand/system/index.html).

**Ratio of use:** about 90% neutrals (surfaces and text), the off-white pill once per view (one primary action), money colors only where money moved, the sky only at the top of Home and in market chips.

### 4.2 Neutrals (OKLCH hue 240, chroma 0.014)

| Token | Dark (default) | Light | Use |
|---|---|---|---|
| `--color-bg-page` | `#0A1015` | `#F3F6F9` | Page background |
| `--color-bg-card` | `#141A1F` | `#FFFFFF` | Cards, lists |
| `--color-bg-sheet` | `#1C2328` | `#FFFFFF` | Sheets, dialogs, tab bar |
| `--color-bg-control` | `#242D33` | `#E8ECF0` | Secondary buttons, filled inputs, quick-action tiles off the sky, ticker avatars |
| `--color-bg-control-pressed` | `#2E373D` | `#DBE0E5` | Pressed state |
| `--color-border-divider` | `#20272D` | `#E2E7EA` | Table header rules only. Lists and cards never use lines |
| `--color-border` | `#32393F` | `#CFD5D9` | Sheet grabber, quiet outlines |
| `--color-border-input` | `#757D83` | `#858D94` | Checkbox and radio edges (3:1). Text inputs are filled and have no edge |
| `--color-text-primary` | `#EDF1F4` | `#11181E` | Main text; also the focus ring |
| `--color-text-secondary` | `#ABB8C1` | `#5E6B75` | Labels, captions, inactive tabs |
| `--color-text-on-sky-secondary` | off-white at 78% | same | Labels on the sky cap; 4.6:1 or better where labels sit |
| `--color-bg-on-sky` / `-pressed` | white at 16% / 26% | same | Frosted tiles, icon buttons, chips and fields on the sky cap |
| `--color-text-disabled` | `#575F65` | `#9A9FA3` | Disabled only (exempt from contrast) |
| `--color-accent-solid` | `#EDF1F4` | `#11181E` | The main action pill |
| `--color-accent-on-solid` | `#0A1015` | `#FFFFFF` | Label on the pill |

Light mode is derived and remeasured, not the dark ramp reversed. White cards on a pale slate page; the pill flips to slate-black with white text.

### 4.3 System colors

| Token | Dark | Light | Use |
|---|---|---|---|
| `--color-gain-text` | `#39CF74` | `#1E7C44` | Success: Paid, Received (with ✓) |
| `--color-warning-text` | `#FCA14E` | `#9E5A10` | Warning: after hours, price gaps, paused (with ⚠) |
| `--color-warning-subtle` | `#312011` | `#F9EEE5` | Warning banner background |
| `--color-danger-solid` | `#F5968F` | `#CD262E` | Destructive button fill (Remove, Delete) |
| `--color-loss-text` | `#FF7B74` | `#C82F33` | Failed, money at risk (with ✕) |

**Info has no color.** Neutral notices use `bg-control` and main text, so blue never appears (Base blue hue 263, AI-default indigo 277).

### 4.4 Money and market colors

| Meaning | Dark | Light | Where it shows |
|---|---|---|---|
| Value up (gain) | `#39CF74` | `#1E7C44` | Today's change, always with ▲ and + |
| Value down (loss) | `#FF7B74` | `#C82F33` | Today's change, always with ▼ and − |
| Market state | the four skies | same | Market chip disc, Home glow: dawn = pre-market, day = open, dusk = after hours, night = closed |
| Stock paused | `#FCA14E` | `#9E5A10` | Warning chip "Paused" |
| Pending | `#ABB8C1` | `#5E6B75` | Neutral chip with a clock, never amber |
| "You keep" highlight | `#242D33` | `#E8ECF0` | Spend preview |
| Quote changed | `#172A37` | `#D7EBFA` | 1.6s flash behind a re-quoted line |

Gain and loss follow Western convention. Markets that read red as up get their own per-locale tokens later.

### 4.5 Gradients

| Name | Use |
|---|---|
| `--sky-{dawn,day,dusk,night}` | Sky cards and the market-chip disc, both modes. Each sky is cropped to the point where off-white text still reaches 4.6:1 and Lc 60 |
| `--sky-{state}-hero` | Retired from screens by the sky cap (kept for the landing page): a sky that fades into the page |

**Rule:** gradients are only ever skies, and skies are smooth, never dotted. Text on a sky is always `--color-text-on-sky` (`#EDF1F4`).

**The sky cap.** Every app screen starts with one sky: a band, flush at the top and rounded at the bottom (32px on phones, 28px from 768px), holding the status bar, the app bar and the screen's headline (balance, amount, stock, shop). Its sky is the market state: dawn pre-market, day open, dusk after hours, night closed. On tablets it spans the content column beside the rail; on desktop the main area beside the sidebar, with the breadcrumb and title. The cap keeps its dark sky in light mode too: its rounded edge never fades into the light page, so the contrast problem the old hero had is gone. A soft white glow at its lower edge is the only light effect; no grain on caps. The chart fill is the only other gradient in the app. Exceptions: the camera, the Welcome screens (already full sky), and the pay page and shop pages, which belong to other people's sites.

### 4.6 Light and dark mode

- **Both themes ship at launch**, equal in quality: every screen is designed and checked in both (the screen board's Dark / Light switch).
- **Settings › Appearance:** Match device (the default), Light or Dark. Match device follows `prefers-color-scheme`; when the device states no preference, Pouch is dark.
- **Forced light:** `data-theme="light"` for the SDK button and the pay page inside other people's sites, which match the host page.
- **The sky cap stays a dark sky in both** (§4.5).
- **Mapping:** one set of role tokens, two value sets (§12).

### 4.7 Contrast checks (measured, both modes)

| Pair | Dark | Light |
|---|---|---|
| Body text on page | 16.84:1 · Lc 98 | 16.5:1 · Lc 99 |
| Primary button label | 16.84:1 · Lc 97 | 17.9:1 · Lc 107 |
| Secondary text on card | 8.65:1 · Lc 62 | 5.47:1 · Lc 77 |
| Gain on card | 8.65:1 · Lc 62 | 5.22:1 · Lc 76 |
| Loss on card | 6.96:1 · Lc 52 | 5.37:1 · Lc 75 |
| Warning on its banner | 7.69:1 · Lc 60 | 4.69:1 · Lc 67 |
| Input edge on card (3:1) | 4.19:1 · Lc 32 | 3.37:1 · Lc 61 |

All 60 measured pairs pass WCAG 2. APCA Lc 60 is the aim for text; three dark pairs fall short of it: loss red (Lc 50–52, red turns pink above that) and secondary text on buttons (Lc 59).

---

## 5. Typography

**Status:** typefaces `Approved`; number style and scale `Proposed`
**Files:** `brand/system/tokens.foundations.css`

### 5.1 Typefaces

| Role | Typeface | Weights | Source | License | Status |
|---|---|---|---|---|---|
| Display (amounts, screen titles, website headlines) | **Fraunces** | 300 for money and headlines, 400 for titles; italic for one stressed phrase on the website | `@fontsource-variable/fraunces` | SIL OFL 1.1 | `Approved` |
| UI and body | **Geist** | 400 and 500; 600 only for tickers and avatar letters | `@fontsource-variable/geist` | SIL OFL 1.1 | `Approved` |
| Mono (addresses, IDs) | **Geist Mono** | 400 | `@fontsource-variable/geist-mono` | SIL OFL 1.1 | `Approved` |

Why: every consumer-money site in the references pairs a light serif headline with a plain grotesk (measured on 17 sites, [web/notes.md](brand/web/notes.md)); the sans-only sites read as trading tools. Fraunces is the closest open-licence match to Canela (Venice) and has the warmest italic; its optical-size axis sharpens it in headlines and sturdies it in small amounts, so one face serves the website and the app. Geist is precise and cool, suits Slate, and is the most common text face in the set. All self-hosted (plan 8.3.2). Trials of the four candidates: [web/type.html](brand/web/type.html).

### 5.2 Numbers

- **Tabular figures** on every amount (`font-variant-numeric: lining-nums tabular-nums`), so live values don't jump.
- **Cents at half size** next to big amounts: $8,431<sub>.28</sub>.
- **Share amounts:** up to 3 decimals in rows and previews (0.106 AAPL), as the spec allows.
- **Tickers:** uppercase, semibold, +0.02em tracking.
- **Signs:** a real minus (−) and ▲/▼ with every change, so color is never the only signal.

### 5.3 Type scale (fluid from 375px to 1280px; rem-based so 200% zoom works)

| Token | Mobile → desktop | Face / weight | Used for |
|---|---|---|---|
| `amount-xl` | 48 → 64 | Fraunces 300, −0.02em | Balance, keypad amount |
| `amount-lg` | 36 → 44 | Fraunces 300 | Pay sheet amount |
| `display` | 44 → 72 | Fraunces 300 | Landing hero only |
| `h1` | 28 → 34 | Fraunces 400, −0.015em | Screen titles |
| `h2` | 20 → 22 | Geist 500 | Section titles |
| `h3` | 17 | Geist 500 | Card titles |
| `body-lg` | 17 | Geist 400 | Long-form text (preview lines are 16) |
| `body` | 16 | Geist 400 | Default; inputs never below 16px (iOS zoom) |
| `body-sm` | 14 | Geist 400 | Secondary text |
| `caption` | 12 | Geist 500 | Timestamps |
| `label` | 15 / 13 | Geist 500 | Buttons / chips (the main button is 16) |
| `mono` | 13 | Geist Mono 400 | Addresses, IDs |

---

## 6. Foundations: space, shape, depth, motion

**Status:** `Proposed` · **File:** `brand/system/tokens.foundations.css`

### 6.1 Spacing

4px base: `space-1` 4 · `2` 8 · `3` 12 · `4` 16 · `5` 20 · `6` 24 · `8` 32 · `10` 40 · `12` 48 · `16` 64 · `20` 80. Page side margin `--gutter` grows 16 → 32.

### 6.2 Layout and responsive web

Pouch is one responsive web app, mobile-first.

| Width | Navigation | Sheets | Home |
|---|---|---|---|
| < 768 (phone) | Floating capsule tab bar at the bottom | Bottom sheets | One column |
| ≥ 768 (tablet) | Navigation rail on the left (88px) | Centered dialogs (448px) | One column, wider |
| ≥ 1024 (desktop) | Sidebar with the wordmark (248px) | Centered dialogs | Stocks + Activity side by side |
| ≥ 1280 | Content stops growing and centers | | |

- Money flows (Pay, Send, Request, previews) are capped at **560px** at every size.
- **Touch targets:** 44px minimum, for secondary buttons and quick-action tiles too; **48px** for the one main action (16px text, weight 500). Hover styles only on devices that hover.
- **The sky cap** tops every screen at every size (§4.5); panels below it stack with 8px gaps.
- Safe-area insets respected; `100dvh`, not `100vh`.
- Demo: [system/shell.html](brand/system/shell.html) (resize the window).

### 6.3 Corner radius

`radius-sm` 8 (small chips, ticker tags) · `radius-md` 14 (inputs, banners, highlights) · `radius-tile` 16 (quick-action tiles) · `radius-lg` 24 (cards and panels) · `radius-cap` 32 / 28 (the sky cap's bottom corners, phone / from 768px) · `radius-xl` 30 (sheets, dialogs) · `radius-full` (buttons, chips, avatars, tab bar).

### 6.4 Borders and elevation

**Depth style: layered surfaces, no lines.** Page → card → sheet → control each step lighter. Things separate by fill and gap, never by lines: no dividers between rows, no borders on cards, no edge on inputs (a filled field, its label, and a 2px focus ring when focused). The rail and sidebar have no edge either. Lines remain only where meaning needs them: checkbox and radio edges (3:1), table header rules and chart gridlines. Shadows only on things that float: `--shadow-float` (tab bar, toast) and `--shadow-sheet`.

### 6.5 Motion

| Token | Value | Use |
|---|---|---|
| `duration-fast` | 120ms | Press, toggle, chip |
| `duration-base` | 220ms | Fades, number roll |
| `duration-sheet` | 360ms, `ease-sheet` | Sheets and dialogs in |
| `duration-exit` | 200ms | Everything out is faster than in |
| `ease-standard` | cubic-bezier(0.4, 0, 0.2, 1) | Base's curve: state changes (press, toggle, chip, input, row) |
| `ease-out` | cubic-bezier(0.23, 1, 0.32, 1) | Things that arrive: toasts, banners, number roll |
| `press-scale` | 0.97 | Every button on press |

- Only transform and opacity animate.
- **"Paid"** shows the moment the chain confirms; no artificial pause. The sequence ends on the check in the "Confirmed" chip, under 800 ms (§1.7).
- **Quote refresh:** changed lines flash `bg-changed` for 1.6s.
- **Reduced motion:** movement off, sheets fade in 120ms, the skeleton shimmer and pulse stop.

---

## 7. Iconography, imagery and avatars

**Status:** `Proposed` · **Files:** `brand/system/assets/`

### 7.1 Icons: Phosphor

- **Set:** [Phosphor](https://phosphoricons.com) 2.1, MIT, 1,512 icons × 6 weights. In the app: `@phosphor-icons/react`.
- **Why Phosphor** over Lucide (ISC, one weight), Tabler (MIT, 2px stroke only) and Hugeicons (free tier, license less clear): it has matching Regular / Fill / Duotone weights, so a selected tab and a spot illustration come from the same family; and its rounded joins match the pouch mark.
- **Style:** Regular for the interface. Fill only for the selected tab. Duotone only inside spot illustrations.
- **Sizes:** 20px inline, 24px for navigation and quick actions.
- **Pouch action → icon map:** `brand/system/assets/icons/map.json` (46 actions, e.g. Pay = hand-coins, Send = paper-plane-tilt, Receive = arrow-down-left, Scan = scan, Passkey = fingerprint, market states = sun-horizon / sun / cloud-moon / moon-stars). One action, one icon, everywhere.

### 7.2 Imagery and illustration

- **No stock illustrations of people** (unDraw, Humaaans and similar): they make a money app look like a template, and their palettes fight Slate.
- **Spot illustrations are ours:** a sky disc, a duotone Phosphor glyph and a little grain (`assets/spots/`: empty-activity, no-stocks, offline, paid, market-closed, safe). Used for empty states, offline, success and onboarding.
- **Skies** are the brand's imagery everywhere else (Home glow, market chip, social cards).
- **Local currency** shows a circle flag (circle-flags, MIT; 18 markets in `assets/flags/`).

### 7.3 Stock avatars

- **Shape:** circle. **Content:** first two letters of the ticker (AA, NV).
- **Color rule:** one neutral (`bg-control`) for every stock, so color never implies anything about a company.
- **Liquidity tier badge:** not designed yet.

### 7.4 User avatars

- **Palette:** eight hues (95, 125, 185, 210, 240, 300, 325, 350), all at least 15° from gain, loss and warning, none near Base blue or indigo. Tokens `--color-avatar-1` … `-8`, each measured with the initial on top.
- **Content:** first letter of the Pouch name.

---

## 8. Data visualisation

**Status:** `Draft` (drawn in the screens, §10)
Charts are deliberately simple: one line, a few ranges, tap and hold to read a point *(from spec)*.

**Time axis.** Price charts use trading time: each session (9:30 AM to 4:00 PM ET) gets equal width, and closed
hours between sessions collapse into a narrow shaded gap. The current closed period (overnight or the weekend) gets a
wider band so the 24/7 line has room. Without this, closed hours take about 75% of a week's width.

| Element | Style | Color token |
|---|---|---|
| Portfolio / price line | 2px, round joins and caps, one series | `text-primary` (`text-on-sky` on a sky) |
| Area fill under line | Vertical fade from 10% to 0% | Same as the line |
| Closed-market shading | Full-height band behind the line | `bg-control` at 55% |
| Money in / out dots | `Not started` | |
| 24/7 trading price (dotted overlay) | 2px round dots, 5px apart; only while the switch is on; legend shown | `text-secondary` |
| Tap-and-hold crosshair and label | 1px vertical rule, 5px point with a page-colored ring, tooltip card: value, then time and which price | `text-secondary` rule, `bg-sheet` card |
| Gridlines and axis | Solid 1px hairlines at whole dollars, labels on the right; day labels under each session | `border-divider`, `text-secondary` |
| Sparkline (holdings rows) | 56 × 24, 1.5px, no fill; never colored, the change figure beside it carries gain or loss | `text-secondary` |
| Range selector (1D 1W 1M 1Y All) | Segmented control under the chart | Component tokens |

Text never takes a series color. Sample charts in the screens are generated and say so on the board.

---

## 9. Components

**Status:** `Not started`

### 9.1 Component inventory

Priority **P0** = needed for the demo script (`product.md` §13.3).

| Component | Priority | Notes | Status |
|---|---|---|---|
| Button (primary, secondary, ghost, destructive) | P0 | | `Draft` |
| Sky cap | P0 | Tops every screen: status bar, app bar, headline. §4.5 | `Draft` |
| Quick action tile (Pay, Send, Receive, Buy) | P0 | 44px rounded tiles, label below; frosted on the sky, Pay solid. Scan moved to the cap's top bar | `Draft` |
| Amount input + keypad | P0 | Unit always visible inside the field | `Draft` |
| **Spend preview card** | P0 | The core screen: you pay / sell / you keep / fee | `Draft` |
| "You keep" line | P0 | On every pay, send, sell, swap preview | `Draft` |
| Market chip | P0 | Open / Closed · prices from… / Paused | `Draft` |
| Spendable now card | P0 | One number, breakdown on tap | `Draft` |
| Holdings row (stock, cash, other) | P0 | Ticker; under it "Tracks {name} · {shares}" (name from the reviewed `name` field in the allowlist, §1.6); value, today's change, sparkline, tier badge | `Draft` |
| After-hours consent block | P0 | Price gap + "I accept after-hours pricing" | `Draft` |
| Quote timer | P0 | 30s, refresh, highlight changed lines | `Draft` |
| Passkey confirm sheet | P0 | | `Draft` |
| Status: Sending → Paid / Pending / Failed | P0 | Paid only after onchain confirm | `Draft` |
| Receipt | P0 | Shareable image or link | `Draft` |
| Recipient row (Pouch name, short address) | P0 | | `Draft` |
| `<PayWithStocks />` button (SDK) | P0 | Lives inside other people's sites; kit in flow 8 | `Draft` |
| QR code display | P0 | Receive, Request | `Draft` |
| Scanner frame | P0 | | `Draft` |
| Chart + range selector | P1 | §8 | `Draft` |
| Activity row | P1 | Grouped by day | `Draft` |
| Source picker ("Change sources") | P1 | Flow 6 | `Draft` |
| Large / first-time payment warning | P1 | | `Not started` |
| Error state with alternatives | P1 | Every error offers a next step | `Draft` |
| Empty state | P1 | | `Draft` |
| Toast / inline notice | P1 | | `Draft` |
| Bottom navigation / top bar | P1 | | `Draft` |
| Sheet / modal | P1 | | `Draft` |
| Settings row, toggle, segmented control | P2 | | `Draft` |
| Search field | P2 | Buy list, Activity | `Draft` |
| Network warning banner | P2 | "Base network only" | `Draft` |

### 9.2 Component spec template

Copy this block for each component as it's designed.

```
### <Component name>
Status: Not started
Purpose:
Anatomy:
Variants:
States: default · hover · pressed · focus · disabled · loading · error
Tokens used:
Content rules (copy, numbers, units):
Accessibility (labels, focus, screen-reader reading of amounts):
Figma / file:
```

---

## 10. Key screens

**Status:** `Draft`. Eleven flows at phone (390 × 844), tablet (834 × 1194) and desktop (1440 × 900), dark by default
with a light toggle: [`brand/screens/index.html`](brand/screens/index.html), built by `node docs/brand/screens/build.mjs`
from the design-system CSS (§12), so the screens use the same tokens and components the app will. Sample data.
Flows 1–5 are in `build.mjs`; flows 6–11 are in `flows2.mjs`.

### 10.1 The flows

| # | Flow | Story | Mobile screens | Tablet | Desktop |
|---|---|---|---|---|---|
| 1 | **Send shares to an address** | 0.2 AAPL to a pasted address that resolves to a Pouch user; market open; no conversion | Home, Amount, Recipient, Preview, Passkey, Sending, Sent, Receipt | Amount + recipient dialog, Preview dialog | Send page with live preview, Sent dialog |
| 2 | **View a stock position** | AAPL on a Saturday night; reference price frozen, 24/7 price shown on request | Home, Stock detail, Read a point + 24/7 price, Your position | Stock detail (stacked) | Stock detail (chart + right column) |
| 3 | **Pay a shop after hours** | Scan a café's request; after-hours consent; prices move; paid; liquidity error | Scan, Preview (consent needed), Prices moved, Passkey, Paid, Not enough liquidity | Scan, Preview dialog | Pay a request from its link, Paid |
| 4 | **Get paid straight into a stock** | Receive code, then a $350 request that pays out in NVDA | Receive, Request, Share, Paid + My requests | Request with live preview + list | Requests table + receive code |
| 5 | **Get started** | Create a wallet with a passkey, disclosures, Pouch name, backup | Welcome, Create, Country and disclosures, Pouch name, Backup, Home (empty) | Welcome | Welcome with wallet list, Checks card |
| 6 | **Send when they want a different stock** | $50 from NVDA to @lucas, who receives AAPL; one transaction sells, buys and delivers | Amount, Recipient, Pay from (source picker), Preview with two legs, Sent, What Lucas sees | Preview + sources dialog | Send page with source picker |
| 7 | **Pay page, for people without Pouch** | Tunde pays Chidi's request from USDC in MetaMask, pre-market; always light | Request, Connect a wallet, Preview + consent, Paid, Plain USDC fallback | One centered card | Request beside the payment |
| 8 | **Shop checkout with Pay with stocks** | Paso (a demo shop) adds `<PayWithStocks />`; Amara pays $140 from TSLA | Shop checkout, Pouch opens the request, Switched source, Paid, Back at the shop | Shop checkout | Checkout, SDK dialog (QR or wallet), button kit |
| 9 | **Buy, sell and swap** | $300 of cash into MSFT; sell AAPL; swap AAPL to NVDA | Stock list, Buy, Bought, Sell, Swap, No cash | List beside the trade panel | Trade table + panel |
| 10 | **Activity and receipts** | The week's feed with pending, failed and a two-leg receipt | Feed by day, Search, Receipt with two legs, Failed | Feed beside the receipt | Activity table + receipt |
| 11 | **Settings** | What to receive, what to spend first, security, delete my data | Settings, When I get paid, Spending, Passkeys and recovery, Delete my data | List and detail | Two-pane settings |

### 10.2 Layout rules the screens set

- **Mobile** (< 768): floating capsule tab bar; money flows are full-screen steps; confirmations are bottom sheets.
- **Tablet** (≥ 768): 88px rail; flows open as a centered dialog over the page; the stock page stacks chart, then
  position and actions, then activity.
- **Desktop** (≥ 1024): 248px sidebar with the wordmark; flows are one page with the form on the left and a sticky
  live preview on the right (no steps); success is a small dialog.
- Every screen starts with the sky cap (§4.5); its sky follows the market state. On Home it holds the market chip, Scan and
  notifications, the balance, the week's line and the four tiles. On a stock it holds the ticker, price and change; on Pay,
  the shop and the amount. Tablet: the cap spans the content column, balance left and tiles right. Desktop: it spans the
  main area with the breadcrumb, title and headline, content centred to 1080px.
- Content under the cap sits on panels stacked with 8px gaps; rows have no dividers.
- Every money screen ends with "You keep". Pay stays disabled until after-hours consent is ticked. "Sent" and
  "Paid" appear only after Base confirms.

### 10.3 Screen inventory

| Screen | Priority | Design file / frame | Status |
|---|---|---|---|
| Welcome / onboarding | P0 | Flow 5 | `Draft` |
| Home | P0 | Flows 1, 2 (open, closed), 5 (empty) | `Draft` |
| Pay: amount → recipient → **spend preview** → Paid | P0 | Flow 3 (scan path); flow 1 for amount and recipient | `Draft` |
| Receipt | P0 | Flow 1, screen 8 | `Draft` |
| Request + QR | P0 | Flow 4 | `Draft` |
| Send (recipient gets a different stock) | P0 | Flow 6 (flow 1 is the same-stock case) | `Draft` |
| Pay page for people without Pouch (`usepouch.xyz/pay/{id}`) | P0 | Flow 7 | `Draft` |
| Demo shop checkout with `<PayWithStocks />` | P0 | Flow 8 | `Draft` |
| Stock detail | P1 | Flow 2 | `Draft` |
| Buy / Sell / Swap | P1 | Flow 9 | `Draft` |
| Activity | P1 | Flow 10 | `Draft` |
| Settings | P2 | Flow 11 (Wallets, Saved addresses, Limits, Notifications, Help not drawn) | `Draft` |
| Marketing landing page | P1 | | `Not started` |

---

## 11. Brand assets and applications

**Status:** `In progress`. The website (usepouch.xyz), its Try it simulator and the link previews are designed in [web/](brand/web/notes.md).
**Files:** `docs/brand/exports/`

| Asset | Size / format | File | Status |
|---|---|---|---|
| Favicon | 32×32 PNG + SVG | `brand/logo/final/favicon.svg`, `png/favicon-32.png` | `Draft` |
| Apple touch icon | 180×180 PNG | `brand/logo/final/png/apple-touch-icon.png` | `Draft` |
| PWA icons | 192×192, 512×512 PNG | `brand/logo/final/png/icon-192.png`, `icon-512.png` (dusk sky) | `Draft` |
| PWA maskable icon | 512×512 PNG, safe zone | `brand/logo/final/png/icon-maskable-192.png`, `icon-maskable-512.png` | `Draft` |
| PWA splash / theme color | `theme_color`, `background_color` | Dark `#0A1015`, light `#F3F6F9` (`--color-bg-page`); manifest uses the dark pair | `Draft` |
| Social card and link previews (Open Graph / X) | 1200×630 PNG, square-safe 630×630 | [web/og.html](brand/web/og.html): pay link (static sky + `og:title`; per-request later), homepage | `Draft` |
| Receipt share image | 1200×630 PNG | Waits for a public receipt page (product decision, plan W3.4) | `Not started` |
| X post template (build in public) | 1600×900 / 1080×1080 | TBD | `Not started` |
| X profile picture + header | 400×400 / 1500×500 | TBD | `Not started` |
| Demo video title and end cards | 1920×1080 | TBD | `Not started` |
| "Built on Base" sign-off and Square | Base's SVGs, unaltered | `brand/system/assets/base/`, `.built-on-base` | `Draft` |
| `<PayWithStocks />` button kit (light/dark) | CSS (`screens.css`, `.pws`) | Flow 8 | `Draft` |
| SDK README banner | 1280×640 | TBD | `Not started` |
| Pitch / submission slide template | 16:9 | TBD | `Not started` |

---

## 12. Design tokens (for code)

**Status:** `Draft`
Tokens ship as plain CSS variables so they work with any styling approach. **Source files, ready for `apps/web` (plan 8.3.2):**

- [system/tokens.colors.css](brand/system/tokens.colors.css): every color, dark default + light, generated and measured
- [system/tokens.foundations.css](brand/system/tokens.foundations.css): type, space, radius, depth, motion, layout
- [system/components.css](brand/system/components.css): reference styles for every Draft component in §9, to port into React components
- [system/assets/](brand/system/assets): icons (Phosphor, mapped to Pouch actions), flags, spot illustrations

Regenerate colors with `node docs/brand/system/build/colors.mjs`, then `showcase.mjs`. The block below is the original placeholder and is superseded by those files.

```css
:root {
  /* Brand */
  --color-primary: TBD;
  --color-primary-hover: TBD;
  --color-secondary: TBD;
  --color-accent: TBD;

  /* Surfaces and text */
  --color-bg: TBD;
  --color-surface: TBD;
  --color-surface-raised: TBD;
  --color-border: TBD;
  --color-text: TBD;
  --color-text-muted: TBD;

  /* System */
  --color-success: TBD;
  --color-warning: TBD;
  --color-danger: TBD;
  --color-info: TBD;

  /* Money and market */
  --color-gain: TBD;
  --color-loss: TBD;
  --color-market-open: TBD;
  --color-market-closed: TBD;
  --color-paused: TBD;
  --color-pending: TBD;
  --color-you-keep: TBD;
  --color-quote-changed: TBD;

  /* Type */
  --font-display: TBD;
  --font-sans: TBD;
  --font-mono: TBD;

  /* Shape */
  --radius-sm: TBD;
  --radius-md: TBD;
  --radius-lg: TBD;
  --radius-xl: TBD;

  /* Motion */
  --motion-fast: TBD;
  --motion-base: TBD;
  --ease-standard: TBD;
}

/* Dark mode overrides: TBD */
```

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
| 2026-12-11 | Adopt from Base's brand: "Built on Base" sign-off with the official Square, Base Blue only on Base marks, Base's motion curve for state changes, Base's writing rules. Keep Pouch's logo, Slate and type | Base invites remixing; looking like a Base product would mislead people about who runs Pouch | §1.5, §1.7, §6.5 |
| 2026-12-11 | From the Base remix, adopt Cascade (conversion) and Land (confirmation) motion; skies stay smooth, not dotted | Your pick | §1.7, §6.5 |
| 2026-12-11 | Price charts use a trading-time axis with closed periods as shaded gaps | Closed hours otherwise fill most of the chart | §8 |
| | | | |
| 2026-12-11 | **Softer system: the sky cap.** One smooth market sky caps every screen at every size; panels stacked with gaps, no dividers or input edges; main button 48px/500, secondaries 44px; quick actions become tiles (Pay, Send, Receive, Buy), Scan moves to the cap; Geist 400/500; radius-lg 24 | Your direction after the Dribbble, Behance and Layers research: the old design felt hard (52px buttons, bold edges). You picked the wallet whose gradient carries across every screen | §4.5, §5, §6, §9, §10.2 |
| 2026-12-11 | Domain is **usepouch.xyz** | Your answer to open question 1 | §14 |
| 2026-12-11 | **Light and dark both ship at launch**, with Settings › Appearance (Match device, Light, Dark); dark when the device has no preference | Your answer to open question 2 | §4.6 |
| 2026-12-11 | **Base marks only where people who care will look**: Settings › About, landing footer, developer pages. Removed from Welcome, payment success, the pay page and the SDK dialog; "Confirmed on Base" becomes "Confirmed" and Land ends on the check | Your answer to open question 3: it shouldn't be all over the app | §1.7, §6.5 |
| 2026-12-11 | No Figma; the repo is the design record | Your answer to open question 4 | §14 |
| 2026-12-11 | **Type: Fraunces + Geist + Geist Mono.** Fraunces replaces Newsreader for amounts, titles and website headlines | You picked B from four open-licence pairings set on the real hero, balance and section title, after measuring the type on 17 reference sites | §5.1 |
| 2026-12-11 | **usepouch.xyz: page, Try it simulator and link previews.** A sky-cap hero with the live market, four sky cards, a pinned How it works, a client-only simulator on the app's own rules, and square-safe link previews (pay link and homepage; receipt and name previews wait for their pages) | You asked for the website from the 19 references, a hands-on demo of spending stocks, and designs for the images attached to payment links | §11, [web/notes.md](brand/web/notes.md) |
| 2026-12-11 | Holdings rows and the website's stock cards read "Tracks {name} · {shares}" under the ticker; the name comes from a reviewed `name` field in the allowlist | People recognise Apple faster than AAPL; "Tracks" keeps it a description, not a claim of shares. The build session asked for one source for both | §1.6, §9 |

---

## 14. Open questions

| # | Question | Blocks | Owner | Answer |
|---|---|---|---|---|
| 1 | Is there a domain decision? | Social card, pay page | You | **usepouch.xyz** (pay links: `usepouch.xyz/pay/{id}`) |
| 2 | Light-first, dark-first, or both at launch? | §4.6, all screens | You | **Both at launch**, with an Appearance setting (§4.6) |
| 5 | Which logo? | §3 | You | **C3**, the tilted pouch (§3.3). The wordmark is still a draft |
| 3 | Do we use a "Built on Base" badge, and where? | §1.6, landing page | You | **Yes, only where people who care will look**: Settings › About, the landing footer, developer pages. Not on everyday screens (§1.7) |
| 6 | Which Base remix pieces become part of the system? | §1.7, §6.5 | You | Cascade and Land: yes. Dotted gradients: no. Glyphs, illustrations, Gather, Resolve: not picked |
| 4 | Is there a design tool of record (Figma file link)? | §3, §9, §10 | You | **No Figma.** The repo is the record: `brand/system/` (tokens, components) and `brand/screens/` (88 screens) |
| | | | | |
