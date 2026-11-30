'use client';

import React, { createContext, useCallback, useContext } from 'react';
import type { SiteData } from '../../types';
import { tr, num, type Lang } from '../../lib/i18n';

const Ctx = createContext<SiteData | null>(null);

export function SiteProvider({ data, children }: { data: SiteData; children: React.ReactNode }) {
  return <Ctx.Provider value={data}>{children}</Ctx.Provider>;
}

export function useSiteData(): SiteData {
  const v = useContext(Ctx);
  if (!v) throw new Error('useSiteData must be used inside SiteProvider');
  return v;
}

export function useCategoryName() {
  const { categories } = useSiteData();
  return (slug: string) => categories.find((c) => c.slug === slug)?.nameBn || slug;
}

/** Current reader language ('bn' outside the site layout, e.g. on the 404 page). */
export function useLang(): Lang {
  return useContext(Ctx)?.lang || 'bn';
}

/** Translator for client components: t('বাংলা') → English when the reader chose English. */
export function useT() {
  const lang = useLang();
  return useCallback((s: string) => tr(lang, s), [lang]);
}

export function useNum() {
  const lang = useLang();
  return useCallback((n: number | string) => num(lang, n), [lang]);
}

/** Translates a Bangla UI string; usable from server components too. */
export function Tx({ children }: { children: string }) {
  const lang = useLang();
  return <>{tr(lang, children)}</>;
}

/** Number in the reader's digits (০১২ vs 012). */
export function N({ children }: { children: number | string }) {
  const lang = useLang();
  return <>{num(lang, children)}</>;
}
