import type { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'কোরিজন২৪ — দৃষ্টির বাহিরের সত্য',
    short_name: 'Corizon24',
    description: 'বাংলাদেশের নির্ভরযোগ্য অনলাইন সংবাদমাধ্যম',
    lang: 'bn',
    start_url: '/?source=pwa',
    scope: '/',
    display: 'standalone',
    background_color: '#ffffff',
    theme_color: '#a51c24',
    categories: ['news'],
    icons: [
      { src: '/android-chrome-192x192.png', sizes: '192x192', type: 'image/png' },
      { src: '/android-chrome-512x512.png', sizes: '512x512', type: 'image/png' },
      { src: '/android-chrome-512x512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
    shortcuts: [
      { name: 'সর্বশেষ', url: '/latest' },
      { name: 'ভিডিও', url: '/video' },
    ],
  };
}
