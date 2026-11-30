import React from 'react';
import Link from 'next/link';
import { PlayCircle, Camera, MapPin } from 'lucide-react';
import type { ArticleListItem, CategoryDef } from '../../types';
import { img, srcSet, videoThumb } from '../../lib/image';
import TimeAgo from './TimeAgo';
import { Tx } from './SiteProvider';

export const articleHref = (a: { id: string }) => `/news/${a.id}`;

export function catName(categories: CategoryDef[], slug: string) {
  return categories.find((c) => c.slug === slug)?.nameBn || slug;
}

function MediaBadge({ a, size = 'sm' }: { a: ArticleListItem; size?: 'sm' | 'lg' }) {
  if (a.type !== 'video' && a.type !== 'photo') return null;
  const Icon = a.type === 'video' ? PlayCircle : Camera;
  const dim = size === 'lg' ? 'h-14 w-14' : 'h-8 w-8';
  return (
    <span className="pointer-events-none absolute inset-0 flex items-center justify-center">
      <span className={`flex ${dim} items-center justify-center rounded-full bg-black/55 text-white backdrop-blur-sm`}>
        <Icon className={size === 'lg' ? 'h-8 w-8' : 'h-5 w-5'} aria-hidden />
      </span>
    </span>
  );
}

export function Thumb({
  a,
  ratio = 'aspect-[16/9]',
  sizes = '(max-width: 768px) 100vw, 33vw',
  width = 640,
  priority = false,
  badge = 'sm',
  className = '',
}: {
  a: ArticleListItem;
  ratio?: string;
  sizes?: string;
  width?: number;
  priority?: boolean;
  badge?: 'sm' | 'lg' | 'none';
  className?: string;
}) {
  const src = a.type === 'video' ? videoThumb(a) : a.imageUrl;
  return (
    <div className={`thumb ${ratio} ${className}`}>
      {src ? (
        <img
          src={img(src, width)}
          srcSet={srcSet(src)}
          sizes={sizes}
          alt={a.imageCaption || a.title}
          loading={priority ? 'eager' : 'lazy'}
          fetchPriority={priority ? 'high' : undefined}
          decoding="async"
        />
      ) : (
        <div className="absolute inset-0 flex items-center justify-center bg-soft">
          <img src="/logo-header.png" alt="" className="h-12 w-12 opacity-25 grayscale" />
        </div>
      )}
      {badge !== 'none' && <MediaBadge a={a} size={badge} />}
    </div>
  );
}

function Meta({ a, cat, showCat = true, className = '' }: { a: ArticleListItem; cat?: string; showCat?: boolean; className?: string }) {
  return (
    <div className={`flex flex-wrap items-center gap-x-2 text-[13px] text-faint ${className}`}>
      {showCat && cat && <span className="font-semibold text-brand">{cat}</span>}
      {showCat && cat && <span aria-hidden>·</span>}
      <TimeAgo ms={a.publishedAt} />
    </div>
  );
}

/** Large lead story — the strongest visual element on the page. */
export function LeadCard({ a, cat }: { a: ArticleListItem; cat?: string }) {
  return (
    <article>
      <Link href={articleHref(a)} className="group block">
        <Thumb a={a} ratio="aspect-[16/9]" width={1100} sizes="(max-width: 1024px) 100vw, 640px" priority badge="lg" />
        <div className="pt-3 md:pt-4">
          {a.breaking && <span className="mb-1.5 inline-block bg-breaking px-2 py-0.5 text-xs font-bold text-white"><Tx>ব্রেকিং</Tx></span>}
          <h2 className="hl font-head text-[24px] font-bold leading-[1.32] text-ink md:text-[34px]">{a.title}</h2>
          {a.summary && <p className="mt-2 text-[16px] leading-[1.7] text-muted md:text-[17px] clamp-3">{a.summary}</p>}
          <Meta a={a} cat={cat} className="mt-2.5" />
        </div>
      </Link>
    </article>
  );
}

/** Compact headline with small thumbnail to the right (top stories / latest lists). */
export function RowCard({ a, cat, thumb = true, showSummary = false }: { a: ArticleListItem; cat?: string; thumb?: boolean; showSummary?: boolean }) {
  return (
    <article>
      <Link href={articleHref(a)} className="group flex gap-3">
        <div className="min-w-0 flex-1">
          <h3 className="hl font-head text-[17px] font-semibold leading-[1.45] text-ink md:text-[18px] clamp-3">{a.title}</h3>
          {showSummary && a.summary && <p className="mt-1 text-[14px] leading-relaxed text-muted clamp-2">{a.summary}</p>}
          <Meta a={a} cat={cat} className="mt-1.5" />
        </div>
        {thumb && (a.imageUrl || a.videoUrl) && (
          <Thumb a={a} ratio="aspect-[4/3]" width={240} sizes="120px" className="w-[108px] shrink-0 md:w-[120px]" />
        )}
      </Link>
    </article>
  );
}

/** Standard grid card: image, category, headline, time. */
export function GridCard({ a, cat, summary = false, big = false }: { a: ArticleListItem; cat?: string; summary?: boolean; big?: boolean }) {
  return (
    <article>
      <Link href={articleHref(a)} className="group block">
        <Thumb a={a} width={big ? 900 : 560} sizes={big ? '(max-width: 768px) 100vw, 50vw' : '(max-width: 768px) 100vw, 33vw'} />
        <div className="pt-2.5">
          <h3 className={`hl font-head font-semibold leading-[1.42] text-ink ${big ? 'text-[21px] md:text-[24px] font-bold' : 'text-[18px] md:text-[19px]'} clamp-3`}>
            {a.title}
          </h3>
          {summary && a.summary && <p className="mt-1.5 text-[15px] leading-relaxed text-muted clamp-2">{a.summary}</p>}
          <Meta a={a} cat={cat} className="mt-1.5" />
        </div>
      </Link>
    </article>
  );
}

/** Text-only list item with time — used for "সর্বশেষ" sidebar. */
export function ListItem({ a, index }: { a: ArticleListItem; index?: number }) {
  return (
    <article>
      <Link href={articleHref(a)} className="group flex gap-3 py-3">
        {index !== undefined && <span className="w-7 shrink-0 font-head text-[26px] font-bold leading-none text-line-2">{index}</span>}
        <div className="min-w-0">
          <h3 className="hl font-head text-[16px] font-semibold leading-[1.5] text-ink clamp-2">{a.title}</h3>
          <TimeAgo ms={a.publishedAt} className="mt-0.5 block text-[12px] text-faint" />
        </div>
      </Link>
    </article>
  );
}

/** Opinion card: author-led. */
export function OpinionCard({ a }: { a: ArticleListItem }) {
  return (
    <article>
      <Link href={articleHref(a)} className="group block border-l-2 border-brand pl-3">
        <h3 className="hl font-head text-[18px] font-semibold leading-[1.45] text-ink clamp-3">{a.title}</h3>
        {a.author && (
          <p className="mt-1.5 text-[14px] text-muted">
            <span className="font-semibold text-ink-2">{a.author}</span>
            {a.authorDesignation ? `, ${a.authorDesignation}` : ''}
          </p>
        )}
      </Link>
    </article>
  );
}

export function LocalCard({ a }: { a: ArticleListItem }) {
  return (
    <article>
      <Link href={articleHref(a)} className="group flex gap-3">
        <Thumb a={a} ratio="aspect-[4/3]" width={240} sizes="120px" className="w-[110px] shrink-0" />
        <div className="min-w-0">
          {(a.district || a.upazila) && (
            <span className="mb-1 inline-flex items-center gap-1 text-[12px] font-semibold text-brand">
              <MapPin className="h-3 w-3" aria-hidden />
              {[a.upazila, a.district].filter(Boolean).join(', ')}
            </span>
          )}
          <h3 className="hl font-head text-[16px] font-semibold leading-[1.45] text-ink clamp-3">{a.title}</h3>
          <TimeAgo ms={a.publishedAt} className="mt-1 block text-[12px] text-faint" />
        </div>
      </Link>
    </article>
  );
}

export function SectionTitle({ title, href, more = 'সব খবর', as: Tag = 'h2' }: { title: string; href?: string; more?: string; as?: 'h1' | 'h2' }) {
  return (
    <div className="section-title">
      <Tag className="font-head">
        {href ? (
          <Link href={href} className="hover:text-brand">
            <Tx>{title}</Tx>
          </Link>
        ) : (
          <Tx>{title}</Tx>
        )}
      </Tag>
      {href && (
        <Link href={href} className="ml-auto shrink-0 text-[14px] font-semibold text-brand hover:underline">
          <Tx>{more}</Tx> →
        </Link>
      )}
    </div>
  );
}
