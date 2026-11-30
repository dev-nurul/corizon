import React from 'react';
import Link from 'next/link';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import type { ArticleListItem, CategoryDef } from '../../types';
import { GridCard, ListItem, RowCard, catName } from './Cards';
import AdSlot from './AdSlot';
import { Tx, N } from './SiteProvider';

export const PAGE_SIZE = 20;

export function pageFromParam(v: string | string[] | undefined): number {
  const n = Number(Array.isArray(v) ? v[0] : v);
  return Number.isFinite(n) && n >= 1 ? Math.min(Math.floor(n), 50) : 1;
}

/** Standard archive page: big lead + grid + list, sidebar with latest + ads, numbered pagination. */
export default function Listing({
  title,
  description,
  items,
  categories,
  page,
  hasNext,
  baseHref,
  sideLatest,
  showCategory = true,
  filters,
  emptyText = 'এই বিভাগে এখনো কোনো খবর নেই।',
}: {
  title: string;
  description?: string;
  items: ArticleListItem[];
  categories: CategoryDef[];
  page: number;
  hasNext: boolean;
  baseHref: string;
  sideLatest?: ArticleListItem[];
  showCategory?: boolean;
  filters?: React.ReactNode;
  emptyText?: string;
}) {
  const C = (s: string) => (showCategory ? catName(categories, s) : undefined);
  const [first, ...rest] = items;
  const grid = page === 1 ? rest.slice(0, 6) : [];
  const list = page === 1 ? rest.slice(6) : items;
  const href = (p: number) => {
    const u = new URL(baseHref, 'http://x');
    if (p > 1) u.searchParams.set('page', String(p));
    else u.searchParams.delete('page');
    return u.pathname + (u.search || '');
  };

  return (
    <div className="mx-auto max-w-[1240px] px-4 pt-5 lg:px-6">
      <AdSlot slot="category_top" className="mb-5" />
      <header className="mb-5 border-b-[3px] border-ink pb-3">
        <h1 className="font-head text-[28px] font-bold md:text-[34px]"><Tx>{title}</Tx></h1>
        {description && <p className="mt-1 text-[15px] text-muted"><Tx>{description}</Tx></p>}
        {page > 1 && <p className="mt-1 text-[14px] text-faint"><Tx>পৃষ্ঠা</Tx> <N>{page}</N></p>}
      </header>
      {filters}

      <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_300px]">
        <div className="min-w-0">
          {items.length === 0 ? (
            <p className="py-16 text-center text-muted"><Tx>{emptyText}</Tx></p>
          ) : (
            <>
              {page === 1 && first && (
                <div className="mb-8 border-b border-line pb-8">
                  <GridCard a={first} cat={C(first.category)} summary big />
                </div>
              )}
              {grid.length > 0 && (
                <div className="mb-8 grid gap-x-6 gap-y-7 border-b border-line pb-8 sm:grid-cols-2 md:grid-cols-3">
                  {grid.map((a) => (
                    <GridCard key={a.id} a={a} cat={C(a.category)} />
                  ))}
                </div>
              )}
              <div className="grid gap-6">
                {(page === 1 ? list : items).map((a, i) => (
                  <React.Fragment key={a.id}>
                    <div className="border-b border-line pb-6">
                      <RowCard a={a} cat={C(a.category)} showSummary />
                    </div>
                    {i === 5 && <AdSlot slot="home_between_3" />}
                  </React.Fragment>
                ))}
              </div>
            </>
          )}

          {(page > 1 || hasNext) && (
            <nav className="mt-10 flex items-center justify-center gap-2" aria-label="পৃষ্ঠা">
              {page > 1 && (
                <Link href={href(page - 1)} className="inline-flex h-11 items-center gap-1 rounded-full border border-line-2 px-5 text-[15px] font-semibold hover:border-brand hover:text-brand" rel="prev">
                  <ChevronLeft className="h-4 w-4" /> <Tx>আগের</Tx>
                </Link>
              )}
              <span className="px-3 text-[14px] text-muted"><Tx>পৃষ্ঠা</Tx> <N>{page}</N></span>
              {hasNext && (
                <Link href={href(page + 1)} className="inline-flex h-11 items-center gap-1 rounded-full bg-ink px-5 text-[15px] font-semibold text-white hover:bg-brand" rel="next">
                  <Tx>আরও খবর</Tx> <ChevronRight className="h-4 w-4" />
                </Link>
              )}
            </nav>
          )}
        </div>

        <aside className="no-print space-y-8">
          <AdSlot slot="sidebar_1" />
          {sideLatest && sideLatest.length > 0 && (
            <section>
              <h2 className="mb-1 border-b-2 border-ink pb-2 font-head text-[19px] font-bold"><Tx>সর্বশেষ</Tx></h2>
              <div className="divide-y divide-line">
                {sideLatest.map((a) => (
                  <ListItem key={a.id} a={a} />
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
  );
}
