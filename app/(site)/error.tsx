'use client';

import { useEffect } from 'react';
import { Tx } from '../../src/components/site/SiteProvider';

export default function Error({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);
  return (
    <div className="mx-auto flex min-h-[50vh] max-w-lg flex-col items-center justify-center px-6 text-center">
      <h1 className="font-head text-2xl font-bold"><Tx>কিছু একটা ভুল হয়েছে</Tx></h1>
      <p className="mt-2 text-muted"><Tx>অনুগ্রহ করে আবার চেষ্টা করুন।</Tx></p>
      <button onClick={reset} className="mt-5 rounded-full bg-brand px-6 py-2.5 font-semibold text-white"><Tx>আবার চেষ্টা করুন</Tx></button>
    </div>
  );
}
