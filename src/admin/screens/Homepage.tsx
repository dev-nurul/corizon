'use client';

import React, { useState } from 'react';
import { Crown, Star, Plus, X, ArrowUp, ArrowDown, GripVertical, RotateCcw, Trash2, ExternalLink, Eye, EyeOff } from 'lucide-react';
import { useAdmin } from '../AdminApp';
import { Badge, Button, Card, Field, Modal, PageHeader, useUI } from '../ui';
import ArticlePicker from '../ArticlePicker';
import SaveBar from '../SaveBar';
import { useSettingsDraft } from '../useSettingsDraft';
import { AD_SLOTS, DEFAULT_HOME_SECTIONS } from '../../lib/defaults';
import type { HomeSection, HomeSectionKind } from '../../types';
import { img } from '../../lib/image';
import { bn } from '../../lib/bangla';

const KIND_LABEL: Record<HomeSectionKind, string> = {
  lead: 'লিড (৩ কলাম)',
  latest: 'সর্বশেষ গ্রিড',
  special: 'বিশেষ প্রতিবেদন',
  video: 'ভিডিও',
  local: 'জেলা-উপজেলা',
  category: 'বিভাগ',
  ad: 'বিজ্ঞাপন',
  photo: 'ছবি',
  popular: 'সর্বাধিক পঠিত',
};

export default function HomepageScreen() {
  const { articles, categories } = useAdmin();
  const { confirm } = useUI();
  const { draft, set, dirty, saving, save, reset, ready } = useSettingsDraft(['leadArticleId', 'topStoryIds', 'homeSections', 'latestCount']);
  const [picker, setPicker] = useState<null | 'lead' | 'top'>(null);
  const [addOpen, setAddOpen] = useState(false);
  const [dragIdx, setDragIdx] = useState<number | null>(null);

  if (!ready) return null;
  const byId = (id: string) => articles.find((a) => a.id === id);
  const lead = draft.leadArticleId ? byId(draft.leadArticleId) : null;
  const flaggedLead = articles.find((a) => a.lead);
  const sections = draft.homeSections;

  const setSections = (s: HomeSection[]) => set('homeSections', s);
  const update = (i: number, patch: Partial<HomeSection>) => setSections(sections.map((s, j) => (j === i ? { ...s, ...patch } : s)));
  const move = (from: number, to: number) => {
    if (to < 0 || to >= sections.length) return;
    const n = [...sections];
    const [x] = n.splice(from, 1);
    n.splice(to, 0, x);
    setSections(n);
  };

  const addSection = (kind: HomeSectionKind, extra: Partial<HomeSection> = {}) => {
    const id = `${kind}-${Date.now().toString(36)}`;
    const title = extra.title || KIND_LABEL[kind];
    setSections([...sections, { id, kind, title, enabled: true, count: 5, layout: 'feature', ...extra }]);
    setAddOpen(false);
  };

  return (
    <div className="pb-16">
      <PageHeader
        title="প্রচ্ছদ সাজান"
        subtitle="প্রধান খবর, শীর্ষ খবর ও প্রচ্ছদের অংশগুলোর ক্রম নিয়ন্ত্রণ করুন।"
        actions={
          <a href="/" target="_blank" className="inline-flex h-10 items-center gap-2 rounded-lg border border-[#d8d8d8] bg-white px-4 text-[14px] font-semibold hover:bg-[#f6f6f4]">
            <ExternalLink className="h-4 w-4" /> প্রচ্ছদ দেখুন
          </a>
        }
      />

      <div className="grid gap-5 lg:grid-cols-2">
        <Card title={<span className="inline-flex items-center gap-1.5"><Crown className="h-4 w-4 text-[#b8860b]" /> প্রধান খবর (লিড)</span>}>
          {lead ? (
            <div className="flex gap-3">
              {lead.imageUrl && <img src={img(lead.imageUrl, 240)} alt="" className="h-20 w-28 shrink-0 rounded object-cover" />}
              <div className="min-w-0 flex-1">
                <p className="line-clamp-3 font-semibold">{lead.title}</p>
                <div className="mt-2 flex gap-2">
                  <Button size="sm" onClick={() => setPicker('lead')}>বদলান</Button>
                  <Button size="sm" variant="ghost" icon={X} onClick={() => set('leadArticleId', '')}>স্বয়ংক্রিয়</Button>
                </div>
              </div>
            </div>
          ) : (
            <div>
              <p className="text-[14px] text-[#666]">
                স্বয়ংক্রিয়: {flaggedLead ? <>“প্রধান খবর” চিহ্নিত — <b>{flaggedLead.title}</b></> : 'সর্বশেষ প্রকাশিত খবর'}
              </p>
              <Button size="sm" className="mt-3" icon={Plus} onClick={() => setPicker('lead')}>নির্দিষ্ট খবর বাছুন</Button>
            </div>
          )}
        </Card>

        <Card
          title={<span className="inline-flex items-center gap-1.5"><Star className="h-4 w-4 text-[#e6a100]" /> শীর্ষ খবর (বাম কলাম, সর্বোচ্চ ৪)</span>}
          actions={draft.topStoryIds.length < 4 && <Button size="sm" icon={Plus} onClick={() => setPicker('top')}>যোগ</Button>}
        >
          {draft.topStoryIds.length === 0 ? (
            <p className="text-[14px] text-[#666]">স্বয়ংক্রিয়: “শীর্ষ খবর” চিহ্নিত ও সর্বশেষ খবর থেকে পূরণ হবে।</p>
          ) : (
            <ol className="space-y-2">
              {draft.topStoryIds.map((id, i) => {
                const a = byId(id);
                return (
                  <li key={id} className="flex items-center gap-2 rounded-lg border border-[#eee] p-2">
                    <span className="w-5 text-center font-bold text-[#bbb]">{bn(i + 1)}</span>
                    <span className="line-clamp-1 flex-1 text-[14px]">{a?.title || <i className="text-[#aaa]">(পাওয়া যায়নি / অপ্রকাশিত)</i>}</span>
                    <button className="p-1 text-[#888] disabled:opacity-30" disabled={i === 0} onClick={() => { const n = [...draft.topStoryIds]; [n[i - 1], n[i]] = [n[i], n[i - 1]]; set('topStoryIds', n); }} aria-label="উপরে"><ArrowUp className="h-4 w-4" /></button>
                    <button className="p-1 text-[#888] disabled:opacity-30" disabled={i === draft.topStoryIds.length - 1} onClick={() => { const n = [...draft.topStoryIds]; [n[i + 1], n[i]] = [n[i], n[i + 1]]; set('topStoryIds', n); }} aria-label="নিচে"><ArrowDown className="h-4 w-4" /></button>
                    <button className="p-1 text-[#c62828]" onClick={() => set('topStoryIds', draft.topStoryIds.filter((x) => x !== id))} aria-label="সরান"><X className="h-4 w-4" /></button>
                  </li>
                );
              })}
            </ol>
          )}
        </Card>
      </div>

      <Card
        className="mt-5"
        title="প্রচ্ছদের অংশসমূহ (উপর থেকে নিচে)"
        actions={
          <>
            <Button
              size="sm"
              variant="ghost"
              icon={RotateCcw}
              onClick={async () => {
                if (await confirm({ title: 'ডিফল্ট ক্রমে ফেরাবেন?', body: 'সব অংশ প্রাথমিক অবস্থায় ফিরবে।', confirmText: 'ফেরান' })) setSections(DEFAULT_HOME_SECTIONS);
              }}
            >
              ডিফল্ট
            </Button>
            <Button size="sm" variant="primary" icon={Plus} onClick={() => setAddOpen(true)}>অংশ যোগ</Button>
          </>
        }
        pad={false}
      >
        <ul className="divide-y divide-[#f0f0f0]">
          {sections.map((s, i) => (
            <li
              key={s.id}
              draggable
              onDragStart={() => setDragIdx(i)}
              onDragOver={(e) => e.preventDefault()}
              onDrop={() => {
                if (dragIdx !== null) move(dragIdx, i);
                setDragIdx(null);
              }}
              className={`flex flex-wrap items-center gap-2 px-3 py-2.5 md:flex-nowrap ${s.enabled ? '' : 'bg-[#fafafa] opacity-60'}`}
            >
              <GripVertical className="hidden h-4 w-4 shrink-0 cursor-grab text-[#bbb] md:block" />
              <span className="w-6 text-center text-[13px] font-bold text-[#bbb]">{bn(i + 1)}</span>
              <Badge tone={s.kind === 'ad' ? 'amber' : s.kind === 'category' ? 'brand' : 'gray'}>{KIND_LABEL[s.kind]}</Badge>
              <input className="admin-input !h-9 min-w-[140px] flex-1 !py-1" value={s.title} onChange={(e) => update(i, { title: e.target.value })} aria-label="শিরোনাম" />
              {s.kind === 'category' && (
                <select className="admin-input !h-9 !w-auto !py-0" value={s.category} onChange={(e) => update(i, { category: e.target.value })} aria-label="বিভাগ">
                  {categories.map((c) => <option key={c.slug} value={c.slug}>{c.nameBn}</option>)}
                </select>
              )}
              {s.kind === 'category' && (
                <select className="admin-input !h-9 !w-auto !py-0" value={s.layout || 'feature'} onChange={(e) => update(i, { layout: e.target.value as HomeSection['layout'] })} aria-label="লেআউট">
                  <option value="feature">বড় + তালিকা</option>
                  <option value="grid">গ্রিড</option>
                  <option value="list">শুধু শিরোনাম</option>
                </select>
              )}
              {s.kind === 'ad' && (
                <select className="admin-input !h-9 !w-auto !py-0" value={s.adSlot} onChange={(e) => update(i, { adSlot: e.target.value as HomeSection['adSlot'] })} aria-label="স্লট">
                  {AD_SLOTS.filter((x) => x.slot.startsWith('home_')).map((x) => <option key={x.slot} value={x.slot}>{x.label}</option>)}
                </select>
              )}
              {s.kind !== 'ad' && s.kind !== 'lead' && (
                <input type="number" min={1} max={30} className="admin-input !h-9 !w-[70px] !py-0" value={s.count || 5} onChange={(e) => update(i, { count: Math.max(1, Math.min(30, Number(e.target.value) || 5)) })} aria-label="সংখ্যা" title="কয়টি খবর" />
              )}
              <div className="ml-auto flex items-center gap-0.5">
                <button className="rounded p-1.5 text-[#666] hover:bg-black/5" onClick={() => update(i, { enabled: !s.enabled })} title={s.enabled ? 'লুকান' : 'দেখান'} aria-label="দৃশ্যমানতা">
                  {s.enabled ? <Eye className="h-4 w-4" /> : <EyeOff className="h-4 w-4" />}
                </button>
                <button className="rounded p-1.5 text-[#666] hover:bg-black/5 disabled:opacity-30" disabled={i === 0} onClick={() => move(i, i - 1)} aria-label="উপরে"><ArrowUp className="h-4 w-4" /></button>
                <button className="rounded p-1.5 text-[#666] hover:bg-black/5 disabled:opacity-30" disabled={i === sections.length - 1} onClick={() => move(i, i + 1)} aria-label="নিচে"><ArrowDown className="h-4 w-4" /></button>
                {s.kind !== 'lead' && (
                  <button className="rounded p-1.5 text-[#c62828] hover:bg-[#fdecec]" onClick={() => setSections(sections.filter((_, j) => j !== i))} aria-label="মুছুন"><Trash2 className="h-4 w-4" /></button>
                )}
              </div>
            </li>
          ))}
        </ul>
      </Card>

      <Card className="mt-5" title="অন্যান্য">
        <Field label="“সর্বশেষ” অংশে খবরের সংখ্যা" className="max-w-xs">
          <input type="number" min={3} max={30} className="admin-input" value={draft.latestCount} onChange={(e) => set('latestCount', Number(e.target.value) || 9)} />
        </Field>
      </Card>

      <ArticlePicker
        open={!!picker}
        onClose={() => setPicker(null)}
        exclude={picker === 'top' ? [...draft.topStoryIds, draft.leadArticleId] : []}
        onPick={(a) => (picker === 'lead' ? set('leadArticleId', a.id) : set('topStoryIds', [...draft.topStoryIds, a.id].slice(0, 4)))}
      />

      <Modal open={addOpen} onClose={() => setAddOpen(false)} title="নতুন অংশ যোগ করুন" size="md">
        <div className="space-y-4">
          <div>
            <p className="admin-label">বিভাগের অংশ</p>
            <div className="flex flex-wrap gap-2">
              {categories.map((c) => (
                <Button key={c.slug} size="sm" onClick={() => addSection('category', { category: c.slug, title: c.nameBn })}>{c.nameBn}</Button>
              ))}
            </div>
          </div>
          <div>
            <p className="admin-label">বিশেষ অংশ</p>
            <div className="flex flex-wrap gap-2">
              {(['latest', 'special', 'video', 'local', 'popular', 'photo'] as HomeSectionKind[]).map((k) => (
                <Button key={k} size="sm" onClick={() => addSection(k)}>{KIND_LABEL[k]}</Button>
              ))}
            </div>
          </div>
          <div>
            <p className="admin-label">বিজ্ঞাপনের জায়গা</p>
            <div className="flex flex-wrap gap-2">
              {AD_SLOTS.filter((x) => x.slot.startsWith('home_')).map((x) => (
                <Button key={x.slot} size="sm" onClick={() => addSection('ad', { adSlot: x.slot, title: 'বিজ্ঞাপন' })}>{x.label}</Button>
              ))}
            </div>
          </div>
          <p className="text-[12px] text-[#888]">নতুন অংশ তালিকার শেষে যুক্ত হবে, পরে উপরে-নিচে সরাতে পারবেন।</p>
        </div>
      </Modal>

      <SaveBar show={dirty} saving={saving} onSave={save} onReset={reset} />
    </div>
  );
}
