'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Home, Clock, PlayCircle, LayoutGrid, ArrowUp } from 'lucide-react';
import { useSiteData, useT } from './SiteProvider';
import { Tx } from './SiteProvider';

export default function BottomNav() {
  const { settings } = useSiteData();
  const t = useT();
  const pathname = usePathname();
  const [showTop, setShowTop] = useState(false);

  useEffect(() => {
    const onScroll = () => setShowTop(window.scrollY > 800);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const items = [
    { href: '/', label: 'প্রচ্ছদ', icon: Home },
    { href: '/latest', label: 'সর্বশেষ', icon: Clock },
    { href: '/video', label: 'ভিডিও', icon: PlayCircle },
  ];

  return (
    <>
      {showTop && (
        <button
          onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
          className={`no-print fixed right-4 z-40 inline-flex h-11 w-11 items-center justify-center rounded-full border border-line bg-white text-ink shadow-md hover:text-brand md:bottom-6 ${
            settings.showBottomNav ? 'bottom-[136px]' : 'bottom-24'
          }`}
          aria-label={t('উপরে যান')}
        >
          <ArrowUp className="h-5 w-5" />
        </button>
      )}
      {settings.showBottomNav && (
        <nav className="no-print pb-safe fixed inset-x-0 bottom-0 z-50 border-t border-line bg-white md:hidden" aria-label={t('দ্রুত নেভিগেশন')}>
          <ul className="grid h-14 grid-cols-4">
            {items.map(({ href, label, icon: Icon }) => {
              const active = href === '/' ? pathname === '/' : pathname?.startsWith(href);
              return (
                <li key={href}>
                  <Link href={href} className={`flex h-full flex-col items-center justify-center gap-0.5 text-[11px] ${active ? 'text-brand' : 'text-muted'}`}>
                    <Icon className="h-5 w-5" aria-hidden />
                    {t(label)}
                  </Link>
                </li>
              );
            })}
            <li>
              <button
                onClick={() => window.dispatchEvent(new Event('c24:open-menu'))}
                className="flex h-full w-full flex-col items-center justify-center gap-0.5 text-[11px] text-muted"
              >
                <LayoutGrid className="h-5 w-5" aria-hidden />
                <Tx>বিভাগ</Tx>
              </button>
            </li>
          </ul>
        </nav>
      )}
    </>
  );
}
