'use client';

import React, { useEffect, useRef, useState } from 'react';
import { UploadCloud, Copy, Trash2, Check, Film, Loader2, Image as ImageIcon } from 'lucide-react';
import { Badge, Button, Card, Empty, PageHeader, useUI } from '../ui';
import { bulkDelete, subscribeMedia, uploadFile } from '../api';
import type { MediaItem } from '../../types';
import { bn, timeAgo } from '../../lib/bangla';
import { img } from '../../lib/image';

const kb = (b: number) => (b > 1024 * 1024 ? `${(b / 1024 / 1024).toFixed(1)} MB` : `${Math.round(b / 1024)} KB`);

export default function MediaScreen() {
  const { toast, confirm } = useUI();
  const [items, setItems] = useState<MediaItem[]>([]);
  const [filter, setFilter] = useState<'all' | 'image' | 'gif' | 'video'>('all');
  const [progress, setProgress] = useState<string | null>(null);
  const [copied, setCopied] = useState<string | null>(null);
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => subscribeMedia(setItems), []);

  const upload = async (files: FileList | null) => {
    if (!files?.length) return;
    const all = Array.from(files);
    for (let i = 0; i < all.length; i++) {
      setProgress(`${bn(i + 1)}/${bn(all.length)} · ০%`);
      try {
        await uploadFile(all[i], (p) => setProgress(`${bn(i + 1)}/${bn(all.length)} · ${bn(p)}%`));
      } catch (e: any) {
        toast(`${all[i].name}: ${e.message}`, 'error');
      }
    }
    setProgress(null);
    toast('আপলোড সম্পন্ন');
  };

  const copy = async (url: string) => {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(url);
      setTimeout(() => setCopied(null), 1500);
    } catch {
      window.prompt('লিংক কপি করুন', url);
    }
  };

  const list = items.filter((m) => filter === 'all' || m.type === filter);

  return (
    <div>
      <PageHeader
        title="মিডিয়া লাইব্রেরি"
        subtitle="সব আপলোড করা ছবি, GIF ও ভিডিও। লিংক কপি করে সংবাদ বা বিজ্ঞাপনে ব্যবহার করুন।"
        actions={
          <Button variant="primary" icon={progress ? Loader2 : UploadCloud} disabled={!!progress} onClick={() => input.current?.click()}>
            {progress ? `আপলোড ${progress}` : 'ফাইল আপলোড'}
          </Button>
        }
      />
      <input ref={input} type="file" multiple accept="image/*,video/*" className="hidden" onChange={(e) => { upload(e.target.files); e.target.value = ''; }} />

      <div
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault();
          upload(e.dataTransfer.files);
        }}
        className="mb-4 rounded-xl border-2 border-dashed border-[#d8d8d8] bg-white p-5 text-center text-[13px] text-[#888]"
      >
        একাধিক ফাইল এখানে টেনে এনে ছেড়ে দিন (JPG, PNG, WebP, GIF, MP4)
      </div>

      <div className="mb-4 flex gap-1">
        {([['all', 'সব'], ['image', 'ছবি'], ['gif', 'GIF'], ['video', 'ভিডিও']] as const).map(([k, l]) => (
          <button key={k} onClick={() => setFilter(k)} className={`rounded-full px-3 py-1.5 text-[13px] font-semibold ${filter === k ? 'bg-[#1d1d1f] text-white' : 'bg-white text-[#555] border border-[#e0e0e0]'}`}>
            {l} ({bn(items.filter((m) => k === 'all' || m.type === k).length)})
          </button>
        ))}
      </div>

      {list.length === 0 ? (
        <Card><Empty icon={ImageIcon} title="কোনো ফাইল নেই" /></Card>
      ) : (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
          {list.map((m) => (
            <div key={m.id} className="group overflow-hidden rounded-xl border border-[#e7e7e7] bg-white">
              <div className="relative aspect-[4/3] bg-[#f3f3f3]">
                {m.type === 'video' ? (
                  <div className="flex h-full items-center justify-center"><Film className="h-8 w-8 text-[#aaa]" /></div>
                ) : (
                  <img src={m.type === 'gif' ? m.url : img(m.url, 400)} alt={m.name} loading="lazy" className="h-full w-full object-cover" />
                )}
                {m.type !== 'image' && <span className="absolute left-2 top-2"><Badge tone="amber">{m.type.toUpperCase()}</Badge></span>}
              </div>
              <div className="p-2">
                <div className="truncate text-[12px] font-medium" title={m.name}>{m.name || 'ফাইল'}</div>
                <div className="text-[11px] text-[#999]">{m.width ? `${m.width}×${m.height} · ` : ''}{kb(m.bytes)} · {timeAgo(m.createdAt)}</div>
                <div className="mt-1.5 flex gap-1">
                  <Button size="sm" className="flex-1 !px-2" icon={copied === m.url ? Check : Copy} onClick={() => copy(m.url)}>
                    {copied === m.url ? 'কপি হয়েছে' : 'লিংক'}
                  </Button>
                  <button
                    className="rounded-lg border border-[#eee] px-2 text-[#c62828] hover:bg-[#fdecec]"
                    aria-label="তালিকা থেকে সরান"
                    onClick={async () => {
                      if (await confirm({ title: 'তালিকা থেকে সরাবেন?', body: 'এটি শুধু লাইব্রেরি থেকে সরাবে। যেসব সংবাদ বা বিজ্ঞাপনে ব্যবহৃত হয়েছে সেখানে ছবিটি দেখা যাবে।', confirmText: 'সরান', danger: true }))
                        await bulkDelete('media', [m.id]);
                    }}
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
