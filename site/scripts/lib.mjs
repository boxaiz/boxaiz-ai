// Shared helpers for the update scripts. No paid APIs; GitHub REST API only (free).
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

export const root = new URL('../', import.meta.url);
export const path = (p) => fileURLToPath(new URL(p, root));

export async function readJson(p, fallback) {
  try { return JSON.parse(await readFile(path(p), 'utf8')); } catch { return fallback; }
}
export async function writeJson(p, data) {
  await mkdir(dirname(path(p)), { recursive: true });
  await writeFile(path(p), JSON.stringify(data, null, 2) + '\n', 'utf8');
}

export const UA = 'BOXAIZ-catalog-bot/1.0 (+https://ai.boxaiz.com/about)';
export function ghHeaders() {
  const h = { Accept: 'application/vnd.github+json', 'User-Agent': UA, 'X-GitHub-Api-Version': '2022-11-28' };
  if (process.env.GITHUB_TOKEN) h.Authorization = `Bearer ${process.env.GITHUB_TOKEN}`;
  return h;
}
export async function gh(pathname) {
  const res = await fetch(`https://api.github.com${pathname}`, { headers: ghHeaders() });
  const remaining = res.headers.get('x-ratelimit-remaining');
  if (!res.ok) {
    const err = new Error(`GitHub ${res.status} ${pathname}`);
    err.status = res.status;
    err.remaining = remaining;
    throw err;
  }
  return res.json();
}
export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** Append a run record to data/logs/runs.json (keeps the last 300). */
export async function logRun(job, { ok, errors = [], info = {} }) {
  const file = 'data/logs/runs.json';
  const runs = await readJson(file, []);
  runs.unshift({ job, at: new Date().toISOString(), ok, errors, info });
  await writeJson(file, runs.slice(0, 300));
  const line = `[${job}] ${ok ? 'OK' : 'ERRORS'} ${JSON.stringify(info)}`;
  console.log(line);
  for (const e of errors) console.error(`  - ${e}`);
}

export const normDomain = (u) => {
  try { return new URL(u).hostname.toLowerCase().replace(/^www\./, ''); } catch { return null; }
};
