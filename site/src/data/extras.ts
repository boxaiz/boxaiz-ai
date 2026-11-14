/** Real catalog: src/data/catalog/*.json (see docs/CATALOG-REPORT.md). */
import toolsJson from './catalog/tools.json';
import reposJson from './catalog/repos.json';
import releasesJson from './catalog/releases.json';
import type { Tool, Repo, Release } from './catalog/schema';
export type { Tool, Repo, Release } from './catalog/schema';
export { toolCategoryName, accessName, repoCategoryName } from './catalog/schema';

export const tools = toolsJson as Tool[];
export const repos = reposJson as Repo[];
// Strict separation: a tool flagged "needs-verification" is never listed as free or freemium.
export const freeTools = tools.filter((t) => t.pricing === 'free' && t.status === 'verified');
export const freemiumTools = tools.filter((t) => t.pricing === 'freemium' && t.status === 'verified');
export const needsCheckTools = tools.filter((t) => t.status !== 'verified');

export const repoById = Object.fromEntries(repos.map((r) => [r.id, r])) as Record<string, Repo>;
/** Stable releases only, newest first (archive keeps pre-releases too). */
export const releases = (releasesJson as Release[])
  .filter((r) => !r.prerelease && repoById[r.repoId])
  .sort((a, b) => +new Date(b.publishedAt) - +new Date(a.publishedAt));
/** Newest stable release per project. */
export const latestPerRepo = releases.filter((r, i, all) => all.findIndex((x) => x.repoId === r.repoId) === i);

const fmtCompact = new Intl.NumberFormat('ar', { notation: 'compact', maximumFractionDigits: 1 });
const fmtFull = new Intl.NumberFormat('en');
export const compact = (n: number) => fmtCompact.format(n);
export const full = (n: number) => fmtFull.format(n);

/** Newest additions across free tools and repos (interleaved when added the same day). */
export const discoveries = (() => {
  const a = freeTools.map((t) => ({ kind: 'tool' as const, id: t.id, name: t.name, text: t.description, addedAt: t.addedAt, href: `tools/${t.id}` }));
  const b = repos.map((r) => ({ kind: 'repo' as const, id: r.id, name: r.fullName, text: r.description, addedAt: r.addedAt, href: `github/${r.id}` }));
  const out: (typeof a[number] | typeof b[number])[] = [];
  for (let i = 0; i < Math.max(a.length, b.length); i++) {
    if (a[i]) out.push(a[i]);
    if (b[i]) out.push(b[i]);
  }
  return out.sort((x, y) => +new Date(y.addedAt) - +new Date(x.addedAt));
})();

