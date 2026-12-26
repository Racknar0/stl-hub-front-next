import React from 'react';
import Link from 'next/link';
import { FREE_MODELS_CONTENT } from './freeModelsContent';

const SITE = (process.env.NEXT_PUBLIC_SITE_URL || 'https://stlgratis.com').replace(/\/$/, '');

const absolute = (path) => (path === '/' ? SITE : `${SITE}${path}`);

function buildJsonLd(c, items, isEn) {
  const url = absolute(c.path);
  const prefix = isEn ? '/en' : '';
  const graph = [
    {
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: c.home, item: absolute(c.homePath) },
        { '@type': 'ListItem', position: 2, name: c.name, item: url },
      ],
    },
    {
      '@type': 'CollectionPage',
      '@id': `${url}#page`,
      url,
      name: c.name,
      description: c.howIntro,
      inLanguage: isEn ? 'en' : 'es',
      mainEntity: {
        '@type': 'ItemList',
        numberOfItems: items.length,
        itemListElement: items.map((a, i) => ({
          '@type': 'ListItem',
          position: i + 1,
          name: (isEn ? a.titleEn : a.title) || a.title || a.titleEn,
          url: `${SITE}${prefix}/asset/${a.slug}`,
        })),
      },
    },
    {
      '@type': 'FAQPage',
      '@id': `${url}#faq`,
      inLanguage: isEn ? 'en' : 'es',
      mainEntity: c.faq.map(([question, answer]) => ({
        '@type': 'Question',
        name: question,
        acceptedAnswer: { '@type': 'Answer', text: answer },
      })),
    },
  ];
  // Los títulos salen de la base de datos: sin "<" no pueden cerrar la etiqueta.
  return JSON.stringify({ '@context': 'https://schema.org', '@graph': graph }).replace(/</g, '\\u003c');
}

/** Texto fijo, preguntas frecuentes y datos estructurados (se genera en el servidor). */
export default function FreeModelsInfo({ items = [], lang = 'es' }) {
  const isEn = lang === 'en';
  const c = FREE_MODELS_CONTENT[isEn ? 'en' : 'es'];

  return (
    <div className="free-models-info">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: buildJsonLd(c, items, isEn) }} />

      <section>
        <h2>{c.howTitle}</h2>
        <p>{c.howIntro}</p>
        <ol className="info-steps">
          {c.steps.map(([title, text]) => (
            <li key={title}>
              <h3>{title}</h3>
              <p>{text}</p>
            </li>
          ))}
        </ol>
      </section>

      <section>
        <h2>{c.printTitle}</h2>
        <dl className="info-tips">
          {c.print.map(([title, text]) => (
            <div key={title}>
              <dt>{title}</dt>
              <dd>{text}</dd>
            </div>
          ))}
        </dl>
      </section>

      <section>
        <h2>{c.faqTitle}</h2>
        {c.faq.map(([question, answer]) => (
          <details key={question}>
            <summary>{question}</summary>
            <p>{answer}</p>
          </details>
        ))}
      </section>

      <p className="info-more">
        {c.moreText}
        {c.moreLinks.map(([label, href]) => <Link key={href} href={href}>{label}</Link>)}
      </p>
    </div>
  );
}
