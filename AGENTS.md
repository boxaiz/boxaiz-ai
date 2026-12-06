# Instructions for AI coding agents (Codex, Claude Code, …)

This repository is the BOXAIZ AI site (https://ai.boxaiz.com): an Arabic, RTL, static Astro site.

## Hard rules
1. **The design is approved.** Don't change the layout, colours, fonts or section order in `site/src/styles/global.css`, `site/src/layouts/Base.astro`, or the page structure unless you're fixing a real bug.
   - Dark mode is the default. Light mode is optional and stored under the localStorage key `boxaiz-theme`.
   - Spec: `docs/DESIGN-SYSTEM.md`.
2. **Home section order:**
   1. Hero.
   2. Fully free tools.
   3. GitHub projects (same weight as free tools).
   4. Latest discoveries.
   5. Freemium tools.
   6. Releases.
3. **Accuracy beats count.**
   - Never invent tools, numbers, prices, dates or features.
   - Every tool lists its official `sources` and a `verifiedAt` date.
   - Unknown facts are `null` and the site shows «لم نتحقق بعد».
4. **Free vs freemium are strictly separate.**
   - `pricing: "free"` means usable with no payment and no credits that run out.
   - A permanent free plan with limits means `freemium`.
   - One-time trial credits or no free plan means the tool is not listed, unless the owner approves it case by case. It then goes in `freemium` with the one-time credits stated plainly. Approved so far: Packify (2026-12-06).
   - A tool whose status isn't `verified` must not appear in either list.
   - `npm run check` enforces this.
5. **Automation may only:**
   - update `repos.json → stats/language`,
   - append to `releases.json`,
   - demote a tool to `needs-verification`.
   It must never publish a new tool or repo, or promote a tool. Those go to `site/data/review/` for a human.
6. **No paid APIs and no secrets in the repo.**
   - The only token is the built-in `GITHUB_TOKEN` in Actions.
   - AI summarisation (Horizon) stays disabled until the owner approves a paid API and its budget.
7. **Never touch anything outside this repo.** That covers the main site boxaiz.com and its hosting files.
8. All user-facing text is Arabic. English product names are wrapped in `class="latin"` or `class="mono"` so they display correctly in RTL text.

## Common tasks
- **Add a tool:** verify its official pricing page, add it to `tools.json` with sources, then run `npm run build && npm run check`.
- **Add a repo:** add it to `repos.json` with `stats: null`, then run `node scripts/refresh-github.mjs` to fill in its numbers.
- **Reject a candidate:** add it to `site/data/review/rejected.json`.
