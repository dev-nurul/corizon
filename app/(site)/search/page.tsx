import type { Metadata } from 'next';
import { listLatest } from '../../../src/lib/firestoreServer';
import Listing, { PAGE_SIZE, pageFromParam } from '../../../src/components/site/Listing';
import SearchBox from '../../../src/components/site/SearchBox';
import { bn } from '../../../src/lib/bangla';
import { getSite, localizeAll } from '../../../src/lib/lang';

export const metadata: Metadata = {
  title: 'অনুসন্ধান',
  robots: { index: false, follow: true },
};

export default async function SearchPage({ searchParams }: { searchParams: Promise<{ q?: string; page?: string }> }) {
  const sp = await searchParams;
  const q = (sp.q || '').trim().slice(0, 100);
  const page = pageFromParam(sp.page);
  const [data, all] = await Promise.all([getSite(), listLatest(1000)]);

  const terms = q.toLowerCase().split(/\s+/).filter(Boolean);
  const scored = terms.length
    ? all
        .map((a) => {
          const hay = {
            title: a.title.toLowerCase(),
            summary: a.summary.toLowerCase(),
            meta: `${a.author} ${a.tags.join(' ')} ${a.district} ${a.upazila}`.toLowerCase(),
          };
          let score = 0;
          for (const t of terms) {
            if (hay.title.includes(t)) score += 5;
            if (hay.summary.includes(t)) score += 2;
            if (hay.meta.includes(t)) score += 3;
          }
          return { a, score };
        })
        .filter((x) => x.score > 0)
        .sort((x, y) => y.score - x.score || y.a.publishedAt - x.a.publishedAt)
        .map((x) => x.a)
    : [];

  const items = scored.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE + 1);

  return (
    <Listing
      title={q ? `“${q}”` : 'অনুসন্ধান'}
      description={q ? (data.lang === 'en' ? `${scored.length} results found` : `${bn(scored.length)}টি ফলাফল পাওয়া গেছে`) : 'খবর, বিষয়, প্রতিবেদক বা এলাকার নাম লিখে খুঁজুন'}
      items={await localizeAll(items.slice(0, PAGE_SIZE), data.lang)}
      hasNext={items.length > PAGE_SIZE}
      page={page}
      baseHref={`/search?q=${encodeURIComponent(q)}`}
      categories={data.categories}
      filters={<SearchBox initial={q} />}
      emptyText={q ? 'কোনো ফলাফল পাওয়া যায়নি। অন্য শব্দ দিয়ে চেষ্টা করুন।' : ''}
    />
  );
}
