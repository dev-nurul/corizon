import type { Metadata } from 'next';
import { listByField, listLatest } from '../../../src/lib/firestoreServer';
import Listing, { PAGE_SIZE, pageFromParam } from '../../../src/components/site/Listing';
import LocalFilter from '../../../src/components/site/LocalFilter';
import { getSite, localizeAll } from '../../../src/lib/lang';

export const revalidate = 60;

type SP = { district?: string; upazila?: string; page?: string };

export async function generateMetadata({ searchParams }: { searchParams: Promise<SP> }): Promise<Metadata> {
  const { district, upazila } = await searchParams;
  const place = upazila || district;
  return {
    title: place ? `${place}-এর খবর` : 'জেলা-উপজেলার খবর',
    description: place ? `${place}-এর সর্বশেষ স্থানীয় সংবাদ।` : 'বাংলাদেশের জেলা ও উপজেলাভিত্তিক স্থানীয় সংবাদ।',
    alternates: { canonical: `/local${upazila ? `?upazila=${encodeURIComponent(upazila)}` : district ? `?district=${encodeURIComponent(district)}` : ''}` },
  };
}

export default async function LocalPage({ searchParams }: { searchParams: Promise<SP> }) {
  const sp = await searchParams;
  const page = pageFromParam(sp.page);
  const district = sp.district?.trim() || '';
  const upazila = sp.upazila?.trim() || '';
  const offset = (page - 1) * PAGE_SIZE;

  const data = await getSite();
  let items;
  if (upazila) items = await listByField('upazila', upazila, PAGE_SIZE + 1, offset);
  else if (district) items = await listByField('district', district, PAGE_SIZE + 1, offset);
  else {
    const all = await listLatest(1000);
    items = all.filter((a) => a.district || a.category === 'saradesh').slice(offset, offset + PAGE_SIZE + 1);
  }

  const params = new URLSearchParams();
  if (district) params.set('district', district);
  if (upazila) params.set('upazila', upazila);
  const place = upazila ? `${upazila}${district ? `, ${district}` : ''}` : district;

  return (
    <Listing
      title={place ? `${place}` : 'জেলা-উপজেলার খবর'}
      description={place ? `${place}-এর সর্বশেষ স্থানীয় খবর` : 'বিভাগ, জেলা ও উপজেলা অনুযায়ী খবর খুঁজুন'}
      items={await localizeAll(items.slice(0, PAGE_SIZE), data.lang)}
      hasNext={items.length > PAGE_SIZE}
      page={page}
      baseHref={`/local${params.toString() ? `?${params}` : ''}`}
      categories={data.categories}
      filters={<LocalFilter district={district} upazila={upazila} />}
      emptyText="এই এলাকার কোনো খবর এখনো প্রকাশিত হয়নি।"
    />
  );
}
