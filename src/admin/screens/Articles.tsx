'use client';

import React, { useEffect, useMemo, useState } from 'react';
import {
  Search, PlusCircle, Trash2, Eye, Pencil, Copy, Star, Zap, Pin, Crown, Award, Table2, List, CheckSquare, Square,
  X, Save, Undo2, ChevronLeft, ChevronRight, Filter, Loader2, Tag, MapPin, UserPen, FolderInput, Send, FileClock,
} from 'lucide-react';
import { useAdmin } from '../AdminApp';
import { Badge, Button, Empty, Modal, PageHeader, useUI } from '../ui';
import { bulkDelete, bulkPatchArticles, bulkUpdateArticles, revalidate, saveArticle, arrayUnion } from '../api';
import type { NewsArticle } from '../../types';
import { ALL_DISTRICTS } from '../../lib/districts';
import { formatBnDate, timeAgo, bn } from '../../lib/bangla';
import { img } from '../../lib/image';

type FlagKey = 'breaking' | 'featured' | 'lead' | 'pinned' | 'special';
const FLAGS: { key: FlagKey; label: string; icon: React.ComponentType<{ className?: string }>; color: string }[] = [
  { key: 'lead', label: 'প্রধান খবর', icon: Crown, color: 'text-[#b8860b]' },
  { key: 'featured', label: 'শীর্ষ খবর', icon: Star, color: 'text-[#e6a100]' },
  { key: 'breaking', label: 'ব্রেকিং', icon: Zap, color: 'text-[#d0021b]' },
  { key: 'pinned', label: 'পিন', icon: Pin, color: 'text-[#1a56c4]' },
  { key: 'special', label: 'বিশেষ প্রতিবেদন', icon: Award, color: 'text-[#7b3fbf]' },
];

const TYPES: Record<string, string> = { article: 'সংবাদ', video: 'ভিডিও', photo: 'ফটো', opinion: 'মতামত', live: 'লাইভ' };
const PER_PAGE = 50;

function statusOf(a: NewsArticle): 'published' | 'draft' | 'scheduled' {
  if (a.status === 'draft') return 'draft';
  if (a.publishedAt > Date.now()) return 'scheduled';
  return 'published';
}

function StatusBadge({ a }: { a: NewsArticle }) {
  const s = statusOf(a);
  if (s === 'draft') return <Badge tone="gray">খসড়া</Badge>;
  if (s === 'scheduled') return <Badge tone="blue"><FileClock className="h-3 w-3" />নির্ধারিত</Badge>;
  return <Badge tone="green">প্রকাশিত</Badge>;
}

export default function ArticlesScreen() {
  const { articles, articlesLoading, categories, reporters, go, loadMoreArticles, articleLimit } = useAdmin();
  const { toast, confirm } = useUI();

  // Filters
  const [q, setQ] = useState('');
  const [status, setStatus] = useState<'all' | 'published' | 'draft' | 'scheduled'>('all');
  const [cat, setCat] = useState('all');
  const [flag, setFlag] = useState<'all' | FlagKey>('all');
  const [type, setType] = useState('all');
  const [sort, setSort] = useState<'new' | 'old' | 'views'>('new');
  const [page, setPage] = useState(1);
  const [showFilters, setShowFilters] = useState(false);

  // Selection / modes
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [mode, setMode] = useState<'list' | 'sheet'>('list');
  const [edits, setEdits] = useState<Record<string, Partial<NewsArticle>>>({});
  const [busy, setBusy] = useState<string | null>(null);
  const [bulkModal, setBulkModal] = useState<null | 'category' | 'reporter' | 'tag' | 'district' | 'schedule'>(null);

  useEffect(() => {
    try {
      const m = localStorage.getItem('c24-admin-mode');
      if (m === 'sheet' || m === 'list') setMode(m);
    } catch {}
  }, []);
  useEffect(() => {
    try {
      localStorage.setItem('c24-admin-mode', mode);
    } catch {}
  }, [mode]);
  useEffect(() => setPage(1), [q, status, cat, flag, type, sort]);

  const catName = (s: string) => categories.find((c) => c.slug === s)?.nameBn || s;

  const filtered = useMemo(() => {
    const term = q.trim().toLowerCase();
    let list = articles.filter((a) => {
      if (status !== 'all' && statusOf(a) !== status) return false;
      if (cat !== 'all' && a.category !== cat) return false;
      if (flag !== 'all' && !a[flag]) return false;
      if (type !== 'all' && a.type !== type) return false;
      if (term) {
        const hay = `${a.title} ${a.summary} ${a.author} ${a.tags.join(' ')} ${a.district} ${a.id}`.toLowerCase();
        if (!hay.includes(term)) return false;
      }
      return true;
    });
    list = [...list].sort((a, b) =>
      sort === 'views' ? b.views - a.views : sort === 'old' ? a.publishedAt - b.publishedAt : b.publishedAt - a.publishedAt,
    );
    return list;
  }, [articles, q, status, cat, flag, type, sort]);

  const pages = Math.max(1, Math.ceil(filtered.length / PER_PAGE));
  const pageItems = filtered.slice((page - 1) * PER_PAGE, page * PER_PAGE);
  const selIds = [...selected];
  const allOnPage = pageItems.length > 0 && pageItems.every((a) => selected.has(a.id));
  const dirtyCount = Object.keys(edits).length;

  const counts = useMemo(() => {
    const c = { all: articles.length, published: 0, draft: 0, scheduled: 0 };
    articles.forEach((a) => c[statusOf(a)]++);
    return c;
  }, [articles]);

  const toggle = (id: string) =>
    setSelected((s) => {
      const n = new Set(s);
      n.has(id) ? n.delete(id) : n.add(id);
      return n;
    });

  const run = async (label: string, fn: () => Promise<any>, ok: string) => {
    setBusy(label);
    try {
      await fn();
      await revalidate('news');
      toast(ok);
      return true;
    } catch (e: any) {
      toast(e?.message?.includes('permission') ? 'অনুমতি নেই — এই কাজটি করার অধিকার আপনার নেই।' : `ব্যর্থ: ${e?.message || e}`, 'error');
      return false;
    } finally {
      setBusy(null);
    }
  };

  const bulk = (patch: Partial<NewsArticle> | ((id: string) => Record<string, any>), msg: string) =>
    run('bulk', () => bulkUpdateArticles(selIds, patch), `${bn(selIds.length)}টি সংবাদ ${msg}`);

  const quickFlag = async (a: NewsArticle, key: FlagKey) => {
    const next = !a[key];
    const ok = await run(`flag-${a.id}`, async () => {
      // Only one lead story at a time.
      if (key === 'lead' && next) {
        const others = articles.filter((x) => x.lead && x.id !== a.id).map((x) => x.id);
        if (others.length) await bulkUpdateArticles(others, { lead: false });
      }
      await bulkUpdateArticles([a.id], { [key]: next });
    }, `${FLAGS.find((f) => f.key === key)!.label} ${next ? 'চালু' : 'বন্ধ'} করা হয়েছে`);
    return ok;
  };

  const del = async (ids: string[]) => {
    const yes = await confirm({
      title: `${bn(ids.length)}টি সংবাদ মুছবেন?`,
      body: 'মুছে ফেলা সংবাদ আর ফেরত আনা যাবে না। চাইলে মোছার বদলে "খসড়া" করে লুকিয়ে রাখতে পারেন।',
      confirmText: 'স্থায়ীভাবে মুছুন',
      danger: true,
    });
    if (!yes) return;
    if (await run('delete', () => bulkDelete('news', ids), `${bn(ids.length)}টি সংবাদ মুছে ফেলা হয়েছে`)) setSelected(new Set());
  };

  const duplicate = async (a: NewsArticle) => {
    const { id: _id, ...rest } = a;
    await run('dup', async () => {
      const nid = await saveArticle({ ...rest, title: `${a.title} (কপি)`, status: 'draft', views: 0, likes: 0, lead: false, breaking: false, createdAt: Date.now(), publishedAt: Date.now() });
      go(`articles/${nid}`);
    }, 'কপি তৈরি হয়েছে (খসড়া)');
  };

  // Spreadsheet edit helpers
  const val = <K extends keyof NewsArticle>(a: NewsArticle, k: K): NewsArticle[K] => (edits[a.id]?.[k] ?? a[k]) as NewsArticle[K];
  const setVal = (a: NewsArticle, k: keyof NewsArticle, v: any) =>
    setEdits((e) => {
      const cur = { ...(e[a.id] || {}), [k]: v };
      if (v === a[k]) delete (cur as any)[k];
      const n = { ...e };
      if (Object.keys(cur).length) n[a.id] = cur;
      else delete n[a.id];
      return n;
    });
  const saveSheet = async () => {
    if (await run('sheet', () => bulkPatchArticles(edits), `${bn(dirtyCount)}টি সংবাদ হালনাগাদ হয়েছে`)) setEdits({});
  };

  useEffect(() => {
    if (!dirtyCount) return;
    const h = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', h);
    return () => window.removeEventListener('beforeunload', h);
  }, [dirtyCount]);

  const selectCls = 'admin-input !h-10 !py-0 !w-auto min-w-0';

  return (
    <div>
      <PageHeader
        title="সব সংবাদ"
        subtitle={`মোট ${bn(articles.length)}টি সংবাদ লোড হয়েছে${articles.length >= articleLimit ? ' (আরও আছে)' : ''}`}
        actions={
          <>
            <div className="inline-flex rounded-lg border border-[#d8d8d8] bg-white p-0.5">
              <button onClick={() => setMode('list')} className={`inline-flex h-9 items-center gap-1.5 rounded-md px-3 text-[13px] font-semibold ${mode === 'list' ? 'bg-[#1d1d1f] text-white' : 'text-[#555]'}`}>
                <List className="h-4 w-4" /> তালিকা
              </button>
              <button onClick={() => setMode('sheet')} className={`inline-flex h-9 items-center gap-1.5 rounded-md px-3 text-[13px] font-semibold ${mode === 'sheet' ? 'bg-[#1d1d1f] text-white' : 'text-[#555]'}`}>
                <Table2 className="h-4 w-4" /> দ্রুত সম্পাদনা
              </button>
            </div>
            <Button variant="primary" icon={PlusCircle} onClick={() => go('articles/new')}>
              নতুন সংবাদ
            </Button>
          </>
        }
      />

      {/* Status tabs */}
      <div className="no-scrollbar mb-3 flex gap-1 overflow-x-auto border-b border-[#e5e5e5]">
        {([
          ['all', 'সব'],
          ['published', 'প্রকাশিত'],
          ['scheduled', 'নির্ধারিত'],
          ['draft', 'খসড়া'],
        ] as const).map(([k, l]) => (
          <button
            key={k}
            onClick={() => setStatus(k)}
            className={`-mb-px whitespace-nowrap border-b-2 px-3 py-2 text-[14px] font-semibold ${status === k ? 'border-brand text-brand' : 'border-transparent text-[#666] hover:text-[#222]'}`}
          >
            {l} <span className="text-[12px] font-normal text-[#999]">({bn(counts[k])})</span>
          </button>
        ))}
      </div>

      {/* Filter bar */}
      <div className="mb-4 flex flex-col gap-2 md:flex-row md:flex-wrap md:items-center">
        <div className="relative min-w-0 flex-1 md:max-w-sm">
          <Search className="absolute left-3 top-3 h-4 w-4 text-[#aaa]" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="শিরোনাম, লেখক, ট্যাগ বা জেলা খুঁজুন…" className="admin-input !h-10 !pl-9" />
          {q && (
            <button onClick={() => setQ('')} className="absolute right-2 top-2.5 p-0.5 text-[#999]" aria-label="মুছুন">
              <X className="h-4 w-4" />
            </button>
          )}
        </div>
        <Button className="md:hidden" icon={Filter} onClick={() => setShowFilters((v) => !v)}>
          ফিল্টার {cat !== 'all' || flag !== 'all' || type !== 'all' ? '•' : ''}
        </Button>
        <div className={`${showFilters ? 'grid' : 'hidden'} grid-cols-2 gap-2 md:flex md:flex-wrap`}>
          <select value={cat} onChange={(e) => setCat(e.target.value)} className={selectCls} aria-label="বিভাগ">
            <option value="all">সব বিভাগ</option>
            {categories.map((c) => (
              <option key={c.slug} value={c.slug}>{c.nameBn}</option>
            ))}
          </select>
          <select value={flag} onChange={(e) => setFlag(e.target.value as any)} className={selectCls} aria-label="চিহ্ন">
            <option value="all">সব চিহ্ন</option>
            {FLAGS.map((f) => (
              <option key={f.key} value={f.key}>{f.label}</option>
            ))}
          </select>
          <select value={type} onChange={(e) => setType(e.target.value)} className={selectCls} aria-label="ধরন">
            <option value="all">সব ধরন</option>
            {Object.entries(TYPES).map(([k, l]) => (
              <option key={k} value={k}>{l}</option>
            ))}
          </select>
          <select value={sort} onChange={(e) => setSort(e.target.value as any)} className={selectCls} aria-label="ক্রম">
            <option value="new">নতুন আগে</option>
            <option value="old">পুরনো আগে</option>
            <option value="views">সর্বাধিক পঠিত</option>
          </select>
        </div>
        <div className="text-[13px] text-[#888] md:ml-auto">{bn(filtered.length)}টি ফলাফল</div>
      </div>

      {/* Selection helper */}
      {selected.size > 0 && selected.size < filtered.length && allOnPage && (
        <div className="mb-3 rounded-lg bg-[#e8f0fe] px-3 py-2 text-[13px] text-[#1a56c4]">
          এই পাতার {bn(pageItems.length)}টি নির্বাচিত।{' '}
          <button className="font-semibold underline" onClick={() => setSelected(new Set(filtered.map((a) => a.id)))}>
            ফিল্টারের সব {bn(filtered.length)}টি নির্বাচন করুন
          </button>
        </div>
      )}

      {articlesLoading ? (
        <div className="flex justify-center py-20">
          <Loader2 className="h-6 w-6 animate-spin text-brand" />
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-xl border border-[#e7e7e7] bg-white">
          <Empty title="কোনো সংবাদ পাওয়া যায়নি">ফিল্টার পরিবর্তন করুন বা নতুন সংবাদ যোগ করুন।</Empty>
        </div>
      ) : mode === 'list' ? (
        <div className="overflow-hidden rounded-xl border border-[#e7e7e7] bg-white">
          {/* Header */}
          <div className="hidden items-center gap-3 border-b border-[#eee] bg-[#fafafa] px-3 py-2 text-[12px] font-semibold text-[#777] md:flex">
            <button
              onClick={() => setSelected((s) => {
                const n = new Set(s);
                if (allOnPage) pageItems.forEach((a) => n.delete(a.id));
                else pageItems.forEach((a) => n.add(a.id));
                return n;
              })}
              className="p-0.5"
              aria-label="সব নির্বাচন"
            >
              {allOnPage ? <CheckSquare className="h-[18px] w-[18px] text-brand" /> : <Square className="h-[18px] w-[18px]" />}
            </button>
            <span className="w-[72px]">ছবি</span>
            <span className="flex-1">শিরোনাম</span>
            <span className="w-[150px]">চিহ্ন (ক্লিকে বদলান)</span>
            <span className="w-[70px] text-right">পঠিত</span>
            <span className="w-[120px]">সময়</span>
            <span className="w-[100px]" />
          </div>
          <ul className="divide-y divide-[#f0f0f0]">
            {pageItems.map((a) => (
              <li key={a.id} className={`group flex gap-3 px-3 py-3 ${selected.has(a.id) ? 'bg-[#fff8f8]' : 'hover:bg-[#fafafa]'}`}>
                <button onClick={() => toggle(a.id)} className="mt-1 self-start p-0.5" aria-label="নির্বাচন">
                  {selected.has(a.id) ? <CheckSquare className="h-[18px] w-[18px] text-brand" /> : <Square className="h-[18px] w-[18px] text-[#bbb]" />}
                </button>
                <a href={`#/articles/${a.id}`} className="relative h-[54px] w-[72px] shrink-0 overflow-hidden rounded-md bg-[#f0f0f0]">
                  {a.imageUrl && <img src={img(a.imageUrl, 160)} alt="" loading="lazy" className="h-full w-full object-cover" />}
                </a>
                <div className="min-w-0 flex-1">
                  <a href={`#/articles/${a.id}`} className="line-clamp-2 text-[15px] font-semibold leading-snug text-[#1d1d1f] hover:text-brand">
                    {a.title || <span className="italic text-[#aaa]">(শিরোনামহীন)</span>}
                  </a>
                  <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[12px] text-[#888]">
                    <StatusBadge a={a} />
                    <Badge tone="brand">{catName(a.category)}</Badge>
                    {a.type !== 'article' && <Badge tone="gray">{TYPES[a.type]}</Badge>}
                    {a.author && <span className="truncate">{a.author}</span>}
                    {a.district && <span className="inline-flex items-center gap-0.5"><MapPin className="h-3 w-3" />{a.district}</span>}
                    <span className="md:hidden">· {timeAgo(a.publishedAt)}</span>
                  </div>
                  {/* Mobile flags */}
                  <div className="mt-2 flex gap-1 md:hidden">
                    {FLAGS.map((f) => (
                      <button key={f.key} onClick={() => quickFlag(a, f.key)} title={f.label} aria-label={f.label} aria-pressed={a[f.key]} className={`rounded-md border p-1.5 ${a[f.key] ? `border-current ${f.color} bg-current/5` : 'border-[#e5e5e5] text-[#ccc]'}`}>
                        <f.icon className="h-4 w-4" />
                      </button>
                    ))}
                  </div>
                </div>
                <div className="hidden w-[150px] items-start gap-1 md:flex">
                  {FLAGS.map((f) => (
                    <button
                      key={f.key}
                      onClick={() => quickFlag(a, f.key)}
                      disabled={busy === `flag-${a.id}`}
                      title={f.label}
                      aria-label={f.label}
                      aria-pressed={a[f.key]}
                      className={`rounded-md p-1.5 transition ${a[f.key] ? `${f.color} bg-black/[.04]` : 'text-[#d4d4d4] hover:text-[#999]'}`}
                    >
                      <f.icon className="h-4 w-4" />
                    </button>
                  ))}
                </div>
                <div className="hidden w-[70px] text-right text-[13px] tabular-nums text-[#555] md:block">{bn(a.views)}</div>
                <div className="hidden w-[120px] text-[12px] text-[#777] md:block" title={formatBnDate(a.publishedAt, true)}>
                  {statusOf(a) === 'scheduled' ? formatBnDate(a.publishedAt, true) : timeAgo(a.publishedAt)}
                </div>
                <div className="flex w-auto items-start gap-0.5 md:w-[100px] md:justify-end">
                  <a href={`#/articles/${a.id}`} className="rounded-md p-1.5 text-[#666] hover:bg-black/5 hover:text-brand" title="সম্পাদনা" aria-label="সম্পাদনা">
                    <Pencil className="h-4 w-4" />
                  </a>
                  <a href={`/news/${a.id}`} target="_blank" className="hidden rounded-md p-1.5 text-[#666] hover:bg-black/5 md:block" title="দেখুন" aria-label="দেখুন">
                    <Eye className="h-4 w-4" />
                  </a>
                  <button onClick={() => duplicate(a)} className="hidden rounded-md p-1.5 text-[#666] hover:bg-black/5 md:block" title="কপি" aria-label="কপি">
                    <Copy className="h-4 w-4" />
                  </button>
                </div>
              </li>
            ))}
          </ul>
        </div>
      ) : (
        /* ── Spreadsheet mode ── */
        <div className="overflow-hidden rounded-xl border border-[#e7e7e7] bg-white">
          <div className="flex flex-wrap items-center gap-2 border-b border-[#eee] bg-[#fffbea] px-3 py-2 text-[13px] text-[#7a5b00]">
            <Table2 className="h-4 w-4" />
            একাধিক সংবাদের ঘর সরাসরি বদলান, তারপর একবারে সংরক্ষণ করুন। পরিবর্তিত সারি হলুদ দেখাবে।
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[1100px] border-collapse text-[13px]">
              <thead className="bg-[#fafafa] text-left text-[12px] text-[#777]">
                <tr>
                  <th className="w-8 px-2 py-2">
                    <button
                      onClick={() => setSelected((s) => {
                        const n = new Set(s);
                        if (allOnPage) pageItems.forEach((a) => n.delete(a.id));
                        else pageItems.forEach((a) => n.add(a.id));
                        return n;
                      })}
                      aria-label="সব নির্বাচন"
                    >
                      {allOnPage ? <CheckSquare className="h-4 w-4 text-brand" /> : <Square className="h-4 w-4" />}
                    </button>
                  </th>
                  <th className="px-2 py-2">শিরোনাম</th>
                  <th className="w-[140px] px-2 py-2">বিভাগ</th>
                  <th className="w-[110px] px-2 py-2">অবস্থা</th>
                  <th className="w-[100px] px-2 py-2">ধরন</th>
                  <th className="w-[160px] px-2 py-2">প্রতিবেদক</th>
                  <th className="w-[120px] px-2 py-2">জেলা</th>
                  {FLAGS.map((f) => (
                    <th key={f.key} className="w-9 px-1 py-2 text-center" title={f.label}>
                      <f.icon className={`mx-auto h-4 w-4 ${f.color}`} />
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#f0f0f0]">
                {pageItems.map((a) => {
                  const dirty = !!edits[a.id];
                  const cell = 'w-full rounded border border-transparent bg-transparent px-1.5 py-1 hover:border-[#ddd] focus:border-brand focus:bg-white focus:outline-none';
                  return (
                    <tr key={a.id} className={dirty ? 'bg-[#fffbea]' : selected.has(a.id) ? 'bg-[#fff8f8]' : ''}>
                      <td className="px-2 py-1">
                        <button onClick={() => toggle(a.id)} aria-label="নির্বাচন">
                          {selected.has(a.id) ? <CheckSquare className="h-4 w-4 text-brand" /> : <Square className="h-4 w-4 text-[#bbb]" />}
                        </button>
                      </td>
                      <td className="px-1 py-1">
                        <input value={val(a, 'title')} onChange={(e) => setVal(a, 'title', e.target.value)} className={`${cell} font-medium`} aria-label="শিরোনাম" />
                      </td>
                      <td className="px-1 py-1">
                        <select value={val(a, 'category')} onChange={(e) => setVal(a, 'category', e.target.value)} className={cell} aria-label="বিভাগ">
                          {categories.map((c) => (
                            <option key={c.slug} value={c.slug}>{c.nameBn}</option>
                          ))}
                        </select>
                      </td>
                      <td className="px-1 py-1">
                        <select value={val(a, 'status') === 'draft' ? 'draft' : 'published'} onChange={(e) => setVal(a, 'status', e.target.value)} className={cell} aria-label="অবস্থা">
                          <option value="published">প্রকাশিত</option>
                          <option value="draft">খসড়া</option>
                        </select>
                      </td>
                      <td className="px-1 py-1">
                        <select value={val(a, 'type')} onChange={(e) => setVal(a, 'type', e.target.value)} className={cell} aria-label="ধরন">
                          {Object.entries(TYPES).map(([k, l]) => (
                            <option key={k} value={k}>{l}</option>
                          ))}
                        </select>
                      </td>
                      <td className="px-1 py-1">
                        <input value={val(a, 'author')} onChange={(e) => setVal(a, 'author', e.target.value)} list="c24-reporters" className={cell} aria-label="প্রতিবেদক" />
                      </td>
                      <td className="px-1 py-1">
                        <input value={val(a, 'district')} onChange={(e) => setVal(a, 'district', e.target.value)} list="c24-districts" className={cell} aria-label="জেলা" />
                      </td>
                      {FLAGS.map((f) => (
                        <td key={f.key} className="px-1 py-1 text-center">
                          <input type="checkbox" checked={!!val(a, f.key)} onChange={(e) => setVal(a, f.key, e.target.checked)} className="h-4 w-4 accent-[#a51c24]" aria-label={f.label} />
                        </td>
                      ))}
                    </tr>
                  );
                })}
              </tbody>
            </table>
            <datalist id="c24-reporters">
              {reporters.map((r) => (
                <option key={r.id} value={r.name} />
              ))}
            </datalist>
            <datalist id="c24-districts">
              {ALL_DISTRICTS.map((d) => (
                <option key={d} value={d} />
              ))}
            </datalist>
          </div>
        </div>
      )}

      {/* Pagination */}
      {pages > 1 && (
        <div className="mt-4 flex items-center justify-center gap-2">
          <Button size="sm" icon={ChevronLeft} disabled={page === 1} onClick={() => setPage((p) => p - 1)}>আগের</Button>
          <span className="text-[13px] text-[#666]">পাতা {bn(page)} / {bn(pages)}</span>
          <Button size="sm" disabled={page === pages} onClick={() => setPage((p) => p + 1)}>
            পরের <ChevronRight className="h-4 w-4" />
          </Button>
        </div>
      )}
      {articles.length >= articleLimit && (
        <div className="mt-3 text-center">
          <Button size="sm" variant="ghost" onClick={loadMoreArticles}>আরও পুরনো সংবাদ লোড করুন</Button>
        </div>
      )}

      {/* Sticky bulk / save bar */}
      {(selected.size > 0 || dirtyCount > 0) && (
        <div className="fixed inset-x-0 bottom-0 z-40 border-t border-[#e5e5e5] bg-white/95 px-3 py-2.5 shadow-[0_-4px_16px_rgba(0,0,0,.08)] backdrop-blur lg:left-[240px]">
          <div className="mx-auto flex max-w-[1400px] flex-wrap items-center gap-2">
            {dirtyCount > 0 && (
              <>
                <span className="text-[13px] font-semibold text-[#7a5b00]">{bn(dirtyCount)}টি সারিতে পরিবর্তন</span>
                <Button size="sm" variant="primary" icon={Save} loading={busy === 'sheet'} onClick={saveSheet}>সব সংরক্ষণ</Button>
                <Button size="sm" icon={Undo2} onClick={() => setEdits({})}>বাতিল</Button>
                {selected.size > 0 && <span className="mx-1 h-5 w-px bg-[#ddd]" />}
              </>
            )}
            {selected.size > 0 && (
              <>
                <span className="text-[13px] font-semibold">{bn(selected.size)}টি নির্বাচিত</span>
                <button onClick={() => setSelected(new Set())} className="text-[12px] text-[#888] underline">বাদ দিন</button>
                <div className="no-scrollbar flex w-full gap-1.5 overflow-x-auto pb-0.5 md:w-auto">
                  <Button size="sm" icon={Send} disabled={!!busy} onClick={() => bulk({ status: 'published' }, 'প্রকাশিত হয়েছে')}>প্রকাশ</Button>
                  <Button size="sm" icon={FileClock} disabled={!!busy} onClick={() => bulk({ status: 'draft' }, 'খসড়া করা হয়েছে')}>খসড়া</Button>
                  <Button size="sm" icon={FolderInput} disabled={!!busy} onClick={() => setBulkModal('category')}>বিভাগ</Button>
                  <FlagMenu disabled={!!busy} onPick={(k, v) => bulk({ [k]: v } as any, `${FLAGS.find((f) => f.key === k)!.label} ${v ? 'চালু' : 'বন্ধ'}`)} />
                  <Button size="sm" icon={UserPen} disabled={!!busy} onClick={() => setBulkModal('reporter')}>প্রতিবেদক</Button>
                  <Button size="sm" icon={Tag} disabled={!!busy} onClick={() => setBulkModal('tag')}>ট্যাগ</Button>
                  <Button size="sm" icon={MapPin} disabled={!!busy} onClick={() => setBulkModal('district')}>জেলা</Button>
                  <Button size="sm" variant="danger" icon={Trash2} loading={busy === 'delete'} onClick={() => del(selIds)}>মুছুন</Button>
                </div>
              </>
            )}
          </div>
        </div>
      )}

      <BulkModal
        kind={bulkModal}
        onClose={() => setBulkModal(null)}
        count={selected.size}
        onApply={async (patch) => {
          const ok = await bulk(patch, 'হালনাগাদ হয়েছে');
          if (ok) setBulkModal(null);
        }}
      />
    </div>
  );
}

function FlagMenu({ onPick, disabled }: { onPick: (k: FlagKey, v: boolean) => void; disabled?: boolean }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="relative">
      <Button size="sm" icon={Star} disabled={disabled} onClick={() => setOpen((o) => !o)}>চিহ্ন</Button>
      {open && (
        <>
          <div className="fixed inset-0 z-40" onClick={() => setOpen(false)} />
          <div className="absolute bottom-full left-0 z-50 mb-2 w-56 rounded-xl border border-[#e5e5e5] bg-white p-1.5 shadow-xl">
            {FLAGS.map((f) => (
              <div key={f.key} className="flex items-center gap-2 rounded-lg px-2 py-1.5 text-[13px]">
                <f.icon className={`h-4 w-4 ${f.color}`} />
                <span className="flex-1">{f.label}</span>
                <button className="rounded bg-[#e7f6ec] px-2 py-0.5 text-[12px] font-semibold text-[#1b7a3d]" onClick={() => { onPick(f.key, true); setOpen(false); }}>চালু</button>
                <button className="rounded bg-[#f1f1f1] px-2 py-0.5 text-[12px] font-semibold text-[#555]" onClick={() => { onPick(f.key, false); setOpen(false); }}>বন্ধ</button>
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );
}

function BulkModal({
  kind,
  onClose,
  onApply,
  count,
}: {
  kind: null | 'category' | 'reporter' | 'tag' | 'district' | 'schedule';
  onClose: () => void;
  onApply: (patch: any) => Promise<void>;
  count: number;
}) {
  const { categories, reporters } = useAdmin();
  const [v1, setV1] = useState('');
  const [v2, setV2] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    setV1('');
    setV2('');
  }, [kind]);
  if (!kind) return null;

  const titles = { category: 'বিভাগ পরিবর্তন', reporter: 'প্রতিবেদক নির্ধারণ', tag: 'ট্যাগ যোগ', district: 'জেলা/উপজেলা নির্ধারণ', schedule: 'সময় নির্ধারণ' };
  const apply = async () => {
    setBusy(true);
    try {
      if (kind === 'category') await onApply({ category: v1 });
      if (kind === 'reporter') {
        const r = reporters.find((x) => x.id === v1);
        await onApply(r ? { reporterId: r.id, author: r.name, authorDesignation: r.designation } : { author: v2, reporterId: '' });
      }
      if (kind === 'tag') {
        const tags = v1.split(',').map((t) => t.trim()).filter(Boolean);
        await onApply(() => ({ tags: arrayUnion(...tags) }));
      }
      if (kind === 'district') await onApply({ district: v1, upazila: v2 });
    } finally {
      setBusy(false);
    }
  };
  const valid = kind === 'reporter' ? !!(v1 || v2) : !!v1 || kind === 'district';

  return (
    <Modal
      open
      onClose={onClose}
      title={`${titles[kind]} — ${bn(count)}টি সংবাদ`}
      size="sm"
      footer={
        <>
          <Button onClick={onClose}>বাতিল</Button>
          <Button variant="primary" loading={busy} disabled={!valid} onClick={apply}>প্রয়োগ করুন</Button>
        </>
      }
    >
      {kind === 'category' && (
        <select className="admin-input" value={v1} onChange={(e) => setV1(e.target.value)} autoFocus>
          <option value="">বিভাগ বাছুন…</option>
          {categories.map((c) => (
            <option key={c.slug} value={c.slug}>{c.nameBn}</option>
          ))}
        </select>
      )}
      {kind === 'reporter' && (
        <div className="space-y-3">
          <select className="admin-input" value={v1} onChange={(e) => setV1(e.target.value)}>
            <option value="">তালিকা থেকে বাছুন…</option>
            {reporters.filter((r) => r.active).map((r) => (
              <option key={r.id} value={r.id}>{r.name} — {r.designation}</option>
            ))}
          </select>
          {!v1 && <input className="admin-input" placeholder="অথবা নাম লিখুন (যেমন: নিজস্ব প্রতিবেদক)" value={v2} onChange={(e) => setV2(e.target.value)} />}
        </div>
      )}
      {kind === 'tag' && (
        <>
          <input className="admin-input" placeholder="ট্যাগ, কমা দিয়ে আলাদা করুন" value={v1} onChange={(e) => setV1(e.target.value)} autoFocus />
          <p className="mt-2 text-[12px] text-[#888]">বিদ্যমান ট্যাগ মুছবে না, শুধু নতুনগুলো যোগ হবে।</p>
        </>
      )}
      {kind === 'district' && (
        <div className="space-y-3">
          <input className="admin-input" list="c24-districts-m" placeholder="জেলা (খালি রাখলে মুছে যাবে)" value={v1} onChange={(e) => setV1(e.target.value)} />
          <input className="admin-input" placeholder="উপজেলা (ঐচ্ছিক)" value={v2} onChange={(e) => setV2(e.target.value)} />
          <datalist id="c24-districts-m">
            {ALL_DISTRICTS.map((d) => (
              <option key={d} value={d} />
            ))}
          </datalist>
        </div>
      )}
    </Modal>
  );
}
