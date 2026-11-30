import Script from 'next/script';
import { getSite } from '../../src/lib/lang';
import { SITE_URL } from '../../src/lib/defaults';
import { SiteProvider } from '../../src/components/site/SiteProvider';
import Header from '../../src/components/site/Header';
import Footer from '../../src/components/site/Footer';
import BottomNav from '../../src/components/site/BottomNav';
import AdSlot, { MobileStickyAd } from '../../src/components/site/AdSlot';
import ServiceWorker from '../../src/components/site/ServiceWorker';
import { Tx } from '../../src/components/site/SiteProvider';

function jsonLd(data: object) {
  return JSON.stringify(data).replace(/</g, '\\u003c');
}

export default async function SiteLayout({ children }: { children: React.ReactNode }) {
  const data = await getSite();
  const s = data.settings;
  const hasAdsense = !!s.adsenseClient && data.ads.some((a) => a.kind === 'adsense');

  const org = {
    '@context': 'https://schema.org',
    '@type': 'NewsMediaOrganization',
    name: s.siteName,
    alternateName: s.siteNameEn,
    url: SITE_URL,
    logo: { '@type': 'ImageObject', url: `${SITE_URL}/logo.png`, width: 512, height: 512 },
    slogan: s.tagline,
    foundingDate: s.since,
    email: s.email || undefined,
    telephone: s.phone || undefined,
    sameAs: [s.facebookUrl, s.youtubeUrl, s.twitterUrl, s.instagramUrl, s.linkedinUrl].filter(Boolean),
  };
  const website = {
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    name: s.siteName,
    alternateName: s.siteNameEn,
    url: SITE_URL,
    inLanguage: data.lang === 'en' ? 'en' : 'bn-BD',
    potentialAction: {
      '@type': 'SearchAction',
      target: { '@type': 'EntryPoint', urlTemplate: `${SITE_URL}/search?q={search_term_string}` },
      'query-input': 'required name=search_term_string',
    },
  };

  return (
    <SiteProvider data={data}>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(org) }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(website) }} />

      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-2 focus:top-2 focus:z-[100] focus:rounded focus:bg-white focus:px-3 focus:py-2 focus:shadow">
        <Tx>মূল কনটেন্টে যান</Tx>
      </a>

      {s.announcement && (
        <div className="no-print bg-ink px-4 py-2 text-center text-[14px] text-white">
          {s.announcementUrl ? (
            <a href={s.announcementUrl} className="underline-offset-2 hover:underline">
              {s.announcement}
            </a>
          ) : (
            s.announcement
          )}
        </div>
      )}

      <div className="no-print bg-soft">
        <AdSlot slot="header_top" className="mx-auto max-w-[1240px] px-3 py-2" />
      </div>

      <Header />

      <main id="main" className="min-h-[60vh] pb-20 md:pb-0">
        {children}
      </main>

      <div className="mx-auto max-w-[1240px] px-4">
        <AdSlot slot="footer_top" className="pt-8" />
      </div>
      <Footer data={data} />
      <div className={s.showBottomNav ? 'h-14 md:hidden' : ''} />

      <BottomNav />
      <MobileStickyAd />
      <ServiceWorker />

      {s.gaId && (
        <>
          <Script src={`https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(s.gaId)}`} strategy="afterInteractive" />
          <Script id="ga-init" strategy="afterInteractive">
            {`window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments)}gtag('js',new Date());gtag('config',${JSON.stringify(s.gaId)});`}
          </Script>
        </>
      )}
      {hasAdsense && (
        <Script
          src={`https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${encodeURIComponent(s.adsenseClient)}`}
          strategy="lazyOnload"
          crossOrigin="anonymous"
        />
      )}
      {s.swgProductId && (
        <>
          <Script src="https://news.google.com/swg/js/v1/swg-basic.js" strategy="lazyOnload" />
          <Script id="swg-init" strategy="lazyOnload">
            {`(self.SWG_BASIC=self.SWG_BASIC||[]).push(function(b){b.init({type:"NewsArticle",isPartOfType:["Product"],isPartOfProductId:${JSON.stringify(
              s.swgProductId,
            )},clientOptions:{theme:"light",lang:"bn"}})});`}
          </Script>
        </>
      )}
    </SiteProvider>
  );
}
