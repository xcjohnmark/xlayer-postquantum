# usepouch.xyz: website research and page plan

How the 19 website references in [brand.md §2.1](../../../brand.md) behave, measured in the browser at 1440×900:
- the hero headline's size, font, weight, line count and position;
- the hero's buttons;
- the header;
- scrolling and motion.

Part 2 turns these notes into the plan for our site.

## Part 1. What each reference does

"Hero text" gives size, font and weight, line count, and where it sits horizontally and vertically (% down the first screen).
"Buttons" counts the hero's actions, not the header's. "Length" is the page height in screens.

| # | Site | Hero text | Buttons in hero | Header | Scroll and motion | Length |
|---|---|---|---|---|---|---|
| W1 | Moonberg | Hidden behind a loading intro (one dot), then a dark hero with a glowing arc | none | Fixed; menu items are the page's sections (Research, Data, Heuristics, Agents) | Section-by-section scroll inside its own container; alternating black and white chapters; big stats row (76M+, 53.4B+) | n/a |
| W2 | White Circle | Not measured: the site didn't respond | | | | |
| W3 | Horizon | 72px custom serif, 2 lines, centred, 32% down, over a full-screen video | 1 solid (48px, blue, radius 8) + a "verify us / view payouts" trust pill above the headline | Sticky, transparent | Native scroll; plan cards **Dawn / Orbit / Zenith / Eclipse**: blurred colour shapes blended at the top of a dark card, big serif name and amount, quiet rows. The featured card is fully lit with a white button; unavailable ones are dimmed. No hover motion | 8.2 |
| W4 | Sunrise | 104px Geist 500, tight tracking (−4%), 2 lines, **left**, 18% down, over a dusk mountain photo | 2 pills: solid light + frosted | Fixed; transparent at the top, **80% frosted with a 24px blur once you scroll** | Ticker strip under the hero; stats row; partner tiles; two product cards with mini app screens | 4.8 |
| W5 | RISE | 60px Space Grotesk 700, 1 line, **left half**, 42% down; image in a rounded panel on the right | 3 in falling weight: solid green pill (56px), frosted pill, text link with arrow | Sticky, white at 90% | Investor logos, then the page turns dark; a **pinned product screenshot** while four feature lines change | 11.7 |
| W6 | RISEx | 80px Space Grotesk 700, bottom left (76% down) | 1 | none | One screen | 1 |
| W7 | final. | 152px Schibsted Grotesk 800, tracking −5%, 2 lines, top left | **0** (only "Get early access" in the header) | Fixed; menu items are chapters and light up as you reach them; **sound toggle** | **Smooth scroll (Lenis), 15 canvases, 8 pinned sections.** A story in chapters ("Then your phone gets stolen" → "Frozen" → "Every day" → "Not even we can touch it"): a phone stays pinned and changes state, giant one-word headlines, a red REFUSED stamp, each chapter changes the background | 33 |
| W8 | UltraFinance | 84px Geist 600, 1 line, centred, 28% down | 2: solid blue (56px, radius 4) + outline; a line under them routes developers to docs | Static, 92% dark; announcement bar above | Comparison table "Building it yourself vs. us", 3 steps, FAQ | 10.3 |
| W9 | HyperFX | 64px, 1 line, centred, last two words in a gradient | 0 (the app is one click away) | Simple tabs | Swap card is the product | 6.7 |
| W10 | Wintermute | 48px, 2 lines, left, 37% down, one word in green | 1 | Sticky | One screen with a news feed of 3 cards along the bottom | 1 |
| W11 | PIPO | 132px serif (regular), 2 lines, centred, 15% down, pale sky | 1 small pill with an arrow | Fixed | Calm sections: assets, exit options, who selects, backers, news, trust | 9.6 |
| W12 | Stanley | Not measured: the page loads blank in the browser | | | | |
| W13 | cove | 58px Plus Jakarta 500, 2 lines, two-tone, centred (measured narrow) | Status pill above ("One USDC balance. Gas handled.") + floating feature chips | Fixed | 3 steps, "Before you start", testimonials | 23 |
| W14 | Derpetual | 64px Satoshi 400, 3 lines, bottom left (54% down) | 2 large pills (56px) | Menu items are the page's sections | Live protocol stats and **recent transactions** | 9.9 |
| W15 | Plasma | **80px Arizona serif 300, 2 lines, centred, 32% down, one word in italic ("anywhere")**, over a dusk landscape video | 2 pills (56px): solid "Get Plasma" + frosted "Ask ChatGPT" | Fixed, transparent | Sections fade in as you reach them; benefit sections, then **membership cards** (light, the top tier in a dark gradient), trust, FAQ, "Open an account in minutes" | 13 |
| W16 | Alta | 92px Season Mix serif, 3 lines, bottom left (62% down), under a field of animated lines | 0 (an announcement bar instead) | Fixed | Calm numbered sections, newsroom | 8.2 |
| W17 | KAST | **One word, "Money", 158px at hairline weight**, "by KAST" small beside it, left, over a portrait photo | 1 (48px pill) | Floating pill-shaped bar | Partner logo marquee; an **interactive "Reserve Calculator"**; membership cards; audience sections | 16.7 |
| W18 | Venice | The hero **is the product**: "Ask anything" (36px serif) in a centred input with try-me chips ("Generate any image", "Surprise Me") | 1 sign-up + 4 chips | Minimal | Pricing, API, privacy | 15.3 |
| W19 | Superform | Large sans, 1 line, left; "9.04%" in green in the subline (measured narrow) | 1 lime pill; on phones a **"Launch App" button pinned to the bottom** | Simple | Stats row, "Built with Coinbase · Aave · Base", 12 feature chapters | 58 at phone width |

### What the set agrees on

- **Hero text:** 72–104px on desktop, two lines, either centred (Plasma, Horizon, PIPO, UltraFinance) or left (Sunrise, RISE, final., Alta, KAST). Serif heroes are light (300–400); sans heroes are 500–700 with tight tracking.
- **Buttons:** one or two. When there are two, the second is frosted or outlined, never a second solid button. Pills of 48–56px. Three only as solid, frosted and a text link (RISE).
- **Header:** transparent over the hero, then frosted glass once you scroll (Sunrise). On phones, the main action is pinned to the bottom of the screen (Superform).
- **Scroll:** mostly normal scrolling with sections that fade or rise in as you reach them. The memorable ones pin one thing (a phone, a screenshot) while a story changes around it (final., RISE). Only final. uses smooth-scroll hijacking.
- **Hover:** small. Colour or border changes on buttons and links; no tilting cards. The motion is on scroll, not on hover.
- **Proof:** a stats row, partner logos or live transactions straight after the hero.
- **Try it:** KAST's calculator and Venice's live input are the only references that let you *do* something on the page. Nobody lets you try the product itself. That gap is ours.

### Type on the reference sites

Measured from the loaded fonts and the computed styles of h1–h3, paragraphs and buttons (17 of 19 sites). Side-by-side trials are in [type.html](type.html).

| Site | Display | Text |
|---|---|---|
| Plasma | Arizona 300, one italic word | Inter |
| Horizon | HW Cigars 400 | Google Sans |
| Alta | Season Mix 400 | Season Sans |
| Venice | Canela 400 | Aeonik, Aeonik Fono |
| Superform | Prata 400 | Lab Grotesque |
| PIPO | GFS Didot / Georgia | Helvetica Neue |
| Sunrise, RISEx, UltraFinance | Geist 500–600 | Geist, Geist Mono (UltraFinance: Inter) |
| final. | Schibsted Grotesk 800 | Schibsted Grotesk |
| KAST | GT Planar (wordmark) | Instrument Sans |
| RISE, Derpetual, cove, Moonberg | Space Grotesk, Satoshi, Plus Jakarta Sans, IBM Plex Sans | the same face |
| Wintermute, HyperFX | Saans + Blender, Novatica + Aeonik | the same faces |

Every consumer-money site in the set pairs a light serif headline with a plain grotesk. The sans-only sites read as trading tools. Geist is the most common text face (three sites). The serifs people liked most (Arizona, Canela, Season Mix, HW Cigars) are commercial, so the trial uses their nearest open-licence equivalents:

| Option | Display + text | Nearest to | Character |
|---|---|---|---|
| A | Newsreader 300 + Geist (was the proposal) | Arizona (Plasma) | Calm, bookish, sturdy at small sizes |
| B | **Fraunces 300 + Geist (chosen)** | Canela (Venice) | High contrast, warm, the most distinctive italic |
| C | Instrument Serif + Instrument Sans | KAST's text face | Condensed, editorial; one weight only |
| D | Source Serif 4 Display 300 + Geist | Season Mix (Alta) | Quietest, most neutral |

Packages (all OFL): A, B and D ship as variable fonts (`@fontsource-variable/newsreader`, `/fraunces`, `/source-serif-4`), so switching is one package. C has no variable Instrument Serif, only static Regular 400 and Italic (`@fontsource/instrument-serif`), so any heavier display weight would be lost.

## Part 2. The plan for usepouch.xyz

### Hero
1. **Text position:** centred on desktop and tablet, left-aligned on phones. Headline about 30% down, over a full-width **sky that shows the US market right now** (dawn pre-market, day open, dusk after hours, night closed), with the market chip above the headline ("US market closed · prices from Fri 4:00 PM").
2. **Size:**
   - **Headline:** Fraunces 300 at its display optical size (opsz 144), 88px on desktop, 64px on tablet, 44px on phones, two lines at most, one phrase in italic ("Spend your stocks *like cash*").
   - **Subline:** Geist 400, 20px, at most two lines, `text-on-sky-secondary`.
3. **Buttons:** two pills, 52px:
   - **"Get Pouch":** solid, on-sky colour with dark text.
   - **"Try it here":** frosted; it scrolls to the simulator.
   - Nothing else in the hero. On phones, "Get Pouch" stays pinned to the bottom of the screen after the hero scrolls away.
4. **Under the hero:** the phone (the real Home screen with its sky cap) rises into view, overlapping the hero's bottom edge.

### Header
Fixed and transparent over the sky; 72% page colour with a 20px blur after 24px of scroll. On phones it hides as you scroll down and returns as you scroll up. Items: How it works · Try it · For business · FAQ, plus "Get Pouch".

### Scroll
Normal scrolling, no hijacking (it breaks keyboard, zoom and screen readers).
- **Reveals:** sections rise 16px and fade in once, over 400ms with `ease-out`, triggered by IntersectionObserver or CSS scroll-driven animations.
- **One pinned chapter, "How it works":** the phone stays pinned while three steps change beside it: choose what to pay with → see the preview and what you keep → Confirmed. The Cascade animation plays between steps 1 and 2 and Land at step 3.
- **Reduced motion:** with `prefers-reduced-motion`, nothing moves; content is simply there.

### Sky cards (the Horizon idea, in Pouch's skies)
Talking points sit in cards.
- **Layout:** a sky at the top, fading into the dark panel, then a big Fraunces word or number and a few quiet rows.
- **Featured row: "Any hour" as four cards,** one per market state:
  - **Pre-market:** live price.
  - **Open:** the live price.
  - **After hours:** you see the gap first.
  - **Weekend:** prices from Friday's close, with consent.

  The card for the current market state is fully lit; the others are dimmed until hovered.
- **On the live page for now:** the last card covers weeknights and weekends together, and says stocks on weeknights, dollars at weekends. Stocks can't be traded on weekends and US market holidays yet (technical §11.6), and the page says only what the app can do.
- **Hover (desktop):** the sky's colour layers drift 8–12px and brighten slightly over 300ms (`ease-standard`), and the card's edge brightens. No tilt or scale.
- **Touch:** the same drift plays once when the card scrolls into view.

### Try it (the simulator)
- **Frame:** a phone on desktop and tablet; a framed component, full width, on phones.
- **Sample data:** the same pouch as the page's other phones (10 AAPL, 20 MSFT, 5 TSLA; $6,500 in all), so no number on the page contradicts another. It is labelled "Simulator · sample money, nothing real moves" and has a Reset button.
- **Paths, with a hint chip outside the frame for each:**
  - Pay Café Mila $24 from a stock;
  - Send to @kofi;
  - Swap TSLA for MSFT.
- **Decision, 30 December 2026:** the third path was "Pay in one stock while they receive another". The wallet can't do that yet, and the simulator shows only what the app can do. It returns when the app has it.
- **Market switch:** outside the frame you can switch the market (Open / After hours / Overnight), and the sky and the after-hours consent change to match. "Weekend" returns when the app can trade then.
- **Screens:** the same ones as the app (§10), so every rule stays true. The preview ends in "You keep", after-hours needs consent, and "Confirmed" only appears at the end. "You keep" and the consent box stay in view while the rest of the screen scrolls.
- **Simulated pieces:** a pretend passkey step and quotes made up locally. It makes no network calls and holds no wallet or funds.

### Sections, in order
1. Hero.
2. Phone rising into view.
3. Any hour (four sky cards).
4. How it works (pinned).
5. Try it (simulator).
6. Quantum-safe: what the claim covers and what it doesn't.
7. Pay links and the business button (for merchants and developers).
8. Trust: non-custodial, prices you can check, what we never do.
9. FAQ.
10. Final call to action on a sky.
11. Footer with "Built on X Layer".

### Link previews (Open Graph images)
- **Size:** 1200×630 (`og:image`, `twitter:card` = `summary_large_image`). Keep everything important in the **central 630×630**, because WhatsApp and iMessage crop to a square.
- **Templates (see [og.html](og.html)):**
  - **Pay link, static:** four sky images made at build time; the request goes in `og:title` ("Café Mila asks $24.00"). This ships on the $0 plan.
  - **Pay link, per request:** Pouch name and amount on the sky. Waits for Workers Paid (plan W3.4) and the owner's W3.0 decision on fields.
  - **Homepage:** headline on a sky, four static files.
  - **Dropped for now:** receipt and Pouch-name previews. Neither has a public page yet; a public receipt link is a product decision first.
- **Privacy:** never a balance, holdings, an address or the request note. Chat apps fetch previews on their own servers. The text stays large enough to read in a chat bubble (48px and up).

## Part 3. Built prototype and build tasks

The prototype is the spec. Open it from `docs/brand`:
- [index.html](index.html) + [web.css](web.css) + [site.js](site.js): the full usepouch.xyz page, at every width, in both themes.
- [og.html](og.html): the four link-preview templates at 1200×630, with the square crop and a chat bubble.
- [type.html](type.html): the type trial behind the Fraunces decision.

What the prototype settles:
- **Hero:** the sky is a cap with a rounded bottom, like the app's. The phone rises out of it on load (900ms, `ease-out`). The live market state comes from the clock in the prototype; the product reads `getMarketState`, which knows holidays.
- **Frames are phones at every width.** Inside a frame, the system's tablet and desktop rules (6rem quick tiles, centred dialogs) are switched off. On phones the simulator drops the bezel and becomes a full-width framed component.
- **Header:** frosted after 24px. On phones it hides on the way down. A sticky "Get Pouch" appears on phones after the hero, never over the simulator or the final call to action.
- **Sky cards:** the current state's card is lit and tagged "Now". The others sit at 62% until hovered. On phones the carousel opens on the "Now" card.
- **How it works:** the pinned phone shows the pay screen with "Pay with" outlined (step 1), then scrolled to "You keep" (step 2), then Paying → Confirmed with Land (step 3).
- **Simulator rules:**
  - amounts in BigInt cents and micro-shares;
  - fee 0.5% rounded up;
  - shares to sell rounded up;
  - after-hours price below the reference by a band;
  - consent never pre-ticked;
  - the quote expires at 30 s and offers "Get a new quote";
  - Confirmed only after the Paying steps;
  - OKLink says "Not in the simulator".

### Tasks for plan.md

Gates are named; there are no dates.

**W1 · Landing page at usepouch.xyz** (gate: Stage 8 shell; 0.2.7 decides whether the app moves to `app.usepouch.xyz`)
- W1.1 Port `docs/brand/web` into the web app as the public `/` route, on the same tokens and components. Self-host Fraunces with italics for the site only. No third-party scripts.
- W1.2 Hero sky and market chip from `getMarketState` (holidays included). Fall back to the clock rule in `site.js` if the API is down.
- W1.3 Header, reveals, sky cards, the pinned "How it works" with real app components in static states, trust, FAQ, final call to action, and a footer with Appearance (Match device / Light / Dark) and Built on X Layer.
- W1.4 Checks:
  - keyboard order and focus rings;
  - reduced motion (nothing moves);
  - no scroll hijacking;
  - no horizontal overflow at 320px;
  - Lighthouse budgets per plan Stage 16.
- W1.5 [Owner] Approve the footer's legal line and the FAQ answers.

**W2 · Try it simulator** (gate: Stage 10 Pay and Send screens; Stage 11 after-hours consent)
- W2.1 The rules are a pure state machine (`components/site/simulation.ts`) that calls the app's own quotes (`lib/sale.ts`, `lib/convert.ts`) and builds the app's own order. The confirm sheet's lines come from that order, as in the app. The screens are drawn with the app's components.
- W2.2 Three task buttons, a market switch (Open / After hours / Overnight for now), Reset, and the label "Simulator · sample money, nothing real moves".
- W2.3 Tests:
  - the simulator makes no fetch, XHR, WebSocket or storage writes;
  - its quotes match `packages/shared` for the same inputs;
  - consent starts unticked;
  - "Confirmed" never shows before the Paying steps finish.
- W2.4 Lazy-load the simulator when `#try` nears the viewport.

**W3 · Link previews** (gates: Stage 12 for `/pay/{id}`; receipts and name pages only if those routes exist in product §5.3)
- W3.1 Meta tags on `/`, `/pay/{id}` and the other shared routes: `og:title`, `og:description`, `og:image` (1200×630), `twitter:card = summary_large_image`.
- W3.2 Request images rendered by a Worker at `/og/pay/{id}.png` from the [og.html](og.html) template (Satori and resvg-wasm, Fraunces and Geist static subsets), cached at the edge, keyed by request ID.
  - **Fields:** the requester's name and avatar initial, the amount, the note, and the market sky at creation.
  - **Never:** a balance or holdings.
- W3.3 Home image: four static PNGs, one per market state, made at build time.
- W3.4 Risk to check first: the Workers free plan caps CPU per request, and Satori with resvg may exceed it. Fallback: four static sky images plus a dynamic `og:title` ("Café Mila asks $24.00"), which every chat app shows under the image.

### Round 2 of the page (owner review)

- **Phone frame:** a front render of the CC BY 4.0 model "iPhone 17 Pro" by Ranguel (Sketchfab), recoloured deep
  blue, with the screen and the model's island cut out; credit in the footer and `assets/CREDITS.md`. Our own
  124 × 36 pt island sits on top, centred over the status bar. The 402 × 874 pt screen is laid out at real size and
  scaled, so the app inside keeps true proportions. Home screens carry the app's floating tab bar, and phones show the
  real status bar and home indicator. The hero is 300 px wide (Superform's hero phones are about 250 px at 1280).
  Apple's own bezels were ruled out: their licence allows them only for mock-ups of software that runs only on Apple
  systems, and rules out website content and modified copies. Pouch also runs on Android.
- **Icons:** inlined from the Phosphor set by `build-icons.mjs` (`icons.js`), because CSS mask icons don't load when
  the page is opened from disk.
- **Hero:** stock cards float on the sky around the headline (a strip under the header below 1200 px). Each shows
  the ticker avatar, "Tracks …", price, day change and a line. **No company logos** (brand §1.6), so the ticker avatar
  stands in. The prices are samples here; W1 must read them from the price API and hide a card whose price is stale.
  The hero phone loops a payment landing in Today: the request is paid, the balance and the AAPL row count down,
  and then a send to @kofi lands.
- **Sky cards:** lift 12 px, tilt toward the pointer and glow in their own sky colour on hover.
- **How it works:** a pinned stage where each step is one card (number, text and its phone side by side). As you
  scroll, the next card rises over the last, and the earlier ones step aside, shrink and dim into a deck. Step 3
  plays Paying, then Confirmed. Reduced motion shows the three cards stacked, without movement.
- **FAQ:** the reference sites agree on the structure (Plasma, KAST and Superform: serif title on the left, a
  hairline list on the right). Ours adds mono numbers, one answer open at a time, a + that turns into ×, and the
  live sky drawn as the rule above the open question. "Is Pouch a bank?" was added as the first question.
