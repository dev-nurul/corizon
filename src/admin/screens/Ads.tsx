'use client';

import React, { useMemo, useState } from 'react';
import { PlusCircle, Pencil, Trash2, Copy, CheckSquare, Square, Power, PowerOff } from 'lucide-react';
import { useAdmin } from '../AdminApp';
import { Badge, Button, Card, Empty, Field, MediaInput, Modal, PageHeader, Toggle, fromLocalInput, toLocalInput, useUI } from '../ui';
import { bulkDelete, bulkUpdateAds, revalidate, saveAd } from '../api';
import type { Ad, AdSlot } from '../../types';
import { AD_SLOTS } from '../../lib/defaults';
import { bn } from '../../lib/bangla';

const blank = (slot: AdSlot = 'header_top'): Partial<Ad> => ({
  name: '', advertiser: '', slot, kind: 'image', imageUrl: '', mobileImageUrl: '', linkUrl: '', altText: '', html: '',
  adsenseSlot: '', device: 'all', active: true, priority: 0, startAt: null, endAt: null, newTab: true,
});

function windowState(a: Ad) {
  const now = Date.now();
  if (a.startAt && now < a.startAt) return <Badge tone="blue">নির্ধারিত</Badge>;
  if (a.endAt && now > a.endAt) return <Badge tone="red">মেয়াদোত্তীর্ণ</Badge>;
  return a.active ? <Badge tone="green">চলছে</Badge> : <Badge>বন্ধ</Badge>;
}

export default function AdsScreen() {
  const { ads } = useAdmin();
  const { toast, confirm } = useUI();
  const [slot, setSlot] = useState<'all' | AdSlot>('all');
  const [sel, setSel] = useState<Set<string>>(new Set());
  const [edit, setEdit] = useState<Partial<Ad> | null>(null);
  const [busy, setBusy] = useState(false);

  const list = useMemo(() => ads.filter((a) => slot === 'all' || a.slot === slot), [ads, slot]);
  const slotLabel = (s: string) => AD_SLOTS.find((x) => x.slot === s)?.label || s;

  const run = async (fn: () => Promise<any>, msg: string) => {
    setBusy(true);
    try {
      await fn();
      await revalidate('site');
      toast(msg);
      return true;
    } catch (e: any) {
      toast(`ব্যর্থ: ${e?.message || e}`, 'error');
      return false;
    } finally {
      setBusy(false);
    }
  };

  const save = async () => {
    if (!edit) return;
    if (!edit.name?.trim()) return toast('বিজ্ঞাপনের নাম দিন', 'error');
    if (edit.kind === 'image' && !edit.imageUrl && !edit.mobileImageUrl) return toast('ছবি/GIF আপলোড করুন', 'error');
    if (edit.kind === 'html' && !edit.html?.trim()) return toast('HTML কোড দিন', 'error');
    if (await run(() => saveAd(edit), 'বিজ্ঞাপন সংরক্ষিত')) setEdit(null);
  };

  const ids = [...sel];
  const set = <K extends keyof Ad>(k: K, v: Ad[K]) => setEdit((e) => (e ? { ...e, [k]: v } : e));

  return (
    <div>
      <PageHeader
        title="বিজ্ঞাপন ব্যবস্থাপনা"
        subtitle="ছবি, অ্যানিমেটেড GIF, HTML কোড বা AdSense — প্রতিটি স্লটে একাধিক বিজ্ঞাপন রাখলে সমান অগ্রাধিকারের গুলো ঘুরে ঘুরে দেখাবে।"
        actions={<Button variant="primary" icon={PlusCircle} onClick={() => setEdit(blank(slot === 'all' ? 'header_top' : slot))}>নতুন বিজ্ঞাপন</Button>}
      />

      <div className="mb-4 grid grid-cols-2 gap-2 md:grid-cols-4 lg:grid-cols-6">
        <button onClick={() => setSlot('all')} className={`rounded-lg border p-2.5 text-left text-[13px] ${slot === 'all' ? 'border-brand bg-brand-soft' : 'border-[#e5e5e5] bg-white'}`}>
          <div className="font-semibold">সব স্লট</div>
          <div className="text-[#888]">{bn(ads.length)}টি</div>
        </button>
        {AD_SLOTS.map((s) => {
          const n = ads.filter((a) => a.slot === s.slot && a.active).length;
          return (
            <button key={s.slot} onClick={() => setSlot(s.slot)} className={`rounded-lg border p-2.5 text-left text-[13px] ${slot === s.slot ? 'border-brand bg-brand-soft' : 'border-[#e5e5e5] bg-white'}`}>
              <div className="font-semibold leading-tight">{s.label}</div>
              <div className="text-[11px] text-[#888]">{s.size}</div>
              <div className={`mt-0.5 text-[12px] ${n ? 'text-[#1b7a3d]' : 'text-[#aaa]'}`}>{n ? `${bn(n)}টি সক্রিয়` : 'খালি'}</div>
            </button>
          );
        })}
      </div>

      <Card pad={false}>
        {list.length === 0 ? (
          <Empty title="এই স্লটে কোনো বিজ্ঞাপন নেই">“নতুন বিজ্ঞাপন” বাটনে ক্লিক করুন।</Empty>
        ) : (
          <ul className="divide-y divide-[#f0f0f0]">
            {list.map((a) => (
              <li key={a.id} className={`flex flex-wrap items-center gap-3 px-3 py-3 ${sel.has(a.id) ? 'bg-[#fff8f8]' : ''}`}>
                <button
                  onClick={() => setSel((s) => { const n = new Set(s); n.has(a.id) ? n.delete(a.id) : n.add(a.id); return n; })}
                  aria-label="নির্বাচন"
                >
                  {sel.has(a.id) ? <CheckSquare className="h-[18px] w-[18px] text-brand" /> : <Square className="h-[18px] w-[18px] text-[#bbb]" />}
                </button>
                <div className="flex h-14 w-28 shrink-0 items-center justify-center overflow-hidden rounded border border-[#eee] bg-[#fafafa]">
                  {a.kind === 'image' && (a.imageUrl || a.mobileImageUrl) ? (
                    <img src={a.imageUrl || a.mobileImageUrl} alt="" className="max-h-full max-w-full object-contain" />
                  ) : (
                    <span className="text-[11px] font-bold text-[#999]">{a.kind.toUpperCase()}</span>
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="font-semibold">{a.name}</div>
                  <div className="mt-0.5 flex flex-wrap gap-1.5 text-[12px] text-[#888]">
                    {windowState(a)}
                    <Badge tone="brand">{slotLabel(a.slot)}</Badge>
                    <Badge>{a.device === 'all' ? 'সব ডিভাইস' : a.device === 'mobile' ? 'মোবাইল' : 'ডেস্কটপ'}</Badge>
                    {a.advertiser && <span>{a.advertiser}</span>}
                    <span>· {bn(a.clicks)} ক্লিক</span>
                  </div>
                </div>
                <Toggle checked={a.active} onChange={(v) => run(() => bulkUpdateAds([a.id], { active: v }), v ? 'চালু হয়েছে' : 'বন্ধ হয়েছে')} />
                <button className="rounded p-1.5 text-[#666] hover:bg-black/5" onClick={() => setEdit({ ...a })} aria-label="সম্পাদনা"><Pencil className="h-4 w-4" /></button>
                <button className="rounded p-1.5 text-[#666] hover:bg-black/5" onClick={() => { const { id: _i, ...r } = a; setEdit({ ...r, name: `${a.name} (কপি)`, clicks: 0 }); }} aria-label="কপি"><Copy className="h-4 w-4" /></button>
              </li>
            ))}
          </ul>
        )}
      </Card>

      {sel.size > 0 && (
        <div className="fixed inset-x-0 bottom-0 z-40 flex flex-wrap items-center gap-2 border-t border-[#e5e5e5] bg-white px-4 py-2.5 shadow-lg lg:left-[240px]">
          <span className="text-[13px] font-semibold">{bn(sel.size)}টি নির্বাচিত</span>
          <Button size="sm" icon={Power} disabled={busy} onClick={() => run(() => bulkUpdateAds(ids, { active: true }), 'চালু হয়েছে')}>চালু</Button>
          <Button size="sm" icon={PowerOff} disabled={busy} onClick={() => run(() => bulkUpdateAds(ids, { active: false }), 'বন্ধ হয়েছে')}>বন্ধ</Button>
          <select className="admin-input !h-8 !w-auto !py-0 text-[13px]" value="" onChange={(e) => e.target.value && run(() => bulkUpdateAds(ids, { slot: e.target.value as AdSlot }), 'স্লট বদলানো হয়েছে')}>
            <option value="">স্লট বদলান…</option>
            {AD_SLOTS.map((s) => <option key={s.slot} value={s.slot}>{s.label}</option>)}
          </select>
          <Button
            size="sm"
            variant="danger"
            icon={Trash2}
            disabled={busy}
            onClick={async () => {
              if (await confirm({ title: `${bn(sel.size)}টি বিজ্ঞাপন মুছবেন?`, confirmText: 'মুছুন', danger: true }))
                if (await run(() => bulkDelete('ads', ids), 'মুছে ফেলা হয়েছে')) setSel(new Set());
            }}
          >
            মুছুন
          </Button>
          <button className="text-[12px] text-[#888] underline" onClick={() => setSel(new Set())}>বাদ দিন</button>
        </div>
      )}

      <Modal
        open={!!edit}
        onClose={() => setEdit(null)}
        title={edit?.id ? 'বিজ্ঞাপন সম্পাদনা' : 'নতুন বিজ্ঞাপন'}
        size="lg"
        footer={
          <>
            <Button onClick={() => setEdit(null)}>বাতিল</Button>
            <Button variant="primary" loading={busy} onClick={save}>সংরক্ষণ</Button>
          </>
        }
      >
        {edit && (
          <div className="space-y-4">
            <div className="grid gap-3 md:grid-cols-2">
              <Field label="বিজ্ঞাপনের নাম *"><input className="admin-input" value={edit.name || ''} onChange={(e) => set('name', e.target.value)} /></Field>
              <Field label="বিজ্ঞাপনদাতা"><input className="admin-input" value={edit.advertiser || ''} onChange={(e) => set('advertiser', e.target.value)} /></Field>
              <Field label="স্লট (অবস্থান)" hint={AD_SLOTS.find((s) => s.slot === edit.slot)?.size}>
                <select className="admin-input" value={edit.slot} onChange={(e) => set('slot', e.target.value as AdSlot)}>
                  {AD_SLOTS.map((s) => <option key={s.slot} value={s.slot}>{s.label}</option>)}
                </select>
              </Field>
              <Field label="ডিভাইস">
                <select className="admin-input" value={edit.device} onChange={(e) => set('device', e.target.value as Ad['device'])}>
                  <option value="all">সব ডিভাইস</option>
                  <option value="desktop">শুধু ডেস্কটপ</option>
                  <option value="mobile">শুধু মোবাইল</option>
                </select>
              </Field>
            </div>

            <Field label="বিজ্ঞাপনের ধরন">
              <div className="grid grid-cols-3 gap-1.5">
                {([['image', 'ছবি / GIF'], ['html', 'HTML কোড'], ['adsense', 'Google AdSense']] as const).map(([k, l]) => (
                  <button key={k} type="button" onClick={() => set('kind', k)} className={`h-10 rounded-lg border text-[13px] font-semibold ${edit.kind === k ? 'border-brand bg-brand-soft text-brand' : 'border-[#e0e0e0]'}`}>{l}</button>
                ))}
              </div>
            </Field>

            {edit.kind === 'image' && (
              <>
                <div className="grid gap-3 md:grid-cols-2">
                  <MediaInput label="ডেস্কটপ ক্রিয়েটিভ (JPG/PNG/WebP/GIF)" value={edit.imageUrl || ''} onChange={(v) => set('imageUrl', v)} aspect="aspect-[4/1]" hint="অ্যানিমেটেড GIF অপরিবর্তিত থাকে" />
                  <MediaInput label="মোবাইল ক্রিয়েটিভ (ঐচ্ছিক)" value={edit.mobileImageUrl || ''} onChange={(v) => set('mobileImageUrl', v)} aspect="aspect-[3/1]" hint="খালি থাকলে ডেস্কটপেরটি দেখাবে" />
                </div>
                <div className="grid gap-3 md:grid-cols-2">
                  <Field label="ক্লিক লিংক"><input className="admin-input" value={edit.linkUrl || ''} onChange={(e) => set('linkUrl', e.target.value.trim())} placeholder="https://…" /></Field>
                  <Field label="Alt লেখা"><input className="admin-input" value={edit.altText || ''} onChange={(e) => set('altText', e.target.value)} /></Field>
                </div>
                <Toggle checked={!!edit.newTab} onChange={(v) => set('newTab', v)} label="নতুন ট্যাবে খুলবে" />
              </>
            )}
            {edit.kind === 'html' && (
              <Field label="HTML / স্ক্রিপ্ট কোড" hint="নিরাপদ স্যান্ডবক্সে চলবে, সাইটের কোনো ক্ষতি করতে পারবে না।">
                <textarea rows={8} className="admin-input font-mono !text-[12px]" value={edit.html || ''} onChange={(e) => set('html', e.target.value)} />
              </Field>
            )}
            {edit.kind === 'adsense' && (
              <Field label="AdSense ad slot ID" hint="Publisher ID সাইট সেটিংসে দিন।">
                <input className="admin-input" value={edit.adsenseSlot || ''} onChange={(e) => set('adsenseSlot', e.target.value.trim())} placeholder="1234567890" />
              </Field>
            )}

            <div className="grid gap-3 md:grid-cols-3">
              <Field label="শুরু (ঐচ্ছিক)"><input type="datetime-local" className="admin-input" value={toLocalInput(edit.startAt)} onChange={(e) => set('startAt', fromLocalInput(e.target.value))} /></Field>
              <Field label="শেষ (ঐচ্ছিক)"><input type="datetime-local" className="admin-input" value={toLocalInput(edit.endAt)} onChange={(e) => set('endAt', fromLocalInput(e.target.value))} /></Field>
              <Field label="অগ্রাধিকার" hint="বড় সংখ্যা আগে দেখাবে">
                <input type="number" className="admin-input" value={edit.priority ?? 0} onChange={(e) => set('priority', Number(e.target.value) || 0)} />
              </Field>
            </div>
            <Toggle checked={!!edit.active} onChange={(v) => set('active', v)} label="সক্রিয়" />
          </div>
        )}
      </Modal>
    </div>
  );
}
