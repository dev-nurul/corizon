import type { Metadata } from 'next';
import Link from 'next/link';
import { listByField } from '../../../src/lib/firestoreServer';
import { Thumb, articleHref } from '../../../src/components/site/Cards';
import TimeAgo from '../../../src/components/site/TimeAgo';
import AdSlot from '../../../src/components/site/AdSlot';
import { PAGE_SIZE, pageFromParam } from '../../../src/components/site/Listing';

import { Tx } from '../../../src/components/site/SiteProvider';
import { getLang, localizeAll } from '../../../src/lib/lang';

export const revalidate = 60;

export const metadata: Metadata = {
  title: 'ভিডিও',
  description: 'ভিডিও সংবাদ, মাঠের প্রতিবেদন ও ডকুমেন্টারি।',
  alternates: { canonical: '/video' },
};

export default async function VideoPage({ searchParams }: { searchParams: Promise<{ page?: string }> }) {
  const page = pageFromParam((await searchParams).page);
  const items = await localizeAll(await listByField('type', 'video', PAGE_SIZE + 1, (page - 1) * PAGE_SIZE), await getLang());
  const list = items.slice(0, PAGE_SIZE);
  const [main, ...rest] = list;

  return (
    <div className="bg-[#141414] pb-12 text-white">
      <div className="mx-auto max-w-[1240px] px-4 pt-6 lg:px-6">
        <header className="mb-6 border-b-[3px] border-white pb-3">
          <h1 className="font-head text-[30px] font-bold md:text-[36px]"><Tx>ভিডিও</Tx></h1>
          <p className="text-[15px] text-white/60"><Tx>ভিডিও সংবাদ, মাঠের প্রতিবেদন ও মাল্টিমিডিয়া</Tx></p>
        </header>
        {!main ? (
          <p className="py-20 text-center text-white/60"><Tx>এখনো কোনো ভিডিও প্রকাশিত হয়নি।</Tx></p>
        ) : (
          <>
            <Link href={articleHref(main)} className="group mb-10 grid gap-5 lg:grid-cols-[1.6fr_1fr] lg:items-end">
              <Thumb a={main} width={1200} sizes="(max-width:1024px) 100vw, 760px" badge="lg" priority />
              <div>
                <h2 className="font-head text-[24px] font-bold leading-snug group-hover:text-[#ff8a90] md:text-[30px]">{main.title}</h2>
                {main.summary && <p className="mt-2 text-[16px] leading-relaxed text-white/70 clamp-3">{main.summary}</p>}
                <TimeAgo ms={main.publishedAt} className="mt-2 block text-[13px] text-white/50" />
              </div>
            </Link>
            <AdSlot slot="home_between_1" className="mb-10" label={false} />
            <div className="grid grid-cols-1 gap-x-5 gap-y-8 xs:grid-cols-2 lg:grid-cols-4">
              {rest.map((a) => (
                <Link key={a.id} href={articleHref(a)} className="group block">
                  <Thumb a={a} width={480} sizes="(max-width:768px) 50vw, 25vw" />
                  <h3 className="mt-2 font-head text-[16px] font-semibold leading-snug group-hover:text-[#ff8a90] clamp-3">{a.title}</h3>
                  <TimeAgo ms={a.publishedAt} className="mt-1 block text-[12px] text-white/50" />
                </Link>
              ))}
            </div>
          </>
        )}
        <nav className="mt-10 flex justify-center gap-3">
          {page > 1 && (
            <Link href={page === 2 ? '/video' : `/video?page=${page - 1}`} className="rounded-full border border-white/30 px-5 py-2.5 text-[15px] hover:bg-white/10">
              <Tx>← আগের</Tx>
            </Link>
          )}
          {items.length > PAGE_SIZE && (
            <Link href={`/video?page=${page + 1}`} className="rounded-full bg-white px-5 py-2.5 text-[15px] font-semibold text-ink hover:bg-white/90">
              <Tx>আরও ভিডিও →</Tx>
            </Link>
          )}
        </nav>
      </div>
    </div>
  );
}
