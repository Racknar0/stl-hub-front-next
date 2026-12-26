import React from 'react';
import FreeModelsClient from '../../modelos-3d-gratis/FreeModelsClient';
import FreeModelsInfo from '../../modelos-3d-gratis/FreeModelsInfo';
import { fetchFreeModels } from '@/lib/freeModels';

export const dynamic = 'force-dynamic';

const SITE = (process.env.NEXT_PUBLIC_SITE_URL || 'https://stlgratis.com').replace(/\/$/, '');

export async function generateMetadata() {
  const { total } = await fetchFreeModels();
  const title = 'Free 3D STL Models — Daily Gifts | STL Gratis';
  const description = `Download premium quality free STL files for FDM and Resin 3D printing. ${total} new free models every 24 hours. Explore today's free daily gifts!`;
  const canonicalUrl = `${SITE}/en/free-3d-models`;

  return {
    title,
    description,
    robots: {
      index: true,
      follow: true,
      googleBot: {
        index: true,
        follow: true,
        'max-image-preview': 'large',
        'max-snippet': -1,
      },
    },
    alternates: {
      canonical: canonicalUrl,
      languages: {
        'es-ES': `${SITE}/modelos-3d-gratis`,
        'en-US': `${SITE}/en/free-3d-models`,
        'x-default': `${SITE}/modelos-3d-gratis`,
      },
    },
    openGraph: {
      title,
      description,
      type: 'website',
      url: canonicalUrl,
      siteName: 'STL Gratis',
      images: [{ url: `${SITE}/nuevo_horizontal.png`, width: 1200, height: 630 }],
    },
  };
}

export default async function Page() {
  const { items, total } = await fetchFreeModels();

  return (
    <FreeModelsClient initialItems={items} totalCount={total} lang="en">
      <FreeModelsInfo items={items} lang="en" />
    </FreeModelsClient>
  );
}
