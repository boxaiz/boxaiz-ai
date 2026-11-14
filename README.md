# BOXAIZ AI — ai.boxaiz.com

Arabic (RTL) directory of **free AI tools** and **open-source AI projects on GitHub**, with daily automatic updates.

- Live site: https://ai.boxaiz.com
- Stack: [Astro](https://astro.build) static site. No server code and no database. It's hosted on Hostinger.
- Automation: GitHub Actions (free tier) plus the GitHub REST API. **No paid AI is used.**

## Repository layout

| Path | What |
|---|---|
| `site/src/data/catalog/tools.json` | Verified tools: 7 fully free and 13 freemium. Every fact has a source and a `verifiedAt` date. |
| `site/src/data/catalog/repos.json` | Published GitHub projects. Only `stats`/`language` are updated automatically. |
| `site/src/data/catalog/releases.json` | Release archive, appended daily. |
| `site/src/data/catalog/schema.ts` | Data schema and the free/freemium rules. |
| `site/scripts/` | Update jobs: `refresh-github`, `fetch-releases`, `discover-repos`, `discover-tools`, `watch-pricing`, `build-review`, `check-site`. |
| `site/data/review/` | Review queue: candidates and detected changes. It's also posted to the GitHub issue labelled `review-queue`. |
| `site/data/logs/runs.json` | Run log (last 300 runs). |
| `.github/workflows/update.yml` | Runs daily at 03:15 UTC, with weekly jobs on Mondays. |
| `docs/` | Design system, reports, automation plan. |
| `prototypes/admin/` | Old admin-panel prototype. It's **not built or deployed**. |

## Run locally

```bash
cd site
npm ci
npm run dev       # http://localhost:4321
npm run build && npm run check
npm run update:daily   # uses the free GitHub API (60 req/h without a token)
```

## Deploy

The workflow builds the site and uploads `site/dist` over **FTPS**. It uses an FTP account that Hostinger restricts to `domains/boxaiz.com/public_html/ai`, the folder of `ai.boxaiz.com`.

- That account cannot reach any other site.
- Only changed files are uploaded, and nothing is deleted.
- Secrets live only in GitHub → Settings → Secrets → Actions: `FTP_SERVER`, `FTP_USERNAME`, `FTP_PASSWORD`.

## Editorial rules

See `AGENTS.md`. In short:
- Nothing is invented.
- Every claim has an official source.
- "Fully free" means no paid plan is needed and no credits run out.
- Anything automatic goes to review, except GitHub numbers.

Third-party notices: `THIRD_PARTY_NOTICES.md` (Horizon, MIT).
