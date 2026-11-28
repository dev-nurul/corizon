'use client';

import { Save } from 'lucide-react';
import { Button } from './ui';

export default function SaveBar({ show, saving, onSave, onReset, label = 'অসংরক্ষিত পরিবর্তন' }: { show: boolean; saving: boolean; onSave: () => void; onReset: () => void; label?: string }) {
  if (!show) return null;
  return (
    <div className="fixed inset-x-0 bottom-0 z-40 flex items-center justify-end gap-2 border-t border-[#e5e5e5] bg-white px-4 py-2.5 shadow-lg lg:left-[240px]">
      <span className="mr-auto text-[13px] font-semibold text-[#a35c00]">{label}</span>
      <Button size="sm" onClick={onReset}>বাতিল</Button>
      <Button size="sm" variant="primary" icon={Save} loading={saving} onClick={onSave}>সংরক্ষণ</Button>
    </div>
  );
}
