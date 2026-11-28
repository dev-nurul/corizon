'use client';

import React, { useEffect, useState } from 'react';
import { Plus, Pencil, Trash2, ExternalLink, FileText, Sparkles } from 'lucide-react';
import { Badge, Button, Card, Empty, Field, Modal, PageHeader, Toggle, useUI } from '../ui';
import { bulkDelete, revalidate, savePage, subscribePages } from '../api';
import type { StaticPage } from '../../types';
import { renderMarkdown } from '../../lib/markdown';

const STARTERS: Omit<StaticPage, 'updatedAt'>[] = [
  { slug: 'about', title: 'আমাদের সম্পর্কে', content: 'কোরিজন২৪ একটি স্বাধীন অনলাইন সংবাদমাধ্যম।\n\n## আমাদের লক্ষ্য\n\nনিরপেক্ষ, তথ্যনির্ভর ও দায়িত্বশীল সাংবাদিকতা।', showInFooter: true, order: 1 },
  { slug: 'contact', title: 'যোগাযোগ', content: 'সংবাদ, মতামত বা অভিযোগের জন্য আমাদের সাথে যোগাযোগ করুন।\n\nইমেইল: info@corizon24.com', showInFooter: true, order: 2 },
  { slug: 'advertise', title: 'বিজ্ঞাপন দিন', content: 'কোরিজন২৪-এ বিজ্ঞাপন দিতে যোগাযোগ করুন: ads@corizon24.com', showInFooter: true, order: 3 },
  { slug: 'privacy', title: 'গোপনীয়তা নীতি', content: 'আমরা পাঠকের ব্যক্তিগত তথ্যের গোপনীয়তা রক্ষায় প্রতিশ্রুতিবদ্ধ।', showInFooter: true, order: 4 },
  { slug: 'terms', title: 'ব্যবহারের শর্তাবলি', content: 'এই সাইটের কনটেন্ট অনুমতি ছাড়া পুনঃপ্রকাশ করা যাবে না।', showInFooter: true, order: 5 },
];

export default function PagesScreen() {
  const { toast, confirm } = useUI();
  const [pages, setPages] = useState<StaticPage[]>([]);
  const [edit, setEdit] = useState<(StaticPage & { _old?: string }) | null>(null);
  const [preview, setPreview] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => subscribePages(setPages), []);

  const save = async () => {
    if (!edit) return;
    const slug = edit.slug.toLowerCase().replace(/[^a-z0-9-]+/g, '-').replace(/^-|-$/g, '');
    if (!slug || !edit.title.trim()) return toast('শিরোনাম ও স্লাগ দিন', 'error');
    if (slug !== edit._old && pages.some((p) => p.slug === slug)) return toast('এই স্লাগ আগে থেকেই আছে', 'error');
    setBusy(true);
    try {
      const { _old, ...p } = edit;
      await savePage({ ...p, slug }, _old);
      await revalidate('site');
      toast('পাতা সংরক্ষিত');
      setEdit(null);
    } catch (e: any) {
      toast(`ব্যর্থ: ${e?.message || e}`, 'error');
    } finally {
      setBusy(false);
    }
  };

  const createStarters = async () => {
    setBusy(true);
    try {
      for (const s of STARTERS.filter((x) => !pages.some((p) => p.slug === x.slug))) await savePage({ ...s, updatedAt: Date.now() });
      await revalidate('site');
      toast('প্রয়োজনীয় পাতাগুলো তৈরি হয়েছে — বিষয়বস্তু সম্পাদনা করে নিন');
    } catch (e: any) {
      toast(`ব্যর্থ: ${e?.message || e}`, 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div>
      <PageHeader
        title="স্ট্যাটিক পাতা"
        subtitle="আমাদের সম্পর্কে, যোগাযোগ, গোপনীয়তা নীতি ইত্যাদি। ফুটারে লিংক দেখাবে।"
        actions={
          <>
            {STARTERS.some((x) => !pages.some((p) => p.slug === x.slug)) && <Button icon={Sparkles} loading={busy} onClick={createStarters}>প্রয়োজনীয় পাতা তৈরি</Button>}
            <Button variant="primary" icon={Plus} onClick={() => { setPreview(false); setEdit({ slug: '', title: '', content: '', showInFooter: true, order: pages.length + 1, updatedAt: 0 }); }}>নতুন পাতা</Button>
          </>
        }
      />
      <Card pad={false}>
        {pages.length === 0 ? (
          <Empty icon={FileText} title="কোনো পাতা নেই">“প্রয়োজনীয় পাতা তৈরি” বাটনে এক ক্লিকে সাধারণ পাতাগুলো যোগ করুন।</Empty>
        ) : (
          <ul className="divide-y divide-[#f0f0f0]">
            {pages.map((p) => (
              <li key={p.slug} className="flex items-center gap-3 px-4 py-3">
                <div className="min-w-0 flex-1">
                  <div className="font-semibold">{p.title}</div>
                  <div className="font-mono text-[12px] text-[#999]">/page/{p.slug}</div>
                </div>
                {p.showInFooter ? <Badge tone="green">ফুটারে</Badge> : <Badge>লুকানো</Badge>}
                <a href={`/page/${p.slug}`} target="_blank" className="rounded p-1.5 text-[#666] hover:bg-black/5" aria-label="দেখুন"><ExternalLink className="h-4 w-4" /></a>
                <button className="rounded p-1.5 text-[#666] hover:bg-black/5" onClick={() => { setPreview(false); setEdit({ ...p, _old: p.slug }); }} aria-label="সম্পাদনা"><Pencil className="h-4 w-4" /></button>
                <button
                  className="rounded p-1.5 text-[#c62828] hover:bg-[#fdecec]"
                  aria-label="মুছুন"
                  onClick={async () => {
                    if (await confirm({ title: `“${p.title}” মুছবেন?`, confirmText: 'মুছুন', danger: true })) {
                      await bulkDelete('pages', [p.slug]);
                      await revalidate('site');
                      toast('মুছে ফেলা হয়েছে');
                    }
                  }}
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </Card>

      <Modal
        open={!!edit}
        onClose={() => setEdit(null)}
        title={edit?._old ? 'পাতা সম্পাদনা' : 'নতুন পাতা'}
        size="lg"
        footer={<><Button onClick={() => setEdit(null)}>বাতিল</Button><Button variant="primary" loading={busy} onClick={save}>সংরক্ষণ</Button></>}
      >
        {edit && (
          <div className="space-y-3">
            <div className="grid gap-3 md:grid-cols-[1fr_200px_100px]">
              <Field label="শিরোনাম *"><input className="admin-input" value={edit.title} onChange={(e) => setEdit({ ...edit, title: e.target.value })} /></Field>
              <Field label="স্লাগ (URL) *"><input className="admin-input font-mono" value={edit.slug} onChange={(e) => setEdit({ ...edit, slug: e.target.value })} placeholder="about" /></Field>
              <Field label="ক্রম"><input type="number" className="admin-input" value={edit.order} onChange={(e) => setEdit({ ...edit, order: Number(e.target.value) || 0 })} /></Field>
            </div>
            <div className="flex items-center justify-between">
              <span className="admin-label !mb-0">বিষয়বস্তু (## উপশিরোনাম, **বোল্ড**, [লিংক](url))</span>
              <button className="text-[12px] font-semibold text-brand" onClick={() => setPreview((v) => !v)}>{preview ? 'লিখুন' : 'প্রিভিউ'}</button>
            </div>
            {preview ? (
              <div className="article-body min-h-[280px] rounded-lg border border-[#eee] p-4" dangerouslySetInnerHTML={{ __html: renderMarkdown(edit.content).blocks.join('') }} />
            ) : (
              <textarea rows={14} className="admin-input !text-[15px]" value={edit.content} onChange={(e) => setEdit({ ...edit, content: e.target.value })} />
            )}
            <Toggle checked={edit.showInFooter} onChange={(v) => setEdit({ ...edit, showInFooter: v })} label="ফুটারে লিংক দেখাবে" />
          </div>
        )}
      </Modal>
    </div>
  );
}
