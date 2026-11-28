'use client';

import React, { useMemo, useState } from 'react';
import { Search } from 'lucide-react';
import { useAdmin } from './AdminApp';
import { Modal } from './ui';
import { img } from '../lib/image';
import { timeAgo } from '../lib/bangla';
import type { NewsArticle } from '../types';

/** Searchable modal to pick one published article. */
export default function ArticlePicker({
  open,
  onClose,
  onPick,
  exclude = [],
}: {
  open: boolean;
  onClose: () => void;
  onPick: (a: NewsArticle) => void;
  exclude?: string[];
}) {
  const { articles, categories } = useAdmin();
  const [q, setQ] = useState('');
  const list = useMemo(() => {
    const t = q.trim().toLowerCase();
    return articles
      .filter((a) => a.status !== 'draft' && a.publishedAt <= Date.now() && !exclude.includes(a.id))
      .filter((a) => !t || a.title.toLowerCase().includes(t))
      .slice(0, 60);
  }, [articles, q, exclude]);

  return (
    <Modal open={open} onClose={onClose} title="সংবাদ বাছুন" size="lg">
      <div className="relative mb-3">
        <Search className="absolute left-3 top-3 h-4 w-4 text-[#aaa]" />
        <input autoFocus className="admin-input !pl-9" placeholder="শিরোনাম দিয়ে খুঁজুন…" value={q} onChange={(e) => setQ(e.target.value)} />
      </div>
      <ul className="divide-y divide-[#f0f0f0]">
        {list.map((a) => (
          <li key={a.id}>
            <button
              onClick={() => {
                onPick(a);
                onClose();
              }}
              className="flex w-full items-center gap-3 rounded-lg px-2 py-2 text-left hover:bg-[#fafafa]"
            >
              <div className="h-12 w-16 shrink-0 overflow-hidden rounded bg-[#eee]">
                {a.imageUrl && <img src={img(a.imageUrl, 160)} alt="" className="h-full w-full object-cover" />}
              </div>
              <div className="min-w-0">
                <div className="line-clamp-2 text-[14px] font-medium">{a.title}</div>
                <div className="text-[12px] text-[#999]">
                  {categories.find((c) => c.slug === a.category)?.nameBn} · {timeAgo(a.publishedAt)}
                </div>
              </div>
            </button>
          </li>
        ))}
        {list.length === 0 && <li className="py-8 text-center text-[14px] text-[#888]">কিছু পাওয়া যায়নি</li>}
      </ul>
    </Modal>
  );
}
