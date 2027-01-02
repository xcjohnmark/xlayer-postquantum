# Pouch: Design Toolkit

> **Version:** 0.2 · 11 December 2026 (adds §0 coverage map and the second skill batch)
> **What this is:** everything Claude uses to design Pouch: the workflow, the skills, the tools and the resource library, with what to avoid. Researched across skills.sh, designskill.site, GitHub, Anthropic's guidance, practitioner blogs and newsletters, and design galleries.
> **Companion docs:** [[brand]] (the decisions) · [[product]] · [[technical]]
> **Research limits:** Reddit and X threads couldn't be fetched directly; findings from them come second-hand through blogs and analyses. GitHub stars and dates were checked on 10 Dec 2026, but several community repos show 120k–160k stars with little issue activity, so stars are not treated as proof of quality.

---

## 0. Coverage: everything a full design team does

Checked 11 Dec 2026 against the disciplines of a standard product design team at a fintech. **Covered** = a vetted skill or tool does this well. **Ours to write** = nothing good exists, so it goes into the `pouch-design` project skill.

| # | Discipline | What the team does | What Claude uses | Status |
|---|---|---|---|---|
| 1 | Product strategy | Problem, jobs-to-be-done, risky assumptions, MVP scope | `problem-framing`, `assumption-mapping`, `solution-scoping` · `docs/product.md` | Covered (added 11 Dec) |
| 2 | User research | Interview guides, usability test plans, synthesis | `design:user-research`, `design:research-synthesis` | Covered |
| 3 | Information architecture & flows | Navigation model, flows with error paths, screen inventory, states | `ux-specification` · inline diagrams · `figma-generate-diagram` (FigJam) | Covered (added 11 Dec) |
| 4 | Interaction design | Triggers, rules, feedback, loops; gestures; transitions | `microinteractions` (structure) · `emil-design-eng`, `better-motion`, `choreograph` (craft) · `vercel-react-view-transitions` | Covered (added 11 Dec) |
| 5 | Mobile platform conventions | Making a PWA feel native on iPhone and Android | `better-layout` (safe areas, `100dvh`) + §2.5 rules | **Ours to write**: the iOS/Android skills out there are native-code and out of date |
| 6 | Visual & UI design | Layout, type, color, surfaces, icons | `frontend-design`, `better-ui`, `better-layout`, `better-typography`, `better-colors` | Covered |
| 7 | Brand identity | Logo, wordmark, app icons, brand boards | §1.1 workflow · SVG by hand · headless Chrome PNG export | Covered (logo done) |
| 8 | Illustration, imagery & 3D | Spot illustrations, hero art, textures | Figma `generate_vector_illustration`, `generate_image`, `figma-shaders`, `figma-3d-transforms` · Paper Shaders | Covered |
| 9 | Product motion | What moves, how long, in what order | Emil's four skills + `better-motion` | Covered |
| 10 | Brand motion & video | Launch film, demo video, social clips | `hyperframes` family, `media-use` | Covered |
| 11 | Design system & components | Tokens, components, variants, states, docs | `design:design-system`, `figma-generate-library`, `figma-code-connect`, `vercel-composition-patterns` · shadcn at build | Covered |
| 12 | Content design | Labels, errors, empty states, voice, website words | `better-writing`, `copywriting`, `copy-editing`, `design:ux-copy`, `writing-guidelines` | Covered |
| 13 | Accessibility | WCAG 2.2 AA, focus, screen readers, motion | `better-accessibility`, `design:accessibility-review`, `web-design-guidelines` | Covered |
| 14 | Data visualization | Price and portfolio charts | `dataviz` · shadcn Charts / visx | Covered |
| 15 | Prototyping | Clickable flows to test ideas | Real code in the built-in browser at 390/1440px · `figma-add-prototyping` | Covered |
| 16 | Usability evaluation & critique | Heuristic reviews with severity, critiques | `design:design-critique` (default), `heuristic-evaluation` (Nielsen-scored), `better-interface` · fresh critic subagent | Covered (added 11 Dec) |
| 17 | Handoff & design QA | Specs, redlines, visual regression | `design:design-handoff`, `review-animations` · Playwright + axe at build | Covered |
| 18 | Pitch & launch assets | Deck, social cards, one-pagers | `pptx`, `figma-use-slides`, `next/og`, `hyperframes` | Covered |
| 19 | Fintech & money UX | Money formatting, transaction states, trust, "you keep" | Nothing exists anywhere | **Ours to write** (§2.5) |
| 20 | Design ops | Decisions, versions, sources | `brand.md` decision log · one board per round · `SOURCES.md` | Covered |

**What a human team still does better** (honest limits):
- **Real people.** I can plan tests and synthesize notes, but someone has to put the app in front of real users.
- **Real devices.** The built-in browser emulates phone sizes. It isn't iPhone Safari: no haptics, no real install prompt, no real keyboard.
- **Hand-finished vectors.** The wordmark's final letter tuning may still go faster with a human pass in Figma.
- **Paid libraries.** Mobbin and Refero need your account.

---

## 1. The workflow (how great AI-made design actually happens)

The research agrees on one thing: good results come from **process**, not one clever prompt. This is the loop we'll use for every design decision and every screen.

| # | Step | What we do | Why (source) |
|---|---|---|---|
| 1 | **Context as files** | Decisions live in `docs/brand.md`. Once tokens are decided they're compiled into a `DESIGN.md` (open spec) that `CLAUDE.md` imports, written as checkable rules ("one accent", "no raw hex"), not vibes. | Token-first workflows are the most-repeated fix for drift ([PostHog](https://newsletter.posthog.com/p/an-engineers-guide-to-vibe-design), [DESIGN.md spec](https://github.com/google-labs-code/design.md)) |
| 2 | **References, not adjectives** | Point at specific references and name the trait to copy ("L16's soft cut pieces", "Plasma's Spendable balance"), never "make it like X". | [Anthropic: Claude Design's designer](https://claude.com/blog/how-the-product-designer-who-built-claude-design-uses-it-to-explore-ideas-before-building-them) |
| 3 | **Ban the defaults by name** | Keep a Pouch-specific "never" list (§5) and also ban the *second-tier* defaults Claude swaps to when the first are banned. | [Anthropic cookbook](https://platform.claude.com/cookbook/coding-prompting-for-frontend-aesthetics), [Krebs: design slop](https://adriankrebs.ch/blog/design-slop/) |
| 4 | **Many variants, then pick and remix** | For each big decision (logo, palette, type, key screens), make 6–10 directions in parallel, each tied to a different reference, show them side by side on one page, then combine the best parts. | Practitioners expect 1–2 good ones out of ~10 ([Parrott](https://claude.com/blog/how-the-product-designer-who-built-claude-design-uses-it-to-explore-ideas-before-building-them), [Chimala on Lenny's](https://www.lennysnewsletter.com/p/how-to-turn-your-ai-into-a-world)) |
| 5 | **Claude looks at its own output** | Build → screenshot in the built-in browser at phone (390px) and desktop (1440px) → compare to the reference → fix. Usually 2–3 passes. | [Claude Code best practices](https://code.claude.com/docs/en/best-practices), Notion's workflow ([How I AI](https://www.lennysnewsletter.com/p/this-week-on-how-i-ai-how-notions)) |
| 6 | **A separate critic** | A fresh subagent that sees only screenshots and the references scores the work out of 10 against the references (not "is it pretty") and lists fixes. | [Chimala](https://www.lennysnewsletter.com/p/how-to-turn-your-ai-into-a-world), [OneRedOak design-review](https://github.com/OneRedOak/claude-code-workflows/tree/main/design-review) |
| 7 | **Subtraction pass** | Before calling anything done: remove one element, any glow, gradient or label that isn't earning its place. | [Anthropic frontend-design skill](https://github.com/anthropics/skills/tree/main/skills/frontend-design), Krebs |
| 8 | **Enforce tokens in code** | Lint against raw hex and off-scale spacing; CLAUDE.md alone gets ignored. | [Adobe token guardrails](https://experienceleaguecommunities.adobe.com/ai-recipe-library-224/design-token-guardrails-for-eds-enforced-while-claude-code-writes-your-css-253632) |
| 9 | **Small slices, fresh sessions** | One screen or decision at a time. Quality drops in long contexts. | [PostHog](https://newsletter.posthog.com/p/an-engineers-guide-to-vibe-design), [Android Authority logo case](https://www.androidauthority.com/using-claude-logo-design-disaster-3717711/) |
| 10 | **Exact last-mile edits** | Final spacing and alignment fixes are made directly in code, not re-prompted. | Parrott |

### 1.1 Logo workflow (where AI design most often fails)

What works, per the research: **simple geometric marks written as SVG code**, many concepts, then precise tuning. What fails: organic curves, "thicken this font but keep its character", and long sessions.

1. Write 3–4 concept *ideas* in words first (what the mark means), tied to §2 references.
2. Draw 8–12 marks as hand-written SVG on a construction grid (geometry, not freehand curves). Our brief already favors this: a heavy, one-color, few-piece monogram.
3. Show them on a comparison page: at 16px, 32px, 64px and 256px, white on black, black on white and black on lime.
4. Pick 2–3 → build a **tuning playground** (sliders for stroke weight, gap width, corner radius, proportions) so you choose by eye and Claude reads back the exact values.
5. Final pass: optimize with SVGO, check pixel-snapping at favicon size, export the full set (§4.8).
6. Honest limit: if a direction needs organic curves or a custom-drawn wordmark, a human vector pass in Figma or Illustrator may still be the fastest finish.

---

## 2. Skills

### 2.1 Already available in this session (no install needed)

| Skill | Use on Pouch |
|---|---|
| `design:design-critique` | Structured critique of screens |
| `design:accessibility-review` | WCAG AA audit |
| `design:design-system` | Documenting tokens and components |
| `design:design-handoff` | Dev specs from designs |
| `design:ux-copy` | Error messages, CTAs, empty states |
| `web-design-guidelines` (Vercel) | Audit UI code against 100+ interface rules |
| `vercel-composition-patterns`, `vercel-react-best-practices`, `vercel-react-view-transitions` | Component architecture, performance, page transitions |
| `design:user-research`, `design:research-synthesis` | Interview guides, usability test plans, turning notes into findings |
| `artifact-design`, `dataviz` | Shareable design boards and charts |
| `hyperframes` family + `media-use` | The demo video, launch film and social clips later |
| `anthropic-skills:pptx`, `pdf` | Pitch deck, one-pagers |
| Figma connector + Figma's own skills | **Signed in** (checked 11 Dec 2026). Skills: `figma-use`, `figma-generate-library` (tokens and components as a Figma library), `figma-generate-design` (screens into Figma), `figma-design-to-code`, `figma-code-connect`, `figma-add-prototyping`, `figma-use-motion`, `figma-generate-diagram` (flows in FigJam), `figma-spec`, `figma-use-slides`, `figma-shaders`, `figma-3d-transforms`. Tools also include image and vector-illustration generation. Limits in §3. |
| `brand-identity-builder` | Not useful here: written for small businesses and routes logo work through ChatGPT prompts. Our §1.1 workflow replaces it. |

### 2.2 Installed: clean, instructions only

**Status: Installed 11 Dec 2026** in `.claude/skills/` (project scope). Every file was read before copying. All of them are plain Markdown, with no scripts, hooks, telemetry or network calls. Each skill folder carries its license, and `.claude/skills/SOURCES.md` records each source commit. They load in **new** sessions, not this one.

| Skill | Source | What it adds | How it runs |
|---|---|---|---|
| **frontend-design** | [anthropics/skills](https://github.com/anthropics/skills/tree/main/skills/frontend-design) @ c82f95b, Apache-2.0 | Grounds design in the subject. Writes a token plan, then checks it against the brief before building. Names the 5 common AI-design defaults to avoid. Critiques from screenshots, then removes one element | Automatic |
| **emil-design-eng** | [emilkowalski/skills](https://github.com/emilkowalski/skills) @ 8191efe, MIT | Motion and detail craft: when to animate, which curve and how long, press feedback, popover origin, springs, gestures | Automatic |
| **review-animations** | same | A strict motion review that ends in Block or Approve | **Typed only:** `/review-animations` |
| **improve-animations** | same | A read-only motion audit of the codebase, plus plans that a cheaper model can carry out | Automatic |
| **choreograph** | same | Ordering groups of animations (stagger, crossfade, one entrance per container). Added because the three Emil skills above link to it | Automatic |
| **better-colors** | [jakubkrehel/skills](https://github.com/jakubkrehel/skills) @ db4bc36, MIT | OKLCH ramps, primitive and semantic token names, measured contrast (WCAG 2 + APCA), P3 gamut, and gain/loss colors per locale | Automatic |
| **better-typography** | same | Type scale, line height and tracking by role, tabular numbers on money, 16px inputs on iOS, text wrapping | Automatic |
| **better-interface** | same | A ranked review across all seven domains, with `file:line` evidence. Runs the skills below in order | Automatic |
| **better-accessibility** | same | WCAG 2.2 AA: focus, keyboard, ARIA, forms, live regions, 24px minimum targets, reduced motion, zoom | Automatic |
| **better-layout** | same | Grouping by space, shared edges, one primary action, safe areas, `100dvh`, layouts that survive 320px and translation | Automatic |
| **better-writing** | same | UX copy: verb-first buttons, errors that say how to fix, undo over confirm, empty states, `Intl` formatting for money and dates | Automatic |
| **better-ui** | same | Concentric radii, layered shadow rings, icon stroke matched to text weight, hover only on hover-capable devices | Automatic |
| **better-motion** | same | What should animate, exact values, enter/exit, icon swaps, `layoutId`, measured height, drag snapping | Automatic |

The five domain skills were added 11 Dec 2026 so that `better-interface` covers every domain. Every cross-reference between the `better-*` skills now resolves.

**Motion values conflict between two sources.** Emil's skills and `better-motion` disagree on a few exact values:

| Value | Emil | better-motion |
|---|---|---|
| Press scale | `0.97` | `0.96` |
| Spring bounce | `0.1`–`0.3` allowed | Always `0` |
| Dropdown duration | 150–250ms | 250ms |
| Modal duration | 200–500ms | 350–450ms |

Both skills follow the project's own convention when one exists. Pouch's motion tokens are set (brand.md §6.5: beats of 120 ms, press to 96%), and they settle every conflict. Where they say nothing: `better-motion` for exact values, and Emil for deciding *whether* something animates and for choreography.

**Not copied:** Jakub's `afk` and `upskill` (they run unattended work and read past sessions), his `scripts/lint.mjs` (a linter for his own repo; no skill calls it), and the `agents/openai.yaml` files (Codex metadata).

#### Second batch: product process and interaction design (installed 11 Dec 2026)

Every file was read in full by three parallel readers, and I spot-checked their claims against the files. The skills are Markdown only, with no scripts, hooks, URLs to fetch or hidden text. They loaded live in this session. Pouch-specific overrides are recorded in `.claude/skills/SOURCES.md`.

| Skill | Source | What it adds | Watch out for |
|---|---|---|---|
| **problem-framing** | [abhsin/designskills](https://github.com/abhsin/designskills) @ 8bcf065, MIT | Interviews you one question at a time, then writes the problem, the target user, jobs-to-be-done, trigger moments and success criteria to `design/01-problem-framing.md` | Examples are generic (recipe app) |
| **assumption-mapping** | same | 5–10 risky assumptions scored by impact × uncertainty, with how to test each → `design/03-…` | No regulatory category (we add one); no fake-door tests on money features |
| **solution-scoping** | same | Feature inventory, must / should / won't, MVP line, explicit cuts → `design/04-…` | Ignore its "defer 2FA" example |
| **ux-specification** | same | Navigation tree, flows with error paths, per-screen layouts, a states table → `design/06-…` | Desktop-first by default: we run it mobile-first and add money states |
| **heuristic-evaluation** | same | Nielsen's 10, Shneiderman's 8 or a cognitive walkthrough, with 0–4 severity and a fix list → `design/08-…` | Triggers on "review this design", like `design:design-critique`; called by name |
| **microinteractions** | [wondelai/skills](https://github.com/wondelai/skills) @ 436074a, MIT | Trigger → rules → feedback → loops for each small interaction; state maps; edge cases (double tap, offline, session expiry); hold-to-confirm and slide-to-confirm rules; "never show success before the server confirms" | `better-motion` owns durations; no artificial pause before payment success; no shrinking labels on money controls |

The abhsin skills write their outputs to `design/` at the project root without asking first. That's fine for us. They also put time estimates in their outputs, and we strip those.

**Looked at, not installed:**

| Skill | Why not |
|---|---|
| abhsin `user-modeling`, `prd-generation`, `prompt-export` | Personas add little over problem-framing; the PRD template assumes a native app; prompt-export duplicates Claude Code's own planning and leaves error states to the end |
| wondelai `ux-heuristics` | Teaches the outdated "7±2" rule, gives "Something went wrong. Please try again." as a *good* error, and has a WCAG 2.1 checklist with errors. `heuristic-evaluation` + `better-accessibility` cover it better |
| wondelai `hooked-ux`, `improve-retention` | Habit-forming engagement design. Wrong for a money app |
| [ehmo/platform-design-skills](https://github.com/ehmo/platform-design-skills) (iOS, Android) | Safe, but written for SwiftUI and Compose, and older than iOS 26 Liquid Glass and Material 3 Expressive. Some rules would mislead a PWA (iOS haptics, SF Pro on the web, "must offer Sign in with Apple"). Its ~15 rules that transfer to the web are rewritten correctly in §2.5 |

#### Third batch: website words (installed 2 Jan 2027)

Every file was read before copying: plain Markdown, no scripts, hooks or network calls. Pouch's overrides are in `.claude/skills/SOURCES.md`.

| Skill | Source | What it adds | Watch out for |
|---|---|---|---|
| **copywriting** | [coreyhaines31/marketingskills](https://github.com/coreyhaines31/marketingskills) @ 47035bb, MIT | Page structure, headlines, calls to action, and `references/ai-tells.md`: the words and shapes that make text read as machine-made | Suggests trials, guarantees, urgency and customer counts. None of them fit Pouch |
| **copy-editing** | same | Goes over finished text one concern at a time: clarity, voice, so-what, proof, specifics, then plain-English swaps | Skip its "Heightened Emotion" pass |

**Looked at, not installed:** [content-designer/ux-writing-skill](https://github.com/content-designer/ux-writing-skill) (repeats `better-writing`; ships a build script and a video) · Anthropic's [`ux-copy`](https://github.com/anthropics/knowledge-work-plugins) (thinner than `better-writing`) · [rampstackco/claude-skills](https://github.com/rampstackco/claude-skills), [hardikpandya/stop-slop](https://github.com/hardikpandya/stop-slop) and `humanizer` (the same ground as `ai-tells.md`).

### 2.3 Install later, at build time

| Skill / MCP | Source | Why later | Notes |
|---|---|---|---|
| **shadcn** skill + MCP | [shadcn-ui/ui](https://ui.shadcn.com/docs/skills) (130.4k★) | Only useful once the Next.js app exists | Runs the shadcn CLI. Audits: Pass / Fail / Warn (expected for a CLI wrapper) |
| **GSAP skills** | [greensock/gsap-skills](https://github.com/greensock/gsap-skills) | Marketing site motion only | Official |
| **Playwright** (as a test dependency, not MCP) | microsoft/playwright | Visual regression + axe accessibility tests in CI | The built-in browser already covers the screenshot loop, so no Playwright MCP needed |

### 2.4 Useful ideas, but not installing (and why)

| Skill | What's good | Why not install |
|---|---|---|
| **Impeccable** ([pbakaus](https://github.com/pbakaus/impeccable), 124.6k★) | Best command set (critique, audit, polish, typeset, colorize), "Persuade vs Operate" modes, 62-rule slop detector | Downloads and runs a binary, telemetry on by default, its hooks run even when model commands are denied. Audits: Pass / Warn / Warn. We'll borrow its ideas (modes, craft floor) in our own rules instead. |
| **taste-skill** ([Leonxlnx](https://github.com/Leonxlnx/taste-skill), 128.0k★) | Layout-variance dials, strong anti-slop bans | Installs a Stop hook running a script, fetches fonts and photos over the network; `design-taste-frontend` fails the Gen audit |
| **ui-ux-pro-max** ([nextlevelbuilder](https://github.com/nextlevelbuilder/ui-ux-pro-max-skill), 162.2k★) | Huge database: 161 palettes, 57 font pairings, 99 UX rules | Python search scripts, global installer, generic "kitchen sink" output that pulls toward averages, which is the opposite of what we want |
| **Design Skill** ([designskill.site](https://designskill.site) / sumitttt4/Glyph-Skill, 19★) | Clean ideas: design contract, anti-slop gate, 320px + contrast verification | Very low adoption, not audited on skills.sh, paired with its own component kit. Its ideas are covered by frontend-design + our own rules. |
| **Logo skills** (rknall SVG Logo Designer 99★, kaankiziltug, neonwatty…) | SVG logo generation | Low adoption, unverified. The logo workflow in §1.1 is stronger. |
| **brandkit** (Leonxlnx) | Brand board images | Needs an image-generation API |
| **Google Stitch skills** | DESIGN.md tooling | Needs a Stitch account or API key. We use the open DESIGN.md *format* without it. |
| **"superpowers" skills** from `101-skills`, `magentosh`, `qu-skills`, `skills-shell`, `bankai-skills`… | n/a | Near-identical copies under many owners with suspiciously high install counts. Avoid. |

### 2.5 Gaps no skill covers (we'll write our own)

- **Money UI rules:** tabular figures, currency and local currency, signs and colors for gain/loss, "you keep" lines, share decimals, market states, transaction states (Pending/Paid/Failed). Nothing on skills.sh or GitHub covers this.
- **PWA specifics:** safe-area insets, install prompt, standalone mode, offline states.
- **Native feel on iPhone and Android (seed rules for `pouch-design`).** These are adapted from Apple's HIG and Material 3, corrected for the web:
  - Touch targets at least 44×44px (iOS) / 48×48px (Android). That's stricter than WCAG's 24px, and we use it on every tappable thing.
  - Bottom tab bar, 3–5 tabs, always labelled, filled icon when selected. It stays put on deeper screens, and each tab keeps its scroll position.
  - Never take over the left-edge swipe (swipe-back works in home-screen web apps) or the bottom home-indicator area. Browser history is "back".
  - Sheets: always dismissible, a visible grab handle, scrollable inside, never a sheet on top of a sheet.
  - Alerts only for real decisions, at most 2–3 buttons. Reversible actions get a snackbar with Undo instead of a confirm dialog.
  - Ask for permissions (notifications) at the moment they're needed, explain why first, and keep working if the answer is no.
  - Skeletons over blocking spinners. Primary action within thumb reach.
  - Follow the system light/dark setting.
  - Use `system-ui` or our own fonts and icons. SF Pro and SF Symbols can't ship on the web.
  - Vibration works only on Android Chrome (`navigator.vibrate`). iPhone Safari has none, so feedback must never depend on it.
  - Respect text scaling: `rem` sizes and layouts that survive 200% zoom.
  - Follow iOS 26 and Material 3 Expressive where older advice disagrees.

Plan: once tokens are decided, write a project skill (`.claude/skills/pouch-design/`) that bundles DESIGN.md, the money UI rules and the "never" list, so every future session builds in Pouch's style.

---

## 3. MCP servers and tools

| Tool | Status | Use |
|---|---|---|
| **Built-in browser** | Available now | Screenshot loop at phone and desktop sizes, reading reference sites |
| **Figma MCP** | **Signed in.** Your seats are on Starter teams | Figma's [rate-limit page](https://developers.figma.com/docs/figma-mcp-server/rate-limits-access/) (read 11 Dec 2026): on Starter, tools that *read* from Figma get **up to 20 calls a month**; tools that *write* into Figma are exempt (it names `generate_figma_design`, `create_new_file`, `add_code_connect_map`, `whoami`). Professional with a Full or Dev seat: 200 a day, 10 a minute. **How we use it:** code stays the source of truth; Figma is where finished screens and the token library get pushed for you to review, comment on or hand off. Read calls are saved for when you edit something in Figma and want it pulled back. Upgrading only matters if you plan to design in Figma yourself a lot. |
| **Headless Chrome** (installed) | Available | Exports SVG → PNG at exact sizes locally, no downloads (used for the app-icon set) |
| **shadcn MCP** | At build time | Install components from registries |
| **Chrome DevTools MCP** | Not needed | Built-in browser covers it. Usage stats and CrUX lookups are on by default. |
| **Playwright MCP** | Not needed | Its own README says it's "not a security boundary" |
| **21st.dev MCP** | Not recommended | Sends prompts to 21st.dev, paid generation |

---

## 4. Resource library

Licenses were checked on 10 Dec 2026 where marked; the rest is noted as unverified.

### 4.1 Fonts (decided in the Typography phase; these are candidates)

| Font | Role | License | Note |
|---|---|---|---|
| Inter (v4, Display) | UI | OFL | Has `tnum`. **But it's the #1 "AI default"**: use only if chosen deliberately |
| **Instrument Sans** | Headlines, large amounts | OFL | **Pouch's display face** (brand.md §5). No ₦ ₵ ₫ ₹ ₱ ₺, so Inter stands behind it |
| **Inter** | Everything else | OFL | **Pouch's text face.** Has every sign Instrument Sans lacks |
| Geist Sans / Mono / Serif | UI / numbers / display | OFL | Load via the `geist` npm package for full features. Also a known Claude fallback default |
| Satoshi, General Sans, Switzer, Cabinet Grotesk | UI / display | ITF Free Font License (Fontshare) | Commercial use OK, **no public redistribution** of files; host via `next/font/local` |
| Mona Sans / Hubot Sans | UI / display | OFL | Variable width axis, strong for wordmarks |
| Fraunces | Marketing serif | OFL | Warm "soft" axis; fits *Warm* |
| Newsreader | Marketing serif | OFL | Calm, has tabular figures |
| Instrument Serif | Marketing serif | OFL | Editorial, **but a known AI default** now |

**Rule:** money is always set in a font with verified `tnum` (`font-variant-numeric: tabular-nums`). Check in the browser before committing.

### 4.2 Icons

| Set | Style | License |
|---|---|---|
| **Phosphor** (recommended) | 6 weights: Regular in UI, Bold/Fill echo the heavy monogram | MIT |
| Lucide | 2px outline, shadcn default | ISC |
| Tabler | ~6,000, largest | MIT |
| Hugeicons (free) | Soft rounded | MIT (free set) |

### 4.3 Components

- **shadcn/ui** (Base UI is now the default primitive layer; Radix still supported), MIT. We own the code, so we theme it deeply rather than ship its default look.
- **motion-primitives** (MIT): calm, subtle motion components.
- Magic UI (MIT free set), Animate UI (beta), Aceternity (paid tiers, flashy; marketing only, if at all).
- **tweakcn**: preview a palette on real shadcn components before coding.

### 4.4 Motion

- **Motion** (formerly Framer Motion), MIT core: app motion.
- **NumberFlow** (`@number-flow/react`), MIT: digit-by-digit money animation with currency and locale formatting and tabular digits. Ideal for balances and the quote refresh.
- **GSAP**: free but not open source (Webflow license); marketing site only.
- Lottie (MIT players), Rive (free exports show a splash).

### 4.5 Gradients, grain, backgrounds

**Not used in Pouch** since version 2 (brand.md §4). Kept for reference.

- **Paper Shaders** (`@paper-design/shaders-react`), Apache-2.0: `GrainGradient` and `MeshGradient` with grain; speed 0 renders a still image. Closest match to the logo-reference skies. Version 0.0.x, so **pin the exact version**.
- **SVG `feTurbulence` grain over a CSS `linear-gradient(in oklch, …)`**: zero dependencies; the fallback for the app.
- fffuel.co (gggrain, nnnoise): free generators for grainy SVG gradients.

### 4.6 Charts

- **shadcn Charts (Recharts 3)**, MIT: shares our tokens, good single-line charts.
- visx (MIT) for a bespoke sparkline. TradingView Lightweight Charts requires attribution and looks "trading app", so we avoid it.

### 4.7 Color

- **oklch.com** for picking; **Radix Colors**-style 12-step scales; **Adobe Leonardo** (`@adobe/leonardo-contrast-colors`, Apache-2.0) to generate scales from target contrast ratios in code; **APCA** + WebAIM checkers.

### 4.8 Logo, SVG and app icons

- **SVGO** to optimize; **svg-path-editor** and **SVGOMG** for inspection; **vtracer** (MIT) only if tracing a sketch.
- **Next.js built-ins**: `app/icon.tsx`, `apple-icon.tsx`, `manifest.ts`, and `next/og` for social cards. No external generator; RealFaviconGenerator only to cross-check.

### 4.9 Inspiration libraries

| Source | Best for | Price |
|---|---|---|
| [profiles.gallery/logos](https://profiles.gallery/logos) | 614 startup logo lockups, filterable by Fintech (49) and Crypto (117) | Free |
| Mobbin | Real fintech mobile flows | Freemium (~$10/mo Pro) |
| Refero | Web and app UI; Pro has an MCP | Freemium |
| Godly, Land-book, Lapa Ninja, SaaS Landing Page | Landing pages | Free |
| [VoltAgent/awesome-design-md](https://github.com/VoltAgent/awesome-design-md), [awesome-claude-design](https://github.com/rohitg00/awesome-claude-design) | DESIGN.md examples, design skills index | Free |

### 4.10 Design QA

- Playwright `toHaveScreenshot()` (visual regression) + **@axe-core/playwright** (accessibility) + Lighthouse. Free, local and CI.
- Argos (free tier) for reviewing screenshots on PRs later. Avoid Lost Pixel (shut down April 2026).

---

## 5. Pouch "never" list (anti-slop, draft)

To be finalized with the tokens. These are the AI tells the research lists most, plus Pouch's own rules.

- No purple-to-blue gradients, no gradient text, no glassmorphism as decoration, no colored glows.
- No default font stack chosen by habit (Inter, Roboto, Arial, and the second tier: Space Grotesk, Instrument Serif, Geist) unless picked deliberately in §5 of brand.md.
- No centered-hero-plus-three-icon-cards landing layout. No tracked all-caps eyebrow over every heading. No "→" on every button.
- No emoji as icons. No invented icon names. One icon set only.
- No raw hex in components; tokens only. One accent color.
- No grey-on-grey body text below AA contrast. No permanent dark mode by default (we're light-first in the app).
- No company logos for stocks (spec §10.4).
- No crypto words in the UI: tokens, gas, slippage, hex addresses (spec §1.6).
- No made-up testimonials, stats or reviews.
- No animation on actions people repeat all day (Pay, keypad), no ease-in, nothing over 300ms in the app.

---

## 6. Reading list (the 10 best sources)

1. [Anthropic cookbook: Prompting for frontend aesthetics](https://platform.claude.com/cookbook/coding-prompting-for-frontend-aesthetics)
2. [Anthropic: Improving frontend design through Skills](https://claude.com/blog/improving-frontend-design-through-skills)
3. [Adrian Krebs: Scoring Show HN for AI design patterns](https://adriankrebs.ch/blog/design-slop/)
4. [Emil Kowalski: Agents with taste](https://emilkowal.ski/ui/agents-with-taste)
5. [Nate Parrott on Claude Design](https://claude.com/blog/how-the-product-designer-who-built-claude-design-uses-it-to-explore-ideas-before-building-them)
6. [Anshu Chimala on Lenny's: the critic loop and seeds](https://www.lennysnewsletter.com/p/how-to-turn-your-ai-into-a-world)
7. [PostHog: An engineer's guide to vibe design](https://newsletter.posthog.com/p/an-engineers-guide-to-vibe-design)
8. [OneRedOak design-review workflow](https://github.com/OneRedOak/claude-code-workflows)
9. [Impeccable](https://github.com/pbakaus/impeccable) (ideas, not install)
10. [Figma MCP guide](https://github.com/figma/mcp-server-guide)
