// Índice de sitemaps: /sitemap.xml
// Lista las páginas fijas y las fichas destacadas (ver src/lib/sitemapData.js).
import { buildSitemapIndexXml, siteBase, xmlResponse } from '@/lib/sitemapData';

export const dynamic = 'force-dynamic';

export async function GET() {
  const base = siteBase();
  return xmlResponse(buildSitemapIndexXml([
    `${base}/sitemaps/pages.xml`,
    `${base}/sitemaps/featured.xml`,
  ]));
}
