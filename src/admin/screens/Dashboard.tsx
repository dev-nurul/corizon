'use client';

import React, { useMemo } from 'react';
import { FileText, Send, FileClock, Eye, PlusCircle, Megaphone } from 'lucide-react';
import { useAdmin } from '../AdminApp';
import { Button, Card, PageHeader } from '../ui';
import { bn, timeAgo } from '../../lib/bangla';
import { img } from '../../lib/image';

export default function Dashboard() {
  const { articles, ads, categories, go, user } = useAdmin();
  const stats = useMemo(() => {
    const now = Date.now();
    const d = new Date();
    d.setHours(0, 0, 0, 0);
    return {
      today: articles.filter((a) => a.status !== 'draft' && a.publishedAt >= d.getTime() && a.publishedAt <= now).length,
      total: articles.length,
      drafts: articles.filter((a) => a.status === 'draft').length,
      views: articles.reduce((n, a) => n + a.views, 0),
    };
  }, [articles]);

  const tiles = [
    { label: 'আজ প্রকাশিত', value: stats.today, icon: Send },
    { label: 'মোট সংবাদ', value: stats.total, icon: FileText },
    { label: 'খসড়া', value: stats.drafts, icon: FileClock },
    { label: 'মোট পঠিত', value: stats.views, icon: Eye },
  ];

  return (
    <div>
      <PageHeader
        title="ড্যাশবোর্ড"
        subtitle={`স্বাগতম, ${user.email}`}
        actions={
          <>
            <Button icon={Megaphone} onClick={() => go('ads')}>বিজ্ঞাপন</Button>
            <Button variant="primary" icon={PlusCircle} onClick={() => go('articles/new')}>নতুন সংবাদ</Button>
          </>
        }
      />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {tiles.map((t) => (
          <div key={t.label} className="rounded-xl border border-[#e7e7e7] bg-white p-4">
            <t.icon className="mb-2 h-5 w-5 text-brand" />
            <div className="text-[24px] font-bold tabular-nums">{bn(t.value)}</div>
            <div className="text-[13px] text-[#777]">{t.label}</div>
          </div>
        ))}
      </div>
      <Card title="সর্বশেষ সংবাদ" className="mt-5" pad={false} actions={<Button size="sm" variant="ghost" onClick={() => go('articles')}>সব দেখুন →</Button>}>
        <ul className="divide-y divide-[#f0f0f0]">
          {articles.slice(0, 10).map((a) => (
            <li key={a.id}>
              <a href={`#/articles/${a.id}`} className="flex items-center gap-3 px-4 py-2.5 hover:bg-[#fafafa]">
                <div className="h-10 w-14 shrink-0 overflow-hidden rounded bg-[#eee]">{a.imageUrl && <img src={img(a.imageUrl, 120)} alt="" className="h-full w-full object-cover" />}</div>
                <div className="min-w-0 flex-1">
                  <div className="line-clamp-1 text-[14px] font-medium">{a.title}</div>
                  <div className="text-[12px] text-[#999]">
                    {a.status === 'draft' ? 'খসড়া' : timeAgo(a.publishedAt)} · {categories.find((c) => c.slug === a.category)?.nameBn || a.category}
                  </div>
                </div>
              </a>
            </li>
          ))}
        </ul>
      </Card>
      {ads.length > 0 && <p className="mt-3 text-[13px] text-[#888]">সক্রিয় বিজ্ঞাপন: {bn(ads.filter((a) => a.active).length)}টি</p>}
    </div>
  );
}
