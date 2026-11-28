'use client';

import { useEffect, useState } from 'react';
import { useAdmin } from './AdminApp';
import { useUI } from './ui';
import { revalidate, saveSettings } from './api';
import type { SiteSettings } from '../types';

/** Local editable copy of selected settings keys with dirty tracking + save. */
export function useSettingsDraft<K extends keyof SiteSettings>(keys: K[]) {
  const { settings } = useAdmin();
  const { toast } = useUI();
  const pick = (s: SiteSettings | null) => {
    const o = {} as Pick<SiteSettings, K>;
    if (s) keys.forEach((k) => (o[k] = s[k]));
    return o;
  };
  const [draft, setDraft] = useState<Pick<SiteSettings, K>>(() => pick(settings));
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!dirty) setDraft(pick(settings));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [settings, dirty]);

  const set = <T extends K>(k: T, v: SiteSettings[T]) => {
    setDraft((d) => ({ ...d, [k]: v }));
    setDirty(true);
  };

  const save = async () => {
    setSaving(true);
    try {
      await saveSettings(draft as Partial<SiteSettings>);
      await revalidate('site');
      await revalidate('news');
      setDirty(false);
      toast('সংরক্ষিত — সাইটে প্রকাশিত হয়েছে');
    } catch (e: any) {
      toast(`ব্যর্থ: ${e?.message || e}`, 'error');
    } finally {
      setSaving(false);
    }
  };

  const reset = () => {
    setDraft(pick(settings));
    setDirty(false);
  };

  return { draft, set, dirty, saving, save, reset, ready: !!settings };
}
