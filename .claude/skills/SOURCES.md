# Installed design skills: sources

Each skill was copied as-is after reading every file. They are plain Markdown, with no scripts, hooks or network calls.
Installed 2026-12-11.

| Skill | Source | Commit | License |
|---|---|---|---|
| frontend-design | github.com/anthropics/skills | c82f95b | Apache-2.0 (LICENSE.txt) |
| emil-design-eng, review-animations, improve-animations, choreograph | github.com/emilkowalski/skills | 8191efe | MIT (LICENSE) |
| better-colors, better-typography, better-interface, better-accessibility, better-layout, better-writing, better-ui, better-motion | github.com/jakubkrehel/skills | db4bc36 | MIT (LICENSE) |
| problem-framing, assumption-mapping, solution-scoping, ux-specification, heuristic-evaluation | github.com/abhsin/designskills | 8bcf065 | MIT (LICENSE.md) |
| microinteractions | github.com/wondelai/skills (plugins/ux-design) | 436074a | MIT (LICENSE) |
| copywriting, copy-editing | github.com/coreyhaines31/marketingskills | 47035bb | MIT (LICENSE) |

The problem-framing and microinteractions rows were added 2026-12-11 (second batch), and the copywriting row 2027-01-02 (third batch), also copied as-is with every file read first. The third batch leaves out each skill's `evals/` folder, which only tests the skill.

Not installed: Jakub's `afk` and `upskill` (they run unattended or read past sessions), and his `scripts/lint.mjs`, which only lints his own repo.
Second batch, not installed: abhsin's `user-modeling`, `prd-generation` and `prompt-export`; wondelai's `ux-heuristics`, `hooked-ux` and `improve-retention`; ehmo's platform-design-skills. Reasons are in `docs/design-toolkit.md` §2.2.

**Pouch overrides for the second batch.** These win over what the skill files say:
- The abhsin skills auto-save to `design/0N-*.md` at the project root. That's fine. Strip any time estimates or timeboxes from their output.
- `ux-specification`: work mobile-first (390px, thumb reach, no hover actions). Every states table also covers pending, quote expired, insufficient funds, market closed and offline. Components list focus and pressed states. Enter never confirms a destructive action.
- `assumption-mapping`: add a regulatory/compliance category. No fake-door tests for money features.
- `solution-scoping`: ignore "2FA (defer until security is proven concern)".
- `microinteractions`: `better-motion` owns durations and easing. No added pause before a payment success, no "signature moment" on Pay, and no progressive reduction (labels never shrink to icons) on controls that move money.
- `heuristic-evaluation`: call by name when a Nielsen-scored report is wanted; `design:design-critique` stays the default critique.

Third batch, not installed: content-designer's `ux-writing-skill` (repeats `better-writing`, and ships a build script and a video), Anthropic's `ux-copy` (thinner than `better-writing`), and rampstackco's `claude-skills`, hardikpandya's `stop-slop` and blader's `humanizer` (the same ground as `copywriting/references/ai-tells.md`).

**Pouch overrides for the third batch.** `docs/brand.md` §1.5 to §1.7 wins over both skills:
- No trials, guarantees, urgency, scarcity, fear of missing out, testimonials or customer counts. Skip those patterns and the "Heightened Emotion" pass.
- Never make up a number, a quote or a result. Every fact comes from `docs/product.md` or `docs/technical.md` and is true of what works today.
- "Business", never "shop". No words about gains, profit or investing. No "first" or "best".
- Short, plain sentences come before persuasion. When a line can go, it goes.
