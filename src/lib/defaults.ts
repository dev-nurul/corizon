import type { AdSlot, CategoryDef, HomeSection, NewsArticle, SiteSettings } from '../types';

export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || 'https://corizon24.com').replace(/\/$/, '');

export const DEFAULT_CATEGORIES: CategoryDef[] = [
  { slug: 'bangladesh', nameBn: 'বাংলাদেশ', nameEn: 'Bangladesh', order: 1, showInNav: true, showOnHome: true },
  { slug: 'politics', nameBn: 'রাজনীতি', nameEn: 'Politics', order: 2, showInNav: true, showOnHome: true },
  { slug: 'saradesh', nameBn: 'সারাদেশ', nameEn: 'Country', order: 3, showInNav: true, showOnHome: true },
  { slug: 'international', nameBn: 'আন্তর্জাতিক', nameEn: 'International', order: 4, showInNav: true, showOnHome: true },
  { slug: 'economy', nameBn: 'অর্থনীতি', nameEn: 'Economy', order: 5, showInNav: true, showOnHome: true },
  { slug: 'sports', nameBn: 'খেলাধুলা', nameEn: 'Sports', order: 6, showInNav: true, showOnHome: true },
  { slug: 'entertainment', nameBn: 'বিনোদন', nameEn: 'Entertainment', order: 7, showInNav: true, showOnHome: true },
  { slug: 'technology', nameBn: 'প্রযুক্তি', nameEn: 'Technology', order: 8, showInNav: true, showOnHome: true },
  { slug: 'education', nameBn: 'শিক্ষা', nameEn: 'Education', order: 9, showInNav: true, showOnHome: true },
  { slug: 'jobs', nameBn: 'চাকরি', nameEn: 'Jobs', order: 10, showInNav: true, showOnHome: false },
  { slug: 'opinion', nameBn: 'মতামত', nameEn: 'Opinion', order: 11, showInNav: true, showOnHome: true },
  { slug: 'lifestyle', nameBn: 'জীবনযাপন', nameEn: 'Lifestyle', order: 12, showInNav: true, showOnHome: true },
];

/** Map legacy English category names (from the previous site) to slugs. */
const LEGACY_CATEGORY_MAP: Record<string, string> = {
  national: 'bangladesh',
  politics: 'politics',
  'tech & science': 'technology',
  tech: 'technology',
  business: 'economy',
  sports: 'sports',
  entertainment: 'entertainment',
  'health & lifestyle': 'lifestyle',
  health: 'lifestyle',
  international: 'international',
  world: 'international',
  opinion: 'opinion',
  education: 'education',
};

export function normalizeCategory(raw: string | undefined | null): string {
  if (!raw) return 'bangladesh';
  const key = String(raw).trim();
  const lower = key.toLowerCase();
  if (LEGACY_CATEGORY_MAP[lower]) return LEGACY_CATEGORY_MAP[lower];
  const byBn = DEFAULT_CATEGORIES.find((c) => c.nameBn === key);
  if (byBn) return byBn.slug;
  return lower.replace(/\s+/g, '-');
}

export const AD_SLOTS: { slot: AdSlot; label: string; size: string; hint: string }[] = [
  { slot: 'header_top', label: 'হেডার টপ ব্যানার', size: '970×90 · মোবাইল 300×100', hint: 'হেডারের উপরে, সব পেজে' },
  { slot: 'home_between_1', label: 'হোম – সেকশনের মাঝে ১', size: '970×90 / 728×90', hint: 'লিড স্টোরির পরে' },
  { slot: 'home_between_2', label: 'হোম – সেকশনের মাঝে ২', size: '970×90 / 728×90', hint: 'মাল্টিমিডিয়ার পরে' },
  { slot: 'home_between_3', label: 'হোম – সেকশনের মাঝে ৩', size: '970×90 / 728×90', hint: 'ক্যাটাগরি ব্লকের মাঝে' },
  { slot: 'sidebar_1', label: 'সাইডবার ১', size: '300×250', hint: 'আর্টিকেল ও ক্যাটাগরি সাইডবার উপরে' },
  { slot: 'sidebar_2', label: 'সাইডবার ২', size: '300×250 / 300×600', hint: 'সাইডবার নিচে' },
  { slot: 'article_top', label: 'আর্টিকেল – শিরোনামের উপরে', size: '728×90 · মোবাইল 320×100', hint: '' },
  { slot: 'article_inline', label: 'আর্টিকেল – লেখার ভেতরে', size: '300×250 / 728×90', hint: '৩য় অনুচ্ছেদের পরে' },
  { slot: 'article_bottom', label: 'আর্টিকেল – লেখার শেষে', size: '728×90', hint: 'সংশ্লিষ্ট খবরের আগে' },
  { slot: 'category_top', label: 'ক্যাটাগরি পেজ টপ', size: '970×90', hint: '' },
  { slot: 'footer_top', label: 'ফুটারের উপরে', size: '970×90', hint: '' },
  { slot: 'mobile_sticky', label: 'মোবাইল স্টিকি বটম', size: '360×60 / 320×50', hint: 'শুধু মোবাইলে, বন্ধ করা যায়' },
];

export const DEFAULT_HOME_SECTIONS: HomeSection[] = [
  { id: 'lead', kind: 'lead', title: 'প্রধান খবর', enabled: true },
  { id: 'ad1', kind: 'ad', title: 'বিজ্ঞাপন', enabled: true, adSlot: 'home_between_1' },
  { id: 'latest', kind: 'latest', title: 'সর্বশেষ', enabled: true, count: 9 },
  { id: 'special', kind: 'special', title: 'বিশেষ প্রতিবেদন', enabled: true, count: 4 },
  { id: 'video', kind: 'video', title: 'ভিডিও ও মাল্টিমিডিয়া', enabled: true, count: 5 },
  { id: 'ad2', kind: 'ad', title: 'বিজ্ঞাপন', enabled: true, adSlot: 'home_between_2' },
  { id: 'cat-bangladesh', kind: 'category', title: 'বাংলাদেশ', category: 'bangladesh', enabled: true, count: 5, layout: 'feature' },
  { id: 'local', kind: 'local', title: 'সারাদেশ', enabled: true, count: 6 },
  { id: 'cat-politics', kind: 'category', title: 'রাজনীতি', category: 'politics', enabled: true, count: 5, layout: 'feature' },
  { id: 'cat-international', kind: 'category', title: 'আন্তর্জাতিক', category: 'international', enabled: true, count: 5, layout: 'feature' },
  { id: 'cat-economy', kind: 'category', title: 'অর্থনীতি', category: 'economy', enabled: true, count: 4, layout: 'grid' },
  { id: 'ad3', kind: 'ad', title: 'বিজ্ঞাপন', enabled: true, adSlot: 'home_between_3' },
  { id: 'cat-sports', kind: 'category', title: 'খেলাধুলা', category: 'sports', enabled: true, count: 5, layout: 'feature' },
  { id: 'cat-entertainment', kind: 'category', title: 'বিনোদন', category: 'entertainment', enabled: true, count: 4, layout: 'grid' },
  { id: 'popular', kind: 'popular', title: 'সর্বাধিক পঠিত', enabled: true, count: 6 },
  { id: 'cat-technology', kind: 'category', title: 'প্রযুক্তি', category: 'technology', enabled: true, count: 4, layout: 'grid' },
  { id: 'cat-education', kind: 'category', title: 'শিক্ষা', category: 'education', enabled: true, count: 4, layout: 'list' },
  { id: 'cat-opinion', kind: 'category', title: 'মতামত', category: 'opinion', enabled: true, count: 4, layout: 'list' },
  { id: 'cat-lifestyle', kind: 'category', title: 'জীবনযাপন', category: 'lifestyle', enabled: true, count: 4, layout: 'grid' },
  { id: 'photo', kind: 'photo', title: 'ছবি', enabled: true, count: 5 },
];

export const DEFAULT_SETTINGS: SiteSettings = {
  siteName: 'করিজন২৪',
  siteNameEn: 'CORiZON24',
  tagline: 'দৃষ্টির বাহিরের সত্য',
  since: '2025',
  logoUrl: '/logo-header.png',
  announcement: '',
  announcementUrl: '',

  epaperUrl: '',
  englishUrl: '',
  liveUrl: '',
  showWeather: true,
  weatherCity: 'ঢাকা',
  weatherLat: 23.8103,
  weatherLon: 90.4125,

  tickerEnabled: true,
  tickerMode: 'scroll',
  tickerLabel: 'ব্রেকিং',
  tickerItems: [],
  tickerIncludeBreakingArticles: true,

  leadArticleId: '',
  topStoryIds: [],
  homeSections: DEFAULT_HOME_SECTIONS,
  latestCount: 9,

  showBottomNav: true,
  showMobileStickyAd: true,

  editorName: 'মো: মুজাহিদুল ইসলাম',
  publisherName: 'মো: মুজাহিদুল ইসলাম',
  address: 'ঢাকা, বাংলাদেশ',
  phone: '',
  email: 'info@corizon24.com',
  adEmail: 'ads@corizon24.com',
  footerText: 'করিজন২৪ একটি স্বাধীন অনলাইন সংবাদমাধ্যম — নিরপেক্ষ খবর ও সত্য উদ্‌ঘাটনে প্রতিশ্রুতিবদ্ধ।',
  copyright: '© করিজন২৪। সর্বস্বত্ব সংরক্ষিত।',
  facebookUrl: '',
  youtubeUrl: '',
  twitterUrl: '',
  instagramUrl: '',
  linkedinUrl: '',
  tiktokUrl: '',
  whatsappNumber: '',

  gaId: '',
  adsenseClient: 'ca-pub-8043867040311336',
  fbAppId: '',
  swgProductId: 'CAow87jIDA:openaccess',
  headScript: '',

  seoTitle: 'করিজন২৪ | দৃষ্টির বাহিরের সত্য',
  seoDescription: 'করিজন২৪ — বাংলাদেশের নির্ভরযোগ্য অনলাইন সংবাদমাধ্যম। বাংলাদেশ, রাজনীতি, সারাদেশ, আন্তর্জাতিক, অর্থনীতি, খেলাধুলা, বিনোদনসহ সর্বশেষ খবর।',
  seoKeywords: 'বাংলা খবর, বাংলাদেশ সংবাদ, করিজন২৪, Corizon24, সর্বশেষ খবর',
  ogImage: '/logo.png',

  updatedAt: 0,
};

export const EMPTY_REACTIONS = { like: 0, love: 0, wow: 0, sad: 0, angry: 0 };

export function blankArticle(): Omit<NewsArticle, 'id'> {
  const now = Date.now();
  return {
    title: '',
    summary: '',
    content: '',
    titleEn: '',
    summaryEn: '',
    contentEn: '',
    authorEn: '',
    imageCaptionEn: '',
    enAuto: false,
    enSrc: '',
    contentEnSrc: '',
    category: 'bangladesh',
    tags: [],
    type: 'article',
    status: 'draft',
    imageUrl: '',
    imageCaption: '',
    imageCredit: '',
    gallery: [],
    videoUrl: '',
    author: '',
    authorDesignation: '',
    reporterId: '',
    district: '',
    upazila: '',
    publishedAt: now,
    createdAt: now,
    updatedAt: now,
    views: 0,
    likes: 0,
    commentsCount: 0,
    reactions: { ...EMPTY_REACTIONS },
    featured: false,
    breaking: false,
    lead: false,
    pinned: false,
    special: false,
    seoTitle: '',
    seoDescription: '',
    ogImage: '',
  };
}
