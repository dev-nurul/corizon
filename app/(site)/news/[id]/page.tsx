import React from 'react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ChevronRight, MapPin, Clock } from 'lucide-react';
import { getNewsById, getSiteData, listByCategory, listLatest } from '../../../../src/lib/firestoreServer';
import { SITE_URL } from '../../../../src/lib/defaults';
import { renderMarkdown, plainText } from '../../../../src/lib/markdown';
import { readingTime } from '../../../../src/lib/bangla';
import { formatDateL, num, tr } from '../../../../src/lib/i18n';
import { getLang, getSite, localizeArticle, localizeAll } from '../../../../src/lib/lang';
import { img, srcSet, youtubeId } from '../../../../src/lib/image';
import AdSlot from '../../../../src/components/site/AdSlot';
import { GridCard, ListItem, SectionTitle, catName } from '../../../../src/components/site/Cards';
import { ShareBar, Reactions, ViewPing } from '../../../../src/components/site/ArticleTools';
import { Tx } from '../../../../src/components/site/SiteProvider';

export const revalidate = 60;

interface Props {
  params: Promise<{ id: string }>;
}

const abs = (u: string) => (u?.startsWith('http') ? u : `${SITE_URL}${u?.startsWith('/') ? '' : '/'}${u || 'logo.png'}`);

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  const [a, data, lang] = await Promise.all([getNewsById(decodeURIComponent(id)), getSiteData(), getLang()]);
  if (!a) return { title: 'সংবাদ পাওয়া যায়নি', robots: { index: false } };
  const en = lang === 'en' && !!a.titleEn;
  const url = `${SITE_URL}/news/${a.id}`;
  const title = en ? a.titleEn : a.seoTitle || a.title;
  const description = en ? a.summaryEn || plainText(a.contentEn, 160) : a.seoDescription || a.summary || plainText(a.content, 160);
  const image = a.ogImage || a.imageUrl || data.settings.ogImage || '/logo.png';
  return {
    title,
    description,
    keywords: [...a.tags, catName(data.categories, a.category), data.settings.siteName],
    authors: a.author ? [{ name: a.author }] : undefined,
    alternates: { canonical: url },
    openGraph: {
      type: 'article',
      title,
      description,
      url,
      siteName: data.settings.siteName,
      locale: 'bn_BD',
      images: [{ url: abs(img(image, 1200)), width: 1200, height: 675, alt: a.title }],
      publishedTime: new Date(a.publishedAt).toISOString(),
      modifiedTime: new Date(a.updatedAt).toISOString(),
      authors: a.author ? [a.author] : undefined,
      section: catName(data.categories, a.category),
      tags: a.tags,
    },
    twitter: { card: 'summary_large_image', title, description, images: [abs(img(image, 1200))] },
  };
}

export default async function ArticlePage({ params }: Props) {
  const { id } = await params;
  const raw = await getNewsById(decodeURIComponent(id));
  if (!raw) notFound();

  const [data, rawLatest, rawSameCat] = await Promise.all([getSite(), listLatest(40), listByCategory(raw.category, 12)]);
  const lang = data.lang;
  const article = await localizeArticle(raw, lang);
  const latest = await localizeAll(rawLatest, lang);
  const sameCat = await localizeAll(rawSameCat, lang);
  const { categories, settings } = data;
  const cat = categories.find((c) => c.slug === article.category);
  const catLabel = cat?.nameBn || article.category;
  const url = `${SITE_URL}/news/${article.id}`;

  const related = sameCat.filter((a) => a.id !== article.id).slice(0, 6);
  const latestSide = latest.filter((a) => a.id !== article.id).slice(0, 6);
  const popular = [...latest].filter((a) => a.id !== article.id).sort((a, b) => b.views - a.views).slice(0, 5);

  const { blocks } = renderMarkdown(article.content, article.title);
  const splitAt = Math.min(3, blocks.length);
  const firstHtml = blocks.slice(0, splitAt).join('');
  const restHtml = blocks.slice(splitAt).join('');
  const yt = youtubeId(article.videoUrl);
  const updated = article.updatedAt - article.publishedAt > 10 * 60_000;

  const ld = {
    '@context': 'https://schema.org',
    '@type': 'NewsArticle',
    headline: article.title.slice(0, 110),
    description: article.summary,
    image: article.imageUrl ? [img(article.imageUrl, 1200)] : [`${SITE_URL}/logo.png`],
    datePublished: new Date(article.publishedAt).toISOString(),
    dateModified: new Date(article.updatedAt).toISOString(),
    author: article.author ? [{ '@type': 'Person', name: article.author, jobTitle: article.authorDesignation || undefined }] : [{ '@type': 'Organization', name: settings.siteName }],
    publisher: {
      '@type': 'NewsMediaOrganization',
      name: settings.siteName,
      logo: { '@type': 'ImageObject', url: `${SITE_URL}/logo.png` },
    },
    mainEntityOfPage: { '@type': 'WebPage', '@id': url },
    articleSection: catLabel,
    keywords: article.tags.join(', ') || undefined,
    inLanguage: lang === 'en' ? 'en' : 'bn-BD',
    isAccessibleForFree: true,
    ...(yt ? { video: { '@type': 'VideoObject', name: article.title, embedUrl: `https://www.youtube.com/embed/${yt}`, thumbnailUrl: `https://i.ytimg.com/vi/${yt}/hqdefault.jpg`, uploadDate: new Date(article.publishedAt).toISOString(), description: article.summary || article.title } } : {}),
  };
  const crumbs = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'প্রচ্ছদ', item: SITE_URL },
      { '@type': 'ListItem', position: 2, name: catLabel, item: `${SITE_URL}/category/${article.category}` },
      { '@type': 'ListItem', position: 3, name: article.title, item: url },
    ],
  };

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ld).replace(/</g, '\\u003c') }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(crumbs).replace(/</g, '\\u003c') }} />
      <ViewPing id={article.id} />

      <div className="mx-auto max-w-[1240px] px-4 pt-4 lg:px-6">
        <AdSlot slot="article_top" className="mb-4" />
        <nav aria-label={tr(lang, 'ব্রেডক্রাম্ব')} className="no-print mb-3 flex items-center gap-1 text-[14px] text-muted">
          <Link href="/" className="hover:text-brand"><Tx>প্রচ্ছদ</Tx></Link>
          <ChevronRight className="h-3.5 w-3.5" aria-hidden />
          <Link href={`/category/${article.category}`} className="font-semibold text-brand hover:underline">{catLabel}</Link>
          {article.district && (
            <>
              <ChevronRight className="h-3.5 w-3.5" aria-hidden />
              <Link href={`/local?district=${encodeURIComponent(article.district)}`} className="hover:text-brand">{article.district}</Link>
            </>
          )}
        </nav>

        <div className="grid gap-10 lg:grid-cols-[minmax(0,740px)_300px] lg:justify-between">
          <article className="min-w-0">
            <header>
              {article.breaking && <span className="mb-2 inline-block bg-breaking px-2 py-0.5 text-[13px] font-bold text-white"><Tx>ব্রেকিং</Tx></span>}
              <h1 className="font-head text-[26px] font-bold leading-[1.35] text-ink md:text-[36px] md:leading-[1.3]">{article.title}</h1>
              {article.summary && <p className="mt-3 text-[17px] leading-[1.7] text-ink-2 md:text-[19px]">{article.summary}</p>}

              <div className="mt-5 flex flex-col gap-4 border-y border-line py-4 md:flex-row md:items-center md:justify-between">
                <div className="text-[14px] leading-relaxed">
                  {article.author && (
                    <p>
                      <span className="font-semibold text-ink">{article.author}</span>
                      {article.authorDesignation && <span className="text-muted">, {article.authorDesignation}</span>}
                      {(article.upazila || article.district) && (
                        <span className="ml-1 inline-flex items-center gap-0.5 text-muted">
                          <MapPin className="h-3.5 w-3.5" aria-hidden />
                          {[article.upazila, article.district].filter(Boolean).join(', ')}
                        </span>
                      )}
                    </p>
                  )}
                  <p className="text-muted">
                    {tr(lang, 'প্রকাশ:')} <time dateTime={new Date(article.publishedAt).toISOString()}>{formatDateL(lang, article.publishedAt, true)}</time>
                    {updated && (
                      <>
                        <span className="mx-1.5">·</span>
                        {tr(lang, 'আপডেট:')} <time dateTime={new Date(article.updatedAt).toISOString()}>{formatDateL(lang, article.updatedAt, true)}</time>
                      </>
                    )}
                  </p>
                  <p className="mt-0.5 inline-flex items-center gap-1 text-[13px] text-faint">
                    <Clock className="h-3.5 w-3.5" aria-hidden /> {tr(lang, 'পড়তে')} {num(lang, readingTime(article.content))} {tr(lang, 'মিনিট')}
                  </p>
                </div>
                <ShareBar url={url} title={article.title} />
              </div>
            </header>

            {yt ? (
              <figure className="mt-6">
                <div className="relative aspect-video bg-black">
                  <iframe
                    src={`https://www.youtube-nocookie.com/embed/${yt}`}
                    title={article.title}
                    className="absolute inset-0 h-full w-full"
                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                    allowFullScreen
                  />
                </div>
                {article.imageCaption && <figcaption className="mt-2 text-[14px] text-muted">{article.imageCaption}</figcaption>}
              </figure>
            ) : article.imageUrl ? (
              <figure className="mt-6">
                <img
                  src={img(article.imageUrl, 1200)}
                  srcSet={srcSet(article.imageUrl, [480, 760, 1000, 1400])}
                  sizes="(max-width: 1024px) 100vw, 740px"
                  alt={article.imageCaption || article.title}
                  fetchPriority="high"
                  decoding="async"
                  className="aspect-[16/9] w-full bg-soft object-cover"
                />
                {(article.imageCaption || article.imageCredit) && (
                  <figcaption className="mt-2 text-[14px] leading-relaxed text-muted">
                    {article.imageCaption}
                    {article.imageCredit && <span className="text-faint"> · {tr(lang, 'ছবি:')} {tr(lang, article.imageCredit)}</span>}
                  </figcaption>
                )}
              </figure>
            ) : null}

            <div className="article-body mt-6">
              <div dangerouslySetInnerHTML={{ __html: firstHtml }} className="prose-chunk" />
              {restHtml && (
                <>
                  <AdSlot slot="article_inline" className="my-8" />
                  <div dangerouslySetInnerHTML={{ __html: restHtml }} className="prose-chunk" />
                </>
              )}
            </div>

            {article.gallery.length > 0 && (
              <section className="mt-8 space-y-6" aria-label={tr(lang, 'ছবির গ্যালারি')}>
                {article.gallery.map((g, i) => (
                  <figure key={i}>
                    <img src={img(g.url, 1200)} srcSet={srcSet(g.url, [480, 760, 1000, 1400])} sizes="(max-width: 1024px) 100vw, 740px" alt={g.caption || article.title} loading="lazy" decoding="async" className="w-full bg-soft" />
                    {(g.caption || g.credit) && (
                      <figcaption className="mt-2 text-[14px] text-muted">
                        {g.caption}
                        {g.credit && <span className="text-faint"> · {tr(lang, 'ছবি:')} {tr(lang, g.credit)}</span>}
                      </figcaption>
                    )}
                  </figure>
                ))}
              </section>
            )}

            {article.tags.length > 0 && (
              <div className="no-print mt-8 flex flex-wrap gap-2">
                {article.tags.map((t) => (
                  <Link key={t} href={`/tag/${encodeURIComponent(t)}`} className="rounded-full bg-soft px-3 py-1.5 text-[14px] text-ink-2 hover:bg-brand-soft hover:text-brand">
                    #{t}
                  </Link>
                ))}
              </div>
            )}

            <div className="no-print mt-8 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-5">
              <span className="text-[14px] font-semibold text-muted"><Tx>শেয়ার করুন</Tx></span>
              <ShareBar url={url} title={article.title} compact />
            </div>

            <div className="mt-6">
              <Reactions id={article.id} initial={article.reactions} />
            </div>

            <AdSlot slot="article_bottom" className="my-8" />

            {related.length > 0 && (
              <section className="no-print mt-10" aria-labelledby="related">
                <SectionTitle title="আরও পড়ুন" href={`/category/${article.category}`} more={lang === 'en' ? `All ${catLabel} news` : `${catLabel}-এর সব খবর`} />
                <h2 id="related" className="sr-only"><Tx>সম্পর্কিত খবর</Tx></h2>
                <div className="grid gap-x-6 gap-y-7 sm:grid-cols-2 lg:grid-cols-3">
                  {related.map((a) => (
                    <GridCard key={a.id} a={a} />
                  ))}
                </div>
              </section>
            )}
          </article>

          <aside className="no-print space-y-8" aria-label={tr(lang, 'সাইডবার')}>
            <AdSlot slot="sidebar_1" />
            <section>
              <h2 className="mb-1 border-b-2 border-ink pb-2 font-head text-[19px] font-bold"><Tx>সর্বশেষ</Tx></h2>
              <div className="divide-y divide-line">
                {latestSide.map((a) => (
                  <ListItem key={a.id} a={a} />
                ))}
              </div>
            </section>
            {popular.length > 0 && (
              <section>
                <h2 className="mb-1 border-b-2 border-ink pb-2 font-head text-[19px] font-bold"><Tx>সর্বাধিক পঠিত</Tx></h2>
                <div className="divide-y divide-line">
                  {popular.map((a, i) => (
                    <ListItem key={a.id} a={a} index={i + 1} />
                  ))}
                </div>
              </section>
            )}
            <div className="lg:sticky lg:top-16">
              <AdSlot slot="sidebar_2" />
            </div>
          </aside>
        </div>
      </div>
    </>
  );
}
