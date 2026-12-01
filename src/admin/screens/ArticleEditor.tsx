'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft, Save, Send, Eye, Bold, Italic, Heading2, Heading3, Quote, List, ListOrdered, Link2, ImagePlus, Youtube,
  Minus, Trash2, Plus, X, Loader2, Languages, Frame, Crown, Star, Zap, Pin, Award, ExternalLink, Search as SearchIcon, GripVertical,
} from 'lucide-react';
import { useAdmin } from '../AdminApp';
import { Badge, Button, Card, Field, MediaInput, Toggle, fromLocalInput, toLocalInput, useUI } from '../ui';
import { auth, bulkDelete, bulkUpdateArticles, getArticle, revalidate, saveArticle, uploadFile } from '../api';
import type { GalleryImage, NewsArticle } from '../../types';
import { blankArticle } from '../../lib/defaults';
import { renderMarkdown } from '../../lib/markdown';
import { ALL_DISTRICTS, UPAZILAS } from '../../lib/districts';
import { bn, formatBnDate, readingTime } from '../../lib/bangla';

type Draft = Omit<NewsArticle, 'id'> & { id?: string };
const LOCAL_KEY = 'c24-editor-draft-new';

export default function ArticleEditor({ id }: { id: string | null }) {
  const { go, categories, reporters, articles } = useAdmin();
  const { toast, confirm } = useUI();
  const [a, setA] = useState<Draft | null>(null);
  const [orig, setOrig] = useState<string>('');
  const [saving, setSaving] = useState<null | 'draft' | 'publish'>(null);
  const [tab, setTab] = useState<'write' | 'preview'>('write');
  const [tagInput, setTagInput] = useState('');
  const [mobilePanel, setMobilePanel] = useState(false);
  const bodyRef = useRef<HTMLTextAreaElement>(null);
  const imgInput = useRef<HTMLInputElement>(null);
  const [inserting, setInserting] = useState(false);
  const [translating, setTranslating] = useState(false);

  const autoTranslate = async () => {
    if (!a) return;
    if ((a.titleEn || a.contentEn) && !(await confirm({ title: 'ইংরেজি লেখা বদলে যাবে', body: 'বর্তমান ইংরেজি লেখার জায়গায় নতুন স্বয়ংক্রিয় অনুবাদ বসবে।', confirmText: 'অনুবাদ করুন' }))) return;
    setTranslating(true);
    try {
      const token = await auth.currentUser?.getIdToken();
      const res = await fetch('/api/translate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ title: a.title, summary: a.summary, content: a.content }),
      });
      const j = await res.json();
      if (!res.ok || !j.ok) throw new Error(j.error || 'অনুবাদ করা যায়নি');
      // Reviewed in the editor → saved as editor-owned English (not auto-replaced later).
      setA((p) => (p ? { ...p, titleEn: j.titleEn, summaryEn: j.summaryEn, contentEn: j.contentEn, enAuto: false, enSrc: '', contentEnSrc: '' } : p));
      toast('অনুবাদ হয়েছে — দেখে প্রয়োজনে সংশোধন করুন, তারপর সংরক্ষণ করুন');
    } catch (e: any) {
      toast(e.message, 'error');
    } finally {
      setTranslating(false);
    }
  };

  // Load
  useEffect(() => {
    let alive = true;
    (async () => {
      if (id) {
        const fromStore = articles.find((x) => x.id === id);
        const doc = fromStore || (await getArticle(id));
        if (!alive) return;
        if (!doc) {
          toast('সংবাদটি পাওয়া যায়নি', 'error');
          go('articles');
          return;
        }
        setA(doc);
        setOrig(JSON.stringify(doc));
      } else {
        const base: Draft = { ...blankArticle(), author: '', status: 'draft' };
        let restored: Draft | null = null;
        try {
          const raw = localStorage.getItem(LOCAL_KEY);
          if (raw) restored = JSON.parse(raw);
        } catch {}
        if (restored && (restored.title || restored.content)) {
          const yes = await confirm({ title: 'অসংরক্ষিত খসড়া পাওয়া গেছে', body: `“${restored.title || 'শিরোনামহীন'}” — আগের লেখা ফিরিয়ে আনবেন?`, confirmText: 'ফিরিয়ে আনুন' });
          if (!alive) return;
          if (yes) {
            setA({ ...base, ...restored, id: undefined });
            setOrig(JSON.stringify(base));
            return;
          }
          localStorage.removeItem(LOCAL_KEY);
        }
        setA(base);
        setOrig(JSON.stringify(base));
      }
    })();
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  const dirty = !!a && JSON.stringify(a) !== orig;

  // Local autosave for new articles
  useEffect(() => {
    if (!a || a.id || !dirty) return;
    const t = setTimeout(() => {
      try {
        localStorage.setItem(LOCAL_KEY, JSON.stringify(a));
      } catch {}
    }, 800);
    return () => clearTimeout(t);
  }, [a, dirty]);

  useEffect(() => {
    if (!dirty) return;
    const h = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', h);
    return () => window.removeEventListener('beforeunload', h);
  }, [dirty]);

  const set = <K extends keyof Draft>(k: K, v: Draft[K]) => setA((p) => (p ? { ...p, [k]: v } : p));

  const save = async (publish: boolean) => {
    if (!a) return;
    if (!a.title.trim()) {
      toast('শিরোনাম লিখুন', 'error');
      return;
    }
    if (publish && !a.content.trim()) {
      toast('প্রকাশের আগে মূল লেখা যোগ করুন', 'error');
      return;
    }
    setSaving(publish ? 'publish' : 'draft');
    try {
      const payload: Draft = {
        ...a,
        title: a.title.trim(),
        summary: a.summary.trim(),
        status: publish ? 'published' : 'draft',
        // A draft that has never been published gets "now" as publish time when first published,
        // unless the editor explicitly scheduled it.
        publishedAt: a.publishedAt || Date.now(),
      };
      if (!a.id) payload.createdAt = Date.now();
      // Only one lead story.
      if (payload.lead) {
        const others = articles.filter((x) => x.lead && x.id !== a.id).map((x) => x.id);
        if (others.length) await bulkUpdateArticles(others, { lead: false });
      }
      const nid = await saveArticle(payload as any);
      const saved = { ...payload, id: nid };
      setA(saved);
      setOrig(JSON.stringify(saved));
      if (!a.id) {
        try {
          localStorage.removeItem(LOCAL_KEY);
        } catch {}
        window.history.replaceState(null, '', `#/articles/${nid}`);
      }
      await revalidate('news');
      toast(publish ? (payload.publishedAt > Date.now() ? `নির্ধারিত: ${formatBnDate(payload.publishedAt, true)}` : 'প্রকাশিত হয়েছে') : 'খসড়া সংরক্ষিত');
    } catch (e: any) {
      toast(`সংরক্ষণ ব্যর্থ: ${e?.message || e}`, 'error');
    } finally {
      setSaving(null);
    }
  };

  // Ctrl/Cmd + S
  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 's') {
        e.preventDefault();
        save(a?.status === 'published');
      }
    };
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  });

  const remove = async () => {
    if (!a?.id) return;
    const yes = await confirm({ title: 'সংবাদটি মুছবেন?', body: 'এটি স্থায়ীভাবে মুছে যাবে।', confirmText: 'মুছুন', danger: true });
    if (!yes) return;
    await bulkDelete('news', [a.id]);
    await revalidate('news');
    setOrig(JSON.stringify(a));
    toast('মুছে ফেলা হয়েছে');
    go('articles');
  };

  const back = async () => {
    if (dirty && !(await confirm({ title: 'পরিবর্তন সংরক্ষণ হয়নি', body: 'সংরক্ষণ না করে বের হবেন?', confirmText: 'বের হন', danger: true }))) return;
    if (dirty && a && !a.id) {
      try {
        localStorage.removeItem(LOCAL_KEY);
      } catch {}
    }
    setOrig(JSON.stringify(a));
    go('articles');
  };

  // ── Markdown helpers ──
  const wrap = (before: string, after = before, placeholder = '') => {
    const el = bodyRef.current;
    if (!el || !a) return;
    const { selectionStart: s, selectionEnd: e, value } = el;
    const sel = value.slice(s, e) || placeholder;
    const next = value.slice(0, s) + before + sel + after + value.slice(e);
    set('content', next);
    requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(s + before.length, s + before.length + sel.length);
    });
  };
  const linePrefix = (prefix: string) => {
    const el = bodyRef.current;
    if (!el || !a) return;
    const { selectionStart: s, selectionEnd: e, value } = el;
    const start = value.lastIndexOf('\n', s - 1) + 1;
    const block = value.slice(start, e);
    const replaced = block
      .split('\n')
      .map((l, i) => (prefix === '1. ' ? `${i + 1}. ` : prefix) + l.replace(/^(#{1,4} |> |- |\d+\. )/, ''))
      .join('\n');
    set('content', value.slice(0, start) + replaced + value.slice(e));
    requestAnimationFrame(() => el.focus());
  };
  const insertBlock = (text: string) => {
    const el = bodyRef.current;
    if (!a) return;
    const pos = el ? el.selectionStart : a.content.length;
    const v = a.content;
    const pre = v.slice(0, pos);
    const sep = pre && !pre.endsWith('\n\n') ? (pre.endsWith('\n') ? '\n' : '\n\n') : '';
    set('content', pre + sep + text + '\n\n' + v.slice(pos));
    requestAnimationFrame(() => el?.focus());
  };
  const insertImage = async (file?: File | null) => {
    if (!file) return;
    setInserting(true);
    try {
      const r = await uploadFile(file);
      const cap = window.prompt('ছবির ক্যাপশন (ঐচ্ছিক)') || '';
      const credit = window.prompt('ছবির ক্রেডিট (ঐচ্ছিক)') || '';
      insertBlock(`![${cap.replace(/[\[\]]/g, '')}](${r.url}${credit ? ` "${credit.replace(/"/g, '')}"` : ''})`);
    } catch (e: any) {
      toast(e.message, 'error');
    } finally {
      setInserting(false);
    }
  };

  const preview = useMemo(() => (a && tab === 'preview' ? renderMarkdown(a.content, a.title).blocks.join('') : ''), [a, tab]);

  if (!a) {
    return (
      <div className="flex justify-center py-24">
        <Loader2 className="h-6 w-6 animate-spin text-brand" />
      </div>
    );
  }

  const scheduled = a.publishedAt > Date.now() + 60_000;
  const reporter = reporters.find((r) => r.id === a.reporterId);
  const words = a.content.trim().split(/\s+/).filter(Boolean).length;

  const tbBtn = 'inline-flex h-8 w-8 items-center justify-center rounded-md text-[#555] hover:bg-black/5 hover:text-brand';

  const SidePanel = (
    <div className="space-y-4">
      <Card title="প্রকাশ">
        <div className="space-y-4">
          <div className="flex items-center justify-between text-[13px]">
            <span className="text-[#777]">অবস্থা</span>
            {a.status === 'draft' ? <Badge>খসড়া</Badge> : scheduled ? <Badge tone="blue">নির্ধারিত</Badge> : <Badge tone="green">প্রকাশিত</Badge>}
          </div>
          <Field label="প্রকাশের সময়" hint={scheduled ? 'ভবিষ্যতের সময় দিলে নির্ধারিত সময়ে নিজে থেকে প্রকাশ পাবে।' : 'ভবিষ্যতের সময় দিয়ে সংবাদ নির্ধারণ (schedule) করুন।'}>
            <div className="flex gap-2">
              <input type="datetime-local" className="admin-input" value={toLocalInput(a.publishedAt)} onChange={(e) => set('publishedAt', fromLocalInput(e.target.value) || Date.now())} />
              <Button size="sm" className="!h-[38px]" onClick={() => set('publishedAt', Date.now())} title="এখন">
                এখন
              </Button>
            </div>
          </Field>
          <div className="grid grid-cols-2 gap-2">
            <Button loading={saving === 'draft'} disabled={!!saving} icon={Save} onClick={() => save(false)}>
              খসড়া
            </Button>
            <Button variant="primary" loading={saving === 'publish'} disabled={!!saving} icon={Send} onClick={() => save(true)}>
              {a.status === 'published' && a.id ? 'হালনাগাদ' : scheduled ? 'নির্ধারণ' : 'প্রকাশ'}
            </Button>
          </div>
          {a.id && (
            <div className="flex items-center justify-between border-t border-[#f0f0f0] pt-3 text-[13px]">
              <a href={`/news/${a.id}`} target="_blank" className="inline-flex items-center gap-1 font-semibold text-brand hover:underline">
                <ExternalLink className="h-3.5 w-3.5" /> সাইটে দেখুন
              </a>
              <a href={`#/photocard/${a.id}`} className="inline-flex items-center gap-1 font-semibold text-brand hover:underline">
                <Frame className="h-3.5 w-3.5" /> ফটো কার্ড
              </a>
              <button onClick={remove} className="inline-flex items-center gap-1 text-[#c62828] hover:underline">
                <Trash2 className="h-3.5 w-3.5" /> মুছুন
              </button>
            </div>
          )}
          {a.id && (
            <p className="text-[11px] text-[#999]">
              সর্বশেষ সম্পাদনা: {formatBnDate(a.updatedAt, true)} · পঠিত {bn(a.views)}
            </p>
          )}
        </div>
      </Card>

      <Card title="বিভাগ ও ধরন">
        <div className="space-y-3">
          <Field label="বিভাগ">
            <select className="admin-input" value={a.category} onChange={(e) => set('category', e.target.value)}>
              {categories.map((c) => (
                <option key={c.slug} value={c.slug}>{c.nameBn}</option>
              ))}
            </select>
          </Field>
          <Field label="কনটেন্টের ধরন">
            <div className="grid grid-cols-3 gap-1.5">
              {([
                ['article', 'সংবাদ'],
                ['video', 'ভিডিও'],
                ['photo', 'ফটো'],
                ['opinion', 'মতামত'],
                ['live', 'লাইভ'],
              ] as const).map(([k, l]) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => set('type', k)}
                  className={`h-9 rounded-lg border text-[13px] font-semibold ${a.type === k ? 'border-brand bg-brand-soft text-brand' : 'border-[#e0e0e0] text-[#555] hover:border-[#bbb]'}`}
                >
                  {l}
                </button>
              ))}
            </div>
          </Field>
        </div>
      </Card>

      <Card title="প্রচ্ছদে অবস্থান">
        <div className="space-y-3">
          <FlagToggle icon={Crown} color="text-[#b8860b]" label="প্রধান খবর (লিড)" desc="প্রচ্ছদের মাঝের বড় খবর। একবারে একটিই থাকবে।" checked={a.lead} onChange={(v) => set('lead', v)} />
          <FlagToggle icon={Star} color="text-[#e6a100]" label="শীর্ষ খবর" desc="লিডের বাম পাশের কলামে" checked={a.featured} onChange={(v) => set('featured', v)} />
          <FlagToggle icon={Zap} color="text-[#d0021b]" label="ব্রেকিং নিউজ" desc="টিকারে দেখাবে" checked={a.breaking} onChange={(v) => set('breaking', v)} />
          <FlagToggle icon={Pin} color="text-[#1a56c4]" label="পিন করুন" desc="বিভাগের তালিকায় সবার উপরে" checked={a.pinned} onChange={(v) => set('pinned', v)} />
          <FlagToggle icon={Award} color="text-[#7b3fbf]" label="বিশেষ প্রতিবেদন" desc="অনুসন্ধানী/এক্সক্লুসিভ অংশে" checked={a.special} onChange={(v) => set('special', v)} />
        </div>
      </Card>

      <Card title="প্রতিবেদক">
        <div className="space-y-3">
          <select
            className="admin-input"
            value={a.reporterId}
            onChange={(e) => {
              const r = reporters.find((x) => x.id === e.target.value);
              setA((p) => (p ? { ...p, reporterId: r?.id || '', author: r ? r.name : p.author, authorDesignation: r ? r.designation : p.authorDesignation } : p));
            }}
          >
            <option value="">— তালিকা থেকে বাছুন —</option>
            {reporters.filter((r) => r.active || r.id === a.reporterId).map((r) => (
              <option key={r.id} value={r.id}>{r.name}{r.designation ? ` — ${r.designation}` : ''}</option>
            ))}
          </select>
          <Field label="নাম (বাইলাইন)">
            <input className="admin-input" value={a.author} onChange={(e) => setA((p) => (p ? { ...p, author: e.target.value, reporterId: reporter && e.target.value !== reporter.name ? '' : p.reporterId } : p))} placeholder="নিজস্ব প্রতিবেদক" />
          </Field>
          <Field label="পদবি">
            <input className="admin-input" value={a.authorDesignation} onChange={(e) => set('authorDesignation', e.target.value)} placeholder="যেমন: স্টাফ রিপোর্টার, চাঁদপুর" />
          </Field>
          {!a.author && (
            <button type="button" className="text-[12px] font-semibold text-brand hover:underline" onClick={() => set('author', 'নিজস্ব প্রতিবেদক')}>
              “নিজস্ব প্রতিবেদক” বসান
            </button>
          )}
        </div>
      </Card>

      <Card title="এলাকা (স্থানীয় খবর)">
        <div className="space-y-3">
          <Field label="জেলা">
            <input className="admin-input" list="ed-districts" value={a.district} onChange={(e) => set('district', e.target.value)} placeholder="যেমন: চাঁদপুর" />
            <datalist id="ed-districts">
              {ALL_DISTRICTS.map((d) => (
                <option key={d} value={d} />
              ))}
            </datalist>
          </Field>
          <Field label="উপজেলা">
            <input className="admin-input" list="ed-upazilas" value={a.upazila} onChange={(e) => set('upazila', e.target.value)} placeholder="যেমন: মতলব উত্তর" />
            <datalist id="ed-upazilas">
              {(UPAZILAS[a.district] || []).map((d) => (
                <option key={d} value={d} />
              ))}
            </datalist>
          </Field>
        </div>
      </Card>

      <Card title="ট্যাগ">
        <div className="flex flex-wrap gap-1.5">
          {a.tags.map((t) => (
            <span key={t} className="inline-flex items-center gap-1 rounded-full bg-[#f1f1f1] py-1 pl-2.5 pr-1 text-[13px]">
              {t}
              <button type="button" onClick={() => set('tags', a.tags.filter((x) => x !== t))} className="rounded-full p-0.5 hover:bg-black/10" aria-label={`${t} সরান`}>
                <X className="h-3 w-3" />
              </button>
            </span>
          ))}
        </div>
        <input
          className="admin-input mt-2"
          placeholder="ট্যাগ লিখে Enter চাপুন"
          value={tagInput}
          onChange={(e) => setTagInput(e.target.value)}
          onKeyDown={(e) => {
            if ((e.key === 'Enter' || e.key === ',') && tagInput.trim()) {
              e.preventDefault();
              const t = tagInput.trim().replace(/^#/, '');
              if (!a.tags.includes(t)) set('tags', [...a.tags, t]);
              setTagInput('');
            }
          }}
        />
      </Card>

      <Card title={<span className="inline-flex items-center gap-1.5"><SearchIcon className="h-4 w-4" /> SEO</span>}>
        <div className="space-y-3">
          <Field label="SEO শিরোনাম" count={(a.seoTitle || a.title).length} max={70} hint="খালি থাকলে মূল শিরোনাম ব্যবহার হবে">
            <input className="admin-input" value={a.seoTitle} onChange={(e) => set('seoTitle', e.target.value)} placeholder={a.title} />
          </Field>
          <Field label="মেটা বিবরণ" count={(a.seoDescription || a.summary).length} max={160}>
            <textarea rows={3} className="admin-input" value={a.seoDescription} onChange={(e) => set('seoDescription', e.target.value)} placeholder={a.summary} />
          </Field>
          <div className="rounded-lg border border-[#eee] bg-[#fafafa] p-3">
            <p className="text-[11px] text-[#888]">গুগল প্রিভিউ</p>
            <p className="mt-1 truncate text-[16px] text-[#1a0dab]">{a.seoTitle || a.title || 'শিরোনাম'}</p>
            <p className="truncate text-[12px] text-[#006621]">corizon24.com › news › {a.id || '…'}</p>
            <p className="line-clamp-2 text-[13px] text-[#545454]">{a.seoDescription || a.summary || 'বিবরণ…'}</p>
          </div>
          <MediaInput label="সোশ্যাল শেয়ার ছবি (ঐচ্ছিক)" value={a.ogImage} onChange={(v) => set('ogImage', v)} aspect="aspect-[1.91/1]" hint="খালি থাকলে মূল ছবি ব্যবহার হবে। আদর্শ: ১২০০×৬৩০" />
        </div>
      </Card>
    </div>
  );

  return (
    <div className="pb-20 lg:pb-0">
      {/* Top bar */}
      <div className="sticky top-14 z-30 -mx-3 mb-5 flex items-center gap-2 border-b border-[#e5e5e5] bg-[#f5f5f3]/95 px-3 py-2.5 backdrop-blur md:-mx-6 md:px-6 lg:top-0">
        <Button variant="ghost" size="sm" icon={ArrowLeft} onClick={back}>
          <span className="hidden sm:inline">সব সংবাদ</span>
        </Button>
        <h1 className="min-w-0 flex-1 truncate text-[16px] font-bold">{a.id ? 'সংবাদ সম্পাদনা' : 'নতুন সংবাদ'}</h1>
        {dirty && <span className="hidden text-[12px] font-semibold text-[#a35c00] sm:inline">● অসংরক্ষিত</span>}
        <Button size="sm" className="hidden sm:inline-flex" loading={saving === 'draft'} disabled={!!saving} icon={Save} onClick={() => save(false)}>
          খসড়া
        </Button>
        <Button size="sm" variant="primary" loading={saving === 'publish'} disabled={!!saving} icon={Send} onClick={() => save(true)}>
          {a.status === 'published' && a.id ? 'হালনাগাদ' : scheduled ? 'নির্ধারণ' : 'প্রকাশ'}
        </Button>
      </div>

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="min-w-0 space-y-4">
          <Card>
            <div className="space-y-4">
              <Field label="শিরোনাম *" count={a.title.length} max={120}>
                <textarea
                  rows={2}
                  className="admin-input !font-head !text-[22px] !font-bold !leading-snug md:!text-[26px]"
                  value={a.title}
                  onChange={(e) => set('title', e.target.value.replace(/\n/g, ' '))}
                  placeholder="সংবাদের শিরোনাম লিখুন"
                  autoFocus={!a.id}
                />
              </Field>
              <Field label="উপশিরোনাম / সংক্ষিপ্ত বিবরণ" count={a.summary.length} max={300} hint="প্রচ্ছদে ও শেয়ারে দেখাবে">
                <textarea rows={3} className="admin-input !text-[16px]" value={a.summary} onChange={(e) => set('summary', e.target.value)} placeholder="খবরের মূল কথা এক-দুই বাক্যে" />
              </Field>
            </div>
          </Card>

          <Card>
            <div className="grid gap-4 md:grid-cols-[1.4fr_1fr]">
              <MediaInput label="প্রধান ছবি" value={a.imageUrl} onChange={(v) => set('imageUrl', v)} hint="আদর্শ: ১৬:৯, অন্তত ১২০০px চওড়া" />
              <div className="space-y-3">
                <Field label="ছবির ক্যাপশন">
                  <textarea rows={3} className="admin-input" value={a.imageCaption} onChange={(e) => set('imageCaption', e.target.value)} placeholder="ছবিতে কী দেখা যাচ্ছে" />
                </Field>
                <Field label="ছবির ক্রেডিট">
                  <input className="admin-input" value={a.imageCredit} onChange={(e) => set('imageCredit', e.target.value)} placeholder="যেমন: করিজন২৪ / সংগৃহীত" />
                </Field>
                <Field label="ভিডিও লিংক (YouTube)" hint={a.type === 'video' ? 'ভিডিও ধরনের সংবাদে ছবির জায়গায় প্লেয়ার দেখাবে' : 'দিলে ছবির জায়গায় ভিডিও দেখাবে'}>
                  <input className="admin-input" value={a.videoUrl} onChange={(e) => set('videoUrl', e.target.value.trim())} placeholder="https://youtube.com/watch?v=…" inputMode="url" />
                </Field>
              </div>
            </div>
          </Card>

          <Card pad={false}>
            <div className="flex flex-wrap items-center gap-0.5 border-b border-[#eee] px-2 py-1.5">
              <div className="mr-2 inline-flex rounded-lg bg-[#f1f1f1] p-0.5">
                <button onClick={() => setTab('write')} className={`h-7 rounded-md px-3 text-[13px] font-semibold ${tab === 'write' ? 'bg-white shadow-sm' : 'text-[#666]'}`}>লিখুন</button>
                <button onClick={() => setTab('preview')} className={`h-7 rounded-md px-3 text-[13px] font-semibold ${tab === 'preview' ? 'bg-white shadow-sm' : 'text-[#666]'}`}>
                  <Eye className="mr-1 inline h-3.5 w-3.5" />প্রিভিউ
                </button>
              </div>
              {tab === 'write' && (
                <>
                  <button type="button" className={tbBtn} title="বোল্ড (**)" onClick={() => wrap('**', '**', 'বোল্ড')}><Bold className="h-4 w-4" /></button>
                  <button type="button" className={tbBtn} title="ইটালিক (*)" onClick={() => wrap('*', '*', 'ইটালিক')}><Italic className="h-4 w-4" /></button>
                  <button type="button" className={tbBtn} title="উপশিরোনাম" onClick={() => linePrefix('## ')}><Heading2 className="h-4 w-4" /></button>
                  <button type="button" className={tbBtn} title="ছোট উপশিরোনাম" onClick={() => linePrefix('### ')}><Heading3 className="h-4 w-4" /></button>
                  <button type="button" className={tbBtn} title="উদ্ধৃতি" onClick={() => linePrefix('> ')}><Quote className="h-4 w-4" /></button>
                  <button type="button" className={tbBtn} title="তালিকা" onClick={() => linePrefix('- ')}><List className="h-4 w-4" /></button>
                  <button type="button" className={tbBtn} title="ক্রমিক তালিকা" onClick={() => linePrefix('1. ')}><ListOrdered className="h-4 w-4" /></button>
                  <button
                    type="button"
                    className={tbBtn}
                    title="লিংক"
                    onClick={() => {
                      const url = window.prompt('লিংক (https://…)');
                      if (url) wrap('[', `](${url})`, 'লিংকের লেখা');
                    }}
                  >
                    <Link2 className="h-4 w-4" />
                  </button>
                  <button type="button" className={tbBtn} title="ছবি যোগ করুন" onClick={() => imgInput.current?.click()} disabled={inserting}>
                    {inserting ? <Loader2 className="h-4 w-4 animate-spin" /> : <ImagePlus className="h-4 w-4" />}
                  </button>
                  <button
                    type="button"
                    className={tbBtn}
                    title="YouTube/Facebook ভিডিও"
                    onClick={() => {
                      const url = window.prompt('YouTube বা Facebook ভিডিও লিংক');
                      if (url) insertBlock(url.trim());
                    }}
                  >
                    <Youtube className="h-4 w-4" />
                  </button>
                  <button type="button" className={tbBtn} title="বিভাজক রেখা" onClick={() => insertBlock('---')}><Minus className="h-4 w-4" /></button>
                  <input ref={imgInput} type="file" accept="image/*" className="hidden" onChange={(e) => { insertImage(e.target.files?.[0]); e.target.value = ''; }} />
                </>
              )}
              <span className="ml-auto pr-2 text-[11px] text-[#999]">
                {bn(words)} শব্দ · {bn(readingTime(a.content))} মিনিট
              </span>
            </div>
            {tab === 'write' ? (
              <textarea
                ref={bodyRef}
                value={a.content}
                onChange={(e) => set('content', e.target.value)}
                onPaste={(e) => {
                  const f = Array.from(e.clipboardData.files || [])[0];
                  if (f && f.type.startsWith('image/')) {
                    e.preventDefault();
                    insertImage(f);
                  }
                }}
                className="block min-h-[440px] w-full resize-y border-0 px-4 py-3 font-sans text-[16px] leading-[1.85] outline-none"
                placeholder={'মূল খবর এখানে লিখুন…\n\nঅনুচ্ছেদের মাঝে একটি ফাঁকা লাইন দিন। ## দিয়ে উপশিরোনাম, > দিয়ে উদ্ধৃতি। ছবি পেস্ট করলে সরাসরি আপলোড হবে।'}
              />
            ) : (
              <div className="article-body min-h-[440px] px-5 py-4" dangerouslySetInnerHTML={{ __html: preview || '<p style="color:#999">কিছু লেখা হয়নি।</p>' }} />
            )}
          </Card>

          <Card
            title="English version"
            actions={
              <Button size="sm" icon={Languages} loading={translating} disabled={!a.title.trim()} onClick={autoTranslate}>
                স্বয়ংক্রিয় অনুবাদ
              </Button>
            }
          >
            <p className="mb-3 text-[13px] text-[#777]">
              খালি রাখলে পাঠক “English” বাছাই করার পর সংবাদটি নিজে থেকে ইংরেজিতে অনুবাদ হয়ে দেখাবে। নিজে লিখলে বা
              “স্বয়ংক্রিয় অনুবাদ” করে সংশোধন করলে আপনার লেখাটিই দেখাবে।
            </p>
            <div className="space-y-3">
              <Field label="English headline" count={a.titleEn.length} max={120}>
                <input className="admin-input !text-[17px] !font-semibold" lang="en" value={a.titleEn} onChange={(e) => setA((p) => (p ? { ...p, titleEn: e.target.value, enAuto: false, enSrc: '' } : p))} placeholder="Headline in English" />
              </Field>
              <Field label="English summary" count={a.summaryEn.length} max={300}>
                <textarea rows={2} className="admin-input" lang="en" value={a.summaryEn} onChange={(e) => setA((p) => (p ? { ...p, summaryEn: e.target.value, enAuto: false, enSrc: '' } : p))} />
              </Field>
              <Field label="English story" hint="Same formatting as the Bangla body (## heading, **bold**, > quote, image/video lines).">
                <textarea rows={10} className="admin-input !text-[15px] !leading-relaxed" lang="en" value={a.contentEn} onChange={(e) => setA((p) => (p ? { ...p, contentEn: e.target.value, contentEnSrc: '' } : p))} />
              </Field>
            </div>
          </Card>

          <GalleryEditor value={a.gallery} onChange={(g) => set('gallery', g)} />

          {/* Mobile: settings panel toggle */}
          <div className="lg:hidden">
            <Button className="w-full" onClick={() => setMobilePanel((v) => !v)}>
              {mobilePanel ? 'সেটিংস লুকান' : 'বিভাগ, প্রতিবেদক, ট্যাগ, SEO ও অন্যান্য সেটিংস'}
            </Button>
            {mobilePanel && <div className="mt-4">{SidePanel}</div>}
          </div>
        </div>

        <aside className="hidden lg:block">
          <div className="sticky top-[68px] max-h-[calc(100vh-80px)] overflow-y-auto pb-6 pr-1">{SidePanel}</div>
        </aside>
      </div>

    </div>
  );
}

function FlagToggle({ icon: Icon, color, label, desc, checked, onChange }: { icon: React.ComponentType<{ className?: string }>; color: string; label: string; desc: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <div className="flex items-start gap-2.5">
      <Icon className={`mt-0.5 h-4 w-4 shrink-0 ${checked ? color : 'text-[#ccc]'}`} />
      <div className="min-w-0 flex-1">
        <div className="text-[14px] font-medium">{label}</div>
        <div className="text-[12px] text-[#888]">{desc}</div>
      </div>
      <Toggle checked={checked} onChange={onChange} />
    </div>
  );
}

function GalleryEditor({ value, onChange }: { value: GalleryImage[]; onChange: (g: GalleryImage[]) => void }) {
  const { toast } = useUI();
  const [busy, setBusy] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const [dragIdx, setDragIdx] = useState<number | null>(null);

  const add = async (files: FileList | null) => {
    if (!files?.length) return;
    setBusy(true);
    const out: GalleryImage[] = [];
    for (const f of Array.from(files)) {
      try {
        const r = await uploadFile(f);
        out.push({ url: r.url, caption: '', credit: '' });
      } catch (e: any) {
        toast(`${f.name}: ${e.message}`, 'error');
      }
    }
    onChange([...value, ...out]);
    setBusy(false);
  };

  const update = (i: number, patch: Partial<GalleryImage>) => onChange(value.map((g, j) => (j === i ? { ...g, ...patch } : g)));
  const move = (from: number, to: number) => {
    if (to < 0 || to >= value.length) return;
    const n = [...value];
    const [x] = n.splice(from, 1);
    n.splice(to, 0, x);
    onChange(n);
  };

  return (
    <Card
      title={`ছবির গ্যালারি ${value.length ? `(${bn(value.length)})` : ''}`}
      actions={
        <Button size="sm" icon={busy ? Loader2 : Plus} disabled={busy} onClick={() => input.current?.click()}>
          {busy ? 'আপলোড হচ্ছে…' : 'ছবি যোগ'}
        </Button>
      }
    >
      <input ref={input} type="file" accept="image/*" multiple className="hidden" onChange={(e) => { add(e.target.files); e.target.value = ''; }} />
      {value.length === 0 ? (
        <p className="text-[13px] text-[#888]">ফটো স্টোরির জন্য একাধিক ছবি একসাথে যোগ করুন। ছবিগুলো খবরের শেষে ক্যাপশনসহ দেখাবে।</p>
      ) : (
        <ul className="space-y-3">
          {value.map((g, i) => (
            <li
              key={`${g.url}-${i}`}
              draggable
              onDragStart={() => setDragIdx(i)}
              onDragOver={(e) => e.preventDefault()}
              onDrop={() => {
                if (dragIdx !== null) move(dragIdx, i);
                setDragIdx(null);
              }}
              className="flex gap-3 rounded-lg border border-[#eee] p-2"
            >
              <GripVertical className="mt-6 hidden h-4 w-4 shrink-0 cursor-grab text-[#bbb] md:block" />
              <img src={g.url} alt="" className="h-20 w-28 shrink-0 rounded object-cover" />
              <div className="min-w-0 flex-1 space-y-1.5">
                <input className="admin-input !py-1.5" placeholder="ক্যাপশন" value={g.caption || ''} onChange={(e) => update(i, { caption: e.target.value })} />
                <input className="admin-input !py-1.5" placeholder="ক্রেডিট" value={g.credit || ''} onChange={(e) => update(i, { credit: e.target.value })} />
              </div>
              <div className="flex flex-col gap-1">
                <button className="rounded p-1 text-[#888] hover:bg-black/5 disabled:opacity-30" disabled={i === 0} onClick={() => move(i, i - 1)} aria-label="উপরে">▲</button>
                <button className="rounded p-1 text-[#888] hover:bg-black/5 disabled:opacity-30" disabled={i === value.length - 1} onClick={() => move(i, i + 1)} aria-label="নিচে">▼</button>
                <button className="rounded p-1 text-[#c62828] hover:bg-[#fdecec]" onClick={() => onChange(value.filter((_, j) => j !== i))} aria-label="সরান">
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

