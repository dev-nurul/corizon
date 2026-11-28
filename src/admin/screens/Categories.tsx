'use client';

import React, { useEffect, useState } from 'react';
import { Plus, Trash2, ArrowUp, ArrowDown, ExternalLink } from 'lucide-react';
import { useAdmin } from '../AdminApp';
import { Button, Card, PageHeader, useUI } from '../ui';
import SaveBar from '../SaveBar';
import { revalidate, saveCategories } from '../api';
import type { CategoryDef } from '../../types';
import { DEFAULT_CATEGORIES } from '../../lib/defaults';
import { bn } from '../../lib/bangla';

const slugify = (s: string) =>
  s.toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');

export default function CategoriesScreen() {
  const { categories, articles } = useAdmin();
  const { toast, confirm } = useUI();
  const [rows, setRows] = useState<CategoryDef[]>(categories);
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!dirty) setRows(categories);
  }, [categories, dirty]);

  const edit = (next: CategoryDef[]) => {
    setRows(next);
    setDirty(true);
  };
  const update = (i: number, patch: Partial<CategoryDef>) => edit(rows.map((r, j) => (j === i ? { ...r, ...patch } : r)));
  const move = (i: number, d: number) => {
    const j = i + d;
    if (j < 0 || j >= rows.length) return;
    const n = [...rows];
    [n[i], n[j]] = [n[j], n[i]];
    edit(n);
  };
  const count = (slug: string) => articles.filter((a) => a.category === slug).length;

  const save = async () => {
    const slugs = rows.map((r) => r.slug);
    if (rows.some((r) => !r.slug || !r.nameBn.trim())) return toast('প্রতিটি বিভাগের বাংলা নাম ও স্লাগ দিন', 'error');
    if (new Set(slugs).size !== slugs.length) return toast('একই স্লাগ দুইবার ব্যবহার হয়েছে', 'error');
    setSaving(true);
    try {
      await saveCategories(rows);
      await revalidate('site');
      setDirty(false);
      toast('বিভাগ সংরক্ষিত');
    } catch (e: any) {
      toast(`ব্যর্থ: ${e?.message || e}`, 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="pb-16">
      <PageHeader
        title="বিভাগ"
        subtitle="নাম, ক্রম, মেনুতে দেখানো ও প্রচ্ছদে দেখানো একসাথে বদলান। স্লাগ URL-এ ব্যবহৃত হয় (যেমন /category/sports)।"
        actions={
          <>
            <Button
              variant="ghost"
              onClick={async () => {
                if (await confirm({ title: 'ডিফল্ট বিভাগ যোগ করবেন?', body: 'যে ডিফল্ট বিভাগগুলো তালিকায় নেই সেগুলো যুক্ত হবে।', confirmText: 'যোগ করুন' }))
                  edit([...rows, ...DEFAULT_CATEGORIES.filter((d) => !rows.some((r) => r.slug === d.slug))]);
              }}
            >
              ডিফল্ট যোগ
            </Button>
            <Button variant="primary" icon={Plus} onClick={() => edit([...rows, { slug: '', nameBn: '', nameEn: '', order: rows.length + 1, showInNav: true, showOnHome: false, description: '' }])}>
              নতুন বিভাগ
            </Button>
          </>
        }
      />
      <Card pad={false}>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[860px] text-[14px]">
            <thead className="bg-[#fafafa] text-left text-[12px] text-[#777]">
              <tr>
                <th className="w-10 px-2 py-2">ক্রম</th>
                <th className="px-2 py-2">বাংলা নাম *</th>
                <th className="px-2 py-2">ইংরেজি নাম</th>
                <th className="px-2 py-2">স্লাগ *</th>
                <th className="px-2 py-2">বিবরণ (SEO)</th>
                <th className="w-16 px-2 py-2 text-center">মেনু</th>
                <th className="w-16 px-2 py-2 text-center">প্রচ্ছদ</th>
                <th className="w-16 px-2 py-2 text-right">সংবাদ</th>
                <th className="w-28 px-2 py-2" />
              </tr>
            </thead>
            <tbody className="divide-y divide-[#f0f0f0]">
              {rows.map((r, i) => (
                <tr key={i}>
                  <td className="px-2 py-1.5 text-center text-[#aaa]">{bn(i + 1)}</td>
                  <td className="px-1 py-1.5"><input className="admin-input !py-1.5" value={r.nameBn} onChange={(e) => update(i, { nameBn: e.target.value })} aria-label="বাংলা নাম" /></td>
                  <td className="px-1 py-1.5">
                    <input
                      className="admin-input !py-1.5"
                      value={r.nameEn}
                      onChange={(e) => update(i, { nameEn: e.target.value, slug: r.slug || slugify(e.target.value) })}
                      aria-label="ইংরেজি নাম"
                    />
                  </td>
                  <td className="px-1 py-1.5"><input className="admin-input !py-1.5 font-mono !text-[13px]" value={r.slug} onChange={(e) => update(i, { slug: slugify(e.target.value) })} aria-label="স্লাগ" /></td>
                  <td className="px-1 py-1.5"><input className="admin-input !py-1.5" value={r.description || ''} onChange={(e) => update(i, { description: e.target.value })} aria-label="বিবরণ" /></td>
                  <td className="text-center"><input type="checkbox" className="h-4 w-4 accent-[#a51c24]" checked={r.showInNav} onChange={(e) => update(i, { showInNav: e.target.checked })} aria-label="মেনুতে" /></td>
                  <td className="text-center"><input type="checkbox" className="h-4 w-4 accent-[#a51c24]" checked={r.showOnHome} onChange={(e) => update(i, { showOnHome: e.target.checked })} aria-label="প্রচ্ছদে" /></td>
                  <td className="px-2 text-right tabular-nums text-[#777]">{bn(count(r.slug))}</td>
                  <td className="px-1">
                    <div className="flex justify-end gap-0.5">
                      <button className="p-1.5 text-[#888] disabled:opacity-30" disabled={i === 0} onClick={() => move(i, -1)} aria-label="উপরে"><ArrowUp className="h-4 w-4" /></button>
                      <button className="p-1.5 text-[#888] disabled:opacity-30" disabled={i === rows.length - 1} onClick={() => move(i, 1)} aria-label="নিচে"><ArrowDown className="h-4 w-4" /></button>
                      {r.slug && <a href={`/category/${r.slug}`} target="_blank" className="p-1.5 text-[#888]" aria-label="দেখুন"><ExternalLink className="h-4 w-4" /></a>}
                      <button
                        className="p-1.5 text-[#c62828]"
                        aria-label="মুছুন"
                        onClick={async () => {
                          const n = count(r.slug);
                          if (n && !(await confirm({ title: 'বিভাগ মুছবেন?', body: `${bn(n)}টি সংবাদ এই বিভাগে আছে। সংবাদগুলো থাকবে, তবে বিভাগ পাতায় দেখাবে না যতক্ষণ না অন্য বিভাগে সরান।`, confirmText: 'মুছুন', danger: true }))) return;
                          edit(rows.filter((_, j) => j !== i));
                        }}
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
      <p className="mt-3 text-[13px] text-[#888]">প্রচ্ছদে বিভাগের অংশ যোগ বা সরাতে “প্রচ্ছদ সাজান” পাতায় যান।</p>
      <SaveBar show={dirty} saving={saving} onSave={save} onReset={() => { setRows(categories); setDirty(false); }} />
    </div>
  );
}
