// Server-only Firestore access via the public REST API (rules apply as an
// unauthenticated reader). Results are wrapped in unstable_cache with tags so
// the admin panel can purge them instantly via /api/revalidate.
import 'server-only';
import { unstable_cache } from 'next/cache';
import firebaseConfig from './firebaseConfig';
import type { Ad, ArticleListItem, NewsArticle, SiteData, StaticPage } from '../types';
import { normalizeAd, normalizeArticle, normalizeCategories, normalizeSettings, toMs } from './normalize';

const PROJECT_ID = firebaseConfig.projectId;
const API_KEY = firebaseConfig.apiKey;
const ROOT = `projects/${PROJECT_ID}/databases/(default)/documents`;
const BASE_URL = `https://firestore.googleapis.com/v1/${ROOT}`;
/**
 * Firestore free tier = 50,000 reads/day. Everything public is served from ONE
 * shared, tagged cache of the latest POOL_SIZE articles that refreshes at most
 * every POOL_TTL seconds (and instantly when an editor saves, via
 * /api/revalidate). A failed fetch is never cached: we fall back to the last
 * good copy, so readers never see an empty site.
 */
const POOL_SIZE = 250;
const POOL_TTL = 1800; // 30 min
const SITE_TTL = 1800;
const DOC_TTL = 3600;

export class FirestoreUnavailable extends Error {}

// ── REST value codec ─────────────────────────────────────────────────────────
type FsValue = Record<string, any>;

export function decodeValue(v: FsValue | undefined): any {
  if (!v) return undefined;
  if ('stringValue' in v) return v.stringValue;
  if ('integerValue' in v) return Number(v.integerValue);
  if ('doubleValue' in v) return Number(v.doubleValue);
  if ('booleanValue' in v) return v.booleanValue;
  if ('timestampValue' in v) return Date.parse(v.timestampValue);
  if ('nullValue' in v) return null;
  if ('mapValue' in v) return decodeFields(v.mapValue.fields || {});
  if ('arrayValue' in v) return (v.arrayValue.values || []).map(decodeValue);
  if ('referenceValue' in v) return v.referenceValue;
  if ('geoPointValue' in v) return v.geoPointValue;
  return undefined;
}

export function decodeFields(fields: Record<string, FsValue>): Record<string, any> {
  const out: Record<string, any> = {};
  for (const [k, v] of Object.entries(fields || {})) out[k] = decodeValue(v);
  return out;
}

const docId = (name: string) => name.substring(name.lastIndexOf('/') + 1);

/** Returns null only when the document truly does not exist; throws on quota/network errors. */
async function getDoc(path: string): Promise<Record<string, any> | null> {
  const res = await fetch(`${BASE_URL}/${path}?key=${API_KEY}`, { cache: 'no-store' });
  if (res.status === 404) return null;
  if (!res.ok) throw new FirestoreUnavailable(`GET ${path} → ${res.status}`);
  const doc = await res.json();
  return doc.fields ? decodeFields(doc.fields) : {};
}

async function runQuery(structuredQuery: Record<string, any>): Promise<{ id: string; data: Record<string, any> }[]> {
  const res = await fetch(`${BASE_URL}:runQuery?key=${API_KEY}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ structuredQuery }),
    cache: 'no-store',
  });
  if (!res.ok) {
    const text = await res.text().catch(() => '');
    throw new FirestoreUnavailable(`Firestore query failed (${res.status}): ${text.slice(0, 300)}`);
  }
  const rows = await res.json();
  return (rows as any[])
    .filter((r) => r.document)
    .map((r) => ({ id: docId(r.document.name), data: decodeFields(r.document.fields || {}) }));
}

async function listCollection(collectionId: string, pageSize = 300): Promise<{ id: string; data: Record<string, any> }[]> {
  const res = await fetch(`${BASE_URL}/${collectionId}?key=${API_KEY}&pageSize=${pageSize}`, { cache: 'no-store' });
  if (!res.ok) throw new FirestoreUnavailable(`LIST ${collectionId} → ${res.status}`);
  const json = await res.json();
  return (json.documents || []).map((d: any) => ({ id: docId(d.name), data: decodeFields(d.fields || {}) }));
}

// ── Article pool ─────────────────────────────────────────────────────────────
const LIST_FIELDS = [
  'title', 'summary', 'titleEn', 'summaryEn', 'authorEn', 'enAuto', 'enSrc', 'category', 'tags', 'type', 'status', 'imageUrl', 'imageCaption', 'imageCredit',
  'videoUrl', 'author', 'authorDesignation', 'reporterId', 'district', 'upazila', 'publishedAt', 'createdAt',
  'updatedAt', 'views', 'likes', 'featured', 'breaking', 'lead', 'pinned', 'special', 'gallery',
];
const select = { fields: LIST_FIELDS.map((f) => ({ fieldPath: f })) };

function isLive(a: { status: string; publishedAt: number }, now: number) {
  return a.status !== 'draft' && a.publishedAt <= now;
}

function stripContent(a: NewsArticle): ArticleListItem {
  const { content: _c, ...rest } = a;
  return rest;
}

const toItems = (rows: { id: string; data: Record<string, any> }[]) => rows.map((r) => stripContent(normalizeArticle(r.id, r.data)));

/**
 * Newest POOL_SIZE articles INCLUDING scheduled/draft ones; liveness is
 * checked at read time so scheduled posts go live on time without a refetch.
 * Throws on failure so the cache never stores an empty result.
 */
async function fetchPool(size: number = POOL_SIZE): Promise<ArticleListItem[]> {
  const rows = await runQuery({
    from: [{ collectionId: 'news' }],
    select,
    orderBy: [{ field: { fieldPath: 'publishedAt' }, direction: 'DESCENDING' }],
    limit: size,
  });
  if (rows.length > 0) return toItems(rows);
  // Legacy documents without publishedAt.
  const legacy = await runQuery({
    from: [{ collectionId: 'news' }],
    select,
    orderBy: [{ field: { fieldPath: 'createdAt' }, direction: 'DESCENDING' }],
    limit: size,
  });
  return toItems(legacy).sort((a, b) => b.publishedAt - a.publishedAt);
}

const cachedPool = unstable_cache(() => fetchPool(POOL_SIZE), ['news-pool-v5'], { revalidate: POOL_TTL, tags: ['news'] });

/**
 * Archive list for deep pagination (older pages of Latest / a category / district).
 * Loaded only when someone pages past the main pool; refreshed every 6 h and NOT
 * purged on each editor save (new stories are always in the main pool), so it
 * costs at most ~DEEP_SIZE reads a few times a day. Needs no composite indexes.
 */
const DEEP_SIZE = 1000;
const DEEP_TTL = 6 * 3600;
const cachedDeep = unstable_cache(() => fetchPool(DEEP_SIZE), ['news-deep-v1'], { revalidate: DEEP_TTL, tags: ['news-deep'] });
let lastDeep: ArticleListItem[] | null = null;

async function getDeep(): Promise<ArticleListItem[]> {
  try {
    lastDeep = await cachedDeep();
    return lastDeep;
  } catch (e) {
    console.error('[firestore] archive fetch failed', String(e).slice(0, 200));
    return lastDeep || getPool();
  }
}

// Last successful copy per server instance — used if Firestore is unavailable.
let lastPool: ArticleListItem[] | null = null;

async function getPool(): Promise<ArticleListItem[]> {
  try {
    const p = await cachedPool();
    lastPool = p;
    return p;
  } catch (e) {
    console.error('[firestore] pool fetch failed, serving last good copy', e);
    if (lastPool) return lastPool;
    // No copy at all: throw so ISR keeps serving the previously generated page.
    throw e;
  }
}

async function livePool(): Promise<ArticleListItem[]> {
  const now = Date.now();
  return (await getPool()).filter((a) => isLive(a, now));
}

/** Latest published articles (shared pool; the archive list only when paging past it). */
export async function listLatest(limit: number): Promise<ArticleListItem[]> {
  const pool = await getPool();
  const now = Date.now();
  const live = pool.filter((a) => isLive(a, now));
  if (limit <= live.length || pool.length < POOL_SIZE) return live.slice(0, limit);
  return (await getDeep()).filter((a) => isLive(a, now)).slice(0, limit);
}

type Field = 'category' | 'district' | 'upazila' | 'tags' | 'type';

function matches(a: ArticleListItem, field: Field, value: string) {
  if (field === 'tags') return a.tags.includes(value);
  return (a as any)[field] === value;
}

/** Only used for deep pagination beyond the pool. Needs the composite indexes in firestore.indexes.json. */
async function fetchIndexed(field: Field, value: string, limit: number, offset: number): Promise<ArticleListItem[]> {
  const rows = await runQuery({
    from: [{ collectionId: 'news' }],
    select,
    where: { fieldFilter: { field: { fieldPath: field }, op: field === 'tags' ? 'ARRAY_CONTAINS' : 'EQUAL', value: { stringValue: value } } },
    orderBy: [{ field: { fieldPath: 'publishedAt' }, direction: 'DESCENDING' }],
    offset,
    limit,
  });
  return toItems(rows);
}

let indexedDisabledUntil = 0;
const cachedIndexed = unstable_cache(fetchIndexed, ['news-indexed-v4'], { revalidate: POOL_TTL, tags: ['news'] });

export async function listByField(field: Field, value: string, limit: number, offset = 0): Promise<ArticleListItem[]> {
  const pool = await getPool();
  const now = Date.now();
  const inPool = pool.filter((a) => isLive(a, now) && matches(a, field, value));
  const poolIsComplete = pool.length < POOL_SIZE; // whole collection fits in the pool
  if (offset + limit <= inPool.length || poolIsComplete) return inPool.slice(offset, offset + limit);
  // Older pages: the archive list covers the newest DEEP_SIZE articles without any index.
  const deep = await getDeep();
  const inDeep = deep.filter((a) => isLive(a, now) && matches(a, field, value));
  if (offset + limit <= inDeep.length || deep.length < DEEP_SIZE || now < indexedDisabledUntil) return inDeep.slice(offset, offset + limit);
  try {
    const rows = await cachedIndexed(field, value, limit + 10, offset);
    return rows.filter((a) => isLive(a, now)).slice(0, limit);
  } catch (e) {
    // Usually a missing composite index (deploy firestore.indexes.json). Stop retrying for a while.
    indexedDisabledUntil = now + POOL_TTL * 1000;
    console.error('[firestore] indexed query failed, using pool for 30 min:', String(e).slice(0, 200));
    return inDeep.slice(offset, offset + limit);
  }
}

export async function listByCategory(slug: string, limit = 20, offset = 0) {
  return listByField('category', slug, limit, offset);
}

// ── Single article ───────────────────────────────────────────────────────────
async function fetchArticle(id: string): Promise<NewsArticle | null> {
  if (!id || id.includes('/')) return null;
  const data = await getDoc(`news/${encodeURIComponent(id)}`); // throws on quota errors → not cached
  return data ? normalizeArticle(id, data) : null;
}

const cachedArticle = unstable_cache(fetchArticle, ['news-by-id-v4'], { revalidate: DOC_TTL, tags: ['news'] });
const lastArticles = new Map<string, NewsArticle>();

export async function getNewsById(id: string): Promise<NewsArticle | null> {
  let a: NewsArticle | null;
  try {
    a = await cachedArticle(id);
    if (a) {
      lastArticles.set(id, a);
      if (lastArticles.size > 300) lastArticles.delete(lastArticles.keys().next().value as string);
    }
  } catch (e) {
    a = lastArticles.get(id) || null;
    if (!a) throw e; // error page (not 404), previous ISR page keeps being served
  }
  return a && isLive(a, Date.now()) ? a : null;
}

// ── Site data ────────────────────────────────────────────────────────────────
async function fetchSiteData(): Promise<SiteData> {
  const [global, cats, adRows, pageRows] = await Promise.all([
    getDoc('siteSettings/global'),
    getDoc('siteSettings/categories'),
    listCollection('ads', 300),
    listCollection('pages', 100),
  ]);
  return {
    lang: 'bn',
    settings: normalizeSettings(global),
    categories: normalizeCategories(cats?.items),
    ads: adRows.map((r) => normalizeAd(r.id, r.data)).filter((a) => a.active),
    pages: pageRows
      .map((r) => ({ slug: r.id, title: String(r.data.title || r.id), showInFooter: r.data.showInFooter !== false, order: Number(r.data.order) || 0 }))
      .sort((a, b) => a.order - b.order),
  };
}

const cachedSiteData = unstable_cache(fetchSiteData, ['site-data-v4'], { revalidate: SITE_TTL, tags: ['site'] });
let lastSite: SiteData | null = null;

export async function getSiteData(): Promise<SiteData> {
  try {
    lastSite = await cachedSiteData();
    return lastSite;
  } catch (e) {
    console.error('[firestore] site data failed, using last good / defaults', e);
    // Defaults are returned but NOT cached, so the real settings come back on the next request.
    return lastSite || { lang: 'bn', settings: normalizeSettings(null), categories: normalizeCategories(null), ads: [], pages: [] };
  }
}

async function fetchPage(slug: string): Promise<StaticPage | null> {
  const d = await getDoc(`pages/${encodeURIComponent(slug)}`);
  if (!d) return null;
  return { slug, title: String(d.title || slug), content: String(d.content || ''), showInFooter: d.showInFooter !== false, order: Number(d.order) || 0, updatedAt: toMs(d.updatedAt) };
}

export const getPage = unstable_cache(fetchPage, ['page-v4'], { revalidate: DOC_TTL, tags: ['site'] });
