import Link from 'next/link';

export default function NotFound() {
  return (
    <div className="flex min-h-[70vh] flex-col items-center justify-center px-6 text-center">
      <img src="/logo-header.png" alt="" width={72} height={72} className="mb-4 h-[72px] w-[72px]" />
      <p className="font-head text-6xl font-bold text-brand">৪০৪</p>
      <h1 className="mt-2 font-head text-2xl font-bold">পাতাটি খুঁজে পাওয়া যায়নি</h1>
      <p className="mt-2 max-w-md text-muted">খবরটি সরিয়ে নেওয়া হয়েছে বা লিংকটি ভুল হতে পারে।</p>
      <div className="mt-6 flex gap-3">
        <Link href="/" className="rounded-full bg-brand px-6 py-2.5 font-semibold text-white hover:bg-brand-dark">প্রচ্ছদে যান</Link>
        <Link href="/latest" className="rounded-full border border-line-2 px-6 py-2.5 font-semibold hover:border-brand hover:text-brand">সর্বশেষ খবর</Link>
      </div>
    </div>
  );
}
