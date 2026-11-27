'use client';

import { useEffect } from 'react';

export default function Error({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);
  return (
    <div className="mx-auto flex min-h-[50vh] max-w-lg flex-col items-center justify-center px-6 text-center">
      <h1 className="font-head text-2xl font-bold">কিছু একটা ভুল হয়েছে</h1>
      <p className="mt-2 text-muted">অনুগ্রহ করে আবার চেষ্টা করুন।</p>
      <button onClick={reset} className="mt-5 rounded-full bg-brand px-6 py-2.5 font-semibold text-white">আবার চেষ্টা করুন</button>
    </div>
  );
}
