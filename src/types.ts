// ─────────────────────────────────────────────────────────────────────────────
// Corizon24 data model. All timestamps are normalised to epoch milliseconds
// (number) once they leave Firestore so server and client code agree.
// ─────────────────────────────────────────────────────────────────────────────

export type ArticleStatus = 'published' | 'draft' | 'scheduled';
export type ArticleType = 'article' | 'video' | 'photo' | 'opinion' | 'live';

export interface Reactions {
  like: number;
  love: number;
  wow: number;
  sad: number;
  angry: number;
}

export interface GalleryImage {
  url: string;
  caption?: string;
  credit?: string;
}

export interface NewsArticle {
  id: string;
  title: string;
  /** Short description / subtitle shown under the headline. */
  summary: string;
  /** Markdown body. */
  content: string;
  /** Optional English version (shown when a reader switches to English). */
  titleEn: string;
  summaryEn: string;
  contentEn: string;
  /** English byline / caption (machine-translated). */
  authorEn: string;
  imageCaptionEn: string;
  /** true when the English fields were machine-translated (editor-written English is never overwritten). */
  enAuto: boolean;
  /** Hash of the Bangla title+summary / body the English was made from — re-translate when it changes. */
  enSrc: string;
  contentEnSrc: string;
  /** Category slug (e.g. "bangladesh"). Legacy English names are normalised. */
  category: string;
  tags: string[];
  type: ArticleType;
  status: ArticleStatus;

  imageUrl: string;
  imageCaption: string;
  imageCredit: string;
  gallery: GalleryImage[];
  videoUrl: string;

  author: string;
  authorDesignation: string;
  reporterId: string;

  district: string;
  upazila: string;

  /** Publish time (ms). For scheduled posts this is in the future. */
  publishedAt: number;
  createdAt: number;
  updatedAt: number;

  views: number;
  likes: number;
  commentsCount: number;
  reactions: Reactions;

  featured: boolean; // "top stories" left column
  breaking: boolean;
  lead: boolean; // main lead story
  pinned: boolean; // pinned to top of lists
  special: boolean; // special reports section

  seoTitle: string;
  seoDescription: string;
  ogImage: string;
}

export type ArticleListItem = Omit<NewsArticle, 'content'> & { content?: string };

export interface CategoryDef {
  slug: string;
  nameBn: string;
  nameEn: string;
  order: number;
  showInNav: boolean;
  showOnHome: boolean;
  description?: string;
}

export interface Reporter {
  id: string;
  name: string;
  designation: string;
  photoUrl: string;
  bio: string;
  email: string;
  active: boolean;
}

export type AdSlot =
  | 'header_top' // 970x90 desktop / 300x100 mobile
  | 'home_between_1'
  | 'home_between_2'
  | 'home_between_3'
  | 'sidebar_1' // 300x250
  | 'sidebar_2'
  | 'article_top'
  | 'article_inline' // in-content
  | 'article_bottom'
  | 'mobile_sticky' // 360x60 sticky bottom
  | 'category_top'
  | 'footer_top';

export type AdKind = 'image' | 'html' | 'adsense';
export type AdDevice = 'all' | 'desktop' | 'mobile';

export interface Ad {
  id: string;
  name: string;
  slot: AdSlot;
  kind: AdKind;
  /** Desktop creative (jpg/png/webp/gif). GIFs are served untouched so they animate. */
  imageUrl: string;
  /** Optional separate mobile creative. Falls back to imageUrl. */
  mobileImageUrl: string;
  linkUrl: string;
  altText: string;
  html: string;
  adsenseSlot: string;
  device: AdDevice;
  active: boolean;
  priority: number;
  startAt: number | null;
  endAt: number | null;
  newTab: boolean;
  clicks: number;
  advertiser: string;
  updatedAt: number;
}

export type HomeSectionKind =
  | 'lead'
  | 'latest'
  | 'special'
  | 'video'
  | 'local'
  | 'category'
  | 'ad'
  | 'photo'
  | 'popular';

export interface HomeSection {
  id: string;
  kind: HomeSectionKind;
  title: string;
  enabled: boolean;
  /** For kind = category */
  category?: string;
  /** For kind = ad */
  adSlot?: AdSlot;
  count?: number;
  layout?: 'grid' | 'feature' | 'list';
}

export interface TickerItem {
  id: string;
  text: string;
  url: string;
  expiresAt: number | null;
}

export interface SiteSettings {
  siteName: string;
  siteNameEn: string;
  tagline: string;
  since: string;
  logoUrl: string;
  announcement: string;
  announcementUrl: string;

  // Utility bar links
  epaperUrl: string;
  englishUrl: string;
  liveUrl: string;
  showWeather: boolean;
  weatherCity: string;
  weatherLat: number;
  weatherLon: number;

  // Breaking ticker
  tickerEnabled: boolean;
  tickerMode: 'scroll' | 'manual';
  tickerLabel: string;
  tickerItems: TickerItem[];
  tickerIncludeBreakingArticles: boolean;

  // Homepage
  leadArticleId: string;
  topStoryIds: string[];
  homeSections: HomeSection[];
  latestCount: number;

  // Mobile
  showBottomNav: boolean;
  showMobileStickyAd: boolean;

  // Footer / organisation
  editorName: string;
  publisherName: string;
  address: string;
  phone: string;
  email: string;
  adEmail: string;
  footerText: string;
  copyright: string;
  facebookUrl: string;
  youtubeUrl: string;
  twitterUrl: string;
  instagramUrl: string;
  linkedinUrl: string;
  tiktokUrl: string;
  whatsappNumber: string;

  // Integrations
  gaId: string;
  adsenseClient: string;
  fbAppId: string;
  swgProductId: string;
  headScript: string;

  // SEO defaults
  seoTitle: string;
  seoDescription: string;
  seoKeywords: string;
  ogImage: string;

  updatedAt: number;
}

export interface StaticPage {
  slug: string;
  title: string;
  content: string;
  showInFooter: boolean;
  order: number;
  updatedAt: number;
}

export interface MediaItem {
  id: string;
  url: string;
  type: 'image' | 'video' | 'gif';
  name: string;
  width: number;
  height: number;
  bytes: number;
  createdAt: number;
}

export interface AdminUser {
  email: string;
  role: 'admin' | 'editor';
  name: string;
  addedAt: number;
}

export interface SiteData {
  lang: 'bn' | 'en';
  settings: SiteSettings;
  categories: CategoryDef[];
  ads: Ad[];
  pages: Pick<StaticPage, 'slug' | 'title' | 'showInFooter' | 'order'>[];
}
