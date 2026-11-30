'use client';

import React, { useEffect, useState } from 'react';
import { Facebook, Link2, Printer, Check, Share2, Minus, Plus, MessageCircle } from 'lucide-react';
import { incrementField } from '../../lib/firebaseLazy';
import type { Reactions as R } from '../../types';
import { Tx, useT, useNum } from './SiteProvider';

const SIZES = [1, 1.0625, 1.125, 1.25, 1.375, 1.5];

export function ShareBar({ url, title, compact = false }: { url: string; title: string; compact?: boolean }) {
  const t = useT();
  const [copied, setCopied] = useState(false);
  const [canShare, setCanShare] = useState(false);
  const [size, setSize] = useState(2);

  useEffect(() => {
    setCanShare(typeof navigator !== 'undefined' && !!navigator.share);
    try {
      const v = Number(localStorage.getItem('c24-fs'));
      if (v >= 0 && v < SIZES.length) setSize(v);
    } catch {}
  }, []);

  useEffect(() => {
    document.documentElement.style.setProperty('--article-fs', `${SIZES[size]}rem`);
    try {
      localStorage.setItem('c24-fs', String(size));
    } catch {}
  }, [size]);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url);
    } catch {
      const t = document.createElement('textarea');
      t.value = url;
      document.body.appendChild(t);
      t.select();
      document.execCommand('copy');
      t.remove();
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const btn = 'inline-flex h-9 w-9 items-center justify-center rounded-full border border-line text-ink-2 transition-colors hover:border-brand hover:text-brand';
  const enc = encodeURIComponent;

  return (
    <div className="no-print flex flex-wrap items-center gap-2">
      <a className={`${btn} hover:!border-[#1877f2] hover:!text-[#1877f2]`} href={`https://www.facebook.com/sharer/sharer.php?u=${enc(url)}`} target="_blank" rel="noopener noreferrer" aria-label={t('ফেসবুকে শেয়ার করুন')}>
        <Facebook className="h-4 w-4" />
      </a>
      <a className={`${btn} hover:!border-[#25d366] hover:!text-[#25d366]`} href={`https://wa.me/?text=${enc(`${title} ${url}`)}`} target="_blank" rel="noopener noreferrer" aria-label={t('হোয়াটসঅ্যাপে শেয়ার করুন')}>
        <MessageCircle className="h-4 w-4" />
      </a>
      <a className={btn} href={`https://twitter.com/intent/tweet?url=${enc(url)}&text=${enc(title)}`} target="_blank" rel="noopener noreferrer" aria-label={t('এক্স-এ শেয়ার করুন')}>
        <span className="text-[13px] font-bold">𝕏</span>
      </a>
      <button className={btn} onClick={copy} aria-label={t('লিংক কপি করুন')} title={t('লিংক কপি করুন')}>
        {copied ? <Check className="h-4 w-4 text-green-600" /> : <Link2 className="h-4 w-4" />}
      </button>
      {canShare && (
        <button className={`${btn} md:hidden`} onClick={() => navigator.share({ title, url }).catch(() => {})} aria-label={t('শেয়ার')}>
          <Share2 className="h-4 w-4" />
        </button>
      )}
      {!compact && (
        <>
          <span className="mx-1 hidden h-5 w-px bg-line sm:block" />
          <div className="flex items-center rounded-full border border-line" role="group" aria-label={t('লেখার আকার')}>
            <button className="inline-flex h-9 w-9 items-center justify-center text-ink-2 hover:text-brand disabled:opacity-30" onClick={() => setSize((s) => Math.max(0, s - 1))} disabled={size === 0} aria-label={t('লেখা ছোট করুন')}>
              <Minus className="h-3.5 w-3.5" />
            </button>
            <span className="select-none px-0.5 text-[13px] font-semibold"><Tx>অ</Tx></span>
            <button className="inline-flex h-9 w-9 items-center justify-center text-ink-2 hover:text-brand disabled:opacity-30" onClick={() => setSize((s) => Math.min(SIZES.length - 1, s + 1))} disabled={size === SIZES.length - 1} aria-label={t('লেখা বড় করুন')}>
              <Plus className="h-3.5 w-3.5" />
            </button>
          </div>
          <button className={btn} onClick={() => window.print()} aria-label={t('প্রিন্ট করুন')} title={t('প্রিন্ট')}>
            <Printer className="h-4 w-4" />
          </button>
        </>
      )}
      {copied && <span className="text-[13px] text-green-700" role="status"><Tx>লিংক কপি হয়েছে</Tx></span>}
    </div>
  );
}

const REACTIONS: { key: keyof R; emoji: string; label: string }[] = [
  { key: 'like', emoji: '👍', label: 'ভালো লেগেছে' },
  { key: 'love', emoji: '❤️', label: 'ভালোবাসা' },
  { key: 'wow', emoji: '😮', label: 'বিস্মিত' },
  { key: 'sad', emoji: '😢', label: 'দুঃখিত' },
  { key: 'angry', emoji: '😠', label: 'ক্ষুব্ধ' },
];

export function Reactions({ id, initial }: { id: string; initial: R }) {
  const t = useT();
  const n = useNum();
  const [counts, setCounts] = useState<R>(initial);
  const [mine, setMine] = useState<string | null>(null);

  useEffect(() => {
    try {
      setMine(localStorage.getItem(`c24-r-${id}`));
    } catch {}
  }, [id]);

  const react = (key: keyof R) => {
    if (mine) return;
    setMine(key);
    setCounts((c) => ({ ...c, [key]: (c[key] || 0) + 1 }));
    try {
      localStorage.setItem(`c24-r-${id}`, key);
    } catch {}
    incrementField('news', id, `reactions.${key}`, 1);
  };

  return (
    <div className="no-print rounded-lg border border-line p-4">
      <p className="mb-3 text-center font-head text-[17px] font-semibold"><Tx>খবরটি পড়ে আপনার অনুভূতি কী?</Tx></p>
      <div className="flex flex-wrap justify-center gap-2">
        {REACTIONS.map((r) => (
          <button
            key={r.key}
            onClick={() => react(r.key)}
            disabled={!!mine}
            aria-pressed={mine === r.key}
            className={`flex min-w-[64px] flex-col items-center rounded-lg border px-3 py-2 transition ${
              mine === r.key ? 'border-brand bg-brand-soft' : 'border-line hover:border-line-2 hover:bg-soft'
            } disabled:cursor-default`}
          >
            <span className="text-2xl leading-none" aria-hidden>{r.emoji}</span>
            <span className="mt-1 text-[12px] text-muted">{t(r.label)}</span>
            <span className="text-[13px] font-semibold">{n(counts[r.key] || 0)}</span>
          </button>
        ))}
      </div>
    </div>
  );
}

/** Counts one view per article per browser session. */
export function ViewPing({ id }: { id: string }) {
  useEffect(() => {
    const key = `c24-v-${id}`;
    try {
      if (sessionStorage.getItem(key)) return;
      sessionStorage.setItem(key, '1');
    } catch {}
    const t = setTimeout(() => incrementField('news', id, 'views', 1), 2500);
    return () => clearTimeout(t);
  }, [id]);
  return null;
}
