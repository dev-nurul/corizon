'use client';

import { useEffect, useState } from 'react';
import { timeAgo } from '../../lib/bangla';

/** Renders relative Bangla time; refreshes on the client so cached pages stay accurate. */
export default function TimeAgo({ ms, className = '' }: { ms: number; className?: string }) {
  const [text, setText] = useState(() => timeAgo(ms));
  useEffect(() => {
    setText(timeAgo(ms));
    const t = setInterval(() => setText(timeAgo(ms)), 60_000);
    return () => clearInterval(t);
  }, [ms]);
  if (!ms) return null;
  return (
    <time dateTime={new Date(ms).toISOString()} className={className} suppressHydrationWarning>
      {text}
    </time>
  );
}
