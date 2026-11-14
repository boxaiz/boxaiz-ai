#!/usr/bin/env node
/**
 * Daily: refresh public GitHub numbers for every published repo.
 * Writes only `stats` and `language` in src/data/catalog/repos.json.
 * Renames, archiving and licence changes are NOT applied; they go to
 * data/review/repo-changes.json for a human to review.
 */
import { readJson, writeJson, gh, logRun } from './lib.mjs';

const FILE = 'src/data/catalog/repos.json';
const repos = await readJson(FILE, []);
const changes = await readJson('data/review/repo-changes.json', []);
const errors = [];
const now = new Date().toISOString();
let updated = 0;

for (const repo of repos) {
  try {
    const d = await gh(`/repos/${repo.fullName}`);
    const flag = (kind, detail) => {
      const key = `${repo.id}:${kind}:${detail}`;
      if (!changes.some((c) => c.key === key)) changes.push({ key, repo: repo.fullName, kind, detail, seenAt: now, status: 'open' });
    };
    if (d.full_name !== repo.fullName) flag('renamed', d.full_name);
    if (d.archived && !repo.stats?.archived) flag('archived', 'true');
    const spdx = d.license?.spdx_id;
    if (spdx && spdx !== 'NOASSERTION' && spdx !== repo.license) flag('license', `${repo.license} -> ${spdx}`);
    repo.language = d.language ?? null;
    repo.stats = { stars: d.stargazers_count, forks: d.forks_count, pushedAt: d.pushed_at, archived: d.archived, fetchedAt: now };
    updated++;
  } catch (e) {
    errors.push(`${repo.fullName}: ${e.message}`);
    if (e.status === 403 || e.status === 429) break; // rate limited: keep old numbers, stop politely
  }
}

await writeJson(FILE, repos);
await writeJson('data/review/repo-changes.json', changes);
await logRun('refresh-github', { ok: errors.length === 0, errors, info: { updated, total: repos.length } });
