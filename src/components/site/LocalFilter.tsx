'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { MapPin } from 'lucide-react';
import { DIVISIONS, UPAZILAS, FOCUS_UPAZILAS } from '../../lib/districts';
import { Tx, useT } from './SiteProvider';

export default function LocalFilter({ district, upazila }: { district: string; upazila: string }) {
  const router = useRouter();
  const t = useT();
  const [d, setD] = useState(district);
  const [u, setU] = useState(upazila);
  const ups = UPAZILAS[d] || [];

  const go = (nd: string, nu: string) => {
    const p = new URLSearchParams();
    if (nd) p.set('district', nd);
    if (nu) p.set('upazila', nu);
    router.push(`/local${p.toString() ? `?${p}` : ''}`);
  };

  return (
    <div className="mb-6 rounded-lg border border-line bg-soft p-3 md:p-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
        <label className="flex-1">
          <span className="mb-1 block text-[13px] font-semibold text-ink-2"><Tx>জেলা</Tx></span>
          <select
            value={d}
            onChange={(e) => {
              setD(e.target.value);
              setU('');
              go(e.target.value, '');
            }}
            className="h-11 w-full rounded-md border border-line-2 bg-white px-3 text-[15px]"
          >
            <option value="">{t('সব জেলা')}</option>
            {DIVISIONS.map((div) => (
              <optgroup key={div.name} label={div.name}>
                {div.districts.map((x) => (
                  <option key={x} value={x}>{x}</option>
                ))}
              </optgroup>
            ))}
          </select>
        </label>
        <label className="flex-1">
          <span className="mb-1 block text-[13px] font-semibold text-ink-2"><Tx>উপজেলা</Tx></span>
          <select
            value={u}
            disabled={!ups.length}
            onChange={(e) => {
              setU(e.target.value);
              go(d, e.target.value);
            }}
            className="h-11 w-full rounded-md border border-line-2 bg-white px-3 text-[15px] disabled:opacity-50"
          >
            <option value="">{ups.length ? t('সব উপজেলা') : t('জেলা নির্বাচন করুন')}</option>
            {ups.map((x) => (
              <option key={x} value={x}>{x}</option>
            ))}
          </select>
        </label>
      </div>
      <div className="no-scrollbar mt-3 flex gap-2 overflow-x-auto">
        {FOCUS_UPAZILAS.map((x) => (
          <button
            key={x}
            onClick={() => {
              setD('চাঁদপুর');
              setU(x);
              go('চাঁদপুর', x);
            }}
            className={`inline-flex shrink-0 items-center gap-1 rounded-full border px-3 py-1.5 text-[14px] ${u === x ? 'border-brand bg-brand text-white' : 'border-line-2 bg-white hover:border-brand'}`}
          >
            <MapPin className="h-3.5 w-3.5" aria-hidden /> {x}
          </button>
        ))}
        {['চাঁদপুর', 'কুমিল্লা', 'ঢাকা', 'চট্টগ্রাম', 'সিলেট', 'রাজশাহী', 'খুলনা', 'বরিশাল'].map((x) => (
          <button
            key={x}
            onClick={() => {
              setD(x);
              setU('');
              go(x, '');
            }}
            className={`shrink-0 rounded-full border px-3 py-1.5 text-[14px] ${d === x && !u ? 'border-brand bg-brand text-white' : 'border-line-2 bg-white hover:border-brand'}`}
          >
            {x}
          </button>
        ))}
      </div>
    </div>
  );
}
