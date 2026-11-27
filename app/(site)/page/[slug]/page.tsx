import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getPage } from '../../../../src/lib/firestoreServer';
import { renderMarkdown, plainText } from '../../../../src/lib/markdown';

export const revalidate = 300;

interface Props {
  params: Promise<{ slug: string }>;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const p = await getPage(decodeURIComponent((await params).slug));
  if (!p) return { title: 'পাতা পাওয়া যায়নি' };
  return { title: p.title, description: plainText(p.content, 160), alternates: { canonical: `/page/${p.slug}` } };
}

export default async function StaticPage({ params }: Props) {
  const p = await getPage(decodeURIComponent((await params).slug));
  if (!p) notFound();
  const { blocks } = renderMarkdown(p.content, p.title);
  return (
    <div className="mx-auto max-w-[760px] px-4 py-8">
      <h1 className="mb-6 border-b-[3px] border-ink pb-3 font-head text-[30px] font-bold md:text-[36px]">{p.title}</h1>
      <div className="article-body" dangerouslySetInnerHTML={{ __html: blocks.join('') }} />
    </div>
  );
}
