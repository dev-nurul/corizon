import type { Metadata } from 'next';
import Link from 'next/link';
import { listByField } from '../../../src/lib/firestoreServer';
import { Thumb, articleHref } from '../../../src/components/site/Cards';
import { PAGE_SIZE, pageFromParam } from '../../../src/components/site/Listing';
import TimeAgo from '../../../src/components/site/TimeAgo';
import { Tx } from '../../../src/components/site/SiteProvider';
import { getLang, localizeAll } from '../../../src/lib/lang';

export const revalidate = 60;

export const metadata: Metadata = {
  title: 'ছবি',
  description: 'ছবিতে দেখুন দেশ-বিদেশের গুরুত্বপূর্ণ মুহূর্ত।',
  alternates: { canonical: '/photo' },
};

export default async function PhotoPage({ searchParams }: { searchParams: Promise<{ page?: string }> }) {
  const page = pageFromParam((await searchParams).page);
  const items = await localizeAll(await listByField('type', 'photo', PAGE_SIZE + 1, (page - 1) * PAGE_SIZE), await getLang());
  const list = items.slice(0, PAGE_SIZE);
  return (
    <div className="mx-auto max-w-[1240px] px-4 pt-6 lg:px-6">
      <header className="mb-6 border-b-[3px] border-ink pb-3">
        <h1 className="font-head text-[30px] font-bold md:text-[36px]"><Tx>ছবি</Tx></h1>
        <p className="text-[15px] text-muted"><Tx>ফটো স্টোরি ও গ্যালারি</Tx></p>
      </header>
      {list.length === 0 ? (
        <p className="py-20 text-center text-muted"><Tx>এখনো কোনো ফটো স্টোরি প্রকাশিত হয়নি।</Tx></p>
      ) : (
        <div className="grid grid-cols-1 gap-5 xs:grid-cols-2 lg:grid-cols-3">
          {list.map((a, i) => (
            <Link key={a.id} href={articleHref(a)} className={`group relative block overflow-hidden ${i === 0 && page === 1 ? 'xs:col-span-2' : ''}`}>
              <Thumb a={a} ratio="aspect-[4/3]" width={i === 0 ? 1000 : 600} badge="none" priority={i === 0} />
              <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/85 to-transparent p-4 pt-14">
                <h2 className={`font-head font-semibold leading-snug text-white ${i === 0 && page === 1 ? 'text-[22px]' : 'text-[17px] clamp-2'}`}>{a.title}</h2>
                <TimeAgo ms={a.publishedAt} className="mt-1 block text-[12px] text-white/70" />
              </div>
            </Link>
          ))}
        </div>
      )}
      <nav className="mt-10 flex justify-center gap-3">
        {page > 1 && (
          <Link href={page === 2 ? '/photo' : `/photo?page=${page - 1}`} className="rounded-full border border-line-2 px-5 py-2.5 text-[15px]">
            <Tx>← আগের</Tx>
          </Link>
        )}
        {items.length > PAGE_SIZE && (
          <Link href={`/photo?page=${page + 1}`} className="rounded-full bg-ink px-5 py-2.5 text-[15px] font-semibold text-white">
            <Tx>আরও ছবি →</Tx>
          </Link>
        )}
      </nav>
    </div>
  );
}
