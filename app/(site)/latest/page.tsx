import type { Metadata } from 'next';
import { listLatest } from '../../../src/lib/firestoreServer';
import Listing, { PAGE_SIZE, pageFromParam } from '../../../src/components/site/Listing';
import { getSite, localizeAll } from '../../../src/lib/lang';

export const revalidate = 60;

export const metadata: Metadata = {
  title: 'সর্বশেষ খবর',
  description: 'মুহূর্তের সর্বশেষ সংবাদ — বাংলাদেশ, রাজনীতি, সারাদেশ, আন্তর্জাতিক, খেলা ও বিনোদন।',
  alternates: { canonical: '/latest' },
};

export default async function LatestPage({ searchParams }: { searchParams: Promise<{ page?: string }> }) {
  const page = pageFromParam((await searchParams).page);
  const [data, all] = await Promise.all([getSite(), listLatest(Math.min(1000, page * PAGE_SIZE + 1))]);
  const items = await localizeAll(all.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE + 1), data.lang);
  return (
    <Listing
      title="সর্বশেষ"
      description="সব বিভাগের সর্বশেষ প্রকাশিত খবর"
      items={items.slice(0, PAGE_SIZE)}
      hasNext={items.length > PAGE_SIZE}
      page={page}
      baseHref="/latest"
      categories={data.categories}
    />
  );
}
