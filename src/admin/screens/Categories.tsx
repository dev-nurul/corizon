'use client';

import { PageHeader, Card } from '../ui';

// TODO(next session): full Categories manager. Data model and API helpers already exist in src/admin/api.ts.
export default function CategoriesScreen() {
  return (
    <div>
      <PageHeader title="শিগগিরই আসছে" subtitle="এই অংশটি পরবর্তী আপডেটে যুক্ত হবে।" />
      <Card>
        <p className="text-[14px] text-[#666]">এখন সংবাদের চিহ্ন (প্রধান, শীর্ষ, ব্রেকিং, পিন, বিশেষ) সংবাদ সম্পাদনা পাতা বা “সব সংবাদ” তালিকা থেকে নিয়ন্ত্রণ করুন। সাইটের অন্যান্য তথ্য “সাইট সেটিংস” থেকে বদলান।</p>
      </Card>
    </div>
  );
}
