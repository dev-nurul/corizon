'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { Menu, X, Search, PlayCircle, Radio, Camera, User, Newspaper, Globe2, CloudSun, ChevronRight } from 'lucide-react';
import { useSiteData } from './SiteProvider';
import { banglaCalendarDate, formatBnDate, formatEnDate, bn } from '../../lib/bangla';

function useToday() {
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    setNow(Date.now());
    const t = setInterval(() => setNow(Date.now()), 60_000);
    return () => clearInterval(t);
  }, []);
  return now;
}

function Weather() {
  const { settings } = useSiteData();
  const [temp, setTemp] = useState<number | null>(null);
  useEffect(() => {
    if (!settings.showWeather) return;
    const key = `c24-wx-${settings.weatherLat},${settings.weatherLon}`;
    try {
      const cached = JSON.parse(sessionStorage.getItem(key) || 'null');
      if (cached && Date.now() - cached.t < 30 * 60_000) {
        setTemp(cached.v);
        return;
      }
    } catch {}
    const ctrl = new AbortController();
    fetch(
      `https://api.open-meteo.com/v1/forecast?latitude=${settings.weatherLat}&longitude=${settings.weatherLon}&current=temperature_2m&timezone=Asia%2FDhaka`,
      { signal: ctrl.signal },
    )
      .then((r) => r.json())
      .then((j) => {
        const v = Math.round(j?.current?.temperature_2m);
        if (Number.isFinite(v)) {
          setTemp(v);
          try {
            sessionStorage.setItem(key, JSON.stringify({ t: Date.now(), v }));
          } catch {}
        }
      })
      .catch(() => {});
    return () => ctrl.abort();
  }, [settings.showWeather, settings.weatherLat, settings.weatherLon]);
  if (!settings.showWeather || temp === null) return null;
  return (
    <span className="inline-flex items-center gap-1">
      <CloudSun className="h-3.5 w-3.5 text-brand" aria-hidden />
      {settings.weatherCity} {bn(temp)}°সে.
    </span>
  );
}

export default function Header() {
  const { settings, categories } = useSiteData();
  const now = useToday();
  const pathname = usePathname();
  const router = useRouter();
  const [drawer, setDrawer] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [q, setQ] = useState('');
  const searchRef = useRef<HTMLInputElement>(null);
  const navCats = categories.filter((c) => c.showInNav);

  useEffect(() => {
    setDrawer(false);
    setSearchOpen(false);
  }, [pathname]);

  useEffect(() => {
    document.body.style.overflow = drawer ? 'hidden' : '';
    return () => {
      document.body.style.overflow = '';
    };
  }, [drawer]);

  useEffect(() => {
    if (searchOpen) searchRef.current?.focus();
  }, [searchOpen]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setDrawer(false);
        setSearchOpen(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  useEffect(() => {
    const open = () => setDrawer(true);
    window.addEventListener('c24:open-menu', open);
    return () => window.removeEventListener('c24:open-menu', open);
  }, []);

  const submitSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const term = q.trim();
    if (!term) return;
    router.push(`/search?q=${encodeURIComponent(term)}`);
    setSearchOpen(false);
  };

  const isActive = (href: string) => (href === '/' ? pathname === '/' : pathname?.startsWith(href));

  return (
    <>
      {/* ── Utility bar (desktop) ── */}
      <div className="no-print hidden border-b border-line bg-soft text-[13px] text-muted md:block">
        <div className="mx-auto flex h-9 max-w-[1240px] items-center justify-between px-4 lg:px-6">
          <div className="flex items-center gap-3" suppressHydrationWarning>
            {now ? (
              <>
                <span>{formatBnDate(now, false, true)}</span>
                <span className="text-line-2">|</span>
                <span>{banglaCalendarDate(now)}</span>
                <span className="text-line-2">|</span>
                <span className="font-[system-ui]">{formatEnDate(now)}</span>
              </>
            ) : (
              <span className="inline-block h-3 w-72 rounded skeleton" />
            )}
          </div>
          <div className="flex items-center gap-4">
            <Weather />
            {settings.epaperUrl && (
              <a href={settings.epaperUrl} target="_blank" rel="noopener" className="inline-flex items-center gap-1 hover:text-brand">
                <Newspaper className="h-3.5 w-3.5" aria-hidden /> ই-পেপার
              </a>
            )}
            {settings.englishUrl && (
              <a href={settings.englishUrl} target="_blank" rel="noopener" className="inline-flex items-center gap-1 hover:text-brand">
                <Globe2 className="h-3.5 w-3.5" aria-hidden /> English
              </a>
            )}
            <Link href="/admin" prefetch={false} className="inline-flex items-center gap-1 hover:text-brand">
              <User className="h-3.5 w-3.5" aria-hidden /> লগইন
            </Link>
          </div>
        </div>
      </div>

      {/* ── Masthead ── */}
      <div className="bg-white">
        <div className="mx-auto grid max-w-[1240px] grid-cols-[auto_1fr_auto] items-center gap-2 px-3 py-2 md:px-4 md:py-4 lg:px-6">
          <button
            onClick={() => setDrawer(true)}
            className="no-print -ml-1 inline-flex h-10 w-10 items-center justify-center rounded-full text-ink hover:bg-soft"
            aria-label="মেনু খুলুন"
          >
            <Menu className="h-6 w-6" />
          </button>

          <Link href="/" className="flex flex-col items-center justify-self-center leading-none" aria-label={`${settings.siteNameEn} — প্রচ্ছদ`}>
            <span className="flex items-center gap-2 md:gap-3">
              <img
                src={settings.logoUrl || '/logo-header.png'}
                alt=""
                width={56}
                height={56}
                className="h-9 w-9 object-contain md:h-14 md:w-14"
              />
              <span className="font-head text-[26px] font-bold tracking-tight text-ink md:text-[44px]">
                CORi<span className="text-brand">ZON</span>24
              </span>
            </span>
            <span className="mt-0.5 hidden text-[13px] font-medium text-muted md:mt-1 md:block md:text-[15px]">
              {settings.tagline}
            </span>
          </Link>

          <div className="no-print flex items-center gap-0.5 md:gap-1">
            <div className="hidden items-center gap-1 lg:flex">
              <Link href="/video" className="inline-flex items-center gap-1 rounded-full px-2.5 py-1.5 text-sm text-ink-2 hover:bg-soft hover:text-brand">
                <PlayCircle className="h-4 w-4" aria-hidden /> ভিডিও
              </Link>
              {settings.liveUrl ? (
                <a href={settings.liveUrl} target="_blank" rel="noopener" className="inline-flex items-center gap-1 rounded-full px-2.5 py-1.5 text-sm text-ink-2 hover:bg-soft hover:text-brand">
                  <Radio className="h-4 w-4 text-breaking" aria-hidden /> লাইভ
                </a>
              ) : null}
              <Link href="/photo" className="inline-flex items-center gap-1 rounded-full px-2.5 py-1.5 text-sm text-ink-2 hover:bg-soft hover:text-brand">
                <Camera className="h-4 w-4" aria-hidden /> ছবি
              </Link>
            </div>
            <button
              onClick={() => setSearchOpen((v) => !v)}
              className="inline-flex h-10 w-10 items-center justify-center rounded-full text-ink hover:bg-soft"
              aria-label="অনুসন্ধান"
              aria-expanded={searchOpen}
            >
              {searchOpen ? <X className="h-5 w-5" /> : <Search className="h-5 w-5" />}
            </button>
          </div>
        </div>

        {searchOpen && (
          <div className="no-print border-t border-line bg-white">
            <form onSubmit={submitSearch} className="mx-auto flex max-w-[760px] items-center gap-2 px-4 py-3" role="search">
              <Search className="h-5 w-5 shrink-0 text-faint" aria-hidden />
              <input
                ref={searchRef}
                value={q}
                onChange={(e) => setQ(e.target.value)}
                type="search"
                placeholder="খবর, বিষয় বা প্রতিবেদক খুঁজুন…"
                className="h-11 flex-1 border-0 bg-transparent text-base outline-none placeholder:text-faint"
                aria-label="অনুসন্ধান"
              />
              <button type="submit" className="h-10 rounded-full bg-brand px-5 text-sm font-semibold text-white hover:bg-brand-dark">
                খুঁজুন
              </button>
            </form>
          </div>
        )}
      </div>

      {/* ── Section nav (sticky) ── */}
      <nav className="no-print sticky top-0 z-40 border-y border-line bg-white/95 backdrop-blur supports-[backdrop-filter]:bg-white/85" aria-label="বিভাগসমূহ">
        <div className="mx-auto flex max-w-[1240px] items-center px-1 md:px-4 lg:px-6">
          <ul className="no-scrollbar flex flex-1 items-center overflow-x-auto whitespace-nowrap md:justify-center">
            <li>
              <Link
                href="/latest"
                className={`relative block px-3 py-3 text-[15px] font-semibold md:text-base ${isActive('/latest') ? 'text-brand' : 'text-breaking'}`}
              >
                সর্বশেষ
              </Link>
            </li>
            {navCats.map((c) => {
              const href = `/category/${c.slug}`;
              const active = isActive(href);
              return (
                <li key={c.slug}>
                  <Link
                    href={href}
                    className={`relative block px-2.5 py-3 text-[15px] font-medium transition-colors md:px-3 md:text-base ${
                      active ? 'text-brand after:absolute after:inset-x-2 after:bottom-0 after:h-[3px] after:bg-brand' : 'text-ink hover:text-brand'
                    }`}
                  >
                    {c.nameBn}
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      </nav>

      {/* ── Drawer ── */}
      <div
        className={`no-print fixed inset-0 z-[60] bg-black/40 transition-opacity ${drawer ? 'opacity-100' : 'pointer-events-none opacity-0'}`}
        onClick={() => setDrawer(false)}
        aria-hidden={!drawer}
      />
      <aside
        className={`no-print fixed inset-y-0 left-0 z-[61] flex w-[86%] max-w-[360px] flex-col bg-white shadow-xl transition-transform duration-300 ${
          drawer ? 'translate-x-0' : '-translate-x-full'
        }`}
        aria-label="প্রধান মেনু"
        aria-hidden={!drawer}
        inert={!drawer ? true : undefined}
      >
        <div className="flex items-center justify-between border-b border-line px-4 py-3">
          <span className="font-head text-xl font-bold">
            CORi<span className="text-brand">ZON</span>24
          </span>
          <button onClick={() => setDrawer(false)} className="inline-flex h-10 w-10 items-center justify-center rounded-full hover:bg-soft" aria-label="মেনু বন্ধ করুন">
            <X className="h-5 w-5" />
          </button>
        </div>
        <form onSubmit={submitSearch} className="border-b border-line p-4" role="search">
          <div className="flex items-center gap-2 rounded-full border border-line-2 px-3">
            <Search className="h-4 w-4 text-faint" aria-hidden />
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              type="search"
              placeholder="অনুসন্ধান করুন"
              className="h-10 flex-1 bg-transparent text-[15px] outline-none"
              aria-label="অনুসন্ধান"
            />
          </div>
        </form>
        <div className="flex-1 overflow-y-auto overscroll-contain px-2 py-2">
          <div className="grid grid-cols-3 gap-2 px-2 pb-3">
            <Link href="/video" className="flex flex-col items-center gap-1 rounded-lg bg-soft py-3 text-sm font-medium">
              <PlayCircle className="h-5 w-5 text-brand" /> ভিডিও
            </Link>
            <Link href="/photo" className="flex flex-col items-center gap-1 rounded-lg bg-soft py-3 text-sm font-medium">
              <Camera className="h-5 w-5 text-brand" /> ছবি
            </Link>
            {settings.liveUrl ? (
              <a href={settings.liveUrl} target="_blank" rel="noopener" className="flex flex-col items-center gap-1 rounded-lg bg-soft py-3 text-sm font-medium">
                <Radio className="h-5 w-5 text-breaking" /> লাইভ
              </a>
            ) : (
              <Link href="/latest" className="flex flex-col items-center gap-1 rounded-lg bg-soft py-3 text-sm font-medium">
                <Radio className="h-5 w-5 text-breaking" /> সর্বশেষ
              </Link>
            )}
          </div>
          <ul className="divide-y divide-line">
            <DrawerLink href="/" label="প্রচ্ছদ" />
            <DrawerLink href="/latest" label="সর্বশেষ" />
            {categories.map((c) => (
              <DrawerLink key={c.slug} href={`/category/${c.slug}`} label={c.nameBn} />
            ))}
            <DrawerLink href="/local" label="জেলা-উপজেলার খবর" />
          </ul>
          <div className="mt-4 flex flex-wrap gap-2 px-2 pb-6 text-sm">
            {settings.epaperUrl && (
              <a href={settings.epaperUrl} className="rounded-full border border-line px-3 py-1.5" target="_blank" rel="noopener">
                ই-পেপার
              </a>
            )}
            {settings.englishUrl && (
              <a href={settings.englishUrl} className="rounded-full border border-line px-3 py-1.5" target="_blank" rel="noopener">
                English
              </a>
            )}
            <Link href="/admin" prefetch={false} className="rounded-full border border-line px-3 py-1.5">
              লগইন
            </Link>
          </div>
        </div>
      </aside>
    </>
  );
}

function DrawerLink({ href, label }: { href: string; label: string }) {
  return (
    <li>
      <Link href={href} className="flex items-center justify-between px-3 py-3 text-[16px] font-medium text-ink hover:text-brand">
        {label}
        <ChevronRight className="h-4 w-4 text-faint" aria-hidden />
      </Link>
    </li>
  );
}
