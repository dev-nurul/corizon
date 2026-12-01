import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { listByCategory, listLatest } from '../../../../src/lib/firestoreServer';
import { SITE_URL } from '../../../../src/lib/defaults';
import Listing, { PAGE_SIZE, pageFromParam } from '../../../../src/components/site/Listing';
import { getSite, localizeAll } from '../../../../src/lib/lang';

export const revalidate = 60;

interface Props {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ page?: string }>;
}

export async function generateMetadata({ params, searchParams }: Props): Promise<Metadata> {
  const { slug } = await params;
  const page = pageFromParam((await searchParams).page);
  const { categories, settings, lang } = await getSite();
  const c = categories.find((x) => x.slug === decodeURIComponent(slug));
  if (!c) return { title: 'বিভাগ পাওয়া যায়নি' };
  const url = `${SITE_URL}/category/${c.slug}${page > 1 ? `?page=${page}` : ''}`;
  return {
    title: lang === 'en' ? `${c.nameBn} — Latest news` : `${c.nameBn} — সর্বশেষ খবর`,
    description: c.description || `${c.nameBn} বিভাগের সর্বশেষ খবর, বিশ্লেষণ ও প্রতিবেদন — ${settings.siteName}`,
    alternates: { canonical: url, types: { 'application/rss+xml': `${SITE_URL}/rss.xml?category=${c.slug}` } },
    openGraph: { title: `${c.nameBn} | ${settings.siteName}`, url },
  };
}

export default async function CategoryPage({ params, searchParams }: Props) {
  const { slug: raw } = await params;
  const slug = decodeURIComponent(raw);
  const page = pageFromParam((await searchParams).page);
  const [data, items, latest] = await Promise.all([
    getSite(),
    listByCategory(slug, PAGE_SIZE + 1, (page - 1) * PAGE_SIZE),
    listLatest(30),
  ]);
  const cat = data.categories.find((c) => c.slug === slug);
  if (!cat) notFound();

  return (
    <Listing
      title={cat.nameBn}
      description={cat.description}
      items={await localizeAll(items.slice(0, PAGE_SIZE), data.lang)}
      hasNext={items.length > PAGE_SIZE}
      page={page}
      baseHref={`/category/${slug}`}
      categories={data.categories}
      sideLatest={await localizeAll(latest.filter((a) => a.category !== slug).slice(0, 6), data.lang)}
      showCategory={false}
    />
  );
}
