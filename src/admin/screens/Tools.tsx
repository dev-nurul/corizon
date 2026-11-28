'use client';

import React, { useRef, useState } from 'react';
import { RefreshCw, Download, Upload, Wand2, Database } from 'lucide-react';
import { useAdmin } from '../AdminApp';
import { Button, Card, PageHeader, useUI } from '../ui';
import { bulkPatchArticles, exportCollection, importCollection, revalidate, saveCategories, saveSettings } from '../api';
import type { NewsArticle } from '../../types';
import { bn } from '../../lib/bangla';

const COLLECTIONS = ['news', 'ads', 'siteSettings', 'reporters', 'pages', 'admins', 'media'];

export default function ToolsScreen() {
  const { articles, articleLimit, settings, categories } = useAdmin();
  const { toast, confirm } = useUI();
  const [busy, setBusy] = useState<string | null>(null);
  const file = useRef<HTMLInputElement>(null);

  const wrap = async (key: string, fn: () => Promise<void>) => {
    setBusy(key);
    try {
      await fn();
    } catch (e: any) {
      toast(`ব্যর্থ: ${e?.message || e}`, 'error');
    } finally {
      setBusy(null);
    }
  };

  const migrate = () =>
    wrap('migrate', async () => {
      const yes = await confirm({
        title: 'পুরনো ডেটা হালনাগাদ করবেন?',
        body: `লোড হওয়া ${bn(articles.length)}টি সংবাদে প্রকাশের সময়, অবস্থা, বিভাগের স্লাগ ও নতুন ঘরগুলো নতুন কাঠামোয় লেখা হবে। লেখা বা ছবি বদলাবে না। সাইট সেটিংস ও বিভাগও সংরক্ষিত হবে।`,
        confirmText: 'হালনাগাদ করুন',
      });
      if (!yes) return;
      const patches: Record<string, Partial<NewsArticle>> = {};
      for (const a of articles) {
        patches[a.id] = {
          category: a.category, status: a.status, type: a.type, publishedAt: a.publishedAt, tags: a.tags,
          featured: a.featured, breaking: a.breaking, lead: a.lead, pinned: a.pinned, special: a.special,
          reactions: a.reactions, imageCaption: a.imageCaption, imageCredit: a.imageCredit, gallery: a.gallery,
          videoUrl: a.videoUrl, authorDesignation: a.authorDesignation, reporterId: a.reporterId,
          district: a.district, upazila: a.upazila, seoTitle: a.seoTitle, seoDescription: a.seoDescription, ogImage: a.ogImage,
        };
      }
      await bulkPatchArticles(patches);
      if (settings) {
        const { updatedAt: _u, ...s } = settings;
        await saveSettings(s);
      }
      await saveCategories(categories);
      await revalidate('all');
      toast(`${bn(articles.length)}টি সংবাদ হালনাগাদ হয়েছে`);
    });

  const exportAll = () =>
    wrap('export', async () => {
      const out: Record<string, any[]> = {};
      for (const c of COLLECTIONS) {
        try {
          out[c] = await exportCollection(c);
        } catch {
          out[c] = [];
        }
      }
      const blob = new Blob([JSON.stringify({ exportedAt: new Date().toISOString(), collections: out }, null, 1)], { type: 'application/json' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = `corizon24-backup-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(a.href);
      toast('ব্যাকআপ ডাউনলোড হয়েছে');
    });

  const importFile = (f?: File | null) =>
    f &&
    wrap('import', async () => {
      const json = JSON.parse(await f.text());
      const cols: Record<string, any[]> = json.collections || {};
      const summary = Object.entries(cols).map(([k, v]) => `${k}: ${bn(v.length)}`).join(', ');
      const yes = await confirm({
        title: 'ব্যাকআপ রিস্টোর করবেন?',
        body: `${summary}। একই আইডির ডকুমেন্টগুলো ব্যাকআপের সংস্করণ দিয়ে প্রতিস্থাপিত হবে।`,
        confirmText: 'রিস্টোর',
        danger: true,
      });
      if (!yes) return;
      for (const [name, rows] of Object.entries(cols)) if (COLLECTIONS.includes(name) && rows.length) await importCollection(name, rows);
      await revalidate('all');
      toast('রিস্টোর সম্পন্ন');
    });

  return (
    <div>
      <PageHeader title="টুলস ও ব্যাকআপ" />
      <div className="grid gap-5 lg:grid-cols-2">
        <Card title={<span className="inline-flex items-center gap-1.5"><RefreshCw className="h-4 w-4" /> সাইট রিফ্রেশ</span>}>
          <p className="mb-3 text-[14px] text-[#666]">সাধারণত সংরক্ষণের সাথে সাথেই সাইট হালনাগাদ হয়। কোনো পরিবর্তন না দেখালে এখানে চাপুন।</p>
          <Button icon={RefreshCw} loading={busy === 'refresh'} onClick={() => wrap('refresh', async () => { const ok = await revalidate('all'); toast(ok ? 'পুরো সাইট রিফ্রেশ হয়েছে' : 'রিফ্রেশ ব্যর্থ', ok ? 'success' : 'error'); })}>
            এখনই রিফ্রেশ
          </Button>
        </Card>

        <Card title={<span className="inline-flex items-center gap-1.5"><Wand2 className="h-4 w-4" /> পুরনো ডেটা হালনাগাদ</span>}>
          <p className="mb-3 text-[14px] text-[#666]">
            পুরনো সাইটের সংবাদগুলোকে নতুন কাঠামোয় আনে (বিভাগের নাম → স্লাগ, প্রকাশের সময়, অবস্থা)। একবার চালালেই যথেষ্ট।
            {articles.length >= articleLimit && ' (শুধু লোড হওয়া সংবাদগুলোতে প্রযোজ্য — “সব সংবাদ” পাতা থেকে আরও লোড করে আবার চালান।)'}
          </p>
          <Button icon={Wand2} loading={busy === 'migrate'} onClick={migrate}>{bn(articles.length)}টি সংবাদ হালনাগাদ করুন</Button>
        </Card>

        <Card title={<span className="inline-flex items-center gap-1.5"><Database className="h-4 w-4" /> ব্যাকআপ</span>} className="lg:col-span-2">
          <p className="mb-3 text-[14px] text-[#666]">সব সংবাদ, বিজ্ঞাপন, সেটিংস, প্রতিবেদক, পাতা ও ব্যবহারকারীর তথ্য একটি JSON ফাইলে ডাউনলোড করুন। নিয়মিত ব্যাকআপ রাখুন। ছবি Cloudinary-তে থাকে, ফাইলে শুধু লিংক থাকে।</p>
          <div className="flex flex-wrap gap-2">
            <Button variant="primary" icon={Download} loading={busy === 'export'} onClick={exportAll}>ব্যাকআপ ডাউনলোড</Button>
            <Button icon={Upload} loading={busy === 'import'} onClick={() => file.current?.click()}>ব্যাকআপ থেকে রিস্টোর</Button>
            <input ref={file} type="file" accept="application/json" className="hidden" onChange={(e) => { importFile(e.target.files?.[0]); e.target.value = ''; }} />
          </div>
        </Card>
      </div>
    </div>
  );
}
