'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useSiteData, useT } from './SiteProvider';

export interface TickerHeadline {
  id: string;
  text: string;
  url: string;
}

/** Slim breaking-news bar. Scroll or manual mode is chosen in admin. */
export default function Ticker({ articleItems }: { articleItems: TickerHeadline[] }) {
  const { settings } = useSiteData();
  const t = useT();
  const [now, setNow] = useState(0);
  useEffect(() => setNow(Date.now()), []);

  const items = useMemo(() => {
    const manual = (settings.tickerItems || [])
      .filter((t) => t.text && (!t.expiresAt || !now || t.expiresAt > now))
      .map((t) => ({ id: t.id, text: t.text, url: t.url }));
    const fromArticles = settings.tickerIncludeBreakingArticles ? articleItems : [];
    return [...manual, ...fromArticles];
  }, [settings.tickerItems, settings.tickerIncludeBreakingArticles, articleItems, now]);

  const [idx, setIdx] = useState(0);
  useEffect(() => {
    if (settings.tickerMode !== 'manual' || items.length < 2) return;
    const t = setInterval(() => setIdx((i) => (i + 1) % items.length), 6000);
    return () => clearInterval(t);
  }, [settings.tickerMode, items.length]);

  if (!settings.tickerEnabled || items.length === 0) return null;

  const label = (
    <span className="relative z-10 flex shrink-0 items-center gap-1.5 bg-breaking px-3 text-[13px] font-bold text-white md:px-4 md:text-sm">
      <span className="relative flex h-2 w-2">
        <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-white opacity-60 motion-reduce:animate-none" />
        <span className="relative inline-flex h-2 w-2 rounded-full bg-white" />
      </span>
      {settings.tickerLabel || t('ব্রেকিং')}
    </span>
  );

  const Item = ({ it }: { it: TickerHeadline }) =>
    it.url ? (
      <Link href={it.url} className="hover:text-brand hover:underline">
        {it.text}
      </Link>
    ) : (
      <span>{it.text}</span>
    );

  if (settings.tickerMode === 'manual') {
    const it = items[idx % items.length];
    return (
      <div className="no-print border-b border-line bg-white" role="region" aria-label={t('ব্রেকিং নিউজ')}>
        <div className="mx-auto flex h-10 max-w-[1240px] items-stretch md:px-4 lg:px-6">
          {label}
          <div className="flex min-w-0 flex-1 items-center px-3 text-[15px] font-medium text-ink" aria-live="polite">
            <span className="truncate">
              <Item it={it} />
            </span>
          </div>
          {items.length > 1 && (
            <div className="flex items-center gap-0.5 pr-2">
              <button className="rounded p-1.5 text-muted hover:bg-soft" aria-label={t('আগের')} onClick={() => setIdx((i) => (i - 1 + items.length) % items.length)}>
                <ChevronLeft className="h-4 w-4" />
              </button>
              <button className="rounded p-1.5 text-muted hover:bg-soft" aria-label={t('পরের')} onClick={() => setIdx((i) => (i + 1) % items.length)}>
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          )}
        </div>
      </div>
    );
  }

  const duration = Math.max(30, items.reduce((n, i) => n + i.text.length, 0) * 0.22);
  const row = (key: string) => (
    <span className="flex items-center" key={key} aria-hidden={key === 'b' ? true : undefined}>
      {items.map((it) => (
        <span key={`${key}-${it.id}`} className="flex items-center whitespace-nowrap px-5">
          <span className="mr-5 inline-block h-1.5 w-1.5 rounded-full bg-breaking" aria-hidden />
          <Item it={it} />
        </span>
      ))}
    </span>
  );

  return (
    <div className="no-print border-b border-line bg-white" role="region" aria-label={t('ব্রেকিং নিউজ')}>
      <div className="mx-auto flex h-10 max-w-[1240px] items-stretch md:px-4 lg:px-6">
        {label}
        <div className="ticker-wrap relative flex min-w-0 flex-1 items-center overflow-hidden text-[15px] font-medium text-ink">
          <div className="ticker-track" style={{ animationDuration: `${duration}s` }}>
            {row('a')}
            {row('b')}
          </div>
        </div>
      </div>
    </div>
  );
}
