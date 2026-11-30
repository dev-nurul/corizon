'use client';

import { useEffect, useState } from 'react';
import { timeAgoL } from '../../lib/i18n';
import { useLang } from './SiteProvider';

/** Relative time in the reader's language; refreshes on the client so cached pages stay accurate. */
export default function TimeAgo({ ms, className = '' }: { ms: number; className?: string }) {
  const lang = useLang();
  const [text, setText] = useState(() => timeAgoL(lang, ms));
  useEffect(() => {
    setText(timeAgoL(lang, ms));
    const t = setInterval(() => setText(timeAgoL(lang, ms)), 60_000);
    return () => clearInterval(t);
  }, [ms, lang]);
  if (!ms) return null;
  return (
    <time dateTime={new Date(ms).toISOString()} className={className} suppressHydrationWarning>
      {text}
    </time>
  );
}
