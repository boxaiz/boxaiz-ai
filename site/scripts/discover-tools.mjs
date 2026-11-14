#!/usr/bin/env node
/**
 * Weekly: discover AI tools from community-maintained lists on GitHub (free, public).
 * Every result goes to data/review/tool-candidates.json with status
 * "needs-verification". Nothing is published or classified as free automatically:
 * a human must check the official pricing page first.
 *
 * Duplicates: compared by normalised domain (no www) against the catalog,
 * existing candidates and data/review/rejected.json.
 */
import { readJson, writeJson, logRun, normDomain, UA } from './lib.mjs';

// Public markdown lists, read through raw.githubusercontent.com (no API quota).
const LISTS = [
  'https://raw.githubusercontent.com/steven2358/awesome-generative-ai/main/README.md',
  'https://raw.githubusercontent.com/mahseema/awesome-ai-tools/main/README.md',
];
const SKIP = new Set(['github.com', 'githubusercontent.com', 'raw.githubusercontent.com', 'twitter.com', 'x.com', 'youtube.com', 'linkedin.com', 'arxiv.org', 'medium.com', 'discord.gg', 'reddit.com', 'wikipedia.org', 'en.wikipedia.org', 'huggingface.co', 'creativecommons.org', 'shields.io', 'img.shields.io', 'awesome.re']);

const tools = await readJson('src/data/catalog/tools.json', []);
const rejected = await readJson('data/review/rejected.json', { repos: [], tools: [] });
const candidates = await readJson('data/review/tool-candidates.json', []);
const known = new Set([
  ...tools.flatMap((t) => [t.url, ...t.sources.map((s) => s.url)]).map(normDomain).filter(Boolean),
  ...(rejected.tools || []).map((d) => d.toLowerCase()),
  ...candidates.map((c) => c.domain),
]);
const errors = [];
let added = 0;
const today = new Date().toISOString().slice(0, 10);

for (const list of LISTS) {
  try {
    const res = await fetch(list, { headers: { 'User-Agent': UA } });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const md = await res.text();
    // markdown list items: - [Name](https://url) - description
    for (const m of md.matchAll(/^\s*[-*]\s*\[([^\]]{2,60})\]\((https?:\/\/[^)\s]+)\)\s*[-–—:]?\s*(.{0,200})$/gm)) {
      const [, name, url, desc] = m;
      const domain = normDomain(url);
      if (!domain || SKIP.has(domain) || [...SKIP].some((s) => domain.endsWith('.' + s)) || known.has(domain)) continue;
      known.add(domain);
      candidates.push({
        name: name.trim(),
        url,
        domain,
        description: desc.replace(/\[([^\]]+)\]\([^)]+\)/g, '$1').trim() || null,
        foundIn: list.replace('https://raw.githubusercontent.com/', '').replace('/README.md', ''),
        firstSeen: today,
        status: 'needs-verification',
        pricing: 'unknown',
      });
      added++;
    }
  } catch (e) {
    errors.push(`${list}: ${e.message}`);
  }
}

// keep the newest 500 so the queue stays manageable
await writeJson('data/review/tool-candidates.json', candidates.slice(-500));
await logRun('discover-tools', { ok: errors.length === 0, errors, info: { added, candidates: Math.min(candidates.length, 500) } });
