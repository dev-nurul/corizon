'use client';

import React, { createContext, useContext } from 'react';
import type { SiteData } from '../../types';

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
