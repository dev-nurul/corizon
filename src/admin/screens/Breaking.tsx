'use client';

import React, { useState } from 'react';
import { Plus, Trash2, ArrowUp, ArrowDown, Zap, ZapOff, Megaphone } from 'lucide-react';
import { useAdmin } from '../AdminApp';
import { Badge, Button, Card, Field, PageHeader, Toggle, fromLocalInput, toLocalInput, useUI } from '../ui';
import SaveBar from '../SaveBar';
import { useSettingsDraft } from '../useSettingsDraft';
import { bulkUpdateArticles, revalidate } from '../api';
import type { TickerItem } from '../../types';
import { bn, timeAgo } from '../../lib/bangla';

const HOURS = [1, 3, 6, 12, 24, 48];

export default function BreakingScreen() {
  const { articles } = useAdmin();
  const { toast } = useUI();
  const { draft, set, dirty, saving, save, reset, ready } = useSettingsDraft([
    'tickerEnabled', 'tickerMode', 'tickerLabel', 'tickerItems', 'tickerIncludeBreakingArticles', 'announcement', 'announcementUrl',
  ]);
  const [text, setText] = useState('');
  const [url, setUrl] = useState('');
  const [hours, setHours] = useState(6);

  if (!ready) return null;
  const items = draft.tickerItems;
  const flagged = articles.filter((a) => a.breaking);
  const now = Date.now();

  const add = () => {
    if (!text.trim()) return;
    const it: TickerItem = { id: Math.random().toString(36).slice(2, 10), text: text.trim(), url: url.trim(), expiresAt: hours ? now + hours * 3600_000 : null };
    set('tickerItems', [it, ...items]);
    setText('');
    setUrl('');
  };
  const update = (i: number, patch: Partial<TickerItem>) => set('tickerItems', items.map((x, j) => (j === i ? { ...x, ...patch } : x)));
  const move = (i: number, d: number) => {
    const j = i + d;
    if (j < 0 || j >= items.length) return;
    const n = [...items];
    [n[i], n[j]] = [n[j], n[i]];
    set('tickerItems', n);
  };

  const unflag = async (ids: string[]) => {
    try {
      await bulkUpdateArticles(ids, { breaking: false });
      await revalidate('news');
      toast('ব্রেকিং থেকে সরানো হয়েছে');
    } catch (e: any) {
      toast(`ব্যর্থ: ${e?.message || e}`, 'error');
    }
  };

  return (
    <div className="pb-16">
      <PageHeader title="ব্রেকিং নিউজ" subtitle="প্রচ্ছদের উপরের টিকার ও ঘোষণা বার নিয়ন্ত্রণ করুন।" />

      <div className="grid gap-5 lg:grid-cols-[1fr_360px]">
        <div className="space-y-5">
          <Card title="দ্রুত ব্রেকিং যোগ করুন">
            <div className="space-y-3">
              <textarea
                rows={2}
                className="admin-input !text-[16px]"
                placeholder="ব্রেকিং শিরোনাম লিখুন…"
                value={text}
                onChange={(e) => setText(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    add();
                  }
                }}
              />
              <div className="grid gap-2 sm:grid-cols-[1fr_auto_auto]">
                <input className="admin-input" placeholder="লিংক (ঐচ্ছিক) — যেমন /news/abc" value={url} onChange={(e) => setUrl(e.target.value)} />
                <select className="admin-input !w-auto" value={hours} onChange={(e) => setHours(Number(e.target.value))} aria-label="মেয়াদ">
                  {HOURS.map((h) => <option key={h} value={h}>{bn(h)} ঘণ্টা থাকবে</option>)}
                  <option value={0}>মেয়াদ নেই</option>
                </select>
                <Button variant="primary" icon={Plus} onClick={add} disabled={!text.trim()}>যোগ</Button>
              </div>
              <p className="text-[12px] text-[#888]">যোগ করার পর নিচের “সংরক্ষণ” বাটনে চাপ দিন। মেয়াদ শেষে নিজে থেকে সরে যাবে।</p>
            </div>
          </Card>

          <Card title={`টিকারের শিরোনাম (${bn(items.length)})`} pad={false}>
            {items.length === 0 ? (
              <p className="p-4 text-[14px] text-[#888]">কোনো ম্যানুয়াল শিরোনাম নেই।</p>
            ) : (
              <ul className="divide-y divide-[#f0f0f0]">
                {items.map((it, i) => {
                  const expired = !!it.expiresAt && it.expiresAt < now;
                  return (
                    <li key={it.id} className={`space-y-2 px-3 py-3 ${expired ? 'opacity-50' : ''}`}>
                      <div className="flex gap-2">
                        <input className="admin-input flex-1" value={it.text} onChange={(e) => update(i, { text: e.target.value })} aria-label="শিরোনাম" />
                        <button className="p-1.5 text-[#888] disabled:opacity-30" disabled={i === 0} onClick={() => move(i, -1)} aria-label="উপরে"><ArrowUp className="h-4 w-4" /></button>
                        <button className="p-1.5 text-[#888] disabled:opacity-30" disabled={i === items.length - 1} onClick={() => move(i, 1)} aria-label="নিচে"><ArrowDown className="h-4 w-4" /></button>
                        <button className="p-1.5 text-[#c62828]" onClick={() => set('tickerItems', items.filter((_, j) => j !== i))} aria-label="মুছুন"><Trash2 className="h-4 w-4" /></button>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <input className="admin-input !h-8 flex-1 !py-0 text-[13px]" placeholder="লিংক" value={it.url} onChange={(e) => update(i, { url: e.target.value })} aria-label="লিংক" />
                        <input type="datetime-local" className="admin-input !h-8 !w-auto !py-0 text-[13px]" value={toLocalInput(it.expiresAt)} onChange={(e) => update(i, { expiresAt: fromLocalInput(e.target.value) })} aria-label="মেয়াদ" />
                        {expired ? <Badge tone="red">মেয়াদোত্তীর্ণ</Badge> : it.expiresAt ? <Badge tone="green">চলছে</Badge> : <Badge>স্থায়ী</Badge>}
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </Card>

          <Card title={`“ব্রেকিং” চিহ্নিত সংবাদ (${bn(flagged.length)})`} pad={false} actions={flagged.length > 0 && <Button size="sm" icon={ZapOff} onClick={() => unflag(flagged.map((a) => a.id))}>সব সরান</Button>}>
            {flagged.length === 0 ? (
              <p className="p-4 text-[14px] text-[#888]">সংবাদ সম্পাদনা পাতা বা তালিকা থেকে ⚡ চিহ্ন দিন।</p>
            ) : (
              <ul className="divide-y divide-[#f0f0f0]">
                {flagged.map((a) => (
                  <li key={a.id} className="flex items-center gap-2 px-3 py-2.5">
                    <Zap className="h-4 w-4 shrink-0 text-[#d0021b]" />
                    <a href={`#/articles/${a.id}`} className="line-clamp-1 flex-1 text-[14px] hover:text-brand">{a.title}</a>
                    <span className="text-[12px] text-[#999]">{timeAgo(a.publishedAt)}</span>
                    <button className="rounded p-1 text-[#888] hover:bg-black/5" onClick={() => unflag([a.id])} aria-label="সরান"><ZapOff className="h-4 w-4" /></button>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>

        <div className="space-y-5">
          <Card title="টিকার সেটিংস">
            <div className="space-y-4">
              <Toggle checked={draft.tickerEnabled} onChange={(v) => set('tickerEnabled', v)} label="টিকার চালু" />
              <Toggle checked={draft.tickerIncludeBreakingArticles} onChange={(v) => set('tickerIncludeBreakingArticles', v)} label="“ব্রেকিং” চিহ্নিত সংবাদও দেখাবে" />
              <Field label="লেবেল"><input className="admin-input" value={draft.tickerLabel} onChange={(e) => set('tickerLabel', e.target.value)} /></Field>
              <Field label="ধরন">
                <select className="admin-input" value={draft.tickerMode} onChange={(e) => set('tickerMode', e.target.value as 'scroll' | 'manual')}>
                  <option value="scroll">চলমান (স্ক্রল)</option>
                  <option value="manual">একটি করে, আগে/পরে বাটনসহ</option>
                </select>
              </Field>
            </div>
          </Card>
          <Card title={<span className="inline-flex items-center gap-1.5"><Megaphone className="h-4 w-4" /> ঘোষণা বার</span>}>
            <div className="space-y-3">
              <Field label="ঘোষণা" hint="সব পাতার একদম উপরে দেখাবে। খালি রাখলে লুকানো থাকবে।">
                <textarea rows={2} className="admin-input" value={draft.announcement} onChange={(e) => set('announcement', e.target.value)} />
              </Field>
              <Field label="লিংক (ঐচ্ছিক)"><input className="admin-input" value={draft.announcementUrl} onChange={(e) => set('announcementUrl', e.target.value)} /></Field>
            </div>
          </Card>
        </div>
      </div>

      <SaveBar show={dirty} saving={saving} onSave={save} onReset={reset} />
    </div>
  );
}
