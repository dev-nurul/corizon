import { getSiteData, listByCategory, listLatest } from '../../src/lib/firestoreServer';
import { SITE_URL } from '../../src/lib/defaults';
import { xmlEscape as x } from '../../src/lib/xml';
import { img } from '../../src/lib/image';

// Rendered per request from the shared Firestore cache (no extra reads), so a
// deploy never depends on Firestore and a failure is never baked into a static page.
export const dynamic = 'force-dynamic';

export async function GET(req: Request) {
  const category = new URL(req.url).searchParams.get('category') || '';
  const data = await getSiteData();
  const cat = data.categories.find((c) => c.slug === category);
  const items = cat ? await listByCategory(cat.slug, 50) : await listLatest(50);
  const s = data.settings;
  const title = cat ? `${cat.nameBn} | ${s.siteName}` : `${s.siteName} | ${s.tagline}`;

  const body = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom" xmlns:media="http://search.yahoo.com/mrss/" xmlns:dc="http://purl.org/dc/elements/1.1/">
<channel>
<title>${x(title)}</title>
<link>${SITE_URL}${cat ? `/category/${cat.slug}` : ''}</link>
<description>${x(s.seoDescription)}</description>
<language>bn</language>
<atom:link href="${SITE_URL}/rss.xml${cat ? `?category=${cat.slug}` : ''}" rel="self" type="application/rss+xml"/>
<image><url>${SITE_URL}/logo-header.png</url><title>${x(s.siteName)}</title><link>${SITE_URL}</link></image>
<lastBuildDate>${new Date().toUTCString()}</lastBuildDate>
${items
  .map(
    (a) => `<item>
<title>${x(a.title)}</title>
<link>${SITE_URL}/news/${a.id}</link>
<guid isPermaLink="true">${SITE_URL}/news/${a.id}</guid>
<pubDate>${new Date(a.publishedAt).toUTCString()}</pubDate>
<category>${x(data.categories.find((c) => c.slug === a.category)?.nameBn || a.category)}</category>
${a.author ? `<dc:creator>${x(a.author)}</dc:creator>` : ''}
<description>${x(a.summary)}</description>
${a.imageUrl ? `<media:content url="${x(img(a.imageUrl, 1200))}" medium="image"/>` : ''}
</item>`,
  )
  .join('\n')}
</channel>
</rss>`;
  return new Response(body, {
    headers: { 'Content-Type': 'application/rss+xml; charset=utf-8', 'Cache-Control': 'public, s-maxage=300, stale-while-revalidate=600' },
  });
}
