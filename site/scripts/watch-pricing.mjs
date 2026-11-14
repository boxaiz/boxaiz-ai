#!/usr/bin/env node
/**
 * Weekly: watch the official pricing/terms pages of every published tool.
 *
 * For each source URL we keep a fingerprint of the sentences that talk about
 * price, credits, limits or trials (data/monitor/pricing.json).
 * - First run: records a baseline, changes nothing.
 * - A different fingerprint is confirmed on the NEXT run before acting, so one
 *   flaky fetch cannot demote a tool.
 * - Confirmed change: the tool's status becomes "needs-verification" and it leaves
 *   the free/freemium lists until a human re-verifies it (demoting is safe to
 *   automate; promoting never is).
 * - Page blocked (401/403/429), needs JavaScript, or robots.txt disallows: logged,
 *   no status change, check manually.
 *
 * Respects robots.txt (RFC 9309) and sends an identifying User-Agent.
 * GitHub links are skipped here: licences are tracked through the GitHub API.
 */
import { createHash } from 'node:crypto';
import { readJson, writeJson, logRun, UA, sleep } from './lib.mjs';

const KEYWORDS = /\b(free|\$ ?0|credits?|per (day|month|week)|daily|monthly|limit(ed|s)?|trial|subscription|pricing|plan|forever|tokens?|tasks?|characters)\b/i;
const TRIAL = /\b(free trial|one-time|trial credits?)\b/i;

const tools = await readJson('src/data/catalog/tools.json', []);
const snaps = await readJson('data/monitor/pricing.json', {});
const changes = await readJson('data/review/pricing-changes.json', []);
const robotsCache = new Map();
const errors = [];
const now = new Date().toISOString();
let checked = 0, changed = 0, blocked = 0, pending = 0, noFigures = 0;

function escapeRe(text) {
  return text.replace(/[.+?^${}()|[\]\\]/g, (c) => '\\' + c);
}
function ruleToRegExp(rulePath) {
  const anchored = rulePath.endsWith('$');
  const body = escapeRe(anchored ? rulePath.slice(0, -1) : rulePath).split('\\*').join('.*').replace(/\*/g, '.*');
  return new RegExp('^' + body + (anchored ? '$' : ''));
}

async function loadRobots(origin) {
  const rules = [];
  try {
    const res = await fetch(`${origin}/robots.txt`, { headers: { 'User-Agent': UA } });
    if (!res.ok) return rules;
    let inStar = false;
    let lastWasAgent = false;
    for (const raw of (await res.text()).split(/\r?\n/)) {
      const line = raw.split('#')[0].trim();
      const i = line.indexOf(':');
      if (i < 0) continue;
      const key = line.slice(0, i).trim().toLowerCase();
      const value = line.slice(i + 1).trim();
      if (key === 'user-agent') {
        if (!lastWasAgent) inStar = false;
        if (value === '*') inStar = true;
        lastWasAgent = true;
      } else {
        lastWasAgent = false;
        if (inStar && (key === 'allow' || key === 'disallow') && value) rules.push({ allow: key === 'allow', path: value, re: ruleToRegExp(value) });
      }
    }
  } catch {
    /* unreachable robots.txt: treated as allowed */
  }
  return rules;
}

async function allowed(url) {
  const u = new URL(url);
  if (!robotsCache.has(u.origin)) robotsCache.set(u.origin, await loadRobots(u.origin));
  const target = u.pathname + u.search;
  let best = null;
  for (const r of robotsCache.get(u.origin)) {
    if (!r.re.test(target)) continue;
    if (!best || r.path.length > best.path.length || (r.path.length === best.path.length && r.allow)) best = r;
  }
  return !best || best.allow;
}

const visibleText = (html) => html
  .replace(/<script[\s\S]*?<\/script>/gi, ' ')
  .replace(/<style[\s\S]*?<\/style>/gi, ' ')
  .replace(/<[^>]+>/g, '\n')
  .replace(/&nbsp;|&#160;/g, ' ')
  .replace(/&amp;/g, '&')
  .split('\n')
  .map((s) => s.replace(/\s+/g, ' ').trim())
  .filter(Boolean);

for (const tool of tools) {
  for (const src of tool.sources) {
    const key = src.url;
    if (key.startsWith('https://github.com/')) continue;
    try {
      if (!(await allowed(key))) {
        blocked++;
        errors.push(`${tool.id}: robots.txt disallows ${key} (check manually)`);
        continue;
      }
      // Read the page up to 3 times: many pricing pages rotate versions (A/B tests, regions).
      const variants = new Map(); // hash -> lines
      let status = 200;
      for (let i = 0; i < 3; i++) {
        const res = await fetch(key, { headers: { 'User-Agent': UA, Accept: 'text/html' }, redirect: 'follow' });
        status = res.status;
        if (!res.ok) break;
        // Only lines pairing a number with a pricing word count (e.g. "50 credits per day").
        const lines = [...new Set(visibleText(await res.text()).filter((l) => l.length < 400 && KEYWORDS.test(l) && /\d/.test(l)))].sort();
        if (lines.length) variants.set(createHash('sha256').update(lines.join('\n')).digest('hex').slice(0, 16), lines);
        if (i < 2) await sleep(2000);
      }
      if ([401, 403, 429].includes(status)) {
        blocked++;
        errors.push(`${tool.id}: HTTP ${status} ${key} (blocked, check manually)`);
        continue;
      }
      if (status >= 400) {
        errors.push(`${tool.id}: HTTP ${status} ${key}`);
        continue;
      }
      if (!variants.size) {
        noFigures++; // free products often publish no prices; JS-rendered pages also land here
        continue;
      }
      checked++;
      const prev = snaps[key];
      const known = new Set(prev?.known ?? (prev?.hash ? [prev.hash] : []));
      const seenNow = [...variants.keys()];
      if (!prev || seenNow.some((h) => known.has(h))) {
        // baseline, or the page still serves a version we already know
        for (const h of seenNow) known.add(h);
        const [h0, lines0] = [...variants.entries()][0];
        snaps[key] = { hash: prev?.hash ?? h0, lines: prev?.lines ?? lines0.slice(0, 80), known: [...known].slice(-12), at: now };
      } else if (!prev.pending || !seenNow.some((h) => prev.pending.includes(h))) {
        pending++;
        snaps[key] = { ...prev, known: [...known], pending: seenNow, pendingAt: now };
        errors.push(`${tool.id}: possible pricing change on ${key}, will confirm next run`);
      } else {
        changed++;
        const lines = variants.get(seenNow.find((h) => prev.pending.includes(h)));
        const added = lines.filter((l) => !prev.lines.includes(l)).slice(0, 12);
        const removed = prev.lines.filter((l) => !lines.includes(l)).slice(0, 12);
        const urgent = tool.pricing === 'free' && added.some((l) => TRIAL.test(l));
        changes.push({ tool: tool.id, url: key, seenAt: now, added, removed, urgent, status: 'open' });
        if (tool.status === 'verified') {
          tool.status = 'needs-verification';
          tool.review = { reason: `تغيّر نص صفحة الأسعار الرسمية في ${now.slice(0, 10)}.`, since: now.slice(0, 10) };
        }
        snaps[key] = { hash: seenNow[0], lines: lines.slice(0, 80), known: [...known, ...seenNow].slice(-12), at: now };
      }
    } catch (e) {
      errors.push(`${tool.id}: ${e.message} ${key}`);
    }
    await sleep(1500);
  }
}

await writeJson('src/data/catalog/tools.json', tools);
await writeJson('data/monitor/pricing.json', snaps);
await writeJson('data/review/pricing-changes.json', changes.slice(-300));
await logRun('watch-pricing', { ok: checked > 0, errors, info: { checked, pending, changed, blocked, noFigures } });
