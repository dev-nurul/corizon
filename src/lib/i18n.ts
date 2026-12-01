// Interface translations for the public site. Bangla is the source language;
// strings are looked up by their exact Bangla text, so a missing entry simply
// shows the Bangla original instead of breaking.
import { bn, formatBnDate, timeAgo } from './bangla';

export type Lang = 'bn' | 'en';
export const LANG_COOKIE = 'c24-lang';

const EN: Record<string, string> = {
  'দৃষ্টির বাহিরের সত্য': 'Truth Beyond Sight',
  'কোরিজন২৪': 'Corizon24',
  'প্রচ্ছদ': 'Home',
  'প্রচ্ছদে যান': 'Go to homepage',
  'সর্বশেষ': 'Latest',
  'সর্বশেষ খবর': 'Latest news',
  'সব': 'All',
  'সব খবর': 'All news',
  'আরও খবর': 'More news',
  'আরও খবর দেখুন': 'See more news',
  'আরও পড়ুন': 'Read more',
  'আরও ছবি': 'More photos',
  'আরও ভিডিও': 'More videos',
  'সব ছবি': 'All photos',
  'সব ভিডিও': 'All videos',
  'সব জেলা': 'All districts',
  'সব উপজেলা': 'All upazilas',
  'জেলা নির্বাচন করুন': 'Select a district',
  'ভিডিও': 'Video',
  'ছবি': 'Photo',
  'লাইভ': 'Live',
  'ই-পেপার': 'E-paper',
  'ব্রেকিং': 'Breaking',
  'ব্রেকিং নিউজ': 'Breaking news',
  'বিজ্ঞাপন': 'Advertisement',
  'বিজ্ঞাপন বন্ধ করুন': 'Close ad',
  '✕ বন্ধ': '✕ Close',
  'বন্ধ': 'Close',
  'বিভাগ': 'Sections',
  'বিভাগসমূহ': 'Sections',
  'যোগাযোগ': 'Contact',
  'সম্পাদক ও প্রকাশক:': 'Editor & Publisher:',
  'বিজ্ঞাপন:': 'Advertising:',
  'প্রতিষ্ঠা': 'Since',
  'জেলা': 'District',
  'উপজেলা': 'Upazila',
  'জেলার খবর': 'District news',
  'জেলা-উপজেলার খবর': 'District & upazila news',
  'সারাদেশ': 'Across the country',
  'বিশেষ প্রতিবেদন': 'Special reports',
  'অনুসন্ধানী · এক্সক্লুসিভ': 'Investigative · Exclusive',
  'সর্বাধিক পঠিত': 'Most read',
  'প্রধান খবর': 'Top stories',
  'ভিডিও ও মাল্টিমিডিয়া': 'Video & multimedia',
  'অনুসন্ধান': 'Search',
  'অনুসন্ধান করুন': 'Search',
  'খুঁজুন': 'Search',
  'কী খুঁজছেন?': 'What are you looking for?',
  'খবর, বিষয় বা প্রতিবেদক খুঁজুন…': 'Search news, topics or reporters…',
  'খবর, বিষয়, প্রতিবেদক বা এলাকার নাম লিখে খুঁজুন': 'Search by news, topic, reporter or place',
  'কোনো ফলাফল পাওয়া যায়নি। অন্য শব্দ দিয়ে চেষ্টা করুন।': 'No results. Try different words.',
  'টি ফলাফল পাওয়া গেছে': ' results found',
  'আগের': 'Previous',
  'পরের': 'Next',
  'পৃষ্ঠা': 'Page',
  'প্রকাশ:': 'Published:',
  'আপডেট:': 'Updated:',
  'পড়তে': 'Reading time',
  'মিনিট': 'min',
  'ছবি:': 'Photo:',
  'শেয়ার': 'Share',
  'শেয়ার করুন': 'Share',
  'ফেসবুকে শেয়ার করুন': 'Share on Facebook',
  'হোয়াটসঅ্যাপে শেয়ার করুন': 'Share on WhatsApp',
  'এক্স-এ শেয়ার করুন': 'Share on X',
  'লিংক কপি করুন': 'Copy link',
  'লিংক কপি হয়েছে': 'Link copied',
  'লেখার আকার': 'Text size',
  'লেখা ছোট করুন': 'Smaller text',
  'লেখা বড় করুন': 'Larger text',
  'প্রিন্ট': 'Print',
  'প্রিন্ট করুন': 'Print',
  'খবরটি পড়ে আপনার অনুভূতি কী?': 'How did this story make you feel?',
  'ভালো লেগেছে': 'Like',
  'ভালোবাসা': 'Love',
  'বিস্মিত': 'Wow',
  'দুঃখিত': 'Sad',
  'ক্ষুব্ধ': 'Angry',
  'সম্পর্কিত খবর': 'Related news',
  'ছবির গ্যালারি': 'Photo gallery',
  'সাইডবার': 'Sidebar',
  'ব্রেডক্রাম্ব': 'Breadcrumb',
  'উপরে যান': 'Back to top',
  'দ্রুত নেভিগেশন': 'Quick navigation',
  'প্রধান মেনু': 'Main menu',
  'মেনু খুলুন': 'Open menu',
  'মেনু বন্ধ করুন': 'Close menu',
  'মূল কনটেন্টে যান': 'Skip to content',
  'লোড হচ্ছে': 'Loading',
  'শিগগিরই আসছে': 'Coming soon',
  'এখনো কোনো সংবাদ প্রকাশিত হয়নি।': 'No news has been published yet.',
  'এই বিভাগে এখনো কোনো খবর নেই।': 'No news in this section yet.',
  'এই বিষয়ের সব খবর': 'All news on this topic',
  'এই এলাকার কোনো খবর এখনো প্রকাশিত হয়নি।': 'No news from this area yet.',
  'এখনো কোনো ভিডিও প্রকাশিত হয়নি।': 'No videos yet.',
  'এখনো কোনো ফটো স্টোরি প্রকাশিত হয়নি।': 'No photo stories yet.',
  'ভিডিও সংবাদ, মাঠের প্রতিবেদন ও মাল্টিমিডিয়া': 'Video news, field reports and multimedia',
  'ফটো স্টোরি ও গ্যালারি': 'Photo stories and galleries',
  'সব বিভাগের সর্বশেষ প্রকাশিত খবর': 'The latest news from every section',
  'বিভাগ, জেলা ও উপজেলা অনুযায়ী খবর খুঁজুন': 'Find news by division, district and upazila',
  'কিছু একটা ভুল হয়েছে': 'Something went wrong',
  'অনুগ্রহ করে আবার চেষ্টা করুন।': 'Please try again.',
  'আবার চেষ্টা করুন': 'Try again',
  'পাতাটি খুঁজে পাওয়া যায়নি': 'Page not found',
  'খবরটি সরিয়ে নেওয়া হয়েছে বা লিংকটি ভুল হতে পারে।': 'The story may have been removed or the link is wrong.',
  'বিভাগ পাওয়া যায়নি': 'Section not found',
  'সংবাদ পাওয়া যায়নি': 'Story not found',
  'পাতা পাওয়া যায়নি': 'Page not found',
  'নিজস্ব প্রতিবেদক': 'Staff Reporter',
  'সংগৃহীত': 'Collected',
  'ইন্টারনেট': 'Internet',
  'অ': 'A',
  'ঢাকা, বাংলাদেশ': 'Dhaka, Bangladesh',
  'ঢাকা': 'Dhaka',
  'কোরিজন২৪ একটি স্বাধীন অনলাইন সংবাদমাধ্যম — নিরপেক্ষ খবর ও সত্য উদ্‌ঘাটনে প্রতিশ্রুতিবদ্ধ।':
    'Corizon24 is an independent online news outlet committed to impartial reporting and uncovering the truth.',
  '© কোরিজন২৪। সর্বস্বত্ব সংরক্ষিত।': '© Corizon24. All rights reserved.',
  'মো: মুজাহিদুল ইসলাম': 'Md. Mujahidul Islam',
};

export function tr(lang: Lang, s: string): string {
  if (lang === 'bn' || !s) return s;
  const hit = EN[s] ?? EN[s.trim()];
  if (hit) return hit;
  // Keep decorative arrows: "সব ভিডিও →" → "All videos →"
  const m = s.match(/^([←→\s]*)(.*?)([←→\s]*)$/);
  if (m && EN[m[2]]) return `${m[1]}${EN[m[2]]}${m[3]}`;
  return s;
}

/** Digits in the reader's language. */
export function num(lang: Lang, n: number | string): string {
  return lang === 'bn' ? bn(n) : String(n);
}

export function timeAgoL(lang: Lang, ms: number, now = Date.now()): string {
  if (lang === 'bn') return timeAgo(ms, now);
  if (!ms) return '';
  const min = Math.floor(Math.max(0, now - ms) / 60000);
  if (min < 1) return 'Just now';
  if (min < 60) return `${min} min ago`;
  const hr = Math.floor(min / 60);
  if (hr < 24) return `${hr} hour${hr > 1 ? 's' : ''} ago`;
  const day = Math.floor(hr / 24);
  if (day < 7) return `${day} day${day > 1 ? 's' : ''} ago`;
  return formatDateL('en', ms);
}

export function formatDateL(lang: Lang, ms: number, withTime = false): string {
  if (lang === 'bn') return formatBnDate(ms, withTime);
  if (!ms) return '';
  return new Intl.DateTimeFormat('en-GB', {
    day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Asia/Dhaka',
    ...(withTime ? { hour: 'numeric', minute: '2-digit', hour12: true } : {}),
  }).format(ms);
}

export function parseLang(v: string | undefined | null): Lang {
  return v === 'en' ? 'en' : 'bn';
}
