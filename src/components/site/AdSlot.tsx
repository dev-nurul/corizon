'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import type { Ad, AdSlot as AdSlotName } from '../../types';
import { useSiteData, useT } from './SiteProvider';
import { incrementField } from '../../lib/firebaseLazy';
import { Tx } from './SiteProvider';

/** Reserved box widths per slot (responsive) so ads sit in a predictable frame. */
const SLOT_BOX: Record<AdSlotName, string> = {
  header_top: 'max-w-[320px] md:max-w-[970px]',
  home_between_1: 'max-w-[320px] md:max-w-[970px]',
  home_between_2: 'max-w-[320px] md:max-w-[970px]',
  home_between_3: 'max-w-[320px] md:max-w-[970px]',
  sidebar_1: 'max-w-[300px]',
  sidebar_2: 'max-w-[300px]',
  article_top: 'max-w-[320px] md:max-w-[728px]',
  article_inline: 'max-w-[300px] md:max-w-[728px]',
  article_bottom: 'max-w-[300px] md:max-w-[728px]',
  category_top: 'max-w-[320px] md:max-w-[970px]',
  footer_top: 'max-w-[320px] md:max-w-[970px]',
  mobile_sticky: 'max-w-[360px]',
};

function inWindow(ad: Ad, now: number) {
  if (ad.startAt && now < ad.startAt) return false;
  if (ad.endAt && now > ad.endAt) return false;
  return true;
}

/** Returns eligible ads for a slot/device, highest priority group first. */
export function useSlotAds(slot: AdSlotName) {
  const { ads } = useSiteData();
  return useMemo(() => {
    const now = Date.now();
    return ads.filter((a) => a.slot === slot && a.active && inWindow(a, now)).sort((a, b) => b.priority - a.priority);
  }, [ads, slot]);
}

function pick(list: Ad[], seed: number): Ad | null {
  if (!list.length) return null;
  const top = list[0].priority;
  const group = list.filter((a) => a.priority === top);
  return group[seed % group.length];
}

export default function AdSlot({
  slot,
  className = '',
  label = true,
}: {
  slot: AdSlotName;
  className?: string;
  label?: boolean;
}) {
  const list = useSlotAds(slot);
  // Rotation among equal-priority creatives happens after mount to keep SSR deterministic.
  const [seed, setSeed] = useState(0);
  useEffect(() => {
    setSeed(Math.floor(Math.random() * 1000));
  }, []);

  const desktop = pick(list.filter((a) => a.device !== 'mobile'), seed);
  const mobile = pick(list.filter((a) => a.device !== 'desktop'), seed);
  if (!desktop && !mobile) return null;

  const box = SLOT_BOX[slot];
  const same = desktop && mobile && desktop.id === mobile.id;

  return (
    <div className={`ad-slot w-full ${className}`} data-slot={slot}>
      {same ? (
        <AdFrame ad={desktop!} boxClass={box} label={label} />
      ) : (
        <>
          {desktop && (
            <div className="hidden md:block">
              <AdFrame ad={desktop} boxClass={box} label={label} />
            </div>
          )}
          {mobile && (
            <div className="md:hidden">
              <AdFrame ad={mobile} boxClass={box} label={label} />
            </div>
          )}
        </>
      )}
    </div>
  );
}

function AdFrame({ ad, boxClass, label }: { ad: Ad; boxClass: string; label: boolean }) {
  const onClick = () => {
    incrementField('ads', ad.id, 'clicks', 1);
  };
  return (
    <div className={`mx-auto w-full ${boxClass}`}>
      {label && <div className="ad-label"><Tx>বিজ্ঞাপন</Tx></div>}
      {ad.kind === 'image' && <ImageAd ad={ad} onClick={onClick} />}
      {ad.kind === 'html' && <HtmlAd ad={ad} />}
      {ad.kind === 'adsense' && <AdsenseAd ad={ad} />}
    </div>
  );
}

function ImageAd({ ad, onClick }: { ad: Ad; onClick: () => void }) {
  const desktopSrc = ad.imageUrl || ad.mobileImageUrl;
  const mobileSrc = ad.mobileImageUrl || ad.imageUrl;
  if (!desktopSrc) return null;
  // <picture> + plain <img>: GIF/WebP/PNG are served as-is so animated GIFs keep animating.
  const pic = (
    <picture>
      {mobileSrc !== desktopSrc && <source media="(max-width: 767px)" srcSet={mobileSrc} />}
      <img
        src={desktopSrc}
        alt={ad.altText || ad.name || 'বিজ্ঞাপন'}
        loading="lazy"
        decoding="async"
        className="mx-auto block h-auto max-w-full"
      />
    </picture>
  );
  if (!ad.linkUrl) return pic;
  return (
    <a
      href={ad.linkUrl}
      target={ad.newTab ? '_blank' : undefined}
      rel="sponsored noopener noreferrer"
      onClick={onClick}
      className="block"
    >
      {pic}
    </a>
  );
}

/** Third-party HTML runs in a sandboxed iframe that auto-sizes to its content. */
function HtmlAd({ ad }: { ad: Ad }) {
  const ref = useRef<HTMLIFrameElement>(null);
  const [height, setHeight] = useState(90);
  const id = useMemo(() => `ad-${ad.id}-${Math.random().toString(36).slice(2, 8)}`, [ad.id]);

  useEffect(() => {
    const onMsg = (e: MessageEvent) => {
      if (e.data && e.data.__adFrame === id && typeof e.data.h === 'number') {
        setHeight(Math.min(1200, Math.max(30, Math.ceil(e.data.h))));
      }
    };
    window.addEventListener('message', onMsg);
    return () => window.removeEventListener('message', onMsg);
  }, [id]);

  const srcDoc = `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><base target="_blank"><style>html,body{margin:0;padding:0;overflow:hidden;display:flex;justify-content:center}img{max-width:100%;height:auto}</style></head><body>${ad.html}<script>(function(){function p(){parent.postMessage({__adFrame:${JSON.stringify(id)},h:document.documentElement.scrollHeight},'*')}window.addEventListener('load',p);new ResizeObserver(p).observe(document.body);setTimeout(p,500);setTimeout(p,2000)})()</script></body></html>`;

  return (
    <iframe
      ref={ref}
      title={ad.name || 'Advertisement'}
      srcDoc={srcDoc}
      sandbox="allow-scripts allow-popups allow-popups-to-escape-sandbox allow-forms"
      loading="lazy"
      className="mx-auto block w-full border-0"
      style={{ height }}
    />
  );
}

function AdsenseAd({ ad }: { ad: Ad }) {
  const { settings } = useSiteData();
  const pushed = useRef(false);
  useEffect(() => {
    if (pushed.current) return;
    pushed.current = true;
    try {
      ((window as any).adsbygoogle = (window as any).adsbygoogle || []).push({});
    } catch {
      /* ignore */
    }
  }, []);
  if (!settings.adsenseClient || !ad.adsenseSlot) return null;
  return (
    <ins
      className="adsbygoogle block"
      style={{ display: 'block' }}
      data-ad-client={settings.adsenseClient}
      data-ad-slot={ad.adsenseSlot}
      data-ad-format="auto"
      data-full-width-responsive="true"
    />
  );
}

export function MobileStickyAd() {
  const { settings } = useSiteData();
  const t = useT();
  const list = useSlotAds('mobile_sticky');
  const [closed, setClosed] = useState(true);
  useEffect(() => {
    try {
      setClosed(sessionStorage.getItem('c24-sticky-closed') === '1');
    } catch {
      setClosed(false);
    }
  }, []);
  const ad = list.find((a) => a.device !== 'desktop');
  if (!settings.showMobileStickyAd || !ad || closed) return null;
  return (
    <div
      className={`ad-slot no-print fixed inset-x-0 z-40 border-t border-line bg-white/95 shadow-[0_-2px_8px_rgba(0,0,0,.06)] backdrop-blur md:hidden ${
        settings.showBottomNav ? 'bottom-[56px]' : 'bottom-0'
      }`}
    >
      <button
        aria-label={t('বিজ্ঞাপন বন্ধ করুন')}
        onClick={() => {
          setClosed(true);
          try {
            sessionStorage.setItem('c24-sticky-closed', '1');
          } catch {}
        }}
        className="absolute -top-6 right-2 flex h-6 items-center rounded-t-md border border-b-0 border-line bg-white px-2 text-xs text-muted"
      >
        <Tx>✕ বন্ধ</Tx>
      </button>
      <div className="mx-auto flex max-h-[70px] max-w-[360px] items-center justify-center overflow-hidden py-1">
        {ad.kind === 'image' ? <ImageAd ad={ad} onClick={() => incrementField('ads', ad.id, 'clicks', 1)} /> : ad.kind === 'html' ? <HtmlAd ad={ad} /> : <AdsenseAd ad={ad} />}
      </div>
    </div>
  );
}
