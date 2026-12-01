import type { Ad, CategoryDef, NewsArticle, SiteSettings } from '../types';
import { DEFAULT_CATEGORIES, DEFAULT_HOME_SECTIONS, DEFAULT_SETTINGS, normalizeCategory } from './defaults';

/** Accepts Firestore Timestamp, {seconds}, Date, ISO string or number → ms. */
export function toMs(v: any): number {
  if (v == null) return 0;
  if (typeof v === 'number') return v;
  if (typeof v === 'string') {
    const t = Date.parse(v);
    return Number.isNaN(t) ? 0 : t;
  }
  if (v instanceof Date) return v.getTime();
  if (typeof v.toMillis === 'function') return v.toMillis();
  if (typeof v.seconds === 'number') return v.seconds * 1000 + Math.floor((v.nanoseconds || 0) / 1e6);
  return 0;
}

const str = (v: any, d = '') => (typeof v === 'string' ? v : v == null ? d : String(v));
const num = (v: any, d = 0) => (typeof v === 'number' && Number.isFinite(v) ? v : Number(v) || d);
const bool = (v: any) => v === true;

export function normalizeArticle(id: string, d: Record<string, any>): NewsArticle {
  const createdAt = toMs(d.createdAt);
  const publishedAt = toMs(d.publishedAt) || createdAt;
  const r = d.reactions || {};
  return {
    id,
    title: str(d.title),
    summary: str(d.summary),
    content: str(d.content),
    titleEn: str(d.titleEn),
    summaryEn: str(d.summaryEn),
    contentEn: str(d.contentEn),
    authorEn: str(d.authorEn),
    imageCaptionEn: str(d.imageCaptionEn),
    enAuto: d.enAuto === true,
    enSrc: str(d.enSrc),
    contentEnSrc: str(d.contentEnSrc),
    category: normalizeCategory(d.category),
    tags: Array.isArray(d.tags) ? d.tags.map(String) : [],
    type: (['article', 'video', 'photo', 'opinion', 'live'].includes(d.type) ? d.type : 'article') as NewsArticle['type'],
    status: (['published', 'draft', 'scheduled'].includes(d.status) ? d.status : 'published') as NewsArticle['status'],
    imageUrl: str(d.imageUrl),
    imageCaption: str(d.imageCaption),
    imageCredit: str(d.imageCredit),
    gallery: Array.isArray(d.gallery)
      ? d.gallery.filter((g: any) => g && g.url).map((g: any) => ({ url: str(g.url), caption: str(g.caption), credit: str(g.credit) }))
      : [],
    videoUrl: str(d.videoUrl),
    author: str(d.author),
    authorDesignation: str(d.authorDesignation),
    reporterId: str(d.reporterId),
    district: str(d.district),
    upazila: str(d.upazila),
    publishedAt,
    createdAt,
    updatedAt: toMs(d.updatedAt) || createdAt,
    views: num(d.views),
    likes: num(d.likes),
    commentsCount: num(d.commentsCount),
    reactions: {
      like: num(r.like),
      love: num(r.love),
      wow: num(r.wow),
      sad: num(r.sad),
      angry: num(r.angry),
    },
    featured: bool(d.featured),
    breaking: bool(d.breaking),
    lead: bool(d.lead),
    pinned: bool(d.pinned),
    special: bool(d.special),
    seoTitle: str(d.seoTitle),
    seoDescription: str(d.seoDescription),
    ogImage: str(d.ogImage),
  };
}

export function normalizeSettings(d: Record<string, any> | null | undefined): SiteSettings {
  const s: any = { ...DEFAULT_SETTINGS };
  if (d) {
    for (const k of Object.keys(DEFAULT_SETTINGS) as (keyof SiteSettings)[]) {
      if (d[k] !== undefined && d[k] !== null) s[k] = d[k];
    }
  }
  // Legacy values from the previous site
  if (!d?.tagline || d.tagline === 'সংযুক্ত বিশ্বের জন্য স্বাধীন সাংবাদিকতা') s.tagline = DEFAULT_SETTINGS.tagline;
  if (!d?.siteName || ['কোরিজন২৪', 'CORIZON CHRONICLE'].includes(d.siteName)) s.siteName = DEFAULT_SETTINGS.siteName;
  s.homeSections = Array.isArray(d?.homeSections) && d!.homeSections.length ? d!.homeSections : DEFAULT_HOME_SECTIONS;
  s.tickerItems = Array.isArray(d?.tickerItems) ? d!.tickerItems : [];
  s.topStoryIds = Array.isArray(d?.topStoryIds) ? d!.topStoryIds : [];
  s.updatedAt = toMs(d?.updatedAt);
  return s as SiteSettings;
}

export function normalizeCategories(items: any): CategoryDef[] {
  if (!Array.isArray(items) || items.length === 0) return DEFAULT_CATEGORIES;
  return items
    .filter((c) => c && c.slug)
    .map((c, i) => ({
      slug: str(c.slug),
      nameBn: str(c.nameBn, c.slug),
      nameEn: str(c.nameEn, c.slug),
      order: num(c.order, i + 1),
      showInNav: c.showInNav !== false,
      showOnHome: c.showOnHome !== false,
      description: str(c.description),
    }))
    .sort((a, b) => a.order - b.order);
}

export function normalizeAd(id: string, d: Record<string, any>): Ad {
  return {
    id,
    name: str(d.name, 'Untitled'),
    slot: (d.slot || 'header_top') as Ad['slot'],
    kind: (['image', 'html', 'adsense'].includes(d.kind) ? d.kind : 'image') as Ad['kind'],
    imageUrl: str(d.imageUrl),
    mobileImageUrl: str(d.mobileImageUrl),
    linkUrl: str(d.linkUrl),
    altText: str(d.altText),
    html: str(d.html),
    adsenseSlot: str(d.adsenseSlot),
    device: (['all', 'desktop', 'mobile'].includes(d.device) ? d.device : 'all') as Ad['device'],
    active: d.active !== false,
    priority: num(d.priority, 0),
    startAt: d.startAt ? toMs(d.startAt) : null,
    endAt: d.endAt ? toMs(d.endAt) : null,
    newTab: d.newTab !== false,
    clicks: num(d.clicks),
    advertiser: str(d.advertiser),
    updatedAt: toMs(d.updatedAt),
  };
}
