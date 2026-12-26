// Archivos de sitemap:
//   /sitemaps/pages.xml      → páginas fijas
//   /sitemaps/featured.xml   → fichas destacadas (ES + EN)
import {
  assetEntries,
  buildUrlsetXml,
  fetchFeaturedAssets,
  notFoundResponse,
  staticPageEntries,
  unavailableResponse,
  xmlResponse,
} from '@/lib/sitemapData';

export const dynamic = 'force-dynamic';

export async function GET(_request, { params }) {
  const { file } = await params;

  if (file === 'pages.xml') {
    return xmlResponse(buildUrlsetXml(staticPageEntries()));
  }

  if (file !== 'featured.xml') return notFoundResponse();

  let rows;
  try {
    rows = await fetchFeaturedAssets();
  } catch (e) {
    console.error('[sitemap] no se pudieron cargar las fichas destacadas:', e?.message || e);
    return unavailableResponse();
  }

  return xmlResponse(buildUrlsetXml(assetEntries(rows)));
}
