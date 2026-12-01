import type { Metadata } from 'next';
import { listByField } from '../../../../src/lib/firestoreServer';
import Listing, { PAGE_SIZE, pageFromParam } from '../../../../src/components/site/Listing';
import { getSite, localizeAll } from '../../../../src/lib/lang';

export const revalidate = 60;

interface Props {
  params: Promise<{ tag: string }>;
  searchParams: Promise<{ page?: string }>;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const tag = decodeURIComponent((await params).tag);
  return { title: `#${tag}`, description: `${tag} বিষয়ে সব খবর`, alternates: { canonical: `/tag/${encodeURIComponent(tag)}` } };
}

export default async function TagPage({ params, searchParams }: Props) {
  const tag = decodeURIComponent((await params).tag);
  const page = pageFromParam((await searchParams).page);
  const [data, items] = await Promise.all([getSite(), listByField('tags', tag, PAGE_SIZE + 1, (page - 1) * PAGE_SIZE)]);
  return (
    <Listing
      title={`#${tag}`}
      description="এই বিষয়ের সব খবর"
      items={await localizeAll(items.slice(0, PAGE_SIZE), data.lang)}
      hasNext={items.length > PAGE_SIZE}
      page={page}
      baseHref={`/tag/${encodeURIComponent(tag)}`}
      categories={data.categories}
    />
  );
}
