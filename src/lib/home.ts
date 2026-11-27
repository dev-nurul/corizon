import type { ArticleListItem, SiteSettings } from '../types';

/**
 * Picks the lead story and the "top stories" column according to the
 * editor's choices in Settings → Homepage, falling back to flags and recency.
 */
export function pickLead(articles: ArticleListItem[], settings: SiteSettings) {
  const byId = new Map(articles.map((a) => [a.id, a]));
  const lead =
    (settings.leadArticleId && byId.get(settings.leadArticleId)) ||
    articles.find((a) => a.lead) ||
    articles.find((a) => a.pinned) ||
    articles[0] ||
    null;

  const used = new Set<string>(lead ? [lead.id] : []);
  const top: ArticleListItem[] = [];
  for (const id of settings.topStoryIds || []) {
    const a = byId.get(id);
    if (a && !used.has(a.id)) {
      top.push(a);
      used.add(a.id);
    }
  }
  for (const a of articles) {
    if (top.length >= 4) break;
    if (!used.has(a.id) && (a.featured || a.pinned)) {
      top.push(a);
      used.add(a.id);
    }
  }
  for (const a of articles) {
    if (top.length >= 4) break;
    if (!used.has(a.id) && a.type !== 'video') {
      top.push(a);
      used.add(a.id);
    }
  }
  return { lead, top: top.slice(0, 4), used };
}

/** Pinned first, then by publish time. */
export function sortPinned<T extends { pinned: boolean; publishedAt: number }>(list: T[]): T[] {
  return [...list].sort((a, b) => Number(b.pinned) - Number(a.pinned) || b.publishedAt - a.publishedAt);
}
