// Datos estructurados (schema.org) de la ficha de un modelo.

/**
 * @param {object} p
 * @param {object} p.asset ficha tal como la devuelve el backend
 * @param {string} p.title título en el idioma de la página
 * @param {string} p.description descripción en el idioma de la página
 * @param {string[]} p.keywords etiquetas en el idioma de la página
 * @param {{es: string, en: string, slug: string}} [p.category] categoría principal
 * @param {string[]} p.images URLs absolutas
 * @param {string} p.site dominio sin barra final
 * @param {boolean} p.isEn
 * @param {string} p.day día de regalos vigente, "YYYY-MM-DD"
 */
export function buildAssetJsonLd({ asset, title, description, keywords, category, images, site, isEn, day }) {
  const home = isEn ? `${site}/en` : site;
  const url = `${home}/asset/${asset.slug}`;
  const isFree = asset.isPremium === false;

  const graph = [
    {
      '@type': 'CreativeWork',
      '@id': `${url}#creative`,
      name: title,
      description,
      datePublished: asset.createdAt,
      inLanguage: isEn ? 'en' : 'es',
      keywords: keywords.join(', '),
      isAccessibleForFree: isFree,
      url,
      image: images,
    },
  ];

  // Los modelos premium van con suscripción, no tienen precio propio: sin precio que declarar no hay Product.
  if (isFree) {
    graph.push({
      '@type': 'Product',
      '@id': `${url}#product`,
      name: title,
      description,
      url,
      image: images,
      isAccessoryOrSparePart: false,
      offers: {
        '@type': 'Offer',
        price: '0',
        priceCurrency: 'USD',
        // Solo es gratis hoy: si alguien lee mañana una copia guardada, la oferta ya sale caducada.
        priceValidUntil: day,
        availability: 'https://schema.org/InStock',
        url,
        itemCondition: 'https://schema.org/NewCondition',
      },
    });
  }

  graph.push({
    '@type': 'BreadcrumbList',
    '@id': `${url}#breadcrumb`,
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: isEn ? 'Home' : 'Inicio', item: home },
      {
        '@type': 'ListItem',
        position: 2,
        name: isEn ? (category?.en || 'Catalog') : (category?.es || 'Catálogo'),
        item: `${home}/search${category?.slug ? `?category=${category.slug}` : ''}`,
      },
      { '@type': 'ListItem', position: 3, name: title, item: url },
    ],
  });

  return { '@context': 'https://schema.org', '@graph': graph };
}
