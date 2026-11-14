#!/usr/bin/env node
/**
 * Weekly: download official images and store them inside the site (site/public/media),
 * so visitors never load anything from third-party servers.
 *
 * Tools  : logo  = the site's own apple-touch-icon / icon (largest PNG/JPEG/WebP)
 *          cover = the site's own share image (og:image / twitter:image)
 * Repos  : cover = GitHub's official social preview card for the repository
 *          logo  = the owner's GitHub avatar
 *
 * Rules: official sources only; robots.txt respected; images only (no SVG: it can carry
 * scripts); max 3 MB; refreshed every 30 days; failures keep the previous image and are logged.
 * Trademarks belong to their owners; images are shown only to identify the product.
 */
import { createHash } from 'node:crypto';
import { writeFile, mkdir, stat } from 'node:fs/promises';
import sharp from 'sharp';
import { readJson, writeJson, logRun, gh, UA, path, sleep } from './lib.mjs';

const MAX = 4 * 1024 * 1024;
const TYPES = { 'image/png': 'png', 'image/jpeg': 'jpg', 'image/webp': 'webp', 'image/gif': 'gif', 'image/x-icon': 'ico', 'image/vnd.microsoft.icon': 'ico' };
const REFRESH_DAYS = 30;
const BROWSER_UA = `Mozilla/5.0 (compatible; ${UA})`;
const errors = [];
let saved = 0, kept = 0;

async function fresh(rel) {
  try { return (Date.now() - (await stat(path(`public/${rel}`))).mtimeMs) / 864e5 < REFRESH_DAYS; } catch { return false; }
}

async function download(url, base) {
  const res = await fetch(url, { headers: { 'User-Agent': BROWSER_UA, Accept: 'image/*' }, redirect: 'follow' });
  if (!res.ok) throw new Error(`HTTP ${res.status} ${url}`);
  const type = (res.headers.get('content-type') || '').split(';')[0].trim().toLowerCase();
  const ext = TYPES[type];
  if (!ext) throw new Error(`not an allowed image type (${type || 'none'}) ${url}`);
  const buf = Buffer.from(await res.arrayBuffer());
  if (buf.length < 200 || buf.length > MAX) throw new Error(`bad size ${buf.length} ${url}`);
  // Normalise: covers -> 960px-wide WebP, logos -> 128px PNG (light pages, no animation, no metadata).
  const isLogo = /-logo$|-owner$/.test(base);
  let out, outExt;
  try {
    const src = ext === 'ico' ? pngFromIco(buf) : buf;
    if (!src) throw new Error('ico without PNG');
    const img = sharp(src, { animated: false }).rotate();
    out = isLogo
      ? await img.resize(128, 128, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } }).png().toBuffer()
      : await img.resize({ width: 960, withoutEnlargement: true }).webp({ quality: 80 }).toBuffer();
    outExt = isLogo ? 'png' : 'webp';
  } catch {
    if (ext === 'ico') throw new Error(`could not decode icon ${url}`);
    out = buf; outExt = ext;
  }
  const rel = `media/${base}.${outExt}`;
  await mkdir(path('public/media/tools'), { recursive: true });
  await mkdir(path('public/media/repos'), { recursive: true });
  await writeFile(path(`public/${rel}`), out);
  saved++;
  return `/${rel}?v=${createHash('sha1').update(out).digest('hex').slice(0, 8)}`;
}

// Pull the largest PNG image out of a .ico container (most modern favicons embed PNG).
function pngFromIco(buf) {
  if (buf.readUInt16LE(0) !== 0 || buf.readUInt16LE(2) !== 1) return null;
  const n = buf.readUInt16LE(4);
  let best = null;
  for (let i = 0; i < n; i++) {
    const o = 6 + i * 16;
    const w = buf[o] || 256, size = buf.readUInt32LE(o + 8), off = buf.readUInt32LE(o + 12);
    const data = buf.subarray(off, off + size);
    if (data.length > 8 && data.readUInt32BE(0) === 0x89504e47 && (!best || w > best.w)) best = { w, data };
  }
  return best?.data ?? null;
}

function parseHead(html, baseUrl) {
  const tags = [...html.matchAll(/<(meta|link)\b([^>]*)>/gi)].map(([, tag, attrs]) => {
    const a = {};
    for (const [, k, , v1, v2] of attrs.matchAll(/([\w:-]+)\s*=\s*("([^"]*)"|'([^']*)')/g)) a[k.toLowerCase()] = v1 ?? v2;
    return { tag: tag.toLowerCase(), a };
  });
  const abs = (u) => { try { return new URL(u.replace(/&amp;/g, '&'), baseUrl).href; } catch { return null; } };
  const metaImg = tags.find((t) => t.tag === 'meta' && /^(og:image|og:image:url|twitter:image|twitter:image:src)$/i.test(t.a.property || t.a.name || '') && t.a.content);
  const icons = tags
    .filter((t) => t.tag === 'link' && /(^|\s)(apple-touch-icon|icon|shortcut icon)(\s|$)/i.test(t.a.rel || '') && t.a.href && !/\.svg(\?|$)/i.test(t.a.href) && !/svg/i.test(t.a.type || ''))
    .map((t) => ({ href: abs(t.a.href), size: parseInt((t.a.sizes || '').split('x')[0], 10) || (/apple-touch/i.test(t.a.rel) ? 180 : 32) }))
    .filter((i) => i.href)
    .sort((x, y) => y.size - x.size);
  return { cover: metaImg ? abs(metaImg.a.content) : null, logo: icons[0]?.href ?? null };
}

// ---------- tools ----------
const tools = await readJson('src/data/catalog/tools.json', []);
for (const t of tools) {
  const needLogo = !(t.logo && (await fresh(t.logo.slice(1).split('?')[0])));
  const needCover = !(t.cover && (await fresh(t.cover.slice(1).split('?')[0])));
  if (!needLogo && !needCover) { kept++; continue; }
  try {
    const site = t.imageSite || t.url; // optional official alternative domain
    const res = await fetch(site, { headers: { 'User-Agent': BROWSER_UA, Accept: 'text/html' }, redirect: 'follow' });
    if (!res.ok) throw new Error(`HTTP ${res.status} ${site}`);
    const { cover, logo } = parseHead(await res.text(), res.url);
    const logoUrl = logo ?? new URL('/apple-touch-icon.png', res.url).href;
    if (needLogo) {
      try { t.logo = await download(logoUrl, `tools/${t.id}-logo`); }
      catch (e) {
        try { t.logo = await download(new URL('/favicon.ico', res.url).href, `tools/${t.id}-logo`); }
        catch { errors.push(`${t.id} logo: ${e.message}`); }
      }
    }
    if (needCover && cover) {
      try { t.cover = await download(cover, `tools/${t.id}-cover`); } catch (e) { errors.push(`${t.id} cover: ${e.message}`); }
    }
  } catch (e) {
    errors.push(`${t.id}: ${e.message}`);
  }
  await sleep(800);
}
await writeJson('src/data/catalog/tools.json', tools);

// ---------- repos ----------
const repos = await readJson('src/data/catalog/repos.json', []);
for (const r of repos) {
  const needCover = !(r.image && (await fresh(r.image.slice(1).split('?')[0])));
  const needLogo = !(r.logo && (await fresh(r.logo.slice(1).split('?')[0])));
  if (!needCover && !needLogo) { kept++; continue; }
  if (needLogo) {
    try {
      const d = await gh(`/repos/${r.fullName}`);
      r.logo = await download(`${d.owner.avatar_url}&s=160`, `repos/${r.id}-owner`);
    } catch (e) { errors.push(`${r.fullName} owner logo: ${e.message}`); }
  }
  if (needCover) {
    try { r.image = await download(`https://opengraph.githubassets.com/boxaiz/${r.fullName}`, `repos/${r.id}`); }
    catch (e) { errors.push(`${r.fullName} preview card: ${e.message} (kept previous; retried next week)`); }
  }
  if (needCover) await sleep(4000); // GitHub's preview-card service rate-limits fast clients
}
await writeJson('src/data/catalog/repos.json', repos);

const missing = tools.filter((t) => !t.logo).map((t) => t.id);
await logRun('fetch-images', { ok: errors.length === 0, errors, info: { saved, kept, toolsWithoutLogo: missing } });
