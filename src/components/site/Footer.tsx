import React from 'react';
import Link from 'next/link';
import { Facebook, Youtube, Twitter, Instagram, Linkedin, Mail, Phone, MapPin, Rss } from 'lucide-react';
import type { SiteData } from '../../types';
import { Tx, N } from './SiteProvider';

export default function Footer({ data }: { data: SiteData }) {
  const { settings: s, categories, pages } = data;
  const socials = [
    { url: s.facebookUrl, Icon: Facebook, label: 'Facebook' },
    { url: s.youtubeUrl, Icon: Youtube, label: 'YouTube' },
    { url: s.twitterUrl, Icon: Twitter, label: 'X' },
    { url: s.instagramUrl, Icon: Instagram, label: 'Instagram' },
    { url: s.linkedinUrl, Icon: Linkedin, label: 'LinkedIn' },
  ].filter((x) => x.url);
  const footerPages = pages.filter((p) => p.showInFooter);
  const year = new Date().getFullYear();

  return (
    <footer className="no-print mt-12 border-t-4 border-ink bg-[#111] text-[#cfcfcf]">
      <div className="mx-auto grid max-w-[1240px] gap-10 px-4 py-10 md:grid-cols-12 lg:px-6">
        <div className="md:col-span-4">
          <Link href="/" className="inline-flex items-center gap-3">
            <img src={s.logoUrl || '/logo-header.png'} alt="" width={48} height={48} className="h-12 w-12 rounded bg-white object-contain p-0.5" />
            <span className="leading-tight">
              <span className="block font-head text-[28px] font-bold text-white">
                CORi<span className="text-[#ff5a63]">ZON</span>24
              </span>
              <span className="block text-[14px] text-[#bdbdbd]">{s.tagline}</span>
            </span>
          </Link>
          <p className="mt-4 text-[14px] leading-relaxed text-[#a8a8a8]">{s.footerText}</p>
          {socials.length > 0 && (
            <div className="mt-5 flex gap-2">
              {socials.map(({ url, Icon, label }) => (
                <a
                  key={label}
                  href={url}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={label}
                  className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-white/10 text-white hover:bg-brand"
                >
                  <Icon className="h-4 w-4" />
                </a>
              ))}
              <a href="/rss.xml" aria-label="RSS" className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-white/10 text-white hover:bg-brand">
                <Rss className="h-4 w-4" />
              </a>
            </div>
          )}
        </div>

        <div className="md:col-span-5">
          <h2 className="mb-3 text-[13px] font-semibold uppercase tracking-wider text-white"><Tx>বিভাগ</Tx></h2>
          <ul className="grid grid-cols-2 gap-x-4 gap-y-2 text-[15px] sm:grid-cols-3">
            {categories.map((c) => (
              <li key={c.slug}>
                <Link href={`/category/${c.slug}`} className="hover:text-white">
                  {c.nameBn}
                </Link>
              </li>
            ))}
            <li>
              <Link href="/video" className="hover:text-white"><Tx>ভিডিও</Tx></Link>
            </li>
            <li>
              <Link href="/photo" className="hover:text-white"><Tx>ছবি</Tx></Link>
            </li>
            <li>
              <Link href="/local" className="hover:text-white"><Tx>জেলার খবর</Tx></Link>
            </li>
          </ul>
        </div>

        <div className="text-[14px] md:col-span-3">
          <h2 className="mb-3 text-[13px] font-semibold uppercase tracking-wider text-white"><Tx>যোগাযোগ</Tx></h2>
          <ul className="space-y-2.5">
            {s.editorName && (
              <li>
                <span className="text-[#8f8f8f]"><Tx>সম্পাদক ও প্রকাশক:</Tx></span> <span className="text-white">{s.editorName}</span>
              </li>
            )}
            {s.address && (
              <li className="flex gap-2">
                <MapPin className="mt-0.5 h-4 w-4 shrink-0" aria-hidden /> {s.address}
              </li>
            )}
            {s.phone && (
              <li className="flex gap-2">
                <Phone className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
                <a href={`tel:${s.phone}`} className="hover:text-white">{s.phone}</a>
              </li>
            )}
            {s.email && (
              <li className="flex gap-2">
                <Mail className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
                <a href={`mailto:${s.email}`} className="hover:text-white">{s.email}</a>
              </li>
            )}
            {s.adEmail && (
              <li className="flex gap-2">
                <Mail className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
                <span>
                  <Tx>বিজ্ঞাপন:</Tx> <a href={`mailto:${s.adEmail}`} className="hover:text-white">{s.adEmail}</a>
                </span>
              </li>
            )}
          </ul>
        </div>
      </div>

      <div className="border-t border-white/10">
        <div className="mx-auto flex max-w-[1240px] flex-col gap-3 px-4 py-5 text-[13px] text-[#8f8f8f] md:flex-row md:items-center md:justify-between lg:px-6">
          <p>
            {s.copyright}{s.since ? <> · <Tx>প্রতিষ্ঠা</Tx> <N>{s.since}</N></> : null} · <N>{year}</N>
          </p>
          {footerPages.length > 0 && (
            <ul className="flex flex-wrap gap-x-4 gap-y-1">
              {footerPages.map((p) => (
                <li key={p.slug}>
                  <Link href={`/page/${p.slug}`} className="hover:text-white">
                    {p.title}
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </footer>
  );
}
