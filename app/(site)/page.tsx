import React from 'react';
import Link from 'next/link';
import { MapPin } from 'lucide-react';
import { listByCategory, listLatest } from '../../src/lib/firestoreServer';
import { pickLead, sortPinned } from '../../src/lib/home';
import type { ArticleListItem, CategoryDef, HomeSection } from '../../src/types';
import Ticker from '../../src/components/site/Ticker';
import AdSlot from '../../src/components/site/AdSlot';
import {
  GridCard, LeadCard, ListItem, LocalCard, OpinionCard, RowCard, SectionTitle, Thumb, articleHref, catName,
} from '../../src/components/site/Cards';
import TimeAgo from '../../src/components/site/TimeAgo';
import { FOCUS_DISTRICTS, FOCUS_UPAZILAS } from '../../src/lib/districts';
import { Tx } from '../../src/components/site/SiteProvider';
import { getSite, localizeAll } from '../../src/lib/lang';

// Rendered per request from the shared Firestore cache (no extra reads), so a
// deploy never depends on Firestore and a failure is never baked into a static page.
export const dynamic = 'force-dynamic';

const Wrap = ({ children, className = '' }: { children: React.ReactNode; className?: string }) => (
  <section className={`mx-auto max-w-[1240px] px-4 lg:px-6 ${className}`}>{children}</section>
);

export default async function HomePage() {
  const [data, rawLatest] = await Promise.all([getSite(), listLatest(150)]);
  const latest = await localizeAll(rawLatest, data.lang);
  const { settings, categories } = data;
  const sections = settings.homeSections.filter((s) => s.enabled);
  const { lead, top, used } = pickLead(latest.filter((a) => a.type !== 'video' || a.lead), settings);
  const breaking = latest.filter((a) => a.breaking).slice(0, 10).map((a) => ({ id: a.id, text: a.title, url: articleHref(a) }));

  if (!lead) {
    return (
      <>
        <Ticker articleItems={breaking} />
        <Wrap className="py-24 text-center">
          <h1 className="font-head text-2xl font-bold"><Tx>শিগগিরই আসছে</Tx></h1>
          <p className="mt-2 text-muted"><Tx>এখনো কোনো সংবাদ প্রকাশিত হয়নি।</Tx></p>
        </Wrap>
      </>
    );
  }

  // Fetch extra stories for category sections that are thin in the recent window.
  const catNeeds = sections.filter((s) => s.kind === 'category' && s.category);
  const catLists = new Map<string, ArticleListItem[]>();
  await Promise.all(
    catNeeds.map(async (s) => {
      const need = s.count || 5;
      const inMem = latest.filter((a) => a.category === s.category);
      catLists.set(s.category!, inMem.length >= need ? inMem : await localizeAll(await listByCategory(s.category!, need + 2), data.lang));
    }),
  );

  const C = (slug: string) => catName(categories, slug);

  const render = (s: HomeSection) => {
    switch (s.kind) {
      case 'lead':
        return <LeadBlock key={s.id} lead={lead} top={top} latest={latest} used={used} C={C} />;
      case 'ad':
        return s.adSlot ? (
          <Wrap key={s.id} className="py-5">
            <AdSlot slot={s.adSlot} />
          </Wrap>
        ) : null;
      case 'latest': {
        const list = latest.filter((a) => !used.has(a.id) && a.type !== 'video').slice(0, s.count || settings.latestCount || 9);
        if (!list.length) return null;
        return (
          <Wrap key={s.id} className="py-6">
            <SectionTitle title={s.title || 'সর্বশেষ'} href="/latest" more="আরও খবর" />
            <div className="grid gap-x-6 gap-y-7 sm:grid-cols-2 lg:grid-cols-3">
              {list.map((a) => (
                <GridCard key={a.id} a={a} cat={C(a.category)} />
              ))}
            </div>
            <div className="mt-8 text-center">
              <Link href="/latest" className="inline-flex h-11 items-center rounded-full border border-line-2 px-8 text-[15px] font-semibold text-ink hover:border-brand hover:text-brand">
                <Tx>আরও খবর দেখুন</Tx>
              </Link>
            </div>
          </Wrap>
        );
      }
      case 'special': {
        const list = sortPinned(latest.filter((a) => a.special)).slice(0, s.count || 4);
        if (!list.length) return null;
        const [main, ...rest] = list;
        return (
          <div key={s.id} className="my-6 bg-[#f4f1ec] py-8">
            <Wrap>
              <SectionTitle title={s.title || 'বিশেষ প্রতিবেদন'} />
              <div className="grid gap-8 lg:grid-cols-[1.5fr_1fr]">
                <article>
                  <Link href={articleHref(main)} className="group grid gap-4 md:grid-cols-[1.2fr_1fr] lg:grid-cols-1">
                    <Thumb a={main} ratio="aspect-[16/9]" width={1000} sizes="(max-width:1024px) 100vw, 700px" badge="lg" />
                    <div>
                      <span className="text-[13px] font-bold uppercase tracking-wide text-brand"><Tx>অনুসন্ধানী · এক্সক্লুসিভ</Tx></span>
                      <h3 className="hl mt-1 font-head text-[24px] font-bold leading-[1.35] md:text-[30px]">{main.title}</h3>
                      {main.summary && <p className="mt-2 text-[16px] leading-relaxed text-muted clamp-3">{main.summary}</p>}
                      {main.author && <p className="mt-2 text-[14px] font-semibold text-ink-2">{main.author}</p>}
                    </div>
                  </Link>
                </article>
                <div className="flex flex-col gap-5 divide-y divide-black/10">
                  {rest.map((a) => (
                    <div key={a.id} className="pt-5 first:pt-0">
                      <RowCard a={a} cat={C(a.category)} showSummary />
                    </div>
                  ))}
                </div>
              </div>
            </Wrap>
          </div>
        );
      }
      case 'video': {
        const list = latest.filter((a) => a.type === 'video').slice(0, s.count || 5);
        if (!list.length) return null;
        const [main, ...rest] = list;
        return (
          <div key={s.id} className="my-6 bg-[#141414] py-8 text-white">
            <Wrap>
              <div className="mb-5 flex items-center gap-3 border-t-[3px] border-white pt-2.5">
                <h2 className="font-head text-[22px] font-bold md:text-[24px]">
                  <Link href="/video" className="hover:text-[#ff6b73]"><Tx>{s.title || 'ভিডিও'}</Tx></Link>
                </h2>
                <Link href="/video" className="ml-auto text-[14px] font-semibold text-[#ff8a90] hover:underline"><Tx>সব ভিডিও →</Tx></Link>
              </div>
              <div className="grid gap-6 lg:grid-cols-[1.6fr_1fr]">
                <Link href={articleHref(main)} className="group block">
                  <Thumb a={main} width={1100} sizes="(max-width:1024px) 100vw, 760px" badge="lg" />
                  <h3 className="mt-3 font-head text-[22px] font-bold leading-snug group-hover:text-[#ff8a90] md:text-[26px]">{main.title}</h3>
                  <TimeAgo ms={main.publishedAt} className="mt-1 block text-[13px] text-white/60" />
                </Link>
                <div className="grid grid-cols-2 gap-4 lg:grid-cols-1 lg:gap-5">
                  {rest.map((a) => (
                    <Link key={a.id} href={articleHref(a)} className="group grid gap-2 lg:grid-cols-[160px_1fr] lg:gap-3">
                      <Thumb a={a} width={360} sizes="(max-width:1024px) 50vw, 160px" />
                      <h3 className="font-head text-[15px] font-semibold leading-snug group-hover:text-[#ff8a90] md:text-[16px] clamp-3">{a.title}</h3>
                    </Link>
                  ))}
                </div>
              </div>
            </Wrap>
          </div>
        );
      }
      case 'local': {
        const list = latest.filter((a) => a.district || a.category === 'saradesh').slice(0, s.count || 6);
        if (!list.length) return null;
        return (
          <Wrap key={s.id} className="py-6">
            <SectionTitle title={s.title || 'সারাদেশ'} href="/local" />
            <div className="no-scrollbar -mx-4 mb-5 flex gap-2 overflow-x-auto px-4">
              {[...FOCUS_UPAZILAS.map((u) => ({ label: u, href: `/local?upazila=${encodeURIComponent(u)}` })), ...FOCUS_DISTRICTS.map((d) => ({ label: d, href: `/local?district=${encodeURIComponent(d)}` }))].map((c) => (
                <Link key={c.label} href={c.href} className="inline-flex shrink-0 items-center gap-1 rounded-full border border-line-2 px-3.5 py-1.5 text-[14px] hover:border-brand hover:text-brand">
                  <MapPin className="h-3.5 w-3.5" aria-hidden /> {c.label}
                </Link>
              ))}
              <Link href="/local" className="inline-flex shrink-0 items-center rounded-full bg-ink px-3.5 py-1.5 text-[14px] text-white"><Tx>সব জেলা</Tx></Link>
            </div>
            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {list.map((a) => (
                <LocalCard key={a.id} a={a} />
              ))}
            </div>
          </Wrap>
        );
      }
      case 'popular': {
        const list = [...latest].sort((a, b) => b.views - a.views).slice(0, s.count || 6);
        if (!list.length) return null;
        return (
          <Wrap key={s.id} className="py-6">
            <SectionTitle title={s.title || 'সর্বাধিক পঠিত'} />
            <div className="grid gap-x-8 sm:grid-cols-2 lg:grid-cols-3">
              {list.map((a, i) => (
                <div key={a.id} className="border-b border-line">
                  <ListItem a={a} index={i + 1} />
                </div>
              ))}
            </div>
          </Wrap>
        );
      }
      case 'photo': {
        const list = latest.filter((a) => a.type === 'photo').slice(0, s.count || 5);
        if (!list.length) return null;
        return (
          <Wrap key={s.id} className="py-6">
            <SectionTitle title={s.title || 'ছবি'} href="/photo" more="সব ছবি" />
            <div className="grid grid-cols-2 gap-3 md:grid-cols-4 md:grid-rows-2">
              {list.map((a, i) => (
                <Link key={a.id} href={articleHref(a)} className={`group relative block overflow-hidden ${i === 0 ? 'col-span-2 md:row-span-2' : ''}`}>
                  <Thumb a={a} ratio={i === 0 ? 'aspect-[4/3] md:aspect-auto md:h-full' : 'aspect-[4/3]'} width={i === 0 ? 900 : 400} badge="none" />
                  <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 to-transparent p-3 pt-10">
                    <h3 className={`font-head font-semibold leading-snug text-white ${i === 0 ? 'text-[20px]' : 'text-[14px] clamp-2'}`}>{a.title}</h3>
                  </div>
                </Link>
              ))}
            </div>
          </Wrap>
        );
      }
      case 'category': {
        const slug = s.category!;
        const def = categories.find((c) => c.slug === slug);
        if (def && !def.showOnHome) return null;
        const list = sortPinned((catLists.get(slug) || []).filter((a) => a.id !== lead.id)).slice(0, s.count || 5);
        if (!list.length) return null;
        return <CategoryBlock key={s.id} s={s} slug={slug} list={list} def={def} />;
      }
      default:
        return null;
    }
  };

  return (
    <>
      <Ticker articleItems={breaking} />
      <h1 className="sr-only">
        {settings.siteName} — {settings.tagline}
      </h1>
      {sections.map(render)}
    </>
  );
}

function LeadBlock({
  lead,
  top,
  latest,
  used,
  C,
}: {
  lead: ArticleListItem;
  top: ArticleListItem[];
  latest: ArticleListItem[];
  used: Set<string>;
  C: (s: string) => string;
}) {
  const side = latest.filter((a) => !used.has(a.id)).slice(0, 7);
  side.forEach((a) => used.add(a.id));
  return (
    <Wrap className="pb-6 pt-4 md:pt-6">
      <div className="grid gap-6 lg:grid-cols-[1fr_2fr_1fr] lg:gap-0 lg:col-rule">
        {/* Center: lead (first on mobile) */}
        <div className="order-1 lg:order-2 lg:px-6">
          <LeadCard a={lead} cat={C(lead.category)} />
        </div>

        {/* Left: top stories */}
        <div className="order-2 lg:order-1 lg:pr-6">
          <div className="grid gap-5 divide-line sm:grid-cols-2 lg:grid-cols-1 lg:divide-y">
            {top.map((a, i) => (
              <div key={a.id} className={i ? 'lg:pt-5' : ''}>
                {i === 0 ? <GridCard a={a} cat={C(a.category)} /> : <RowCard a={a} cat={C(a.category)} />}
              </div>
            ))}
          </div>
        </div>

        {/* Right: latest */}
        <aside className="order-3 lg:pl-6" aria-labelledby="latest-side">
          <div className="flex items-center justify-between border-b-2 border-ink pb-2">
            <h2 id="latest-side" className="font-head text-[19px] font-bold">
              <span className="mr-1.5 inline-block h-2.5 w-2.5 rounded-full bg-breaking align-middle" aria-hidden />
              <Tx>সর্বশেষ</Tx>
            </h2>
            <Link href="/latest" className="text-[13px] font-semibold text-brand hover:underline"><Tx>সব →</Tx></Link>
          </div>
          <div className="divide-y divide-line">
            {side.map((a) => (
              <Link key={a.id} href={articleHref(a)} className="group flex gap-3 py-3">
                <div className="min-w-0 flex-1">
                  <h3 className="hl font-head text-[16px] font-semibold leading-[1.5] clamp-3">{a.title}</h3>
                  <TimeAgo ms={a.publishedAt} className="mt-1 block text-[12px] text-faint" />
                </div>
                {a.imageUrl && <Thumb a={a} ratio="aspect-square" width={160} sizes="72px" className="w-[72px] shrink-0" />}
              </Link>
            ))}
          </div>
          <AdSlot slot="sidebar_1" className="mt-4" />
        </aside>
      </div>
    </Wrap>
  );
}

function CategoryBlock({ s, slug, list, def }: { s: HomeSection; slug: string; list: ArticleListItem[]; def?: CategoryDef }) {
  const title = def?.nameBn || s.title;
  const href = `/category/${slug}`;
  const layout = s.layout || 'feature';

  if (slug === 'opinion' || layout === 'list') {
    return (
      <Wrap className="py-6">
        <SectionTitle title={title} href={href} />
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {list.map((a) => (slug === 'opinion' ? <OpinionCard key={a.id} a={a} /> : <RowCard key={a.id} a={a} thumb={false} />))}
        </div>
      </Wrap>
    );
  }

  if (layout === 'grid') {
    return (
      <Wrap className="py-6">
        <SectionTitle title={title} href={href} />
        <div className="grid grid-cols-1 gap-6 xs:grid-cols-2 lg:grid-cols-4">
          {list.map((a) => (
            <GridCard key={a.id} a={a} />
          ))}
        </div>
      </Wrap>
    );
  }

  const [main, ...rest] = list;
  return (
    <Wrap className="py-6">
      <SectionTitle title={title} href={href} />
      <div className="grid gap-6 lg:grid-cols-[1.25fr_1fr]">
        <GridCard a={main} summary big />
        <div className="grid content-start gap-5 divide-y divide-line">
          {rest.map((a, i) => (
            <div key={a.id} className={i ? 'pt-5' : ''}>
              <RowCard a={a} />
            </div>
          ))}
        </div>
      </div>
    </Wrap>
  );
}
