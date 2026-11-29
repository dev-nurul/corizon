// Server-only Firestore access via the public REST API (rules apply as an
// unauthenticated reader). Results are wrapped in unstable_cache with tags so
// the admin panel can purge them instantly via /api/revalidate.
import 'server-only';
import { unstable_cache } from 'next/cache';
import firebaseConfig from '../../firebase-applet-config.json';
import type { Ad, ArticleListItem, NewsArticle, SiteData, StaticPage } from '../types';
import { normalizeAd, normalizeArticle, normalizeCategories, normalizeSettings, toMs } from './normalize';

const PROJECT_ID = firebaseConfig.projectId;
const API_KEY = firebaseConfig.apiKey;
const ROOT = `projects/${PROJECT_ID}/databases/(default)/documents`;
const BASE_URL = `https://firestore.googleapis.com/v1/${ROOT}`;
const REVALIDATE = 60;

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

async function getDoc(path: string): Promise<Record<string, any> | null> {
  try {
    const res = await fetch(`${BASE_URL}/${path}?key=${API_KEY}`, { cache: 'no-store' });
    if (!res.ok) return null;
    const doc = await res.json();
    return doc.fields ? decodeFields(doc.fields) : {};
  } catch {
    return null;
  }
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
    throw new Error(`Firestore query failed (${res.status}): ${text.slice(0, 300)}`);
  }
  const rows = await res.json();
  return (rows as any[])
    .filter((r) => r.document)
    .map((r) => ({ id: docId(r.document.name), data: decodeFields(r.document.fields || {}) }));
}

async function listCollection(collectionId: string, pageSize = 300): Promise<{ id: string; data: Record<string, any> }[]> {
  try {
    const res = await fetch(`${BASE_URL}/${collectionId}?key=${API_KEY}&pageSize=${pageSize}`, { cache: 'no-store' });
    if (!res.ok) return [];
    const json = await res.json();
    return (json.documents || []).map((d: any) => ({ id: docId(d.name), data: decodeFields(d.fields || {}) }));
  } catch {
    return [];
  }
}

// ── Article queries ──────────────────────────────────────────────────────────
const LIST_FIELDS = [
  'title', 'summary', 'category', 'tags', 'type', 'status', 'imageUrl', 'imageCaption', 'imageCredit',
  'videoUrl', 'author', 'authorDesignation', 'reporterId', 'district', 'upazila', 'publishedAt', 'createdAt',
  'updatedAt', 'views', 'likes', 'featured', 'breaking', 'lead', 'pinned', 'special', 'gallery',
];

const select = { fields: LIST_FIELDS.map((f) => ({ fieldPath: f })) };

function isLive(a: NewsArticle, now: number) {
  return a.status !== 'draft' && a.publishedAt <= now;
}

function toList(rows: { id: string; data: Record<string, any> }[]): ArticleListItem[] {
  const now = Date.now();
  return rows.map((r) => normalizeArticle(r.id, r.data)).filter((a) => isLive(a, now)).map(stripContent);
}

function stripContent(a: NewsArticle): ArticleListItem {
  const { content: _c, ...rest } = a;
  return rest;
}

/**
 * Latest published articles. Uses `publishedAt` and falls back to `createdAt`
 * ordering for legacy documents that predate the redesign.
 */
async function fetchLatest(limit: number): Promise<ArticleListItem[]> {
  const nowIso = new Date().toISOString();
  try {
    const rows = await runQuery({
      from: [{ collectionId: 'news' }],
      select,
      where: {
        compositeFilter: {
          op: 'AND',
          filters: [
            { fieldFilter: { field: { fieldPath: 'status' }, op: 'EQUAL', value: { stringValue: 'published' } } },
            { fieldFilter: { field: { fieldPath: 'publishedAt' }, op: 'LESS_THAN_OR_EQUAL', value: { timestampValue: nowIso } } },
          ],
        },
      },
      orderBy: [{ field: { fieldPath: 'publishedAt' }, direction: 'DESCENDING' }],
      limit,
    });
    const articles = toList(rows);
    if (articles.length > 0) return articles;
  } catch (e) {
    console.error('[firestore] latest by publishedAt failed', e);
  }
  try {
    const rows = await runQuery({
      from: [{ collectionId: 'news' }],
      select,
      orderBy: [{ field: { fieldPath: 'createdAt' }, direction: 'DESCENDING' }],
      limit,
    });
    return toList(rows).sort((a, b) => b.publishedAt - a.publishedAt).slice(0, limit);
  } catch (e) {
    console.error('[firestore] latest by createdAt failed', e);
    return [];
  }
}

export const listLatest = unstable_cache(fetchLatest, ['news-latest-v2'], { revalidate: REVALIDATE, tags: ['news'] });

async function fetchByField(field: 'category' | 'district' | 'upazila' | 'tags' | 'type', value: string, limit: number, offset: number): Promise<ArticleListItem[]> {
  const op = field === 'tags' ? 'ARRAY_CONTAINS' : 'EQUAL';
  try {
    const rows = await runQuery({
      from: [{ collectionId: 'news' }],
      select,
      where: { fieldFilter: { field: { fieldPath: field }, op, value: { stringValue: value } } },
      orderBy: [{ field: { fieldPath: 'publishedAt' }, direction: 'DESCENDING' }],
      offset,
      limit: limit + 5,
    });
    const list = toList(rows);
    if (list.length > 0 || offset > 0) return list.slice(0, limit);
  } catch {
    // Composite index missing — fall through to in-memory filtering.
  }
  const latest = await listLatest(500);
  return latest
    .filter((a) => {
      if (field === 'tags') return a.tags.includes(value);
      if (field === 'category') return a.category === value;
      return (a as any)[field] === value;
    })
    .slice(offset, offset + limit);
}

export const listByField = unstable_cache(fetchByField, ['news-by-field-v2'], { revalidate: REVALIDATE, tags: ['news'] });

export async function listByCategory(slug: string, limit = 20, offset = 0) {
  return listByField('category', slug, limit, offset);
}

async function fetchArticle(id: string): Promise<NewsArticle | null> {
  if (!id || id.includes('/')) return null;
  const data = await getDoc(`news/${encodeURIComponent(id)}`);
  if (!data) return null;
  const a = normalizeArticle(id, data);
  if (!isLive(a, Date.now())) return null;
  return a;
}

export const getNewsById = unstable_cache(fetchArticle, ['news-by-id-v2'], { revalidate: REVALIDATE, tags: ['news'] });

// ── Site data ────────────────────────────────────────────────────────────────
async function fetchSiteData(): Promise<SiteData> {
  const [global, cats, adRows, pageRows] = await Promise.all([
    getDoc('siteSettings/global'),
    getDoc('siteSettings/categories'),
    listCollection('ads', 300),
    listCollection('pages', 100),
  ]);
  const ads: Ad[] = adRows.map((r) => normalizeAd(r.id, r.data)).filter((a) => a.active);
  return {
    settings: normalizeSettings(global),
    categories: normalizeCategories(cats?.items),
    ads,
    pages: pageRows
      .map((r) => ({
        slug: r.id,
        title: String(r.data.title || r.id),
        showInFooter: r.data.showInFooter !== false,
        order: Number(r.data.order) || 0,
      }))
      .sort((a, b) => a.order - b.order),
  };
}

export const getSiteData = unstable_cache(fetchSiteData, ['site-data-v2'], { revalidate: REVALIDATE, tags: ['site'] });

async function fetchPage(slug: string): Promise<StaticPage | null> {
  const d = await getDoc(`pages/${encodeURIComponent(slug)}`);
  if (!d) return null;
  return {
    slug,
    title: String(d.title || slug),
    content: String(d.content || ''),
    showInFooter: d.showInFooter !== false,
    order: Number(d.order) || 0,
    updatedAt: toMs(d.updatedAt),
  };
}

export const getPage = unstable_cache(fetchPage, ['page-v2'], { revalidate: REVALIDATE, tags: ['site'] });
