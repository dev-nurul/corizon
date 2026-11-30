'use client';

import { useRouter } from 'next/navigation';
import { useTransition } from 'react';
import { Globe2 } from 'lucide-react';
import { LANG_COOKIE } from '../../lib/i18n';
import { useLang } from './SiteProvider';

/** Bangla ⇄ English. Stores the choice for a year and re-renders the page in place. */
export default function LangSwitch({ className = '' }: { className?: string }) {
  const lang = useLang();
  const router = useRouter();
  const [pending, start] = useTransition();
  const next = lang === 'bn' ? 'en' : 'bn';
  return (
    <button
      type="button"
      onClick={() => {
        document.cookie = `${LANG_COOKIE}=${next}; path=/; max-age=31536000; samesite=lax`;
        start(() => router.refresh());
      }}
      disabled={pending}
      lang={next}
      aria-label={next === 'en' ? 'Switch to English' : 'বাংলায় দেখুন'}
      className={`inline-flex items-center gap-1 font-semibold hover:text-brand disabled:opacity-60 ${className}`}
    >
      <Globe2 className="h-3.5 w-3.5" aria-hidden />
      {next === 'en' ? 'English' : 'বাংলা'}
    </button>
  );
}
