'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Search } from 'lucide-react';
import { Tx, useT } from './SiteProvider';

export default function SearchBox({ initial }: { initial: string }) {
  const [q, setQ] = useState(initial);
  const router = useRouter();
  const t = useT();
  return (
    <form
      role="search"
      className="mb-6 flex items-center gap-2 rounded-full border border-line-2 bg-white py-1 pl-4 pr-1 focus-within:border-brand"
      onSubmit={(e) => {
        e.preventDefault();
        if (q.trim()) router.push(`/search?q=${encodeURIComponent(q.trim())}`);
      }}
    >
      <Search className="h-5 w-5 text-faint" aria-hidden />
      <input
        value={q}
        onChange={(e) => setQ(e.target.value)}
        type="search"
        autoFocus={!initial}
        placeholder={t('কী খুঁজছেন?')}
        aria-label={t('অনুসন্ধান')}
        className="h-10 flex-1 bg-transparent text-[16px] outline-none"
      />
      <button className="h-10 rounded-full bg-brand px-5 text-[15px] font-semibold text-white hover:bg-brand-dark"><Tx>খুঁজুন</Tx></button>
    </form>
  );
}
