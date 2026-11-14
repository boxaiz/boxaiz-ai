#!/usr/bin/env node
// Post-build checks. Exits non-zero (and blocks deploy) when:
// - an internal link is broken,
// - a tool appears in the wrong pricing section (free vs freemium vs needs-verification),
// - a secret-like string or an internal file type ends up in dist/.
import { readFile, readdir, writeFile, mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const dist = fileURLToPath(new URL('../dist/', import.meta.url));
const all = [];
async function walk(d) {
  for (const e of await readdir(d, { withFileTypes: true })) {
    const p = join(d, e.name);
    if (e.isDirectory()) await walk(p);
    else all.push(p);
  }
}
await walk(dist);
const rel = (p) => p.slice(dist.length).replace(/\\/g, '/');
const html = all.filter((p) => p.endsWith('.html'));
const exists = async (p) => { try { await readFile(p); return true; } catch { return false; } };

// 1) internal links
let broken = 0, checked = 0;
const ext = new Set();
for (const f of html) {
  const text = await readFile(f, 'utf8');
  for (const [, href] of text.matchAll(/href="([^"#]*)(?:#[^"]*)?"/g)) {
    if (/^https?:/.test(href)) { ext.add(href); continue; }
    if (!href.startsWith('/') || href.startsWith('//')) continue;
    const clean = href.split('?')[0];
    if (/\.(svg|css|js|png|woff2?|txt|xml)$/.test(clean)) continue;
    checked++;
    const target = clean.includes('.') ? join(dist, clean) : join(dist, clean, 'index.html');
    if (!(await exists(target))) { broken++; console.log('BROKEN', href, 'in', rel(f)); }
  }
}
console.log(`pages: ${html.length}, internal links checked: ${checked}, broken: ${broken}, external links: ${ext.size}`);

// 2) strict pricing separation
const tools = JSON.parse(await readFile(new URL('../src/data/catalog/tools.json', import.meta.url), 'utf8'));
const ok = (t) => t.status === 'verified';
const free = new Set(tools.filter((t) => t.pricing === 'free' && ok(t)).map((t) => t.id));
const part = new Set(tools.filter((t) => t.pricing === 'freemium' && ok(t)).map((t) => t.id));
const idsIn = (s) => [...s.matchAll(/href="\/tools\/([a-z0-9-]+)"/g)].map((m) => m[1]).filter((x) => x !== 'freemium');
const gridOf = (s) => (s.split(/<div class="grid-4[^"]*"[^>]*>/)[1] || '').split(/<p class="empty-note/)[0];
const freePage = await readFile(join(dist, 'tools/index.html'), 'utf8');
const partPage = await readFile(join(dist, 'tools/freemium/index.html'), 'utf8');
const home = await readFile(join(dist, 'index.html'), 'utf8');
const section = (id) => (home.split(`id="${id}"`)[1] || '').split('</section>')[0];
const freeIds = idsIn(gridOf(freePage)), partIds = idsIn(gridOf(partPage));
const homeFree = idsIn(section('free-tools')), homePart = idsIn(section('freemium'));
const bad = [
  ...freeIds.filter((x) => !free.has(x)), ...homeFree.filter((x) => !free.has(x)),
  ...partIds.filter((x) => !part.has(x)), ...homePart.filter((x) => !part.has(x)),
];
if (!freeIds.length || !partIds.length) { console.log('CHECK BROKEN: could not find tool grids'); bad.push('no-grid'); }
console.log(`free page: ${new Set(freeIds).size}, freemium page: ${new Set(partIds).size}, home free: ${new Set(homeFree).size}, home freemium: ${new Set(homePart).size}, mixed: ${bad.length ? bad.join(',') : 'none'}`);

// 3) no secrets / internal files in the public output
const SECRET = /(ghp_[A-Za-z0-9]{20,}|github_pat_[A-Za-z0-9_]{20,}|sk-ant-[A-Za-z0-9-]{20,}|sk-[A-Za-z0-9]{32,}|AKIA[0-9A-Z]{16}|-----BEGIN [A-Z ]*PRIVATE KEY-----|xox[bp]-[A-Za-z0-9-]{10,})/;
const forbidden = all.map(rel).filter((p) => /(^|\/)\.(?!htaccess$)[^/]+$|\.(env|map|md|log|mjs|ts|bak)$/.test(p));
let leaks = 0;
for (const p of all) {
  if (!/\.(html|js|css|json|txt|xml|svg|htaccess)$/.test(p)) continue;
  if (SECRET.test(await readFile(p, 'utf8'))) { leaks++; console.log('SECRET-LIKE STRING in', rel(p)); }
}
console.log(`files: ${all.length}, forbidden files: ${forbidden.length ? forbidden.join(', ') : 'none'}, secret-like strings: ${leaks}`);

await mkdir(new URL('../data/logs/', import.meta.url), { recursive: true });
await writeFile(new URL('../data/logs/external-links.txt', import.meta.url), [...ext].sort().join('\n') + '\n');
if (broken || bad.length || leaks || forbidden.length) process.exit(1);
