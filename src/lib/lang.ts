// Server-only: reads the reader's language from the cookie and localizes data.
// In English mode, any Bangla news text without an English version is
// machine-translated (lib/translate.ts) and the result is saved onto the
// article in Firestore, so it is translated once and reused afterwards.
import 'server-only';
import { cookies } from 'next/headers';
import { after } from 'next/server';
import type { ArticleListItem, NewsArticle, SiteData } from '../types';
import { LANG_COOKIE, parseLang, tr, type Lang } from './i18n';
import { getSiteData } from './firestoreServer';
import { hashText, translateMany, translateMarkdown } from './translate';
import { getAdmin } from './firebaseAdmin';

export async function getLang(): Promise<Lang> {
  return parseLang((await cookies()).get(LANG_COOKIE)?.value);
}

const SECTION_EN: Record<string, string> = {
  lead: 'Top stories', latest: 'Latest', special: 'Special reports', video: 'Video', local: 'Across the country',
  ad: 'Advertisement', photo: 'Photos', popular: 'Most read',
};

const BANGLA = /[ঀ-৿]/;

/** Dictionary first (exact UI phrases), then machine translation for anything still in Bangla. */
async function toEnglish(values: string[]): Promise<string[]> {
  const viaDict = values.map((v) => tr('en', v));
  const machine = await translateMany(viaDict.map((v) => (BANGLA.test(v) ? v : '')));
  return viaDict.map((v, i) => (BANGLA.test(v) ? machine[i] || v : v));
}

/** Site data with category names, tagline, ticker and section titles in the reader's language. */
export async function getSite(): Promise<SiteData & { lang: Lang }> {
  const [data, lang] = await Promise.all([getSiteData(), getLang()]);
  if (lang === 'bn') return { ...data, lang };
  const s = data.settings;
  const ticker = s.tickerItems || [];
  const [tagline, tickerLabel, footerText, copyright, editorName, address, weatherCity, announcement, ...tickerTexts] = await toEnglish([
    s.tagline, s.tickerLabel, s.footerText, s.copyright, s.editorName, s.address, s.weatherCity, s.announcement,
    ...ticker.map((t) => t.text),
  ]);
  return {
    ...data,
    lang,
    categories: data.categories.map((c) => ({ ...c, nameBn: c.nameEn || c.nameBn })),
    settings: {
      ...s,
      siteName: s.siteNameEn || s.siteName,
      tagline, tickerLabel, footerText, copyright, editorName, address, weatherCity, announcement,
      tickerItems: ticker.map((t, i) => ({ ...t, text: tickerTexts[i] || t.text })),
      seoTitle: s.siteNameEn ? `${s.siteNameEn} | ${tagline}` : s.seoTitle,
      homeSections: s.homeSections.map((h) => ({
        ...h,
        title: h.kind === 'category' ? data.categories.find((c) => c.slug === h.category)?.nameEn || h.title : SECTION_EN[h.kind] || tr(lang, h.title),
      })),
    },
  };
}

// ── Articles ────────────────────────────────────────────────────────────────
const listSrc = (a: ArticleListItem) => hashText(`${a.title}\n${a.summary}\n${a.author}`);

/** Needs (re)translation: no English yet, or machine English made from older Bangla text. */
const needsList = (a: ArticleListItem) => !a.titleEn || (a.enAuto && a.enSrc !== listSrc(a));
// Machine-made body English is marked by contentEnSrc; editor-written English has none and is never replaced.
const needsBody = (a: NewsArticle) => !!a.content && (!a.contentEn || (!!a.contentEnSrc && a.contentEnSrc !== hashText(a.content)));

/** Save machine translations onto the articles after the response is sent (needs the Admin key). */
function persist(patches: Map<string, Record<string, unknown>>) {
  if (!patches.size) return;
  after(async () => {
    const admin = getAdmin();
    if (!admin) return;
    try {
      const db = admin.firestore();
      const entries = [...patches];
      for (let i = 0; i < entries.length; i += 400) {
        const batch = db.batch();
        for (const [id, p] of entries.slice(i, i + 400)) batch.set(db.doc(`news/${id}`), p, { merge: true });
        await batch.commit();
      }
    } catch (e) {
      console.error('[translate] could not save translations', String(e).slice(0, 200));
    }
  });
}

/** Swap in the English fields. Never mutates cached objects. */
export function localize<T extends ArticleListItem | NewsArticle>(a: T, lang: Lang): T {
  if (lang === 'bn') return a;
  const out = { ...a } as T & { content?: string; imageCaption?: string };
  if (a.titleEn) out.title = a.titleEn;
  if (a.summaryEn) out.summary = a.summaryEn;
  out.author = a.authorEn || tr(lang, a.author);
  if ('contentEn' in a && a.contentEn) out.content = a.contentEn;
  if ('imageCaptionEn' in a && a.imageCaptionEn) out.imageCaption = a.imageCaptionEn;
  return out;
}

/** English mode: translate titles/summaries/bylines that are missing, then localize. */
export async function localizeList<T extends ArticleListItem>(list: T[], lang: Lang): Promise<T[]> {
  if (lang === 'bn' || !list.length) return list;
  const need = list.filter(needsList);
  const fresh = new Map<string, Partial<ArticleListItem>>();
  if (need.length) {
    const res = await translateMany(need.flatMap((a) => [a.title, a.summary, a.author]));
    const patches = new Map<string, Record<string, unknown>>();
    need.forEach((a, i) => {
      const [title, summary, author] = res.slice(i * 3, i * 3 + 3);
      if (!title || title === a.title) return; // translation failed → keep Bangla, don't save
      const p = { titleEn: title, summaryEn: summary === a.summary ? '' : summary, authorEn: author === a.author ? '' : author, enAuto: true, enSrc: listSrc(a) };
      fresh.set(a.id, p);
      patches.set(a.id, p);
    });
    persist(patches);
  }
  return list.map((a) => localize({ ...a, ...(fresh.get(a.id) || {}) } as T, lang));
}

export const localizeAll = localizeList;

/** English mode for a full article: list fields + body + photo caption. */
export async function localizeArticle(a: NewsArticle, lang: Lang): Promise<NewsArticle> {
  if (lang === 'bn') return a;
  const [listed] = await localizeList([a], lang);
  if (!needsBody(a)) return listed; // English body already present (localize() swapped it in)

  const [content, [caption]] = await Promise.all([
    translateMarkdown(a.content),
    a.imageCaption && !a.imageCaptionEn ? translateMany([a.imageCaption]) : Promise.resolve([a.imageCaptionEn]),
  ]);
  const ok = content && content !== a.content;
  if (ok) {
    persist(new Map([[a.id, { contentEn: content, contentEnSrc: hashText(a.content), imageCaptionEn: caption || '' }]]));
  }
  return {
    ...listed,
    content: ok ? content : a.content,
    imageCaption: caption && caption !== a.imageCaption ? caption : a.imageCaption,
  } as NewsArticle;
}
