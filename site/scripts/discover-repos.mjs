#!/usr/bin/env node
/**
 * Daily: find new and rising open-source AI repos with the GitHub Search API (free).
 * Candidates are NEVER published automatically: they go to data/review/repo-candidates.json.
 *
 * Rising = stars gained since our last snapshot (data/monitor/star-snapshots.json).
 * Filters: known open licence, not archived, pushed in the last 90 days, not a fork.
 * Duplicates: compared by lower-cased full name against the catalog, existing
 * candidates and data/review/rejected.json.
 */
import { readJson, writeJson, gh, logRun, sleep } from './lib.mjs';

const OPEN = new Set(['MIT', 'Apache-2.0', 'GPL-3.0', 'GPL-2.0', 'AGPL-3.0', 'BSD-3-Clause', 'BSD-2-Clause', 'MPL-2.0', 'LGPL-3.0', 'Unlicense']);
const TOPICS = ['llm', 'local-llm', 'stable-diffusion', 'text-to-speech', 'speech-recognition', 'ai-agents', 'rag', 'video-generation'];
const MIN_STARS = 300;

const day = (n) => new Date(Date.now() - n * 864e5).toISOString().slice(0, 10);
const catalog = await readJson('src/data/catalog/repos.json', []);
const rejected = await readJson('data/review/rejected.json', { repos: [], tools: [] });
const candidates = await readJson('data/review/repo-candidates.json', []);
const snaps = await readJson('data/monitor/star-snapshots.json', {});
const known = new Set([
  ...catalog.map((r) => r.fullName.toLowerCase()),
  ...(rejected.repos || []).map((x) => x.toLowerCase()),
]);
const byName = new Map(candidates.map((c) => [c.fullName.toLowerCase(), c]));
const errors = [];
let added = 0;
const today = day(0);

for (const topic of TOPICS) {
  const q = encodeURIComponent(`topic:${topic} stars:>=${MIN_STARS} pushed:>=${day(90)} archived:false fork:false`);
  try {
    const res = await gh(`/search/repositories?q=${q}&sort=updated&order=desc&per_page=30`);
    for (const d of res.items) {
      const key = d.full_name.toLowerCase();
      const spdx = d.license?.spdx_id;
      const prev = snaps[key]?.stars;
      snaps[key] = { stars: d.stargazers_count, at: today };
      if (known.has(key) || !OPEN.has(spdx)) continue;
      const gained = prev != null ? d.stargazers_count - prev : null;
      const entry = byName.get(key);
      if (entry) {
        entry.stars = d.stargazers_count;
        entry.gainedSinceLastRun = gained;
        entry.lastSeen = today;
        continue;
      }
      const c = {
        fullName: d.full_name,
        url: d.html_url,
        description: d.description,
        topic,
        license: spdx,
        language: d.language,
        stars: d.stargazers_count,
        createdAt: d.created_at,
        pushedAt: d.pushed_at,
        gainedSinceLastRun: gained,
        firstSeen: today,
        lastSeen: today,
        status: 'needs-review',
      };
      candidates.push(c);
      byName.set(key, c);
      added++;
    }
  } catch (e) {
    errors.push(`search ${topic}: ${e.message}`);
    if (e.status === 403 || e.status === 429) break;
  }
  await sleep(2500); // search API: stay well under 30 requests/minute
}

// newest-rising first; keep the list reviewable
candidates.sort((a, b) => (b.gainedSinceLastRun ?? 0) - (a.gainedSinceLastRun ?? 0) || b.stars - a.stars);
await writeJson('data/review/repo-candidates.json', candidates.slice(0, 200));
await writeJson('data/monitor/star-snapshots.json', snaps);
await logRun('discover-repos', { ok: errors.length === 0, errors, info: { added, candidates: Math.min(candidates.length, 200) } });
