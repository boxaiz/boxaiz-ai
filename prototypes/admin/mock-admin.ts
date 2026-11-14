/** SAMPLE DATA for the admin prototype. Not real runs, costs or sources. */
import type { CategorySlug } from './categories';

export interface Source {
  id: string;
  name: string;
  type: 'rss' | 'github' | 'hackernews' | 'reddit' | 'google_news';
  url: string;
  category: CategorySlug | 'auto';
  official: boolean;
  enabled: boolean;
  lastStatus: 'ok' | 'empty' | 'error';
  lastItems: number;
  lastError?: string;
}

export const sources: Source[] = [
  { id: 's1', name: 'Anthropic News', type: 'rss', url: 'https://example.com/anthropic/rss', category: 'assistants', official: true, enabled: true, lastStatus: 'ok', lastItems: 2 },
  { id: 's2', name: 'OpenAI Blog', type: 'rss', url: 'https://example.com/openai/rss', category: 'assistants', official: true, enabled: true, lastStatus: 'ok', lastItems: 3 },
  { id: 's3', name: 'Google DeepMind Blog', type: 'rss', url: 'https://example.com/deepmind/rss', category: 'models', official: true, enabled: true, lastStatus: 'empty', lastItems: 0 },
  { id: 's4', name: 'Hugging Face Blog', type: 'rss', url: 'https://example.com/hf/rss', category: 'open-source', official: true, enabled: true, lastStatus: 'ok', lastItems: 5 },
  { id: 's5', name: 'Hacker News (≥ 150 نقطة)', type: 'hackernews', url: 'https://news.ycombinator.com', category: 'auto', official: false, enabled: true, lastStatus: 'ok', lastItems: 14 },
  { id: 's6', name: 'r/LocalLLaMA', type: 'reddit', url: 'https://reddit.com/r/LocalLLaMA', category: 'open-source', official: false, enabled: true, lastStatus: 'error', lastItems: 0, lastError: 'HTTP 429 — تجاوز حد الطلبات، ستُعاد المحاولة في التشغيل القادم' },
  { id: 's7', name: 'GitHub Releases: ollama/ollama', type: 'github', url: 'https://github.com/ollama/ollama', category: 'open-source', official: true, enabled: true, lastStatus: 'ok', lastItems: 1 },
  { id: 's8', name: 'Simon Willison', type: 'rss', url: 'https://example.com/simonw/atom', category: 'dev', official: false, enabled: true, lastStatus: 'ok', lastItems: 4 },
  { id: 's9', name: 'Runway Changelog', type: 'rss', url: 'https://example.com/runway/rss', category: 'creative', official: true, enabled: false, lastStatus: 'empty', lastItems: 0 },
];

export interface Run {
  id: string;
  startedAt: string;
  trigger: 'schedule' | 'manual';
  status: 'success' | 'partial' | 'failed' | 'budget_stop';
  durationSec: number;
  fetched: number;
  merged: number;
  scored: number;
  published: number;
  review: number;
  inputTokens: number;
  outputTokens: number;
  costUsd: number;
  errors: string[];
}

export const runs: Run[] = [
  { id: 'r-1114-12', startedAt: '2026-11-14T12:00:00Z', trigger: 'schedule', status: 'partial', durationSec: 412, fetched: 186, merged: 21, scored: 165, published: 9, review: 2, inputTokens: 148_000, outputTokens: 21_500, costUsd: 0.026, errors: ['r/LocalLLaMA: HTTP 429'] },
  { id: 'r-1114-06', startedAt: '2026-11-14T06:00:00Z', trigger: 'schedule', status: 'success', durationSec: 388, fetched: 142, merged: 15, scored: 127, published: 7, review: 1, inputTokens: 121_000, outputTokens: 18_200, costUsd: 0.021, errors: [] },
  { id: 'r-1114-00', startedAt: '2026-11-14T00:00:00Z', trigger: 'schedule', status: 'success', durationSec: 301, fetched: 98, merged: 9, scored: 89, published: 4, review: 0, inputTokens: 84_000, outputTokens: 11_900, costUsd: 0.014, errors: [] },
  { id: 'r-1113-19', startedAt: '2026-11-13T19:42:00Z', trigger: 'manual', status: 'success', durationSec: 356, fetched: 120, merged: 11, scored: 109, published: 6, review: 1, inputTokens: 102_000, outputTokens: 15_000, costUsd: 0.018, errors: [] },
  { id: 'r-1113-18', startedAt: '2026-11-13T18:00:00Z', trigger: 'schedule', status: 'failed', durationSec: 42, fetched: 0, merged: 0, scored: 0, published: 0, review: 0, inputTokens: 0, outputTokens: 0, costUsd: 0, errors: ['AI provider: 529 overloaded بعد 3 محاولات — لم يُنشر شيء، والأخبار ستُعالج في التشغيل التالي'] },
];

// Daily AI spend for the current month (USD), sample values.
export const dailyCost = [0.07, 0.08, 0.09, 0.06, 0.11, 0.1, 0.08, 0.09, 0.12, 0.07, 0.08, 0.1, 0.09, 0.061];
export const monthlyBudgetUsd = 8;

export const reviewQueue = [
  { id: 'sample-chatgpt-pricing-rumor', reason: 'شائعة من مصدر اجتماعي واحد' },
  { id: 'sample-benchmark-claim', reason: 'ادعاء أداء بلا منهجية منشورة' },
  { id: 'sample-image-model-arabic-text', reason: 'ثقة النموذج في الترجمة 0.62 (أقل من 0.7)' },
];
