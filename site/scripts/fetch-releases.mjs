#!/usr/bin/env node
/**
 * Daily: follow new releases of every published repo.
 * Appends to the archive src/data/catalog/releases.json (never deletes),
 * de-duplicated by `${repoId}@${tag}`. Drafts are ignored; pre-releases are
 * kept but flagged. Repos with very frequent build tags keep their 15 newest
 * entries so the archive stays readable.
 */
import { readJson, writeJson, gh, logRun } from './lib.mjs';

const repos = await readJson('src/data/catalog/repos.json', []);
const FILE = 'src/data/catalog/releases.json';
const archive = await readJson(FILE, []);
const seen = new Set(archive.map((r) => r.id));
const errors = [];
let added = 0;

for (const repo of repos) {
  try {
    const list = await gh(`/repos/${repo.fullName}/releases?per_page=5`);
    for (const r of list) {
      if (r.draft || !r.published_at) continue;
      const id = `${repo.id}@${r.tag_name}`;
      if (seen.has(id)) continue;
      seen.add(id);
      archive.push({
        id,
        repoId: repo.id,
        fullName: repo.fullName,
        tag: r.tag_name,
        name: (r.name || '').trim() || null,
        url: r.html_url,
        publishedAt: r.published_at,
        prerelease: !!r.prerelease,
      });
      added++;
    }
  } catch (e) {
    errors.push(`${repo.fullName}: ${e.message}`);
    if (e.status === 403 || e.status === 429) break;
  }
}

// keep the archive bounded per repo (newest 15), sorted newest first
archive.sort((a, b) => +new Date(b.publishedAt) - +new Date(a.publishedAt));
const perRepo = {};
const kept = archive.filter((r) => (perRepo[r.repoId] = (perRepo[r.repoId] || 0) + 1) <= 15);

await writeJson(FILE, kept);
await logRun('fetch-releases', { ok: errors.length === 0, errors, info: { added, total: kept.length } });
