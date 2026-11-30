import { getSiteData, listLatest } from '../../src/lib/firestoreServer';
import { SITE_URL } from '../../src/lib/defaults';
import { xmlEscape as x } from '../../src/lib/xml';

// Rendered per request from the shared Firestore cache (no extra reads), so a
// deploy never depends on Firestore and a failure is never baked into a static page.
export const dynamic = 'force-dynamic';

/** Google News sitemap: articles from the last 48 hours (max 1000). */
export async function GET() {
  const [data, items] = await Promise.all([getSiteData(), listLatest(300)]);
  const cutoff = Date.now() - 48 * 3600_000;
  const recent = items.filter((a) => a.publishedAt >= cutoff);
  const body = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:news="http://www.google.com/schemas/sitemap-news/0.9">
${recent
  .map(
    (a) => `<url><loc>${SITE_URL}/news/${a.id}</loc><news:news><news:publication><news:name>${x(data.settings.siteName)}</news:name><news:language>bn</news:language></news:publication><news:publication_date>${new Date(a.publishedAt).toISOString()}</news:publication_date><news:title>${x(a.title)}</news:title></news:news></url>`,
  )
  .join('\n')}
</urlset>`;
  return new Response(body, {
    headers: { 'Content-Type': 'application/xml; charset=utf-8', 'Cache-Control': 'public, s-maxage=300, stale-while-revalidate=600' },
  });
}
