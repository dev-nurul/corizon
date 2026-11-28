'use client';

import React, { useMemo, useState } from 'react';
import { Plus, Pencil, Trash2, Search, UserRound } from 'lucide-react';
import { useAdmin } from '../AdminApp';
import { Badge, Button, Card, Empty, Field, MediaInput, Modal, PageHeader, Toggle, useUI } from '../ui';
import { bulkDelete, bulkUpdateArticles, saveReporter, revalidate } from '../api';
import type { Reporter } from '../../types';
import { bn } from '../../lib/bangla';

const blank: Reporter = { id: '', name: '', designation: '', photoUrl: '', bio: '', email: '', active: true };

export default function ReportersScreen() {
  const { reporters, articles, role } = useAdmin();
  const { toast, confirm } = useUI();
  const [edit, setEdit] = useState<Reporter | null>(null);
  const [q, setQ] = useState('');
  const [busy, setBusy] = useState(false);

  const counts = useMemo(() => {
    const m = new Map<string, number>();
    articles.forEach((a) => a.reporterId && m.set(a.reporterId, (m.get(a.reporterId) || 0) + 1));
    return m;
  }, [articles]);

  const list = reporters.filter((r) => !q || `${r.name} ${r.designation}`.toLowerCase().includes(q.toLowerCase()));

  const save = async () => {
    if (!edit?.name.trim()) return toast('নাম দিন', 'error');
    setBusy(true);
    try {
      await saveReporter({ ...edit, name: edit.name.trim() });
      // Keep bylines in sync when an existing reporter's name/designation changes.
      if (edit.id) {
        const ids = articles.filter((a) => a.reporterId === edit.id).map((a) => a.id);
        if (ids.length) {
          await bulkUpdateArticles(ids, { author: edit.name.trim(), authorDesignation: edit.designation });
          await revalidate('news');
        }
      }
      toast('সংরক্ষিত');
      setEdit(null);
    } catch (e: any) {
      toast(`ব্যর্থ: ${e?.message || e}`, 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div>
      <PageHeader
        title="প্রতিবেদক"
        subtitle="এখানে যোগ করা প্রতিবেদকদের সংবাদ লেখার সময় তালিকা থেকে বাছাই করা যাবে। নাম বদলালে সব সংবাদের বাইলাইন হালনাগাদ হবে।"
        actions={<Button variant="primary" icon={Plus} onClick={() => setEdit({ ...blank })}>নতুন প্রতিবেদক</Button>}
      />
      <div className="relative mb-4 max-w-sm">
        <Search className="absolute left-3 top-3 h-4 w-4 text-[#aaa]" />
        <input className="admin-input !pl-9" placeholder="খুঁজুন…" value={q} onChange={(e) => setQ(e.target.value)} />
      </div>
      {list.length === 0 ? (
        <Card><Empty icon={UserRound} title="কোনো প্রতিবেদক নেই">“নতুন প্রতিবেদক” বাটনে ক্লিক করুন।</Empty></Card>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {list.map((r) => (
            <div key={r.id} className={`flex gap-3 rounded-xl border border-[#e7e7e7] bg-white p-3 ${r.active ? '' : 'opacity-60'}`}>
              <div className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-full bg-[#f0f0f0]">
                {r.photoUrl ? <img src={r.photoUrl} alt="" className="h-full w-full object-cover" /> : <UserRound className="h-6 w-6 text-[#bbb]" />}
              </div>
              <div className="min-w-0 flex-1">
                <div className="font-semibold">{r.name}</div>
                <div className="text-[13px] text-[#777]">{r.designation}</div>
                <div className="mt-1 flex gap-1.5">
                  <Badge tone="brand">{bn(counts.get(r.id) || 0)}টি সংবাদ</Badge>
                  {!r.active && <Badge>নিষ্ক্রিয়</Badge>}
                </div>
              </div>
              <div className="flex flex-col gap-1">
                <button className="rounded p-1.5 text-[#666] hover:bg-black/5" onClick={() => setEdit({ ...r })} aria-label="সম্পাদনা"><Pencil className="h-4 w-4" /></button>
                {role === 'admin' && (
                  <button
                    className="rounded p-1.5 text-[#c62828] hover:bg-[#fdecec]"
                    aria-label="মুছুন"
                    onClick={async () => {
                      if (await confirm({ title: `${r.name} মুছবেন?`, body: 'তাঁর সংবাদগুলো থাকবে, বাইলাইনও বদলাবে না।', confirmText: 'মুছুন', danger: true })) {
                        await bulkDelete('reporters', [r.id]);
                        toast('মুছে ফেলা হয়েছে');
                      }
                    }}
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      <Modal
        open={!!edit}
        onClose={() => setEdit(null)}
        title={edit?.id ? 'প্রতিবেদক সম্পাদনা' : 'নতুন প্রতিবেদক'}
        footer={<><Button onClick={() => setEdit(null)}>বাতিল</Button><Button variant="primary" loading={busy} onClick={save}>সংরক্ষণ</Button></>}
      >
        {edit && (
          <div className="grid gap-4 md:grid-cols-[160px_1fr]">
            <MediaInput label="ছবি" value={edit.photoUrl} onChange={(v) => setEdit({ ...edit, photoUrl: v })} aspect="aspect-square" />
            <div className="space-y-3">
              <Field label="নাম *"><input className="admin-input" value={edit.name} onChange={(e) => setEdit({ ...edit, name: e.target.value })} autoFocus /></Field>
              <Field label="পদবি"><input className="admin-input" value={edit.designation} onChange={(e) => setEdit({ ...edit, designation: e.target.value })} placeholder="যেমন: নিজস্ব প্রতিবেদক, মতলব" /></Field>
              <Field label="ইমেইল"><input type="email" className="admin-input" value={edit.email} onChange={(e) => setEdit({ ...edit, email: e.target.value })} /></Field>
              <Field label="সংক্ষিপ্ত পরিচিতি"><textarea rows={3} className="admin-input" value={edit.bio} onChange={(e) => setEdit({ ...edit, bio: e.target.value })} /></Field>
              <Toggle checked={edit.active} onChange={(v) => setEdit({ ...edit, active: v })} label="সক্রিয়" description="নিষ্ক্রিয় প্রতিবেদক নতুন সংবাদের তালিকায় দেখাবে না" />
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
