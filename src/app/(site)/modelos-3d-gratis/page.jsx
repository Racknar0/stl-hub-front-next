import React from 'react';
import FreeModelsClient from './FreeModelsClient';
import FreeModelsInfo from './FreeModelsInfo';
import { fetchFreeModels } from '@/lib/freeModels';

export const dynamic = 'force-dynamic';

const SITE = (process.env.NEXT_PUBLIC_SITE_URL || 'https://stlgratis.com').replace(/\/$/, '');

export async function generateMetadata() {
  const { total } = await fetchFreeModels();
  const title = 'Modelos 3D STL Gratis — Regalos del Día | STL Gratis';
  const description = `Descarga archivos STL gratis de calidad premium para impresión 3D FDM y Resina. ${total} modelos nuevos gratis cada 24 horas. ¡Explora los regalos de hoy!`;
  const canonicalUrl = `${SITE}/modelos-3d-gratis`;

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
    <FreeModelsClient initialItems={items} totalCount={total} lang="es">
      <FreeModelsInfo items={items} lang="es" />
    </FreeModelsClient>
  );
}
