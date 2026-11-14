#!/usr/bin/env node
/** Builds data/review/REVIEW.md: the human review queue posted to a GitHub issue by the workflow. */
import { readJson, path } from './lib.mjs';
import { writeFile } from 'node:fs/promises';

const repoChanges = (await readJson('data/review/repo-changes.json', [])).filter((c) => c.status === 'open');
const pricing = (await readJson('data/review/pricing-changes.json', [])).filter((c) => c.status === 'open');
const repoCands = (await readJson('data/review/repo-candidates.json', [])).filter((c) => c.status === 'needs-review');
const toolCands = (await readJson('data/review/tool-candidates.json', [])).filter((c) => c.status === 'needs-verification');
const runs = await readJson('data/logs/runs.json', []);
const needsCheck = (await readJson('src/data/catalog/tools.json', [])).filter((t) => t.status !== 'verified');

const L = [];
L.push('# قائمة المراجعة — BOXAIZ AI', '', `آخر تحديث: ${new Date().toISOString().slice(0, 16).replace('T', ' ')} UTC`, '');
L.push('لا يُنشر أي عنصر من هذه القائمة آلياً. للنشر: أضفه إلى `site/src/data/catalog/` بعد التحقق من مصدره الرسمي. للرفض: أضفه إلى `site/data/review/rejected.json`.', '');
L.push(`## أدوات بحاجة لإعادة التحقق (${needsCheck.length})`, '');
for (const t of needsCheck) L.push(`- **${t.name}** — ${t.review?.reason ?? ''}`);
L.push('', `## تغيّرات في صفحات الأسعار (${pricing.length})`, '');
for (const c of pricing.slice(-20)) L.push(`- ${c.urgent ? '🔴 عاجل ' : ''}**${c.tool}** ${c.url} (${c.seenAt.slice(0, 10)})\n  - أُضيف: ${c.added.slice(0, 3).join(' | ') || '—'}\n  - حُذف: ${c.removed.slice(0, 3).join(' | ') || '—'}`);
L.push('', `## تغيّرات في المشاريع المنشورة (${repoChanges.length})`, '');
for (const c of repoChanges) L.push(`- **${c.repo}**: ${c.kind} — ${c.detail}`);
L.push('', `## مشاريع مرشحة (${repoCands.length}) — أعلى 25`, '');
for (const c of repoCands.slice(0, 25)) L.push(`- [${c.fullName}](${c.url}) ★${c.stars}${c.gainedSinceLastRun ? ` (+${c.gainedSinceLastRun})` : ''} · ${c.license} · ${c.language ?? ''} — ${c.description ?? ''}`);
L.push('', `## أدوات مرشحة بحاجة للتحقق (${toolCands.length}) — أحدث 25`, '');
for (const c of toolCands.slice(-25).reverse()) L.push(`- [${c.name}](${c.url}) — ${c.description ?? ''} (من ${c.foundIn})`);
L.push('', '## آخر التشغيلات', '');
for (const r of runs.slice(0, 12)) L.push(`- ${r.at.slice(0, 16).replace('T', ' ')} · ${r.job} · ${r.ok ? 'نجح' : 'بأخطاء'} · ${JSON.stringify(r.info)}${r.errors.length ? `\n  - ${r.errors.slice(0, 5).join('\n  - ')}` : ''}`);
await writeFile(path('data/review/REVIEW.md'), L.join('\n') + '\n', 'utf8');
console.log(`review: ${needsCheck.length} recheck, ${pricing.length} pricing, ${repoChanges.length} repo changes, ${repoCands.length} repo candidates, ${toolCands.length} tool candidates`);
