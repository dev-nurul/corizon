// Server-only: reads the reader's language from the cookie and localizes data.
import 'server-only';
import { cookies } from 'next/headers';
import type { ArticleListItem, NewsArticle, SiteData } from '../types';
import { LANG_COOKIE, parseLang, tr, type Lang } from './i18n';
import { getSiteData } from './firestoreServer';

export async function getLang(): Promise<Lang> {
  return parseLang((await cookies()).get(LANG_COOKIE)?.value);
}

const SECTION_EN: Record<string, string> = {
  lead: 'Top stories', latest: 'Latest', special: 'Special reports', video: 'Video', local: 'Across the country',
  ad: 'Advertisement', photo: 'Photos', popular: 'Most read',
};

/** Site data with category names, tagline and section titles in the reader's language. */
export async function getSite(): Promise<SiteData & { lang: Lang }> {
  const [data, lang] = await Promise.all([getSiteData(), getLang()]);
  if (lang === 'bn') return { ...data, lang };
  const s = data.settings;
  return {
    ...data,
    lang,
    categories: data.categories.map((c) => ({ ...c, nameBn: c.nameEn || c.nameBn })),
    settings: {
      ...s,
      siteName: s.siteNameEn || s.siteName,
      tagline: tr(lang, s.tagline),
      tickerLabel: tr(lang, s.tickerLabel),
      footerText: tr(lang, s.footerText),
      copyright: tr(lang, s.copyright),
      editorName: tr(lang, s.editorName),
      address: tr(lang, s.address),
      weatherCity: tr(lang, s.weatherCity),
      seoTitle: s.siteNameEn ? `${s.siteNameEn} | ${tr(lang, s.tagline)}` : s.seoTitle,
      homeSections: s.homeSections.map((h) => ({
        ...h,
        title: h.kind === 'category' ? data.categories.find((c) => c.slug === h.category)?.nameEn || h.title : SECTION_EN[h.kind] || tr(lang, h.title),
      })),
    },
  };
}

export function localize<T extends ArticleListItem | NewsArticle>(a: T, lang: Lang): T {
  if (lang === 'bn') return a;
  const out = { ...a } as T & { content?: string };
  if (a.titleEn) out.title = a.titleEn;
  if (a.summaryEn) out.summary = a.summaryEn;
  if ('contentEn' in a && a.contentEn) out.content = a.contentEn;
  out.author = tr(lang, a.author);
  return out;
}

export const localizeAll = <T extends ArticleListItem>(list: T[], lang: Lang) => (lang === 'bn' ? list : list.map((a) => localize(a, lang)));
