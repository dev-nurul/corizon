'use client';

import React, { useEffect, useState } from 'react';
import { Save, Users2, KeyRound } from 'lucide-react';
import { useAdmin } from '../AdminApp';
import { Button, Card, Field, MediaInput, PageHeader, Toggle, useUI } from '../ui';
import { revalidate, saveSettings } from '../api';
import type { SiteSettings } from '../../types';

type K = keyof SiteSettings;
const GROUPS: { title: string; fields: [K, string, ('text' | 'textarea' | 'bool' | 'number')?][] }[] = [
  { title: 'সাধারণ', fields: [['siteName', 'সাইটের নাম (বাংলা)'], ['siteNameEn', 'সাইটের নাম (ইংরেজি)'], ['tagline', 'ট্যাগলাইন'], ['since', 'প্রতিষ্ঠা সাল'], ['announcement', 'ঘোষণা বার (উপরে)'], ['announcementUrl', 'ঘোষণার লিংক']] },
  { title: 'ব্রেকিং টিকার', fields: [['tickerEnabled', 'টিকার চালু', 'bool'], ['tickerLabel', 'টিকারের লেবেল'], ['tickerIncludeBreakingArticles', '“ব্রেকিং” চিহ্নিত সংবাদ দেখাবে', 'bool']] },
  { title: 'হেডার', fields: [['epaperUrl', 'ই-পেপার লিংক'], ['englishUrl', 'English ভার্সন লিংক'], ['liveUrl', 'লাইভ লিংক'], ['showWeather', 'আবহাওয়া দেখাবে', 'bool'], ['weatherCity', 'আবহাওয়ার শহর'], ['weatherLat', 'অক্ষাংশ', 'number'], ['weatherLon', 'দ্রাঘিমাংশ', 'number']] },
  { title: 'মোবাইল', fields: [['showBottomNav', 'নিচের নেভিগেশন বার', 'bool'], ['showMobileStickyAd', 'মোবাইল স্টিকি বিজ্ঞাপন', 'bool']] },
  { title: 'ফুটার ও যোগাযোগ', fields: [['editorName', 'সম্পাদক ও প্রকাশক'], ['address', 'ঠিকানা'], ['phone', 'ফোন'], ['email', 'ইমেইল'], ['adEmail', 'বিজ্ঞাপন ইমেইল'], ['footerText', 'ফুটার বিবরণ', 'textarea'], ['copyright', 'কপিরাইট']] },
  { title: 'সোশ্যাল মিডিয়া', fields: [['facebookUrl', 'Facebook'], ['youtubeUrl', 'YouTube'], ['twitterUrl', 'X / Twitter'], ['instagramUrl', 'Instagram'], ['linkedinUrl', 'LinkedIn']] },
  { title: 'SEO', fields: [['seoTitle', 'হোমপেজ শিরোনাম'], ['seoDescription', 'বিবরণ', 'textarea'], ['seoKeywords', 'কীওয়ার্ড (কমা দিয়ে)']] },
  { title: 'ইন্টিগ্রেশন', fields: [['gaId', 'Google Analytics ID (G-…)'], ['adsenseClient', 'AdSense Publisher ID (ca-pub-…)'], ['fbAppId', 'Facebook App ID'], ['swgProductId', 'Google News (SwG) Product ID']] },
];

export default function SettingsScreen() {
  const { settings, go } = useAdmin();
  const { toast } = useUI();
  const [s, setS] = useState<SiteSettings | null>(settings);
  const [busy, setBusy] = useState(false);
  const [dirty, setDirty] = useState(false);

  useEffect(() => {
    if (!dirty) setS(settings);
  }, [settings, dirty]);

  if (!s) return null;
  const set = (k: K, v: any) => {
    setS({ ...s, [k]: v });
    setDirty(true);
  };

  const save = async () => {
    setBusy(true);
    try {
      const { updatedAt: _u, ...rest } = s;
      await saveSettings(rest);
      await revalidate('site');
      setDirty(false);
      toast('সেটিংস সংরক্ষিত — সাইটে প্রকাশিত হয়েছে');
    } catch (e: any) {
      toast(`ব্যর্থ: ${e?.message || e}`, 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="pb-16">
      <PageHeader title="সাইট সেটিংস" actions={<Button variant="primary" icon={Save} loading={busy} disabled={!dirty} onClick={save}>সংরক্ষণ</Button>} />
      <button
        type="button"
        onClick={() => go('users')}
        className="mb-5 flex w-full items-center gap-3 rounded-xl border border-[#e7e7e7] bg-white p-4 text-left hover:border-brand"
      >
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-brand-soft text-brand"><Users2 className="h-5 w-5" /></span>
        <span className="min-w-0 flex-1">
          <span className="block font-semibold">অ্যাডমিন, এডিটর ও পাসওয়ার্ড</span>
          <span className="block text-[13px] text-[#777]">নতুন অ্যাডমিন/এডিটর যোগ করুন, কারও পাসওয়ার্ড সেট করুন বা নিজের পাসওয়ার্ড বদলান</span>
        </span>
        <KeyRound className="h-5 w-5 text-[#bbb]" />
      </button>
      <div className="grid gap-5 lg:grid-cols-2">
        <Card title="লোগো ও সোশ্যাল শেয়ার ছবি">
          <div className="grid gap-3 sm:grid-cols-2">
            <MediaInput label="লোগো" value={s.logoUrl} onChange={(v) => set('logoUrl', v)} aspect="aspect-square" />
            <MediaInput label="ডিফল্ট OG ছবি" value={s.ogImage} onChange={(v) => set('ogImage', v)} aspect="aspect-[1.91/1]" />
          </div>
        </Card>
        {GROUPS.map((g) => (
          <Card key={g.title} title={g.title}>
            <div className="space-y-3">
              {g.fields.map(([k, label, type = 'text']) =>
                type === 'bool' ? (
                  <Toggle key={k} checked={!!s[k]} onChange={(v) => set(k, v)} label={label} />
                ) : (
                  <Field key={k} label={label}>
                    {type === 'textarea' ? (
                      <textarea rows={3} className="admin-input" value={String(s[k] ?? '')} onChange={(e) => set(k, e.target.value)} />
                    ) : (
                      <input
                        className="admin-input"
                        type={type === 'number' ? 'number' : 'text'}
                        step="any"
                        value={String(s[k] ?? '')}
                        onChange={(e) => set(k, type === 'number' ? Number(e.target.value) : e.target.value)}
                      />
                    )}
                  </Field>
                ),
              )}
              {g.title === 'ব্রেকিং টিকার' && (
                <Field label="টিকারের ধরন">
                  <select className="admin-input" value={s.tickerMode} onChange={(e) => set('tickerMode', e.target.value)}>
                    <option value="scroll">চলমান (স্ক্রল)</option>
                    <option value="manual">একটি করে (ম্যানুয়াল)</option>
                  </select>
                </Field>
              )}
            </div>
          </Card>
        ))}
      </div>
      {dirty && (
        <div className="fixed inset-x-0 bottom-0 z-40 flex items-center justify-end gap-2 border-t border-[#e5e5e5] bg-white px-4 py-2.5 shadow-lg lg:left-[240px]">
          <span className="mr-auto text-[13px] font-semibold text-[#a35c00]">অসংরক্ষিত পরিবর্তন</span>
          <Button size="sm" onClick={() => { setS(settings); setDirty(false); }}>বাতিল</Button>
          <Button size="sm" variant="primary" icon={Save} loading={busy} onClick={save}>সংরক্ষণ</Button>
        </div>
      )}
    </div>
  );
}
