import type { Metadata, Viewport } from 'next';
import { Hind_Siliguri, Noto_Sans_Bengali } from 'next/font/google';
import './globals.css';
import { getLang, getSite } from '../src/lib/lang';
import { SITE_URL } from '../src/lib/defaults';

const headline = Hind_Siliguri({
  subsets: ['bengali', 'latin'],
  weight: ['500', '600', '700'],
  variable: '--font-headline',
  display: 'swap',
});

const body = Noto_Sans_Bengali({
  subsets: ['bengali', 'latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-body',
  display: 'swap',
});

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  themeColor: '#ffffff',
};

export async function generateMetadata(): Promise<Metadata> {
  const { settings: s, lang } = await getSite();
  const title = s.seoTitle || `${s.siteName} | ${s.tagline}`;
  return {
    metadataBase: new URL(SITE_URL),
    title: { default: title, template: `%s | ${s.siteName}` },
    description: s.seoDescription,
    keywords: s.seoKeywords.split(',').map((k) => k.trim()).filter(Boolean),
    applicationName: s.siteNameEn,
    robots: { index: true, follow: true, 'max-image-preview': 'large' as any },
    alternates: {
      canonical: '/',
      types: { 'application/rss+xml': [{ url: '/rss.xml', title: `${s.siteName} RSS` }] },
    },
    icons: {
      icon: [
        { url: '/favicon-32x32.png', sizes: '32x32', type: 'image/png' },
        { url: '/favicon-16x16.png', sizes: '16x16', type: 'image/png' },
      ],
      apple: '/apple-touch-icon.png',
    },
    openGraph: {
      type: 'website',
      siteName: s.siteName,
      title,
      description: s.seoDescription,
      url: SITE_URL,
      locale: lang === 'en' ? 'en_US' : 'bn_BD',
      images: [{ url: s.ogImage || '/logo.png', width: 1200, height: 630, alt: s.siteName }],
    },
    twitter: { card: 'summary_large_image', title, description: s.seoDescription },
    facebook: s.fbAppId ? { appId: s.fbAppId } : undefined,
    formatDetection: { telephone: false },
  };
}

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const lang = await getLang();
  return (
    <html lang={lang} className={`${headline.variable} ${body.variable}`}>
      <body>{children}</body>
    </html>
  );
}
