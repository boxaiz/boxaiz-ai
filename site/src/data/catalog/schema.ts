/**
 * Catalog schema for real tools and GitHub projects.
 *
 * Rules (owner decisions, 2026-11-14):
 * - pricing "free"     = usable without paying and without credits that run out.
 * - pricing "freemium" = a permanent free plan with usage limits (daily/monthly credits, caps).
 * - One-time trial credits or no free plan = not listed (see docs/CATALOG-REPORT.md).
 * - Every fact must come from a listed source. Unknown = null, never guessed.
 * - verifiedAt is the date a human last checked the sources.
 *
 * The automated updater (later phase) may only change fields under `stats`
 * and must send anything else to the review queue.
 */

export type ToolCategory = 'video-image' | 'audio-music' | 'editing' | 'coding' | 'chat-writing' | 'automation';
export type Access = 'web' | 'desktop' | 'mobile' | 'extension' | 'self-hosted' | 'browser-built-in';

export interface Source {
  url: string;
  note: string; // what was checked on that page
}

export interface Tool {
  id: string;
  name: string;
  url: string; // official site
  category: ToolCategory;
  pricing: 'free' | 'freemium';
  pricingNote: string; // one Arabic sentence explaining the free status
  freeLimits: string[]; // freemium: exact limits of the free plan
  description: string; // Arabic, our own wording
  features: string[];
  limitations: string[];
  howToUse: string;
  access: Access[];
  platforms: string[] | null; // null = not verified
  arabic: 'confirmed' | null; // null = not verified
  arabicNote?: string | null; // what exactly is supported, with a source in `sources`
  logo: string | null; // official icon, stored locally under /media (scripts/fetch-images.mjs)
  cover?: string | null; // official share image (og:image), stored locally
  imageSite?: string; // optional official alternative domain to read images from
  sources: Source[];
  verifiedAt: string; // YYYY-MM-DD
  addedAt: string; // YYYY-MM-DD
  /** verified = shown in its pricing section. needs-verification = a monitor saw a change
   *  (or a check failed); the tool is NOT shown as fully free until a human re-verifies. */
  status: 'verified' | 'needs-verification';
  review: { reason: string; since: string } | null;
}

export interface Release {
  id: string; // `${repoId}@${tag}`
  repoId: string;
  fullName: string;
  tag: string;
  name: string | null;
  url: string; // official GitHub release page
  publishedAt: string;
  prerelease: boolean;
}

export type RepoCategory = 'local-llm' | 'image-video' | 'speech-audio' | 'agents-automation' | 'documents';

export interface RepoStats {
  stars: number;
  forks: number;
  pushedAt: string; // last push, from the GitHub API
  archived: boolean;
  fetchedAt: string; // when the numbers were read from the API
}

export interface Repo {
  id: string;
  fullName: string; // owner/name exactly as the GitHub API returns it
  url: string;
  category: RepoCategory;
  description: string; // Arabic, our own wording, based on the README
  language: string | null; // primary language from the API
  license: string; // SPDX id, or a short label for custom licences
  licenseNote: string | null;
  install: string; // command or steps quoted from the README
  installNote: string | null;
  hardware: string; // Arabic, only what the README states
  gpu: 'none' | 'optional' | 'required';
  paidApi: 'no' | 'optional' | 'required';
  fullyFree: boolean; // can run end-to-end without paying anything
  freeNote: string | null;
  stats: RepoStats;
  image?: string | null; // GitHub's official social preview card, stored locally
  logo?: string | null; // owner's GitHub avatar, stored locally
  sources: Source[];
  verifiedAt: string;
  addedAt: string;
}

export const toolCategoryName: Record<ToolCategory, string> = {
  'video-image': 'إنشاء الصور والفيديو',
  'audio-music': 'الأصوات والموسيقى',
  editing: 'تحرير الصور والفيديو',
  coding: 'البرمجة وإنشاء المواقع',
  'chat-writing': 'المحادثة والكتابة والترجمة',
  automation: 'الأتمتة والإنتاجية',
};

export const accessName: Record<Access, string> = {
  web: 'موقع ويب',
  desktop: 'برنامج لسطح المكتب',
  mobile: 'تطبيق جوال',
  extension: 'إضافة لمحرر الأكواد',
  'self-hosted': 'استضافة ذاتية',
  'browser-built-in': 'مدمج في المتصفح',
};

export const repoCategoryName: Record<RepoCategory, string> = {
  'local-llm': 'تشغيل النماذج محلياً',
  'image-video': 'الصور والفيديو',
  'speech-audio': 'الصوت والكلام والموسيقى',
  'agents-automation': 'الوكلاء والأتمتة',
  documents: 'المستندات والمعرفة',
};
